import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  TWIN_CHART_PRESETS,
  TWIN_HEADER_VARIANTS,
  TWIN_LAYOUT_PRESETS,
  TWIN_THEME_LIST,
  TWIN_THEME_PRESETS,
  TwinChart,
  TwinHeader,
  TwinLayerControl,
  TwinLayout,
  TwinLegend,
  TwinMapToolbar,
  TwinMetric,
  TwinMetricGrid,
  TwinModuleSwitcher,
  TwinTable,
  TwinThemeCustomizer,
  TwinTimeController,
  buildTwinChartOption,
  resetTwinTheme,
  setGlobalMotionMode,
  setTwinTheme,
  updateTwinThemeOverrides,
  useTwinTheme,
  type TwinChartPresetKind,
  type TwinHeaderVariant,
  type TwinLayoutId,
} from '@twin-ui'

afterEach(() => {
  resetTwinTheme()
})

describe('UI-02 TwinHeader Thirteen Monolithic 1:1 SVG Variants', () => {
  const variants: TwinHeaderVariant[] = [
    'wing-armada',
    'telemetry-circuit',
    'radar-horizon',
    'cyber-turbine',
    'reactor-spine',
    'crown-reactor',
    'command-console',
    'horizon-wings',
    'matrix-beam',
    'minimal-tactical',
    'left-forge',
    'chassis-bridge',
    'beacon-deck',
  ]

  it('registers 4 full-span wing-tech, 6 clean centered, and 3 left-anchored/split styles', () => {
    const wingTech = TWIN_HEADER_VARIANTS.filter((v) => v.category === 'wing-tech').map((v) => v.id)
    const centered = TWIN_HEADER_VARIANTS.filter((v) => v.category === 'centered').map((v) => v.id)
    const left = TWIN_HEADER_VARIANTS.filter((v) => v.category === 'left-split').map((v) => v.id)
    const alignCenter = TWIN_HEADER_VARIANTS.filter((v) => v.align === 'center')
    expect(wingTech).toEqual(['wing-armada', 'telemetry-circuit', 'radar-horizon', 'cyber-turbine'])
    expect(centered).toHaveLength(6)
    expect(left).toEqual(['left-forge', 'chassis-bridge', 'beacon-deck'])
    expect(alignCenter).toHaveLength(10)
  })

  it.each(variants)('renders TwinHeader variant "%s" cleanly with title, slots, and animation toggle', (variant) => {
    const wrapper = mount(TwinHeader, {
      props: {
        title: '黄河上游智慧水库数字孪生平台',
        subtitle: 'RESERVOIR TWIN',
        variant,
        timestamp: '2026.12.01',
        status: 'normal',
        animated: false,
      },
      slots: {
        left: '<button data-t="back">返回</button>',
        center: '<span data-t="center-slot">扩展槽</span>',
      },
    })

    expect(wrapper.attributes('data-header-variant')).toBe(variant)
    expect(wrapper.find('h1').text()).toBe('黄河上游智慧水库数字孪生平台')
    expect(wrapper.find('[data-t="back"]').exists()).toBe(true)
    expect(wrapper.find('[data-t="center-slot"]').exists()).toBe(true)
    expect(wrapper.find('.twin-header__scan-trace').exists()).toBe(false)
    const expectCentered = !['left-forge', 'chassis-bridge', 'beacon-deck'].includes(variant)
    expect(wrapper.classes().includes('twin-header--centered')).toBe(expectCentered)
  })

  it('switches fx levels and pulseMode cleanly across single, symmetric, and off without bilingual subtitle by default', async () => {
    const wrapper = mount(TwinHeader, {
      props: {
        title: '黄河上游智慧水库数字孪生平台',
        variant: 'wing-armada',
        fx: 'none',
        animated: true,
      },
    })
    expect(wrapper.attributes('data-header-fx')).toBe('none')
    expect(wrapper.attributes('data-header-pulse')).toBe('single')
    expect(wrapper.find('.twin-header__subtitle').exists()).toBe(false)
    expect(wrapper.classes()).not.toContain('twin-header--overhang')
    expect(wrapper.find('.twin-header__ambient-spill').exists()).toBe(false)
    expect(wrapper.find('.twin-header__pod-sheen').exists()).toBe(false)
    expect(wrapper.findAll('.twin-header__pulse-comet')).toHaveLength(0)

    await wrapper.setProps({ fx: 'subtle' })
    expect(wrapper.classes()).toContain('twin-header--overhang')
    expect(wrapper.find('.twin-header__ambient-spill').exists()).toBe(true)
    expect(wrapper.find('.twin-header__pod-sheen').exists()).toBe(false)
    expect(wrapper.findAll('.twin-header__pulse-comet')).toHaveLength(0)

    await wrapper.setProps({ fx: 'full' })
    expect(wrapper.classes()).toContain('twin-header--overhang')
    expect(wrapper.find('.twin-header__ambient-spill').exists()).toBe(true)
    expect(wrapper.find('.twin-header__pod-sheen').exists()).toBe(true)
    expect(wrapper.findAll('.twin-header__pulse-comet')).toHaveLength(1)

    await wrapper.setProps({ pulseMode: 'symmetric' })
    expect(wrapper.attributes('data-header-pulse')).toBe('symmetric')
    expect(wrapper.findAll('.twin-header__pulse-comet')).toHaveLength(2)

    await wrapper.setProps({ pulseMode: 'off' })
    expect(wrapper.attributes('data-header-pulse')).toBe('off')
    expect(wrapper.findAll('.twin-header__pulse-comet')).toHaveLength(0)
  })
})

