import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(frontendDir, '../../..')
const reportDir = path.join(repoRoot, 'reports', 'p1.2a')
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

function startViteServer(args, readyUrl, timeoutMs = 30000) {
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
  if (!cond) throw new Error(`P1.2A SCIENTIFIC SMOKE FAILED: ${msg}`)
}

async function sampleFpsAndMemory(page, durationMs = 1200) {
  return page.evaluate(async (ms) => {
    const longTasks = []
    let po = null
    if (typeof PerformanceObserver !== 'undefined') {
      try {
        po = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            longTasks.push(Number(entry.duration.toFixed(1)))
          }
        })
        po.observe({ entryTypes: ['longtask'] })
      } catch {
        // unsupported
      }
    }
    const frames = []
    const start = performance.now()
    await new Promise((resolve) => {
      function tick(now) {
        frames.push(now)
        if (now - start >= ms) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    if (po) po.disconnect()

    let maxFrameMs = 0
    for (let i = 1; i < frames.length; i++) {
      const dt = frames[i] - frames[i - 1]
      if (dt > maxFrameMs) maxFrameMs = dt
    }
    const totalMs = frames.length > 1 ? frames[frames.length - 1] - frames[0] : ms
    const fps = frames.length > 1 ? Number((((frames.length - 1) * 1000) / totalMs).toFixed(1)) : 0
    const mem = performance.memory
      ? {
          usedJSHeapMB: Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)),
          totalJSHeapMB: Number((performance.memory.totalJSHeapSize / (1024 * 1024)).toFixed(2)),
        }
      : null
    return {
      fps,
      frameCount: frames.length,
      maxFrameMs: Number(maxFrameMs.toFixed(1)),
      longTaskCount: longTasks.length,
      memory: mem,
    }
  }, durationMs)
}

