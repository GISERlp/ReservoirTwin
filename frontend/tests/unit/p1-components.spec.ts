import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  TWIN_HEADER_VARIANTS,
  TWIN_LAYOUT_PRESETS,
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
  TwinTimeController,
  buildTwinChartOption,
  setGlobalMotionMode,
  type TwinChartPresetKind,
  type TwinHeaderVariant,
  type TwinLayoutId,
} from '@twin-ui'

describe('UI-02 TwinHeader Six Variants', () => {
  const variants: TwinHeaderVariant[] = [
    'center-crown',
    'center-wings',
    'center-console',
    'minimal-hud',
    'left-bevel',
    'left-chassis',
  ]

  it('registers 4 centered styles and 2 left-aligned styles', () => {
    const centered = TWIN_HEADER_VARIANTS.filter((v) => v.align === 'center').map((v) => v.id)
    const left = TWIN_HEADER_VARIANTS.filter((v) => v.align === 'left').map((v) => v.id)
    expect(centered).toEqual(['center-crown', 'center-wings', 'center-console', 'minimal-hud'])
    expect(left).toEqual(['left-bevel', 'left-chassis'])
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
      },
    })

    expect(wrapper.attributes('data-header-variant')).toBe(variant)
    expect(wrapper.find('h1').text()).toBe('黄河上游智慧水库数字孪生平台')
    expect(wrapper.find('[data-t="back"]').exists()).toBe(true)
    expect(wrapper.find('.twin-header__scan-trace').exists()).toBe(false)
    const expectCentered = !variant.startsWith('left-')
    expect(wrapper.classes().includes('twin-header--centered')).toBe(expectCentered)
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

describe('TwinChart & 6 ECharts Industrial Presets', () => {
  const presets: Exclude<TwinChartPresetKind, 'custom'>[] = ['C01', 'C03', 'C04', 'C05', 'C06', 'C08']

  it.each(presets)('builds valid option for preset "%s" and respects reducedMotion=true', (kind) => {
    const opt = buildTwinChartOption(
      kind,
      {
        categories: ['T1', 'T2', 'T3'],
        series: [{ name: 'S1', data: [10, null, 20] }],
        slices: [{ name: '正常', value: 10 }],
        gaugeValue: 55,
        sparklineValues: [1, 2, 3],
      },
      true,
    ) as Record<string, unknown>

    expect(opt.animationDuration).toBe(0)
    if (kind === 'C01' || kind === 'C03') {
      const series = opt.series as Array<Record<string, unknown>>
      expect(series[0].connectNulls).toBe(false)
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