describe('Reactive Multi-Theme Engine & TwinThemeCustomizer', () => {
  it('provides 5 presets and switches dark/light DOM attributes and CSS tokens', () => {
    expect(TWIN_THEME_LIST).toHaveLength(5)
    setTwinTheme('tactical-amber')
    expect(document.documentElement.getAttribute('data-twin-theme')).toBe('tactical-amber')
    expect(document.documentElement.getAttribute('data-twin-mode')).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.getPropertyValue('--twin-color-accent')).toBe('#F59E0B')

    setTwinTheme('light-glass')
    expect(document.documentElement.getAttribute('data-twin-mode')).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--twin-color-on-accent')).toBe('#FFFFFF')
  })

  it('auto-derives RGB & strong border tokens from a single custom accent color and exports JSON', () => {
    updateTwinThemeOverrides({ accent: '#10E5B2', geometryPreset: 'chamfer-sm', panelOpacity: 0.84 })
    expect(document.documentElement.style.getPropertyValue('--twin-color-accent')).toBe('#10E5B2')
    expect(document.documentElement.style.getPropertyValue('--twin-color-accent-rgb')).toBe('16, 229, 178')
    expect(document.documentElement.style.getPropertyValue('--twin-cut-corner')).toBe('6px')
    expect(document.documentElement.style.getPropertyValue('--twin-panel-opacity')).toBe('0.84')

    const { exportConfigJson } = useTwinTheme()
    const parsed = JSON.parse(exportConfigJson()) as { overrides: { accent: string } }
    expect(parsed.overrides.accent).toBe('#10E5B2')
  })

  it('mounts TwinThemeCustomizer and switches theme preset interactively', async () => {
    const wrapper = mount(TwinThemeCustomizer)
    await wrapper.find('[data-testid="theme-preset-emerald-hydro"]').trigger('click')
    expect(document.documentElement.getAttribute('data-twin-theme')).toBe('emerald-hydro')
    await wrapper.find('[data-testid="theme-reset-btn"]').trigger('click')
    expect(document.documentElement.getAttribute('data-twin-theme')).toBe('industrial-hud')
  })
})

describe('UI-01 TwinLayout Six Templates', () => {
  const templates: TwinLayoutId[] = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06']

  it('registers L01/L02 as primary and L03-L06 as candidates', () => {
    const primary = TWIN_LAYOUT_PRESETS.filter((p) => p.status === 'primary').map((p) => p.id)
    const candidates = TWIN_LAYOUT_PRESETS.filter((p) => p.status === 'candidate').map((p) => p.id)
    expect(primary).toEqual(['L01', 'L02'])
    expect(candidates).toEqual(['L03', 'L04', 'L05', 'L06'])
  })

  it.each(templates)('renders layout template "%s" cleanly with its dedicated slots', (template) => {
    const wrapper = mount(TwinLayout, {
      props: { template, contained: true, showTimeline: true, gridPreset: '3x2' },
      slots: {
        header: '<div data-t="header">H</div>',
        scene: '<div data-t="scene">S</div>',
        left: '<div data-t="left">L</div>',
        right: '<div data-t="right">R</div>',
        grid: '<div data-t="grid">G</div>',
        telemetry: '<div data-t="telemetry">T</div>',
        timeline: '<div data-t="timeline">TL</div>',
      },
    })
    expect(wrapper.attributes('data-layout-template')).toBe(template)
    expect(wrapper.find('[data-t="header"]').exists()).toBe(true)
    if (template === 'L05') {
      expect(wrapper.find('[data-grid-preset="3x2"]').exists()).toBe(true)
    } else if (template === 'L06') {
      expect(wrapper.find('[data-t="telemetry"]').exists()).toBe(true)
    } else {
      expect(wrapper.find('[data-t="scene"]').exists()).toBe(true)
    }
  })
})

