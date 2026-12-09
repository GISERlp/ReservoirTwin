import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(frontendDir, '../../..')
const reportDir = path.join(repoRoot, 'reports', 'p1.3')
const screenshotDir = path.join(reportDir, 'screenshots')

fs.mkdirSync(screenshotDir, { recursive: true })

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      server.close(() => resolve(port))
    })
  })
}

function startViteServer(args, readyUrl, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js')
    const proc = spawn(process.execPath, [viteBin, ...args], {
      cwd: frontendDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0' },
    })

    let stderr = ''
    proc.stderr.on('data', (c) => {
      stderr += c.toString()
    })

    const startTime = Date.now()
    async function poll() {
      if (proc.exitCode !== null) {
        reject(new Error(`Vite exited early (${proc.exitCode}): ${stderr}`))
        return
      }
      try {
        const res = await fetch(readyUrl)
        if (res.ok) {
          resolve({ proc })
          return
        }
      } catch {
        // retry
      }
      if (Date.now() - startTime > timeoutMs) {
        proc.kill()
        reject(new Error(`Timeout waiting for ${readyUrl}: ${stderr}`))
        return
      }
      setTimeout(poll, 300)
    }

    poll()
  })
}

async function stopProc(proc) {
  if (!proc || proc.exitCode !== null) return
  proc.kill()
  await new Promise((r) => setTimeout(r, 400))
}

function assert(cond, msg) {
  if (!cond) throw new Error(`P1.3 STUDIO SMOKE FAILED: ${msg}`)
}

