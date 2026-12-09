import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const frontend = fileURLToPath(new URL('../..', import.meta.url))
const output = path.resolve(process.env.TAOHE_REPORT_DIR ?? path.join(frontend, '../../../reports/taohe-cesium'))
const errors = []
const localTiles = new Set()
const externalRequests = new Set()
await fs.mkdir(output, { recursive: true })
const server = await preview({ root: frontend, preview: { host: '127.0.0.1', port: 0 } })
let browser
async function waitForMap(page) {
  await page.locator('[data-map-state="ready"] canvas').waitFor()
  await page.waitForFunction(() => performance.getEntriesByType('resource').some(({ name }) =>
    name.includes('/NaturalEarthII/') && name.endsWith('.jpg'),
  ))
}

try {
  const url = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('request', (request) => {
    if (request.url().startsWith('http') && new URL(request.url()).origin !== url) externalRequests.add(request.url())
  })
  page.on('response', (response) => {
    const pathname = new URL(response.url()).pathname
    if (response.ok() && pathname.includes('/NaturalEarthII/') && pathname.endsWith('.jpg')) localTiles.add(pathname)
  })

  await page.goto(`${url}/overview?demo=1`)
  await page.getByRole('link', { name: '洮河设施地图' }).click()
  await page.waitForURL('**/overview?map=taohe')
  await waitForMap(page)
  await page.getByText('Natural Earth II', { exact: true }).waitFor()
  await page.waitForLoadState('networkidle')
  assert.ok(localTiles.size > 0, 'Local Natural Earth imagery tiles must load')
  const details = page.getByTestId('taohe-details')
  assert.match(await details.innerText(), /九甸峡水库[\s\S]+9\.43 亿[\s\S]+2202\.0 m[\s\S]+8\.647 亿/)
  await page.screenshot({ path: path.join(output, 'taohe_1920x1080.png') })
  await page.mouse.click(985, 300)
  await page.waitForFunction(() => document.querySelector('[data-testid=taohe-select-haidianxia]')?.getAttribute('aria-pressed') === 'true')

  const head = await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid=taohe-map] canvas')
    const gl = canvas?.getContext('webgl2')
    const debug = gl?.getExtension('WEBGL_debug_renderer_info')
    return {
      backend: gl && debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
      dpr: devicePixelRatio,
      canvas: [canvas.width, canvas.height],
    }
  })
  assert.ok(head.backend, 'A real WebGL2 context must be active on the scene canvas')

  const sample = page.evaluate(() => new Promise((resolve) => {
    const frames = []
    const start = performance.now()
    let last
    const tick = (now) => {
      if (last !== undefined) frames.push(now - last)
      last = now
      if (now - start >= 1400) {
        frames.sort((a, b) => a - b)
        resolve({ count: frames.length, p95Ms: frames[Math.floor(frames.length * 0.95)], maxMs: frames.at(-1) })
      } else {
        requestAnimationFrame(tick)
      }
    }
    requestAnimationFrame(tick)
  }))
  for (let i = 0; i < 12; i++) {
    await page.getByTestId('taohe-select-haidianxia').click()
    await page.getByTestId('taohe-select-jiudianxia').click()
  }
  const frameTimes = await sample
  await page.getByTestId('taohe-select-haidianxia').click()
  assert.match(await details.innerText(), /海甸峡水电站[\s\S]+1741 万[\s\S]+18,828 km²[\s\S]+日调节/)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.waitForFunction(() => document.querySelector('[data-testid=taohe-map] canvas')?.width === 1366)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1366)
  await page.screenshot({ path: path.join(output, 'taohe_haidianxia_1366x768.png') })

  // Record on a separate page so the screencast does not affect the frame sample.
  const videoPage = await context.newPage()
  await videoPage.setViewportSize({ width: 1366, height: 768 })
  await videoPage.goto(`${url}/overview?map=taohe`)
  await waitForMap(videoPage)
  await videoPage.waitForLoadState('networkidle')
  const cdp = await context.newCDPSession(videoPage)
  const frames = []
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    if (!frames.length || metadata.timestamp - frames.at(-1).at >= 1 / 25) {
      frames.push({ data, at: metadata.timestamp })
    }
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1366, maxHeight: 768 })
  await videoPage.waitForTimeout(650)
  await videoPage.getByTestId('taohe-select-haidianxia').click()
  await videoPage.waitForTimeout(950)
  await videoPage.getByTestId('taohe-select-jiudianxia').click()
  await videoPage.waitForTimeout(900)
  await videoPage.getByRole('button', { name: '显示全部设施' }).click()
  await videoPage.waitForTimeout(950)
  await cdp.send('Page.stopScreencast')
  assert.ok(frames.length >= 4)
  const video = path.join(output, 'taohe_facilities.webm')
  const frameDir = await fs.mkdtemp(path.join(os.tmpdir(), 'taohe-cast-'))
  try {
    await Promise.all(frames.map(({ data }, i) => fs.writeFile(path.join(frameDir, `frame-${i}.jpg`), Buffer.from(data, 'base64'))))
    const manifest = frames.flatMap(({ at }, i) => [
      `file 'frame-${i}.jpg'`,
      `duration ${((frames[i + 1]?.at ?? at + 0.75) - at).toFixed(3)}`,
    ])
    manifest.push(`file 'frame-${frames.length - 1}.jpg'`)
    await fs.writeFile(path.join(frameDir, 'frames.txt'), manifest.join('\n'))
    execFileSync('ffmpeg', [
      '-nostdin', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'frames.txt',
      '-vf', 'fps=25', '-c:v', 'libvpx-vp9', '-cpu-used', '4', '-pix_fmt', 'yuv420p', video,
    ], { cwd: frameDir, windowsHide: true })
  } finally {
    await fs.rm(frameDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 })
  }
  await videoPage.close()
  await page.getByRole('link', { name: '演示工作台' }).click()
  await page.waitForURL(`${url}/overview?demo=1`)
  assert.equal(await page.getByTestId('taohe-map').count(), 0)
  await page.getByRole('link', { name: '洮河设施地图' }).click()
  await page.locator('[data-map-state="ready"] canvas').waitFor()
  assert.equal(await page.locator('[data-testid=taohe-map] canvas').count(), 1)
  assert.deepEqual([...externalRequests], [])
  assert.deepEqual(errors, [])
  const videoProbe = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=width,height:format=duration,size', '-of', 'json', video,
  ], { encoding: 'utf8', windowsHide: true }))
  const results = { browser: browser.version(), ...head, frameTimes, localTileCount: localTiles.size, errors, videoProbe }
  await fs.writeFile(path.join(output, 'smoke-results.json'), JSON.stringify(results, null, 2))
  console.log(results)
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