describe('TwinMetric & TwinMetricGrid', () => {
  it('renders formatted numeric value and never substitutes 0 for null/missing', () => {
    const valid = mount(TwinMetric, {
      props: { label: 'DEMO 水位', value: 128.45, unit: 'm', precision: 2, animate: false },
    })
    expect(valid.find('[data-testid="metric-value"]').text()).toBe('128.45')
    expect(valid.text()).toContain('m')

    const missing = mount(TwinMetric, {
      props: { label: '缺测点位', value: null, unit: 'm', quality: 'missing', animate: false },
    })
    expect(missing.find('[data-testid="metric-value"]').text()).toBe('—')
    expect(missing.text()).not.toContain('0.00')
    expect(missing.text()).toContain('待接入')
  })

  it('renders TwinMetricGrid items cleanly', () => {
    const grid = mount(TwinMetricGrid, {
      props: {
        columns: 2,
        items: [
          { id: 'a', label: 'A', value: 10, unit: 'u', animate: false },
          { id: 'b', label: 'B', value: null, quality: 'unknown', animate: false },
        ],
      },
    })
    expect(grid.findAll('.twin-metric')).toHaveLength(2)
  })
})

describe('TwinTable', () => {
  const columns = [
    { key: 'code', label: '编码', sortable: true },
    { key: 'name', label: '名称' },
  ]
  const rows = [
    { id: 'r1', code: 'A1', name: '节点一' },
    { id: 'r2', code: 'A2', name: '节点二' },
  ]

  it('handles selection, keyboard navigation, sorting, loading and empty states', async () => {
    const wrapper = mount(TwinTable, {
      props: { columns, rows, rowKey: 'id', selectedKey: 'r1' },
    })

    const rowEls = wrapper.findAll('tbody tr')
    expect(rowEls).toHaveLength(2)
    await rowEls[1].trigger('click')
    expect(wrapper.emitted('select')?.[0]?.[0]).toBe('r2')

    await rowEls[0].trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('select')?.[1]?.[0]).toBe('r2')

    await wrapper.find('.twin-table__sort-btn').trigger('click')
    expect(wrapper.emitted('sort-change')?.[0]?.[0]).toEqual({ key: 'code', order: 'asc' })

    await wrapper.setProps({ loading: true })
    expect(wrapper.findAll('.twin-table__skeleton-row').length).toBeGreaterThan(0)

    await wrapper.setProps({ loading: false, rows: [] })
    expect(wrapper.find('.twin-table__empty').exists()).toBe(true)
  })
})

describe('TwinChart & 16 Dynamic ECharts Industrial Presets (C01-C16)', () => {
  const presets = TWIN_CHART_PRESETS.map((p) => p.id) as Exclude<TwinChartPresetKind, 'custom'>[]

  it('registers all 16 industrial chart presets C01-C16', () => {
    expect(presets).toHaveLength(16)
    expect(presets[0]).toBe('C01')
    expect(presets[15]).toBe('C16')
  })

  it.each(presets)('builds valid theme-reactive option for preset "%s" and respects reducedMotion=true', (kind) => {
    const opt = buildTwinChartOption(
      kind,
      {
        categories: ['T1', 'T2', 'T3'],
        yCategories: ['Y1', 'Y2'],
        series: [
          { name: 'S1', data: [10, null, 20] },
          { name: 'S2', data: [200, 260, 240] },
        ],
        slices: [{ name: '正常', value: 10 }],
        gaugeValue: 68,
        sparklineValues: [1, 2, 3],
        heatmapData: [[0, 0, 15]],
        scatterData: [[10, 20]],
        scatterHighlights: [[15, 25]],
      },
      true,
      TWIN_THEME_PRESETS['tactical-amber'],
    ) as Record<string, unknown>

    expect(opt.animationDuration).toBe(0)
    if (kind === 'C01' || kind === 'C03' || kind === 'C12') {
      const series = opt.series as Array<Record<string, unknown>>
      expect(series[0].connectNulls).toBe(false)
    }
    if (kind === 'C06') {
      const series = opt.series as Array<{
        splitNumber: number
        axisLabel: { distance: number }
        progress: { itemStyle: { color: string } }
      }>
      // Outer axisLabel (distance < 0) guarantees zero collision with the progress arc
      expect(series[0].axisLabel.distance).toBeLessThan(0)
      expect(series[0].splitNumber).toBe(5)
      expect(series[0].progress.itemStyle.color).toBe('#F59E0B')
    }
  })

  it('renders empty and error fallback states safely', () => {
    const emptyChart = mount(TwinChart, { props: { kind: 'C01', data: { series: [] } } })
    expect(emptyChart.text()).toContain('暂无监测曲线数据')

    const errChart = mount(TwinChart, { props: { kind: 'C01', errorText: '连接异常' } })
    expect(errChart.text()).toContain('连接异常')
  })
})

