import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import {
  INDUSTRIAL_HUD_THEMES_LABEL,
  TwinFloatingInfoCard,
  TwinHeader,
  TwinLayerControl,
  TwinLayout,
  TwinMetric,
  TwinModuleSwitcher,
  TwinPanel,
  TwinTable,
} from '@reservoirtwin/twin-ui'
import { useAppShellStore } from '@/stores/appShell'
import { DEMO_RESERVOIR_CATALOG } from '@/types/contracts'

describe('P2 TwinUI Enhancements & Theme Boundary', () => {
  it('excludes light-glass from INDUSTRIAL_HUD_THEMES_LABEL while keeping 4 dark presets', () => {
    expect(INDUSTRIAL_HUD_THEMES_LABEL).toEqual([
      'industrial-hud',
      'emerald-hydro',
      'tactical-amber',
      'dark-glass',
    ])
    expect(INDUSTRIAL_HUD_THEMES_LABEL).not.toContain('light-glass')
  })

  it('supports showLeft/showRight props and raises toolbar when showTimeline is true on TwinLayout', () => {
    const wrapper = mount(TwinLayout, {
      props: {
        template: 'L04',
        showLeft: false,
        showRight: true,
        showTimeline: true,
      },
      slots: {
        header: '<div>HDR</div>',
        scene: '<div>SCN</div>',
        'video-float': '<div data-testid="unit-video-float">FLOAT_MEDIA</div>',
        toolbar: '<div>TLB</div>',
        left: '<div>L</div>',
        right: '<div>R</div>',
        timeline: '<div>TML</div>',
      },
    })

    expect(wrapper.find('.twin-layout__sidebar--left').exists()).toBe(false)
    expect(wrapper.find('.twin-layout__sidebar--right').exists()).toBe(true)
    expect(wrapper.find('.twin-layout__video-float [data-testid="unit-video-float"]').exists()).toBe(true)
    expect(wrapper.find('.twin-layout__toolbar--raised').exists()).toBe(true)
    expect(wrapper.find('.twin-layout__timeline-dock').exists()).toBe(true)
  })

  it('supports telemetry-circuit full/symmetric header attributes used in formal views', () => {
    const header = mount(TwinHeader, {
      props: {
        title: '黄河上游智慧水库数字孪生平台',
        variant: 'telemetry-circuit',
        fx: 'full',
        pulseMode: 'symmetric',
        status: 'demo',
        statusLabel: 'P2',
      },
    })
    expect(header.attributes('data-header-variant')).toBe('telemetry-circuit')
    expect(header.attributes('data-header-fx')).toBe('full')
    expect(header.attributes('data-header-pulse')).toBe('symmetric')
  })

  it('omits collapse button on TwinPanel by default and toggles internally when collapsible is uncontrolled', async () => {
    const fixedPanel = mount(TwinPanel, {
      props: { title: '侧栏固定面板' },
      slots: { default: '<p>正文</p>' },
    })
    expect(fixedPanel.find('.twin-panel__collapse-btn').exists()).toBe(false)

    const uncontrolled = mount(TwinPanel, {
      props: { title: '非受控折叠面板', collapsible: true },
      slots: { default: '<p>正文</p>' },
    })
    expect(uncontrolled.attributes('data-collapsed')).toBe('false')
    await uncontrolled.find('.twin-panel__collapse-btn').trigger('click')
    expect(uncontrolled.attributes('data-collapsed')).toBe('true')
    await uncontrolled.find('.twin-panel__collapse-btn').trigger('click')
    expect(uncontrolled.attributes('data-collapsed')).toBe('false')
  })

  it('renders custom testId on TwinModuleSwitcher options and emits updates', async () => {
    const wrapper = mount(TwinModuleSwitcher, {
      props: {
        modelValue: 'monitor',
        options: [
          { value: 'monitor', label: '运行监测', testId: 'mode-tab-monitor' },
          { value: 'video', label: '视频监控', testId: 'mode-tab-video' },
          { value: 'simulation', label: '虚拟仿真', testId: 'mode-tab-simulation' },
        ],
      },
    })

    const videoBtn = wrapper.find('[data-testid="mode-tab-video"]')
    expect(videoBtn.exists()).toBe(true)
    await videoBtn.trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['video'])
  })
})

