import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  TWIN_CHART_THEMES,
  TWIN_DIVIDER_STYLES,
  TWIN_MOTION_PRESETS,
  TWIN_PANEL_FRAMES,
  TWIN_THEME_PRESETS,
  TWIN_TITLE_STYLES,
  TwinBasemapPicker,
  TwinButton,
  TwinCalloutLabel,
  TwinChart,
  TwinCheckbox,
  TwinDivider,
  TwinFloatingInfoCard,
  TwinLayerControl,
  TwinLegend,
  TwinMetric,
  TwinMotion,
  TwinPanel,
  TwinSectionTitle,
  TwinSegmented,
  TwinSelect,
  TwinSlider,
  TwinSpatialMarker,
  TwinStatusTag,
  TwinSwitch,
  TwinTable,
  TwinTimeController,
  TwinViewPresetBar,
  buildTwinChartOption,
  resetTwinTheme,
  setGlobalMotionMode,
  type TwinButtonVariant,
  type TwinChartVisualTheme,
  type TwinMetricDisplayStyle,
  type TwinTableVariant,
} from '@twin-ui'

afterEach(() => {
  resetTwinTheme()
  setGlobalMotionMode('auto')
})

describe('P1.1 Batch A — UI-03 Panel Frames, UI-04 Decoupled Titles/Dividers & UI-05 Controls', () => {
  it.each(TWIN_PANEL_FRAMES.map((f) => f.id))('renders TwinPanel with decoupled frameStyle "%s"', (frameId) => {
    const wrapper = mount(TwinPanel, {
      props: {
        title: '测试面板',
        frameStyle: frameId,
        titleStyle: 'T05',
        collapsible: true,
        animated: true,
      },
      slots: { default: '<p>正文</p>' },
    })
    expect(wrapper.attributes('data-frame-style')).toBe(frameId)
    expect(wrapper.attributes('data-title-style')).toBe('T05')
    expect(wrapper.find('svg.twin-panel-frame').exists()).toBe(true)
  })

  it('supports empty and loading states on TwinPanel independently', async () => {
    const wrapper = mount(TwinPanel, {
      props: { title: '状态测试', empty: true, emptyText: '暂无监测数据' },
    })
    expect(wrapper.text()).toContain('暂无监测数据')
    await wrapper.setProps({ loading: true })
    expect(wrapper.attributes('aria-busy')).toBe('true')
  })

  it.each(TWIN_TITLE_STYLES.map((t) => t.id))('renders decoupled TwinSectionTitle "%s"', (styleId) => {
    const wrapper = mount(TwinSectionTitle, {
      props: { title: '独立标题', subtitle: '副标题', titleStyle: styleId, badge: 'HUD', animated: true },
    })
    expect(wrapper.attributes('data-title-style')).toBe(styleId)
    expect(wrapper.text()).toContain('独立标题')
  })

  it.each(TWIN_DIVIDER_STYLES.map((d) => d.id))('renders TwinDivider "%s"', (divId) => {
    const wrapper = mount(TwinDivider, {
      props: { dividerStyle: divId, label: '分割线' },
    })
    expect(wrapper.attributes('data-divider-style')).toBe(divId)
    expect(wrapper.text()).toContain('分割线')
  })

  it('verifies TwinButton variants, click emission, and disabled/loading guards', async () => {
    const variants: TwinButtonVariant[] = ['chamfer', 'armor', 'energy-rail', 'wireframe', 'icon-ring']
    for (const v of variants) {
      const w = mount(TwinButton, { props: { variant: v }, slots: { default: '操作' } })
      expect(w.attributes('data-btn-variant')).toBe(v)
      await w.trigger('click')
      expect(w.emitted('click')).toHaveLength(1)
    }

    const guarded = mount(TwinButton, { props: { loading: true } })
    await guarded.trigger('click')
    expect(guarded.emitted('click')).toBeUndefined()
  })

  it('verifies TwinSwitch, TwinSlider, TwinCheckbox, TwinSegmented, TwinSelect interactive emissions', async () => {
    const sw = mount(TwinSwitch, { props: { modelValue: false, label: '流光' } })
    await sw.trigger('click')
    expect(sw.emitted('update:modelValue')?.[0]).toEqual([true])

    const cb = mount(TwinCheckbox, { props: { modelValue: false, label: '地形' } })
    await cb.trigger('click')
    expect(cb.emitted('update:modelValue')?.[0]).toEqual([true])

    const sl = mount(TwinSlider, { props: { modelValue: 40, min: 0, max: 100, unit: '%' } })
    await sl.find('input[type="range"]').setValue(72)
    expect(sl.emitted('update:modelValue')?.[0]).toEqual([72])

    const seg = mount(TwinSegmented, {
      props: {
        modelValue: 'a',
        options: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ],
      },
    })
    await seg.findAll('[role="tab"]')[1].trigger('click')
    expect(seg.emitted('update:modelValue')?.[0]).toEqual(['b'])

    const sel = mount(TwinSelect, {
      props: {
        modelValue: 'x',
        options: [{ value: 'x', label: '选项 X' }],
      },
    })
    expect(sel.exists()).toBe(true)
  })
})

