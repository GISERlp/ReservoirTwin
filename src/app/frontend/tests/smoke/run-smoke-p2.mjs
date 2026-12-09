import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(frontendDir, '../../..')
const reportDir = path.join(repoRoot, 'reports', 'p2')
const screenshotDir = path.join(reportDir, 'screenshots')
const videoTempDir = path.join(reportDir, '.video-tmp')
const finalVideoPath = path.join(reportDir, 'p2_interaction_walkthrough.webm')

fs.mkdirSync(screenshotDir, { recursive: true })
fs.mkdirSync(videoTempDir, { recursive: true })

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
  if (!cond) throw new Error(`P2 SMOKE FAILED: ${msg}`)
}

async function measureLayoutGeometry(page) {
  return page.evaluate(() => {
    const left = document.querySelector('.twin-layout__sidebar--left')?.getBoundingClientRect()
    const right = document.querySelector('.twin-layout__sidebar--right')?.getBoundingClientRect()
    const centerWidth = left && right ? right.left - left.right : 0
    const leftSlot = document.querySelector('.twin-header__left-slot')?.getBoundingClientRect()
    const titleH1 = document.querySelector('.twin-header h1')?.getBoundingClientRect()
    const toolbar = document.querySelector('.twin-layout__toolbar')?.getBoundingClientRect()
    const timeline = document.querySelector('.twin-layout__timeline-dock')?.getBoundingClientRect()
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      leftHeight: left ? Math.round(left.height) : 0,
      rightHeight: right ? Math.round(right.height) : 0,
      centerRatioPct: Number(((centerWidth / window.innerWidth) * 100).toFixed(1)),
      headerOverlap:
        Boolean(leftSlot && titleH1 && leftSlot.width > 0 && leftSlot.right > titleH1.left + 1),
      toolbarTimelineOverlap: Boolean(
        toolbar &&
          timeline &&
          !(
            toolbar.right <= timeline.left ||
            toolbar.left >= timeline.right ||
            toolbar.bottom <= timeline.top ||
            toolbar.top >= timeline.bottom
          ),
      ),
    }
  })
}

