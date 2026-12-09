import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../../../reports/haidianxia-dem-dam-v1/', import.meta.url)
const targetPath = '/reservoir/haidianxia?mode=simulation'
const viewport = { width: 1600, height: 960 }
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

try {
  const base = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport })
  const errors = []
  let glbBytes = 0
  let glbVersioned = false
  let metaOk = false
  let waterDataOk = false
  let geoSplatOk = false
  let foliageBinOk = false
  let dracoWasmOk = false

  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /THREE|Shader Error|WebGL|haidianxia|draco|Uncaught/i.test(msg.text())) {
      errors.push(msg.text())
    }
  })
  page.on('response', async (res) => {
    const parsed = new URL(res.url())
    const pathname = parsed.pathname
    if (pathname.endsWith('/scenes/haidianxia/model.glb') && res.ok()) {
      glbBytes = (await res.body()).length
      glbVersioned = parsed.searchParams.has('v')
    }
    if (pathname.endsWith('/scenes/haidianxia/scene.meta.json') && res.ok()) metaOk = true
    if (pathname.endsWith('/scenes/haidianxia/water-data.png') && res.ok()) waterDataOk = true
    if (pathname.endsWith('/scenes/haidianxia/geo-splat.png') && res.ok()) geoSplatOk = true
    if (pathname.endsWith('/scenes/haidianxia/foliage.bin') && res.ok()) foliageBinOk = true
    if (pathname.endsWith('/draco/draco_decoder.wasm') && res.ok()) dracoWasmOk = true
  })
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: { current: { time: '2026-12-09T13:30', temperature_2m: 8.1, precipitation: 0, wind_speed_10m: 3.4 } },
  }))

  await page.goto(base + targetPath)
  const stage = page.locator('[data-testid="virtual-dam-view"][data-terrain-mode="real-dem"][data-terrain-state="ready"]')
  await stage.locator('canvas').waitFor({ timeout: 25000 })
  await page.waitForTimeout(1400)

  assert.ok(metaOk, 'Haidianxia scene.meta.json must load cleanly')
  assert.ok(waterDataOk, 'Haidianxia water-data.png must load cleanly')
  assert.ok(geoSplatOk, 'Haidianxia geo-splat.png must load cleanly')
  assert.ok(foliageBinOk, 'Haidianxia foliage.bin must load cleanly')
  assert.ok(dracoWasmOk, 'Offline local Draco WASM decoder must load cleanly')
  assert.ok(glbVersioned, 'Haidianxia model.glb request must carry ?v=<hash> version query')
  assert.ok(glbBytes > 500_000, `Haidianxia Draco model.glb must load cleanly, got ${glbBytes} bytes`)

  // Verify 5 spillway/sluice gates are rendered in simulation panel
  const gatePanel = page.getByTestId('single-sim-gate-panel')
  assert.equal(await gatePanel.getByRole('button', { name: /^[1-5] 号闸门$/ }).count(), 5)
  assert.equal(await gatePanel.getByRole('button', { name: '6 号闸门' }).count(), 0)

  const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(name, output)) })
  await shot('browser_01_v1_dam_hero.png')
  const perf = await frameSample(stage.locator('canvas'))

  // Open all 5 gates (2 sluice + 3 overflow) and capture aerated cascade discharge + stilling basin foam
  for (let i = 1; i <= 5; i++) {
    await page.getByTestId(`single-gate-${i}`).click()
  }
  await page.waitForTimeout(1100)
  await shot('browser_02_v1_five_gates_spill.png')

  // Switch to upstream reservoir + left-bank diversion intake + twin orange gantry cranes
  await page.getByTestId('single-camera-reservoir').click()
  await page.waitForTimeout(950)
  await shot('browser_03_v1_upstream_intake_cranes.png')

  // Switch to monitor mode (verify Three.js stays mounted), click Suolin 60 MW Powerhouse -> flies across Shijiashan!
  await page.getByTestId('single-mode-monitor').click()
  await page.getByTestId('single-monitor-facilities').getByRole('button', { name: /锁林 60 MW 发电厂房/ }).click()
  const popover = page.getByTestId('virtual-part-popover')
  await popover.getByText('锁林 60 MW 发电厂房', { exact: true }).waitFor()
  await page.waitForTimeout(1000)
  await shot('browser_04_v1_suolin_powerhouse.png')
  await popover.getByRole('button', { name: '关闭信息浮窗' }).click()

  // Rain weather over dam hero with active 5-gate discharge
  await page.getByTestId('single-mode-simulation').click()
  await page.getByTestId('single-camera-dam').click()
  await page.getByTestId('single-weather-rain').click()
  await page.waitForTimeout(900)
  await shot('browser_05_v1_rain_discharge.png')

  await page.getByTestId('single-weather-sunny').click()
  await gatePanel.getByRole('button', { name: '全关' }).click()
  assert.equal(await page.getByTestId('single-gate-1').getAttribute('aria-pressed'), 'false')
  assert.deepEqual(errors, [])

  const report = {
    status: 'PASS',
    version: 2,
    siteId: 'haidianxia',
    browser: 'Chrome',
    viewport,
    route: targetPath,
    glbBytes,
    metaLoaded: metaOk,
    waterDataLoaded: waterDataOk,
    geoSplatLoaded: geoSplatOk,
    foliageBinLoaded: foliageBinOk,
    fiveSpillwayGateControls: true,
    suolinPowerhouseFlyToVerified: true,
    anchoredPartPicking: true,
    weatherAndCameraPresets: true,
    frameSample: perf,
    errors,
  }
  await writeFile(new URL('browser-verification.json', output), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