describe('P2 Business AppShell Store Lifecycle & State Isolation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('preserves /overview selection & viewport when entering/resetting a single reservoir context', () => {
    const store = useAppShellStore()
    store.overviewSearch = '龙羊峡'
    store.overviewFilter = '上游段'
    store.overviewViewport = { zoom: 1.35, panX: 48, panY: -24 }
    store.leftCollapsed = true

    store.selectedFeatureId = 'stale-station-1'
    store.videoPlaying = true
    store.monitorHistoryPlaying = true
    store.simulation.playing = true
    store.simulation.elapsedSeconds = 600

    store.resetReservoirContext('demo-laxiwa')

    // Overview recoverable state remains intact
    expect(store.overviewSearch).toBe('龙羊峡')
    expect(store.overviewFilter).toBe('上游段')
    expect(store.overviewViewport).toEqual({ zoom: 1.35, panX: 48, panY: -24 })
    expect(store.leftCollapsed).toBe(true)

    // Single-reservoir volatile timers, media & stale selections reset cleanly
    expect(store.selectedFeatureId).toBeNull()
    expect(store.videoPlaying).toBe(false)
    expect(store.monitorHistoryPlaying).toBe(false)
    expect(store.simulation.playing).toBe(false)
    expect(store.simulation.elapsedSeconds).toBe(0)
    expect(store.simulation.reservoirId).toBe('demo-laxiwa')
    expect(store.simulation.initialSnapshotId).toBe('DEMO-SNAP-demo-laxiwa')
  })

  it('stops simulation playback safely via stopSimulationAndResetVisual and includes empty-data catalog node', () => {
    const store = useAppShellStore()
    store.createSimulationSnapshot('demo-longyangxia')
    store.simulation.playing = true
    store.stopSimulationAndResetVisual()
    expect(store.simulation.playing).toBe(false)

    const emptyItem = DEMO_RESERVOIR_CATALOG.find((r) => !r.hasData)
    expect(emptyItem?.id).toBe('demo-empty-node')
    expect(emptyItem?.demoStations.length).toBe(0)
    expect(emptyItem?.demoCameras.length).toBe(0)
  })
})

describe('P2 Runtime SFC Rendering & Edge-Case Prop Safety', () => {
  it('escapes special characters cleanly and handles long titles in TwinHeader & TwinPanel', () => {
    const trickyTitle = '<script>alert("xss")</script> & 超长梯级水库名称测试_0123456789_ABCDEFGHIJKL'
    const header = mount(TwinHeader, {
      props: {
        title: trickyTitle,
        subtitle: '边界测试 "quotes" & <tags>',
        variant: 'wing-armada',
        status: 'demo',
        statusLabel: 'P2',
      },
    })
    expect(header.find('h1').text()).toBe(trickyTitle)
    expect(header.find('script').exists()).toBe(false)

    const panel = mount(TwinPanel, {
      props: {
        title: trickyTitle,
        frameStyle: 'P03',
        titleStyle: 'T01',
      },
      slots: {
        default: '<div class="inner-slot">OK</div>',
      },
    })
    expect(panel.text()).toContain('<script>alert("xss")</script>')
    expect(panel.find('.inner-slot').exists()).toBe(true)
  })

  it('renders honest missing placeholder for null TwinMetric values and empty TwinTable state', () => {
    const metric = mount(TwinMetric, {
      props: {
        label: '当前坝前水位',
        value: null,
        unit: 'm',
        quality: 'missing',
        displayStyle: 'compact',
      },
    })
    expect(metric.text()).toContain('—')

    const emptyTable = mount(TwinTable, {
      props: {
        columns: [{ key: 'name', label: '名称' }],
        rows: [],
        rowKey: 'id',
        emptyText: '暂无监测数据',
      },
    })
    expect(emptyTable.text()).toContain('暂无监测数据')
  })

  it('renders TwinFloatingInfoCard and TwinLayerControl without external runtime dependencies', async () => {
    const card = mount(TwinFloatingInfoCard, {
      props: {
        title: '龙羊峡（DEMO）',
        rows: [{ label: '当前水位', value: null, unit: 'm' }],
        status: 'demo',
      },
    })
    expect(card.text()).toContain('龙羊峡（DEMO）')
    expect(card.text()).toContain('—')

    const layers = mount(TwinLayerControl, {
      props: {
        layers: [
          { key: 'terrain', label: '地形边界', color: '#6EC8FF' },
          { key: 'river', label: '河网', color: '#00D8FF' },
        ],
        checkedKeys: ['terrain'],
        layout: 'pills',
      },
    })
    expect(layers.text()).toContain('地形边界')
  })
})