describe('P1.1 Batch B — UI-06 Metrics, UI-07 Chart Schemes & UI-08 Table Variants', () => {
  const metricStyles: TwinMetricDisplayStyle[] = [
    'standard',
    'hero',
    'icon-kpi',
    'unit-split',
    'trend-delta',
    'sparkline',
    'progress',
    'ring',
    'scale',
    'compact',
  ]

  it.each(metricStyles)('renders TwinMetric displayStyle "%s" with tabular values & never substitutes 0 for null', (style) => {
    const valid = mount(TwinMetric, {
      props: {
        label: '指标',
        value: 76.5,
        unit: '%',
        progress: 76.5,
        sparkline: [10, 20, 18, 26],
        displayStyle: style,
        animate: false,
        demo: true,
      },
    })
    expect(valid.attributes('data-metric-style')).toBe(style)
    expect(valid.find('[data-testid="metric-value"]').text()).toBe('76.50')

    const missing = mount(TwinMetric, {
      props: { label: '缺测', value: null, quality: 'missing', displayStyle: style, animate: false },
    })
    expect(missing.find('[data-testid="metric-value"]').text()).toBe('—')
  })

  it('builds distinct decoupled options for all 3 ECharts visual schemes (CT01–CT03)', () => {
    expect(TWIN_CHART_THEMES).toHaveLength(3)
    const schemes: TwinChartVisualTheme[] = [
      'industrial-hud',
      'professional-monitoring',
      'scientific-visualization',
    ]
    const sampleData = {
      categories: ['00h', '06h', '12h'],
      unit: 'm',
      series: [{ name: '水位', data: [42, null, 48] }],
    }

    const opts = schemes.map((s) =>
      buildTwinChartOption('C01', sampleData, false, TWIN_THEME_PRESETS['industrial-hud'], s) as Record<string, unknown>,
    )
    // Industrial HUD has live effectScatter beacon (2 series); Grafana & Scientific stay clean (1 series)
    expect((opts[0].series as unknown[]).length).toBe(2)
    expect((opts[1].series as unknown[]).length).toBe(1)
    expect((opts[2].series as unknown[]).length).toBe(1)
    // Scientific visualization uses inward axis ticks
    expect((opts[2].xAxis as { axisTick: { inside: boolean } }).axisTick.inside).toBe(true)

    const chartWrapper = mount(TwinChart, {
      props: { kind: 'C01', chartTheme: 'professional-monitoring', data: { series: [] } },
    })
    expect(chartWrapper.attributes('data-chart-theme')).toBe('professional-monitoring')
  })

  const tableVariants: TwinTableVariant[] = [
    'industrial',
    'dense-monitor',
    'segmented',
    'equipment',
    'ranking',
    'quality',
  ]

  it.each(tableVariants)('renders TwinTable variant "%s" cleanly and supports error state', async (variant) => {
    const wrapper = mount(TwinTable, {
      props: {
        columns: [{ key: 'name', label: '名称' }],
        rows: [{ id: '1', name: '测点 A', status: 'warning' }],
        rowKey: 'id',
        variant,
      },
    })
    expect(wrapper.attributes('data-table-variant')).toBe(variant)
    if (variant === 'ranking') {
      expect(wrapper.find('.twin-table__rank').text()).toBe('01')
    }
    await wrapper.setProps({ errorText: '加载超时' })
    expect(wrapper.text()).toContain('加载超时')
  })

  it('renders TwinStatusTag variants with icon + text', () => {
    const tag = mount(TwinStatusTag, { props: { status: 'warning', variant: 'bevel', label: '关注' } })
    expect(tag.classes()).toContain('twin-status-tag--v-bevel')
    expect(tag.text()).toContain('关注')
  })
})

