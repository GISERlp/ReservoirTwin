<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Check,
  Copy,
  Download,
  Filter,
  Layers,
  Maximize2,
  Minimize2,
  RefreshCw,
  SlidersHorizontal,
} from '@lucide/vue'
import {
  SCIENTIFIC_PRO_VARIANTS,
  ScientificHeader,
  TwinBasemapPicker,
  TwinButton,
  TwinCalloutLabel,
  TwinChart,
  TwinCheckbox,
  TwinDivider,
  TwinFloatingInfoCard,
  TwinHeader,
  TwinLayerControl,
  TwinLayout,
  TwinLegend,
  TwinMapToolbar,
  TwinMetric,
  TwinMetricGrid,
  TwinMotion,
  TwinPanel,
  TwinSectionTitle,
  TwinSegmented,
  TwinSelect,
  TwinSlider,
  TwinSpatialMarker,
  TwinStatusTag,
  TwinStyleScope,
  TwinSwitch,
  TwinTable,
  TwinTimeController,
  TwinViewPresetBar,
  type ScientificHeaderVariant,
  type TwinChartDataInput,
  type TwinChartVisualTheme,
  type TwinSortOrder,
} from '@twin-ui'
import ScientificMapCanvas, {
  DEMO_SCIENTIFIC_STATIONS,
  type DemoStationFeature,
  type ScientificMapBackdrop,
} from './ScientificMapCanvas.vue'

type SpTabId = 'ab' | 'workbenches' | 'surfaces' | 'data' | 'gis'

const activeTab = ref<SpTabId>('ab')
const tabOptions = [
  { value: 'ab', label: '1. 新旧浅色 A/B 对照' },
  { value: 'workbenches', label: '2. 组合工作台 SP-L01 / L03' },
  { value: 'surfaces', label: '3. 顶栏与面板候选' },
  { value: 'data', label: '4. 控件、指标、图表与表格' },
  { value: 'gis', label: '5. GIS、时间轴、浮窗与注册表' },
] as const

// --- Shared DEMO datasets (identical across A/B light-glass vs scientific-pro) ---
const demoLayers = [
  { key: 'basin-boundary', label: '流域边界骨架（DEMO）', group: '基础地理', color: '#465469', badge: '矢量' },
  { key: 'river-network', label: '主干水系网络', group: '基础地理', color: '#245DB5' },
  { key: 'contours', label: '高程等值线（100m）', group: '基础地理', color: '#7B8798' },
  { key: 'stations', label: '水文/生态测点', group: '科研专题', color: '#16734A', badge: '3 站' },
  { key: 'wetland', label: '湿地覆盖评估区', group: '科研专题', color: '#007F70' },
  { key: 'locked-dem', label: '涉密高精 DEM（禁用示例）', group: '科研专题', color: '#5E6B7B', disabled: true },
] as const

const demoLegendColorbar = {
  title: '水深场连续色带（DEMO）',
  unit: 'm',
  minLabel: '0.0',
  midLabel: '4.0',
  maxLabel: '8.0+',
  stops: ['#E8F0FC', '#7FB3E6', '#245DB5', '#007F70', '#A35411'],
} as const

const demoLegendItems = [
  { id: 'lg-1', label: '主干河道', symbol: 'line' as const, color: '#245DB5', unit: '矢量' },
  { id: 'lg-2', label: '流域界线', symbol: 'dashed' as const, color: '#465469' },
  { id: 'lg-3', label: '湿地覆盖区', symbol: 'fill' as const, color: 'rgba(0,127,112,0.22)', secondaryColor: '#007F70' },
  { id: 'lg-4', label: '正常测点', symbol: 'point' as const, color: '#16734A' },
  { id: 'lg-5', label: '关注测点', symbol: 'ring' as const, color: '#955B12' },
  { id: 'lg-6', label: '缺测站点（不补零）', symbol: 'point' as const, color: '#5E6B7B' },
]

const demoMapActions = [
  { id: 'zoom-in', label: '放大地图', icon: 'zoom-in' as const },
  { id: 'zoom-out', label: '缩小地图', icon: 'zoom-out' as const },
  { id: 'reset-view', label: '复位全图', icon: 'reset-view' as const },
  { id: 'layers', label: '切换左侧图层栏', icon: 'layers' as const },
  { id: 'measure', label: '距离量测（语义占位）', icon: 'measure' as const },
]

const demoBasemaps = [
  {
    id: 'light-vector',
    label: '浅色矢量底图',
    subtitle: 'DEMO 科研制图',
    previewBackground: 'linear-gradient(135deg, #EDF1F5 0%, #D9E4F0 100%)',
  },
  {
    id: 'dark-contrast',
    label: '深色高对比底图',
    subtitle: 'DEMO 暗底对照',
    previewBackground: 'linear-gradient(135deg, #16202E 0%, #24364E 100%)',
  },
  {
    id: 'workspace-gray',
    label: '中性浅灰工作区',
    subtitle: '#F5F6F8 非地图',
    previewBackground: '#F5F6F8',
  },
  {
    id: 'satellite-not-run',
    label: '实景卫星影像',
    subtitle: 'NOT_RUN 需授权',
    previewBackground: 'repeating-linear-gradient(45deg, #E2E8F0 0 6px, #F1F5F9 6px 12px)',
  },
] as const

const demoViewPresets = [
  { id: 'basin-full', label: '流域全图', shortcut: '1' },
  { id: 'upper-reach', label: '上游断面', shortcut: '2' },
  { id: 'wetland-core', label: '湿地核心区', shortcut: '3' },
  { id: 'tributary-out', label: '支流出口', shortcut: '4' },
] as const

const chartTickOffset = ref(0)

const c01SeriesData = computed<TwinChartDataInput>(() => {
  const o = chartTickOffset.value
  return {
    categories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
    unit: 'm',
    connectNulls: false,
    threshold: { value: 17.5, label: '关注参考线（DEMO）', color: '#955B12' },
    series: [
      {
        name: '示例断面水深',
        data: [12.4, 13.8 + o * 0.3, 15.6, null, 18.2 + o * 0.25, 16.9, 15.1],
      },
      {
        name: '多年均值基线',
        data: [11.8, 12.1, 12.6, 13.0, 13.2, 12.8, 12.4],
      },
    ],
  }
})

const c10HydroData = computed<TwinChartDataInput>(() => {
  const o = chartTickOffset.value
  return {
    categories: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'],
    unit: 'mm',
    secondaryUnit: 'm³/s',
    connectNulls: false,
    series: [
      { name: '示例面雨量', data: [4.2, 12.6, 26.8, 19.4, 8.5, 3.2, 1.4, 0.6], yAxisIndex: 0 },
      { name: '示例径流过程', data: [310, 385, 520 + o * 12, 680, 590, 480, 410, 365], yAxisIndex: 1 },
    ],
  }
})

const c06GaugeData = computed<TwinChartDataInput>(() => ({
  gaugeValue: Number((74.2 + chartTickOffset.value * 1.4).toFixed(1)),
  gaugeMin: 0,
  gaugeMax: 100,
  unit: '%',
  centerLabel: '示例蓄容占比（DEMO）',
}))

// --- Tab 1: A/B Light Comparison state ---
const abMode = ref<'split' | 'toggle'>('split')
const abActiveSide = ref<'scientific-pro-blue' | 'light-glass'>('scientific-pro-blue')
const abBackdrop = ref<ScientificMapBackdrop>('light-vector')
const abCheckedLayers = ref<string[]>(['basin-boundary', 'river-network', 'contours', 'stations'])
const abSelectedLayer = ref<string>('river-network')

