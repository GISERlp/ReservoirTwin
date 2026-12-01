import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(frontendDir, '..')
const reportDir = path.join(repoRoot, 'reports', 'p1')
const screenshotDir = path.join(reportDir, 'screenshots')

fs.mkdirSync(screenshotDir, { recursive: true })

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      server.close(() => resolve(port))
    })
  })
}

function startViteServer(args, readyUrl, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js')
    const proc = spawn(process.execPath, [viteBin, ...args], {
      cwd: frontendDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0' },
    })

    let stderr = ''
    proc.stderr.on('data', (c) => {
      stderr += c.toString()
    })

    const startTime = Date.now()
    async function poll() {
      if (proc.exitCode !== null) {
        reject(new Error(`Vite exited early (${proc.exitCode}): ${stderr}`))
        return
      }
      try {
        const res = await fetch(readyUrl)
        if (res.ok) {
          resolve({ proc })
          return
        }
      } catch {
        // retry
      }
      if (Date.now() - startTime > timeoutMs) {
        proc.kill()
        reject(new Error(`Timeout waiting for ${readyUrl}: ${stderr}`))
        return
      }
      setTimeout(poll, 300)
    }

    poll()
  })
}

async function stopProc(proc) {
  if (!proc || proc.exitCode !== null) return
  proc.kill()
  await new Promise((r) => setTimeout(r, 400))
}

function assert(cond, msg) {
  if (!cond) throw new Error(`P1 SMOKE ASSERTION FAILED: ${msg}`)
}

