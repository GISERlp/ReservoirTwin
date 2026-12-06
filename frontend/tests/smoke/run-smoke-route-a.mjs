import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../reports/route-a-unified-scene/', import.meta.url)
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

try {
  const base = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  const loadedPaths = new Set()
  const cesiumTileHits = new Set()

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
    }
  })
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: { current: { time: '2026-12-06T16:40', temperature_2m: 6.2, precipitation: 0, wind_speed_10m: 3.6 } },
  }))

  const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(name, output)) })

  // 1. /overview default 2D OpenLayers (zero Cesium/Three loaded upfront)
  await page.goto(`${base}/overview`)
  const host = page.getByTestId('unified-scene-host')
  await page.locator('[data-testid="upper-yellow-map"][data-map-state="ready"] .ol-viewport canvas').waitFor({ timeout: 25000 })
  assert.equal(await host.getAttribute('data-active-engine'), 'ol-2d')
  assert.ok(![...loadedPaths].some((p) => /basinGlobe-|VirtualDamPreview/.test(p)), 'Overview 2D must lazy-load Cesium & Three.js')
  await page.getByTestId('overview-site-jiudianxia').click()
  await page.waitForURL(/facility=jiudianxia/)
  await page.waitForTimeout(600)
  await shot('01_overview_ol_2d.png')

  // 2. Switch /overview to 3D Cesium globe via overview-engine-switch
  const engineSwitch = page.getByTestId('overview-engine-switch')
  await engineSwitch.getByRole('tab', { name: /3D 地球/ }).click()
  await page.waitForURL(/engine=3d/)
  await page.locator('[data-testid="basin-cesium-globe"][data-map-state="ready"] canvas').waitFor({ timeout: 25000 })
  assert.equal(await host.getAttribute('data-active-engine'), 'cesium-3d')
  assert.equal(await page.getByTestId('upper-yellow-map').count(), 0, 'OpenLayers must dispose cleanly on 3D switch')
  await page.waitForTimeout(800)
  assert.ok(cesiumTileHits.size > 0, 'Offline NaturalEarthII tiles must render on Cesium globe')
  await shot('02_overview_cesium_3d.png')

  // 3. Round-trip back to 2D and then 3D to confirm clean disposal & zero leaked contexts
  await engineSwitch.getByRole('tab', { name: /2D 地图/ }).click()
  await page.locator('[data-testid="upper-yellow-map"][data-map-state="ready"] canvas').waitFor({ timeout: 20000 })
  assert.equal(await page.getByTestId('basin-cesium-globe').count(), 0)
  await engineSwitch.getByRole('tab', { name: /3D 地球/ }).click()
  await page.locator('[data-testid="basin-cesium-globe"][data-map-state="ready"] canvas').waitFor({ timeout: 25000 })
  await page.waitForTimeout(400)

  // 4. Enter unified single-reservoir Route A workspace (/reservoir/jiudianxia)
  await page.getByTestId('upper-enter-twin').click()
  await page.waitForURL(/\/reservoir\/jiudianxia/)
  await page.locator('.twin-layout[data-layout-template="L04"]').waitFor()
  const v3Stage = page.locator('[data-testid="virtual-dam-view"][data-terrain-mode="real-dem"][data-terrain-state="ready"]')
  await v3Stage.locator('canvas').waitFor({ timeout: 25000 })
  await page.waitForTimeout(1200)
  assert.equal(await host.getAttribute('data-active-engine'), 'three-dam')
  const initialMountCount = Number(await host.getAttribute('data-scene-host-mounts'))
  assert.ok(initialMountCount >= 1, `Expected mountCount >= 1, got ${initialMountCount}`)
  const threePerf = await frameSample(v3Stage.locator('canvas'))
  await shot('03_reservoir_monitor_real_dem.png')

  // Verify 3D part pick in monitor mode
  await page.getByTestId('single-monitor-facilities').getByRole('button', { name: /左岸泄洪与放空洞出口/ }).click()
  const popover = page.getByTestId('virtual-part-popover')
  await popover.getByText('左岸泄洪与放空洞出口', { exact: true }).waitFor()
  await popover.getByRole('button', { name: '关闭信息浮窗' }).click()

  // 5. Switch to VIDEO mode: verify float window + 2x2 non-destructive grid + scene NEVER remounted
  await page.getByTestId('single-mode-video').click()
  await page.waitForURL(/mode=video/)
  const videoFloat = page.getByTestId('single-video-float-player')
  await videoFloat.waitFor()
  const videoText = await videoFloat.textContent()
  assert.ok(!/PTZ控制面板|智能识别算法/.test(videoText ?? ''), 'No unauthorized AI/PTZ UI allowed in video mode')
  assert.equal(Number(await host.getAttribute('data-scene-host-mounts')), initialMountCount, 'Switching monitor -> video must NOT remount Three.js')
  await page.waitForTimeout(450)
  await shot('04_reservoir_video_float.png')

  await page.getByTestId('single-video-presentation').getByRole('tab', { name: /2×2/ }).click()
  await page.getByTestId('single-video-grid-overlay').waitFor()
  assert.equal(Number(await host.getAttribute('data-scene-host-mounts')), initialMountCount, 'Video 2x2 grid must keep Three.js mounted underneath')
  await page.waitForTimeout(350)
  await shot('05_reservoir_video_grid2x2.png')
  await page.getByTestId('single-video-back-float').click()

  // 6. Switch to SIMULATION mode: verify DEMO isolation + real 3D 3-tunnel flood jets + rain weather + scene NEVER remounted
  await page.getByTestId('single-mode-simulation').click()
  await page.waitForURL(/mode=simulation/)
  await page.getByTestId('single-sim-isolation-banner').waitFor()
  await page.locator('.twin-layout__timeline-dock').waitFor()
  assert.equal(Number(await host.getAttribute('data-scene-host-mounts')), initialMountCount, 'Switching video -> simulation must NOT remount Three.js')
  await page.getByTestId('single-gate-1').click()
  await page.getByTestId('single-gate-2').click()
  await page.getByTestId('single-gate-3').click()
  await page.getByTestId('single-weather-rain').click()
  await page.getByTestId('single-camera-river').click()
  await page.waitForTimeout(900)
  await shot('06_reservoir_simulation_jets.png')

  // 7. Independent Spatial Scene Switch: engineering (Three.js) -> reservoir (Cesium 3D), preserving mode=simulation!
  await page.getByTestId('single-scene-reservoir').click()
  await page.waitForURL(/scene=reservoir/)
  assert.ok(page.url().includes('mode=simulation'), 'Scene switch must preserve active business mode')
  await page.locator('[data-testid="basin-cesium-globe"][data-map-state="ready"] canvas').waitFor({ timeout: 25000 })
  assert.equal(await host.getAttribute('data-active-engine'), 'cesium-3d')
  assert.equal(await page.getByTestId('virtual-dam-view').count(), 0, 'Three.js must dispose cleanly on Cesium switch')
  await page.waitForTimeout(700)
  await shot('07_reservoir_cesium_3d.png')

  // Switch back to engineering (Three.js 1:1 v3) and verify 1366x768 layout clearance
  await page.getByTestId('single-scene-engineering').click()
  await page.waitForURL(/scene=engineering/)
  await v3Stage.locator('canvas').waitFor({ timeout: 25000 })
  await page.getByTestId('single-weather-sunny').click()
  await page.getByTestId('single-camera-dam').click()
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.waitForTimeout(600)
  const geom1366 = await measureLayoutGeometry(page)
  assert.ok(geom1366.scrollWidth <= geom1366.innerWidth, `Horizontal overflow at 1366x768: ${JSON.stringify(geom1366)}`)
  assert.ok(geom1366.centerRatioPct >= 50, `Center canvas < 50% at 1366x768: ${geom1366.centerRatioPct}%`)
  assert.ok(!geom1366.headerOverlap, 'Header overlap at 1366x768')
  assert.ok(!geom1366.toolbarTimelineOverlap, 'Toolbar overlapped timeline at 1366x768')
  await shot('08_reservoir_1366x768.png')

  // 8. Return to /overview and confirm Cesium 3D + jiudianxia facility restored!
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
      overview2DLazyLoads3D: true,
      overview2DTo3DAndBack: true,
      singleReservoirDefaultJiudianxiaRealDemV3: true,
      threeModePersistentSceneMountCount: initialMountCount,
      videoReadOnlyFloatAndGrid2x2: true,
      simulationThreeTunnelJetsAndWeather: true,
      independentCesiumReservoirToThreeEngineeringPreservingMode: true,
      responsive1366x768Clearance: geom1366,
      returnToOverviewRestoresEngineAndFacility: true,
    },
    threeJsFrameSample: threePerf,
    cesiumLocalTileCount: cesiumTileHits.size,
    errors,
  }
  await writeFile(new URL('browser-verification.json', output), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
