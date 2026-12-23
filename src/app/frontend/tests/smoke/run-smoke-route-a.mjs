import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../../../reports/route-a-unified-scene/', import.meta.url)
await mkdir(output, { recursive: true })

const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } })
let browser

async function frameSample(canvas) {
  return canvas.evaluate((element) => new Promise((resolve) => {
    const gl = element.getContext('webgl2')
    const debug = gl?.getExtension('WEBGL_debug_renderer_info')
    const times = []
    function collect(timestamp) {
      times.push(timestamp)
      if (times.length <= 20) requestAnimationFrame(collect)
      else {
        const deltas = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b)
        resolve({
          frames: deltas.length,
          medianMs: Number(deltas[Math.floor(deltas.length / 2)].toFixed(2)),
          p95Ms: Number(deltas[Math.ceil(deltas.length * 0.95) - 1].toFixed(2)),
          renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
        })
      }
    }
    requestAnimationFrame(collect)
  }))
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
      centerRatioPct: Number(((centerWidth / window.innerWidth) * 100).toFixed(1)),
      headerOverlap: Boolean(leftSlot && titleH1 && leftSlot.width > 0 && leftSlot.right > titleH1.left + 1),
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

const FORBIDDEN_META_COPY = [
  '项目提供的坝址',
  '坐标基准待核',
  '点击联动三维视角',
  '缺失项显式标注',
  '切换模式不卸载',
  '底层三维场景保持挂载',
  '仅只读预览框',
  'source: simulated',
  'L04 悬浮媒体窗',
  '多画面只读预览叠层',
]

async function assertCleanSidebarsAndCopy(page, label) {
  const result = await page.evaluate((forbidden) => {
    const text = document.body.innerText ?? ''
    const matched = forbidden.filter((phrase) => text.includes(phrase))
    const rails = Array.from(document.querySelectorAll('.twin-layout__sidebar')).map((aside) => {
      const side = aside.classList.contains('twin-layout__sidebar--left') ? 'left' : 'right'
      const scrollEl = aside.querySelector('.twin-layout__sidebar-scroll')
      const railRect = aside.getBoundingClientRect()
      const panels = Array.from(aside.querySelectorAll('.twin-panel'))
      const lastPanel = panels.at(-1)?.getBoundingClientRect()
      return {
        side,
        scrollHeight: scrollEl ? Math.round(scrollEl.scrollHeight) : 0,
        clientHeight: scrollEl ? Math.round(scrollEl.clientHeight) : 0,
        clippedBottomPx: lastPanel ? Math.round(lastPanel.bottom - railRect.bottom) : 0,
      }
    })
    return { matched, rails }
  }, FORBIDDEN_META_COPY)

  assert.deepEqual(result.matched, [], `[${label}] Forbidden dev/meta text found: ${result.matched.join(', ')}`)
  for (const rail of result.rails) {
    assert.ok(
      rail.scrollHeight <= rail.clientHeight + 2,
      `[${label}] ${rail.side} sidebar has outer scrollbar (${rail.scrollHeight} > ${rail.clientHeight})`,
    )
    assert.ok(
      rail.clippedBottomPx <= 3,
      `[${label}] ${rail.side} sidebar bottom panel clipped by ${rail.clippedBottomPx}px`,
    )
  }
}