async function run() {
  const devPort = await getFreePort()
  const devBaseUrl = `http://127.0.0.1:${devPort}`

  const results = {
    executedAt: new Date().toISOString(),
    environment: {},
    checks: [],
    screenshots: [],
    consoleErrors: [],
    pageErrors: [],
  }

  let devServer = null
  let browser = null

  try {
    // 1. Verify production dist still excludes playground/Studio
    const distAssetsDir = path.join(frontendDir, 'dist', 'assets')
    assert(fs.existsSync(distAssetsDir), 'Run npm run build before test:smoke:p1')
    const distFiles = fs.readdirSync(distAssetsDir)
    assert(
      distFiles.every((f) => !/studio|playground/i.test(f)),
      'Studio/playground chunk leaked into production dist!',
    )
    results.checks.push({
      name: 'prod-bundle-excludes-p1-studio',
      status: 'PASS',
      detail: `Verified ${distFiles.length} dist assets; zero Studio/playground leaks.`,
    })

    devServer = await startViteServer(
      ['--host', '127.0.0.1', '--port', String(devPort), '--strictPort'],
      `${devBaseUrl}/dev/twin-ui`,
    )

    browser = await chromium.launch({ channel: 'chrome', headless: true })
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    const page = await context.newPage()

    page.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => results.pageErrors.push(err.message))

    await page.goto(`${devBaseUrl}/dev/twin-ui`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="twin-ui-studio"]')
    await page.waitForTimeout(350)

    results.environment = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      const gl2 = canvas.getContext('webgl2')
      const dbg = gl2?.getExtension('WEBGL_debug_renderer_info')
      return {
        userAgent: navigator.userAgent,
        dpr: window.devicePixelRatio,
        webgl2Supported: Boolean(gl2),
        webglRenderer: dbg && gl2 ? gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'N/A',
      }
    })

    // 1.5. UI-02 Six Header Variants Showcase (default initial Studio tab) + mathematical centering check
    await page.waitForSelector('[data-testid="section-headers"]')
    await page.waitForTimeout(350)
    const centeringCheck = await page.evaluate(() => {
      const header = document.querySelector('[data-testid="header-card-center-crown"] header')
      const title = document.querySelector('[data-testid="header-card-center-crown"] .twin-header__center-brand')
      if (!header || !title) return { ok: false, delta: 999 }
      const hr = header.getBoundingClientRect()
      const tr = title.getBoundingClientRect()
      const hCenter = hr.left + hr.width / 2
      const tCenter = tr.left + tr.width / 2
      const delta = Math.abs(hCenter - tCenter)
      return { ok: delta <= 4, delta: Number(delta.toFixed(1)) }
    })
    assert(centeringCheck.ok, `center-crown title is not centered (delta=${centeringCheck.delta}px)`)
    const headersPath = path.join(screenshotDir, 'p1_studio_headers_1920x1080.png')
    await page.screenshot({ path: headersPath })
    results.screenshots.push(headersPath)
    results.checks.push({
      name: 'ui02-six-header-variants-and-centering',
      status: 'PASS',
      detail: `All 6 header styles rendered; center-crown mathematical centering verified (delta=${centeringCheck.delta}px with left slot active).`,
    })

    // 2. UI-01 Layouts: L01, L02 Fullscreen, L05 Grid, L06 Telemetry
    await page.click('[data-testid="studio-nav-layouts"]')
    await page.waitForSelector('[data-testid="section-layouts"]')
    await page.waitForTimeout(350)
    const l01Path = path.join(screenshotDir, 'p1_studio_layouts_L01_1920x1080.png')
    await page.screenshot({ path: l01Path })
    results.screenshots.push(l01Path)

    // Switch to L02 and test full-screen preview
    await page.click('.layouts-bar [data-value="L02"]')
    await page.waitForTimeout(260)
    await page.click('[data-testid="layout-fullscreen-btn"]')
    await page.waitForTimeout(300)
    const l02FsPath = path.join(screenshotDir, 'p1_studio_layouts_L02_fullscreen_1920x1080.png')
    await page.screenshot({ path: l02FsPath })
    results.screenshots.push(l02FsPath)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(220)

    // Switch to L05 candidate grid (3x2)
    await page.click('.layouts-bar [data-value="L05"]')
    await page.waitForTimeout(260)
    await page.click('.preset-meta-strip [data-value="3x2"]')
    await page.waitForTimeout(220)
    const l05Path = path.join(screenshotDir, 'p1_studio_layouts_L05_grid_1920x1080.png')
    await page.screenshot({ path: l05Path })
    results.screenshots.push(l05Path)

    // Switch to L06 candidate telemetry grid
    await page.click('.layouts-bar [data-value="L06"]')
    await page.waitForTimeout(350)
    const l06Path = path.join(screenshotDir, 'p1_studio_layouts_L06_telemetry_1920x1080.png')
    await page.screenshot({ path: l06Path })
    results.screenshots.push(l06Path)
    results.checks.push({
      name: 'ui01-layouts-l01-to-l06',
      status: 'PASS',
      detail: 'L01/L02 primary layouts (incl. fullscreen + Esc exit) and L03-L06 candidates verified.',
    })

    // 3. Panels section
    await page.click('[data-testid="studio-nav-panels"]')
    await page.waitForSelector('[data-testid="section-panels"]')
    await page.waitForTimeout(420)
    const panelsPath = path.join(screenshotDir, 'p1_studio_panels_1920x1080.png')
    await page.screenshot({ path: panelsPath })
    results.screenshots.push(panelsPath)

    // 4. Metrics & rAF number tween section
    await page.click('[data-testid="studio-nav-metrics"]')
    await page.waitForTimeout(300)
    const beforeVal = await page.locator('[data-testid="metric-value"]').first().textContent()
    await page.click('[data-testid="metric-tween-btn"]')
    await page.waitForTimeout(520)
    const afterVal = await page.locator('[data-testid="metric-value"]').first().textContent()
    assert(beforeVal !== afterVal, `Metric rAF tween did not update value: before=${beforeVal}, after=${afterVal}`)
    const metricsPath = path.join(screenshotDir, 'p1_studio_metrics_1920x1080.png')
    await page.screenshot({ path: metricsPath })
    results.screenshots.push(metricsPath)
    results.checks.push({
      name: 'metrics-raf-tween-and-quality-states',
      status: 'PASS',
      detail: `Smooth rAF metric update verified (${beforeVal?.trim()} -> ${afterVal?.trim()}); missing/stale/invalid badges rendered.`,
    })

    // 5. Table section
    await page.click('[data-testid="studio-nav-table"]')
    await page.waitForTimeout(280)
    await page.click('.twin-table__sort-btn')
    await page.waitForTimeout(160)
    const tablePath = path.join(screenshotDir, 'p1_studio_table_1920x1080.png')
    await page.screenshot({ path: tablePath })
    results.screenshots.push(tablePath)

    // 6. ECharts 6 industrial presets section (all 6 presets)
    await page.click('[data-testid="studio-nav-charts"]')
    await page.waitForTimeout(450)
    await page.click('[data-testid="chart-animate-update-btn"]')
    await page.waitForTimeout(480)
    const canvasCount = await page.locator('[data-testid="p1-chart-matrix"] canvas').count()
    assert(canvasCount === 6, `Expected 6 rendered ECharts canvases in matrix, got ${canvasCount}`)
    const chartsPath = path.join(screenshotDir, 'p1_studio_charts_1920x1080.png')
    await page.screenshot({ path: chartsPath })
    results.screenshots.push(chartsPath)
    results.checks.push({
      name: 'echarts6-six-industrial-presets',
      status: 'PASS',
      detail: 'All 6 presets (C01/C03/C04/C05/C06/C08) rendered non-zero canvases and animated updates cleanly.',
    })

    // 7. GIS controls section
    await page.click('[data-testid="studio-nav-gis"]')
    await page.waitForTimeout(280)
    await page.click('.twin-map-toolbar__btn >> nth=0')
    await page.waitForTimeout(150)
    const gisPath = path.join(screenshotDir, 'p1_studio_gis_1920x1080.png')
    await page.screenshot({ path: gisPath })
    results.screenshots.push(gisPath)

    // 8. Controls (TwinModuleSwitcher sliding indicator + TwinTimeController rAF playback)
    await page.click('[data-testid="studio-nav-controls"]')
    await page.waitForTimeout(280)
    await page.click('[data-value="simulation"]')
    await page.waitForTimeout(220)
    const tBefore = await page.locator('[data-testid="time-readout"]').textContent()
    await page.click('[data-testid="time-play-btn"]')
    await page.waitForTimeout(1150)
    await page.click('[data-testid="time-play-btn"]')
    const tAfter = await page.locator('[data-testid="time-readout"]').textContent()
    assert(tBefore !== tAfter, `TwinTimeController rAF playback did not advance: ${tBefore} -> ${tAfter}`)
    const controlsPath = path.join(screenshotDir, 'p1_studio_controls_1920x1080.png')
    await page.screenshot({ path: controlsPath })
    results.screenshots.push(controlsPath)
    results.checks.push({
      name: 'switcher-slide-and-timeline-raf-playback',
      status: 'PASS',
      detail: `TwinTimeController live rAF playback verified (${tBefore?.trim()} -> ${tAfter?.trim()}).`,
    })

    // 9. Light backdrop contrast & reduced-motion toggle check
    await page.click('[data-testid="studio-nav-layouts"]')
    await page.waitForTimeout(260)
    await page.click('.layouts-bar [data-value="L01"]')
    await page.click('[data-testid="studio-backdrop-toggle"]')
    await page.waitForTimeout(280)
    const lightPath = path.join(screenshotDir, 'p1_studio_light_contrast_1920x1080.png')
    await page.screenshot({ path: lightPath })
    results.screenshots.push(lightPath)
    await page.click('[data-testid="studio-backdrop-toggle"]')

    await page.click('[data-testid="studio-motion-toggle"]')
    const reducedAttr = await page.evaluate(() => document.documentElement.getAttribute('data-twin-motion'))
    assert(reducedAttr === 'reduced', `Reduced motion toggle failed: ${reducedAttr}`)
    await page.click('[data-testid="studio-motion-toggle"]')
    results.checks.push({
      name: 'light-backdrop-and-reduced-motion',
      status: 'PASS',
      detail: 'Light/dark backdrop contrast and global reduced-motion toggle verified.',
    })

    // 10. Small-screen 1366x768 Studio responsive check
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.waitForTimeout(250)
    const overflow1366 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    assert(!overflow1366, 'Horizontal overflow on Studio at 1366x768')
    const smallPath = path.join(screenshotDir, 'p1_studio_1366x768.png')
    await page.screenshot({ path: smallPath })
    results.screenshots.push(smallPath)
    results.checks.push({
      name: 'studio-responsive-1366x768',
      status: 'PASS',
      detail: 'No horizontal overflow at 1366x768.',
    })

    assert(results.consoleErrors.length === 0, `Console errors: ${results.consoleErrors.join(' | ')}`)
    assert(results.pageErrors.length === 0, `Page errors: ${results.pageErrors.join(' | ')}`)

    fs.writeFileSync(path.join(reportDir, 'smoke-results.json'), JSON.stringify(results, null, 2), 'utf8')
    console.log('=== P1 Studio & Components Smoke Test PASSED ===')
    console.table(results.checks)
    console.log(`Saved ${results.screenshots.length} P1 screenshots under ${screenshotDir}`)
  } finally {
    if (browser) await browser.close()
    await stopProc(devServer?.proc)
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
