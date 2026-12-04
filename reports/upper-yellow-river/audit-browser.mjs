import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '../../frontend/node_modules/playwright-core/index.mjs'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const output = new URL('./audit/', import.meta.url)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const evidence = { base, errors: [], checks: [], samples: {} }

function checked(message) { evidence.checks.push(message) }
async function picture(page, name) {
  await page.screenshot({ path: fileURLToPath(new URL(name + '.png', output)) })
}

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })
  page.on('pageerror', (error) => evidence.errors.push(error.message))
  const loaded = new Set()
  page.on('request', (request) => loaded.add(request.url()))
  await page.goto(base + '/overview')
  const map = page.locator('[data-testid="upper-yellow-map"][data-map-state="ready"]')
  await map.locator('canvas').first().waitFor({ timeout: 20000 })
  assert.equal(await page.getByTestId('virtual-dam-view').count(), 0)
  assert.equal([...loaded].some((url) => /virtualDam|VirtualDamPreview|node_modules\/three\//.test(url)), false)
  checked('默认流域页 OpenLayers 二维且未请求虚拟坝')
  await picture(page, '01-basin-desktop')
  const list = page.locator('.upper-sites button')
  assert.ok(await list.count() >= 2, 'catalog map has at least 2 facilities')
  const target = list.filter({ hasText: '九甸峡' }).first()
  const site = await target.locator('strong').innerText()
  await target.click()
  assert.match((await page.getByTestId('upper-site-detail').locator('h2').innerText()), new RegExp(site))
  const selected = new URL(page.url()).searchParams.get('facility')
  assert.ok(selected)
  await page.getByRole('button', { name: '数据来源' }).click()
  await page.getByRole('link', { name: /HydroBASINS/ }).waitFor()
  await page.getByRole('button', { name: '工程资料' }).click()
  checked('目录选择、工程详情和来源联动')
  const enter = page.getByTestId('upper-enter-dam')
  await enter.click()
  const preview = page.locator('[data-testid="virtual-dam-view"][data-state="ready"]')
  const canvas = preview.locator('canvas')
  await canvas.waitFor({ timeout: 30000 })
  assert.equal(await map.count(), 0)
  assert.ok(await canvas.evaluate((element) => element.getContext('webgl2') !== null))
  assert.ok(new URL(page.url()).pathname.endsWith('/' + selected))
  checked('显式跳转正确水库、三维 WebGL2 已起用且二维已卸载')
  const gate = page.getByTestId('virtual-gate-2')
  assert.equal(await gate.getAttribute('aria-pressed'), 'false')
  await picture(page, '02-dam-closed')
  const before = await canvas.screenshot()
  await gate.click()
  await page.waitForTimeout(1250)
  assert.equal(await gate.getAttribute('aria-pressed'), 'true')
  assert.notDeepEqual(await canvas.screenshot(), before)
  checked('闸门按钮改变状态和三维画面')
  await picture(page, '03-dam-gate-open')
  await page.getByRole('button', { name: '全关' }).click()
  assert.equal(await gate.getAttribute('aria-pressed'), 'false')
  const reservoir = page.getByTestId('virtual-camera-reservoir')
  await reservoir.click()
  assert.equal(await reservoir.getAttribute('aria-pressed'), 'true')
  checked('关闭全部闸门和观察视角切换')
  await page.getByRole('link', { name: '返回所选水库' }).click()
  await map.locator('canvas').first().waitFor()
  assert.equal(new URL(page.url()).searchParams.get('facility'), selected)
  await page.goBack()
  await preview.waitFor({ timeout: 30000 })
  await page.goForward()
  await map.waitFor()
  checked('返回地图保留水库，浏览器前进后退恢复场景')
  await page.locator('[data-weather-state]').first().waitFor()
  await page.waitForFunction(() => /ready|error/.test(document.querySelector('[data-weather-state]')?.getAttribute('data-weather-state') ?? ''), undefined, { timeout: 18000 })
  evidence.samples.liveWeather = await page.locator('[data-weather-state]').first().getAttribute('data-weather-state')
  if (evidence.samples.liveWeather === 'ready') {
    await page.route('https://api.open-meteo.com/**', (route) => route.abort())
    await page.getByRole('button', { name: '更新', exact: true }).click()
    await page.locator('[data-weather-state="stale"]').getByText(/显示上次获取的天气/).waitFor()
    checked('同一地点天气刷新失败时保留上次有效结果并标明状态')
  }

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  mobile.on('pageerror', (error) => evidence.errors.push(error.message))
  await mobile.route('https://api.open-meteo.com/**', (route) => route.abort())
  await mobile.goto(base + '/overview?facility=' + encodeURIComponent(selected))
  await mobile.locator('[data-map-state="ready"] canvas').first().waitFor()
  await mobile.locator('[data-weather-state="error"]').first().waitFor()
  const dimensions = await mobile.evaluate(() => ({ viewport: innerWidth, scroll: document.documentElement.scrollWidth }))
  assert.ok(dimensions.scroll <= dimensions.viewport, 'horizontal overflow in mobile')
  evidence.samples.mobile = dimensions
  checked('移动端无横向溢出且天气错误回退生效')
  await picture(mobile, '04-basin-mobile')
  assert.deepEqual(evidence.errors, [])
} catch (error) {
  evidence.failure = error instanceof Error ? error.message : String(error)
  process.exitCode = 1
} finally {
  await browser.close()
  await writeFile(new URL('result.json', output), JSON.stringify(evidence, null, 2))
  console.log(evidence)
}