// --- Tab 2: Interactive SP-L01 / SP-L03 Workbenches ---
const wbLayout = ref<'L01' | 'L03'>('L01')
const wbHeaderVariant = ref<ScientificHeaderVariant>('SP-H01')
const wbUtilityBand = ref(false)
const wbBackdrop = ref<ScientificMapBackdrop>('light-vector')
const wbShowTimeline = ref(true)
const wbLeftCollapsed = ref(false)
const wbRightCollapsed = ref(false)
const wbSingleSide = ref<'left' | 'right'>('left')
const wbCheckedLayers = ref<string[]>(['basin-boundary', 'river-network', 'contours', 'stations', 'wetland'])
const wbSelectedLayer = ref<string>('stations')
const wbActiveTool = ref<string[]>(['layers'])
const wbActiveViewPreset = ref<string>('basin-full')
const wbSelectedStation = ref<DemoStationFeature>(DEMO_SCIENTIFIC_STATIONS[0])
const wbShowPopover = ref(true)
const wbTimeCursor = ref(720)
const wbTimePlaying = ref(false)
const wbTimeSpeed = ref(1)
const wbFullscreen = ref(false)
const wbEventLog = ref<string>('已就绪 · 拖拽地图或点击测点验证引擎无关交互')
const wbMapRef = ref<InstanceType<typeof ScientificMapCanvas> | null>(null)

function handleWbToolbarAction(id: string) {
  if (id === 'zoom-in') {
    wbMapRef.value?.zoomIn()
    wbEventLog.value = `地图放大 (${Math.round((wbMapRef.value?.zoom ?? 1) * 100)}%)`
  } else if (id === 'zoom-out') {
    wbMapRef.value?.zoomOut()
    wbEventLog.value = `地图缩小 (${Math.round((wbMapRef.value?.zoom ?? 1) * 100)}%)`
  } else if (id === 'reset-view') {
    wbMapRef.value?.resetView()
    wbActiveViewPreset.value = 'basin-full'
    wbEventLog.value = '已复位全图视角'
  } else if (id === 'layers') {
    wbLeftCollapsed.value = !wbLeftCollapsed.value
    wbActiveTool.value = wbLeftCollapsed.value ? [] : ['layers']
    wbEventLog.value = wbLeftCollapsed.value ? '已收起左侧图层栏' : '已展开左侧图层栏'
  } else {
    wbEventLog.value = `触发语义工具事件：${id}（由 P4 引擎适配器响应）`
  }
}

function handleWbStationSelect(st: DemoStationFeature) {
  wbSelectedStation.value = st
  wbShowPopover.value = true
  wbEventLog.value = `选中空间对象：${st.name} (${st.code})`
}

function handleWbPresetSelect(id: string) {
  wbActiveViewPreset.value = id
  wbMapRef.value?.flyToPreset(id)
  wbEventLog.value = `视角预设命令：${id}`
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && wbFullscreen.value) {
    wbFullscreen.value = false
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))

// --- Tab 3: Headers, Panels & Titles Sandbox ---
const spLongTitleTest = ref(false)
const spH03BandDemo = ref(true)
const spPanelCollapsed = ref(false)
const spPanelLoading = ref(false)
const spPanelEmpty = ref(false)
const spNarrowWidth = ref(280)
const spCopied = ref(false)

const spCodeSnippet = computed(
  () => `<TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
  <ScientificHeader
    title="流域水文与生态数字孪生工作台"
    variant="${wbHeaderVariant.value}"
    context-label="示例断面 A"
    :show-utility-band="${spH03BandDemo.value}"
    status="demo"
    status-label="DEMO 候选"
  />
  <TwinPanel
    title="断面水文指标与过程"
    frame-style="SP-P01"
    title-style="SP-T03"
    unit="m / m³/s"
    updated-at="10:40"
    :collapsible="true"
  >
    <TwinDivider divider-style="SP-D01" label="基础观测" />
    <!-- 内容插槽 -->
  </TwinPanel>
</TwinStyleScope>`,
)

async function copySpCode() {
  try {
    await navigator.clipboard.writeText(spCodeSnippet.value)
    spCopied.value = true
    setTimeout(() => (spCopied.value = false), 1500)
  } catch {
    spCopied.value = false
  }
}

// --- Tab 4: Controls, Metrics, Charts & Table ---
const btnSelected = ref(true)
const btnLoading = ref(false)
const btnClicks = ref(0)
const selectVal = ref<string | number | null>('basin-a')
const selectOptions = [
  { value: 'basin-a', label: '示例流域子区 A（DEMO）', badge: '活跃' },
  { value: 'basin-b', label: '示例湿地观测区 B（DEMO）', badge: '关注' },
  { value: 'basin-c', label: '示例高寒冰川区 C（禁用）', disabled: true },
]
const cbA = ref(true)
const cbB = ref(false)
const swVal = ref(true)
const sliderVal = ref(64)
const segVal = ref('hour')
const spChartScheme = ref<TwinChartVisualTheme>('scientific-visualization')
const spChartEmpty = ref(false)

const tableColumns = [
  { key: 'code', label: '测站编号', width: '100px', sortable: true },
  { key: 'name', label: 'DEMO 观测对象名称', sortable: true },
  { key: 'level', label: '水位 (m)', width: '108px', align: 'right' as const, sortable: true, numeric: true },
  { key: 'flow', label: '流量 (m³/s)', width: '112px', align: 'right' as const, sortable: true, numeric: true },
  { key: 'status', label: '质量状态', width: '112px', align: 'center' as const },
]
const tableRowsRaw = [
  { id: 'r1', code: 'HYD-01', name: '示例上游水文控制断面 A', level: 2594.62, flow: 542.8, status: 'normal' },
  { id: 'r2', code: 'WET-02', name: '示例浅水湿地生态监测点 B（长名称自适应省略校验）', level: 2488.14, flow: 196.4, status: 'warning' },
  { id: 'r3', code: 'TRB-03', name: '示例支流入口测站 C', level: null, flow: null, status: 'unknown' },
  { id: 'r4', code: 'GLC-04', name: '示例融雪径流对照站 D', level: 3112.05, flow: 84.2, status: 'normal' },
  { id: 'r5', code: 'OUT-05', name: '示例下游出口断面 E', level: 2340.78, flow: 688.5, status: 'danger' },
]
const tableSelectedKey = ref<string | number>('r1')
const tableSortBy = ref<string | null>(null)
const tableSortOrder = ref<TwinSortOrder>(null)

const sortedTableRows = computed(() => {
  if (!tableSortBy.value || !tableSortOrder.value) return tableRowsRaw
  const key = tableSortBy.value as keyof (typeof tableRowsRaw)[number]
  const dir = tableSortOrder.value === 'asc' ? 1 : -1
  return [...tableRowsRaw].sort((a, b) => {
    const va = a[key]
    const vb = b[key]
    if (va === null) return 1
    if (vb === null) return -1
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
    return String(va).localeCompare(String(vb)) * dir
  })
})

function triggerBtnLoading() {
  btnClicks.value += 1
  btnLoading.value = true
  setTimeout(() => {
    btnLoading.value = false
  }, 600)
}

// --- Tab 5: Motion & Spatial ---
const spFxPreset = ref<'sp-fade' | 'sp-slide'>('sp-fade')
const spFxTick = ref(0)
const spCardVisible = ref(true)
</script>

