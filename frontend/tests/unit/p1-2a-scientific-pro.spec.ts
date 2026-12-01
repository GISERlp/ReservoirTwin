import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  SCIENTIFIC_PRO_BLUE_TOKENS,
  SCIENTIFIC_PRO_SCHEMA,
  SCIENTIFIC_PRO_VARIANTS,
  ScientificHeader,
  TWIN_SCIENTIFIC_THEME_LIST,
  TWIN_THEME_LIST,
  TwinButton,
  TwinChart,
  TwinDivider,
  TwinLayerControl,
  TwinMetric,
  TwinMotion,
  TwinPanel,
  TwinSectionTitle,
  TwinSelect,
  TwinStyleScope,
  TwinTable,
  buildTwinChartOption,
  computeContrastRatio,
  evaluateAccentContrast,
  initTwinThemeFromStorage,
  resetTwinTheme,
  resolveChartStyleProfile,
  setTwinDensity,
  setTwinFamily,
  setTwinTheme,
  tokensToCssVars,
  updateTwinThemeOverrides,
  useTwinTheme,
} from '../../src/twin-ui'

describe('TwinUI P1.2A — Scientific Pro Design System & Scoped Architecture', () => {
  beforeEach(() => {
    setTwinFamily('industrial-hud')
    resetTwinTheme()
    window.localStorage.clear()
  })

  it('keeps legacy 5 Industrial HUD themes intact and registers Scientific Pro independently', () => {
    expect(TWIN_THEME_LIST).toHaveLength(5)
    expect(TWIN_THEME_LIST.map((t) => t.theme)).toContain('light-glass')
    expect(TWIN_SCIENTIFIC_THEME_LIST).toHaveLength(1)
    expect(TWIN_SCIENTIFIC_THEME_LIST[0].theme).toBe('scientific-pro-blue')
    expect(TWIN_SCIENTIFIC_THEME_LIST[0].family).toBe('scientific-pro')
    expect(SCIENTIFIC_PRO_BLUE_TOKENS.geometry.cutCornerPx).toBe(0)
    expect(SCIENTIFIC_PRO_BLUE_TOKENS.geometry.radiusPx).toBe(4)
  })

  it('meets static WCAG AA contrast across all Scientific Pro semantic pairs and guards unsafe accent overrides', () => {
    const c = SCIENTIFIC_PRO_SCHEMA.colors
    expect(computeContrastRatio(c.text, c.surface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.textSecondary, c.surface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.textMuted, c.surface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.textMuted, c.canvas)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.accent, c.surface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.success, c.successSurface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.warning, c.warningSurface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.danger, c.dangerSurface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.unknown, c.unknownSurface)).toBeGreaterThanOrEqual(4.5)
    expect(computeContrastRatio(c.borderInteractive, c.surface)).toBeGreaterThanOrEqual(3.0)
    expect(computeContrastRatio(c.borderInteractive, c.canvas)).toBeGreaterThanOrEqual(3.0)

    // Rejects Column-like light blue (#7EADFF) on white as small text / button accent
    const bad = evaluateAccentContrast('#7EADFF', '#FFFFFF')
    expect(bad.valid).toBe(false)
    expect(bad.warning).toBeTruthy()

    setTwinTheme('scientific-pro-blue')
    const { tokens, accentContrastWarning } = useTwinTheme()
    updateTwinThemeOverrides({ accent: '#7EADFF' })
    expect(accentContrastWarning.value).toBeTruthy()
    expect(tokens.value.colors.accent).toBe('#245DB5') // refused silent low-contrast apply

    // Accepts WCAG-compliant darker teal accent without tinting neutral borders
    updateTwinThemeOverrides({ accent: '#0F6A68' })
    expect(accentContrastWarning.value).toBeNull()
    expect(tokens.value.colors.accent).toBe('#0F6A68')
    const cssVars = tokensToCssVars(tokens.value)
    expect(cssVars['--twin-color-structure']).toBe('#DDE2E8')
    expect(cssVars['--twin-color-accent-glow']).toBe('transparent')
  })

  it('preserves v1 light-glass storage without forced migration and remembers per-family state', () => {
    window.localStorage.setItem(
      'twin-ui-style-config-v1',
      JSON.stringify({ theme: 'light-glass', overrides: { panelOpacity: 0.9 } }),
    )
    initTwinThemeFromStorage()
    const { family, themeName } = useTwinTheme()
    expect(family.value).toBe('industrial-hud')
    expect(themeName.value).toBe('light-glass')

    // Per-family memory: switch HUD -> tactical-amber -> scientific-pro -> back to HUD restores tactical-amber
    setTwinTheme('tactical-amber')
    setTwinFamily('scientific-pro')
    expect(family.value).toBe('scientific-pro')
    expect(themeName.value).toBe('scientific-pro-blue')
    expect(document.documentElement.getAttribute('data-twin-family')).toBe('scientific-pro')

    setTwinFamily('industrial-hud')
    expect(family.value).toBe('industrial-hud')
    expect(themeName.value).toBe('tactical-amber')

    // Handles corrupted storage safely without crashing
    window.localStorage.setItem('twin-ui-style-config-v2', '{not-valid-json')
    initTwinThemeFromStorage()
    expect(themeName.value).toBe('industrial-hud')

    // Supports compact density attribute
    setTwinDensity('compact')
    expect(document.documentElement.getAttribute('data-twin-density')).toBe('compact')
  })

  it('renders SP-H01/02/03 pure DOM headers without industrial SVG frames and respects optional utility band', () => {
    const h1 = mount(ScientificHeader, {
      props: { title: '科研水文工作台', variant: 'SP-H01', timestamp: '10:40' },
    })
    expect(h1.attributes('data-sp-header')).toBe('SP-H01')
    expect(h1.findAll('svg')).toHaveLength(0)

    const h2 = mount(ScientificHeader, {
      props: { title: '居中科研标题', variant: 'SP-H02', subtitle: '副标题' },
    })
    expect(h2.find('.sp-header__center-block').exists()).toBe(true)

    const h3Off = mount(ScientificHeader, {
      props: { title: '对象视图', variant: 'SP-H03', contextLabel: '断面 A', showUtilityBand: false },
      slots: { utility: '<div>工具带内容</div>' },
    })
    expect(h3Off.find('[data-testid="sp-header-utility"]').exists()).toBe(false)

    const h3On = mount(ScientificHeader, {
      props: { title: '对象视图', variant: 'SP-H03', contextLabel: '断面 A', showUtilityBand: true },
      slots: { utility: '<div>工具带内容</div>' },
    })
    expect(h3On.find('[data-testid="sp-header-utility"]').exists()).toBe(true)
  })

  it('renders SP-P01–P04 panels without industrial SVG frames inside TwinStyleScope while preserving slots & collapse', async () => {
    const wrapper = mount({
      components: { TwinStyleScope, TwinPanel, TwinDivider, TwinSectionTitle },
      template: `
        <TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
          <TwinPanel title="纯白卡片" frame-style="SP-P01" title-style="SP-T03" unit="m" updated-at="10:40" collapsible>
            <TwinDivider label="分隔" />
            <p>内容区</p>
          </TwinPanel>
        </TwinStyleScope>
      `,
    })
    expect(wrapper.find('[data-twin-family="scientific-pro"]').exists()).toBe(true)
    expect(wrapper.find('svg.twin-panel__frame').exists()).toBe(false)
    expect(wrapper.find('[data-frame-style="SP-P01"]').exists()).toBe(true)
    expect(wrapper.find('[data-title-style="SP-T03"]').exists()).toBe(true)
    expect(wrapper.find('[data-divider-style="SP-D01"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('10:40')
  })

  it('keeps TwinLayerControl checkbox visibility independent from row selection', async () => {
    const layers = [
      { key: 'river', label: '主干河道', group: '基础' },
      { key: 'wetland', label: '湿地区域', group: '专题' },
    ]
    const w = mount(TwinLayerControl, {
      props: { layers, checkedKeys: ['river'], selectedKey: 'river' },
    })
    await w.find('[data-layer-key="wetland"] .twin-layers__row-btn').trigger('click')
    expect(w.emitted('update:selectedKey')?.[0]).toEqual(['wetland'])
    expect(w.emitted('toggle')).toBeUndefined()

    await w.find('[data-layer-key="wetland"] .twin-layers__check-btn').trigger('click')
    expect(w.emitted('toggle')?.[0]).toEqual([{ key: 'wetland', checked: true }])
  })

  it('resolves Scientific Pro charts with non-brand categorical palette, zero live pulse, and missing-value breaks', () => {
    const profile = resolveChartStyleProfile('scientific-visualization', SCIENTIFIC_PRO_BLUE_TOKENS)
    expect(profile.showLivePulse).toBe(false)
    expect(profile.palette[0]).toBe('#245DB5')
    expect(profile.palette[1]).toBe('#007F70')
    expect(profile.tooltipBg).toBe('#FFFFFF')

    const opt = buildTwinChartOption(
      'C01',
      {
        categories: ['T1', 'T2', 'T3'],
        connectNulls: false,
        series: [{ name: '水位', data: [10, null, 12] }],
      },
      false,
      SCIENTIFIC_PRO_BLUE_TOKENS,
      'scientific-visualization',
    ) as { series?: Array<{ connectNulls?: boolean; type?: string }> }
    expect(opt.series?.some((s) => s.type === 'effectScatter')).toBe(false)
    expect(opt.series?.[0]?.connectNulls).toBe(false)
  })

  it('supports SP button/select/metric/table/motion and keeps all SP registry items Candidate', () => {
    const scoped = mount({
      components: { TwinStyleScope, TwinButton, TwinSelect, TwinMetric, TwinTable, TwinMotion, TwinChart },
      template: `
        <TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
          <TwinButton variant="sp-solid">主按钮</TwinButton>
          <TwinSelect :model-value="'a'" :options="[{ value: 'a', label: '选项A' }]" />
          <TwinMetric label="缺测项" :value="null" unit="m" quality="missing" />
          <TwinTable :columns="[{ key: 'name', label: '名称' }]" :rows="[{ id: '1', name: null }]" row-key="id" />
          <TwinMotion preset="sp-fade"><div>fade</div></TwinMotion>
        </TwinStyleScope>
      `,
    })
    expect(scoped.find('.twin-btn--sp-solid').exists()).toBe(true)
    expect(scoped.find('.twin-metric__value').text()).toBe('—')
    expect(scoped.find('td').text()).toBe('—')
    expect(SCIENTIFIC_PRO_VARIANTS.every((v) => v.family === 'scientific-pro' && v.status === 'Candidate')).toBe(true)
  })

  it('strictly enforces zero Cesium / Three.js / business store imports across all twin-ui files', () => {
    const here = path.dirname(fileURLToPath(import.meta.url))
    const twinUiRoot = path.resolve(here, '../../src/twin-ui')
    const forbidden = /from\s+['"](cesium|three|@\/stores|@\/views|@\/modules|@\/services|@\/engines)/i

    function scanDir(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) scanDir(full)
        else if (/\.(ts|vue)$/.test(entry.name)) {
          const text = fs.readFileSync(full, 'utf8')
          expect(forbidden.test(text), `Forbidden import in ${full}`).toBe(false)
        }
      }
    }
    scanDir(twinUiRoot)
  })
})