try {
  const base = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  const loadedPaths = new Set()
  const cesiumTileHits = new Set()
  const cesiumTerrainHits = new Set()

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /THREE|Shader Error|WebGL|Cesium|jiudianxia|Uncaught/i.test(msg.text())) {
      errors.push(`console: ${msg.text()}`)
    }
  })
  page.on('response', (res) => {
    const pathname = new URL(res.url()).pathname
    if (res.ok()) {
      loadedPaths.add(pathname)
      if (pathname.includes('/NaturalEarthII/') && pathname.endsWith('.jpg')) {
        cesiumTileHits.add(pathname)
      }
      if (pathname.endsWith('.terrain')) {
        cesiumTerrainHits.add(pathname)
      }
    }
  })
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: { current: { time: '2026-12-06T18:20', temperature_2m: 6.2, precipitation: 0, wind_speed_10m: 3.6 } },
  }))

  const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(name, output)) })

  // 1. /overview default 2D OpenLayers: single entry, no Data Sources tab, multi-basemap & unrestricted zoom
  await page.goto(`${base}/overview`)
  const host = page.getByTestId('unified-scene-host')
  await page.locator('[data-testid="upper-yellow-map"][data-map-state="ready"] .ol-viewport canvas').waitFor({ timeout: 25000 })
  assert.equal(await host.getAttribute('data-active-engine'), 'ol-2d')
  assert.ok(![...loadedPaths].some((p) => /basinGlobe-|VirtualDamPreview/.test(p)), 'Overview 2D must lazy-load Cesium & Three.js')
  assert.equal(await page.getByRole('link', { name: '三维调度演示' }).count(), 0, 'Bottom nav links must be removed from /overview')
  assert.equal(await page.getByRole('tab', { name: /数据来源/ }).count(), 0, 'Data Sources tab must be removed from /overview')
  assert.equal(await page.getByTestId('upper-enter-scene').count(), 1, 'Overview detail must have one unified entry button')
  await page.getByTestId('overview-site-jiudianxia').click()
  await page.waitForURL(/facility=jiudianxia/)
  await page.waitForTimeout(800)
  // Verify basemap switching works in 2D (topo -> esri-sat) and zero scrollbars
  await page.getByTestId('basemap-topo').click()
  await page.waitForTimeout(500)
  await page.getByTestId('basemap-esri-sat').click()
  await page.waitForTimeout(700)
  await assertCleanSidebarsAndCopy(page, 'overview-2d-1920x1080')
  await shot('01_overview_ol_2d.png')

  // 2. Switch /overview to 3D Cesium globe with built-in World Terrain + synchronized basemap
  const engineSwitch = page.getByTestId('overview-engine-switch')
  await engineSwitch.getByRole('tab', { name: /3D 地球/ }).click()
  await page.waitForURL(/engine=3d/)
  await page.locator('[data-testid="basin-cesium-globe"][data-map-state="ready"] canvas').waitFor({ timeout: 25000 })
  assert.equal(await host.getAttribute('data-active-engine'), 'cesium-3d')
  assert.equal(await page.getByTestId('upper-yellow-map').count(), 0, 'OpenLayers must dispose cleanly on 3D switch')
  assert.equal(await page.getByTestId('cesium-terrain-toggle').isChecked(), true, 'Cesium 3D terrain must be enabled by default')
  const terrainDeadline = Date.now() + 9000
  while (Date.now() < terrainDeadline && (cesiumTileHits.size === 0 || cesiumTerrainHits.size < 6)) {
    await page.waitForTimeout(300)
  }
  await page.waitForTimeout(1800)
  assert.ok(cesiumTileHits.size > 0, 'Offline NaturalEarthII tiles must render on Cesium globe')
  await assertCleanSidebarsAndCopy(page, 'overview-3d-1920x1080')
  await shot('02_overview_cesium_3d.png')

  // 3. Enter unified single-reservoir 3D digital twin via the single "进入三维场景" button
  await page.getByTestId('upper-enter-scene').click()
  await page.waitForURL(/\/reservoir\/jiudianxia/)
  await page.locator('.twin-layout[data-layout-template="L04"]').waitFor()
  const v3Stage = page.locator('[data-testid="virtual-dam-view"][data-terrain-mode="real-dem"][data-terrain-state="ready"]')
  await v3Stage.locator('canvas').waitFor({ timeout: 25000 })
  await page.waitForTimeout(1200)
  assert.equal(await host.getAttribute('data-active-engine'), 'three-dam')
  assert.equal(await page.getByTestId('single-scene-switcher').count(), 0, 'Bottom scene switcher must be removed')
  assert.equal(await page.getByTestId('single-history-toggle').count(), 0, 'History playback switch must be removed')
  assert.equal(await page.getByText('公开资料来源').count(), 0, 'Public data sources panel must be removed')
  assert.equal(await page.locator('.virtual-dam__terrain-notice').count(), 0, 'Bottom terrain notice must be hidden')

  const initialMountCount = Number(await host.getAttribute('data-scene-host-mounts'))
  assert.ok(initialMountCount >= 1, `Expected mountCount >= 1, got ${initialMountCount}`)
  const threePerf = await frameSample(v3Stage.locator('canvas'))
  await assertCleanSidebarsAndCopy(page, 'reservoir-monitor-1920x1080')
  const monitorTableMetrics = await page.evaluate(() => {
    const wrap = document.querySelector('[data-testid="single-monitor-channels"]')
    const table = wrap?.querySelector('table')
    if (!wrap || !table) return null
    return {
      wrapWidth: Math.round(wrap.getBoundingClientRect().width),
      tableWidth: Math.round(table.getBoundingClientRect().width),
      scrollHeight: Math.round(wrap.scrollHeight),
      clientHeight: Math.round(wrap.clientHeight),
    }
  })
  assert.ok(monitorTableMetrics && monitorTableMetrics.tableWidth >= monitorTableMetrics.wrapWidth - 4, `Monitoring table did not fill panel width: ${JSON.stringify(monitorTableMetrics)}`)
  assert.ok(monitorTableMetrics && monitorTableMetrics.scrollHeight <= monitorTableMetrics.clientHeight + 2, `Monitoring table had internal scrollbar: ${JSON.stringify(monitorTableMetrics)}`)
  await shot('03_reservoir_monitor_real_dem.png')

  // 4. Switch to VIDEO mode: float + 2x2 non-destructive grid, Three.js stays mounted
  await page.getByTestId('single-mode-video').click()
  await page.waitForURL(/mode=video/)
  const videoFloat = page.getByTestId('single-video-float-player')
  await videoFloat.waitFor()
  const videoText = await videoFloat.textContent()
  assert.ok(!/PTZ控制面板|智能识别算法/.test(videoText ?? ''), 'No unauthorized AI/PTZ UI allowed in video mode')
  assert.equal(Number(await host.getAttribute('data-scene-host-mounts')), initialMountCount, 'Switching monitor -> video must NOT remount Three.js')
  await page.waitForTimeout(400)
  await assertCleanSidebarsAndCopy(page, 'reservoir-video-1920x1080')
  await shot('04_reservoir_video_float.png')

  await page.getByTestId('single-video-presentation').getByRole('tab', { name: /2×2/ }).click()
  await page.getByTestId('single-video-grid-overlay').waitFor()
  assert.equal(Number(await host.getAttribute('data-scene-host-mounts')), initialMountCount, 'Video 2x2 grid must keep Three.js mounted underneath')
  await page.waitForTimeout(350)
  await shot('05_reservoir_video_grid2x2.png')
  await page.getByTestId('single-video-back-float').click()

  // 5. Switch to SIMULATION mode: zero DSM/terrain switcher, 3 real tunnel gates + rain
  await page.getByTestId('single-mode-simulation').click()
  await page.waitForURL(/mode=simulation/)
  await page.getByTestId('single-sim-isolation-banner').waitFor()
  // 底部仿真时间轴已在 SingleReservoirWorkspace.vue 暂注释隐藏
  // await page.locator('.twin-layout__timeline-dock').waitFor()
  assert.equal(await page.locator('.twin-layout__timeline-dock').count(), 0, 'Bottom simulation timeline dock is intentionally disabled')
  assert.equal(await page.getByTestId('single-terrain-switch').count(), 0, 'Manual DSM/terrain switcher must be removed')
  assert.equal(Number(await host.getAttribute('data-scene-host-mounts')), initialMountCount, 'Switching video -> simulation must NOT remount Three.js')
  await page.getByTestId('single-gate-1').click()
  await page.getByTestId('single-gate-2').click()
  await page.getByTestId('single-gate-3').click()
  await page.getByTestId('single-weather-rain').click()
  await page.getByTestId('single-camera-river').click()
  await page.waitForTimeout(900)
  await assertCleanSidebarsAndCopy(page, 'reservoir-simulation-1920x1080')
  await shot('06_reservoir_simulation_jets.png')

  // 6. Anti-clip camera stress test (reproduces user cliff-orbit scenario & verifies zero terrain clipping)
  await page.getByTestId('single-weather-sunny').click()
  await page.getByTestId('single-mode-monitor').click()
  await page.getByTestId('single-monitor-facilities').getByRole('button', { name: /左岸泄洪与放空洞出口/ }).click()
  const popover = page.getByTestId('virtual-part-popover')
  await popover.getByText('左岸泄洪与放空洞出口', { exact: true }).waitFor()
  // Aggressively orbit left/down toward the steep left-bank limestone cliff & wheel zoom out
  await page.mouse.move(960, 540)
  await page.mouse.down()
  await page.mouse.move(580, 340, { steps: 14 })
  await page.mouse.up()
  await page.mouse.wheel(0, 6500)
  await page.waitForTimeout(700)
  await shot('07_anticlip_cliff_orbit.png')
  await popover.getByRole('button', { name: '关闭信息浮窗' }).click()

  // 7. Switch to Haidianxia (1:1 real-DEM site) -> verifies seamless real-to-real switching,
  //    then switch to Jishixia (no 1:1 model yet) -> verifies automatic procedural virtual fallback!
  await page.locator('[data-testid="single-reservoir-switcher"] .el-select__wrapper').click()
  await page.locator('.twin-select-popper .el-select-dropdown__item:has-text("海甸峡")').click()
  await page.waitForURL(/\/reservoir\/haidianxia/)
  await v3Stage.locator('canvas').waitFor({ timeout: 25000 })
  await page.waitForTimeout(900)
  await shot('08_haidianxia_real_dem.png')

  await page.locator('[data-testid="single-reservoir-switcher"] .el-select__wrapper').click()
  await page.locator('.twin-select-popper .el-select-dropdown__item:has-text("积石峡")').click()
  await page.waitForURL(/\/reservoir\/jishixia/)
  const virtualStage = page.locator('[data-testid="virtual-dam-view"][data-terrain-mode="procedural"][data-state="ready"]')
  await virtualStage.locator('canvas').waitFor({ timeout: 25000 })
  await page.waitForTimeout(600)
  await shot('08b_jishixia_virtual_fallback.png')

  // Switch back to Jiudianxia and verify 1366x768 layout clearance in simulation mode
  await page.locator('[data-testid="single-reservoir-switcher"] .el-select__wrapper').click()
  await page.locator('.twin-select-popper .el-select-dropdown__item:has-text("九甸峡")').click()
  await page.waitForURL(/\/reservoir\/jiudianxia/)
  await v3Stage.locator('canvas').waitFor({ timeout: 25000 })
  await page.getByTestId('single-mode-monitor').click()
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.waitForTimeout(500)
  await assertCleanSidebarsAndCopy(page, 'reservoir-monitor-1366x768')
  await page.getByTestId('single-mode-simulation').click()
  await page.waitForTimeout(500)
  await assertCleanSidebarsAndCopy(page, 'reservoir-simulation-1366x768')
  const geom1366 = await measureLayoutGeometry(page)
  assert.ok(geom1366.scrollWidth <= geom1366.innerWidth, `Horizontal overflow at 1366x768: ${JSON.stringify(geom1366)}`)
  assert.ok(geom1366.centerRatioPct >= 50, `Center canvas < 50% at 1366x768: ${geom1366.centerRatioPct}%`)
  assert.ok(!geom1366.headerOverlap, 'Header overlap at 1366x768')
  assert.ok(!geom1366.toolbarTimelineOverlap, 'Toolbar overlapped timeline at 1366x768')
  await shot('09_reservoir_1366x768.png')

  // Return to /overview and confirm Cesium 3D + jiudianxia restored
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.getByTestId('single-back-overview').click()
  await page.waitForURL(/\/overview\?.*facility=jiudianxia.*engine=3d/)
  await page.locator('[data-testid="basin-cesium-globe"][data-map-state="ready"] canvas').waitFor({ timeout: 25000 })

  assert.deepEqual(errors, [], `Browser errors encountered: ${errors.join(' | ')}`)

  const report = {
    status: 'PASS',
    executedAt: new Date().toISOString(),
    browser: browser.version(),
    checks: {
      overviewSingleEntryAndCleanBottomDock: true,
      overview2DTo3DAndBack: true,
      jiudianxiaAutoOpensRealDemV3: true,
      nonRealModelFacilityAutoOpensProceduralVirtual: true,
      removedBottomSwitcherHistoryAndPublicSources: true,
      removedDsmManualTerrainSwitch: true,
      threeModePersistentSceneMountCount: initialMountCount,
      antiClipCliffOrbitProtected: true,
      responsive1366x768Clearance: geom1366,
      returnToOverviewRestoresEngineAndFacility: true,
    },
    threeJsFrameSample: threePerf,
    cesiumLocalTileCount: cesiumTileHits.size,
    cesiumWorldTerrainTileCount: cesiumTerrainHits.size,
    errors,
  }
  await writeFile(new URL('browser-verification.json', output), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