<template>
  <TwinStyleScope theme="scientific-pro-blue" family="scientific-pro" class="sp-showcase-root" data-testid="section-scientific">
    <!-- Top Section Introduction & Sub-tab Navigation -->
    <div class="sp-hero-bar">
      <div class="sp-hero-bar__title">
        <div class="sp-hero-bar__head">
          <h2>Scientific Pro · 独立浅色科研与 GIS 设计体系（P1.2A 首批候选）</h2>
          <TwinStatusTag status="demo" label="Candidate 候选 · 待人工评审" compact />
        </div>
        <p>
          中性浅灰画布（#F5F6F8）+ 纯白纸面（#FFFFFF）+ 1px 精细边界 + 克制科研蓝交互（#245DB5），与深色 Industrial HUD 平行共存，非机械装甲换色。
        </p>
      </div>
      <TwinSegmented
        v-model="activeTab"
        :options="tabOptions"
        size="sm"
        aria-label="Scientific Pro 展示分区"
        data-testid="sp-subtabs"
      />
    </div>

    <!-- ====================================================================
         TAB 1: A/B Same-Data Light Comparison (legacy light-glass vs SP)
         ==================================================================== -->
    <section v-if="activeTab === 'ab'" class="sp-section" data-testid="sp-tab-ab">
      <div class="sp-control-strip">
        <div class="sp-control-group">
          <span class="sp-strip-label">对照方式</span>
          <TwinSegmented
            v-model="abMode"
            :options="[
              { value: 'split', label: '双屏同数据并列对照' },
              { value: 'toggle', label: '同位全宽切换对照' },
            ]"
            size="sm"
          />
          <TwinSegmented
            v-if="abMode === 'toggle'"
            v-model="abActiveSide"
            :options="[
              { value: 'light-glass', label: '旧版 light-glass（工业换色）' },
              { value: 'scientific-pro-blue', label: '新版 Scientific Pro（候选）' },
            ]"
            size="sm"
            data-testid="sp-ab-toggle"
          />
        </div>

        <div class="sp-control-group">
          <span class="sp-strip-label">测试背景（双侧同步）</span>
          <TwinSegmented
            v-model="abBackdrop"
            :options="[
              { value: 'light-vector', label: '浅色矢量底图' },
              { value: 'dark-contrast', label: '深色高对比底图' },
              { value: 'workspace-gray', label: '中性浅灰工作区' },
            ]"
            size="sm"
          />
        </div>
      </div>

      <div class="ab-grid" :class="{ 'ab-grid--single': abMode === 'toggle' }">
        <!-- LEFT: Legacy light-glass (Industrial HUD family preserved) -->
        <div
          v-if="abMode === 'split' || abActiveSide === 'light-glass'"
          class="ab-pane"
          data-testid="ab-pane-legacy"
        >
          <div class="ab-pane__banner ab-pane__banner--legacy">
            <strong>旧版浅色 · `light-glass`（Industrial HUD 换色 · 兼容保留）</strong>
            <span>斜切 SVG 机械框 · 工业顶栏 · 高饱和科技蓝装饰</span>
          </div>

          <TwinStyleScope theme="light-glass" family="industrial-hud" class="ab-stage">
            <TwinHeader
              title="流域水文与生态数字孪生平台"
              variant="wing-armada"
              fx="subtle"
              pulse-mode="off"
              timestamp="2026.12.01 DEMO"
              status="demo"
              status-label="DEMO"
            />
            <div class="ab-body" :class="`ab-body--${abBackdrop}`">
              <div class="ab-col">
                <TwinPanel title="监测指标概览" frame-style="P03" title-style="T01" badge="DEMO">
                  <div class="ab-metrics">
                    <TwinMetric label="示例断面水位" :value="2594.62" unit="m" :trend="0.34" observed-at="10:40" demo />
                    <TwinMetric label="支流待接入流量" :value="null" unit="m³/s" quality="missing" />
                  </div>
                </TwinPanel>
                <TwinPanel title="图层控制" frame-style="P01" title-style="T01">
                  <TwinLayerControl
                    :layers="demoLayers.slice(0, 4)"
                    v-model:checked-keys="abCheckedLayers"
                    layout="tree"
                  />
                </TwinPanel>
              </div>
              <div class="ab-col">
                <TwinPanel title="过程线趋势（C01）" frame-style="P01" title-style="T01">
                  <TwinChart kind="C01" height="175px" :data="c01SeriesData" demo />
                  <div class="ab-actions">
                    <TwinButton variant="chamfer" size="sm">导出断面数据</TwinButton>
                    <TwinButton variant="wireframe" size="sm">筛选条件</TwinButton>
                  </div>
                </TwinPanel>
                <div class="ab-map-mini">
                  <ScientificMapCanvas :backdrop="abBackdrop" :visible-layers="abCheckedLayers" compact />
                </div>
              </div>
            </div>
          </TwinStyleScope>
        </div>

        <!-- RIGHT: New Scientific Pro (Candidate) -->
        <div
          v-if="abMode === 'split' || abActiveSide === 'scientific-pro-blue'"
          class="ab-pane"
          data-testid="ab-pane-scientific"
        >
          <div class="ab-pane__banner ab-pane__banner--sp">
            <strong>新版浅色 · `scientific-pro-blue`（Scientific Pro 独立设计语言 · 候选）</strong>
            <span>纯白表面 · 1px 中性细线 · 科研排版 · 无机械装甲</span>
          </div>

          <TwinStyleScope theme="scientific-pro-blue" family="scientific-pro" class="ab-stage">
            <ScientificHeader
              title="流域水文与生态数字孪生平台"
              variant="SP-H01"
              timestamp="2026.12.01 DEMO"
              status="demo"
              status-label="DEMO"
            />
            <div class="ab-body" :class="`ab-body--${abBackdrop}`">
              <div class="ab-col">
                <TwinPanel title="监测指标概览" frame-style="SP-P03" title-style="SP-T03" unit="m / m³/s" updated-at="10:40">
                  <div class="ab-metrics">
                    <TwinMetric label="示例断面水位" :value="2594.62" unit="m" :trend="0.34" observed-at="10:40" demo />
                    <TwinMetric label="支流待接入流量" :value="null" unit="m³/s" quality="missing" />
                  </div>
                </TwinPanel>
                <TwinPanel title="图层控制" frame-style="SP-P03" title-style="SP-T01">
                  <TwinLayerControl
                    :layers="demoLayers.slice(0, 4)"
                    v-model:checked-keys="abCheckedLayers"
                    v-model:selected-key="abSelectedLayer"
                    layout="tree"
                  />
                </TwinPanel>
              </div>
              <div class="ab-col">
                <TwinPanel title="过程线趋势（C01）" frame-style="SP-P03" title-style="SP-T02">
                  <TwinChart kind="C01" height="175px" :data="c01SeriesData" demo />
                  <div class="ab-actions">
                    <TwinButton variant="sp-solid" size="sm">导出断面数据</TwinButton>
                    <TwinButton variant="sp-outline" size="sm">筛选条件</TwinButton>
                  </div>
                </TwinPanel>
                <div class="ab-map-mini">
                  <ScientificMapCanvas :backdrop="abBackdrop" :visible-layers="abCheckedLayers" compact />
                </div>
              </div>
            </div>
          </TwinStyleScope>
        </div>
      </div>
    </section>

    <!-- ====================================================================
         TAB 2: Interactive SP-L01 & SP-L03 Workbenches (Real TwinLayout)
         ==================================================================== -->
    <section v-else-if="activeTab === 'workbenches'" class="sp-section" data-testid="sp-tab-workbenches">
      <div class="sp-control-strip">
        <div class="sp-control-group">
          <span class="sp-strip-label">布局样板</span>
          <TwinSegmented
            v-model="wbLayout"
            :options="[
              { value: 'L01', label: 'SP-L01 双侧悬浮 GIS' },
              { value: 'L03', label: 'SP-L03 单侧分析工作台' },
            ]"
            size="sm"
            data-testid="sp-wb-layout-switch"
          />

          <span class="sp-strip-label">顶栏候选</span>
          <TwinSegmented
            v-model="wbHeaderVariant"
            :options="[
              { value: 'SP-H01', label: 'SP-H01 左品牌' },
              { value: 'SP-H02', label: 'SP-H02 居中' },
              { value: 'SP-H03', label: 'SP-H03 上下文' },
            ]"
            size="sm"
            data-testid="sp-wb-header-switch"
          />

          <TwinSwitch
            v-if="wbHeaderVariant === 'SP-H03'"
            v-model="wbUtilityBand"
            label="上下文工具带"
            size="sm"
            data-testid="sp-wb-utility-toggle"
          />
        </div>

        <div class="sp-control-group">
          <span class="sp-strip-label">底图背景</span>
          <TwinSegmented
            v-model="wbBackdrop"
            :options="[
              { value: 'light-vector', label: '浅色矢量' },
              { value: 'dark-contrast', label: '深色地图' },
              { value: 'workspace-gray', label: '浅灰工作区' },
              { value: 'satellite-not-run', label: '卫星(NOT_RUN)' },
            ]"
            size="sm"
            data-testid="sp-wb-backdrop-switch"
          />

          <TwinSwitch v-model="wbShowTimeline" label="底部时间轴" size="sm" />

          <TwinButton
            v-if="wbLayout === 'L03'"
            variant="sp-outline"
            size="sm"
            @click="wbSingleSide = wbSingleSide === 'left' ? 'right' : 'left'"
          >
            侧栏位置：{{ wbSingleSide === 'left' ? '左' : '右' }}
          </TwinButton>

          <TwinButton
            variant="sp-outline"
            size="sm"
            data-testid="sp-wb-fullscreen-btn"
            @click="wbFullscreen = !wbFullscreen"
          >
            <template #icon>
              <Minimize2 v-if="wbFullscreen" :size="13" />
              <Maximize2 v-else :size="13" />
            </template>
            {{ wbFullscreen ? '退出全屏 (Esc)' : '全屏预览' }}
          </TwinButton>
        </div>
      </div>

      <div class="wb-event-bar twin-tabular" data-testid="sp-wb-event-log">
        <span>交互事件回显：{{ wbEventLog }}</span>
        <span>当前选中图层：{{ wbSelectedLayer }} · 启用图层 {{ wbCheckedLayers.length }}/{{ demoLayers.length }}</span>
      </div>

      <!-- Real Interactive TwinLayout Workbench (Teleported to body in fullscreen so zero Studio chrome overlaps) -->
      <Teleport to="body" :disabled="!wbFullscreen">
        <TwinStyleScope
          theme="scientific-pro-blue"
          family="scientific-pro"
          class="wb-viewport"
          :class="{ 'wb-viewport--fullscreen': wbFullscreen }"
          data-testid="sp-workbench-container"
        >
          <TwinLayout
            :template="wbLayout"
            :contained="!wbFullscreen"
            :single-side="wbSingleSide"
            :style="wbHeaderVariant === 'SP-H03' && wbUtilityBand ? { '--twin-header-height': '102px' } : undefined"
            v-model:left-collapsed="wbLeftCollapsed"
            v-model:right-collapsed="wbRightCollapsed"
            :show-timeline="wbShowTimeline"
          >
          <template #header>
            <ScientificHeader
              title="流域水文与生态数字孪生工作台"
              :subtitle="wbHeaderVariant === 'SP-H02' ? 'Scientific Pro · P1.2A 科研工作台候选' : ''"
              :variant="wbHeaderVariant"
              context-label="示例流域 / 断面 HYD-01"
              :show-utility-band="wbUtilityBand"
              timestamp="2026-12-01 10:40"
              status="demo"
              status-label="DEMO"
            >
              <template #left>
                <TwinButton
                  v-if="wbHeaderVariant === 'SP-H02'"
                  variant="sp-outline"
                  size="sm"
                  @click="wbLeftCollapsed = !wbLeftCollapsed"
                >
                  <template #icon><Layers :size="13" /></template>
                  图层
                </TwinButton>
              </template>
              <template #actions>
                <TwinButton
                  v-if="wbFullscreen"
                  variant="sp-outline"
                  size="sm"
                  @click="wbFullscreen = false"
                >
                  <template #icon><Minimize2 :size="13" /></template>
                  退出全屏
                </TwinButton>
                <TwinButton variant="sp-outline" size="sm" @click="chartTickOffset += 1">
                  <template #icon><RefreshCw :size="13" /></template>
                  刷新采样
                </TwinButton>
              </template>
              <template #utility>
                <div class="wb-utility-row">
                  <TwinViewPresetBar
                    :presets="demoViewPresets"
                    :active-id="wbActiveViewPreset"
                    @select="handleWbPresetSelect"
                  />
                  <span class="wb-utility-note">SP-H03 上下文工具带（仅渲染传入插槽，默认可收起）</span>
                </div>
              </template>
            </ScientificHeader>
          </template>

          <template #scene>
            <ScientificMapCanvas
              ref="wbMapRef"
              :backdrop="wbBackdrop"
              :visible-layers="wbCheckedLayers"
              :selected-station-id="wbSelectedStation.id"
              @select-station="handleWbStationSelect"
              @viewport-change="(v) => (wbEventLog = `视口变化：缩放 ${Math.round(v.zoom * 100)}%, 平移 (${v.panX}, ${v.panY})`)"
            />
          </template>

          <template #left>
            <TwinPanel
              title="空间图层树"
              frame-style="SP-P03"
              title-style="SP-T01"
              collapsible
            >
              <TwinLayerControl
                :layers="demoLayers"
                v-model:checked-keys="wbCheckedLayers"
                v-model:selected-key="wbSelectedLayer"
                layout="tree"
                @select="(item) => (wbEventLog = `高亮图层属性：${item.label}（独立于勾选）`)"
              />
            </TwinPanel>

            <TwinPanel
              title="核心态势指标（DEMO）"
              frame-style="SP-P03"
              title-style="SP-T03"
              unit="m / %"
              updated-at="10:40"
              collapsible
            >
              <div class="wb-compact-metrics">
                <TwinMetric
                  label="上游控制水位"
                  :value="Number((2594.62 + chartTickOffset * 0.12).toFixed(2))"
                  unit="m"
                  :trend="0.34"
                  display-style="compact"
                  demo
                />
                <TwinMetric
                  label="湿地含水指数"
                  :value="68.4"
                  unit="%"
                  status="warning"
                  display-style="compact"
                  demo
                />
                <TwinMetric
                  label="支流实时入流"
                  :value="null"
                  unit="m³/s"
                  quality="missing"
                  display-style="compact"
                />
              </div>
            </TwinPanel>

            <TwinPanel title="图例与连续色带" frame-style="SP-P03" title-style="SP-T01" collapsible>
              <TwinLegend :colorbar="demoLegendColorbar" :items="demoLegendItems" :columns="1" compact />
            </TwinPanel>
          </template>

          <template #right>
            <TwinPanel
              :title="wbSelectedStation.name"
              frame-style="SP-P04"
              title-style="SP-T03"
              :unit="wbSelectedStation.code"
              :status="wbSelectedStation.status"
              :status-label="wbSelectedStation.statusLabel"
              collapsible
            >
              <div class="wb-kv-list">
                <div class="wb-kv">
                  <span>观测值</span>
                  <strong class="twin-tabular">
                    {{ wbSelectedStation.value === null ? '—' : `${wbSelectedStation.value} ${wbSelectedStation.unit}` }}
                  </strong>
                </div>
                <div class="wb-kv">
                  <span>测站高程</span>
                  <strong class="twin-tabular">{{ wbSelectedStation.elevation }}</strong>
                </div>
                <div class="wb-kv">
                  <span>更新时间</span>
                  <strong class="twin-tabular">{{ wbSelectedStation.updatedAt }}</strong>
                </div>
              </div>
              <p class="wb-note">{{ wbSelectedStation.note }}</p>
            </TwinPanel>

            <TwinPanel
              title="断面水位过程线（C01）"
              frame-style="SP-P03"
              title-style="SP-T02"
              unit="m"
              collapsible
            >
              <TwinChart kind="C01" height="170px" :data="c01SeriesData" demo />
            </TwinPanel>

            <TwinPanel
              title="降雨-径流响应（C10）"
              frame-style="SP-P03"
              title-style="SP-T02"
              unit="mm / m³/s"
              collapsible
            >
              <TwinChart kind="C10" height="175px" :data="c10HydroData" demo />
            </TwinPanel>
          </template>

          <template #toolbar>
            <TwinMapToolbar
              :actions="demoMapActions"
              :active-ids="wbActiveTool"
              @action="handleWbToolbarAction"
            />
          </template>

          <template #popover>
            <TwinFloatingInfoCard
              v-if="wbShowPopover"
              :title="wbSelectedStation.name"
              :subtitle="`${wbSelectedStation.code} · 空间检视浮窗 (SP-S01)`"
              :status="wbSelectedStation.status"
              :status-label="wbSelectedStation.statusLabel"
              :rows="[
                { label: '最新观测', value: wbSelectedStation.value, unit: wbSelectedStation.unit },
                { label: '测站高程', value: wbSelectedStation.elevation },
                { label: '数据时间', value: wbSelectedStation.updatedAt },
              ]"
              @close="wbShowPopover = false"
            />
          </template>

          <template #timeline>
            <TwinTimeController
              v-if="wbShowTimeline"
              v-model="wbTimeCursor"
              v-model:playing="wbTimePlaying"
              v-model:speed="wbTimeSpeed"
              mode="history"
              layout="compact"
              :min="0"
              :max="3600"
              :step="60"
              range-label="2026-12-01 历史回溯（DEMO）"
            />
          </template>

          <template #bottom>
            <div v-if="!wbShowTimeline" class="wb-bottom-presets">
              <TwinViewPresetBar
                :presets="demoViewPresets"
                :active-id="wbActiveViewPreset"
                @select="handleWbPresetSelect"
              />
            </div>
          </template>
        </TwinLayout>
        </TwinStyleScope>
      </Teleport>
    </section>

    <!-- ====================================================================
         TAB 3: Headers (SP-H01–03), Panels (SP-P01–04), Titles (SP-T01–03) & SP-D01
         ==================================================================== -->
    <section v-else-if="activeTab === 'surfaces'" class="sp-section" data-testid="sp-tab-surfaces">
      <!-- 3 Header Candidates -->
      <TwinPanel title="SP-H01 / SP-H02 / SP-H03 · 三种科研浅色顶栏候选（纯 DOM/CSS，无工业 SVG）" frame-style="SP-P01" title-style="SP-T02">
        <template #extra>
          <div class="sp-inline-tools">
            <TwinSwitch v-model="spLongTitleTest" label="超长标题省略校验" size="sm" />
            <TwinSwitch v-model="spH03BandDemo" label="SP-H03 展开工具带" size="sm" />
          </div>
        </template>

        <div class="sp-stack-md">
          <div class="sp-demo-frame">
            <div class="sp-demo-cap">SP-H01 · Research Bar（56px 左品牌 + 中文标题 + 1px 底线）</div>
            <ScientificHeader
              :title="spLongTitleTest ? '黄河上游高寒湿地与水库群联合调度科研数字孪生监测分析工作台（超长标题截断检验）' : '流域水文与生态数字孪生工作台'"
              variant="SP-H01"
              timestamp="2026-12-01 10:40"
              status="normal"
              status-label="连接正常"
            >
              <template #actions>
                <TwinButton variant="sp-outline" size="sm">数据导出</TwinButton>
                <TwinButton variant="sp-solid" size="sm">新建对比</TwinButton>
              </template>
            </ScientificHeader>
          </div>

          <div class="sp-demo-frame">
            <div class="sp-demo-cap">SP-H02 · Centered Research（60px 几何居中标题 + 左右平衡工具槽）</div>
            <ScientificHeader
              :title="spLongTitleTest ? '高寒流域水文过程综合观测与模拟分析中心（超长居中测试）' : '高寒流域水文监测与分析平台'"
              subtitle="Scientific Pro · 中性浅色科研专题"
              variant="SP-H02"
              timestamp="2026-12-01"
              status="demo"
              status-label="DEMO"
            >
              <template #left>
                <TwinButton variant="sp-outline" size="sm">图层目录</TwinButton>
              </template>
              <template #actions>
                <TwinButton variant="sp-ghost" size="sm">帮助</TwinButton>
              </template>
            </ScientificHeader>
          </div>

          <div class="sp-demo-frame">
            <div class="sp-demo-cap">SP-H03 · Context Bar（60px 对象上下文 + 可开关独立工具带）</div>
            <ScientificHeader
              title="单体水库数字孪生"
              variant="SP-H03"
              context-label="示例断面 HYD-01 · 汛期工况"
              :show-utility-band="spH03BandDemo"
              status="warning"
              status-label="关注水位"
            >
              <template #actions>
                <TwinButton variant="sp-outline" size="sm">返回流域</TwinButton>
              </template>
              <template #utility>
                <div class="wb-utility-row">
                  <TwinViewPresetBar :presets="demoViewPresets" active-id="upper-reach" />
                  <span class="wb-utility-note">独立工具带默认可关闭，不虚构假菜单</span>
                </div>
              </template>
            </ScientificHeader>
          </div>
        </div>
      </TwinPanel>

      <!-- 4 Panel Surface Candidates -->
      <div class="sp-grid-2">
        <TwinPanel
          title="SP-P01 · Surface（标准纯白卡片）"
          frame-style="SP-P01"
          title-style="SP-T01"
          collapsible
          v-model:collapsed="spPanelCollapsed"
          :loading="spPanelLoading"
          :empty="spPanelEmpty"
        >
          <p class="sp-body-text">纯白表面 #FFFFFF + 1px 中性边线 #DDE2E8 + 4px 轻圆角，适合侧栏与非地图工作区主模块。</p>
          <TwinDivider divider-style="SP-D01" label="SP-D01 中性分隔线" />
          <div class="sp-inline-tools">
            <TwinSwitch v-model="spPanelLoading" label="加载态" size="sm" />
            <TwinSwitch v-model="spPanelEmpty" label="空状态" size="sm" />
          </div>
        </TwinPanel>

        <div class="sp-surface-host">
          <TwinPanel title="SP-P02 · Section（分节无框数据区）" frame-style="SP-P02" title-style="SP-T02">
            <p class="sp-body-text">
              去除冗余外框与阴影，仅以 1px 横向分隔线组织数据分节，避免在侧栏中出现“卡片套卡片”的视觉冗余。
            </p>
          </TwinPanel>
          <TwinPanel title="SP-P02 · 下属第二分节" frame-style="SP-P02" title-style="SP-T01">
            <div class="wb-compact-metrics">
              <TwinMetric label="示例蒸发量" :value="4.18" unit="mm/d" display-style="compact" demo />
              <TwinMetric label="示例悬移质" :value="null" unit="kg/m³" quality="missing" display-style="compact" />
            </div>
          </TwinPanel>
        </div>

        <div class="sp-map-float-test">
          <div class="sp-map-float-test__bg sp-map-float-test__bg--light">
            <TwinPanel title="SP-P03 · Map Float（浅底图）" frame-style="SP-P03" title-style="SP-T01">
              <p class="sp-body-text">98% 不透明白底 + 6px 圆角 + 0 2px 8px 投影，在浅色矢量图上清晰可辨。</p>
            </TwinPanel>
          </div>
          <div class="sp-map-float-test__bg sp-map-float-test__bg--dark">
            <TwinPanel title="SP-P03 · Map Float（深底图）" frame-style="SP-P03" title-style="SP-T01">
              <p class="sp-body-text">相同高不透明纯白浮层置于深色地图上同样保持 16:1 正文对比度。</p>
            </TwinPanel>
          </div>
        </div>

        <TwinPanel
          title="SP-P04 · Inspector（对象属性检视面板）"
          frame-style="SP-P04"
          title-style="SP-T03"
          unit="HYD-01"
          updated-at="10:40"
          status="normal"
          status-label="正常"
          collapsible
        >
          <div class="wb-kv-list">
            <div class="wb-kv"><span>断面位置</span><strong class="twin-tabular">36.12°N, 100.89°E</strong></div>
            <div class="wb-kv"><span>采样频率</span><strong class="twin-tabular">5 min / 次</strong></div>
            <div class="wb-kv"><span>质控标识</span><strong class="twin-tabular">QC-PASS (DEMO)</strong></div>
          </div>
          <template #footer>
            <div class="sp-inline-tools">
              <TwinButton variant="sp-outline" size="sm">查看元数据</TwinButton>
              <TwinButton variant="sp-solid" size="sm">加入对比队列</TwinButton>
            </div>
          </template>
        </TwinPanel>
      </div>

      <!-- Narrow Container Width Verification (240 / 280 / 320 / 360px) & Runnable Vue Code -->
      <div class="sp-grid-2">
        <TwinPanel title="SP-T01 / SP-T02 / SP-T03 · 窄容器标题自适应检验" frame-style="SP-P01" title-style="SP-T01">
          <div class="sp-inline-tools" style="margin-bottom: 10px">
            <TwinButton
              v-for="w in [240, 280, 320, 360]"
              :key="w"
              variant="sp-outline"
              size="sm"
              :selected="spNarrowWidth === w"
              :data-narrow-width="w"
              @click="spNarrowWidth = w"
            >
              {{ w }}px
            </TwinButton>
          </div>
          <div class="narrow-box" :style="{ width: `${spNarrowWidth}px` }" data-testid="sp-narrow-container">
            <TwinSectionTitle title="SP-T01 简洁半粗文本标题" title-style="SP-T01" />
            <TwinSectionTitle title="SP-T02 细线与短蓝强调标题" title-style="SP-T02" />
            <TwinSectionTitle
              title="SP-T03 带单位与时间元信息标题"
              title-style="SP-T03"
              unit="m³/s"
              updated-at="10:40"
              status="demo"
              status-label="DEMO"
            />
          </div>
        </TwinPanel>

        <TwinPanel title="可运行 Vue 调用示例" frame-style="SP-P01" title-style="SP-T01">
          <template #extra>
            <TwinButton variant="sp-outline" size="sm" @click="copySpCode">
              <template #icon>
                <Check v-if="spCopied" :size="12" />
                <Copy v-else :size="12" />
              </template>
              {{ spCopied ? '已复制' : '复制代码' }}
            </TwinButton>
          </template>
          <pre class="sp-code-block"><code>{{ spCodeSnippet }}</code></pre>
        </TwinPanel>
      </div>
    </section>

    <!-- ====================================================================
         TAB 4: Controls (SP-B / SP-F), Metrics (SP-M), Charts (SP-C), Table (SP-TB01)
         ==================================================================== -->
    <section v-else-if="activeTab === 'data'" class="sp-section" data-testid="sp-tab-data">
      <div class="sp-grid-2">
        <TwinPanel title="SP-B01 / SP-B02 / SP-B03 · 按钮层次与全状态交互" frame-style="SP-P01" title-style="SP-T02">
          <div class="sp-stack-sm">
            <div class="sp-inline-tools">
              <TwinButton variant="sp-solid" :loading="btnLoading" data-testid="sp-btn-primary" @click="triggerBtnLoading">
                <template #icon><Download :size="14" /></template>
                SP-B01 主操作 ({{ btnClicks }})
              </TwinButton>
              <TwinButton variant="sp-outline" :selected="btnSelected" data-testid="sp-btn-outline" @click="btnSelected = !btnSelected">
                <template #icon><Filter :size="14" /></template>
                SP-B02 描边{{ btnSelected ? '（已选）' : '' }}
              </TwinButton>
              <TwinButton variant="sp-ghost" data-testid="sp-btn-ghost">SP-B03 文本按钮</TwinButton>
              <TwinButton variant="icon-ring" aria-label="高级参数筛选" title="高级参数筛选">
                <template #icon><SlidersHorizontal :size="15" /></template>
              </TwinButton>
            </div>
            <div class="sp-inline-tools">
              <TwinButton variant="sp-solid" size="sm">小 28px</TwinButton>
              <TwinButton variant="sp-outline" size="md">中 32px</TwinButton>
              <TwinButton variant="sp-solid" size="lg">大 36px</TwinButton>
              <TwinButton variant="sp-outline" disabled>禁用态</TwinButton>
              <TwinButton variant="sp-solid" tone="danger" size="sm">危险操作</TwinButton>
            </div>
          </div>
        </TwinPanel>

        <TwinPanel title="SP-F01 · 32px 科研表单控件族（Element Plus 作用域隔离）" frame-style="SP-P01" title-style="SP-T02">
          <div class="sp-form-grid">
            <TwinSelect v-model="selectVal" :options="selectOptions" placeholder="选择流域子区" clearable />
            <TwinSegmented
              v-model="segVal"
              :options="[
                { value: 'hour', label: '小时' },
                { value: 'day', label: '逐日' },
                { value: 'month', label: '月均' },
              ]"
              size="sm"
            />
            <div class="sp-inline-tools">
              <TwinCheckbox v-model="cbA" label="显示高程等值线" />
              <TwinCheckbox v-model="cbB" :indeterminate="!cbB" label="半选态示例" />
              <TwinSwitch v-model="swVal" label="缺测断线" size="sm" />
            </div>
            <TwinSlider v-model="sliderVal" label="断面采样阈值" unit="%" :min="0" :max="100" />
          </div>
        </TwinPanel>
      </div>

      <!-- SP-M01 / SP-M02 Metrics & Status Tags -->
      <TwinPanel title="SP-M01 / SP-M02 · 平面核心指标、紧凑微折线与数据质量状态" frame-style="SP-P01" title-style="SP-T02">
        <TwinMetricGrid :columns="4" :gap="12">
          <TwinMetric
            label="示例库水位（SP-M01）"
            :value="2594.62"
            unit="m"
            :trend="0.34"
            observed-at="10:40"
            status="normal"
            demo
          />
          <TwinMetric
            label="过程趋势（SP-M02 微折线）"
            :value="542.8"
            unit="m³/s"
            display-style="sparkline"
            :sparkline="[420, 465, 510, 548, 536, 542.8]"
            observed-at="10:40"
            demo
          />
          <TwinMetric
            label="过期数据示例"
            :value="18.4"
            unit="°C"
            quality="stale"
            observed-at="06:15"
            demo
          />
          <TwinMetric
            label="缺测站（严禁补零）"
            :value="null"
            unit="m³/s"
            quality="missing"
          />
        </TwinMetricGrid>
        <div class="sp-inline-tools" style="margin-top: 10px">
          <TwinStatusTag status="normal" label="正常（颜色+图标+文字）" />
          <TwinStatusTag status="warning" label="关注阈值" />
          <TwinStatusTag status="danger" label="超限异常" />
          <TwinStatusTag status="unknown" label="未知 / 缺测" />
          <TwinStatusTag status="demo" label="DEMO 样例" />
        </div>
      </TwinPanel>

      <!-- SP-C01 / SP-C02 Charts (C01, C10, C06) -->
      <TwinPanel title="SP-C01 / SP-C02 · 科研与专业监测浅色图表（复用 C01 / C10 / C06，无发光脉冲）" frame-style="SP-P01" title-style="SP-T03" unit="ECharts 6">
        <template #extra>
          <div class="sp-inline-tools">
            <TwinSegmented
              v-model="spChartScheme"
              :options="[
                { value: 'scientific-visualization', label: 'SP-C01 科研分析' },
                { value: 'professional-monitoring', label: 'SP-C02 专业监测' },
              ]"
              size="sm"
              data-testid="sp-chart-scheme-switch"
            />
            <TwinButton variant="sp-outline" size="sm" data-testid="sp-chart-tick-btn" @click="chartTickOffset += 1">
              增量刷新数据
            </TwinButton>
            <TwinSwitch v-model="spChartEmpty" label="空态" size="sm" />
          </div>
        </template>

        <div class="sp-grid-3">
          <div class="sp-chart-cell">
            <div class="sp-chart-cap">C01 · 断面水位时序线（含缺测断线与参考阈值）</div>
            <TwinChart kind="C01" :chart-theme="spChartScheme" height="220px" :data="c01SeriesData" :empty="spChartEmpty" demo />
          </div>
          <div class="sp-chart-cell">
            <div class="sp-chart-cap">C10 · 降雨-径流倒置双轴组合图</div>
            <TwinChart kind="C10" :chart-theme="spChartScheme" height="220px" :data="c10HydroData" :empty="spChartEmpty" demo />
          </div>
          <div class="sp-chart-cell">
            <div class="sp-chart-cap">C06 · 蓄容比例仪表盘</div>
            <TwinChart kind="C06" :chart-theme="spChartScheme" height="220px" :data="c06GaugeData" :empty="spChartEmpty" demo />
          </div>
        </div>
      </TwinPanel>

      <!-- SP-TB01 Table -->
      <TwinPanel title="SP-TB01 · 科研数据表格（吸顶轻灰表头、等宽数值右对齐、排序与空值）" frame-style="SP-P01" title-style="SP-T02">
        <TwinTable
          :columns="tableColumns"
          :rows="sortedTableRows"
          row-key="id"
          :selected-key="tableSelectedKey"
          :sort-by="tableSortBy"
          :sort-order="tableSortOrder"
          @select="(k) => (tableSelectedKey = k)"
          @sort-change="(p) => { tableSortBy = p.key; tableSortOrder = p.order }"
        >
          <template #cell-status="{ value }">
            <TwinStatusTag :status="(value as 'normal' | 'warning' | 'danger' | 'unknown')" compact />
          </template>
        </TwinTable>
      </TwinPanel>
    </section>

    <!-- ====================================================================
         TAB 5: GIS (SP-G), Timeline (SP-TL01), Spatial (SP-S01), Motion (SP-FX) & Registry
         ==================================================================== -->
    <section v-else class="sp-section" data-testid="sp-tab-gis">
      <div class="sp-grid-2">
        <TwinPanel title="SP-G01–G05 · 引擎无关 GIS 控件与底图/视角选择" frame-style="SP-P01" title-style="SP-T02">
          <div class="sp-stack-md">
            <TwinBasemapPicker v-model="wbBackdrop" :options="demoBasemaps" />
            <TwinViewPresetBar :presets="demoViewPresets" :active-id="wbActiveViewPreset" @select="(id) => (wbActiveViewPreset = id)" />
            <div class="sp-inline-tools">
              <TwinMapToolbar :actions="demoMapActions" orientation="horizontal" :active-ids="['layers']" />
            </div>
          </div>
        </TwinPanel>

        <TwinPanel title="SP-TL01 · 平面时间轴 & SP-FX01/02 实用过渡动效" frame-style="SP-P01" title-style="SP-T02">
          <div class="sp-stack-md">
            <TwinTimeController
              v-model="wbTimeCursor"
              v-model:playing="wbTimePlaying"
              v-model:speed="wbTimeSpeed"
              mode="history"
              layout="bottom-bar"
              :min="0"
              :max="3600"
              :step="60"
            />
            <TwinDivider divider-style="SP-D01" label="SP-FX01 / SP-FX02 无循环克制动效" />
            <div class="sp-inline-tools">
              <TwinSegmented
                v-model="spFxPreset"
                :options="[
                  { value: 'sp-fade', label: 'SP-FX01 淡入 (180ms)' },
                  { value: 'sp-slide', label: 'SP-FX02 短距滑动 (200ms)' },
                ]"
                size="sm"
              />
              <TwinButton variant="sp-outline" size="sm" @click="spFxTick += 1">重放实用过渡</TwinButton>
            </div>
            <div class="sp-fx-stage">
              <TwinMotion :preset="spFxPreset" mode="out-in">
                <div :key="`${spFxPreset}-${spFxTick}`" class="sp-fx-card">
                  <strong>{{ spFxPreset === 'sp-fade' ? 'SP-FX01 实用淡入' : 'SP-FX02 短距折叠/滑动' }}</strong>
                  <span>缓动 cubic-bezier(0.2,0,0,1) · 零常驻扫光 · 遵守 prefers-reduced-motion</span>
                </div>
              </TwinMotion>
            </div>
          </div>
        </TwinPanel>
      </div>

      <!-- SP-S01 Spatial Markers & Floating Card on both Light & Dark strips -->
      <TwinPanel title="SP-S01 · 空间点位标注与平面浮窗（明/暗地图可读性同测）" frame-style="SP-P01" title-style="SP-T02">
        <div class="sp-map-float-test">
          <div class="sp-map-float-test__bg sp-map-float-test__bg--light sp-spatial-strip">
            <TwinSpatialMarker label="HYD-01" :value="2594.6" unit="m" status="normal" :pulse="false" selected />
            <TwinCalloutLabel title="上游水文站" :value="2594.6" unit="m" status="normal" status-label="正常" />
          </div>
          <div class="sp-map-float-test__bg sp-map-float-test__bg--dark sp-spatial-strip">
            <TwinSpatialMarker label="WET-02" :value="68.4" unit="%" status="warning" :pulse="false" />
            <TwinFloatingInfoCard
              v-if="spCardVisible"
              title="示例湿地站 WET-02"
              subtitle="暗底图可读性测试"
              status="warning"
              status-label="关注"
              :rows="[
                { label: '含水率', value: 68.4, unit: '%' },
                { label: '电导率', value: null, unit: 'μS/cm' },
              ]"
              width="240px"
              @close="spCardVisible = false"
            />
            <TwinButton v-else variant="sp-outline" size="sm" @click="spCardVisible = true">重新打开浮窗</TwinButton>
          </div>
        </div>
      </TwinPanel>

      <!-- P1.2A Candidate Style Registry -->
      <TwinPanel title="P1.2A Scientific Pro 候选样式注册表（全部保持 Candidate 待人工评审）" frame-style="SP-P01" title-style="SP-T01">
        <div class="sp-reg-table">
          <div v-for="item in SCIENTIFIC_PRO_VARIANTS" :key="item.code" class="sp-reg-row">
            <code class="sp-reg-code">{{ item.code }}</code>
            <span class="sp-reg-name">{{ item.name }}</span>
            <span class="sp-reg-comp">{{ item.component }}</span>
            <TwinStatusTag status="demo" :label="item.status" compact />
          </div>
        </div>
      </TwinPanel>
    </section>
  </TwinStyleScope>
