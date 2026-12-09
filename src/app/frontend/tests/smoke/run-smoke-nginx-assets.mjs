import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const nginxOrigin = (process.env.NGINX_ASSET_BASE_URL ?? 'http://127.0.0.1:8089/spatial-assets/').trim()
process.env.VITE_ASSET_BASE_URL = nginxOrigin

// Pre-flight check that local Nginx :8089 is reachable
const healthRes = await fetch(new URL('/health', nginxOrigin))
assert.equal(healthRes.status, 200, `Nginx asset server health check failed at ${nginxOrigin}`)

const server = await createServer({ root, mode: 'app', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
let browser

try {
  const base = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  const nginxHits = []

  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && /THREE|WebGL|CORS|8089|draco|haidianxia|jiudianxia|spatial-assets/i.test(m.text())) {
      errors.push(m.text())
    }
  })
  page.on('response', (res) => {
    if (res.url().startsWith(nginxOrigin) && res.ok()) {
      nginxHits.push({
        url: res.url(),
        status: res.status(),
        contentType: res.headers()['content-type'] ?? '',
        cacheControl: res.headers()['cache-control'] ?? '',
        cors: res.headers()['access-control-allow-origin'] ?? '',
      })
    }
  })
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: { current: { time: '2026-12-09T18:00', temperature_2m: 6.5, precipitation: 0, wind_speed_10m: 2.1 } },
  }))

  for (const site of ['haidianxia', 'jiudianxia']) {
    await page.goto(`${base}/reservoir/${site}?mode=simulation`)
    const stage = page.locator('[data-testid="virtual-dam-view"][data-terrain-mode="real-dem"][data-terrain-state="ready"]')
    await stage.locator('canvas').waitFor({ timeout: 25000 })
    await page.waitForTimeout(900)
  }

  assert.deepEqual(errors, [], `Nginx live check had errors: ${errors.join('; ')}`)
  const hdxGlb = nginxHits.find((h) => h.url.includes('/scenes/haidianxia/model.glb?v='))
  const jdxGlb = nginxHits.find((h) => h.url.includes('/scenes/jiudianxia/model.glb?v='))
  const dracoWasm = nginxHits.find((h) => h.url.includes('/draco/draco_decoder.wasm'))
  const pbrTex = nginxHits.find((h) => h.url.includes('/textures/virtual-terrain/rock_face.jpg'))

  assert.ok(hdxGlb && hdxGlb.cacheControl.includes('immutable') && hdxGlb.cors === '*', 'Haidianxia Draco GLB must load immutable + CORS from Nginx :8089')
  assert.ok(jdxGlb && jdxGlb.cacheControl.includes('immutable') && jdxGlb.cors === '*', 'Jiudianxia Draco GLB must load immutable + CORS from Nginx :8089')
  assert.ok(dracoWasm && dracoWasm.contentType.includes('wasm'), 'Offline Draco WASM must load from Nginx :8089')
  assert.ok(pbrTex, 'Shared CC0 PBR textures must load from Nginx :8089')

  console.log(JSON.stringify({
    status: 'PASS',
    nginxOrigin,
    totalNginxResponses: nginxHits.length,
    haidianxiaGlb: hdxGlb,
    jiudianxiaGlb: jdxGlb,
    dracoWasm: dracoWasm.url,
    errors,
  }, null, 2))
} finally {
  await browser?.close()
  await server.close()
}