async function run() {
  const appPort = await getFreePort()
  const studioPort = await getFreePort()
  const previewPort = await getFreePort()
  const appBaseUrl = `http://127.0.0.1:${appPort}`
  const studioBaseUrl = `http://127.0.0.1:${studioPort}`
  const previewBaseUrl = `http://127.0.0.1:${previewPort}`

  const results = {
    executedAt: new Date().toISOString(),
    checks: [],
    screenshots: [],
    videoPath: null,
    consoleErrors: [],
    pageErrors: [],
  }

  let appServer = null
  let studioServer = null
  let previewServer = null
  let browser = null

  try {
    // 0. Build output check: Studio paths/labels absent from production dist
    const distAssetsDir = path.join(frontendDir, 'dist', 'assets')
    assert(fs.existsSync(distAssetsDir), 'Run npm run build before test:smoke:p2')
    const distJsFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'))
    for (const file of distJsFiles) {
      const txt = fs.readFileSync(path.join(distAssetsDir, file), 'utf8')
      assert(!txt.includes('/dev/twin-ui'), `Dev Studio path leaked into dist/assets/${file}`)
      assert(!txt.includes('TwinUI Studio'), `Dev Studio title leaked into dist/assets/${file}`)
    }
    results.checks.push({
      name: 'prod-bundle-excludes-studio-strings',
      status: 'PASS',
      detail: `Checked ${distJsFiles.length} built JS bundles; zero Studio leaks.`,
    })

    appServer = await startViteServer(
      ['--mode', 'app', '--host', '127.0.0.1', '--port', String(appPort), '--strictPort'],
      `${appBaseUrl}/overview`,
    )
    studioServer = await startViteServer(
      ['--mode', 'studio', '--host', '127.0.0.1', '--port', String(studioPort), '--strictPort'],
      `${studioBaseUrl}/dev/twin-ui`,
    )
    previewServer = await startViteServer(
      ['preview', '--host', '127.0.0.1', '--port', String(previewPort), '--strictPort'],
      `${previewBaseUrl}/overview`,
    )

    browser = await chromium.launch({ channel: 'chrome', headless: true })

    // 1. Record P2 Interactive Walkthrough Video via CDP Screencast + system ffmpeg (1280x720 WebM)
    const videoContext = await browser.newContext({
      viewport: { width: 1280, height: 720 },
    })
    const vPage = await videoContext.newPage()
    const cdp = await videoContext.newCDPSession(vPage)
    let frameIndex = 0
    const pendingWrites = []
    cdp.on('Page.screencastFrame', async ({ data, sessionId }) => {
      frameIndex += 1
      const file = path.join(videoTempDir, `frame_${String(frameIndex).padStart(4, '0')}.png`)
      pendingWrites.push(fs.promises.writeFile(file, Buffer.from(data, 'base64')))
      try {
        await cdp.send('Page.screencastFrameAck', { sessionId })
      } catch {
        // page closing
      }
    })
    await cdp.send('Page.startScreencast', {
      format: 'png',
      maxWidth: 1280,
      maxHeight: 720,
      everyNthFrame: 1,
    })

    await vPage.goto(`${appBaseUrl}/overview?demo=1`, { waitUntil: 'networkidle' })
    await vPage.waitForSelector('[data-testid="basin-reservoir-table"]')
    await vPage.fill('[data-testid="basin-search-input"]', '拉西瓦')
    await vPage.waitForTimeout(300)
    await vPage.fill('[data-testid="basin-search-input"]', '')
    await vPage.locator('[data-testid="basin-reservoir-table"] tbody tr:has-text("拉西瓦")').click()
    await vPage.waitForTimeout(300)
    await vPage.locator('[data-feature-id="demo-lijiaxia"] button').click()
    await vPage.waitForTimeout(300)
    await vPage.locator('[data-testid="basin-reservoir-table"] tbody tr:has-text("龙羊峡")').click()
    await vPage.waitForTimeout(300)
    await vPage.click('[data-testid="enter-reservoir-btn"]')
    await vPage.waitForURL(/\/reservoir\/demo-longyangxia/)
    await vPage.waitForTimeout(350)
    await vPage.click('[data-testid="monitor-history-toggle"]')
    await vPage.waitForTimeout(300)
    await vPage.click('[data-testid="mode-tab-video"]')
    await vPage.waitForURL(/mode=video/)
    await vPage.waitForTimeout(300)
    await vPage.locator('[data-testid="video-presentation-segmented"] button:has-text("2×2")').click()
    await vPage.waitForTimeout(350)
    await vPage.click('[data-testid="video-grid-back-float-btn"]')
    await vPage.waitForTimeout(250)
    await vPage.click('[data-testid="mode-tab-simulation"]')
    await vPage.waitForURL(/mode=simulation/)
    await vPage.waitForTimeout(300)
    await vPage.click('[data-testid="sim-create-snapshot-btn"]')
    await vPage.click('[data-testid="sim-play-toggle"]')
    await vPage.waitForTimeout(300)
    await vPage.click('[data-testid="scene-btn-engineering"]')
    await vPage.waitForURL(/scene=engineering/)
    await vPage.waitForTimeout(350)
    await vPage.click('[data-testid="back-to-overview-btn"]')
    await vPage.waitForURL(/\/overview/)
    await vPage.waitForTimeout(300)

    await cdp.send('Page.stopScreencast')
    await Promise.allSettled(pendingWrites)
    await cdp.detach()
    await videoContext.close()

    assert(frameIndex >= 5, `Expected screencast frames >= 5, got ${frameIndex}`)
    if (fs.existsSync(finalVideoPath)) fs.unlinkSync(finalVideoPath)
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '6',
        '-i',
        path.join(videoTempDir, 'frame_%04d.png'),
        '-c:v',
        'libvpx',
        '-b:v',
        '1500k',
        '-pix_fmt',
        'yuv420p',
        finalVideoPath,
      ],
      { stdio: 'pipe' },
    )
    try {
      fs.rmSync(videoTempDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 })
    } catch {
      // ignore transient Windows file lock on temp video frames
    }
    assert(fs.existsSync(finalVideoPath) && fs.statSync(finalVideoPath).size > 1000, 'Video recording missing/empty')
    results.videoPath = finalVideoPath
    results.checks.push({
      name: 'interactive-walkthrough-video',
      status: 'PASS',
      detail: `Recorded ${frameIndex} CDP screencast frames -> ${finalVideoPath} (${fs.statSync(finalVideoPath).size} bytes).`,
    })

    // 2. Main assertion context at 1920x1080
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
    const page = await context.newPage()
    page.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => results.pageErrors.push(err.message))

    // 2a. Basin overview (/overview): pre-seed poisoned localStorage + L01 + H-11 telemetry-circuit + sync/zoom/layers
    await page.goto(`${appBaseUrl}/overview?demo=1`, { waitUntil: 'networkidle' })
    await page.evaluate(() => {
      window.localStorage.setItem('twin-ui-style-config-v1', JSON.stringify({ theme: 'light-glass' }))
      window.localStorage.setItem(
        'twin-ui-style-config-v2',
        JSON.stringify({ version: 2, family: 'scientific-pro', theme: 'scientific-pro-blue' }),
      )
    })
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('.twin-layout[data-layout-template="L01"]')

    const overviewThemeAndHeader = await page.evaluate(() => {
      const root = document.documentElement
      const cs = getComputedStyle(root)
      const hdr = document.querySelector('.twin-header')
      return {
        theme: root.getAttribute('data-twin-theme'),
        mode: root.getAttribute('data-twin-mode'),
        family: root.getAttribute('data-twin-family'),
        canvas: cs.getPropertyValue('--twin-color-canvas').trim().toLowerCase(),
        accent: cs.getPropertyValue('--twin-color-accent').trim().toLowerCase(),
        headerVariant: hdr?.getAttribute('data-header-variant'),
        headerFx: hdr?.getAttribute('data-header-fx'),
        headerPulse: hdr?.getAttribute('data-header-pulse'),
        hasStudioText: /studio/i.test(hdr?.textContent ?? ''),
      }
    })
    assert(
      overviewThemeAndHeader.theme === 'industrial-hud' &&
        overviewThemeAndHeader.mode === 'dark' &&
        overviewThemeAndHeader.canvas === '#0b1220' &&
        overviewThemeAndHeader.accent === '#00d8ff',
      `Stale localStorage leaked light theme into /overview: ${JSON.stringify(overviewThemeAndHeader)}`,
    )
    assert(
      overviewThemeAndHeader.headerVariant === 'telemetry-circuit' &&
        overviewThemeAndHeader.headerFx === 'full' &&
        overviewThemeAndHeader.headerPulse === 'symmetric' &&
        !overviewThemeAndHeader.hasStudioText,
      `Header mismatch or Studio link leaked into /overview: ${JSON.stringify(overviewThemeAndHeader)}`,
    )
    assert(
      (await page.locator('.twin-panel__collapse-btn').count()) === 0,
      'Unexpected sidebar TwinPanel collapse buttons found on /overview',
    )

    await page.locator('[data-testid="basin-reservoir-table"] tbody tr:has-text("拉西瓦")').click()
    assert(new URL(page.url()).pathname === '/overview', 'Table click must NOT leave /overview')
    let rightDetail = await page.locator('[data-testid="selected-reservoir-panel"]').textContent()
    assert(rightDetail?.includes('拉西瓦'), 'Right panel did not sync on table selection')

    await page.locator('[data-feature-id="demo-lijiaxia"] button').click()
    assert(new URL(page.url()).pathname === '/overview', 'Marker click must NOT leave /overview')
    rightDetail = await page.locator('[data-testid="selected-reservoir-panel"]').textContent()
    assert(rightDetail?.includes('李家峡'), 'Right panel did not sync on marker selection')

    await page.locator('[data-testid="basin-reservoir-table"] tbody tr:has-text("待接入空白站点")').click()
    const emptyNoticeVisible = await page.locator('[data-testid="basin-empty-reservoir-state"]').isVisible()
    assert(emptyNoticeVisible, 'Empty-data notice not visible when selecting demo-empty-node')

    // Re-select demo-longyangxia, zoom + layer toggle + canvas pick
    await page.locator('[data-testid="basin-reservoir-table"] tbody tr:has-text("龙羊峡")').click()
    await page.locator('[aria-label="放大视图"]').click()
    const zoomedVal = await page.locator('[data-testid="scene-canvas"]').getAttribute('data-scene-zoom')
    assert(Number(zoomedVal) > 1, `Expected zoom > 1 after toolbar zoom-in, got ${zoomedVal}`)

    await page.locator('[data-testid="basin-layer-dock"] button:has-text("水库工程")').click()
    assert(
      (await page.locator('[data-feature-id="demo-longyangxia"]').count()) === 0,
      'Layer toggle did not hide reservoir markers',
    )
    await page.locator('[data-testid="basin-layer-dock"] button:has-text("水库工程")').click()
    assert(
      (await page.locator('[data-feature-id="demo-longyangxia"]').count()) === 1,
      'Layer toggle did not restore reservoir markers',
    )

    await page.mouse.click(960, 540)
    const pickText = await page.locator('[data-testid="scene-pick-readout"]').textContent()
    assert(pickText?.includes('960px'), `Blank canvas pick failed: ${pickText}`)

    const overview1080 = path.join(screenshotDir, 'p2_overview_1920x1080.png')
    await page.screenshot({ path: overview1080 })
    results.screenshots.push(overview1080)
    results.checks.push({
      name: 'overview-sync-layers-pick-empty-state',
      status: 'PASS',
      detail: 'List <-> marker <-> right detail sync without navigation, empty-node warning, zoom, layer toggle & canvas pick verified.',
    })

    // 2b. Enter /reservoir/demo-longyangxia -> L04 + persistent scene mount across modes/scenes
    await page.click('[data-testid="enter-reservoir-btn"]')
    await page.waitForURL(/\/reservoir\/demo-longyangxia/)
    await page.waitForSelector('.twin-layout[data-layout-template="L04"]')
    assert(
      (await page.locator('[data-testid="scene-canvas"]').getAttribute('data-scene-mount-count')) === '1',
      'Initial scene mount count != 1',
    )
    const resHdr = await page.evaluate(() => {
      const hdr = document.querySelector('.twin-header')
      return {
        variant: hdr?.getAttribute('data-header-variant'),
        fx: hdr?.getAttribute('data-header-fx'),
        pulse: hdr?.getAttribute('data-header-pulse'),
        hasStudioText: /studio/i.test(hdr?.textContent ?? ''),
      }
    })
    assert(
      resHdr.variant === 'telemetry-circuit' &&
        resHdr.fx === 'full' &&
        resHdr.pulse === 'symmetric' &&
        !resHdr.hasStudioText,
      `Reservoir header mismatch or Studio leaked: ${JSON.stringify(resHdr)}`,
    )
    assert(
      (await page.locator('.twin-panel__collapse-btn').count()) === 0,
      'Unexpected sidebar TwinPanel collapse buttons found on /reservoir (monitor)',
    )

    // Monitor mode + history timeline toggle + station selection
    await page.click('[data-testid="monitor-history-toggle"]')
    await page.waitForSelector('.twin-layout__timeline-dock')
    await page.locator('[data-testid="monitor-device-table"] tbody tr').first().click()
    await page.waitForSelector('[data-testid="reservoir-feature-popover"]')
    const mon1080 = path.join(screenshotDir, 'p2_reservoir_monitor_1920x1080.png')
    await page.screenshot({ path: mon1080 })
    results.screenshots.push(mon1080)

    // Video mode + L04 native #video-float slot + 2x2 non-destructive overlay + zero AI/PTZ
    await page.click('[data-testid="mode-tab-video"]')
    await page.waitForURL(/mode=video/)
    await page.waitForSelector('.twin-layout__video-float [data-testid="video-float-player"]')
    await page.waitForTimeout(320)
    const vidFloat1080 = path.join(screenshotDir, 'p2_reservoir_video_float_1920x1080.png')
    await page.screenshot({ path: vidFloat1080 })
    results.screenshots.push(vidFloat1080)
    const videoCardText = await page.locator('[data-testid="video-float-player"]').textContent()
    assert(!/PTZ控制面板|智能识别算法/.test(videoCardText ?? ''), 'Unauthorized AI/PTZ UI found in Video mode')
    await page.locator('[data-testid="video-presentation-segmented"] button:has-text("2×2")').click()
    await page.waitForSelector('[data-testid="video-grid-overlay"]')
    await page.waitForTimeout(320)
    assert(
      (await page.locator('[data-testid="scene-canvas"]').getAttribute('data-scene-mount-count')) === '1',
      'Video 2x2 grid unmounted central scene',
    )
    const vid1080 = path.join(screenshotDir, 'p2_reservoir_video_1920x1080.png')
    await page.screenshot({ path: vid1080 })
    results.screenshots.push(vid1080)
    await page.click('[data-testid="video-grid-back-float-btn"]')

    // Simulation mode + snapshot + play + engineering scene preservation + exit stop
    await page.click('[data-testid="mode-tab-simulation"]')
    await page.waitForURL(/mode=simulation/)
    await page.waitForSelector('[data-testid="sim-isolation-banner"]')
    await page.click('[data-testid="sim-create-snapshot-btn"]')
    await page.waitForSelector('[data-testid="scene-sim-visual-badge"]')
    await page.click('[data-testid="sim-play-toggle"]')
    assert(
      (await page.locator('[data-testid="sim-play-toggle"]').textContent())?.includes('暂停'),
      'Simulation play state did not activate',
    )
    await page.click('[data-testid="scene-btn-engineering"]')
    await page.waitForURL(/scene=engineering/)
    assert(page.url().includes('mode=simulation'), 'Scene switch reset simulation mode')
    assert(
      (await page.locator('[data-testid="scene-canvas"]').getAttribute('data-scene-mount-count')) === '1',
      'Scene/mode transitions recreated central BusinessSceneStage',
    )
    const sim1080 = path.join(screenshotDir, 'p2_reservoir_simulation_1920x1080.png')
    await page.screenshot({ path: sim1080 })
    results.screenshots.push(sim1080)

    await page.click('[data-testid="mode-tab-monitor"]')
    await page.waitForURL(/mode=monitor/)
    assert(page.url().includes('scene=engineering'), 'Mode switch reset engineering scene')
    assert(
      (await page.locator('[data-testid="scene-sim-visual-badge"]').count()) === 0,
      'Simulation overlay persisted after switching back to monitor mode',
    )
    results.checks.push({
      name: 'single-reservoir-modes-scene-persistence-and-cleanup',
      status: 'PASS',
      detail: 'Central scene stayed mounted (mountCount=1) across monitor/video/simulation + reservoir/engineering transitions.',
    })

    // 2c. SPA return restores /overview selection & viewport, then switcher, Back/Forward & reload
    await page.click('[data-testid="back-to-overview-btn"]')
    await page.waitForURL(/\/overview/)
    const restoredZoom = await page.locator('[data-testid="scene-canvas"]').getAttribute('data-scene-zoom')
    const restoredDetail = await page.locator('[data-testid="selected-reservoir-panel"]').textContent()
    assert(Number(restoredZoom) > 1, `Overview viewport zoom did not restore after returning: ${restoredZoom}`)
    assert(restoredDetail?.includes('龙羊峡'), 'Overview selection did not restore to 龙羊峡 after returning')

    await page.click('[data-testid="enter-reservoir-btn"]')
    await page.waitForURL(/\/reservoir\/demo-longyangxia/)
    await page.locator('[data-testid="reservoir-switcher"] .el-select__wrapper').click()
    await page.locator('.twin-select-popper .el-select-dropdown__item:has-text("拉西瓦")').click()
    await page.waitForURL(/\/reservoir\/demo-laxiwa/)

    await page.click('[data-testid="scene-btn-engineering"]')
    await page.waitForURL(/scene=engineering/)
    await page.goBack()
    await page.waitForURL(/scene=reservoir/)
    await page.goForward()
    await page.waitForURL(/scene=engineering/)

    await page.goto(`${appBaseUrl}/reservoir/demo-laxiwa?mode=simulation&scene=engineering`, {
      waitUntil: 'networkidle',
    })
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="sim-isolation-banner"]')
    assert(
      page.url().includes('/reservoir/demo-laxiwa') &&
        page.url().includes('mode=simulation') &&
        page.url().includes('scene=engineering'),
      'Reload did not preserve reservoirId, mode, and scene',
    )

    await page.click('[data-testid="back-to-overview-btn"]')
    await page.waitForURL(/\/overview/)
    results.checks.push({
      name: 'switcher-history-reload-and-overview-restore',
      status: 'PASS',
      detail: 'Overview zoom & selection restored on return; switcher, Back/Forward & reload preserved state.',
    })

    // 2d. Invalid reservoir ID recovery + empty-data single reservoir view
    await page.goto(`${appBaseUrl}/reservoir/demo-empty-node?mode=monitor`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="reservoir-empty-data-panel"]')

    await page.goto(`${appBaseUrl}/reservoir/invalid-p2-id`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="invalid-reservoir-state"]')
    assert((await page.locator('.twin-layout__sidebar').count()) === 0, 'Sidebars should hide on invalid ID')
    const invalid1080 = path.join(screenshotDir, 'p2_reservoir_invalid_id_1920x1080.png')
    await page.screenshot({ path: invalid1080 })
    results.screenshots.push(invalid1080)
    await page.click('[data-testid="invalid-recover-btn"]')
    await page.waitForURL(/\/overview/)
    results.checks.push({
      name: 'empty-reservoir-and-invalid-id-recovery',
      status: 'PASS',
      detail: 'Explicit empty-data panel on demo-empty-node & recoverable guard on invalid-p2-id verified.',
    })

    // 3. Responsive Sweep across 4 required viewports (1366x768, 1920x1080, 2560x1440, 3840x2160)
    for (const vp of [
      { width: 2560, height: 1440, tag: '2560x1440' },
      { width: 3840, height: 2160, tag: '3840x2160' },
      { width: 1366, height: 768, tag: '1366x768' },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.waitForTimeout(200)
      const g = await measureLayoutGeometry(page)
      assert(g.scrollWidth <= g.innerWidth, `/overview horizontal overflow at ${vp.tag}`)
      assert(g.centerRatioPct >= 50, `/overview center < 50% at ${vp.tag}: ${g.centerRatioPct}%`)
      assert(Math.abs(g.leftHeight - g.rightHeight) <= 1, `/overview unequal sidebar height at ${vp.tag}`)
      const p = path.join(screenshotDir, `p2_overview_${vp.tag}.png`)
      await page.screenshot({ path: p })
      results.screenshots.push(p)
    }

    // Check /reservoir/demo-longyangxia?mode=simulation&scene=reservoir at 1366x768 (header + timeline vs toolbar)
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(`${appBaseUrl}/reservoir/demo-longyangxia?mode=simulation&scene=reservoir`, {
      waitUntil: 'networkidle',
    })
    await page.waitForSelector('.twin-layout__timeline-dock')
    await page.waitForTimeout(250)
    const res1366 = await measureLayoutGeometry(page)
    assert(res1366.scrollWidth <= res1366.innerWidth, 'Horizontal overflow on /reservoir at 1366x768')
    assert(res1366.centerRatioPct >= 50, `/reservoir center < 50% at 1366x768: ${res1366.centerRatioPct}%`)
    assert(!res1366.headerOverlap, 'TwinHeader left-slot overlapped center title at 1366x768')
    assert(!res1366.toolbarTimelineOverlap, 'Map toolbar overlapped simulation timeline at 1366x768')
    const modeTabsFit = await page.evaluate(() => {
      const card = document.querySelector('.mode-panel-card')
      const btns = Array.from(document.querySelectorAll('.mode-panel-card .twin-switcher__btn'))
      if (!card || btns.length !== 3) return false
      const cardRect = card.getBoundingClientRect()
      return btns.every((b) => {
        const r = b.getBoundingClientRect()
        return r.right <= cardRect.right + 1 && b.scrollWidth <= b.clientWidth + 1
      })
    })
    assert(modeTabsFit, 'Mode switcher tabs overflowed/clipped in right sidebar at 1366x768')
    const res1366Path = path.join(screenshotDir, 'p2_reservoir_1366x768.png')
    await page.screenshot({ path: res1366Path })
    results.screenshots.push(res1366Path)
    results.checks.push({
      name: 'responsive-4-viewports-and-1366-clearance',
      status: 'PASS',
      detail: '1366x768..3840x2160 zero overflow, >=50% center, zero header/timeline overlap.',
    })

    // 4. Process Isolation Verification: appServer rejects Studio; studioServer serves Studio independently
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto(`${appBaseUrl}/dev/twin-ui`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.twin-layout[data-layout-template="L01"]')
    assert(
      new URL(page.url()).pathname === '/overview',
      `Dedicated business app server (${appBaseUrl}) must not serve /dev/twin-ui (got ${page.url()})`,
    )
    assert(
      (await page.locator('[data-testid="twin-ui-studio"]').count()) === 0,
      'Studio DOM mounted inside dedicated business app server',
    )

    const studioPage = await context.newPage()
    studioPage.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(`[studio] ${msg.text()}`)
    })
    studioPage.on('pageerror', (err) => results.pageErrors.push(`[studio] ${err.message}`))
    await studioPage.goto(`${studioBaseUrl}/`, { waitUntil: 'networkidle' })
    await studioPage.waitForSelector('[data-testid="twin-ui-studio"]')
    assert(
      new URL(studioPage.url()).pathname.startsWith('/dev/twin-ui'),
      `Studio process did not redirect / -> /dev/twin-ui (got ${studioPage.url()})`,
    )
    const studioHref = await studioPage.locator('[data-testid="studio-overview-link"]').getAttribute('href')
    assert(studioHref === 'http://127.0.0.1:5180/overview', `Unexpected Studio external app link: ${studioHref}`)
    await studioPage.close()

    await page.goto(`${appBaseUrl}/reservoir/demo-longyangxia?mode=monitor`, { waitUntil: 'networkidle' })
    const tokens = await page.evaluate(() => {
      const s = getComputedStyle(document.documentElement)
      return {
        canvas: s.getPropertyValue('--twin-color-canvas').trim().toLowerCase(),
        accent: s.getPropertyValue('--twin-color-accent').trim().toLowerCase(),
        theme: document.documentElement.getAttribute('data-twin-theme'),
      }
    })
    assert(
      tokens.canvas === '#0b1220' && tokens.accent === '#00d8ff' && tokens.theme === 'industrial-hud',
      `Business route polluted after Studio check: ${JSON.stringify(tokens)}`,
    )
    results.checks.push({
      name: 'dual-process-isolation-and-theme-lock',
      status: 'PASS',
      detail: 'Verified app process rejects /dev/twin-ui, Studio runs on isolated process, and dark Industrial HUD is locked.',
    })

    // 5. Production preview check
    const prodPage = await context.newPage()
    prodPage.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(`[prod] ${msg.text()}`)
    })
    prodPage.on('pageerror', (err) => results.pageErrors.push(`[prod] ${err.message}`))
    await prodPage.goto(`${previewBaseUrl}/dev/twin-ui`, { waitUntil: 'networkidle' })
    await prodPage.waitForSelector('.twin-header h1')
    assert(new URL(prodPage.url()).pathname === '/overview', 'Prod /dev/twin-ui did not redirect to /overview')
    assert((await prodPage.locator('[data-testid="twin-ui-studio"]').count()) === 0, 'Studio mounted in prod')
    await prodPage.close()
    results.checks.push({
      name: 'prod-preview-redirect',
      status: 'PASS',
      detail: 'Production preview blocks /dev/twin-ui cleanly.',
    })

    assert(results.consoleErrors.length === 0, `Console errors: ${results.consoleErrors.join(' | ')}`)
    assert(results.pageErrors.length === 0, `Page errors: ${results.pageErrors.join(' | ')}`)

    fs.writeFileSync(path.join(reportDir, 'smoke-results.json'), JSON.stringify(results, null, 2), 'utf8')
    console.log('=== P2 Browser Smoke & Interactive Walkthrough PASSED ===')
    console.table(results.checks)
  } finally {
    if (browser) await browser.close()
    await stopProc(appServer?.proc)
    await stopProc(studioServer?.proc)
    await stopProc(previewServer?.proc)
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
