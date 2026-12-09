import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const frontend = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../../../reports/upper-yellow-river/twinui-reservoir-layout/', import.meta.url)
await fs.mkdir(output, { recursive: true })
const catalog = JSON.parse(await fs.readFile(new URL('../../static-assets/basin-data/catalog.json', import.meta.url), 'utf8'))
const site = catalog.facilities.find((item) => item.id === 'jiudianxia') ?? catalog.facilities[0]
assert.ok(site)

async function sceneSample(page) {
  const still = await page.screenshot({ clip: { x: 450, y: 280, width: 700, height: 530 } })
  return `data:image/png;base64,${still.toString('base64')}`
}

async function sceneDifference(page, reference, changed) {
  return page.evaluate(async (images) => {
    const canvas = document.createElement('canvas')
    canvas.width = 140
    canvas.height = 106
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const [before, after] = await Promise.all(images.map(async (src) => {
      const frame = new Image()
      frame.src = src
      await frame.decode()
      context.drawImage(frame, 0, 0, canvas.width, canvas.height)
      return context.getImageData(0, 0, canvas.width, canvas.height).data
    }))
    let changedPixels = 0
    for (let i = 0; i < before.length; i += 4) {
      const delta = Math.abs(before[i] - after[i]) + Math.abs(before[i + 1] - after[i + 1]) + Math.abs(before[i + 2] - after[i + 2])
      if (delta > 35) changedPixels++
    }
    return changedPixels / (before.length / 4)
  }, [reference, changed])
}

function distanceToBox(x, y, box) {
  return Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height))
}

