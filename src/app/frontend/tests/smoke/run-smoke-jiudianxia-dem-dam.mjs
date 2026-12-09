import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../../../reports/jiudianxia-dem-dam-v3/', import.meta.url)
const targetPath = '/reservoir/jiudianxia?scene=virtual&terrain=real-dem'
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
  let metaOk = false
  let waterDataOk = false
  let geoSplatOk = false
  let foliageBinOk = false
  let dracoWasmOk = false
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /THREE|Shader Error|WebGL|jiudianxia|draco/i.test(msg.text())) {
      errors.push(msg.text())
    }
  })
  page.on('response', async (res) => {
    const pathname = new URL(res.url()).pathname
    if (pathname.endsWith('/scenes/jiudianxia/model.glb') && res.ok()) glbBytes = (await res.body()).length
    if (pathname.endsWith('/scenes/jiudianxia/scene.meta.json') && res.ok()) metaOk = true
    if (pathname.endsWith('/scenes/jiudianxia/water-data.png') && res.ok()) waterDataOk = true
    if (pathname.endsWith('/scenes/jiudianxia/geo-splat.png') && res.ok()) geoSplatOk = true
    if (pathname.endsWith('/scenes/jiudianxia/foliage.bin') && res.ok()) foliageBinOk = true
    if (pathname.endsWith('/draco/draco_decoder.wasm') && res.ok()) dracoWasmOk = true
  })
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: { current: { time: '2026-12-06T13:30', temperature_2m: 7.4, precipitation: 0, wind_speed_10m: 4.2 } },
  }))

  await page.goto(base + targetPath)
  const stage = page.locator('[data-testid="virtual-dam-view"][data-terrain-mode="real-dem"][data-terrain-state="ready"]')
  await stage.locator('canvas').waitFor({ timeout: 25000 })
  await page.waitForTimeout(1400) // Allow all 9 CC0 PBR textures to finish uploading & refresh reflections!
  assert.ok(metaOk, 'v3 metadata JSON must load cleanly')
  assert.ok(waterDataOk, 'v3 water-depth/shoreline/shadow map must load cleanly')
  assert.ok(geoSplatOk, 'v3 1024px RGBA geo-splat/curvature/AO map must load cleanly')
  assert.ok(foliageBinOk, 'v3 10k alpine foliage binary must load cleanly')
  assert.ok(dracoWasmOk, 'Offline local Draco WASM decoder must load cleanly')
  assert.ok(glbBytes > 500_000, `v3 Draco GLB must load cleanly, got ${glbBytes} bytes`)

  const gatePanel = page.getByTestId('virtual-gate-panel')
  assert.equal(await gatePanel.getByRole('button', { name: /^[1-3] 号闸门$/ }).count(), 3)
  assert.equal(await gatePanel.getByRole('button', { name: '4 号闸门' }).count(), 0)

  const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(name, output)) })
  await shot('browser_01_v3_hero.png')
  const perf = await frameSample(stage.locator('canvas'))

  // Open all 3 left-bank tunnel gates & focus left-bank flood tunnel portals + rocky cliff wall
  await page.getByTestId('virtual-gate-1').click()
  await page.getByTestId('virtual-gate-2').click()
  await page.getByTestId('virtual-gate-3').click()
  await page.getByTestId('virtual-facility-panel').getByRole('button', { name: /左岸泄洪与放空洞出口/ }).click()
  const popover = page.getByTestId('virtual-part-popover')
  await popover.getByText('左岸泄洪与放空洞出口', { exact: true }).waitFor()
  await page.waitForTimeout(1100)
  await shot('browser_02_v3_tunnel_cliffs.png')
  await popover.getByRole('button', { name: '关闭信息浮窗' }).click()

  // Switch to upstream alpine reservoir vista (inspect SkyDome cloud reflection + 10k foliage + 4-layer Height-Blend mountains!)
  await page.getByTestId('virtual-camera-reservoir').click()
  await page.waitForTimeout(950)
  await shot('browser_03_v3_reservoir_mountains.png')

  // Focus right-bank 300 MW powerhouse + rugged limestone backdrop
  await page.getByTestId('virtual-facility-panel').getByRole('button', { name: /右岸 300 MW 发电厂房/ }).click()
  await popover.getByText('右岸 300 MW 发电厂房', { exact: true }).waitFor()
  await page.waitForTimeout(850)
  await shot('browser_04_v3_powerhouse_cliffs.png')

  // Inspect rain weather mode + storm clouds + active jets
  await page.getByTestId('virtual-weather-rain').click()
  await page.getByTestId('virtual-camera-dam').click()
  await popover.getByRole('button', { name: '关闭信息浮窗' }).click()
  await page.waitForTimeout(850)
  await shot('browser_05_v3_rain_hero.png')

  await page.getByTestId('virtual-weather-sunny').click()
  await gatePanel.getByRole('button', { name: '全关' }).click()
  assert.equal(await page.getByTestId('virtual-gate-1').getAttribute('aria-pressed'), 'false')
  assert.deepEqual(errors, [])

  const report = {
    status: 'PASS',
    version: 3,
    browser: 'Chrome',
    viewport,
    route: targetPath,
    glbBytes,
    metaLoaded: metaOk,
    waterDataLoaded: waterDataOk,
    geoSplatLoaded: geoSplatOk,
    foliageBinLoaded: foliageBinOk,
    threeTunnelGateControls: true,
    anchoredPartPicking: true,
    weatherAndCameraPresets: true,
    frameSample: perf,
    errors,
  }
  await writeFile(new URL('browser-verification.json', output), JSON.stringify(report, null, 2) + '\n')
  console.log(report)
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
