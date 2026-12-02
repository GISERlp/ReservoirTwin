import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const frontend = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../reports/upper-yellow-river/virtual-inspection/', import.meta.url)
await fs.mkdir(output, { recursive: true })
const catalog = JSON.parse(await fs.readFile(new URL('../../public/basin-data/catalog.json', import.meta.url), 'utf8'))
const site = catalog.facilities.find((item) => item.id === 'jiudianxia') ?? catalog.facilities[0]
assert.ok(site)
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
  assert.ok(loaded.has('/basin-data/basin.geojson') && loaded.has('/basin-data/rivers.geojson'))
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
  await page.getByTestId('upper-enter-dam').click()
  await page.waitForURL((url) => url.pathname === '/reservoir/' + site.id && url.searchParams.get('scene') === 'virtual')
  const dam = page.getByTestId('virtual-dam-view')
  await dam.locator('canvas').waitFor()
  await shell.locator('.twin-header').waitFor()
  const parts = page.getByTestId('virtual-part-detail')
  // The desktop dam preset frames the service house on the right shoulder.
  await dam.locator('canvas').click({ position: { x: 896, y: 531 } })
  await parts.locator('[data-part-id="service-house"]').getByText('坝顶管理房', { exact: true }).waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('service-house-inspection.png', output)) })
  await parts.getByRole('combobox').click()
  await page.getByRole('option', { name: '2 号泄洪闸', exact: true }).click()
  await parts.locator('[data-part-id="gate-2"]').getByText('关闭', { exact: true }).waitFor()
  const gate = page.getByTestId('virtual-gate-2')
  await gate.click()
  assert.equal(await gate.getAttribute('aria-pressed'), 'true')
  await page.getByRole('region', { name: '演示闸门状态' }).getByText('开启 · 放水动画').waitFor()
  await parts.locator('[data-part-id="gate-2"]').getByText('开启 · 放水动画').waitFor()
  assert.equal(await page.getByTestId('virtual-gate-1').getAttribute('aria-pressed'), 'false')
  await page.waitForTimeout(900)
  await page.screenshot({ path: fileURLToPath(new URL('upper-yellow-virtual-dam.png', output)) })
  await page.getByTestId('virtual-camera-river').click()
  await page.waitForTimeout(450)
  await page.screenshot({ path: fileURLToPath(new URL('spillway-touchdown.png', output)) })
  await page.getByTestId('virtual-camera-reservoir').click()
  await page.waitForTimeout(450)
  await page.screenshot({ path: fileURLToPath(new URL('reflective-reservoir.png', output)) })
  // Stress wheel-out and rotation to exercise the authored camera envelope.
  await page.mouse.move(805, 560)
  await page.mouse.wheel(0, 10000)
  await page.mouse.down()
  await page.mouse.move(400, 750, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  await page.screenshot({ path: fileURLToPath(new URL('bounded-camera.png', output)) })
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
  await gate.click()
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
  assert.deepEqual(errors, [])
  const result = { browser: 'Chrome', mappedSites: catalog.facilities.length, map: 'OpenLayers', openLayersOnlyBeforeNavigation: true,
    satelliteImagery: 'Sentinel-2 2025 / EOX', independentGateAndReturn: true, partFromCanvasAndList: true, frameSample,
    weatherMockedFailureAndRecovery: true, twinUiLayout: 'L01', narrowViewport: true }
  await fs.writeFile(new URL('browser-verification.json', output), JSON.stringify(result, null, 2))
  console.log(result)
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