const server = await preview({ root: frontend, preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  const base = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1600, height: 960 } })
  const errors = []
  const loaded = new Set()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && /THREE|Shader Error|WebGL/.test(message.text())) errors.push(message.text())
  })
  page.on('response', (res) => { if (res.ok()) loaded.add(new URL(res.url()).pathname) })
  let failWeather = true
  await page.route('https://api.open-meteo.com/**', async (request) => {
    if (failWeather) await request.abort()
    else await request.fulfill({ json: { current: { time: '2026-12-02T20:00', temperature_2m: 3, precipitation: 0, wind_speed_10m: 4 } } })
  })
  await page.goto(base + '/overview')
  const map = page.getByTestId('upper-yellow-map')
  const shell = page.locator('.twin-layout[data-layout-template="L01"]')
  await shell.locator('.twin-header').waitFor()
  assert.ok(await shell.locator('.twin-panel').count() >= 4, 'Existing TwinUI panels must render')
  await map.locator('.ol-viewport canvas').waitFor()
  await page.waitForFunction(() => document.querySelector('[data-testid=upper-yellow-map]')?.getAttribute('data-map-state') === 'ready')
  await page.waitForFunction(() => document.querySelector('[data-testid=upper-yellow-map]')?.getAttribute('data-imagery-state') === 'ready', null, { timeout: 30000 })
  assert.ok([...loaded].some((path) => path.includes('s2cloudless-2025_3857') && path.endsWith('.jpg')))
  assert.ok(
    [...loaded].some((p) => p.endsWith('/basin-data/basin.geojson'))
    && [...loaded].some((p) => p.endsWith('/basin-data/rivers.geojson')),
  )
  assert.equal(await page.getByTestId('virtual-dam-view').count(), 0)
  assert.ok(![...loaded].some((path) => /VirtualDamPreview|taoheMap-/.test(path)))
  await page.getByText('天气暂不可用').waitFor()
  failWeather = false
  await page.locator('[data-weather-state="error"]').getByRole('button', { name: '重试' }).click()
  await page.locator('[data-weather-state="ready"]').getByText('3 °C').waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('upper-yellow-overview.png', output)) })
  await page.getByRole('checkbox', { name: '河网' }).uncheck()
  await page.getByRole('checkbox', { name: '河网' }).check()
  await page.getByRole('textbox', { name: '搜索水库或河流' }).fill(site.name)
  await page.getByRole('button', { name: new RegExp(site.name) }).click()
  await page.waitForURL((url) => url.searchParams.get('facility') === site.id)
  const terrainPhotos = ['rocky_terrain.jpg', 'rock_face.jpg'].map((name) =>
    page.waitForResponse((response) => response.ok() && new URL(response.url()).pathname.endsWith(`/virtual-terrain/${name}`)))
  await page.getByTestId('upper-enter-dam').click()
  await page.waitForURL((url) => url.pathname === '/reservoir/' + site.id && url.searchParams.get('scene') === 'virtual')
  const dam = page.getByTestId('virtual-dam-view')
  await dam.locator('canvas').waitFor()
  await shell.locator('.twin-header').waitFor()
  await Promise.all(terrainPhotos)
  const leftRail = shell.locator('.twin-layout__sidebar--left')
  const rightRail = shell.locator('.twin-layout__sidebar--right')
  const facilityPanel = leftRail.getByTestId('virtual-facility-panel')
  await facilityPanel.waitFor()
  const facilitySearch = facilityPanel.getByRole('textbox', { name: '搜索本库设施' })
  const scenePanel = leftRail.getByTestId('virtual-scene-panel')
  await scenePanel.waitFor()
  const preset = (name) => scenePanel.getByTestId(`virtual-camera-${name}`)
  const reset = scenePanel.getByRole('button', { name: '复位当前视角' })
  const gatePanel = leftRail.getByTestId('virtual-gate-panel')
  await gatePanel.waitFor()
  for (const panel of [facilityPanel, scenePanel, gatePanel]) {
    assert.ok(await panel.evaluate((element) => element.classList.contains('twin-panel')), 'Left rail must use the existing TwinPanel')
  }
  const gatesBox = await gatePanel.boundingBox()
  assert.ok(gatesBox && gatesBox.x < 64 && gatesBox.y >= 420, 'Gate controls must be in the lower-left rail')
  assert.equal(await gatePanel.getByRole('button', { name: /^[1-4] 号闸门?$/ }).count(), 4)
  assert.equal(await dam.getByTestId('virtual-gate-2').count(), 0, 'The scene HUD must not contain a gate controller')
  assert.equal(await dam.getByTestId('virtual-camera-dam').count(), 0, 'Camera presets belong in the left control panel')
  assert.equal(await rightRail.getByTestId('virtual-part-detail').count(), 0)
  for (const [id, title] of [['upper-runoff-panel', '径流监测'], ['upper-water-level-panel', '历史水位']]) {
    const panel = rightRail.getByTestId(id)
    await panel.waitFor()
    await panel.locator('.twin-chart').getByText(`${title}数据待接入`, { exact: true }).waitFor()
  }
  const headerWeather = shell.getByTestId('upper-header-weather').locator('[data-weather-state="ready"]')
  await headerWeather.getByText('3 °C').waitFor()
  assert.equal(await rightRail.locator('[data-weather-state]').count(), 0, '3D live weather belongs in the header')
  const popover = page.getByTestId('virtual-part-popover')
  const intake = popover.and(page.locator('[data-part-id="intake-tower"]'))
  await facilitySearch.fill('取水塔')
  await facilityPanel.getByRole('button', { name: /取水塔/ }).click()
  await intake.getByText('库侧取水塔与检修栈桥', { exact: true }).waitFor()
  assert.equal(await intake.evaluate((card) => card.classList.contains('twin-float-card') && card.getAttribute('role') === 'dialog'), true)
  await page.screenshot({ path: fileURLToPath(new URL('facility-search-popover.png', output)) })
  await intake.getByRole('button', { name: '关闭信息浮窗' }).click()
  await facilitySearch.fill('')
  await preset('dam').click()
  await page.getByRole('button', { name: '收起右侧面板' }).click()
  const house = popover.and(page.locator('[data-part-id="service-house"]'))
  // The desktop dam preset frames the service house on the right shoulder.
  await dam.locator('canvas').click({ position: { x: 896, y: 504 } })
  await house.getByText('坝顶管理房', { exact: true }).waitFor()
  assert.equal(await shell.getAttribute('data-right-collapsed'), 'true', 'Picking a part must not open the right sidebar')
  assert.equal(await shell.locator('.twin-layout__sidebar').getByTestId('virtual-part-popover').count(), 0)
  await page.getByRole('button', { name: '展开右侧面板' }).click()
  await page.waitForTimeout(350)
  const houseBox = await house.boundingBox()
  assert.ok(houseBox && distanceToBox(896, 504, houseBox) < 100, 'The card must appear beside the clicked house')
  await page.screenshot({ path: fileURLToPath(new URL('house-popover.png', output)) })
  await page.mouse.move(765, 695)
  await page.mouse.down()
  await page.mouse.move(800, 702, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(550)
  const movedHouse = await house.boundingBox()
  assert.ok(movedHouse && Math.hypot(movedHouse.x - houseBox.x, movedHouse.y - houseBox.y) > 6, 'The card must follow the house when the camera moves')
  await reset.click()
  await house.waitFor()
  await house.getByRole('button', { name: '关闭信息浮窗' }).click()
  await popover.waitFor({ state: 'hidden' })
  await dam.locator('canvas').click({ position: { x: 650, y: 427 } })
  await intake.getByText('库侧取水塔与检修栈桥', { exact: true }).waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('intake-popover.png', output)) })
  await intake.getByRole('button', { name: '关闭信息浮窗' }).click()
  // Hold water animation still so motion can only come from the camera.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(350)
  const original = await sceneSample(page)
  const sunny = scenePanel.getByTestId('virtual-weather-sunny')
  assert.equal(await sunny.getAttribute('aria-pressed'), 'true')
  const weatherChanges = {}
  for (const id of ['overcast', 'rain', 'fog']) {
    const option = scenePanel.getByTestId(`virtual-weather-${id}`)
    await option.click()
    assert.equal(await dam.getAttribute('data-weather'), id)
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await sunny.getAttribute('aria-pressed'), 'false')
    await page.waitForTimeout(250)
    weatherChanges[id] = await sceneDifference(page, original, await sceneSample(page))
    assert.ok(weatherChanges[id] > 0.06, `${id} must change the rendered scene (${weatherChanges[id]})`)
    if (id === 'rain' || id === 'fog') await page.screenshot({ path: fileURLToPath(new URL(`${id}-scene.png`, output)) })
  }
  await sunny.click()
  await page.waitForTimeout(250)
  assert.ok(await sceneDifference(page, original, await sceneSample(page)) < 0.025, 'Changing back to sunny must restore the original lighting')
  await headerWeather.getByText('3 °C').waitFor()
  await page.mouse.move(805, 560)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(1010, 618, { steps: 12 })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(750)
  const panDifference = await sceneDifference(page, original, await sceneSample(page))
  assert.ok(panDifference > 0.15, `Right drag must pan the scene (${panDifference})`)
  await reset.click()
  await page.mouse.move(805, 560)
  await page.mouse.down()
  await page.mouse.move(453, 610, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(750)
  const orbitDifference = await sceneDifference(page, original, await sceneSample(page))
  assert.ok(orbitDifference > 0.20, `Left drag must orbit beyond the former narrow framing (${orbitDifference})`)
  await page.screenshot({ path: fileURLToPath(new URL('free-orbit.png', output)) })
  await reset.click()
  await page.waitForTimeout(350)
  const resetDifference = await sceneDifference(page, original, await sceneSample(page))
  assert.ok(resetDifference < 0.025, `Reset must restore the preset framing (${resetDifference})`)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await dam.locator('canvas').click({ position: { x: 652, y: 536 } })
  const gatePart = popover.and(page.locator('[data-part-id="gate-2"]'))
  await gatePart.getByText('关闭', { exact: true }).waitFor()
  const gate = gatePanel.getByTestId('virtual-gate-2')
  await gate.click()
  assert.equal(await gate.getAttribute('aria-pressed'), 'true')
  await gatePart.getByText('开启 · 放水动画').waitFor()
  assert.equal(await gatePanel.getByTestId('virtual-gate-1').getAttribute('aria-pressed'), 'false')
  await page.waitForTimeout(900)
  await page.screenshot({ path: fileURLToPath(new URL('gate-popover-open.png', output)) })
  await gatePart.getByRole('button', { name: '关闭信息浮窗' }).click()
  await preset('river').click()
  await page.waitForTimeout(450)
  await page.screenshot({ path: fileURLToPath(new URL('spillway-touchdown.png', output)) })
  await preset('reservoir').click()
  await page.waitForTimeout(450)
  await page.screenshot({ path: fileURLToPath(new URL('reflective-reservoir.png', output)) })
  // Stress wheel-out and rotation to exercise terrain coverage.
  await page.mouse.move(805, 560)
  await page.mouse.wheel(0, 10000)
  await page.mouse.down()
  await page.mouse.move(400, 750, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  await page.screenshot({ path: fileURLToPath(new URL('wide-view.png', output)) })
  const frameSample = await dam.locator('canvas').evaluate((canvas) => new Promise((resolve) => {
    const timestamps = []
    const gl = canvas.getContext('webgl2')
    const debug = gl?.getExtension('WEBGL_debug_renderer_info')
    function sample(now) {
      timestamps.push(now)
      if (timestamps.length < 14) { requestAnimationFrame(sample); return }
      const intervals = timestamps.slice(1).map((t, i) => t - timestamps[i]).sort((a, b) => a - b)
      resolve({ frames: intervals.length, medianMs: intervals[Math.floor(intervals.length / 2)],
        backend: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) })
    }
    requestAnimationFrame(sample)
  }))
  const otherGate = gatePanel.getByTestId('virtual-gate-1')
  await otherGate.click()
  assert.equal(await otherGate.getAttribute('aria-pressed'), 'true')
  assert.equal(await gate.getAttribute('aria-pressed'), 'true')
  await gatePanel.getByRole('button', { name: /全关|全部关闭/ }).click()
  assert.equal(await otherGate.getAttribute('aria-pressed'), 'false')
  assert.equal(await gate.getAttribute('aria-pressed'), 'false')
  await page.getByRole('link', { name: '返回所选水库' }).click()
  await page.waitForURL((url) => url.pathname === '/overview' && url.searchParams.get('facility') === site.id)
  await map.locator('.ol-viewport canvas').waitFor()
  assert.match(await page.getByTestId('upper-site-detail').innerText(), new RegExp(site.name))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => document.querySelector('.twin-layout')?.getAttribute('data-left-collapsed') === 'true')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.getByRole('button', { name: '展开左侧面板' }).click()
  await page.getByRole('textbox', { name: '搜索水库或河流' }).waitFor()
  await page.getByRole('button', { name: '展开右侧面板' }).click()
  assert.equal(await shell.getAttribute('data-left-collapsed'), 'true')
  assert.equal(await shell.getAttribute('data-right-collapsed'), 'false')
  await page.waitForTimeout(350)
  await page.screenshot({ path: fileURLToPath(new URL('upper-yellow-mobile.png', output)) })
  await page.getByRole('link', { name: '三维调度演示' }).click()
  await dam.locator('canvas').waitFor()
  await page.waitForFunction(() => document.querySelector('.twin-layout')?.getAttribute('data-right-collapsed') === 'true')
  await dam.locator('canvas').click({ position: { x: 279, y: 444 } })
  await house.waitFor()
  const mobileHouse = await house.boundingBox()
  assert.ok(mobileHouse && mobileHouse.x >= 0 && mobileHouse.x + mobileHouse.width <= 390)
  assert.equal(await shell.getAttribute('data-left-collapsed'), 'true')
  assert.equal(await shell.getAttribute('data-right-collapsed'), 'true')
  await page.screenshot({ path: fileURLToPath(new URL('house-popover-mobile.png', output)) })
  await house.getByRole('button', { name: '关闭信息浮窗' }).click()
  await page.getByRole('button', { name: '展开左侧面板' }).click()
  await gate.click()
  assert.equal(await gate.getAttribute('aria-pressed'), 'true')
  await gatePanel.getByRole('button', { name: '全关' }).click()
  assert.equal(await gate.getAttribute('aria-pressed'), 'false')
  await page.screenshot({ path: fileURLToPath(new URL('mobile-scene-controls.png', output)) })
  assert.deepEqual(errors, [])
  const result = { browser: 'Chrome', mappedSites: catalog.facilities.length, map: 'OpenLayers', openLayersOnlyBeforeNavigation: true,
    satelliteImagery: 'Sentinel-2 2025 / EOX', independentGateAndReturn: true, leftTwinPanelGateControls: true, mobileCloseAll: true,
    twinUiReservoirLayout: { leftFacilitySearch: true, leftSceneControls: true, headerWeather: true, hydrologyShowsMissingData: true },
    anchoredPartPopover: { actualTwinFloatingInfoCard: true, openedByFacilitySearch: true, pickedHouseGateAndIntake: true, followsSmallOrbit: true, rightRailIndependent: true, mobile: true },
    cameraChangedPixelRatio: { pan: panDifference, orbit: orbitDifference, reset: resetDifference }, weatherChangedPixelRatio: weatherChanges, frameSample,
    weatherMockedFailureAndRecovery: true, twinUiLayout: 'L01', narrowViewport: true }
  await fs.writeFile(new URL('browser-verification.json', output), JSON.stringify(result, null, 2))
  console.log(result)
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