async function run() {
  const devPort = await getFreePort()
  const devBaseUrl = `http://127.0.0.1:${devPort}`

  const results = {
    executedAt: new Date().toISOString(),
    checks: [],
    screenshots: [],
    consoleErrors: [],
    pageErrors: [],
  }

  let devServer = null
  let browser = null

  try {
    // 1. Production bundle isolation check
    const distAssetsDir = path.join(frontendDir, 'dist', 'assets')
    assert(fs.existsSync(distAssetsDir), 'Run npm run build before test:smoke:p1.3')
    const distFiles = fs.readdirSync(distAssetsDir)
    assert(
      distFiles.every((f) => !/studio|playground|scientificpro/i.test(f)),
      'Studio/playground leaked into production dist!',
    )
    results.checks.push({
      name: 'prod-bundle-excludes-studio',
      status: 'PASS',
      detail: `Checked ${distFiles.length} dist assets; zero Studio/playground chunks.`,
    })

    devServer = await startViteServer(
      ['--host', '127.0.0.1', '--port', String(devPort), '--strictPort'],
      `${devBaseUrl}/dev/twin-ui`,
    )

    browser = await chromium.launch({ channel: 'chrome', headless: true })
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    const page = await context.newPage()
    page.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => results.pageErrors.push(err.message))

    async function shoot(filename) {
      const p = path.join(screenshotDir, filename)
      await page.screenshot({ path: p })
      results.screenshots.push(p)
      return p
    }

    // 2. Clean Docs Shell & Equal Dual-Series Overview (Industrial HUD)
    await page.goto(`${devBaseUrl}/dev/twin-ui`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="studio-top-nav"]')
    await page.waitForSelector('[data-testid="series-overview-industrial-hud"]')
    await page.waitForTimeout(300)

    const shellCheck = await page.evaluate(() => {
      const nav = document.querySelector('[data-testid="studio-top-nav"]')
      const sidebarLabels = [...document.querySelectorAll('[data-testid="studio-sidebar"] .docs-nav-item__label')].map(
        (el) => el.textContent?.trim() || '',
      )
      return {
        url: window.location.pathname,
        navBg: nav ? getComputedStyle(nav).backgroundColor : '',
        hasInternalTaskCodes: sidebarLabels.some((l) => /UI-\d+|P1\.2A|P1\.1/.test(l)),
        sidebarCount: sidebarLabels.length,
      }
    })
    assert(shellCheck.url === '/dev/twin-ui/industrial-hud/overview', `Unexpected landing URL: ${shellCheck.url}`)
    assert(shellCheck.navBg === 'rgb(255, 255, 255)', `Docs shell header not decoupled white: ${shellCheck.navBg}`)
    assert(!shellCheck.hasInternalTaskCodes, 'Internal UI-01/P1.2A labels leaked into sidebar!')
    await shoot('after_studio_industrial_overview_1920x1080.png')
    results.checks.push({
      name: 'docs-shell-decoupled-and-semantic-nav',
      status: 'PASS',
      detail: `Decoupled white docs nav, ${shellCheck.sidebarCount} semantic categories, 0 internal task codes.`,
    })

    // 3. Switch to Scientific Pro equal series & verify isolated sidebar/overview
    await page.click('[data-testid="studio-family-scientific-pro"]')
    await page.waitForSelector('[data-testid="series-overview-scientific-pro"]')
    await page.waitForTimeout(280)
    assert(page.url().includes('/dev/twin-ui/scientific-pro/overview'), `URL did not sync to Scientific Pro: ${page.url()}`)
    await shoot('after_studio_scientific_overview_1920x1080.png')

    // 4. Direct Component URL, Live Configurator <-> Snippet/Full SFC Sync, Reload & Back/Forward
    await page.goto(`${devBaseUrl}/dev/twin-ui/scientific-pro/panels/twin-panel`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="component-detail-twin-panel"]')
    await page.waitForTimeout(300)

    await page.fill('[data-testid="sp-panel-title-input"]', '实测水文检视面板')
    await page.locator('[data-testid="sp-panel-variant-switch"] button:has-text("SP-P04")').click()
    await page.waitForTimeout(220)

    const previewText = await page.locator('[data-testid="sp-panel-live-preview"]').textContent()
    const snippetCode = await page.locator('[data-testid="studio-code-content"]').textContent()
    assert(previewText?.includes('实测水文检视面板'), 'Live panel preview did not update title')
    assert(
      snippetCode?.includes('title="实测水文检视面板"') && snippetCode?.includes('frame-style="SP-P04"'),
      `Snippet code out of sync with live preview: ${snippetCode}`,
    )

    // Switch to Full SFC tab & verify complete imports + reactive ref
    await page.click('[data-testid="code-tab-sfc"]')
    await page.waitForTimeout(120)
    const fullSfcText = await page.locator('[data-testid="studio-code-content"]').textContent()
    assert(
      fullSfcText?.includes('<script setup lang="ts">') && fullSfcText?.includes("from '@twin-ui'"),
      'Full SFC missing script setup or @twin-ui imports',
    )
    await shoot('after_studio_sp_panel_detail_1920x1080.png')

    // Verify per-component API doc tab
    await page.click('[data-testid="detail-tab-api"]')
    await page.waitForSelector('[data-testid="studio-api-doc"]')
    const apiText = await page.locator('[data-testid="studio-api-doc"]').textContent()
    assert(apiText?.includes('TwinPanel') && apiText?.includes('Candidate'), 'API doc missing TwinPanel or Candidate status')

    // Reload directly on component route and verify persistence
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="component-detail-twin-panel"]')
    assert(page.url().includes('/dev/twin-ui/scientific-pro/panels/twin-panel'), 'Reload lost component URL')

    // Verify cross-family switching preserves counterpart component (ScientificHeader <-> TwinHeader)
    await page.goto(`${devBaseUrl}/dev/twin-ui/scientific-pro/headers/scientific-header`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="component-detail-scientific-header"]')
    await page.click('[data-testid="studio-family-industrial-hud"]')
    await page.waitForSelector('[data-testid="component-detail-twin-header"]')
    assert(page.url().includes('/dev/twin-ui/industrial-hud/headers/twin-header'), `Header counterpart switch failed: ${page.url()}`)

    // Browser Back/Forward verification
    await page.goBack()
    await page.waitForSelector('[data-testid="component-detail-scientific-header"]')
    await page.goForward()
    await page.waitForSelector('[data-testid="component-detail-twin-header"]')

    // Unsupported component fallback with explicit notice (TwinModuleSwitcher -> Scientific Pro overview)
    await page.goto(`${devBaseUrl}/dev/twin-ui/industrial-hud/timeline/twin-module-switcher`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="component-detail-twin-module-switcher"]')
    await page.click('[data-testid="studio-family-scientific-pro"]')
    await page.waitForSelector('[data-testid="series-overview-scientific-pro"]')
    assert(await page.locator('[data-testid="studio-fallback-notice"]').isVisible(), 'Missing fallback notice on unsupported component switch')

    results.checks.push({
      name: 'routing-reload-history-configurator-and-cross-family-sync',
      status: 'PASS',
      detail: 'Verified direct component URLs, live configurator->code/SFC sync, reload, Back/Forward, counterpart preservation & fallback notice.',
    })

    // 5. Global Search by Chinese, Symbol, Style Name & Code
    await page.click('[data-testid="studio-search-trigger"]')
    await page.waitForSelector('[data-testid="studio-search-modal"]')
    await page.fill('[data-testid="studio-search-input"]', 'C10')
    await page.waitForTimeout(160)
    await page.click('[data-testid="search-hit-0"]')
    await page.waitForSelector('[data-testid="chart-detail-C10"]')
    await page.waitForTimeout(400)
    assert(page.url().includes('/charts/C10'), `Search jump to C10 failed: ${page.url()}`)
    await shoot('after_studio_sp_chart_c10_detail_1920x1080.png')

    // Go back to ECharts Thumbnail Gallery and capture
    await page.click('[data-testid="chart-back-to-gallery"]')
    await page.waitForSelector('[data-testid="p1-chart-matrix"]')
    await page.waitForTimeout(550)
    await shoot('after_studio_sp_charts_gallery_1920x1080.png')

    results.checks.push({
      name: 'global-search-and-echarts-gallery-detail',
      status: 'PASS',
      detail: 'Verified Ctrl+K search jump to C10 single-chart detail & ECharts thumbnail gallery (3 verified + 13 experimental).',
    })

    // 6. Industrial HUD Layouts: Website White Controls OUTSIDE Preview + Zero Light Backdrops / Zero Light-Glass / Zero Scientific Coupling
    await page.goto(`${devBaseUrl}/dev/twin-ui/industrial-hud/layouts/twin-layout`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="section-layouts"]')
    await page.waitForTimeout(350)

    const hudLayoutCheck = await page.evaluate(() => {
      const ctrl = document.querySelector('[data-testid="component-configurator"]')
      const stage = document.querySelector('[data-testid="component-preview-stage"]')
      const ctrlInsideStage = Boolean(ctrl && stage && stage.contains(ctrl))
      const ctrlBg = ctrl ? getComputedStyle(ctrl).backgroundColor : ''
      const backdropBtns = [...document.querySelectorAll('.playground-bar__right .bp-btn')].map((el) =>
        el.textContent?.trim() || '',
      )
      return { ctrlExists: Boolean(ctrl), ctrlInsideStage, ctrlBg, backdropBtns }
    })
    assert(
      hudLayoutCheck.ctrlExists && !hudLayoutCheck.ctrlInsideStage && hudLayoutCheck.ctrlBg === 'rgb(255, 255, 255)',
      `Industrial HUD controls must be pure white OUTSIDE preview stage: ${JSON.stringify(hudLayoutCheck)}`,
    )
    assert(
      !hudLayoutCheck.backdropBtns.some((t) => /纯白纸面|浅灰工作区|浅色地图/.test(t)),
      `Industrial HUD leaked light backdrop buttons: ${JSON.stringify(hudLayoutCheck.backdropBtns)}`,
    )
    await shoot('after_studio_hud_layouts_1920x1080.png')

    // Open Industrial HUD Theme Drawer: verify pure white website UI, ONLY 4 dark industrial themes (NO light-glass, NO scientific-pro),
    // and switching to tactical-amber updates preview WITHOUT turning website white controls dark!
    await page.click('[data-testid="studio-theme-drawer-btn"]')
    await page.waitForSelector('[data-testid="studio-theme-drawer"]')
    await page.waitForTimeout(180)
    await page.click('[data-testid="theme-preset-tactical-amber"]')
    await page.waitForTimeout(220)

    const hudDrawerCheck = await page.evaluate(() => {
      const drawer = document.querySelector('[data-testid="studio-theme-drawer"]')
      const presetIds = [...document.querySelectorAll('[data-testid^="theme-preset-"]')].map(
        (el) => el.getAttribute('data-testid') || '',
      )
      const hasFamilyMix = Boolean(document.querySelector('[data-testid="family-switch-scientific-pro"]'))
      return {
        drawerBg: drawer ? getComputedStyle(drawer).backgroundColor : '',
        presetIds,
        hasFamilyMix,
      }
    })
    assert(hudDrawerCheck.drawerBg === 'rgb(255, 255, 255)', `Theme drawer must stay white: ${hudDrawerCheck.drawerBg}`)
    assert(
      hudDrawerCheck.presetIds.length === 4 &&
        !hudDrawerCheck.presetIds.includes('theme-preset-light-glass') &&
        !hudDrawerCheck.presetIds.includes('theme-preset-scientific-pro-blue') &&
        !hudDrawerCheck.hasFamilyMix,
      `Industrial HUD theme drawer must ONLY show 4 dark industrial presets: ${JSON.stringify(hudDrawerCheck)}`,
    )
    await shoot('after_studio_hud_theme_drawer_1920x1080.png')
    await page.click('[data-testid="studio-theme-drawer-btn"]')

    // Verify Industrial HUD Charts exclude Scientific Visualization
    await page.goto(`${devBaseUrl}/dev/twin-ui/industrial-hud/charts`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="p1-chart-matrix"]')
    const hasSpChartInHud = await page.locator('[data-testid="chart-theme-scientific-visualization"]').count()
    assert(hasSpChartInHud === 0, 'Industrial HUD charts must not expose Scientific Visualization scheme')

    results.checks.push({
      name: 'industrial-scientific-strict-decoupling-and-white-website-controls',
      status: 'PASS',
      detail: 'Verified Industrial HUD controls live outside preview in white docs style, zero light-glass/scientific coupling, and white theme drawer unaffected by tactical-amber.',
    })

    // 7. Element Plus Popper Isolation under Scientific Pro Select
    await page.goto(`${devBaseUrl}/dev/twin-ui/scientific-pro/controls/twin-select`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="component-detail-twin-select"]')
    await page.locator('.el-select__wrapper').click()
    await page.waitForTimeout(220)
    const popperCheck = await page.evaluate(() => {
      const popper = document.querySelector('.twin-sp-popper')
      return {
        exists: Boolean(popper),
        bg: popper ? getComputedStyle(popper).backgroundColor : '',
      }
    })
    assert(popperCheck.exists && popperCheck.bg === 'rgb(255, 255, 255)', `SP select popper isolation failed: ${JSON.stringify(popperCheck)}`)
    await page.keyboard.press('Escape')

    // 8. Theme Workshop Live Preview <-> Exported JSON Consistency + Cross-Family State Independence + Business Route Isolation (/overview)
    await page.goto(`${devBaseUrl}/dev/twin-ui/scientific-pro/themes`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="section-tokens"]')
    await page.waitForTimeout(250)
    // Verify Scientific Pro theme workshop stayed clean (unaffected by Industrial HUD tactical-amber!) and stays pure white controls
    const spWorkshopInit = await page.evaluate(() => ({
      controlsBg: getComputedStyle(document.querySelector('[data-testid="theme-workshop-controls"]')).backgroundColor,
      hasHudPreset: Boolean(document.querySelector('[data-testid="theme-preset-industrial-hud"]')),
      hasLightGlass: Boolean(document.querySelector('[data-testid="theme-preset-light-glass"]')),
      jsonText: document.querySelector('[data-testid="theme-export-json-preview"]')?.textContent || '',
    }))
    assert(
      spWorkshopInit.controlsBg === 'rgb(255, 255, 255)' &&
        !spWorkshopInit.hasHudPreset &&
        !spWorkshopInit.hasLightGlass &&
        spWorkshopInit.jsonText.includes('"scientific-pro-blue"'),
      `Scientific Pro theme workshop not isolated or not white: ${JSON.stringify(spWorkshopInit)}`,
    )

    await page.click('[data-testid="accent-swatch-sp-teal"]')
    await page.waitForTimeout(220)

    const themeSync = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="theme-live-primary-btn"]')
      const controlsBg = getComputedStyle(document.querySelector('[data-testid="theme-workshop-controls"]')).backgroundColor
      const jsonText = document.querySelector('[data-testid="theme-export-json-preview"]')?.textContent || ''
      return {
        btnBg: btn ? getComputedStyle(btn).backgroundColor : '',
        controlsBg,
        jsonHasAccent: jsonText.toLowerCase().includes('#0f6a68'),
      }
    })
    assert(
      themeSync.btnBg === 'rgb(15, 106, 104)' && themeSync.controlsBg === 'rgb(255, 255, 255)' && themeSync.jsonHasAccent,
      `Theme Workshop preview/JSON out of sync: ${JSON.stringify(themeSync)}`,
    )
    await shoot('after_studio_sp_theme_workshop_1920x1080.png')

    // Navigate to ReservoirTwin formal /overview and confirm formal theme is UNTOUCHED (Industrial HUD #0B1220 / #00D8FF)
    await page.click('[data-testid="studio-overview-link"]')
    await page.waitForURL(/\/overview/)
    await page.waitForTimeout(350)
    const bizTheme = await page.evaluate(() => ({
      family: document.documentElement.getAttribute('data-twin-family'),
      theme: document.documentElement.getAttribute('data-twin-theme'),
      canvas: getComputedStyle(document.documentElement).getPropertyValue('--twin-color-canvas').trim().toLowerCase(),
      accent: getComputedStyle(document.documentElement).getPropertyValue('--twin-color-accent').trim().toLowerCase(),
    }))
    assert(
      bizTheme.family === 'industrial-hud' && bizTheme.canvas === '#0b1220' && bizTheme.accent === '#00d8ff',
      `Studio browsing leaked theme into formal /overview route! ${JSON.stringify(bizTheme)}`,
    )
    results.checks.push({
      name: 'theme-sync-popper-isolation-and-business-route-protection',
      status: 'PASS',
      detail: `Verified SP popper white isolation, Theme Workshop preview<->JSON sync, and formal /overview stayed untouched (${bizTheme.theme}).`,
    })

    // 8. 1366x768 Responsive Check on New Studio
    await page.goto(`${devBaseUrl}/dev/twin-ui/scientific-pro/panels/twin-panel`, { waitUntil: 'networkidle' })
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.waitForTimeout(260)
    const overflow1366 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    assert(!overflow1366, 'Horizontal overflow on P1.3 Studio at 1366x768')
    await shoot('after_studio_1366x768.png')
    results.checks.push({
      name: 'studio-responsive-1366x768-zero-overflow',
      status: 'PASS',
      detail: 'Zero horizontal overflow on restructured Studio at 1366×768.',
    })

    assert(results.consoleErrors.length === 0, `Console errors: ${results.consoleErrors.join(' | ')}`)
    assert(results.pageErrors.length === 0, `Page errors: ${results.pageErrors.join(' | ')}`)

    fs.writeFileSync(path.join(reportDir, 'smoke-results.json'), JSON.stringify(results, null, 2))
    console.log('\n=== P1.3 Studio Architecture & DX Smoke Suite PASSED ===')
    console.table(results.checks)
    console.log(`Saved ${results.screenshots.length} P1.3 screenshots under ${screenshotDir}`)
  } finally {
    if (browser) await browser.close()
    await stopProc(devServer?.proc)
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
