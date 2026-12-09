import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import * as TwinUI from '@twin-ui'
import { createAppRoutes, createDevStudioRoutes } from '@/app/router'
import {
  TwinThemeCustomizer,
  enterIsolatedThemeSession,
  exitIsolatedThemeSession,
  resetTwinTheme,
  setTwinFamily,
  updateTwinThemeOverrides,
  useTwinTheme,
} from '@twin-ui'
import {
  STUDIO_CATEGORIES,
  STUDIO_FAMILIES,
  buildStudioRoute,
} from '@/playground/catalog/categories'
import {
  SCIENTIFIC_VERIFIED_CHART_IDS,
  STUDIO_COMPONENT_REGISTRY,
  findComponentEntry,
  getFamilyComponents,
  resolveFamilySwitchTarget,
  searchStudioCatalog,
} from '@/playground/catalog/registry'
import {
  generateButtonCode,
  generateChartCode,
  generatePanelCode,
  generateScientificHeaderCode,
} from '@/playground/catalog/codegen'

function assertCompilesAsValidSfc(sfcSource: string, label: string) {
  const { descriptor, errors } = parse(sfcSource, { filename: `${label}.vue` })
  expect(errors, `SFC parse errors in ${label}`).toEqual([])
  expect(descriptor.template, `Missing <template> in ${label}`).toBeTruthy()
  if (descriptor.scriptSetup || descriptor.script) {
    const compiledScript = compileScript(descriptor, { id: `test-${label}` })
    expect(compiledScript.content.length).toBeGreaterThan(0)
  }
  const compiledTpl = compileTemplate({
    source: descriptor.template!.content,
    filename: `${label}.vue`,
    id: `test-${label}`,
  })
  expect(compiledTpl.errors, `Template compile errors in ${label}`).toEqual([])

  // Verify every runtime symbol imported from '@twin-ui' actually exists in barrel exports
  const scriptContent = descriptor.scriptSetup?.content ?? ''
  const importMatch = scriptContent.match(/import\s*\{([^}]*)\}\s*from\s*['"]@twin-ui['"]/)
  if (importMatch) {
    const symbols = importMatch[1]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('type '))
    for (const sym of symbols) {
      expect(sym in TwinUI, `Export "${sym}" imported in ${label} missing from @twin-ui`).toBe(true)
    }
  }
}