</template>

<style scoped>
.sp-showcase-root {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  background: var(--twin-sp-canvas, #f5f6f8);
  border: 1px solid var(--twin-sp-border, #dde2e8);
  border-radius: 6px;
}

.sp-hero-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--twin-sp-border, #dde2e8);
}

.sp-hero-bar__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sp-hero-bar__title h2 {
  margin: 0;
  font-size: 18px;
  line-height: 26px;
  font-weight: 600;
  color: #182230;
}

.sp-hero-bar__title p {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 20px;
  color: #465469;
}

.sp-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sp-control-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 10px 14px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 4px;
}

.sp-control-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sp-strip-label {
  font-size: 12px;
  font-weight: 600;
  color: #465469;
}

/* Tab 1: A/B Comparison */
.ab-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.ab-grid--single {
  grid-template-columns: 1fr;
}

.ab-pane {
  display: flex;
  flex-direction: column;
  border: 1px solid #dde2e8;
  border-radius: 6px;
  overflow: hidden;
  background: #ffffff;
}

.ab-pane__banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 12px;
  font-size: 12px;
  border-bottom: 1px solid #dde2e8;
}

.ab-pane__banner--legacy {
  background: #eff2f5;
  color: #465469;
}

.ab-pane__banner--sp {
  background: #e8f0fc;
  color: #182230;
}