describe('GIS Controls (TwinLayerControl, TwinLegend, TwinMapToolbar)', () => {
  it('toggles layers while respecting disabled items', async () => {
    const wrapper = mount(TwinLayerControl, {
      props: {
        layers: [
          { key: 'a', label: '图层 A' },
          { key: 'b', label: '图层 B', disabled: true },
        ],
        checkedKeys: ['a'],
      },
    })

    const btns = wrapper.findAll('.twin-layers__item')
    await btns[0].trigger('click')
    expect(wrapper.emitted('update:checkedKeys')?.[0]?.[0]).toEqual([])

    await btns[1].trigger('click')
    expect(wrapper.emitted('update:checkedKeys')).toHaveLength(1)
  })

  it('renders TwinLegend symbols and emits semantic TwinMapToolbar actions', async () => {
    const legend = mount(TwinLegend, {
      props: {
        items: [
          { label: '干流', color: '#00D8FF', symbol: 'line', unit: 'km' },
          { label: '区域', color: '#22C55E', symbol: 'fill' },
        ],
      },
    })
    expect(legend.findAll('.twin-legend__item')).toHaveLength(2)

    const toolbar = mount(TwinMapToolbar, {
      props: {
        actions: [
          { id: 'zoom-in', label: '放大' },
          { id: 'measure', label: '量测' },
        ],
        disabledIds: ['measure'],
      },
    })
    const btns = toolbar.findAll('button')
    await btns[0].trigger('click')
    await btns[1].trigger('click')
    expect(toolbar.emitted('action')).toEqual([['zoom-in']])
  })
})

describe('TwinModuleSwitcher & TwinTimeController & ReducedMotion', () => {
  it('supports mutually exclusive selection and keyboard navigation in TwinModuleSwitcher', async () => {
    const wrapper = mount(TwinModuleSwitcher, {
      props: {
        modelValue: 'monitor',
        options: [
          { value: 'monitor', label: '运行监测' },
          { value: 'video', label: '视频监控' },
          { value: 'simulation', label: '虚拟仿真' },
        ],
      },
    })

    const tabs = wrapper.findAll('[role="tab"]')
    await tabs[0].trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['video'])
  })

  it('emits play/reset/speed events and separates time modes in TwinTimeController', async () => {
    const wrapper = mount(TwinTimeController, {
      props: { modelValue: 120, min: 0, max: 600, step: 60, playing: false, speed: 1, mode: 'simulation' },
    })

    expect(wrapper.text()).toContain('相对仿真时间')
    await wrapper.find('[data-testid="time-play-btn"]').trigger('click')
    expect(wrapper.emitted('update:playing')?.[0]).toEqual([true])

    await wrapper.find('[data-testid="time-speed-btn"]').trigger('click')
    expect(wrapper.emitted('update:speed')?.[0]).toEqual([2])

    await wrapper.find('[data-testid="time-reset-btn"]').trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })

  it('toggles global reduced-motion attribute cleanly', () => {
    setGlobalMotionMode('reduced')
    expect(document.documentElement.getAttribute('data-twin-motion')).toBe('reduced')
    setGlobalMotionMode('auto')
    expect(document.documentElement.getAttribute('data-twin-motion')).toBeNull()
  })
})
