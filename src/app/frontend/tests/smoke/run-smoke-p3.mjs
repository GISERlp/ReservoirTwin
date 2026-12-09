import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'

const frontend = fileURLToPath(new URL('../..', import.meta.url))
const reports = path.resolve(process.env.P3_REPORT_DIR ?? path.join(frontend, '../../../reports/p3'))
const screenshots = path.join(reports, 'screenshots')
const reservoirPath = '/reservoir/demo-longyangxia'
const studioPath = '/dev/twin-ui/industrial-hud/motion/twin-motion'
const viewport = { width: 1920, height: 1080 }
const result = { executedAt: new Date().toISOString(), checks: [], errors: [], screenshots: [], samples: {} }

function serverUrl(server) {
  return `http://127.0.0.1:${server.httpServer.address().port}`
}

function watchErrors(page, label) {
  page.on('pageerror', (error) => result.errors.push(`${label}: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') result.errors.push(`${label}: ${message.text()}`)
  })
}

async function check(name, run) {
  const entry = { name, status: 'FAIL' }
  result.checks.push(entry)
  try {
    entry.detail = await run()
    entry.status = 'PASS'
    console.log(`PASS ${name}`)
  } catch (error) {
    entry.detail = error.message
    throw error
  }
}

const click = (page, id) => page.getByTestId(id).click()
const caseDemo = (page, id) => click(page, `p3-case-${id}`)
const sceneButton = (page, scene) => page.getByTestId(`scene-btn-${scene}`)
const modeButton = (page, mode) => page.getByTestId(`mode-tab-${mode}`)

async function attribute(locator, name, expected) {
  const id = await locator.getAttribute('data-testid')
  await locator.page().waitForFunction(({ id, name, expected }) =>
    document.querySelector(`[data-testid="${id}"]`)?.getAttribute(name) === expected,
  { id, name, expected })
}

async function capture(page, name) {
  const file = path.join(screenshots, `${name}.png`)
  await page.screenshot({ path: file, caret: 'hide' })
  result.screenshots.push(path.relative(reports, file))
}

async function instrument(context) {
  await context.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window)
    const cancel = window.cancelAnimationFrame.bind(window)
    const pending = new Map()
    let maxPending = 0
    const visibilityListeners = new Set()
    const observed = new Map()
    let frameSample

    window.requestAnimationFrame = (callback) => {
      const id = request((time) => {
        pending.delete(id)
        callback(time)
      })
      pending.set(id, callback.name || '(anonymous)')
      maxPending = Math.max(maxPending, pending.size)
      return id
    }
    window.cancelAnimationFrame = (id) => {
      pending.delete(id)
      cancel(id)
    }
    const add = document.addEventListener.bind(document)
    const remove = document.removeEventListener.bind(document)
    document.addEventListener = (type, listener, options) => {
      if (type === 'visibilitychange' && listener) visibilityListeners.add(listener)
      add(type, listener, options)
    }
    document.removeEventListener = (type, listener, options) => {
      if (type === 'visibilitychange') visibilityListeners.delete(listener)
      remove(type, listener, options)
    }
    window.ResizeObserver = class extends ResizeObserver {
      observe(target, options) {
        if (!observed.has(this)) observed.set(this, new Set())
        observed.get(this).add(target)
        super.observe(target, options)
      }
      unobserve(target) {
        const targets = observed.get(this)
        targets?.delete(target)
        if (!targets?.size) observed.delete(this)
        super.unobserve(target)
      }
      disconnect() {
        observed.delete(this)
        super.disconnect()
      }
    }
    window.p3Runtime = {
      read() {
        return {
          pendingRaf: [...pending.values()],
          peakPendingRaf: maxPending,
          documentVisibilityListeners: visibilityListeners.size,
          resizeObservers: observed.size,
          detachedResizeTargets: [...observed.values()].flatMap((targets) => [...targets]).filter((target) => !target.isConnected).length,
        }
      },
      start() {
        maxPending = pending.size
        const intervals = []
        const longTasks = []
        const observer = new PerformanceObserver((list) => {
          longTasks.push(...list.getEntries().map(({ duration }) => duration))
        })
        observer.observe({ type: 'longtask' })
        let previous
        let frame
        const tick = (now) => {
          if (previous !== undefined) intervals.push(now - previous)
          previous = now
          frame = request(tick)
        }
        frame = request(tick)
        frameSample = { intervals, longTasks, stop: () => {
          cancel(frame)
          longTasks.push(...observer.takeRecords().map(({ duration }) => duration))
          observer.disconnect()
        } }
      },
      stop() {
        frameSample.stop()
        const { intervals, longTasks } = frameSample
        const ordered = intervals.sort((a, b) => a - b)
        const round = (v) => Number(v.toFixed(2))
        const ms = ordered.reduce((sum, interval) => sum + interval, 0)
        return {
          frames: ordered.length,
          elapsedMs: round(ms),
          averageFps: round(1000 * ordered.length / ms),
          frameMsP50: round(ordered[Math.floor(ordered.length * 0.50)]),
          frameMsP95: round(ordered[Math.floor(ordered.length * 0.95)]),
          maxFrameMs: round(ordered.at(-1)),
          longTasks: longTasks.map(round),
          ...this.read(),
        }
      },
    }
  })
}

async function runtimeResources(page, cdp, browserCdp) {
  const { metrics } = await cdp.send('Performance.getMetrics')
  const heap = metrics.find(({ name }) => name === 'JSHeapUsedSize')?.value
  const dom = await cdp.send('Memory.getDOMCounters')
  const { processInfo } = await browserCdp.send('SystemInfo.getProcessInfo')
  const gpuProcess = processInfo.find(({ type }) => type === 'GPU') ?? processInfo.find(({ type }) => type.toLowerCase() === 'gpu')
  let gpuMemory
  if (gpuProcess && process.platform === 'win32') {
    try {
      const cmd = `Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory -Filter "Name LIKE 'pid_${gpuProcess.id}_%'" | Select-Object Name,DedicatedUsage,SharedUsage | ConvertTo-Json -Compress`
      const output = execFileSync('powershell.exe', ['-NoProfile', '-Command', cmd], { encoding: 'utf8', windowsHide: true }).trim()
      gpuMemory = output ? [JSON.parse(output)].flat() : null
    } catch {
      gpuMemory = null
    }
  }
  const runtime = await page.evaluate(() => window.p3Runtime.read())
  return { heapBytes: heap, ...dom, gpuProcess, gpuMemory, ...runtime }
}

async function verifyStudio(page) {
  await click(page, 'p3-open')
  const lab = page.getByTestId('p3-motion-lab')
  await check('M01 staggered entrance', async () => {
    await click(page, 'p3-replay')
    const delays = await lab.locator('.twin-hud-enter').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationDelay))
    assert.deepEqual(delays, ['0s', '0.045s', '0.09s'])
    const animations = await lab.locator('.twin-hud-enter').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationName))
    assert.deepEqual(animations, ['twinHudEnter', 'twinHudEnter', 'twinHudEnter'])
    return { delays, animations }
  })

  await check('M02 rail reversal, chart resize and disposal', async () => {
    await caseDemo(page, 'M02')
    await lab.locator('canvas').first().waitFor()
    const layout = lab.locator('.twin-layout')
    for (const side of ['left', 'right']) {
      const rail = layout.locator(`.twin-layout__rail-toggle--${side}`)
      await rail.click()
      assert.equal(await layout.getAttribute(`data-${side}-collapsed`), 'true')
      await rail.dispatchEvent('click')
      await page.waitForFunction((side) => document.querySelector('.p3-layout')?.getAttribute(`data-${side}-collapsed`) === 'false', side)
      await page.waitForFunction((side) => getComputedStyle(document.querySelector(`.p3-layout .twin-layout__sidebar--${side}`)).transform === 'none', side)
    }
    const chart = lab.getByTestId('twin-chart-canvas-host')
    const before = await chart.locator('canvas').first().evaluate((node) => node.width)
    await click(page, 'p3-chart-resize')
    await page.waitForFunction((before) => document.querySelector('.p3-lab canvas')?.width < before, before)
    const after = await chart.locator('canvas').first().evaluate((node) => node.width)
    await chart.evaluate((node) => { window.p3OldChartHost = node })
    await capture(page, 'studio_M02_chart_resize')
    await caseDemo(page, 'M03')
    const disposed = await page.evaluate(() => {
      const host = window.p3OldChartHost
      delete window.p3OldChartHost
      return !host.isConnected && !host.querySelector('canvas')
    })
    assert.equal(disposed, true)
    return { canvasWidthBefore: before, canvasWidthAfter: after, disposed }
  })

  await check('M03 rapid mode switch keeps only the newest panel', async () => {
    for (const name of ['视频', '监测', '仿真']) {
      await lab.getByRole('button', { name, exact: true }).dispatchEvent('click')
    }
    const panel = lab.getByTestId('p3-mode-panel')
    assert.equal(await panel.count(), 1)
    assert.match(await panel.innerText(), /仿真/)
    assert.equal(await panel.evaluate((node) => getComputedStyle(node).animationName), 'twinModeEnter')
  })

  await check('M04 number tween cancels on missing value and settles at the newest target', async () => {
    await caseDemo(page, 'M04')
    const metric = lab.locator('.twin-metric')
    await click(page, 'p3-number-update')
    assert.match(await metric.getAttribute('class'), /twin-metric--animating/)
    await click(page, 'p3-number-missing')
    assert.equal(await metric.getAttribute('data-quality'), 'missing')
    assert.doesNotMatch(await metric.getAttribute('class'), /twin-metric--animating/)
    for (let i = 0; i < 4; i++) await lab.getByTestId('p3-number-update').dispatchEvent('click')
    await lab.locator('.twin-metric--animating').waitFor({ state: 'detached' })
    assert.match(await metric.innerText(), /1,460\.00/)
  })

  await check('M05 selection and opt-out remove local decorative loops', async () => {
    await caseDemo(page, 'M05')
    const marker = lab.getByRole('button', { name: '示例测点' })
    await marker.click()
    assert.equal(await marker.getAttribute('aria-pressed'), 'true')
    const ring = marker.locator('.twin-marker__ring')
    assert.equal(await ring.evaluate((node) => getComputedStyle(node).animationName), 'twinPulseRing')
    const reduce = page.getByRole('switch', { name: '停用预览动效' })
    await reduce.click()
    assert.equal(await ring.evaluate((node) => getComputedStyle(node).animationName), 'none')
    await caseDemo(page, 'M01')
    assert.deepEqual(await lab.locator('.twin-hud-enter').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationName)), ['none', 'none', 'none'])
    await reduce.click()
  })

  await check('M06 loading, failure, fallback, and retry', async () => {
    await caseDemo(page, 'M06')
    const stage = lab.getByTestId('p3-scene-stage')
    const original = await stage.getAttribute('data-scene')
    await click(page, 'p3-scene-fail')
    await stage.getByRole('status').waitFor()
    assert.equal(await stage.getAttribute('data-scene'), original)
    await stage.getByRole('alert').waitFor()
    await capture(page, 'studio_M06_load_failed')
    await stage.getByRole('button', { name: '保留当前场景' }).click()
    assert.equal(await stage.getAttribute('data-phase'), 'ready')
    assert.equal(await stage.getAttribute('data-scene'), original)
    await click(page, 'p3-scene-fail')
    await stage.getByRole('button', { name: '重试' }).click()
    await attribute(stage, 'data-phase', 'ready')
    assert.notEqual(await stage.getAttribute('data-scene'), original)
  })

  await check('M07 async scene handoff cancels stale requests', async () => {
    await caseDemo(page, 'M07')
    const stage = lab.getByTestId('p3-scene-stage')
    const current = await stage.getAttribute('data-scene')
    await click(page, 'p3-scene-fail')
    await click(page, 'p3-scene-burst')
    await attribute(stage, 'data-phase', 'ready')
    assert.notEqual(await stage.getAttribute('data-scene'), current)
    assert.equal(await stage.getByRole('alert').count(), 0)
    assert.equal(await stage.locator('.twin-scene-enter').evaluate((node) => getComputedStyle(node).animationName), 'twinSceneEnter')
    await click(page, 'p3-scene-load')
    await stage.getByRole('button', { name: '取消加载' }).click()
    const retained = await stage.getAttribute('data-scene')
    await page.waitForTimeout(750)
    assert.equal(await stage.getAttribute('data-scene'), retained)
  })
}

async function verifyTimeline(page, context, requireNative) {
  const lab = page.getByTestId('p3-motion-lab')
  await check('M08 play, background halt, foreground resume, pause and reset', async () => {
    await caseDemo(page, 'M08')
    const readout = lab.getByTestId('time-readout')
    const initial = await readout.innerText()
    await click(page, 'time-play-btn')
    await page.waitForFunction((initial) => document.querySelector('[data-testid=time-readout]')?.textContent.trim() !== initial, initial)
    const visibilityCdp = await context.newCDPSession(page)
    await visibilityCdp.send('Emulation.setFocusEmulationEnabled', { enabled: false })
    const cover = await context.newPage()
    await cover.goto('data:text/html,<title>Visibility check</title>')
    await cover.bringToFront()
    await page.waitForTimeout(150)
    const nativeVisibility = await page.evaluate(() => document.hidden)
    if (requireNative) assert.equal(nativeVisibility, true, 'Native Chrome did not hide the previous tab')
    if (!nativeVisibility) {
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
    }
    try {
      const atPause = await readout.innerText()
      await page.waitForTimeout(380)
      assert.equal(await readout.innerText(), atPause)
      assert.equal(await page.locator('html').getAttribute('data-twin-page-hidden'), '')
      const { pendingRaf } = await page.evaluate(() => window.p3Runtime.read())
      assert.ok(!pendingRaf.includes('tick'))
      if (!nativeVisibility) {
        await page.evaluate(() => {
          delete document.hidden
          document.dispatchEvent(new Event('visibilitychange'))
        })
      }
      await page.bringToFront()
      await page.waitForFunction((paused) => document.querySelector('[data-testid=time-readout]')?.textContent.trim() !== paused, atPause)
      await click(page, 'time-play-btn')
      const manualPause = await readout.innerText()
      await page.waitForTimeout(300)
      assert.equal(await readout.innerText(), manualPause)
      await click(page, 'time-reset-btn')
      assert.equal(await readout.innerText(), initial)
      return { visibilitySource: nativeVisibility ? 'native Chromium tab visibility' : 'injected visibilitychange (automated tab did not hide)' }
    } finally {
      await cover.close()
      await visibilityCdp.detach()
    }
  })
}

async function verifyNativeTimeline(chromePath, studioUrl) {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'reservoir-p3-native-'))
  const chrome = spawn(chromePath, [
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', 'about:blank',
  ], { stdio: 'ignore' })
  const terminated = once(chrome, 'exit')
  let browser
  try {
    let port
    for (let attempt = 0; attempt < 60 && !port; attempt++) {
      try {
        port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
        await delay(150)
      }
    }
    assert.ok(port, 'Isolated Chrome did not expose a local CDP port')
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { noDefaults: true })
    const [context] = browser.contexts()
    const [page] = context.pages()
    page.setDefaultTimeout(7000)
    await instrument(context)
    watchErrors(page, 'native timeline')
    await page.goto(`${studioUrl}${studioPath}`)
    await page.bringToFront()
    assert.equal(await page.evaluate(() => document.visibilityState), 'visible')
    await click(page, 'p3-open')
    await verifyTimeline(page, context, true)
  } finally {
    if (browser) {
      const browserCdp = await browser.newBrowserCDPSession()
      await browserCdp.send('Browser.close').catch(() => {})
    } else {
      chrome.kill()
    }
    await Promise.race([terminated, delay(5000)])
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 })
  }
}

async function verifyBusiness(page, cdp, browserCdp, baseUrl) {
  await page.goto(`${baseUrl}${reservoirPath}`)
  const stage = page.getByTestId('scene-canvas')
  await stage.waitFor()
  await page.waitForTimeout(650)
  await cdp.send('Performance.enable')

  await check('business rapid cross-axis clicks preserve latest independent intent', async () => {
    await page.evaluate(() => {
      document.querySelector('[data-testid=mode-tab-video]').click()
      document.querySelector('[data-testid=scene-btn-engineering]').click()
      document.querySelector('[data-testid=mode-tab-simulation]').click()
    })
    await page.waitForURL((url) => url.searchParams.get('mode') === 'simulation' && url.searchParams.get('scene') === 'engineering')
    await modeButton(page, 'monitor').click()
    await attribute(stage, 'data-scene-mode', 'monitor')
    await sceneButton(page, 'reservoir').click()
    await attribute(stage, 'data-scene-kind', 'reservoir')
    await page.waitForTimeout(650)
  })

  await check('24 round trips, 24 mode switches, 24 scene switches and 24 rail reversals', async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    result.samples.baselineResources = await runtimeResources(page, cdp, browserCdp)
    await page.evaluate(() => window.p3Runtime.start())
    await page.waitForTimeout(1250)
    result.samples.baselineFrames = await page.evaluate(() => window.p3Runtime.stop())

    const sceneNode = await stage.elementHandle()
    await page.evaluate(() => window.p3Runtime.start())
    for (let i = 0; i < 24; i++) {
      const target = ['video', 'simulation', 'monitor'][i % 3]
      const scene = i % 2 ? 'reservoir' : 'engineering'
      await modeButton(page, target).dispatchEvent('click')
      await attribute(stage, 'data-scene-mode', target)
      await sceneButton(page, scene).dispatchEvent('click')
      await attribute(stage, 'data-scene-kind', scene)
      const rail = page.locator(i % 2 ? '.twin-layout__rail-toggle--left' : '.twin-layout__rail-toggle--right')
      await rail.dispatchEvent('click')
      await rail.dispatchEvent('click')
    }
    assert.equal(await stage.evaluate((node, original) => node === original, sceneNode), true)
    await sceneNode.dispose()
    async function roundTrips(count) {
      for (let i = 0; i < count; i++) {
        await page.getByTestId('back-to-overview-btn').dispatchEvent('click')
        await page.waitForURL('**/overview?demo=1')
        await page.getByTestId('enter-reservoir-btn').dispatchEvent('click')
        await page.waitForURL((url) => url.pathname === reservoirPath)
        await stage.waitFor()
      }
    }
    await roundTrips(24)
    result.samples.switchFrames = await page.evaluate(() => window.p3Runtime.stop())
    result.samples.immediateResources = await runtimeResources(page, cdp, browserCdp)
    await page.waitForTimeout(1300)
    await page.evaluate(() => window.p3Runtime.start())
    await page.waitForTimeout(1250)
    result.samples.stableFrames = await page.evaluate(() => window.p3Runtime.stop())
    result.samples.stableResources = await runtimeResources(page, cdp, browserCdp)
    const { baselineResources: before, stableResources: after } = result.samples
    assert.equal(after.detachedResizeTargets, 0)
    assert.equal(after.documentVisibilityListeners, before.documentVisibilityListeners)
    assert.equal(after.resizeObservers, before.resizeObservers)
    assert.ok(after.pendingRaf.length <= before.pendingRaf.length)

    await cdp.send('HeapProfiler.collectGarbage')
    result.samples.stableAfterGc = await runtimeResources(page, cdp, browserCdp)
    await roundTrips(24)
    await page.waitForTimeout(1300)
    await cdp.send('HeapProfiler.collectGarbage')
    result.samples.secondBatchAfterGc = await runtimeResources(page, cdp, browserCdp)
    for (const sample of [result.samples.stableAfterGc, result.samples.secondBatchAfterGc]) {
      assert.equal(sample.resizeObservers, before.resizeObservers)
      assert.equal(sample.documentVisibilityListeners, before.documentVisibilityListeners)
      assert.equal(sample.detachedResizeTargets, 0)
      assert.ok(sample.pendingRaf.length <= before.pendingRaf.length)
    }
  })

  await check('1366×768 to 3840×2160 layout and system reduced motion', async () => {
    for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440], [3840, 2160]]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(200)
      for (const route of ['overview', 'reservoir']) {
        const button = route === 'overview' ? 'back-to-overview-btn' : 'enter-reservoir-btn'
        await click(page, button)
        await page.waitForURL((url) => url.pathname === (route === 'overview' ? '/overview' : reservoirPath))
        await page.waitForTimeout(500)
        const geometry = await page.evaluate(() => {
          const [left, right] = [...document.querySelectorAll('.twin-layout__sidebar')].map((node) => node.getBoundingClientRect())
          return { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, centerWidth: right.left - left.right }
        })
        assert.equal(geometry.width, geometry.scrollWidth)
        assert.ok(geometry.centerWidth >= width * 0.5)
        await capture(page, `${route}_${width}x${height}`)
      }
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await modeButton(page, 'video').click()
    await attribute(stage, 'data-scene-mode', 'video')
    assert.deepEqual(await page.locator('.mode-content').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationName)), ['none', 'none'])
    const railDuration = await page.locator('.twin-layout__sidebar--left').evaluate((node) => getComputedStyle(node).transitionDuration)
    assert.ok(railDuration.split(',').every((duration) => Number.parseFloat(duration) <= 0.001))
    await page.setViewportSize(viewport)
  })
}

async function recordWalkthrough(browser, baseUrl, studioUrl) {
  const frameDir = await fs.mkdtemp(path.join(os.tmpdir(), 'reservoir-p3-frames-'))
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  watchErrors(page, 'recording')
  const cdp = await context.newCDPSession(page)
  const frames = []

  await page.goto(`${baseUrl}/overview?demo=1`)
  cdp.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
    const timestamp = metadata.timestamp
    if (!frames.length || timestamp - frames.at(-1).timestamp >= 1 / 30) {
      const name = `frame-${frames.length}.jpg`
      const saved = fs.writeFile(path.join(frameDir, name), Buffer.from(data, 'base64')).then(
        () => null, (error) => error,
      )
      frames.push({ name, timestamp, saved })
    }
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {
      // A final frame can race with Page.stopScreencast during cleanup.
    })
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 1440, maxHeight: 900 })
  const pause = (ms = 680) => page.waitForTimeout(ms)
  try {
    await pause()
    await click(page, 'enter-reservoir-btn')
    await pause()
    for (const side of ['left', 'right']) {
      const rail = page.locator(`.twin-layout__rail-toggle--${side}`)
      await rail.click()
      await pause(400)
      await rail.click()
      await pause(400)
    }
    await modeButton(page, 'video').click()
    await pause()
    await modeButton(page, 'simulation').click()
    await pause()
    await sceneButton(page, 'engineering').click()
    await pause()
    await click(page, 'sim-create-snapshot-btn')
    await click(page, 'sim-play-toggle')
    await pause(1100)

    await page.goto(`${studioUrl}${studioPath}`)
    await click(page, 'p3-open')
    await page.getByTestId('p3-motion-lab').scrollIntoViewIfNeeded()
    await click(page, 'p3-replay')
    await pause()
    await caseDemo(page, 'M04')
    await click(page, 'p3-number-update')
    await pause()
    await click(page, 'p3-number-missing')
    await pause()
    await caseDemo(page, 'M05')
    await page.getByRole('button', { name: '示例测点' }).click()
    await pause()
    await caseDemo(page, 'M07')
    await click(page, 'p3-scene-fail')
    await page.getByTestId('p3-scene-stage').getByRole('alert').waitFor()
    await pause()
    await page.getByRole('button', { name: '重试' }).click()
    await pause(1350)
    await click(page, 'p3-scene-burst')
    await pause(1350)
    await page.getByRole('switch', { name: '停用预览动效' }).click()
    await caseDemo(page, 'M01')
    await click(page, 'p3-replay')
    await pause(1050)
    await cdp.send('Page.stopScreencast')
    const failures = (await Promise.all(frames.map(({ saved }) => saved))).filter(Boolean)
    assert.equal(failures.length, 0, failures[0]?.message)
    assert.ok(frames.length >= 60)
    const manifest = frames.flatMap(({ name, timestamp }, index) => {
      const next = frames[index + 1]?.timestamp
      const duration = next && timestamp ? next - timestamp : 0.8
      return [`file '${name}'`, `duration ${duration.toFixed(3)}`]
    })
    manifest.push(`file '${frames.at(-1).name}'`)
    await fs.writeFile(path.join(frameDir, 'frames.txt'), manifest.join('\n'))
    const name = 'p3_motion_walkthrough.webm'
    const file = path.join(reports, name)
    execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'frames.txt',
      '-vf', 'scale=1440:900:flags=lanczos,fps=25', '-c:v', 'libvpx-vp9', '-cpu-used', '4', '-row-mt', '1',
      '-crf', '30', '-b:v', '0',
      '-pix_fmt', 'yuv420p', file,
    ], { cwd: frameDir, windowsHide: true })
    const probe = JSON.parse(execFileSync('ffprobe', [
      '-v', 'error', '-show_entries', 'stream=codec_name,width,height:format=duration,size', '-of', 'json', file,
    ], { encoding: 'utf8', windowsHide: true }))
    assert.ok(Number(probe.format.duration) > 5)
    assert.ok(Number(probe.format.size) > 50_000)
    result.video = { name, capturedFrames: frames.length, ...probe }
    return result.video
  } finally {
    await context.close()
    await Promise.all(frames.map(({ saved }) => saved))
    await fs.rm(frameDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 })
  }
}

await fs.mkdir(screenshots, { recursive: true })
let studio
let app
let browser
try {
  studio = await createServer({
    root: frontend,
    mode: 'studio',
    cacheDir: path.join(frontend, 'node_modules/.vite-p3-studio'),
    server: { host: '127.0.0.1', port: 0, watch: null },
  })
  await studio.listen()
  app = await preview({ root: frontend, preview: { host: '127.0.0.1', port: 0 } })
  const headless = process.env.P3_HEADED !== '1'
  browser = await chromium.launch({ channel: 'chrome', headless })
  const browserCdp = await browser.newBrowserCDPSession()
  const { gpu } = await browserCdp.send('SystemInfo.getInfo')
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  await instrument(context)
  const studioPage = await context.newPage()
  studioPage.setDefaultTimeout(7000)
  watchErrors(studioPage, 'Studio')
  await studioPage.goto(`${serverUrl(studio)}${studioPath}`)
  await verifyStudio(studioPage)
  if (process.env.P3_NATIVE_CHROME) {
    await studioPage.close()
    await verifyNativeTimeline(process.env.P3_NATIVE_CHROME, serverUrl(studio))
  } else {
    await verifyTimeline(studioPage, context, false)
    await studioPage.close()
  }

  const page = await context.newPage()
  page.setDefaultTimeout(7000)
  watchErrors(page, 'business')
  const cdp = await context.newCDPSession(page)
  await page.goto(`${serverUrl(app)}/overview?demo=1`)
  result.environment = {
    os: `${os.type()} ${os.release()}`,
    node: process.version,
    browser: `Chrome ${browser.version()} (${headless ? 'headless' : 'headed'})`,
    viewport,
    dpr: await page.evaluate(() => devicePixelRatio),
    devices: gpu.devices,
    compositor: gpu.featureStatus.gpu_compositing,
    webgl2: await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      if (!gl) return null
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    }),
  }
  await verifyBusiness(page, cdp, browserCdp, serverUrl(app))
  await context.close()
  await check('visible business and Studio walkthrough', () => recordWalkthrough(browser, serverUrl(app), serverUrl(studio)))
  await check('no page or console errors', () => assert.deepEqual(result.errors, []))
} catch (error) {
  result.failure = error.stack
  console.error(error)
  process.exitCode = 1
} finally {
  await browser?.close()
  await studio?.close()
  await new Promise((resolve) => app ? app.httpServer.close(resolve) : resolve())
  await fs.writeFile(path.join(reports, 'smoke-results.json'), JSON.stringify(result, null, 2))
}