.ab-pane__banner strong {
  font-size: 12.5px;
}

.ab-stage {
  display: flex;
  flex-direction: column;
  background: var(--twin-color-canvas);
}

.ab-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  gap: 12px;
  padding: 12px;
}

.ab-body--light-vector {
  background: #edf1f5;
}

.ab-body--dark-contrast {
  background: #16202e;
}

.ab-body--workspace-gray {
  background: #f5f6f8;
}

.ab-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.ab-metrics {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.ab-grid--single .ab-metrics {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ab-actions {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

.ab-map-mini {
  height: 150px;
  border: 1px solid rgba(123, 135, 152, 0.3);
  border-radius: 4px;
  overflow: hidden;
}

/* Tab 2: Workbenches */
.wb-event-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 12px;
  font-size: 12px;
  color: #465469;
  background: #f8f9fb;
  border: 1px solid #dde2e8;
  border-radius: 4px;
}

.wb-viewport {
  position: relative;
  height: 680px;
  border: 1px solid #dde2e8;
  border-radius: 6px;
  overflow: hidden;
  background: #edf1f5;
}

.wb-viewport--fullscreen {
  position: fixed;
  inset: 0;
  height: 100vh;
  width: 100vw;
  z-index: 200;
  border: 0;
  border-radius: 0;
}

.wb-utility-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.wb-utility-note {
  font-size: 11.5px;
  color: #5e6b7b;
}

.wb-compact-metrics {
  display: flex;
  flex-direction: column;
}

.wb-kv-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.wb-kv {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
  padding-bottom: 5px;
  border-bottom: 1px solid #f0f3f7;
}

.wb-kv span {
  color: #5e6b7b;
}

.wb-kv strong {
  color: #182230;
  font-weight: 600;
}

.wb-note {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: #5e6b7b;
}

.wb-bottom-presets {
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #dde2e8;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(24, 34, 48, 0.12);
}

/* Tab 3–5 Shared Layout Helpers */
.sp-stack-md {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sp-stack-sm {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sp-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.sp-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.sp-inline-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sp-demo-frame {
  border: 1px solid #dde2e8;
  border-radius: 4px;
  overflow: hidden;
  background: #f5f6f8;
}

.sp-demo-cap {
  padding: 5px 12px;
  font-size: 11.5px;
  font-weight: 500;
  color: #5e6b7b;
  background: #f8f9fb;
  border-bottom: 1px solid #dde2e8;
}

.sp-surface-host {
  padding: 12px 16px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 4px;
}

.sp-map-float-test {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.sp-map-float-test__bg {
  padding: 14px;
  border-radius: 6px;
  border: 1px solid #dde2e8;
}

.sp-map-float-test__bg--light {
  background: linear-gradient(135deg, #e7edf5 0%, #dbe5f0 100%);
}

.sp-map-float-test__bg--dark {
  background: linear-gradient(135deg, #16202e 0%, #24364e 100%);
}

.sp-spatial-strip {
  min-height: 150px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-around;
  gap: 12px;
}

.sp-body-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 21px;
  color: #465469;
}

.narrow-box {
  max-width: 100%;
  border: 1px dashed #7b8798;
  border-radius: 4px;
  background: #ffffff;
  transition: width 180ms cubic-bezier(0.2, 0, 0, 1);
}

.sp-code-block {
  margin: 0;
  padding: 12px;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  line-height: 18px;
  color: #182230;
  background: #f8f9fb;
  border: 1px solid #dde2e8;
  border-radius: 4px;
  overflow-x: auto;
}

.sp-form-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sp-chart-cell {
  padding: 10px 12px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 4px;
}

.sp-chart-cap {
  margin-bottom: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: #465469;
}

.sp-fx-stage {
  min-height: 76px;
  padding: 10px;
  background: #f8f9fb;
  border: 1px dashed #dde2e8;
  border-radius: 4px;
}

.sp-fx-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 4px;
}

.sp-fx-card strong {
  font-size: 13px;
  color: #182230;
}

.sp-fx-card span {
  font-size: 12px;
  color: #5e6b7b;
}

.sp-reg-table {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
}

.sp-reg-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-bottom: 1px solid #f0f3f7;
  font-size: 12px;
}

.sp-reg-code {
  font-family: var(--twin-font-mono);
  font-weight: 600;
  color: #245db5;
}

.sp-reg-name {
  color: #182230;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sp-reg-comp {
  font-size: 11px;
  color: #5e6b7b;
}

@media (max-width: 1366px) {
  .ab-grid,
  .sp-grid-3,
  .sp-reg-table {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 1180px) {
  .sp-grid-2,
  .sp-map-float-test,
  .ab-body {
    grid-template-columns: 1fr;
  }
}
</style>
