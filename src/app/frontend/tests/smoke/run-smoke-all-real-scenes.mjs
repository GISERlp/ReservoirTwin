import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const output = new URL('../../../../../reports/multi-site-real-dem-integration/', import.meta.url)
const viewport = { width: 1600, height: 960 }
await mkdir(output, { recursive: true })

const SITES = [
  { siteId: 'longyangxia', name: '龙羊峡水库', gateCount: 5, partLabel: '178 m 混凝土重力拱坝' },
  { siteId: 'laxiwa', name: '拉西瓦水电站', gateCount: 5, partLabel: '250 m 抛物线双曲薄拱坝' },
  { siteId: 'liujiaxia', name: '刘家峡水库', gateCount: 5, partLabel: '147 m 混凝土重力坝（10 坝段）' },
  { siteId: 'gongboxia', name: '公伯峡水电站', gateCount: 2, partLabel: '132.2 m 混凝土面板堆石坝体' },
  { siteId: 'lijiaxia', name: '李家峡水库', gateCount: 4, partLabel: '155 m 三心圆双曲拱坝' },
  { siteId: 'shitouxia', name: '石头峡水电站', gateCount: 3, partLabel: '左岸 3 孔溢洪道与泄槽' },
  { siteId: 'maerdang', name: '玛尔挡水电站', gateCount: 3, partLabel: '430 m 陡槽泄洪道与挑流鼻坎' },
]

const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } })
let browser

async function frameSample(canvas) {
  return canvas.evaluate((element) => new Promise((resolve) => {
    const gl = element.getContext('webgl2')
    const debug = gl?.getExtension('WEBGL_debug_renderer_info')
    const times = []
    function collect(timestamp) {
      times.push(timestamp)
      if (times.length <= 16) requestAnimationFrame(collect)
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
  const allErrors = []
  const siteResults = []
  let activeSiteId = ''
  let siteTracker = null

  page.on('pageerror', (err) => allErrors.push(`[${activeSiteId}] pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /THREE|Shader|WebGL|draco|Uncaught|404|Failed to load/i.test(msg.text())) {
      allErrors.push(`[${activeSiteId}] console: ${msg.text()}`)
    }
  })
  page.on('response', async (res) => {
    if (!siteTracker) return
    const parsed = new URL(res.url())
    const p = parsed.pathname
    if (p.endsWith(`/scenes/${activeSiteId}/model.glb`) && res.ok()) {
      siteTracker.glbBytes = (await res.body()).length
      siteTracker.glbVersioned = parsed.searchParams.has('v')
    }
    if (p.endsWith(`/scenes/${activeSiteId}/scene.meta.json`) && res.ok()) siteTracker.metaOk = true
    if (p.endsWith(`/scenes/${activeSiteId}/water-data.png`) && res.ok()) siteTracker.waterDataOk = true
    if (p.endsWith('/draco/draco_decoder.wasm') && res.ok()) siteTracker.dracoWasmOk = true
    if (p.includes('/spatial-assets/') && !res.ok()) {
      allErrors.push(`[${activeSiteId}] HTTP ${res.status()} on ${p}`)
    }
  })
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: { current: { time: '2026-12-22T14:00', temperature_2m: 4.5, precipitation: 0, wind_speed_10m: 3.1 } },
  }))

  const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(name, output)) })

  for (const s of SITES) {
    activeSiteId = s.siteId
    siteTracker = { glbBytes: 0, glbVersioned: false, metaOk: false, waterDataOk: false, dracoWasmOk: false }

    await page.goto(`${base}/reservoir/${s.siteId}?mode=simulation`)
    const stage = page.locator('[data-testid="virtual-dam-view"][data-terrain-mode="real-dem"][data-terrain-state="ready"]')
    await stage.locator('canvas').waitFor({ timeout: 30000 })
    await page.waitForTimeout(1300)

    assert.ok(siteTracker.metaOk, `${s.siteId} scene.meta.json must load cleanly`)
    assert.ok(siteTracker.waterDataOk, `${s.siteId} water-data.png must load cleanly`)
    assert.ok(siteTracker.glbVersioned, `${s.siteId} model.glb must carry ?v=<hash>`)
    assert.ok(siteTracker.glbBytes > 400_000, `${s.siteId} model.glb too small: ${siteTracker.glbBytes}`)

    // Verify exact gate count in simulation panel
    const gatePanel = page.getByTestId('single-sim-gate-panel')
    const gateButtons = await gatePanel.getByRole('button', { name: /^[1-6] 号闸门$/ }).count()
    assert.equal(gateButtons, s.gateCount, `${s.siteId} expected ${s.gateCount} gate buttons, got ${gateButtons}`)

    await shot(`01_${s.siteId}_dam_hero.png`)
    const perf = await frameSample(stage.locator('canvas'))

    // Open all gates & verify animated live discharge
    for (let i = 1; i <= s.gateCount; i++) {
      await page.getByTestId(`single-gate-${i}`).click()
    }
    await page.waitForTimeout(1150)
    const bufA = await stage.locator('canvas').screenshot()
    await page.waitForTimeout(350)
    const bufB = await stage.locator('canvas').screenshot()
    const animated = !bufA.equals(bufB)
    assert.ok(animated, `${s.siteId} live WebGL animation check failed (identical frames)`)
    await shot(`02_${s.siteId}_gates_spill.png`)

    // Reservoir preset + rain weather
    await page.getByTestId('single-weather-rain').click()
    await page.getByTestId('single-camera-reservoir').click()
    await page.waitForTimeout(850)
    await shot(`03_${s.siteId}_reservoir_rain.png`)

    // River preset + sunny weather
    await page.getByTestId('single-weather-sunny').click()
    await page.getByTestId('single-camera-river').click()
    await page.waitForTimeout(850)
    await shot(`04_${s.siteId}_river.png`)

    // Monitor mode + click part -> floating info popover
    await page.getByTestId('single-mode-monitor').click()
    await page.getByTestId('single-monitor-facilities').getByRole('button', { name: s.partLabel }).click()
    const popover = page.getByTestId('virtual-part-popover')
    await popover.getByText(s.partLabel, { exact: true }).waitFor({ timeout: 8000 })
    await popover.getByRole('button', { name: '关闭信息浮窗' }).click()

    siteResults.push({
      siteId: s.siteId,
      name: s.name,
      status: 'PASS',
      glbBytes: siteTracker.glbBytes,
      glbVersioned: siteTracker.glbVersioned,
      gateCount: s.gateCount,
      liveAnimationVerified: animated,
      partPickingVerified: true,
      frameSample: perf,
    })
    console.log(`[all-real-scenes] PASS ${s.siteId} (${s.name}) | GLB ${(siteTracker.glbBytes / 1024 / 1024).toFixed(2)} MB | median ${perf.medianMs} ms`)
  }

  assert.deepEqual(allErrors, [], `Browser errors encountered: ${allErrors.join(' | ')}`)

  const report = {
    status: 'PASS',
    executedAt: new Date().toISOString(),
    browser: browser.version(),
    viewport,
    verifiedSiteCount: siteResults.length,
    sites: siteResults,
    errors: allErrors,
  }
  await writeFile(new URL('browser-verification.json', output), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify({ status: 'PASS', verifiedSiteCount: siteResults.length, errors: [] }, null, 2))
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
