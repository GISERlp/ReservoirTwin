import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../../../reports/upper-yellow-river/jiudianxia-dsm-pilot/', import.meta.url)
const terrainPath = '/reservoir-terrain/jiudianxia.json'
const reservoirPath = '/reservoir/jiudianxia?scene=virtual'
const viewport = { width: 1600, height: 960 }
await mkdir(output, { recursive: true })

const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } })
let browser

async function sample(page) {
  const screenshot = await page.screenshot({ clip: { x: 450, y: 250, width: 685, height: 540 } })
  return `data:image/png;base64,${screenshot.toString('base64')}`
}

async function difference(page, baseline, comparison) {
  return page.evaluate(async (sources) => {
    const canvas = document.createElement('canvas')
    canvas.width = 137
    canvas.height = 108
    const context = canvas.getContext('2d')
    async function pixels(source) {
      const image = new Image()
      image.src = source
      await image.decode()
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return context.getImageData(0, 0, canvas.width, canvas.height).data
    }
    const first = await pixels(sources[0])
    const second = await pixels(sources[1])
    let changed = 0
    for (let i = 0; i < first.length; i += 4) {
      const delta = Math.abs(first[i] - second[i]) + Math.abs(first[i + 1] - second[i + 1]) + Math.abs(first[i + 2] - second[i + 2])
      if (delta > 35) changed++
    }
    return changed / (first.length / 4)
  }, [baseline, comparison])
}

async function frameSample(canvas) {
  return canvas.evaluate((element) => new Promise((resolve) => {
    const gl = element.getContext('webgl2')
    const debug = gl?.getExtension('WEBGL_debug_renderer_info')
    const times = []
    function collect(timestamp) {
      times.push(timestamp)
      if (times.length <= 20) requestAnimationFrame(collect)
      else {
        const deltas = times.slice(1).map((time, i) => time - times[i]).sort((first, second) => first - second)
        resolve({ frames: deltas.length, medianMilliseconds: deltas[Math.floor(deltas.length / 2)],
          p95Milliseconds: deltas[Math.ceil(deltas.length * .95) - 1],
          renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null })
      }
    }
    requestAnimationFrame(collect)
  }))
}

try {
  const base = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' })
  const errors = []
  const requested = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && /THREE|Shader Error|WebGL/.test(message.text())) errors.push(message.text())
  })
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === terrainPath) requested.push(request.url())
  })
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: { current: { time: '2026-12-04T12:00', temperature_2m: 3, precipitation: 0, wind_speed_10m: 4 } },
  }))

  const gate = page.getByTestId('virtual-gate-2')
  const otherGate = page.getByTestId('virtual-gate-1')
  const camera = (name) => page.getByTestId(`virtual-camera-${name}`)
  const stage = page.getByTestId('virtual-dam-view')
  const terrainSwitch = page.getByTestId('virtual-terrain-switch')

  async function ready(mode) {
    await page.locator(`[data-testid="virtual-dam-view"][data-terrain-mode="${mode}"] canvas`).waitFor()
    await gate.waitFor()
    await page.waitForTimeout(650)
  }

  async function screenshot(name) {
    await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, output)) })
  }

  await page.goto(base + reservoirPath)
  await ready('procedural')
  assert.equal(requested.length, 0, 'Procedural mode must not fetch the pilot data')
  await gate.click()
  assert.equal(await gate.getAttribute('aria-pressed'), 'true')
  await screenshot('procedural-dam')
  const procedural = await sample(page)
  const proceduralFrameSample = await frameSample(stage.locator('canvas'))

  const terrainResponse = page.waitForResponse((response) => new URL(response.url()).pathname === terrainPath)
  await terrainSwitch.getByRole('tab', { name: 'DSM 地形试点' }).click()
  await page.waitForURL((url) => url.searchParams.get('terrain') === 'dsm')
  const terrain = await terrainResponse
  assert.equal(terrain.status(), 200)
  assert.match(terrain.headers()['content-type'] ?? '', /json/)
  const terrainAsset = await terrain.body()
  assert.ok(terrainAsset.length > 4000 && terrainAsset.length < 4_000_000, 'Pilot terrain asset must be small and nonempty')
  const payload = JSON.parse(terrainAsset.toString('utf8'))
  assert.equal(payload.version, 1)
  assert.equal(payload.siteId, 'jiudianxia')
  assert.equal(payload.step, 30)
  assert.equal(payload.heights.length, payload.width * payload.height)
  assert.ok(payload.heights.every(Number.isFinite))
  assert.match(payload.reference.verticalDatum, /EGM2008/)
  await ready('dsm')
  assert.equal(await stage.getAttribute('data-terrain-state'), 'ready')
  assert.equal(await gate.getAttribute('aria-pressed'), 'true')
  assert.equal(await otherGate.getAttribute('aria-pressed'), 'false')
  await screenshot('dsm-dam')
  const dsm = await sample(page)
  const dsmFrameSample = await frameSample(stage.locator('canvas'))
  const changedByTerrain = await difference(page, procedural, dsm)
  assert.ok(changedByTerrain > .10, `Expected meaningful change from DSM, measured ${changedByTerrain}`)

  await page.getByTestId('virtual-weather-fog').click()
  assert.equal(await stage.getAttribute('data-weather'), 'fog')
  await page.getByTestId('virtual-weather-sunny').click()
  const facilities = page.getByTestId('virtual-facility-panel')
  await facilities.getByRole('button', { name: /2 号泄洪闸/ }).click()
  const popup = page.getByRole('dialog', { name: '2 号泄洪闸' })
  await popup.getByText('开启 · 放水动画').waitFor()
  await popup.getByRole('button', { name: '关闭信息浮窗' }).click()
  await camera('river').click()
  await page.waitForTimeout(500)
  await screenshot('dsm-downstream')
  await camera('reservoir').click()
  await page.waitForTimeout(500)
  await screenshot('dsm-reservoir')
  const cameraBaseline = await sample(page)
  await page.mouse.move(790, 550)
  await page.mouse.down()
  await page.mouse.move(640, 630, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(650)
  const changedByCamera = await difference(page, cameraBaseline, await sample(page))
  assert.ok(changedByCamera > .08, 'Rotate must change the DSM view')
  await screenshot('dsm-orbit')
  await page.getByTestId('virtual-gate-panel').getByRole('button', { name: '全关' }).click()
  assert.equal(await gate.getAttribute('aria-pressed'), 'false')
  await terrainSwitch.getByRole('tab', { name: '示意地形', exact: true }).click()
  await ready('procedural')

  const requestCount = requested.length
  await page.route(`**${terrainPath}`, (route) => route.fulfill({ status: 404, body: 'Missing test asset' }))
  await page.goto(base + reservoirPath + '&terrain=dsm')
  await ready('procedural')
  assert.equal(await stage.getAttribute('data-terrain-state'), 'error')
  assert.equal(requested.length, requestCount + 1)
  assert.deepEqual(errors, [])

  const result = {
    browser: 'Chrome', viewport, actualAssetBytes: terrainAsset.length,
    defaultProceduralAndOptInDsm: true, gateStatePreservedOnSwitch: true, fallbackOnMissingAsset: true,
    dsmHydraulicControlsAndComponentPick: true, dsmCameraPresetsAndOrbit: true, scenePixelDifference: { terrain: changedByTerrain, orbit: changedByCamera },
    frameSamples: { procedural: proceduralFrameSample, dsm: dsmFrameSample },
  }
  await writeFile(new URL('browser-verification.json', output), JSON.stringify(result, null, 2))
  console.log(result)
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