async function run() {
  const devPort = await getFreePort()
  const devBaseUrl = `http://127.0.0.1:${devPort}`

  const results = {
    executedAt: new Date().toISOString(),
    environment: {},
    checks: [],
    contrastSamples: [],
    resolutions: [],
    dpiChecks: [],
    performance: {},
    screenshots: [],
    consoleErrors: [],
    pageErrors: [],
  }

  let devServer = null
  let browser = null

  try {
    // 1. Production bundle isolation check
    const distAssetsDir = path.join(frontendDir, 'dist', 'assets')
    assert(fs.existsSync(distAssetsDir), 'Run npm run build before test:smoke:scientific')
    const distFiles = fs.readdirSync(distAssetsDir)
    assert(
      distFiles.every((f) => !/studio|playground|scientificproshowcase/i.test(f)),
      'Studio/playground leaked into production dist!',
    )
    results.checks.push({
      name: 'prod-bundle-excludes-studio-and-scientific-demo',
      status: 'PASS',
      detail: `Checked ${distFiles.length} dist assets; zero Studio/demo chunks.`,
    })

    devServer = await startViteServer(
      ['--host', '127.0.0.1', '--port', String(devPort), '--strictPort'],
      `${devBaseUrl}/dev/twin-ui`,
    )

    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
    })

    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    const page = await context.newPage()
    page.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => results.pageErrors.push(err.message))

    async function shoot(filename) {
      const p = path.join(screenshotDir, filename)
      await page.screenshot({ path: p })
      results.screenshots.push(p)
      return p
    }

    // 2. Navigate directly to Scientific Pro Layouts (SP-L01 / SP-L03 Workbenches)
    await page.goto(`${devBaseUrl}/dev/twin-ui/scientific-pro/layouts`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="section-scientific"]')
    await page.waitForSelector('[data-testid="sp-tab-workbenches"]')
    await page.waitForTimeout(550)

    results.environment = await page.evaluate(() => {
      const c = document.createElement('canvas')
      const gl = c.getContext('webgl2')
      const dbg = gl ? gl.getExtension('WEBGL_debug_renderer_info') : null
      return {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        dpr: window.devicePixelRatio,
        webgl2Supported: Boolean(gl),
        webglRenderer: gl && dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unavailable',
      }
    })

    const spInitCheck = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="section-scientific"]')
      const svgFrames = root ? root.querySelectorAll('svg.twin-panel__frame').length : -1
      const hasSpHeader = Boolean(root?.querySelector('[data-sp-header="SP-H01"]'))
      return { svgFrames, hasSpHeader }
    })
    assert(spInitCheck.svgFrames === 0, `Scientific Pro rendered ${spInitCheck.svgFrames} industrial SVG frames`)
    assert(spInitCheck.hasSpHeader, 'Scientific Pro header SP-H01 missing on default workbench')
    results.checks.push({
      name: 'sp-zero-industrial-svg-and-sp-h01',
      status: 'PASS',
      detail: 'Verified Scientific Pro workbench renders 0 industrial SVG frames and native SP-H01 header.',
    })

    // 3. Interactive SP-L01 & SP-L03 Workbenches + SP-H01/02/03 switching
    const centerRatio = await page.evaluate(() => {
      const host = document.querySelector('[data-testid="sp-workbench-container"]')
      const left = host?.querySelector('.twin-layout__sidebar--left')
      const right = host?.querySelector('.twin-layout__sidebar--right')
      if (!host || !left || !right) return 0
      const hw = host.getBoundingClientRect().width
      const lw = left.getBoundingClientRect().width
      const rw = right.getBoundingClientRect().width
      return Number((((hw - lw - rw - 48) / hw) * 100).toFixed(1))
    })
    assert(centerRatio >= 55, `SP-L01 unobstructed center width too small: ${centerRatio}%`)

    await page.locator('[data-testid="sp-map-canvas"]').scrollIntoViewIfNeeded()
    const mapBox = await page.locator('[data-testid="sp-map-canvas"]').boundingBox()
    assert(mapBox && mapBox.width > 400, 'Map canvas bounding box invalid')
    await page.mouse.move(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(mapBox.x + mapBox.width / 2 + 45, mapBox.y + mapBox.height / 2 + 25, { steps: 4 })
    await page.mouse.up()
    await page.mouse.wheel(0, -120)
    await page.waitForTimeout(220)
    const zoomedVal = await page.locator('[data-testid="sp-map-canvas"]').getAttribute('data-map-zoom')
    assert(Number(zoomedVal) > 1, `Map wheel zoom failed: zoom=${zoomedVal}`)

    await page.click('[data-testid="sp-station-st-02"]')
    await page.waitForTimeout(200)
    const eventText = await page.locator('[data-testid="sp-wb-event-log"]').textContent()
    assert(eventText?.includes('WET-02'), `Station click did not propagate: ${eventText}`)

    await page.locator('[data-testid="sp-wb-header-switch"] button:has-text("SP-H02")').click()
    await page.waitForTimeout(260)
    const h02CenterDelta = await page.evaluate(() => {
      const header = document.querySelector('[data-sp-header="SP-H02"]')
      const center = header?.querySelector('.sp-header__center-block')
      if (!header || !center) return 999
      const hr = header.getBoundingClientRect()
      const cr = center.getBoundingClientRect()
      return Math.abs(hr.left + hr.width / 2 - (cr.left + cr.width / 2))
    })
    assert(h02CenterDelta <= 2, `SP-H02 center delta too high: ${h02CenterDelta}px`)

    await page.locator('[data-testid="sp-wb-header-switch"] button:has-text("SP-H03")').click()
    await page.waitForTimeout(220)
    await page.click('[data-testid="sp-wb-utility-toggle"]')
    await page.waitForTimeout(240)
    assert(await page.locator('[data-testid="sp-header-utility"]').isVisible(), 'SP-H03 utility band failed to open')

    await page.locator('[data-testid="sp-wb-backdrop-switch"] button:has-text("深色地图")').click()
    await page.waitForTimeout(260)
    await page.locator('[data-testid="sp-wb-backdrop-switch"] button:has-text("浅色矢量")').click()
    await page.locator('[data-testid="sp-wb-layout-switch"] button:has-text("SP-L03")').click()
    await page.waitForTimeout(320)

    results.performance.workbenchBaseline = await sampleFpsAndMemory(page, 1200)
    results.checks.push({
      name: 'interactive-sp-l01-and-sp-l03-workbenches',
      status: 'PASS',
      detail: `SP-L01 unobstructed center=${centerRatio}%, map zoom=${zoomedVal}, SP-H02 delta=${h02CenterDelta.toFixed(1)}px, SP-H03 & SP-L03 verified.`,
    })

    // 4. Multi-Resolution Fullscreen Check on SP-L01
    await page.locator('[data-testid="sp-wb-layout-switch"] button:has-text("SP-L01")').click()
    await page.locator('[data-testid="sp-wb-header-switch"] button:has-text("SP-H01")').click()
    await page.click('[data-testid="sp-wb-fullscreen-btn"]')
    await page.waitForTimeout(320)
    for (const [w, h] of [
      [1920, 1080],
      [1366, 768],
      [2560, 1440],
      [3840, 2160],
    ]) {
      await page.setViewportSize({ width: w, height: h })
      await page.waitForTimeout(280)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      assert(!overflow, `Horizontal overflow on SP-L01 fullscreen at ${w}x${h}`)
      if (w === 1920) await shoot('sp_l01_fullscreen_1920x1080.png')
      results.resolutions.push({ viewport: `${w}x${h}`, horizontalOverflow: overflow, status: 'PASS' })
    }
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.waitForTimeout(260)
    results.checks.push({
      name: 'sp-l01-four-resolutions-zero-overflow',
      status: 'PASS',
      detail: 'Zero horizontal overflow across 1366×768, 1920×1080, 2560×1440, and 3840×2160.',
    })

    // 5. Decorations: Narrow Container Widths (240/280/320/360px)
    await page.click('[data-testid="studio-nav-decorations"]')
    await page.waitForSelector('[data-testid="sp-narrow-container"]')
    for (const nw of [240, 280, 320, 360]) {
      await page.click(`[data-narrow-width="${nw}"]`)
      await page.waitForTimeout(140)
      const clipped = await page.evaluate(() => {
        const box = document.querySelector('[data-testid="sp-narrow-container"]')
        return box ? box.scrollWidth > box.clientWidth + 2 : true
      })
      assert(!clipped, `Narrow container overflowed at ${nw}px`)
    }
    results.checks.push({
      name: 'sp-titles-and-narrow-widths',
      status: 'PASS',
      detail: 'Verified SP-T01..03 zero overflow across 240/280/320/360px widths.',
    })

    // 6. Controls, Metrics & Table: Real Rendered Contrast + -webkit-text-fill-color Check
    await page.click('[data-testid="studio-nav-controls"]')
    await page.waitForSelector('[data-testid="sp-btn-primary"]')
    await page.waitForTimeout(280)

    const btnCheck = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="sp-btn-primary"]')
      const lbl = btn?.querySelector('.twin-btn__label')
      const swThumb = document.querySelector('.twin-switch--on .twin-switch__thumb')
      return {
        color: btn ? getComputedStyle(btn).color : '',
        fill: lbl ? getComputedStyle(lbl).webkitTextFillColor : '',
        bg: btn ? getComputedStyle(btn).backgroundColor : '',
        swRadius: swThumb ? getComputedStyle(swThumb).borderRadius : '999px',
      }
    })
    assert(
      btnCheck.color === 'rgb(255, 255, 255)' &&
        btnCheck.fill === 'rgb(255, 255, 255)' &&
        btnCheck.bg === 'rgb(36, 93, 181)',
      `SP-B01 primary button painted text regression: ${JSON.stringify(btnCheck)}`,
    )

    // Verify Switch & Slider thumbs directly on their dedicated pages
    await page.click('[data-testid="studio-subnav-twin-switch"]')
    await page.waitForTimeout(160)
    const swCheck = await page.evaluate(() => {
      const t = document.querySelector('.twin-switch--on .twin-switch__thumb')
      return { bg: t ? getComputedStyle(t).backgroundColor : '', r: t ? getComputedStyle(t).borderRadius : '' }
    })
    assert(swCheck.bg === 'rgb(255, 255, 255)' && swCheck.r === '999px', `TwinSwitch thumb regression: ${JSON.stringify(swCheck)}`)

    await page.click('[data-testid="studio-subnav-twin-slider"]')
    await page.waitForTimeout(160)
    const sliderRadius = await page.evaluate(() => {
      const t = document.querySelector('.twin-slider__thumb')
      return t ? getComputedStyle(t).borderRadius : ''
    })
    assert(sliderRadius === '999px', `TwinSlider thumb not circular: ${sliderRadius}`)

    // Verify StatusTag single icon on Metrics page
    await page.click('[data-testid="studio-nav-metrics"]')
    await page.waitForTimeout(220)
    const dotDisplay = await page.evaluate(() => {
      const dot = document.querySelector('.twin-status-tag__dot-wrap')
      return dot ? getComputedStyle(dot).display : ''
    })
    assert(dotDisplay === 'none', `TwinStatusTag duplicate dot-wrap visible: ${dotDisplay}`)

    // Verify SP-TB01 Table header contrast
    await page.click('[data-testid="studio-nav-tables"]')
    await page.waitForSelector('[data-testid="sp-table-preview"]')
    await page.waitForTimeout(220)
    const tableThContrast = await page.evaluate(() => {
      const th = document.querySelector('[data-testid="sp-table-preview"] .twin-table thead th')
      return th ? { fg: getComputedStyle(th).color, bg: getComputedStyle(th).backgroundColor } : null
    })
    assert(tableThContrast && tableThContrast.bg === 'rgb(248, 249, 251)', `SP-TB01 header bg mismatch: ${JSON.stringify(tableThContrast)}`)

    results.checks.push({
      name: 'sp-controls-metrics-table-and-painted-contrast',
      status: 'PASS',
      detail: 'Verified SP-B01 white-on-blue (color & webkitTextFillColor), circular Switch/Slider thumbs, single-icon StatusTag & SP-TB01 table.',
    })

    // 7. Spatial Overlays & Timeline visual regression assertions
    await page.click('[data-testid="studio-nav-spatial"]')
    await page.waitForSelector('[data-testid="sp-tab-gis"]')
    await page.waitForTimeout(250)
    const spatialCheck = await page.evaluate(() => {
      const marker = document.querySelector('[data-testid="sp-tab-gis"] .twin-marker')
      const markerDot = document.querySelector('[data-testid="sp-tab-gis"] .twin-marker__dot')
      const floatHead = document.querySelector('[data-testid="sp-tab-gis"] .twin-float-card__head')
      const floatRow = document.querySelector('[data-testid="sp-tab-gis"] .twin-float-card__row')
      return {
        markerOuterBg: marker ? getComputedStyle(marker).backgroundColor : '',
        markerOuterBorder: marker ? getComputedStyle(marker).borderTopWidth : '',
        markerDotRadius: markerDot ? getComputedStyle(markerDot).borderRadius : '',
        floatHeadBgImg: floatHead ? getComputedStyle(floatHead).backgroundImage : '',
        floatHeadBg: floatHead ? getComputedStyle(floatHead).backgroundColor : '',
        floatRowTopBorder: floatRow ? getComputedStyle(floatRow).borderTopWidth : '',
      }
    })
    assert(
      spatialCheck.markerOuterBg === 'rgba(0, 0, 0, 0)' && spatialCheck.markerOuterBorder === '0px',
      `TwinSpatialMarker outer capsule regression: ${JSON.stringify(spatialCheck)}`,
    )
    assert(spatialCheck.markerDotRadius === '999px', `TwinSpatialMarker dot not circular: ${spatialCheck.markerDotRadius}`)
    assert(
      spatialCheck.floatHeadBgImg === 'none' && spatialCheck.floatHeadBg === 'rgb(255, 255, 255)',
      `TwinFloatingInfoCard header gradient regression: ${JSON.stringify(spatialCheck)}`,
    )
    assert(spatialCheck.floatRowTopBorder === '0px', `TwinFloatingInfoCard row box regression: ${spatialCheck.floatRowTopBorder}`)

    await page.click('[data-testid="studio-nav-timeline"]')
    await page.waitForSelector('[data-testid="sp-timeline-preview"]')
    await page.waitForTimeout(200)
    const timeThumbRadius = await page.evaluate(() => {
      const t = document.querySelector('[data-testid="sp-timeline-preview"] .twin-time__thumb')
      return t ? getComputedStyle(t).borderRadius : ''
    })
    assert(timeThumbRadius === '999px', `TwinTimeController thumb not circular: ${timeThumbRadius}`)

    results.checks.push({
      name: 'sp-spatial-and-timeline-regression-guards',
      status: 'PASS',
      detail: 'Verified transparent outer marker, circular pin dot, flat white info card & circular timeline thumb.',
    })

    // 8. Theme Drawer: family isolation (Industrial HUD excludes light-glass), WCAG accent warning & 20x top-nav family switch stress
    await page.click('[data-testid="studio-theme-drawer-btn"]')
    await page.waitForSelector('[data-testid="studio-theme-drawer"]')
    await page.locator('[data-testid="studio-theme-drawer"] input[type="color"]').evaluate((el) => {
      el.value = '#7eadff'
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await page.waitForTimeout(140)
    assert(await page.locator('[data-testid="accent-contrast-warning"]').isVisible(), 'WCAG contrast guard did not warn on #7EADFF')

    await page.click('[data-testid="studio-family-industrial-hud"]')
    await page.waitForTimeout(180)
    const hudDrawerIsolation = await page.evaluate(() => ({
      hasLightGlass: Boolean(document.querySelector('[data-testid="theme-preset-light-glass"]')),
      hasSpPreset: Boolean(document.querySelector('[data-testid="theme-preset-scientific-pro-blue"]')),
      theme: document.documentElement.dataset.twinTheme,
      family: document.documentElement.dataset.twinFamily,
    }))
    assert(
      !hudDrawerIsolation.hasLightGlass && !hudDrawerIsolation.hasSpPreset && hudDrawerIsolation.family === 'industrial-hud',
      `Industrial HUD drawer leaked light-glass or scientific-pro: ${JSON.stringify(hudDrawerIsolation)}`,
    )

    const tFamStart = Date.now()
    for (let i = 0; i < 20; i++) {
      await page.click(i % 2 === 0 ? '[data-testid="studio-family-scientific-pro"]' : '[data-testid="studio-family-industrial-hud"]')
      await page.waitForTimeout(30)
    }
    const familySwitch20xMs = Date.now() - tFamStart
    await page.click('[data-testid="studio-family-scientific-pro"]')
    await page.click('[data-testid="studio-theme-drawer-btn"]')
    await page.waitForTimeout(180)

    // 20x panel collapse cycles on SP Panels
    await page.click('[data-testid="studio-nav-panels"]')
    await page.waitForSelector('[data-testid="sp-panel-live-preview"]')
    const tColStart = Date.now()
    const collapseBtn = page.locator('[data-testid="sp-panel-live-preview"] .twin-panel__collapse-btn').first()
    for (let i = 0; i < 20; i++) {
      await collapseBtn.click()
      await page.waitForTimeout(25)
    }
    const panelCollapse20xMs = Date.now() - tColStart

    // Post-stress FPS sample on active SP Charts gallery
    await page.click('[data-testid="studio-nav-charts"]')
    await page.waitForSelector('[data-testid="p1-chart-matrix"]')
    await page.waitForTimeout(450)
    results.performance.postStress = await sampleFpsAndMemory(page, 1200)
    results.performance.stressTimingsMs = {
      familyRoundTrip20x: familySwitch20xMs,
      panelCollapse20x: panelCollapse20xMs,
    }
    results.checks.push({
      name: 'lifecycle-20x-stress-and-wcag-accent-guard',
      status: 'PASS',
      detail: `20x family (${familySwitch20xMs}ms), 20x collapse (${panelCollapse20xMs}ms); post-stress FPS=${results.performance.postStress.fps}, longTasks=${results.performance.postStress.longTaskCount}.`,
    })

    // 9. Simulated High-DPI checks (DPR 1.5 and 2.0)
    for (const dpr of [1.5, 2]) {
      const hiCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr })
      const hiPage = await hiCtx.newPage()
      await hiPage.goto(`${devBaseUrl}/dev/twin-ui/scientific-pro/layouts`, { waitUntil: 'networkidle' })
      await hiPage.waitForSelector('[data-testid="sp-tab-workbenches"]')
      await hiPage.waitForTimeout(400)
      const measuredDpr = await hiPage.evaluate(() => window.devicePixelRatio)
      const hiOverflow = await hiPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      assert(!hiOverflow, `Overflow at simulated DPR ${dpr}`)
      results.dpiChecks.push({ simulatedDpr: dpr, measuredDpr, horizontalOverflow: hiOverflow, status: 'PASS' })
      await hiCtx.close()
    }
    results.checks.push({
      name: 'simulated-high-dpi-1.5x-and-2x',
      status: 'PASS',
      detail: 'Simulated DPR 1.5 and 2.0 verified with 0 overflow.',
    })

    assert(results.consoleErrors.length === 0, `Console errors: ${results.consoleErrors.join(' | ')}`)
    assert(results.pageErrors.length === 0, `Page errors: ${results.pageErrors.join(' | ')}`)

    fs.writeFileSync(path.join(reportDir, 'smoke-results.json'), JSON.stringify(results, null, 2))
    console.log('\n=== P1.2A Scientific Pro Smoke & QA Matrix PASSED ===')
    console.table(results.checks)
  } finally {
    if (browser) await browser.close()
    await stopProc(devServer?.proc)
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