describe('P1.1 Batch C & D — UI-09 GIS, UI-10 Timeline, UI-11 Spatial Overlays, UI-12 Motion & Isolation', () => {
  it('supports tree/compact/pills layer layouts, colorbar legend, basemap picker & view presets', async () => {
    const lc = mount(TwinLayerControl, {
      props: {
        layers: [{ key: 'l1', label: '地形', group: '底图' }],
        checkedKeys: ['l1'],
        layout: 'pills',
      },
    })
    expect(lc.attributes('data-layer-layout')).toBe('pills')

    const lg = mount(TwinLegend, {
      props: {
        items: [{ label: '水体', color: '#00D8FF', symbol: 'fill' }],
        colorbar: { minLabel: '0', maxLabel: '10', stops: ['#0EA5E9', '#EF4444'], unit: 'm' },
      },
    })
    expect(lg.find('.twin-legend__ramp-bar').exists()).toBe(true)

    const bm = mount(TwinBasemapPicker, {
      props: {
        modelValue: 'a',
        options: [
          { id: 'a', label: '底图 A', previewBackground: '#000' },
          { id: 'b', label: '底图 B', previewBackground: '#fff' },
        ],
      },
    })
    await bm.findAll('button')[1].trigger('click')
    expect(bm.emitted('update:modelValue')?.[0]).toEqual(['b'])

    const vp = mount(TwinViewPresetBar, {
      props: { presets: [{ id: 'v1', label: '全景' }], activeId: 'v1' },
    })
    await vp.find('button').trigger('click')
    expect(vp.emitted('select')?.[0]).toEqual(['v1'])
  })

  it('renders UI-10 TwinTimeController layouts and UI-11 Spatial Overlays', async () => {
    const tl = mount(TwinTimeController, {
      props: { modelValue: 300, max: 3600, layout: 'scale-ruler', mode: 'simulation' },
    })
    expect(tl.attributes('data-time-layout')).toBe('scale-ruler')
    expect(tl.find('.twin-time__ruler').exists()).toBe(true)

    const mk = mount(TwinSpatialMarker, { props: { label: '坝体 #1', value: 64, unit: '%', kind: 'equipment' } })
    await mk.trigger('click')
    expect(mk.emitted('select')).toHaveLength(1)

    const co = mount(TwinCalloutLabel, { props: { title: '水位', value: 2598, unit: 'm', direction: 'top-left' } })
    expect(co.attributes('data-callout-dir')).toBe('top-left')

    const fc = mount(TwinFloatingInfoCard, {
      props: { title: '点位卡', rows: [{ label: '水位', value: null }] },
    })
    expect(fc.text()).toContain('—')
    await fc.find('.twin-float-card__close').trigger('click')
    expect(fc.emitted('close')).toHaveLength(1)
  })

  it('registers all 9 UI-12 motion presets and respects reduced motion on TwinMotion', () => {
    expect(TWIN_MOTION_PRESETS).toHaveLength(9)
    setGlobalMotionMode('reduced')
    const m = mount(TwinMotion, { props: { preset: 'mechanical-unfold' }, slots: { default: '<div>OK</div>' } })
    expect(m.text()).toBe('OK')
  })

  it('strictly enforces zero Cesium / Three.js / business store imports across all twin-ui directories', () => {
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