describe('P1.3 Studio Dual-Series Architecture & Registry Integrity', () => {
  it('defines two equal design families with semantic category names free of UI-01/P1.2A prefixes', () => {
    expect(Object.keys(STUDIO_FAMILIES)).toEqual(['industrial-hud', 'scientific-pro'])
    for (const cat of STUDIO_CATEGORIES) {
      expect(cat.label).not.toMatch(/UI-\d+|P1\.2A|P1\.1/)
    }
    const hudComps = getFamilyComponents('industrial-hud')
    const spComps = getFamilyComponents('scientific-pro')
    expect(hudComps.length).toBeGreaterThanOrEqual(20)
    expect(spComps.length).toBeGreaterThanOrEqual(20)
  })

  it('enforces granular per-component API documentation and preserves Candidate/Reviewing statuses', () => {
    const spEntries = getFamilyComponents('scientific-pro')
    for (const entry of STUDIO_COMPONENT_REGISTRY) {
      expect(entry.api.component).toBe(entry.component)
      expect(entry.api.propsTable.length).toBeGreaterThan(0)
      expect(entry.api.typeDecls.length).toBeGreaterThan(0)
      expect(entry.api.restrictions.length).toBeGreaterThan(0)
      expect(entry.api.snippet.length).toBeGreaterThan(20)
      expect(entry.api.fullSfc).toContain('<script setup lang="ts">')
      expect(entry.api.fullSfc).toContain('<template>')
    }
    // Scientific Pro items MUST remain Candidate (never auto-upgraded to Approved)
    for (const sp of spEntries) {
      expect(sp.reviewStatus).toBe('Candidate')
    }
    // Scientific Pro charts explicitly mark verified (3) vs experimental (13)
    const spChart = findComponentEntry('scientific-pro', 'charts', 'twin-chart')!
    expect(spChart.variants.length).toBe(16)
    const verified = spChart.variants.filter((v) => !v.experimental)
    const experimental = spChart.variants.filter((v) => v.experimental)
    expect(verified.map((v) => v.code).sort()).toEqual([...SCIENTIFIC_VERIFIED_CHART_IDS].sort())
    expect(experimental.length).toBe(13)
  })

  it('resolves cross-family navigation cleanly and emits explicit fallback notice for unsupported components', () => {
    // TwinHeader <-> ScientificHeader counterpart
    const toSpHeader = resolveFamilySwitchTarget('scientific-pro', 'headers', 'twin-header')
    expect(toSpHeader.routePath).toBe('/dev/twin-ui/scientific-pro/headers/scientific-header')
    expect(toSpHeader.fallbackNotice).toBeNull()

    const toHudHeader = resolveFamilySwitchTarget('industrial-hud', 'headers', 'scientific-header')
    expect(toHudHeader.routePath).toBe('/dev/twin-ui/industrial-hud/headers/twin-header')
    expect(toHudHeader.fallbackNotice).toBeNull()

    // Industrial-only TwinModuleSwitcher falls back to Scientific Pro overview with clear notice
    const unsupported = resolveFamilySwitchTarget('scientific-pro', 'timeline', 'twin-module-switcher')
    expect(unsupported.routePath).toBe('/dev/twin-ui/scientific-pro/overview')
    expect(unsupported.fallbackNotice).toBeTruthy()
    expect(unsupported.fallbackNotice).toContain('ModuleSwitcher')

    // Chart preset C10 carries over cleanly across families
    const chartSwitch = resolveFamilySwitchTarget('scientific-pro', 'charts', 'C10')
    expect(chartSwitch.routePath).toBe('/dev/twin-ui/scientific-pro/charts/C10')
    expect(chartSwitch.fallbackNotice).toBeNull()

    // Experimental chart C04 emits transparent notice when switching into Scientific Pro
    const expChartSwitch = resolveFamilySwitchTarget('scientific-pro', 'charts', 'C04')
    expect(expChartSwitch.routePath).toBe('/dev/twin-ui/scientific-pro/charts/C04')
    expect(expChartSwitch.fallbackNotice).toContain('实验性')
  })

  it('supports instant global search by Chinese name, English symbol, style name, and variant code', () => {
    const byCode = searchStudioCatalog('SP-P03', 'scientific-pro')
    expect(byCode[0]?.componentSlug).toBe('twin-panel')
    expect(byCode[0]?.family).toBe('scientific-pro')

    const bySymbol = searchStudioCatalog('ScientificHeader', 'industrial-hud')
    expect(bySymbol.some((h) => h.componentSlug === 'scientific-header')).toBe(true)

    const byChart = searchStudioCatalog('C10', 'scientific-pro')
    expect(byChart[0]?.kind).toBe('chart')
    expect(byChart[0]?.routePath).toBe('/dev/twin-ui/scientific-pro/charts/C10')

    const byChinese = searchStudioCatalog('浮窗', 'scientific-pro')
    expect(byChinese.some((h) => h.componentSlug === 'twin-floating-info-card')).toBe(true)

    const byVariantId = searchStudioCatalog('wing-armada', 'industrial-hud')
    expect(byVariantId[0]?.componentSlug).toBe('twin-header')
  })

  it('compiles EVERY generated Full SFC (all registry entries + live configurator generators) with zero Vue SFC errors', () => {
    for (const entry of STUDIO_COMPONENT_REGISTRY) {
      assertCompilesAsValidSfc(entry.api.fullSfc, `${entry.family}-${entry.slug}`)
    }

    const panelLive = generatePanelCode({
      family: 'scientific-pro',
      theme: 'scientific-pro-blue',
      title: '水文监测信息',
      frameStyle: 'SP-P03',
      titleStyle: 'SP-T03',
      widthPx: 320,
      opacity: 0.98,
      collapsed: false,
      loading: false,
      empty: false,
      unit: 'm',
      updatedAt: '10:40',
    })
    assertCompilesAsValidSfc(panelLive.fullSfc, 'live-panel-gen')

    const headerLive = generateScientificHeaderCode({
      theme: 'scientific-pro-blue',
      variant: 'SP-H03',
      title: '流域水文工作台',
      subtitle: '',
      contextLabel: '断面 A',
      showUtilityBand: true,
      status: 'normal',
      statusLabel: '正常',
    })
    assertCompilesAsValidSfc(headerLive.fullSfc, 'live-sp-header-gen')

    const btnLive = generateButtonCode({
      family: 'scientific-pro',
      theme: 'scientific-pro-blue',
      variant: 'sp-solid',
      tone: 'accent',
      size: 'md',
      selected: false,
      disabled: false,
      loading: false,
      label: '导出数据',
    })
    assertCompilesAsValidSfc(btnLive.fullSfc, 'live-btn-gen')

    const chartLive = generateChartCode({
      family: 'scientific-pro',
      theme: 'scientific-pro-blue',
      kind: 'C10',
      chartTheme: 'scientific-visualization',
      height: '320px',
      connectNulls: false,
      title: '降雨-径流倒置双轴',
    })
    assertCompilesAsValidSfc(chartLive.fullSfc, 'live-chart-gen')
  })

  it('isolates Studio theme browsing session so ReservoirTwin formal theme & storage are never mutated', () => {
    resetTwinTheme()
    const { family, themeName, overrides } = useTwinTheme()
    expect(family.value).toBe('industrial-hud')
    expect(themeName.value).toBe('industrial-hud')

    const beforeStorage = window.localStorage.getItem('twin-ui-style-config-v2')

    enterIsolatedThemeSession()
    setTwinFamily('scientific-pro')
    updateTwinThemeOverrides({ accent: '#1E6B52' })
    expect(family.value).toBe('scientific-pro')
    expect(overrides.value.accent).toBe('#1E6B52')
    // Storage must remain untouched during Studio isolated session
    expect(window.localStorage.getItem('twin-ui-style-config-v2')).toBe(beforeStorage)

    exitIsolatedThemeSession()
    expect(family.value).toBe('industrial-hud')
    expect(themeName.value).toBe('industrial-hud')
    expect(overrides.value.accent).toBeNull()
  })

  it('registers shareable dev-only routes under /dev/twin-ui and excludes all of them from production routes', () => {
    const devRoutes = createDevStudioRoutes(async () => ({ template: '<div />' }))
    const devPaths = devRoutes.map((r) => r.path)
    expect(devPaths).toContain('/dev/twin-ui')
    expect(devPaths).toContain('/dev/twin-ui/:family/:category?/:component?')

    const prodPaths = createAppRoutes().map((r) => r.path)
    expect(prodPaths).not.toContain('/dev/twin-ui')
    expect(prodPaths).not.toContain('/dev/twin-ui/:family/:category?/:component?')
    expect(buildStudioRoute('scientific-pro', 'panels', 'twin-panel')).toBe(
      '/dev/twin-ui/scientific-pro/panels/twin-panel',
    )
  })

  it('strictly decouples Industrial HUD vs Scientific Pro theme stores and removes light-glass from Industrial UI', () => {
    enterIsolatedThemeSession()
    const hud = useTwinTheme('industrial-hud')
    const sp = useTwinTheme('scientific-pro')

    hud.resetTwinTheme()
    sp.resetTwinTheme()

    // Mutating Industrial HUD theme/density/accent must NEVER leak into Scientific Pro
    hud.setTwinTheme('tactical-amber')
    hud.setTwinDensity('compact')
    expect(hud.themeName.value).toBe('tactical-amber')
    expect(hud.density.value).toBe('compact')
    expect(sp.themeName.value).toBe('scientific-pro-blue')
    expect(sp.density.value).toBe('comfortable')
    expect(sp.tokens.value.colors.accent.toLowerCase()).toBe('#245db5')

    // Mutating Scientific Pro accent must NEVER leak into Industrial HUD
    sp.updateTwinThemeOverrides({ accent: '#0F6A68' })
    expect(sp.tokens.value.colors.accent.toLowerCase()).toBe('#0f6a68')
    expect(hud.themeName.value).toBe('tactical-amber')
    expect(hud.tokens.value.colors.accent.toLowerCase()).toBe('#f59e0b')

    // Industrial HUD ThemeCustomizer shows ONLY 4 dark industrial presets (NO light-glass, NO Scientific Pro)
    const hudWrapper = mount(TwinThemeCustomizer, {
      props: { family: 'industrial-hud', appearance: 'docs-light' },
    })
    expect(hudWrapper.classes()).toContain('theme-customizer--docs-light')
    expect(hudWrapper.find('[data-testid="theme-preset-industrial-hud"]').exists()).toBe(true)
    expect(hudWrapper.find('[data-testid="theme-preset-emerald-hydro"]').exists()).toBe(true)
    expect(hudWrapper.find('[data-testid="theme-preset-tactical-amber"]').exists()).toBe(true)
    expect(hudWrapper.find('[data-testid="theme-preset-dark-glass"]').exists()).toBe(true)
    expect(hudWrapper.find('[data-testid="theme-preset-light-glass"]').exists()).toBe(false)
    expect(hudWrapper.find('[data-testid="theme-preset-scientific-pro-blue"]').exists()).toBe(false)
    expect(hudWrapper.find('[data-testid="family-switch-scientific-pro"]').exists()).toBe(false)

    // Scientific Pro ThemeCustomizer shows ONLY Scientific Pro presets (NO Industrial presets, NO chamfer geometry)
    const spWrapper = mount(TwinThemeCustomizer, {
      props: { family: 'scientific-pro', appearance: 'docs-light' },
    })
    expect(spWrapper.classes()).toContain('theme-customizer--docs-light')
    expect(spWrapper.find('[data-testid="theme-preset-scientific-pro-blue"]').exists()).toBe(true)
    expect(spWrapper.find('[data-testid="theme-preset-industrial-hud"]').exists()).toBe(false)
    expect(spWrapper.find('[data-testid="theme-preset-light-glass"]').exists()).toBe(false)
    expect(spWrapper.find('.geo-strip').exists()).toBe(false)

    exitIsolatedThemeSession()
  })
})
