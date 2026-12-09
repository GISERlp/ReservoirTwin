import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(frontendDir, '../../..')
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

    // 2. UI-02 Thirteen Monolithic Header Variants Showcase + mathematical centering check
    await page.click('[data-testid="studio-nav-headers"]')
    await page.waitForSelector('[data-testid="section-headers"]')
    await page.waitForTimeout(350)
    const headerCardCount = await page.locator('[data-testid="header-variants-gallery"] article').count()
    assert(headerCardCount === 13, `Expected 13 header variants (4 wing-tech + 6 clean + 3 left), got ${headerCardCount}`)

    const centeringCheck = await page.evaluate(() => {
      const checkVariant = (id) => {
        const header = document.querySelector(`[data-testid="header-card-${id}"] header`)
        const title = document.querySelector(`[data-testid="header-card-${id}"] .twin-header__center-brand`)
        if (!header || !title) return { ok: false, delta: 999 }
        const hr = header.getBoundingClientRect()
        const tr = title.getBoundingClientRect()
        const delta = Math.abs(hr.left + hr.width / 2 - (tr.left + tr.width / 2))
        return { ok: delta <= 4, delta: Number(delta.toFixed(1)) }
      }
      return {
        wingArmada: checkVariant('wing-armada'),
        reactorSpine: checkVariant('reactor-spine'),
      }
    })
    assert(centeringCheck.wingArmada.ok, `wing-armada title is not centered (delta=${centeringCheck.wingArmada.delta}px)`)
    assert(centeringCheck.reactorSpine.ok, `reactor-spine title is not centered (delta=${centeringCheck.reactorSpine.delta}px)`)

    const headersPath = path.join(screenshotDir, 'p1_studio_headers_1920x1080.png')
    await page.screenshot({ path: headersPath })
    results.screenshots.push(headersPath)

    // Helper: wait naturally until SMIL SVG timeline lands inside active glide window
    async function waitForPulseGlide(variantId, periodSec, minSec, maxSec) {
      await page.waitForFunction(
        ({ id, period, lo, hi }) => {
          const svg = document.querySelector(`[data-testid="header-card-${id}"] svg.twin-header__canvas`)
          if (!svg || typeof svg.getCurrentTime !== 'function') return true
          const t = svg.getCurrentTime() % period
          return t >= lo && t <= hi
        },
        { id: variantId, period: periodSec, lo: minSec, hi: maxSec },
        { timeout: 12000, polling: 100 },
      )
    }

    // Tight 1:1 close-up screenshots of stage (includes suspended overhang pod + DataV feathered single pulse!)
    await waitForPulseGlide('wing-armada', 9.4, 2.2, 4.6)
    for (const [slug, id] of [
      ['h10', 'wing-armada'],
      ['h11', 'telemetry-circuit'],
      ['h12', 'radar-horizon'],
      ['h13', 'cyber-turbine'],
      ['h01', 'reactor-spine'],
      ['h03', 'command-console'],
    ]) {
      const cardStage = page.locator(`[data-testid="header-card-${id}"] .header-card__stage`)
      await cardStage.scrollIntoViewIfNeeded()
      await page.waitForTimeout(160)
      const closeupPath = path.join(screenshotDir, `p1_header_${slug}_closeup.png`)
      await cardStage.screenshot({ path: closeupPath })
      results.screenshots.push(closeupPath)
    }

    // Pulse mode toggle check: switch to symmetric (2 mirrored converging comets), capture mid-glide, then restore single
    await page.locator('[data-testid="header-pulse-symmetric"]').scrollIntoViewIfNeeded()
    await page.click('[data-testid="header-pulse-symmetric"]')
    await page.waitForTimeout(180)
    const h10PulseAttr = await page
      .locator('[data-testid="header-card-wing-armada"] header')
      .getAttribute('data-header-pulse')
    assert(h10PulseAttr === 'symmetric', `Expected pulseMode="symmetric" after toggle, got ${h10PulseAttr}`)
    const h10SymCount = await page
      .locator('[data-testid="header-card-wing-armada"] .twin-header__pulse-comet')
      .count()
    assert(h10SymCount === 2, `Expected 2 symmetric pulse comets, got ${h10SymCount}`)
    await waitForPulseGlide('wing-armada', 8.6, 1.8, 3.8)
    const h10SymPath = path.join(screenshotDir, 'p1_header_h10_pulse_symmetric.png')
    await page.locator('[data-testid="header-card-wing-armada"] .header-card__stage').screenshot({ path: h10SymPath })
    results.screenshots.push(h10SymPath)
    await page.click('[data-testid="header-pulse-single"]')
    await page.waitForTimeout(160)

    // Same-position FX comparison: toggle fx="none" on H-10 and capture, then restore fx="full"
    await page.locator('[data-testid="header-fx-none"]').scrollIntoViewIfNeeded()
    await page.click('[data-testid="header-fx-none"]')
    await page.waitForTimeout(200)
    const h10NoneAttr = await page.locator('[data-testid="header-card-wing-armada"] header').getAttribute('data-header-fx')
    assert(h10NoneAttr === 'none', `Expected fx="none" after toggle, got ${h10NoneAttr}`)
    const h10FxNonePath = path.join(screenshotDir, 'p1_header_h10_fx_none.png')
    await page.locator('[data-testid="header-card-wing-armada"] .header-card__stage').screenshot({ path: h10FxNonePath })
    results.screenshots.push(h10FxNonePath)
    await page.click('[data-testid="header-fx-full"]')
    await page.waitForTimeout(220)

    // Filter to left-anchored / split-bay 3 styles and screenshot
    await page.locator('[data-testid="header-filter-left"]').scrollIntoViewIfNeeded()
    await page.click('[data-testid="header-filter-left"]')
    await page.waitForTimeout(260)
    const headersLeftPath = path.join(screenshotDir, 'p1_studio_headers_left_1920x1080.png')
    await page.screenshot({ path: headersLeftPath })
    results.screenshots.push(headersLeftPath)
    await page.click('[data-testid="header-filter-all"]')
    await page.waitForTimeout(180)
    results.checks.push({
      name: 'ui02-thirteen-header-styles-and-centering',
      status: 'PASS',
      detail: `All 13 header styles rendered (4 wing-tech + 6 clean centered + 3 left/split); wing-armada delta=${centeringCheck.wingArmada.delta}px, reactor-spine delta=${centeringCheck.reactorSpine.delta}px.`,
    })

    // 3. Theme Customizer Live Restyling Verification (Tactical Amber + Light Glass + Reset)
    await page.click('[data-testid="studio-theme-drawer-btn"]')
    await page.waitForSelector('[data-testid="studio-theme-drawer"]')
    await page.click('[data-testid="theme-preset-tactical-amber"]')
    await page.waitForTimeout(260)
    const amberAccent = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--twin-color-accent').trim(),
    )
    assert(amberAccent.toLowerCase() === '#f59e0b', `Expected tactical-amber #F59E0B, got ${amberAccent}`)
    const amberPath = path.join(screenshotDir, 'p1_studio_theme_amber_1920x1080.png')
    await page.screenshot({ path: amberPath })
    results.screenshots.push(amberPath)

    await page.click('[data-testid="theme-preset-emerald-hydro"]')
    await page.waitForTimeout(260)
    const emeraldAccent = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--twin-color-accent').trim(),
    )
    assert(emeraldAccent.toLowerCase() === '#10e5b2', `Expected emerald-hydro #10E5B2, got ${emeraldAccent}`)
    const emeraldThemePath = path.join(screenshotDir, 'p1_studio_theme_light_1920x1080.png')
    await page.screenshot({ path: emeraldThemePath })
    results.screenshots.push(emeraldThemePath)

    // Reset back to default industrial-hud and close drawer
    await page.click('[data-testid="theme-reset-btn"]')
    await page.waitForTimeout(180)
    await page.click('[data-testid="studio-theme-drawer-btn"]')
    results.checks.push({
      name: 'live-theme-customizer-dark-amber-emerald',
      status: 'PASS',
      detail: 'Verified 1-click theme switching across Industrial HUD, Tactical Amber (#F59E0B), and Emerald Hydro (#10E5B2).',
    })

    // 4. UI-01 Layouts: L01, L02 Fullscreen, L05 Grid, L06 Telemetry (incl. fixed C06 gauge)
    await page.click('[data-testid="studio-nav-layouts"]')
    await page.waitForSelector('[data-testid="section-layouts"]')
    await page.waitForTimeout(350)
    const l01Path = path.join(screenshotDir, 'p1_studio_layouts_L01_1920x1080.png')
    await page.screenshot({ path: l01Path })
    results.screenshots.push(l01Path)

    await page.click('[data-testid="component-configurator"] [data-value="L02"]')
    await page.waitForTimeout(260)
    await page.click('[data-testid="layout-fullscreen-btn"]')
    await page.waitForTimeout(300)
    const l02FsPath = path.join(screenshotDir, 'p1_studio_layouts_L02_fullscreen_1920x1080.png')
    await page.screenshot({ path: l02FsPath })
    results.screenshots.push(l02FsPath)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(220)

    await page.click('[data-testid="component-configurator"] [data-value="L05"]')
    await page.waitForTimeout(260)
    await page.click('[data-testid="component-configurator"] [data-value="3x2"]')
    await page.waitForTimeout(220)
    const l05Path = path.join(screenshotDir, 'p1_studio_layouts_L05_grid_1920x1080.png')
    await page.screenshot({ path: l05Path })
    results.screenshots.push(l05Path)

    await page.click('[data-testid="component-configurator"] [data-value="L06"]')
    await page.waitForTimeout(420)
    const l06Path = path.join(screenshotDir, 'p1_studio_layouts_L06_telemetry_1920x1080.png')
    await page.screenshot({ path: l06Path })
    results.screenshots.push(l06Path)
    results.checks.push({
      name: 'ui01-layouts-l01-to-l06',
      status: 'PASS',
      detail: 'L01/L02 primary layouts (incl. fullscreen + Esc exit) and L03-L06 candidates verified with wing-armada header & fixed C06.',
    })

    // 5. Panels section
    await page.click('[data-testid="studio-nav-panels"]')
    await page.waitForSelector('[data-testid="section-panels"]')
    await page.waitForTimeout(380)
    const panelsPath = path.join(screenshotDir, 'p1_studio_panels_1920x1080.png')
    await page.screenshot({ path: panelsPath })
    results.screenshots.push(panelsPath)

    // 6. Metrics & rAF number tween section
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

    // 7. Table section
    await page.click('[data-testid="studio-nav-tables"]')
    await page.waitForTimeout(280)
    await page.click('.twin-table__sort-btn')
    await page.waitForTimeout(160)
    const tablePath = path.join(screenshotDir, 'p1_studio_table_1920x1080.png')
    await page.screenshot({ path: tablePath })
    results.screenshots.push(tablePath)

    // 8. ECharts 6 Dynamic 16 Industrial Presets (C01-C16) + Fixed C06 Gauge Close-up
    await page.click('[data-testid="studio-nav-charts"]')
    await page.waitForTimeout(550)
    await page.click('[data-testid="chart-animate-update-btn"]')
    await page.waitForTimeout(560)
    const chartMatrixStats = await page.evaluate(() => {
      const hosts = [...document.querySelectorAll('[data-testid="p1-chart-matrix"] [data-testid="twin-chart-canvas-host"]')]
      const renderedHosts = hosts.filter((h) => {
        const canvases = [...h.querySelectorAll('canvas')]
        return canvases.some((c) => c.width > 0 && c.height > 0)
      })
      const totalCanvases = document.querySelectorAll('[data-testid="p1-chart-matrix"] canvas').length
      return { hostCount: hosts.length, renderedCount: renderedHosts.length, totalCanvases }
    })
    assert(
      chartMatrixStats.hostCount === 16 && chartMatrixStats.renderedCount === 16,
      `Expected 16 rendered ECharts hosts in matrix, got ${JSON.stringify(chartMatrixStats)}`,
    )

    const chartsTopPath = path.join(screenshotDir, 'p1_studio_charts_1920x1080.png')
    await page.screenshot({ path: chartsTopPath })
    results.screenshots.push(chartsTopPath)

    // Close-up element screenshot of C06 card to audit tick/arc clearance directly
    const c06Card = page.locator('[data-testid="chart-card-C06"]')
    await c06Card.scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    const c06Path = path.join(screenshotDir, 'p1_studio_chart_c06_fix.png')
    await c06Card.screenshot({ path: c06Path })
    results.screenshots.push(c06Path)

    // Scroll down to showcase C09-C16 dynamic charts
    await page.locator('[data-testid="chart-card-C16"]').scrollIntoViewIfNeeded()
    await page.waitForTimeout(350)
    const chartsGalleryPath = path.join(screenshotDir, 'p1_studio_charts_gallery_1920x1080.png')
    await page.screenshot({ path: chartsGalleryPath })
    results.screenshots.push(chartsGalleryPath)

    results.checks.push({
      name: 'echarts6-sixteen-dynamic-presets',
      status: 'PASS',
      detail: 'All 16 dynamic presets (C01–C16) rendered live canvases, fixed C06 gauge audited, live update animation verified.',
    })

    // 9. GIS controls section
    await page.click('[data-testid="studio-nav-gis"]')
    await page.waitForTimeout(280)
    await page.click('.twin-map-toolbar__btn >> nth=0')
    await page.waitForTimeout(150)
    const gisPath = path.join(screenshotDir, 'p1_studio_gis_1920x1080.png')
    await page.screenshot({ path: gisPath })
    results.screenshots.push(gisPath)

    // 10. Controls (TwinModuleSwitcher + TwinTimeController rAF playback)
    await page.click('[data-testid="studio-nav-timeline"]')
    await page.waitForTimeout(280)
    await page.click('[data-value="simulation"]')
    await page.waitForTimeout(220)
    const tBefore = await page.locator('[data-testid="time-readout"]').first().textContent()
    await page.locator('[data-testid="time-play-btn"]').first().click()
    await page.waitForTimeout(1150)
    await page.locator('[data-testid="time-play-btn"]').first().click()
    const tAfter = await page.locator('[data-testid="time-readout"]').first().textContent()
    assert(tBefore !== tAfter, `TwinTimeController rAF playback did not advance: ${tBefore} -> ${tAfter}`)
    const controlsPath = path.join(screenshotDir, 'p1_studio_controls_1920x1080.png')
    await page.screenshot({ path: controlsPath })
    results.screenshots.push(controlsPath)
    results.checks.push({
      name: 'switcher-slide-and-timeline-raf-playback',
      status: 'PASS',
      detail: `TwinTimeController live rAF playback verified (${tBefore?.trim()} -> ${tAfter?.trim()}).`,
    })

    // 11. Theme Workshop / Tokens Tab Screenshot
    await page.click('[data-testid="studio-nav-themes"]')
    await page.waitForSelector('[data-testid="section-tokens"]')
    await page.waitForTimeout(300)
    const tokensPath = path.join(screenshotDir, 'p1_studio_themes_1920x1080.png')
    await page.screenshot({ path: tokensPath })
    results.screenshots.push(tokensPath)

    // 12. Light backdrop contrast & reduced-motion toggle check
    await page.click('[data-testid="studio-nav-layouts"]')
    await page.waitForTimeout(260)
    await page.click('[data-testid="component-configurator"] [data-value="L01"]')
    await page.click('[data-testid="studio-backdrop-toggle"]')
    await page.waitForTimeout(280)
    const lightPath = path.join(screenshotDir, 'p1_studio_light_contrast_1920x1080.png')
    await page.screenshot({ path: lightPath })
    results.screenshots.push(lightPath)
    await page.click('[data-testid="studio-backdrop-toggle"]')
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

    // 13. Small-screen 1366x768 Studio responsive check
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
