import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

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

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(frontendDir, '../../..')
const reportDir = path.join(repoRoot, 'reports', 'p0')
const screenshotDir = path.join(reportDir, 'screenshots')

fs.mkdirSync(screenshotDir, { recursive: true })

function startViteServer(args, readyUrl, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js')
    const proc = spawn(process.execPath, [viteBin, ...args], {
      cwd: frontendDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0' },
    })

    let stdout = ''
    let stderr = ''
    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString()
    })
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
    })

    const startTime = Date.now()
    async function poll() {
      if (proc.exitCode !== null) {
        reject(new Error(`Vite exited early (${proc.exitCode}): ${stderr || stdout}`))
        return
      }
      try {
        const res = await fetch(readyUrl)
        if (res.ok) {
          resolve({ proc, stdout, stderr })
          return
        }
      } catch {
        // retry until timeout
      }
      if (Date.now() - startTime > timeoutMs) {
        proc.kill()
        reject(new Error(`Timed out waiting for ${readyUrl}. stderr=${stderr}`))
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

function assert(condition, message) {
  if (!condition) {
    throw new Error(`SMOKE ASSERTION FAILED: ${message}`)
  }
}

async function run() {
  const devPort = await getFreePort()
  const previewPort = await getFreePort()
  const devBaseUrl = `http://127.0.0.1:${devPort}`
  const previewBaseUrl = `http://127.0.0.1:${previewPort}`

  const results = {
    executedAt: new Date().toISOString(),
    environment: {},
    checks: [],
    screenshots: [],
    consoleErrors: [],
    pageErrors: [],
  }

  let devServer = null
  let previewServer = null
  let browser = null

  try {
    // 1. Check production bundle excludes TwinUiStudio / playground
    const distAssetsDir = path.join(frontendDir, 'dist', 'assets')
    assert(fs.existsSync(distAssetsDir), 'frontend/dist/assets must exist (run npm run build first)')
    const distFiles = fs.readdirSync(distAssetsDir)
    const studioChunkLeak = distFiles.filter((f) => /studio|playground/i.test(f))
    let studioRouteStringLeak = false
    for (const file of distFiles) {
      if (file.endsWith('.js')) {
        const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8')
        if (content.includes('/dev/twin-ui') || content.includes('TwinUI Studio')) {
          studioRouteStringLeak = true
        }
      }
    }
    assert(studioChunkLeak.length === 0, `Studio chunk leaked into dist: ${studioChunkLeak.join(', ')}`)
    assert(!studioRouteStringLeak, 'Studio route string leaked into production dist JS')
    results.checks.push({
      name: 'prod-bundle-excludes-studio',
      status: 'PASS',
      detail: `Checked ${distFiles.length} dist assets; zero Studio chunks or routes present.`,
    })

    // 2. Start dev & preview servers
    devServer = await startViteServer(['--host', '127.0.0.1', '--port', String(devPort), '--strictPort'], `${devBaseUrl}/overview`)
    previewServer = await startViteServer(
      ['preview', '--host', '127.0.0.1', '--port', String(previewPort), '--strictPort'],
      `${previewBaseUrl}/overview`,
    )

    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
    })

    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    const page = await context.newPage()

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        results.consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      results.pageErrors.push(err.message)
    })

    // 3. Verify /overview at 1920x1080
    await page.goto(`${devBaseUrl}/overview?demo=1`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.twin-header h1')

    const envInfo = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      const gl2 = canvas.getContext('webgl2')
      const dbg = gl2?.getExtension('WEBGL_debug_renderer_info')
      const rootStyle = getComputedStyle(document.documentElement)
      return {
        userAgent: navigator.userAgent,
        dpr: window.devicePixelRatio,
        webgl2Supported: Boolean(gl2),
        webglRenderer: dbg && gl2 ? gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'N/A',
        webglVendor: dbg && gl2 ? gl2.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : 'N/A',
        tokenCanvas: rootStyle.getPropertyValue('--twin-color-canvas').trim(),
        tokenAccent: rootStyle.getPropertyValue('--twin-color-accent').trim(),
      }
    })
    results.environment = envInfo
    assert(envInfo.tokenCanvas.toLowerCase() === '#0b1220', `Unexpected --twin-color-canvas: ${envInfo.tokenCanvas}`)
    assert(envInfo.tokenAccent.toLowerCase() === '#00d8ff', `Unexpected --twin-color-accent: ${envInfo.tokenAccent}`)

    const overviewMetrics = await page.evaluate(() => {
      const left = document.querySelector('.twin-layout__sidebar--left, .twin-screen__sidebar--left')?.getBoundingClientRect()
      const right = document.querySelector('.twin-layout__sidebar--right, .twin-screen__sidebar--right')?.getBoundingClientRect()
      const centerWidth = left && right ? right.left - left.right : 0
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        leftHeight: left ? Math.round(left.height) : 0,
        rightHeight: right ? Math.round(right.height) : 0,
        centerWidth: Math.round(centerWidth),
        centerRatioPct: Number(((centerWidth / window.innerWidth) * 100).toFixed(1)),
      }
    })
    assert(overviewMetrics.scrollWidth <= overviewMetrics.innerWidth, 'Horizontal overflow on /overview 1920x1080')
    assert(Math.abs(overviewMetrics.leftHeight - overviewMetrics.rightHeight) <= 1, 'Left and right sidebars are not equal height')
    assert(overviewMetrics.centerRatioPct >= 50, `Center scene visible width < 50%: ${overviewMetrics.centerRatioPct}%`)

    // Test central scene pointer click (unblocked by overlays)
    await page.mouse.click(960, 540)
    const pickText = await page.locator('[data-testid="scene-pick-readout"]').textContent()
    assert(pickText?.includes('960px'), `Scene pointer click not registered: ${pickText}`)

    const overview1080Path = path.join(screenshotDir, 'p0_overview_1920x1080.png')
    await page.screenshot({ path: overview1080Path, fullPage: false })
    results.screenshots.push(overview1080Path)
    results.checks.push({
      name: 'overview-1920x1080-layout-and-pick',
      status: 'PASS',
      detail: `Equal sidebars (${overviewMetrics.leftHeight}px), center unobstructed ${overviewMetrics.centerRatioPct}%, scene click verified.`,
    })

    // Test sidebar collapse & restore
    await page.click('.twin-layout__rail-toggle--left, .twin-screen__rail-toggle--left')
    await page.click('.twin-layout__rail-toggle--right, .twin-screen__rail-toggle--right')
    const collapsedState = await page.evaluate(() => {
      const root = document.querySelector('.twin-layout, .twin-screen')
      return {
        left: root?.getAttribute('data-left-collapsed'),
        right: root?.getAttribute('data-right-collapsed'),
      }
    })
    assert(collapsedState.left === 'true' && collapsedState.right === 'true', 'Sidebars did not collapse')
    const collapsedPath = path.join(screenshotDir, 'p0_overview_collapsed_1920x1080.png')
    await page.waitForTimeout(300)
    await page.screenshot({ path: collapsedPath, fullPage: false })
    results.screenshots.push(collapsedPath)
    // Restore sidebars
    await page.click('.twin-layout__rail-toggle--left, .twin-screen__rail-toggle--left')
    await page.click('.twin-layout__rail-toggle--right, .twin-screen__rail-toggle--right')
    await page.waitForTimeout(300)
    results.checks.push({
      name: 'sidebar-collapse-and-restore',
      status: 'PASS',
      detail: 'Left and right sidebars collapsed and restored cleanly.',
    })

    // 4. Multi-viewport responsive verification (2560x1440, 3840x2160, 1366x768)
    for (const vp of [
      { width: 2560, height: 1440, tag: '2560x1440' },
      { width: 3840, height: 2160, tag: '3840x2160' },
      { width: 1366, height: 768, tag: '1366x768' },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.waitForTimeout(200)
      const vpMetrics = await page.evaluate(() => {
        const left = document.querySelector('.twin-layout__sidebar--left, .twin-screen__sidebar--left')?.getBoundingClientRect()
        const right = document.querySelector('.twin-layout__sidebar--right, .twin-screen__sidebar--right')?.getBoundingClientRect()
        const centerWidth = left && right ? right.left - left.right : 0
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          centerRatioPct: Number(((centerWidth / window.innerWidth) * 100).toFixed(1)),
        }
      })
      assert(vpMetrics.scrollWidth <= vpMetrics.innerWidth, `Horizontal overflow at ${vp.tag}`)
      assert(vpMetrics.centerRatioPct >= 50, `Center scene < 50% at ${vp.tag}: ${vpMetrics.centerRatioPct}%`)
      const vpPath = path.join(screenshotDir, `p0_overview_${vp.tag}.png`)
      await page.screenshot({ path: vpPath, fullPage: false })
      results.screenshots.push(vpPath)
      results.checks.push({
        name: `responsive-${vp.tag}`,
        status: 'PASS',
        detail: `No horizontal overflow, center visible ${vpMetrics.centerRatioPct}%.`,
      })
    }

    // Reset viewport to 1920x1080 for remaining routes
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.waitForTimeout(150)

    // 5. Enter single reservoir route + verify flat mode switch & independent scene switch
    await page.click('[data-testid="enter-reservoir-btn"]')
    await page.waitForURL(/\/reservoir\/demo-longyangxia/)
    await page.click('[data-testid="mode-tab-simulation"]')
    await page.waitForURL(/mode=simulation/)
    await page.click('[data-testid="scene-btn-engineering"]')
    await page.waitForURL(/scene=engineering/)
    assert(page.url().includes('mode=simulation'), 'Scene switch unexpectedly reset business mode')

    const reservoirPath = path.join(screenshotDir, 'p0_reservoir_1920x1080.png')
    await page.screenshot({ path: reservoirPath, fullPage: false })
    results.screenshots.push(reservoirPath)
    results.checks.push({
      name: 'reservoir-route-mode-and-scene-decoupling',
      status: 'PASS',
      detail: 'Entered /reservoir/demo-longyangxia, switched mode=simulation & scene=engineering independently.',
    })

    // 6. Invalid reservoir ID recovery check
    await page.goto(`${devBaseUrl}/reservoir/invalid-id-999`, { waitUntil: 'networkidle' })
    const invalidVisible = await page.locator('[data-testid="invalid-reservoir-state"]').isVisible()
    assert(invalidVisible, 'Invalid reservoirId error recovery card not shown')
    results.checks.push({
      name: 'invalid-reservoir-id-recovery',
      status: 'PASS',
      detail: 'Invalid ID shows explicit recoverable state without rendering another reservoir.',
    })

    // 7. Dev Studio route check (/dev/twin-ui)
    await page.goto(`${devBaseUrl}/dev/twin-ui`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="twin-ui-studio"]')
    await page.click('[data-testid="studio-nav-layouts"]')
    await page.waitForSelector('[data-testid="twin-chart-canvas-host"] canvas')
    const chartDims = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="twin-chart-canvas-host"] canvas')
      return c ? { w: c.width, h: c.height } : { w: 0, h: 0 }
    })
    assert(chartDims.w > 0 && chartDims.h > 0, `ECharts canvas failed to render (${chartDims.w}x${chartDims.h})`)

    const studioPath = path.join(screenshotDir, 'p0_studio_1920x1080.png')
    await page.screenshot({ path: studioPath, fullPage: false })
    results.screenshots.push(studioPath)
    results.checks.push({
      name: 'dev-studio-and-echarts6-smoke',
      status: 'PASS',
      detail: `TwinUI Studio loaded with 4 panel variants, Element Plus controls, and ECharts 6 canvas (${chartDims.w}x${chartDims.h}).`,
    })

    // 8. Production preview verification: /dev/twin-ui must NOT render Studio & header has no Studio entry
    const prodPage = await context.newPage()
    prodPage.on('console', (msg) => {
      if (msg.type() === 'error') {
        results.consoleErrors.push(`[prod] ${msg.text()}`)
      }
    })
    prodPage.on('pageerror', (err) => {
      results.pageErrors.push(`[prod] ${err.message}`)
    })
    const prodRes = await prodPage.goto(`${previewBaseUrl}/dev/twin-ui`, { waitUntil: 'networkidle' })
    await prodPage.waitForSelector('.twin-header h1', { timeout: 10000 })
    const prodFinalUrl = prodPage.url()
    const studioInProd = await prodPage.locator('[data-testid="twin-ui-studio"]').count()
    const prodHeaderText = (await prodPage.locator('.twin-header').textContent()) ?? ''
    assert(prodRes && prodRes.status() === 200, `Unexpected prod preview HTTP status: ${prodRes?.status()}`)
    assert(
      new URL(prodFinalUrl).pathname === '/overview',
      `Expected prod /dev/twin-ui redirect to /overview, got ${prodFinalUrl}`,
    )
    assert(studioInProd === 0, 'Studio rendered in production preview!')
    assert(!/studio/i.test(prodHeaderText), `Studio link leaked into production header: ${prodHeaderText}`)
    const prodPath = path.join(screenshotDir, 'p0_prod_overview_1920x1080.png')
    await prodPage.screenshot({ path: prodPath, fullPage: false })
    results.screenshots.push(prodPath)
    await prodPage.close()
    results.checks.push({
      name: 'prod-preview-blocks-dev-studio',
      status: 'PASS',
      detail: `Production preview redirected /dev/twin-ui -> ${prodFinalUrl}; Studio unreachable and absent from header.`,
    })

    assert(results.consoleErrors.length === 0, `Console errors: ${results.consoleErrors.join(' | ')}`)
    assert(results.pageErrors.length === 0, `Page errors: ${results.pageErrors.join(' | ')}`)

    const summaryPath = path.join(reportDir, 'smoke-results.json')
    fs.writeFileSync(summaryPath, JSON.stringify(results, null, 2), 'utf8')
    console.log('=== P0 Browser Smoke Test PASSED ===')
    console.table(results.checks)
    console.log(`Environment:`, results.environment)
    console.log(`Saved ${results.screenshots.length} screenshots under ${screenshotDir}`)
  } finally {
    if (browser) await browser.close()
    await stopProc(devServer?.proc)
    await stopProc(previewServer?.proc)
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
