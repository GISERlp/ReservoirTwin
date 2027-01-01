<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Box,
  Building2,
  ChevronRight,
  ChevronsRight,
  Droplets,
  Eye,
  Gauge,
  Globe,
  Landmark,
  Layers,
  LocateFixed,
  MapPin,
  PanelTopClose,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  Video,
  Waves,
  X,
} from '@lucide/vue'
import {
  TwinButton,
  TwinDivider,
  TwinHeader,
  TwinLayout,
  TwinModuleSwitcher,
  TwinPanel,
  TwinSegmented,
  TwinSelect,
  TwinSlider,
  TwinStatusTag,
  TwinStyleScope,
  TwinTable,
  // 暂隐藏底部仿真时间轴（需要恢复时取消注释）
  // TwinTimeController,
  type TwinSelectOption,
  type TwinSwitcherOption,
  type TwinTableColumn,
} from '@reservoirtwin/twin-ui'
import BasinWeather from '@/components/BasinWeather.vue'
import UnifiedSceneHost from '@/components/UnifiedSceneHost.vue'
import {
  createSiteSnapshot,
  fetchMonitoringSeries,
  fetchReservoirHav,
  fetchReservoirSummary,
  fetchSiteMonitoringChannels,
  fetchSiteSimulationRuns,
  fetchSiteSnapshots,
  fetchSimulationTimeseries,
  fetchWatershedDaily,
  fetchWatershedDaySnapshot,
  fetchWatershedSummary,
  interpolateHavLocal,
  runRegulationScenario,
  type HavCurveResponse,
  type MonitoringChannelLatest,
  type MonitoringSeriesResponse,
  type ReservoirSummaryResponse,
  type ScenarioRegulationResponse,
  type SimulationDailyPoint,
  type SimulationRunRecord,
  type SimulationTimeseriesResponse,
  type SnapshotRecord,
  type WatershedDailyPoint,
  type WatershedSummaryResponse,
} from '@/api/reservoirApi'
import {
  fetchBasinCatalog,
  getRealReservoirCameras,
  getRealReservoirMonitoringChannels,
  type BasinFacility,
} from '@/data/basinCatalog'
import {
  hasRealDamModel,
  normalizeOverviewEngine,
  normalizeSingleMode,
  resolveHostEngine,
  resolveSingleScene,
  resolveSingleTerrain,
  type DamTerrainVariant,
  type SingleSceneKind,
  type UnifiedSceneState,
} from '@/engines/sceneTypes'
import type { DamCamera, DamWeather, ReservoirWaterMode } from '@/engines/three/virtualDam'
import {
  DEFAULT_FIELD_CONFIG,
  type FieldProbeReading,
  type ReservoirFieldConfig,
  type ReservoirFieldGridAsset,
  type ReservoirFieldVariable,
  type ReservoirFieldViewMode,
} from '@/engines/three/reservoirField3D'
import type { WatershedChainLiveValues } from '@/engines/three/watershedChain3D'
import { damParts, virtualGateCount, type DamPart } from '@/engines/three/virtualDamParts'
import { getRealSceneDescriptor } from '@/data/realSceneRegistry'
import { useAppShellStore, type VideoPresentationKind } from '@/stores/appShell'
import type { BusinessMode } from '@/types/contracts'

const TwinChart = defineAsyncComponent(() => import('@reservoirtwin/twin-ui').then((m) => m.TwinChart))

const route = useRoute()
const router = useRouter()
const shellStore = useAppShellStore()

const sceneHostRef = ref<InstanceType<typeof UnifiedSceneHost> | null>(null)
const sites = ref<BasinFacility[]>([])
const catalogState = ref<'loading' | 'ready' | 'error'>('loading')
const catalogRetry = ref(0)
const sceneState = ref<UnifiedSceneState>('loading')
const damReady = ref(false)
const compact = ref(false)
const facilityFilter = ref('')
const selectedPartId = ref<string | null>(null)
const cameraRequest = ref<{ view: DamCamera; partId?: string }>({ view: 'dam' })
const weather = ref<DamWeather>('sunny')
const waterMode = ref<ReservoirWaterMode>('normal')
const gateStates = ref(new Array<boolean>(virtualGateCount).fill(false))

// 后端业务与水文仿真数据状态（按当前水库异步加载，无数据时保持“待接入”空态）
const apiSummary = ref<ReservoirSummaryResponse | null>(null)
const apiHav = ref<HavCurveResponse | null>(null)
const apiRuns = ref<SimulationRunRecord[]>([])
const selectedRunId = ref<string | null>(null)
const apiTimeseries = ref<SimulationTimeseriesResponse | null>(null)
const apiMonitorTimeseries = ref<SimulationTimeseriesResponse | null>(null)
const apiChannels = ref<MonitoringChannelLatest[]>([])
const apiSatLevelSeries = ref<MonitoringSeriesResponse | null>(null)
const apiSnapshots = ref<SnapshotRecord[]>([])
const apiWatershedSummary = ref<WatershedSummaryResponse | null>(null)
const apiWatershedDaily = ref<WatershedDailyPoint[]>([])
const watershedChainActive = ref(false)
const activeDaySubbasinQ = ref<Record<string, number> | null>(null)
const watershedDayCache = new Map<string, Record<string, number>>()
const monitorRangeMode = ref<'recent' | 'all'>('recent')
const simCursorIdx = ref<number>(-1)
const simChartTab = ref<'level' | 'runoff' | 'watershed'>('level')
const simIsManualLevel = ref<boolean>(false)
const simSpeedMultiplier = ref<1 | 2 | 4>(1)
const snapshotSaving = ref(false)
let simReplayTimer: ReturnType<typeof setInterval> | null = null

// 在线径流预测与水库调度情景调节状态（支持任意方案/数据源 + 自定义起止日期物理求解）
const scenarioInflowScale = ref<number>(1.0)
const scenarioTargetOffsetM = ref<number>(0.0)
const scenarioMaxReleaseM3s = ref<number | null>(null)
const simStartDate = ref<string>('')
const simEndDate = ref<string>('')
const simDateError = ref<string>('')
const simScenarioForced = ref<boolean>(false)
const apiScenario = ref<ScenarioRegulationResponse | null>(null)
const scenarioRunning = ref<boolean>(false)
let scenarioAbort: AbortController | null = null

const isCustomScenario = computed(
  () =>
    simScenarioForced.value ||
    Math.abs(scenarioInflowScale.value - 1.0) >= 0.01 ||
    Math.abs(scenarioTargetOffsetM.value) >= 0.1 ||
    scenarioMaxReleaseM3s.value !== null,
)

function formatSimRunOptionLabel(run: SimulationRunRecord): string {
  const code = run.model_code.toUpperCase()
  if (code === '26F') return '26F 通用可微模型 · 自研'
  if (code === '26C') return '26C 水位监督模型 · 自研'
  if (code === '26G') return '26G 分阶段可微模型 · 自研'
  if (code === 'SOP-G4') return 'SOP-G4 GloFAS v4 · 开源'
  return `${run.model_code} ${run.display_name}`
}

const simRunOptions = computed(() =>
  apiRuns.value.map((r) => ({
    value: r.run_id,
    label: formatSimRunOptionLabel(r),
  })),
)

const activeRunMinDate = computed(() => activeRun.value?.start_date ?? '')
const activeRunMaxDate = computed(() => activeRun.value?.end_date ?? '')

function resolveDefaultDateWindow(run: SimulationRunRecord | null): { start: string; end: string } {
  if (!run) return { start: '', end: '' }
  const end = run.end_date
  const preferredStart = '2024-04-01'
  if (run.start_date <= preferredStart && end >= '2024-05-01') {
    return { start: preferredStart, end }
  }
  return { start: run.start_date, end }
}

const siteBaselinePeakFlow = computed(() => {
  const pts = apiTimeseries.value?.points ?? []
  let peak = 0
  for (const p of pts) {
    const v = p.inflow_eff_m3s ?? p.inflow_pre_m3s ?? 0
    if (v > peak) peak = v
  }
  return peak
})

const maxReleaseOptions = computed<{ value: number | null; label: string }[]>(() => {
  if (reservoirId.value === 'maerdang' || siteBaselinePeakFlow.value <= 0) {
    return [
      { value: null, label: '不限' },
      { value: 1800, label: '≤1800' },
      { value: 1500, label: '≤1500' },
      { value: 1200, label: '≤1200' },
      { value: 900, label: '≤900' },
    ]
  }
  const peak = siteBaselinePeakFlow.value
  const step = peak >= 1500 ? 100 : peak >= 400 ? 50 : 20
  const roundTo = (v: number) => Math.max(step, Math.round(v / step) * step)
  const rawCaps = [peak * 0.9, peak * 0.75, peak * 0.6, peak * 0.45].map(roundTo)
  const uniqueCaps = Array.from(new Set(rawCaps)).sort((a, b) => b - a)
  return [
    { value: null, label: '不限' },
    ...uniqueCaps.map((v) => ({ value: v, label: `≤${v}` })),
  ]
})

const scenarioPresets = computed(() => {
  const isMaerdang = reservoirId.value === 'maerdang'
  const caps = maxReleaseOptions.value.map((o) => o.value).filter((v): v is number => v != null)
  const floodCap = isMaerdang ? 1200 : (caps[Math.min(2, caps.length - 1)] ?? 1200)
  const regType = apiSummary.value?.reservoir.regulation_type ?? ''
  const isDailyReg = regType.includes('日调节')
  const floodOffset = isDailyReg ? -3 : -5
  return [
    { id: 'base', label: '基准', inflow: 1.0, offset: 0, cap: null as number | null },
    { id: 'wet', label: '偏丰1.3×', inflow: 1.3, offset: 0, cap: null as number | null },
    { id: 'flood', label: '预泄防洪', inflow: 1.35, offset: floodOffset, cap: floodCap as number | null },
    { id: 'dry', label: '枯水保蓄', inflow: 0.75, offset: 2, cap: null as number | null },
  ]
})

const activeScenarioPresetId = computed(() => {
  for (const p of scenarioPresets.value) {
    if (
      Math.abs(scenarioInflowScale.value - p.inflow) < 0.01 &&
      Math.abs(scenarioTargetOffsetM.value - p.offset) < 0.1 &&
      scenarioMaxReleaseM3s.value === p.cap
    ) {
      return p.id
    }
  }
  return ''
})

const inflowScaleOptions = [0.6, 0.75, 0.85, 1.0, 1.15, 1.3, 1.35, 1.5, 1.6]
const targetOffsetOptions = [-10, -8, -5, -3, 0, 2, 4]

const hasWatershedDaily = computed(() => apiWatershedDaily.value.length > 0)
const watershedDailyByDate = computed(() => new Map(apiWatershedDaily.value.map((pt) => [pt.obs_date, pt])))

const simChartTabOptions = computed(() =>
  hasWatershedDaily.value
    ? ([
        { value: 'level', label: '水位' },
        { value: 'runoff', label: '径流' },
        { value: 'watershed', label: '产汇流' },
      ] as const)
    : ([
        { value: 'level', label: '水位' },
        { value: 'runoff', label: '径流' },
      ] as const),
)

const reservoirId = computed(() => String(route.params.reservoirId ?? ''))
const activeSite = computed(() => sites.value.find((s) => s.id === reservoirId.value) ?? null)
const activeMode = computed<BusinessMode>(() => normalizeSingleMode(route.query.mode))
const activeScene = computed<SingleSceneKind>(() => resolveSingleScene(reservoirId.value, route.query.scene))
const activeTerrain = computed<DamTerrainVariant>(() => resolveSingleTerrain(reservoirId.value))
const activeHostEngine = computed(() => resolveHostEngine('reservoir', { singleScene: activeScene.value }))
const fromOverviewEngine = computed(() => normalizeOverviewEngine(route.query.fromEngine))

const isRealDemActive = computed(() => activeScene.value === 'engineering' && activeTerrain.value === 'real-dem')
const activeRealDescriptor = computed(() => (isRealDemActive.value ? getRealSceneDescriptor(reservoirId.value) : undefined))
const hasBasinExtension = computed(() => Boolean(activeRealDescriptor.value?.hasBasinExtension))
const hasFieldVisualization = computed(() => Boolean(activeRealDescriptor.value?.hasFieldVisualization))
const hasWatershedChain = computed(() => Boolean(activeRealDescriptor.value?.hasWatershedChain))

// 水库三维场可视化状态（仅在具备 field-grid.json 的站点且虚拟仿真模式下启用）
const fieldAsset = ref<ReservoirFieldGridAsset | null>(null)
const fieldMode = ref<ReservoirFieldViewMode>('off')
const fieldVariable = ref<ReservoirFieldVariable>('temperature')
const fieldMonth = ref<number>(7)
const fieldLiftM = ref<number>(1800)
const fieldLiftMaxM = ref<number>(3200)
const fieldZExag = ref<number>(9)
const fieldZExagMax = ref<number>(18)
const fieldDepthSliceM = ref<number>(0)
const fieldShowParticles = ref<boolean>(true)
const fieldLongitudinalCut = ref<boolean>(false)
const fieldSavedLiftM = ref<number>(1800)
const fieldActiveProbeId = ref<string | null>('probe-mid')
const fieldProbeReading = ref<FieldProbeReading | null>(null)
const fieldMaxSliceDepthM = computed(() => {
  const asset = fieldAsset.value
  if (!asset) return 100
  const maxD = Math.max(10, Math.round((shellStore.simulation.virtualLevelM ?? defaultSimLevelM.value) - asset.minBedLevelM) - 4)
  return Math.min(160, Math.max(10, Math.floor(maxD / 5) * 5))
})

function toggleFieldLiftToBasin() {
  if (fieldLiftM.value > 0) {
    fieldSavedLiftM.value = fieldLiftM.value
    fieldLiftM.value = 0
  } else {
    fieldLiftM.value = Math.max(400, fieldSavedLiftM.value || fieldAsset.value?.defaults?.liftM || 1800)
  }
}

const fieldModeOptions = [
  { value: 'off', label: '关闭' },
  { value: 'volume', label: '立体场' },
  { value: 'plan', label: '平面场' },
  { value: 'section', label: '纵剖面' },
] as const

const fieldVariableOptions = [
  { value: 'temperature', label: '水温场 (°C)' },
  { value: 'velocity', label: '流速场 (m/s)' },
] as const

const activeFieldConfig = computed<ReservoirFieldConfig>(() => ({
  mode: activeMode.value === 'simulation' && hasFieldVisualization.value ? fieldMode.value : 'off',
  variable: fieldVariable.value,
  month: fieldMonth.value,
  liftM: fieldLiftM.value,
  zExaggeration: fieldZExag.value,
  depthSliceM: fieldDepthSliceM.value,
  waterLevelM: shellStore.simulation.virtualLevelM ?? defaultSimLevelM.value,
  activeProbeId: fieldActiveProbeId.value,
  showFlowParticles: fieldShowParticles.value,
  longitudinalCut: fieldLongitudinalCut.value,
}))

const isFieldActive = computed(() => activeFieldConfig.value.mode !== 'off')

const fieldSeasonLabel = computed(() => {
  const m = fieldMonth.value
  if (m >= 6 && m <= 8) return `${m}月 · 盛夏强温跃层`
  if (m >= 9 && m <= 11) return `${m}月 · 秋季降温翻混合`
  if (m >= 3 && m <= 5) return `${m}月 · 春季表层回暖建层`
  return `${m}月 · 冬季弱分层低温期`
})

const fieldProfileChartOption = computed(() => {
  const reading = fieldProbeReading.value
  if (!reading || !reading.profile.length) return null
  const isTemp = fieldVariable.value === 'temperature'
  const pts = reading.profile
  const xData = pts.map((p) => (isTemp ? p.temperatureC : p.velocityMps))
  const yData = pts.map((p) => p.depthM)
  const lineColor = isTemp ? '#FF8B2E' : '#00E5FF'

  return {
    backgroundColor: 'transparent',
    animation: false,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(6, 19, 34, 0.95)',
      borderColor: 'rgba(0, 229, 255, 0.45)',
      borderWidth: 1,
      textStyle: { color: '#E6F1FF', fontSize: 11 },
      formatter: (params: unknown) => {
        const arr = Array.isArray(params) ? params : [params]
        const item = arr[0] as { dataIndex?: number } | undefined
        const idx = item?.dataIndex ?? 0
        const sample = pts[idx]
        if (!sample) return ''
        return `水深 ${sample.depthM.toFixed(1)} m（高程 ${sample.elevationM.toFixed(1)} m）<br/>水温：${sample.temperatureC.toFixed(2)} °C<br/>流速：${sample.velocityMps.toFixed(3)} m/s`
      },
    },
    grid: { left: 42, right: 20, top: 14, bottom: 24 },
    xAxis: {
      type: 'value',
      name: isTemp ? '°C' : 'm/s',
      nameLocation: 'end',
      nameGap: 4,
      nameTextStyle: { color: '#8EA8C7', fontSize: 9.5 },
      min: isTemp ? 4 : 0,
      max: isTemp ? 24 : 0.6,
      splitNumber: 4,
      axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
      splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
      axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
    },
    yAxis: {
      type: 'value',
      inverse: true,
      min: 0,
      max: Math.ceil(reading.totalDepthM / 10) * 10,
      splitNumber: 4,
      axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
      splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
      axisLabel: { color: '#8EA8C7', fontSize: 9.5, formatter: (v: number) => `-${v}m` },
    },
    series: [
      {
        name: isTemp ? '水温' : '流速',
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: {
          width: 2.5,
          color: isTemp
            ? {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: '#ff521b' },
                  { offset: 0.35, color: '#facc15' },
                  { offset: 0.65, color: '#22d3ee' },
                  { offset: 1, color: '#2563eb' },
                ],
              }
            : lineColor,
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: isTemp
              ? [
                  { offset: 0, color: 'rgba(255, 110, 30, 0.34)' },
                  { offset: 0.5, color: 'rgba(34, 211, 238, 0.16)' },
                  { offset: 1, color: 'rgba(37, 99, 235, 0.10)' },
                ]
              : [
                  { offset: 0, color: 'rgba(0, 229, 255, 0.30)' },
                  { offset: 1, color: 'rgba(0, 110, 210, 0.06)' },
                ],
          },
        },
        markLine:
          isTemp && reading.thermoclineDepthM != null
            ? {
                symbol: 'none',
                silent: true,
                lineStyle: { color: '#00E5FF', type: 'dashed', width: 1.2 },
                label: {
                  position: 'insideEndTop',
                  formatter: `温跃层 ${reading.thermoclineDepthM.toFixed(0)}m`,
                  color: '#7CF3FF',
                  fontSize: 9.5,
                },
                data: [{ yAxis: reading.thermoclineDepthM }],
              }
            : undefined,
        data: pts.map((_, idx) => [xData[idx], yData[idx]]),
      },
    ],
  }
})

const modeMeta: Record<BusinessMode, { label: string; statusLabel: string }> = {
  monitor: { label: '运行监测', statusLabel: '运行监测' },
  video: { label: '视频监控', statusLabel: '视频监控' },
  simulation: { label: '虚拟仿真', statusLabel: '虚拟仿真' },
}

const modeSwitcherOptions: readonly TwinSwitcherOption[] = [
  { value: 'monitor', label: '运行监测', icon: Activity, testId: 'single-mode-monitor' },
  { value: 'video', label: '视频监控', icon: Video, testId: 'single-mode-video' },
  { value: 'simulation', label: '虚拟仿真', icon: Box, testId: 'single-mode-simulation' },
]

const reservoirSelectOptions = computed<readonly TwinSelectOption[]>(() =>
  sites.value.map((site) => ({
    value: site.id,
    label: site.name,
    badge: hasRealDamModel(site.id) ? '1:1 实景' : site.river || site.region || '通用虚拟',
  })),
)

const weatherOptions = [
  { value: 'sunny', label: '晴天' },
  { value: 'overcast', label: '阴天' },
  { value: 'rain', label: '雨天' },
  { value: 'fog', label: '雾天' },
] as const

const cameraViews = [
  { id: 'dam', label: '枢纽', icon: LocateFixed },
  { id: 'reservoir', label: '库区', icon: MapPin },
  { id: 'river', label: '下游', icon: ChevronsRight },
] as const

const basinCameraViews = [
  { id: 'basin', label: '全流域', icon: Globe },
  { id: 'fullReservoir', label: '全库区', icon: Layers },
  { id: 'underwater', label: '水下库盆', icon: Eye },
] as const

const waterModeOptions = [
  { value: 'normal', label: '正常水面' },
  { value: 'translucent', label: '半透明' },
  { value: 'hidden', label: '隐藏水体' },
]

const facilityOrder = new Map(
  [
    'overflow-spillway',
    'sluice-spillway',
    'spillway-tunnels',
    'spillway-chute',
    'gravity-dam',
    'dam-crest',
    'rockfill-slope',
    'stilling-basin',
    'diversion-intake',
    'surge-shaft',
    'powerhouse',
    'switchyard',
    'intake-yintao',
    'intake-tower',
    'chute-1',
    'gate-1',
    'service-house',
    'river-gauge',
    'river-gauge-station',
    'environmental-outlet',
  ].map((id, index) => [id, index]),
)
const facilityIcons = new Map([
  ['service-house', Building2],
  ['powerhouse', Building2],
  ['switchyard', Building2],
  ['river-gauge', Gauge],
  ['river-gauge-station', Gauge],
  ['environmental-outlet', Droplets],
])

const activeGateCount = computed(() => (activeRealDescriptor.value ? activeRealDescriptor.value.gateCount : virtualGateCount))
const visibleGateStates = computed(() =>
  Array.from({ length: activeGateCount.value }, (_, index) => Boolean(gateStates.value[index])),
)
const openGateCount = computed(() => visibleGateStates.value.filter(Boolean).length)

const engineeringSpecs = computed(() => {
  const site = activeSite.value
  if (!site) return []
  const items: { label: string; value: string }[] = []
  if (site.taoheDetail?.specifications.length) {
    for (const spec of site.taoheDetail.specifications.slice(0, 3)) {
      items.push({
        label: spec.label === '正常蓄水位对应库容' ? '对应库容' : spec.label,
        value: spec.value,
      })
    }
  } else {
    const resMeta = apiSummary.value?.reservoir
    if (resMeta?.dam_type) {
      items.push({ label: '坝型', value: resMeta.dam_type })
    } else {
      items.push({ label: '所属流域', value: site.river || '黄河上游' })
    }
    if (resMeta?.regulation_type) {
      items.push({ label: '调节能力', value: resMeta.regulation_type })
    } else {
      items.push({ label: '所在区域', value: site.region || '—' })
    }
    if (resMeta?.total_storage_mm3 != null) {
      items.push({
        label: '总库容',
        value: `${(resMeta.total_storage_mm3 / 100).toFixed(2)} 亿m³`,
      })
    } else {
      items.push({ label: '工程类别', value: site.kind || '水利枢纽' })
    }
  }
  items.push({
    label: '坝址坐标',
    value: `${site.longitude.toFixed(2)}°E, ${site.latitude.toFixed(2)}°N`,
  })
  return items
})

const bathymetryTierBadge = computed(() => activeRealDescriptor.value?.bathymetryBadge ?? null)

const damFacilities = computed(() => {
  const source = activeRealDescriptor.value ? activeRealDescriptor.value.fallbackParts : damParts
  return source
    .map((part) => ({
      ...part,
      icon:
        part.gateIndex !== undefined
          ? PanelTopClose
          : part.id.startsWith('chute-') ||
              part.id === 'spillway-chute' ||
              part.id === 'spillway-tunnels' ||
              part.id === 'sluice-spillway' ||
              part.id === 'overflow-spillway'
            ? Waves
            : facilityIcons.get(part.id) ?? Landmark,
      searchText: [
        part.name,
        part.category,
        part.gateIndex !== undefined ? '闸门 开关' : '',
        part.id.startsWith('chute-') ||
        part.id === 'spillway-chute' ||
        part.id === 'spillway-tunnels' ||
        part.id === 'sluice-spillway' ||
        part.id === 'overflow-spillway'
          ? '溢洪道 泄洪洞 放空洞 冲沙闸 表孔'
          : '',
      ].join(' '),
    }))
    .sort((a, b) => (facilityOrder.get(a.id) ?? source.length) - (facilityOrder.get(b.id) ?? source.length))
})

const matchingDamFacilities = computed(() =>
  damFacilities.value.filter((item) => item.searchText.includes(facilityFilter.value.trim())),
)

function formatLocalDateYmd(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const monitorReferenceDate = computed(() => apiChannels.value[0]?.reference_date ?? formatLocalDateYmd())

const monitorFreshnessSummary = computed(() => {
  const realChs = apiChannels.value.filter(
    (ch) => ch.latest_value != null && (ch.source === 'observed' || ch.source === 'satellite'),
  )
  if (!realChs.length) {
    return {
      tone: 'offline' as const,
      text: '暂无实时接入',
    }
  }
  const hasLiveGround = realChs.some((ch) => ch.source === 'observed' && ch.is_live_today)
  if (hasLiveGround) {
    return {
      tone: 'online' as const,
      text: '今日监测在线',
    }
  }
  const groundChs = realChs.filter((ch) => ch.source === 'observed' && ch.latest_observed_at)
  if (groundChs.length) {
    const latestDate = groundChs
      .map((ch) => (ch.latest_observed_at ?? '').slice(0, 10))
      .sort()
      .at(-1)
    return {
      tone: 'warning' as const,
      text: latestDate ? `已离线 · 历史至 ${latestDate}` : '设备离线 · 历史归档',
    }
  }
  const satChs = realChs.filter((ch) => ch.source === 'satellite' && ch.latest_observed_at)
  const latestSat = satChs
    .map((ch) => (ch.latest_observed_at ?? '').slice(0, 10))
    .sort()
    .at(-1)
  return {
    tone: 'warning' as const,
    text: latestSat ? `实时离线 · 卫星至 ${latestSat}` : '实时离线 · 卫星归档',
  }
})

const monitoringChannels = computed(() => {
  const base = activeSite.value ? getRealReservoirMonitoringChannels(activeSite.value) : []
  if (!apiChannels.value.length) return base
  // 运行监测仅允许接入真实观测通道（地面实测 observed / 卫星测高 satellite），严禁混入 GloFAS 再分析或模型模拟
  const byCode = new Map(
    apiChannels.value
      .filter((ch) => ch.latest_value != null && (ch.source === 'observed' || ch.source === 'satellite'))
      .map((ch) => [ch.channel_code, ch]),
  )
  return base.map((ch) => {
    let matched: MonitoringChannelLatest | undefined
    if (ch.id.endsWith('-ch-level')) {
      matched = byCode.get('level_obs') ?? byCode.get('sat_altimetry_level_m')
    } else if (ch.id.endsWith('-ch-inflow')) {
      matched = byCode.get('maqu_q_obs') ?? byCode.get('inflow_q_obs')
    } else if (ch.id.endsWith('-ch-outflow')) {
      matched = byCode.get('jungong_q_obs') ?? byCode.get('outflow_q_obs')
    }
    if (!matched || matched.latest_value == null) return ch
    const decimals = matched.metric_unit === 'm' ? 1 : 0
    if (matched.source === 'observed') {
      return {
        ...ch,
        readingLabel: `${matched.latest_value.toFixed(decimals)}`,
        status: matched.is_live_today ? ('normal' as const) : ('warning' as const),
        statusLabel: matched.is_live_today ? '实时在线' : '已离线',
      }
    }
    return {
      ...ch,
      readingLabel: `${matched.latest_value.toFixed(decimals)}`,
      status: matched.is_live_today ? ('normal' as const) : ('warning' as const),
      statusLabel: matched.is_live_today ? '卫星在线' : '卫星离线',
    }
  })
})
const monitorChannelColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '测点' },
  { key: 'readingLabel', label: '当前值', width: '54px', align: 'center' },
  { key: 'statusLabel', label: '状态', width: '94px', align: 'center' },
]
const monitorChannelRows = computed(() => monitoringChannels.value.map((ch) => ({ ...ch })))

const monitorKpiLevel = computed(() => {
  const groundCh = apiChannels.value.find(
    (ch) => ch.channel_code === 'level_obs' && ch.source === 'observed' && ch.latest_value != null,
  )
  if (groundCh?.latest_value != null) {
    const dt = groundCh.latest_observed_at ? groundCh.latest_observed_at.slice(0, 10) : ''
    return {
      value: groundCh.latest_value.toFixed(1),
      status: groundCh.is_live_today ? ('normal' as const) : ('warning' as const),
      label: groundCh.is_live_today ? '实时在线' : '已离线',
      dateHint: groundCh.is_live_today ? '今日实时' : dt ? `至 ${dt.slice(2)}` : '历史归档',
      title: groundCh.is_live_today
        ? `坝前库水位站实时在线（${dt}）`
        : `实时设备已离线（今日 ${monitorReferenceDate.value} 未更新），展示数据库历史观测（最近 ${dt}）`,
    }
  }
  const s = apiSummary.value
  if (s?.latest_observed_level_m != null) {
    const dt = s.latest_observed_level_date ?? ''
    const isLive = dt >= monitorReferenceDate.value
    return {
      value: s.latest_observed_level_m.toFixed(1),
      status: isLive ? ('normal' as const) : ('warning' as const),
      label: isLive ? '实时在线' : '已离线',
      dateHint: isLive ? '今日实时' : dt ? `至 ${dt.slice(2)}` : '历史归档',
      title: dt
        ? `实时设备已离线（今日 ${monitorReferenceDate.value} 未更新），展示历史实测归档（最近 ${dt}）`
        : '坝前库水位历史实测',
    }
  }
  const satCh = apiChannels.value.find(
    (ch) => ch.channel_code === 'sat_altimetry_level_m' && ch.source === 'satellite' && ch.latest_value != null,
  )
  if (satCh?.latest_value != null) {
    const dt = satCh.latest_observed_at ? satCh.latest_observed_at.slice(0, 10) : ''
    return {
      value: satCh.latest_value.toFixed(1),
      status: 'warning' as const,
      label: '卫星离线',
      dateHint: dt ? `卫星 ${dt.slice(2, 7)}` : '卫星归档',
      title: `实时水位设备未接入（今日 ${monitorReferenceDate.value} 无实时数据），展示 Res-CN 多星测高历史归档（最近过境 ${dt} · 共 ${satCh.observation_count} 点）`,
    }
  }
  return {
    value: '—',
    status: 'offline' as const,
    label: '未连接',
    dateHint: '',
    title: '实时水位测点未连接',
  }
})

const monitorKpiOutflow = computed(() => {
  const inCh = apiChannels.value.find(
    (ch) =>
      (ch.channel_code === 'maqu_q_obs' || ch.channel_code === 'inflow_q_obs') &&
      ch.source === 'observed' &&
      ch.latest_value != null,
  )
  const outCh = apiChannels.value.find(
    (ch) =>
      (ch.channel_code === 'jungong_q_obs' || ch.channel_code === 'outflow_q_obs') &&
      ch.source === 'observed' &&
      ch.latest_value != null,
  )
  if (inCh?.latest_value != null && outCh?.latest_value != null) {
    const isLive = inCh.is_live_today || outCh.is_live_today
    const dt = (outCh.latest_observed_at ?? inCh.latest_observed_at ?? '').slice(0, 10)
    return {
      fieldLabel: '入/出库',
      value: `${inCh.latest_value.toFixed(0)}/${outCh.latest_value.toFixed(0)}`,
      status: isLive ? ('normal' as const) : ('warning' as const),
      label: isLive ? '实时在线' : '已离线',
      dateHint: isLive ? '今日实时' : dt ? `至 ${dt.slice(2)}` : '历史归档',
      title: isLive
        ? `上游玛曲(近似入库) / 下游军功(近似出库) 实时在线（${dt}）`
        : `实时设备已离线（今日 ${monitorReferenceDate.value} 未更新），展示上下游水文站近似出入库历史实测（最近 ${dt}）`,
    }
  }
  const singleCh = outCh ?? inCh
  if (singleCh?.latest_value != null) {
    const dt = singleCh.latest_observed_at ? singleCh.latest_observed_at.slice(0, 10) : ''
    return {
      fieldLabel: outCh ? '出库流' : '入库流',
      value: singleCh.latest_value.toFixed(0),
      status: singleCh.is_live_today ? ('normal' as const) : ('warning' as const),
      label: singleCh.is_live_today ? '实时在线' : '已离线',
      dateHint: singleCh.is_live_today ? '今日实时' : dt ? `至 ${dt.slice(2)}` : '历史归档',
      title: singleCh.is_live_today
        ? `${singleCh.channel_name}实时在线（${dt}）`
        : `实时设备已离线（今日 ${monitorReferenceDate.value} 未更新），展示历史实测（最近 ${dt}）`,
    }
  }
  return {
    fieldLabel: '实测流量',
    value: '—',
    status: 'offline' as const,
    label: '未连接',
    dateHint: '',
    title: '实时径流测站未连接（开源 GloFAS 径流请在“虚拟仿真”中查看）',
  }
})

const monitorRangeOptions = computed(() => ([
  { value: 'recent', label: '投产期' },
  { value: 'all', label: '全期' },
] as const))

const activeRun = computed<SimulationRunRecord | null>(
  () => apiRuns.value.find((r) => r.run_id === selectedRunId.value) ?? apiRuns.value[0] ?? null,
)

const activeRunMetricBadge = computed(() => {
  const overall = activeRun.value?.metrics_json?.overall
  if (!overall) return ''
  const parts: string[] = []
  if (typeof overall.Q_NSE === 'number') parts.push(`NSE ${overall.Q_NSE.toFixed(3)}`)
  if (typeof overall.H_RMSE_m === 'number') parts.push(`RMSE ${overall.H_RMSE_m.toFixed(2)}m`)
  if (parts.length > 0) return parts.join(' · ')
  if (overall.inflow_source) {
    const ps = typeof overall.peak_shaving_pct === 'number' ? ` · 削峰 ${overall.peak_shaving_pct.toFixed(1)}%` : ''
    return `GloFAS v4 规则推演${ps}`
  }
  return ''
})

const filteredMonitorPoints = computed<SimulationDailyPoint[]>(() => {
  const pts = apiMonitorTimeseries.value?.points ?? apiTimeseries.value?.points ?? []
  if (!pts.length) return []
  if (monitorRangeMode.value === 'all') return pts
  const operational = pts.filter((p) => p.obs_date >= '2024-04-01')
  return operational.length >= 30 ? operational : pts
})

const hasObservedRunoff = computed(() =>
  filteredMonitorPoints.value.some(
    (p) => p.downstream_obs_m3s != null || watershedDailyByDate.value.get(p.obs_date)?.upstream_obs_m3s != null,
  ),
)

const hasLiveGroundRunoff = computed(() =>
  apiChannels.value.some(
    (ch) =>
      (ch.channel_code === 'maqu_q_obs' ||
        ch.channel_code === 'jungong_q_obs' ||
        ch.channel_code === 'inflow_q_obs' ||
        ch.channel_code === 'outflow_q_obs') &&
      ch.source === 'observed' &&
      ch.is_live_today,
  ),
)

const monitorRunoffPanelTitle = computed(() => {
  if (!hasObservedRunoff.value) return '实测径流'
  return hasLiveGroundRunoff.value ? '实时径流' : '历史径流'
})

// 运行监测·径流过程线（严格仅绘制真实地面站观测；无地面站时保持空态“实测径流未连接”，不混入 GloFAS 再分析）
const runoffChartOption = computed(() => {
  const pts = filteredMonitorPoints.value.filter(
    (p) => p.downstream_obs_m3s != null || watershedDailyByDate.value.get(p.obs_date)?.upstream_obs_m3s != null,
  )
  if (!pts.length) return null
  const dates = pts.map((p) => p.obs_date)
  const wsMap = watershedDailyByDate.value
  const hasUpstreamObs = pts.some((p) => wsMap.get(p.obs_date)?.upstream_obs_m3s != null)
  const series: Record<string, unknown>[] = []
  if (hasUpstreamObs) {
    series.push({
      name: '玛曲(近似入库)',
      type: 'line',
      showSymbol: false,
      connectNulls: false,
      lineStyle: { color: '#38F2D2', width: 1.5 },
      itemStyle: { color: '#38F2D2' },
      data: pts.map((p) => {
        const v = wsMap.get(p.obs_date)?.upstream_obs_m3s
        return v != null ? Number(v.toFixed(1)) : null
      }),
    })
  }
  series.push({
    name: '军功(近似出库)',
    type: 'line',
    showSymbol: false,
    connectNulls: false,
    lineStyle: { color: '#F59E0B', width: 1.6 },
    itemStyle: { color: '#F59E0B' },
    areaStyle: {
      color: {
        type: 'linear',
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
          { offset: 0, color: 'rgba(245, 158, 11, 0.22)' },
          { offset: 1, color: 'rgba(245, 158, 11, 0.02)' },
        ],
      },
    },
    data: pts.map((p) => (p.downstream_obs_m3s != null ? Number(p.downstream_obs_m3s.toFixed(1)) : null)),
  })
  return {
    backgroundColor: 'transparent',
    animation: false,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(8, 22, 39, 0.94)',
      borderColor: 'rgba(245, 158, 11, 0.45)',
      borderWidth: 1,
      textStyle: { color: '#E6F1FF', fontSize: 11 },
    },
    legend: {
      top: 0,
      left: 4,
      itemWidth: 10,
      itemHeight: 3,
      itemGap: 8,
      textStyle: { color: '#94ACC9', fontSize: 10 },
    },
    grid: { left: 40, right: 8, top: 24, bottom: 20 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#8EA8C7',
        fontSize: 9.5,
        formatter: (v: string) => v.slice(2, 7),
      },
    },
    yAxis: [
      {
        type: 'value',
        splitNumber: 3,
        splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
        axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
      },
      { show: false },
    ],
    series,
  }
})

// 运行监测·水位（优先展示地面实测归档，无地面站时展示 Res-CN 多星卫星测高水位离散过境点，严禁混入模拟水位）
const observedLevelPoints = computed<SimulationDailyPoint[]>(() =>
  (apiMonitorTimeseries.value?.points ?? apiTimeseries.value?.points ?? []).filter((p) => p.level_obs_m != null),
)

const satLevelPoints = computed(() =>
  (apiSatLevelSeries.value?.points ?? []).filter((p) => p.value != null),
)

const hasLiveGroundLevel = computed(() =>
  apiChannels.value.some((ch) => ch.channel_code === 'level_obs' && ch.source === 'observed' && ch.is_live_today),
)

const monitorLevelPanelTitle = computed(() => {
  if (observedLevelPoints.value.length) return hasLiveGroundLevel.value ? '实时实测水位' : '历史实测水位'
  if (satLevelPoints.value.length) return '卫星历史水位'
  return '实测水位'
})

const observedLevelRangeTag = computed(() => {
  const pts = observedLevelPoints.value
  if (pts.length) {
    const first = pts[0].obs_date.slice(2, 7)
    const last = pts[pts.length - 1].obs_date.slice(2, 7)
    return `${first}~${last} · ${pts.length}天`
  }
  const sPts = satLevelPoints.value
  if (sPts.length) {
    const first = sPts[0].observed_at.slice(2, 7)
    const last = sPts[sPts.length - 1].observed_at.slice(2, 7)
    return `${first}~${last} · ${sPts.length}点`
  }
  return ''
})

const levelChartOption = computed(() => {
  const pts = observedLevelPoints.value
  if (!pts.length) {
    const sPts = satLevelPoints.value
    if (!sPts.length) return null
    const dates = sPts.map((p) => p.observed_at.slice(0, 10))
    return {
      backgroundColor: 'transparent',
      animation: false,
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: 'rgba(8, 22, 39, 0.94)',
        borderColor: 'rgba(167, 139, 250, 0.5)',
        borderWidth: 1,
        textStyle: { color: '#E6F1FF', fontSize: 11 },
      },
      legend: {
        top: 0,
        left: 4,
        itemWidth: 10,
        itemHeight: 3,
        itemGap: 8,
        textStyle: { color: '#94ACC9', fontSize: 10 },
      },
      grid: { left: 42, right: 8, top: 24, bottom: 20 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#8EA8C7',
          fontSize: 9.5,
          formatter: (v: string) => v.slice(2, 7),
        },
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitNumber: 3,
        splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
        axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
      },
      series: [
        {
          name: 'Res-CN 多星测高',
          type: 'line',
          showSymbol: true,
          symbolSize: 3.5,
          connectNulls: false,
          lineStyle: { color: '#A78BFA', width: 1.3 },
          itemStyle: { color: '#C4B5FD' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(167, 139, 250, 0.24)' },
                { offset: 1, color: 'rgba(167, 139, 250, 0.02)' },
              ],
            },
          },
          data: sPts.map((p) => Number((p.value as number).toFixed(2))),
        },
      ],
    }
  }
  const dates = pts.map((p) => p.obs_date)
  return {
    backgroundColor: 'transparent',
    animation: false,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(8, 22, 39, 0.94)',
      borderColor: 'rgba(0, 216, 255, 0.42)',
      borderWidth: 1,
      textStyle: { color: '#E6F1FF', fontSize: 11 },
    },
    legend: {
      top: 0,
      left: 4,
      itemWidth: 10,
      itemHeight: 3,
      itemGap: 8,
      textStyle: { color: '#94ACC9', fontSize: 10 },
    },
    grid: { left: 42, right: 8, top: 24, bottom: 20 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#8EA8C7',
        fontSize: 9.5,
        formatter: (v: string) => v.slice(2, 7),
      },
    },
    yAxis: {
      type: 'value',
      scale: true,
      splitNumber: 3,
      splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
      axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
    },
    series: [
      {
        name: '坝前实测水位',
        type: 'line',
        showSymbol: false,
        connectNulls: false,
        lineStyle: { color: '#00D8FF', width: 1.7 },
        itemStyle: { color: '#00D8FF' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(0, 216, 255, 0.24)' },
              { offset: 1, color: 'rgba(0, 216, 255, 0.02)' },
            ],
          },
        },
        data: pts.map((p) => Number((p.level_obs_m as number).toFixed(2))),
      },
    ],
  }
})

const baselinePlaybackPoints = computed<SimulationDailyPoint[]>(() => {
  const pts = apiTimeseries.value?.points ?? []
  if (!pts.length) return []
  const start = simStartDate.value
  const end = simEndDate.value
  if (start || end) {
    const sliced = pts.filter((p) => (!start || p.obs_date >= start) && (!end || p.obs_date <= end))
    if (sliced.length) return sliced
  }
  const op = pts.filter((p) => p.obs_date >= '2024-04-01')
  return op.length >= 30 ? op : pts
})

const simPlaybackPoints = computed<SimulationDailyPoint[]>(() => {
  if (isCustomScenario.value && apiScenario.value?.points.length) {
    return apiScenario.value.points
  }
  return baselinePlaybackPoints.value
})

const scenarioMetricsBadge = computed(() => {
  const s = apiScenario.value?.summary
  if (!isCustomScenario.value || !s) return ''
  if (s.overtop_guard_days > 0) {
    return `削峰 ${s.peak_shaving_pct.toFixed(0)}% · 峰 ${Math.round(s.peak_outflow_m3s)} · ${s.max_level_m.toFixed(1)}m · 防漫顶${s.overtop_guard_days}天`
  }
  return `削峰 ${s.peak_shaving_pct.toFixed(1)}% · 峰值 ${Math.round(s.peak_outflow_m3s)} m³/s · 最高 ${s.max_level_m.toFixed(1)}m`
})

const simProgressMax = computed(() => Math.max(0, simPlaybackPoints.value.length - 1))

const simCurrentIdx = computed(() => {
  const len = simPlaybackPoints.value.length
  if (!len) return 0
  if (simCursorIdx.value >= 0 && simCursorIdx.value < len) return simCursorIdx.value
  return len - 1
})

const simProgressPct = computed(() =>
  simProgressMax.value > 0 ? Math.round((simCurrentIdx.value / simProgressMax.value) * 1000) / 10 : 0,
)

const activeSimPoint = computed<SimulationDailyPoint | null>(() => {
  const pts = simPlaybackPoints.value
  if (!pts.length) return null
  return pts[simCurrentIdx.value] ?? pts[pts.length - 1]
})

const activeWatershedDay = computed<WatershedDailyPoint | null>(() => {
  const dt = activeSimPoint.value?.obs_date
  if (dt && watershedDailyByDate.value.has(dt)) {
    return watershedDailyByDate.value.get(dt) ?? null
  }
  return apiWatershedDaily.value[apiWatershedDaily.value.length - 1] ?? null
})

const activeWatershedChainState = computed<WatershedChainLiveValues>(() => {
  const show =
    activeMode.value === 'simulation' &&
    hasWatershedChain.value &&
    watershedChainActive.value &&
    !isFieldActive.value
  const day = activeWatershedDay.value
  const simPt = activeSimPoint.value
  return {
    visible: show,
    obsDate: day?.obs_date ?? simPt?.obs_date ?? null,
    subbasinQ: activeDaySubbasinQ.value,
    upstreamObsM3s: day?.upstream_obs_m3s ?? null,
    lateralToReservoirM3s: day?.lateral_to_reservoir_m3s ?? null,
    downstreamObsM3s: simPt?.downstream_obs_m3s ?? day?.downstream_obs_m3s ?? null,
    waterLevelM: shellStore.simulation.virtualLevelM ?? defaultSimLevelM.value,
  }
})

// 虚拟仿真·右侧水文过程线（水位对比 / 径流对比 / 34子流域产汇流 + 推演日期游标同步）
const simHydroChartOption = computed(() => {
  const pts = simPlaybackPoints.value
  if (!pts.length) return null
  const dates = pts.map((p) => p.obs_date)
  const curDate = !simIsManualLevel.value ? activeSimPoint.value?.obs_date : undefined
  const manualLevel = simIsManualLevel.value ? (shellStore.simulation.virtualLevelM ?? defaultSimLevelM.value) : null

  const cursorMarkLine = curDate
    ? {
        symbol: ['none', 'none'],
        silent: true,
        animation: false,
        lineStyle: { color: '#7CF3FF', width: 1.4, type: 'dashed' },
        label: { show: false },
        data: [{ xAxis: curDate }],
      }
    : undefined

  if (simChartTab.value === 'level') {
    const markData: Record<string, unknown>[] = []
    if (curDate) markData.push({ xAxis: curDate })
    if (manualLevel != null) {
      markData.push({
        yAxis: manualLevel,
        lineStyle: { color: '#38F2D2', width: 1.3, type: 'dashed' },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: `情景 ${manualLevel.toFixed(1)}m`,
          color: '#7CF3FF',
          fontSize: 9.5,
        },
      })
    }
    return {
      backgroundColor: 'transparent',
      animation: false,
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: 'rgba(8, 22, 39, 0.94)',
        borderColor: 'rgba(0, 216, 255, 0.42)',
        borderWidth: 1,
        textStyle: { color: '#E6F1FF', fontSize: 11 },
      },
      legend: {
        top: 0,
        left: 4,
        itemWidth: 10,
        itemHeight: 3,
        itemGap: 8,
        textStyle: { color: '#94ACC9', fontSize: 10 },
      },
      grid: { left: 42, right: 8, top: 24, bottom: 20 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#8EA8C7',
          fontSize: 9.5,
          formatter: (v: string) => v.slice(2, 7),
        },
      },
      yAxis: [
        {
          type: 'value',
          scale: true,
          splitNumber: 3,
          splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
          axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
        },
        { show: false },
      ],
      series: [
        {
          name: isCustomScenario.value ? '推演水位' : '模拟水位',
          type: 'line',
          showSymbol: false,
          connectNulls: false,
          lineStyle: { color: '#00D8FF', width: 1.7 },
          itemStyle: { color: '#00D8FF' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(0, 216, 255, 0.22)' },
                { offset: 1, color: 'rgba(0, 216, 255, 0.02)' },
              ],
            },
          },
          markLine: markData.length
            ? {
                symbol: ['none', 'none'],
                silent: true,
                animation: false,
                lineStyle: { color: '#7CF3FF', width: 1.4, type: 'dashed' },
                label: { show: false },
                data: markData,
              }
            : undefined,
          data: pts.map((p) => (p.level_sim_m != null ? Number(p.level_sim_m.toFixed(2)) : null)),
        },
        ...(isCustomScenario.value && baselinePlaybackPoints.value.length === pts.length
          ? [
              {
                name: '基准水位',
                type: 'line',
                showSymbol: false,
                connectNulls: false,
                lineStyle: { color: 'rgba(148, 172, 201, 0.7)', width: 1.2, type: 'dashed' },
                itemStyle: { color: '#94ACC9' },
                data: baselinePlaybackPoints.value.map((p) =>
                  p.level_sim_m != null ? Number(p.level_sim_m.toFixed(2)) : null,
                ),
              },
            ]
          : []),
        ...(pts.some((p) => p.level_obs_m != null)
          ? [
              {
                name: '实测水位',
                type: 'line',
                showSymbol: false,
                connectNulls: false,
                lineStyle: { color: '#F59E0B', width: 1.4 },
                itemStyle: { color: '#F59E0B' },
                data: pts.map((p) => (p.level_obs_m != null ? Number(p.level_obs_m.toFixed(2)) : null)),
              },
            ]
          : []),
      ],
    }
  }

  if (simChartTab.value === 'watershed' && hasWatershedDaily.value) {
    const wsMap = watershedDailyByDate.value
    const precipVals = dates.map((d) => {
      const v = wsMap.get(d)?.precip_mmday
      return v != null ? Number(v.toFixed(2)) : null
    })
    const snowVals = dates.map((d) => {
      const v = wsMap.get(d)?.snowmelt_mmday
      return v != null ? Number(v.toFixed(2)) : null
    })
    const lateralVals = dates.map((d) => {
      const v = wsMap.get(d)?.lateral_to_reservoir_m3s
      return v != null ? Number(v.toFixed(1)) : null
    })
    return {
      backgroundColor: 'transparent',
      animation: false,
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: 'rgba(8, 22, 39, 0.94)',
        borderColor: 'rgba(56, 242, 210, 0.48)',
        borderWidth: 1,
        textStyle: { color: '#E6F1FF', fontSize: 11 },
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 9,
        itemHeight: 3,
        itemGap: 7,
        textStyle: { color: '#94ACC9', fontSize: 9.5 },
      },
      grid: { left: 34, right: 38, top: 30, bottom: 20 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#8EA8C7',
          fontSize: 9.5,
          formatter: (v: string) => v.slice(2, 7),
        },
      },
      yAxis: [
        {
          type: 'value',
          name: 'mm/d',
          nameGap: 6,
          nameTextStyle: { color: '#8EA8C7', fontSize: 8.5 },
          splitNumber: 3,
          splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
          axisLabel: { color: '#8EA8C7', fontSize: 9 },
        },
        {
          type: 'value',
          name: 'm³/s',
          nameGap: 6,
          nameTextStyle: { color: '#38F2D2', fontSize: 8.5 },
          splitNumber: 3,
          splitLine: { show: false },
          axisLabel: { color: '#38F2D2', fontSize: 9 },
        },
      ],
      series: [
        {
          name: 'ERA5降水',
          type: 'bar',
          yAxisIndex: 0,
          barMaxWidth: 3,
          itemStyle: { color: 'rgba(56, 189, 248, 0.65)' },
          data: precipVals,
        },
        {
          name: 'HBV融雪',
          type: 'line',
          yAxisIndex: 0,
          showSymbol: false,
          lineStyle: { color: '#E2E8F0', width: 1.2 },
          itemStyle: { color: '#E2E8F0' },
          data: snowVals,
        },
        {
          name: '34子流域产流',
          type: 'line',
          yAxisIndex: 1,
          showSymbol: false,
          lineStyle: { color: '#38F2D2', width: 1.6 },
          itemStyle: { color: '#38F2D2' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(56, 242, 210, 0.24)' },
                { offset: 1, color: 'rgba(56, 242, 210, 0.02)' },
              ],
            },
          },
          markLine: cursorMarkLine,
          data: lateralVals,
        },
      ],
    }
  }

  const wsMap = watershedDailyByDate.value
  const isOpenSourceRun = activeRun.value?.model_code === 'SOP-G4'
  const isMaerdangRun = !isOpenSourceRun && (reservoirId.value === 'maerdang' || pts.some((p) => p.downstream_obs_m3s != null))
  const hasMaquObs = isMaerdangRun && pts.some((p) => wsMap.get(p.obs_date)?.upstream_obs_m3s != null)
  const runoffSeries: Record<string, unknown>[] = [
    {
      name: isCustomScenario.value ? '入库预测' : isMaerdangRun ? '入库模拟' : '入库(GloFAS)',
      type: 'line',
      showSymbol: false,
      connectNulls: false,
      lineStyle: { color: '#00D8FF', width: 1.5 },
      itemStyle: { color: '#00D8FF' },
      markLine: cursorMarkLine,
      data: pts.map((p) => (p.inflow_eff_m3s != null ? Number(p.inflow_eff_m3s.toFixed(1)) : null)),
    },
    {
      name: isCustomScenario.value ? '调度出库' : isMaerdangRun ? '出库模拟' : '规则出库',
      type: 'line',
      showSymbol: false,
      connectNulls: false,
      lineStyle: { color: '#38BDF8', width: 1.3, type: 'dashed' },
      itemStyle: { color: '#38BDF8' },
      data: pts.map((p) => (p.outflow_total_m3s != null ? Number(p.outflow_total_m3s.toFixed(1)) : null)),
    },
    ...(isMaerdangRun
      ? [
          {
            name: isCustomScenario.value ? '军功演进' : '军功实测',
            type: 'line',
            showSymbol: false,
            connectNulls: false,
            lineStyle: { color: '#F59E0B', width: 1.3 },
            itemStyle: { color: '#F59E0B' },
            data: pts.map((p) => {
              const v = isCustomScenario.value ? p.downstream_sim_m3s : p.downstream_obs_m3s
              return v != null ? Number(v.toFixed(1)) : null
            }),
          },
        ]
      : []),
  ]
  if (!isCustomScenario.value && hasMaquObs) {
    runoffSeries.push({
      name: '玛曲实测',
      type: 'line',
      showSymbol: false,
      connectNulls: false,
      lineStyle: { color: '#38F2D2', width: 1.2 },
      itemStyle: { color: '#38F2D2' },
      data: pts.map((p) => {
        const v = wsMap.get(p.obs_date)?.upstream_obs_m3s
        return v != null ? Number(v.toFixed(1)) : null
      }),
    })
  }

  return {
    backgroundColor: 'transparent',
    animation: false,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(8, 22, 39, 0.94)',
      borderColor: 'rgba(0, 216, 255, 0.42)',
      borderWidth: 1,
      textStyle: { color: '#E6F1FF', fontSize: 11 },
    },
    legend: {
      top: 0,
      left: 'center',
      itemWidth: 8,
      itemHeight: 3,
      itemGap: 6,
      textStyle: { color: '#94ACC9', fontSize: 9.5 },
    },
    grid: { left: 40, right: 8, top: 26, bottom: 20 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#8EA8C7',
        fontSize: 9.5,
        formatter: (v: string) => v.slice(2, 7),
      },
    },
    yAxis: [
      {
        type: 'value',
        splitNumber: 3,
        splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
        axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
      },
      { show: false },
    ],
    series: runoffSeries,
  }
})

const liveHavEstimate = computed(() => {
  const pts = apiHav.value?.points
  if (!pts?.length) return null
  const level = shellStore.simulation.virtualLevelM ?? defaultSimLevelM.value
  return interpolateHavLocal(
    pts,
    level,
    apiSummary.value?.reservoir.dead_storage_mm3,
    apiSummary.value?.reservoir.total_storage_mm3,
  )
})

const snapshotSelectOptions = computed<readonly TwinSelectOption[]>(() =>
  apiSnapshots.value.map((snap) => ({
    value: snap.snapshot_id,
    label: snap.title,
    badge: `${snap.water_level_m.toFixed(1)}m`,
  })),
)

const reservoirCameras = computed(() => (activeSite.value ? getRealReservoirCameras(activeSite.value) : []))
const videoGroupOptions = [
  { value: 'all', label: '全部' },
  { value: 'dam', label: '大坝' },
  { value: 'spillway', label: '泄洪' },
  { value: 'intake', label: '引水' },
  { value: 'powerhouse', label: '厂房' },
]
const videoPresentationOptions: { value: VideoPresentationKind; label: string }[] = [
  { value: 'float', label: '悬浮窗' },
  { value: 'grid-2x2', label: '2×2 宫格' },
  { value: 'grid-3x2', label: '3×2 宫格' },
]
const cameraColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '监控点位' },
  { key: 'groupLabel', label: '区域', width: '64px', align: 'center' },
  { key: 'statusLabel', label: '状态', width: '72px', align: 'center' },
]
const filteredCameras = computed(() => {
  const kw = shellStore.videoSearch.trim().toLowerCase()
  const grp = shellStore.videoGroupFilter
  return reservoirCameras.value
    .filter((cam) => {
      if (grp !== 'all' && cam.group !== grp) return false
      if (!kw) return true
      return cam.name.toLowerCase().includes(kw) || cam.groupLabel.toLowerCase().includes(kw)
    })
    .map((cam) => ({ ...cam }))
})
const selectedCamera = computed(() => {
  const list = reservoirCameras.value
  if (!list.length) return null
  return list.find((c) => c.id === shellStore.selectedCameraId) ?? list[0]
})

const gridTiles = computed(() => {
  const count = shellStore.videoPresentation === 'grid-3x2' ? 6 : 4
  return Array.from({ length: count }, (_, idx) => ({
    slotIndex: idx + 1,
    cam: reservoirCameras.value[idx] ?? null,
  }))
})

const showVideoFloat = computed(
  () =>
    Boolean(activeSite.value) &&
    activeMode.value === 'video' &&
    shellStore.videoPresentation === 'float' &&
    Boolean(selectedCamera.value),
)

// 暂隐藏底部仿真时间轴，相关逻辑先注释保留，需要时可恢复
// const showBottomTimeline = computed(() => Boolean(activeSite.value) && activeMode.value === 'simulation')
const showBottomTimeline = false

const defaultSimLevelM = computed(() => activeRealDescriptor.value?.defaultSimLevelM ?? 2100.0)
const simLevelMinM = computed(() => {
  const lower = activeRun.value?.storage_bounds_json?.H_lower_m
  if (typeof lower === 'number' && Number.isFinite(lower)) {
    return Math.floor(lower * 2) / 2
  }
  return activeRealDescriptor.value?.simLevelMinM ?? 2060.0
})
const simLevelMaxM = computed(() => {
  const upper = activeRun.value?.storage_bounds_json?.H_upper_m
  if (typeof upper === 'number' && Number.isFinite(upper)) {
    return Math.ceil(upper * 2) / 2
  }
  return activeRealDescriptor.value?.simLevelMaxM ?? 2120.0
})
const waterLevelOffsetM = computed(() => {
  if (!hasBasinExtension.value || activeMode.value !== 'simulation') return 0
  const cur = shellStore.simulation.virtualLevelM ?? defaultSimLevelM.value
  return Number((cur - defaultSimLevelM.value).toFixed(2))
})

function toStatusKind(val: unknown): 'normal' | 'warning' | 'danger' | 'unknown' | 'offline' | 'demo' {
  if (val === 'normal' || val === 'warning' || val === 'danger' || val === 'offline' || val === 'demo') return val
  return 'unknown'
}

function stopSimReplayTimer() {
  if (simReplayTimer !== null) {
    clearInterval(simReplayTimer)
    simReplayTimer = null
  }
}

function applySimulationDayPoint(pt: SimulationDailyPoint) {
  if (pt.level_sim_m != null && Number.isFinite(pt.level_sim_m)) {
    shellStore.simulation.virtualLevelM = Number(pt.level_sim_m.toFixed(1))
  }
  const spillFlow = (pt.outflow_gate_m3s ?? 0) + (pt.outflow_spill_m3s ?? 0)
  const totalFlow = pt.outflow_total_m3s ?? 0
  const count = activeGateCount.value
  let openNum = 0
  if (reservoirId.value === 'maerdang') {
    if (spillFlow > 160 || totalFlow > 1100) openNum = Math.min(count, 3)
    else if (spillFlow > 45 || totalFlow > 750) openNum = Math.min(count, 2)
    else if (spillFlow > 10 || totalFlow > 500) openNum = Math.min(count, 1)
  } else {
    const refPeak = Math.max(180, siteBaselinePeakFlow.value)
    if (spillFlow > Math.max(25, refPeak * 0.22) || totalFlow > refPeak * 0.78) openNum = Math.min(count, 3)
    else if (spillFlow > Math.max(10, refPeak * 0.1) || totalFlow > refPeak * 0.58) openNum = Math.min(count, 2)
    else if (spillFlow > 3 || totalFlow > refPeak * 0.4) openNum = Math.min(count, 1)
  }
  gateStates.value = Array.from({ length: Math.max(virtualGateCount, count) }, (_, idx) => idx < openNum)
}

function startSimReplayInterval() {
  stopSimReplayTimer()
  const intervalMs = Math.max(55, Math.round(240 / simSpeedMultiplier.value))
  simReplayTimer = setInterval(() => {
    const list = simPlaybackPoints.value
    if (!list.length || !shellStore.simulation.playing) {
      stopSimReplayTimer()
      return
    }
    simCursorIdx.value = (simCursorIdx.value + 1) % list.length
    applySimulationDayPoint(list[simCursorIdx.value])
  }, intervalMs)
}

function handleSimProgressScrub(event: Event) {
  const target = event.target as HTMLInputElement | null
  if (!target) return
  const pts = simPlaybackPoints.value
  if (!pts.length) return
  const idx = Math.max(0, Math.min(pts.length - 1, Number(target.value)))
  simIsManualLevel.value = false
  simCursorIdx.value = idx
  applySimulationDayPoint(pts[idx])
}

function handleManualLevelChange(nextLevel: number) {
  stopSimReplayTimer()
  shellStore.simulation.playing = false
  simIsManualLevel.value = true
  shellStore.simulation.virtualLevelM = nextLevel
}

function cycleSimSpeed() {
  simSpeedMultiplier.value = simSpeedMultiplier.value === 1 ? 2 : simSpeedMultiplier.value === 2 ? 4 : 1
  if (shellStore.simulation.playing) {
    startSimReplayInterval()
  }
}

watch(
  () => shellStore.simulation.playing,
  (playing) => {
    stopSimReplayTimer()
    if (!playing) return
    const pts = simPlaybackPoints.value
    if (!pts.length) return
    simIsManualLevel.value = false
    if (simCursorIdx.value < 0 || simCursorIdx.value >= pts.length - 1) {
      // 从有连续实测对比的时段或运营初期起步
      const firstObsIdx = pts.findIndex((p) => p.level_obs_m != null)
      simCursorIdx.value = firstObsIdx >= 0 ? Math.max(0, firstObsIdx - 30) : 0
    }
    applySimulationDayPoint(pts[simCursorIdx.value])
    startSimReplayInterval()
  },
)

watch(
  catalogRetry,
  async (_, __, cleanup) => {
    const task = new AbortController()
    cleanup(() => task.abort())
    catalogState.value = 'loading'
    try {
      const data = await fetchBasinCatalog(task.signal)
      if (task.signal.aborted) return
      sites.value = data.facilities
      catalogState.value = 'ready'
    } catch {
      if (!task.signal.aborted) catalogState.value = 'error'
    }
  },
  { immediate: true },
)

watch(
  [reservoirId, activeSite],
  ([nextId, site], _, cleanup) => {
    stopSimReplayTimer()
    selectedPartId.value = null
    facilityFilter.value = ''
    cameraRequest.value = { view: 'dam' }
    const siteDesc = getRealSceneDescriptor(nextId)
    gateStates.value = new Array<boolean>(Math.max(virtualGateCount, siteDesc?.gateCount ?? virtualGateCount)).fill(false)
    weather.value = 'sunny'
    waterMode.value = 'normal'
    shellStore.resetReservoirContext(nextId)
    shellStore.simulation.virtualLevelM = siteDesc?.defaultSimLevelM ?? 2100.0
    if (site) {
      const cams = getRealReservoirCameras(site)
      shellStore.selectedCameraId = cams[0]?.id ?? null
    }

    apiSummary.value = null
    apiHav.value = null
    apiRuns.value = []
    selectedRunId.value = null
    apiTimeseries.value = null
    apiMonitorTimeseries.value = null
    apiChannels.value = []
    apiSatLevelSeries.value = null
    apiSnapshots.value = []
    apiWatershedSummary.value = null
    apiWatershedDaily.value = []
    watershedChainActive.value = false
    activeDaySubbasinQ.value = null
    watershedDayCache.clear()
    simCursorIdx.value = -1
    simIsManualLevel.value = false
    simChartTab.value = 'level'
    simSpeedMultiplier.value = 1
    scenarioInflowScale.value = 1.0
    scenarioTargetOffsetM.value = 0.0
    scenarioMaxReleaseM3s.value = null
    simStartDate.value = ''
    simEndDate.value = ''
    simDateError.value = ''
    simScenarioForced.value = false
    apiScenario.value = null
    scenarioRunning.value = false
    scenarioAbort?.abort()
    scenarioAbort = null
    fieldAsset.value = null
    fieldMode.value = DEFAULT_FIELD_CONFIG.mode
    fieldVariable.value = DEFAULT_FIELD_CONFIG.variable
    fieldMonth.value = DEFAULT_FIELD_CONFIG.month
    fieldLiftM.value = DEFAULT_FIELD_CONFIG.liftM
    fieldZExag.value = DEFAULT_FIELD_CONFIG.zExaggeration
    fieldDepthSliceM.value = DEFAULT_FIELD_CONFIG.depthSliceM
    fieldShowParticles.value = true
    fieldLongitudinalCut.value = false
    fieldActiveProbeId.value = DEFAULT_FIELD_CONFIG.activeProbeId
    fieldProbeReading.value = null

    if (!nextId) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    void (async () => {
      const [summary, hav, runs, channels, snaps, wsSummary, wsDaily] = await Promise.all([
        fetchReservoirSummary(nextId, controller.signal),
        fetchReservoirHav(nextId, controller.signal),
        fetchSiteSimulationRuns(nextId, controller.signal),
        fetchSiteMonitoringChannels(nextId, controller.signal),
        fetchSiteSnapshots(nextId, controller.signal),
        fetchWatershedSummary(nextId, controller.signal),
        fetchWatershedDaily(nextId, undefined, controller.signal),
      ])
      if (controller.signal.aborted) return
      apiSummary.value = summary
      apiHav.value = hav
      apiRuns.value = runs
      apiChannels.value = channels
      apiSnapshots.value = snaps
      apiWatershedSummary.value = wsSummary
      apiWatershedDaily.value = wsDaily?.points ?? []
      if (snaps.length > 0) {
        shellStore.simulation.initialSnapshotId = snaps[0].snapshot_id
      }
      if (runs.length > 0) {
        selectedRunId.value = runs.find((r) => r.is_default)?.run_id ?? runs[0].run_id
      }

      // 运行监测仅按需加载真实观测中的卫星测高水位（Res-CN）；GloFAS 再分析归属虚拟仿真
      const hasSatChannel = channels.some((ch) => ch.channel_code === 'sat_altimetry_level_m')
      if (hasSatChannel) {
        const satSeries = await fetchMonitoringSeries(nextId, 'sat_altimetry_level_m', undefined, controller.signal)
        if (!controller.signal.aborted) {
          apiSatLevelSeries.value = satSeries
        }
      }
    })()
  },
  { immediate: true },
)

watch(
  selectedRunId,
  (runId, _, cleanup) => {
    stopSimReplayTimer()
    shellStore.simulation.playing = false
    simCursorIdx.value = -1
    simIsManualLevel.value = false
    apiScenario.value = null
    simDateError.value = ''
    if (!runId) {
      apiTimeseries.value = null
      simStartDate.value = ''
      simEndDate.value = ''
      return
    }
    const run = apiRuns.value.find((r) => r.run_id === runId) ?? null
    if (run) {
      if (!simStartDate.value || simStartDate.value < run.start_date || simStartDate.value > run.end_date) {
        simStartDate.value = resolveDefaultDateWindow(run).start
      }
      if (!simEndDate.value || simEndDate.value > run.end_date || simEndDate.value < simStartDate.value) {
        simEndDate.value = resolveDefaultDateWindow(run).end
      }
    }
    const controller = new AbortController()
    cleanup(() => controller.abort())
    void (async () => {
      const ts = await fetchSimulationTimeseries(runId, undefined, controller.signal)
      if (controller.signal.aborted) return
      apiTimeseries.value = ts
      if (run?.is_default || !apiMonitorTimeseries.value) {
        apiMonitorTimeseries.value = ts
      }
      if (isCustomScenario.value) {
        void executeOnlineScenario(simScenarioForced.value)
      } else if (ts?.points.length) {
        const sliced = baselinePlaybackPoints.value
        if (sliced.length) {
          applySimulationDayPoint(sliced[sliced.length - 1])
        }
      }
    })()
  },
)

watch(activeMode, (nextMode, prevMode) => {
  if (prevMode === 'simulation' && nextMode !== 'simulation') {
    shellStore.stopSimulationAndResetVisual()
    fieldMode.value = 'off'
    watershedChainActive.value = false
  }
  if (prevMode === 'video' && nextMode !== 'video') {
    shellStore.videoPlaying = false
  }
})

watch(fieldMode, (nextField) => {
  if (nextField !== 'off') {
    watershedChainActive.value = false
  }
})

watch(
  [watershedChainActive, () => activeWatershedDay.value?.obs_date, reservoirId, activeMode],
  ([active, obsDate, siteId, mode], _, cleanup) => {
    if (!active || mode !== 'simulation' || !obsDate || !siteId) return
    const cached = watershedDayCache.get(obsDate)
    if (cached) {
      activeDaySubbasinQ.value = cached
      return
    }
    const controller = new AbortController()
    cleanup(() => controller.abort())
    void fetchWatershedDaySnapshot(siteId, obsDate, controller.signal).then((snap) => {
      if (controller.signal.aborted || !snap?.subbasin_q_json) return
      watershedDayCache.set(obsDate, snap.subbasin_q_json)
      activeDaySubbasinQ.value = snap.subbasin_q_json
    })
  },
)

function toggleWatershedChain() {
  if (!hasWatershedChain.value) return
  const next = !watershedChainActive.value
  watershedChainActive.value = next
  if (next) {
    fieldMode.value = 'off'
    if (hasWatershedDaily.value && simChartTab.value === 'level') {
      simChartTab.value = 'watershed'
    }
  }
}

let narrowScreen: MediaQueryList | undefined
function syncCompact() {
  compact.value = narrowScreen?.matches ?? false
  if (compact.value) {
    shellStore.reservoirLeftCollapsed = true
    shellStore.reservoirRightCollapsed = true
  }
}

onMounted(() => {
  narrowScreen = matchMedia('(max-width: 1050px)')
  narrowScreen.addEventListener('change', syncCompact)
  syncCompact()
})

onBeforeUnmount(() => {
  stopSimReplayTimer()
  narrowScreen?.removeEventListener('change', syncCompact)
  shellStore.stopSimulationAndResetVisual()
  shellStore.videoPlaying = false
})

function switchRouteQuery(change: Record<string, string | undefined>) {
  void router.push({
    name: 'reservoir-twin',
    params: { reservoirId: reservoirId.value },
    query: {
      ...route.query,
      ...change,
    },
  })
}

function setMode(nextVal: string) {
  const mode = normalizeSingleMode(nextVal)
  if (mode === activeMode.value) return
  switchRouteQuery({ mode })
}

function handleSwitchReservoir(nextVal: string | number | null) {
  if (!nextVal) return
  const nextId = String(nextVal)
  if (nextId === reservoirId.value) return
  void router.push({
    name: 'reservoir-twin',
    params: { reservoirId: nextId },
    query: {
      mode: activeMode.value,
      fromEngine: fromOverviewEngine.value === '3d' ? '3d' : undefined,
    },
  })
}

function backToOverview() {
  void router.push({
    name: 'basin-overview',
    query: {
      facility: activeSite.value?.id || undefined,
      engine: fromOverviewEngine.value === '3d' ? '3d' : undefined,
    },
  })
}

function selectPart(id: string | null) {
  selectedPartId.value = id
}

function locatePart(part: DamPart) {
  const registeredView = activeRealDescriptor.value?.partCameraView[part.id]
  const view: DamCamera =
    registeredView ??
    (part.id === 'river-gauge-station' ||
    part.id === 'river-gauge' ||
    part.id === 'environmental-outlet' ||
    part.id === 'powerhouse' ||
    part.id === 'stilling-basin' ||
    part.id === 'spillway-tunnels'
      ? 'river'
      : part.id === 'intake-tower' || part.id === 'intake-yintao' || part.id === 'diversion-intake' || part.id === 'upstream-face'
        ? 'reservoir'
        : 'dam')
  selectedPartId.value = part.id
  cameraRequest.value = { view, partId: part.id }
}

function setCamera(view: DamCamera) {
  if (fieldMode.value !== 'off') fieldMode.value = 'off'
  if (view === 'underwater' && waterMode.value === 'normal') {
    waterMode.value = 'translucent'
  }
  cameraRequest.value = { view }
}

function handleFieldReady(asset: ReservoirFieldGridAsset) {
  fieldAsset.value = asset
  fieldLiftM.value = asset.defaults?.liftM ?? 1800
  fieldSavedLiftM.value = fieldLiftM.value
  fieldLiftMaxM.value = asset.defaults?.liftMaxM ?? 3200
  fieldZExag.value = Math.max(asset.defaults?.zExaggeration ?? 9, 8)
  fieldZExagMax.value = Math.max(asset.defaults?.zExagMax ?? 18, 18)
  if (asset.probes.length) {
    fieldActiveProbeId.value = asset.probes[Math.min(1, asset.probes.length - 1)].id
  }
}

function handleFieldProbe(reading: FieldProbeReading | null) {
  fieldProbeReading.value = reading
  if (reading) fieldActiveProbeId.value = reading.id
}

function toggleGate(index: number) {
  gateStates.value = Array.from({ length: Math.max(gateStates.value.length, activeGateCount.value) }, (_, i) =>
    i === index ? !gateStates.value[i] : Boolean(gateStates.value[i]),
  )
}

function closeAllGates() {
  gateStates.value = new Array<boolean>(Math.max(virtualGateCount, activeGateCount.value)).fill(false)
}

async function executeOnlineScenario(forceRun = false) {
  const siteId = reservoirId.value
  if (!siteId || !apiRuns.value.length) return
  if (simStartDate.value && simEndDate.value && simStartDate.value > simEndDate.value) {
    simDateError.value = '开始日期不能晚于结束日期'
    return
  }
  simDateError.value = ''
  if (forceRun) {
    simScenarioForced.value = true
  }
  scenarioAbort?.abort()
  if (!isCustomScenario.value && !forceRun) {
    apiScenario.value = null
    scenarioRunning.value = false
    const pt = activeSimPoint.value
    if (pt && !simIsManualLevel.value) applySimulationDayPoint(pt)
    return
  }
  const ctrl = new AbortController()
  scenarioAbort = ctrl
  scenarioRunning.value = true
  try {
    const res = await runRegulationScenario(
      siteId,
      {
        base_run_id: selectedRunId.value,
        start_date: simStartDate.value || null,
        end_date: simEndDate.value || null,
        inflow_scale: scenarioInflowScale.value,
        target_level_offset_m: scenarioTargetOffsetM.value,
        max_release_m3s: scenarioMaxReleaseM3s.value,
      },
      ctrl.signal,
    )
    if (ctrl.signal.aborted || !res) return
    apiScenario.value = res
    simIsManualLevel.value = false
    if (res.points.length) {
      const idx =
        simCursorIdx.value >= 0 && simCursorIdx.value < res.points.length
          ? simCursorIdx.value
          : Math.round((res.points.length - 1) * 0.72)
      simCursorIdx.value = idx
      applySimulationDayPoint(res.points[idx])
    }
  } finally {
    if (!ctrl.signal.aborted) {
      scenarioRunning.value = false
    }
  }
}

function handleRunSelect(event: Event) {
  const nextRunId = (event.target as HTMLSelectElement).value
  if (!nextRunId || nextRunId === selectedRunId.value) return
  selectedRunId.value = nextRunId
}

function handleSimStartDateChange(event: Event) {
  simStartDate.value = (event.target as HTMLInputElement).value
  simDateError.value =
    simStartDate.value && simEndDate.value && simStartDate.value > simEndDate.value
      ? '开始日期不能晚于结束日期'
      : ''
  if (!simDateError.value) {
    simCursorIdx.value = -1
    if (isCustomScenario.value) {
      void executeOnlineScenario(simScenarioForced.value)
    } else if (baselinePlaybackPoints.value.length) {
      applySimulationDayPoint(baselinePlaybackPoints.value[baselinePlaybackPoints.value.length - 1])
    }
  }
}

function handleSimEndDateChange(event: Event) {
  simEndDate.value = (event.target as HTMLInputElement).value
  simDateError.value =
    simStartDate.value && simEndDate.value && simStartDate.value > simEndDate.value
      ? '开始日期不能晚于结束日期'
      : ''
  if (!simDateError.value) {
    simCursorIdx.value = -1
    if (isCustomScenario.value) {
      void executeOnlineScenario(simScenarioForced.value)
    } else if (baselinePlaybackPoints.value.length) {
      applySimulationDayPoint(baselinePlaybackPoints.value[baselinePlaybackPoints.value.length - 1])
    }
  }
}

function applyScenarioPreset(inflow: number, offset: number, cap: number | null) {
  scenarioInflowScale.value = inflow
  scenarioTargetOffsetM.value = offset
  scenarioMaxReleaseM3s.value = cap
  if (Math.abs(inflow - 1.0) < 0.01 && Math.abs(offset) < 0.1 && cap === null) {
    simScenarioForced.value = false
  }
  void executeOnlineScenario()
}

function handleInflowScaleSelect(event: Event) {
  const val = Number((event.target as HTMLSelectElement).value)
  if (!Number.isFinite(val)) return
  scenarioInflowScale.value = val
  void executeOnlineScenario()
}

function handleTargetOffsetSelect(event: Event) {
  const val = Number((event.target as HTMLSelectElement).value)
  if (!Number.isFinite(val)) return
  scenarioTargetOffsetM.value = val
  void executeOnlineScenario()
}

function handleMaxReleaseSelect(event: Event) {
  const raw = (event.target as HTMLSelectElement).value
  scenarioMaxReleaseM3s.value = raw === '' ? null : Number(raw)
  void executeOnlineScenario()
}

function handleSimReset() {
  stopSimReplayTimer()
  scenarioAbort?.abort()
  scenarioInflowScale.value = 1.0
  scenarioTargetOffsetM.value = 0.0
  scenarioMaxReleaseM3s.value = null
  simScenarioForced.value = false
  simDateError.value = ''
  const defWin = resolveDefaultDateWindow(activeRun.value)
  simStartDate.value = defWin.start
  simEndDate.value = defWin.end
  apiScenario.value = null
  scenarioRunning.value = false
  simCursorIdx.value = -1
  simIsManualLevel.value = false
  closeAllGates()
  weather.value = 'sunny'
  waterMode.value = 'normal'
  cameraRequest.value = { view: 'dam' }
  shellStore.resetSimulationParams()
  shellStore.simulation.virtualLevelM = defaultSimLevelM.value
}

async function handleCreateSnapshot() {
  if (!activeSite.value || snapshotSaving.value) return
  snapshotSaving.value = true
  try {
    const level = shellStore.simulation.virtualLevelM ?? defaultSimLevelM.value
    const saved = await createSiteSnapshot(activeSite.value.id, {
      run_id: selectedRunId.value,
      sim_date: activeSimPoint.value?.obs_date ?? null,
      water_level_m: level,
      gate_states: [...visibleGateStates.value],
      weather: weather.value,
      water_mode: waterMode.value,
      camera_view: cameraRequest.value.view,
    })
    if (saved) {
      apiSnapshots.value = [saved, ...apiSnapshots.value]
      shellStore.simulation.initialSnapshotId = saved.snapshot_id
      shellStore.simulation.snapshotCreatedAt = saved.created_at
    } else {
      shellStore.createSimulationSnapshot(activeSite.value.id)
    }
  } finally {
    snapshotSaving.value = false
  }
}

function handleRestoreSnapshot(nextVal: string | number | null) {
  if (!nextVal) return
  const snap = apiSnapshots.value.find((s) => s.snapshot_id === String(nextVal))
  if (!snap) return
  stopSimReplayTimer()
  shellStore.simulation.playing = false
  shellStore.simulation.initialSnapshotId = snap.snapshot_id
  shellStore.simulation.virtualLevelM = snap.water_level_m
  if (snap.gate_states_json.length) {
    gateStates.value = Array.from(
      { length: Math.max(virtualGateCount, activeGateCount.value) },
      (_, idx) => Boolean(snap.gate_states_json[idx]),
    )
  }
  if (snap.weather === 'sunny' || snap.weather === 'overcast' || snap.weather === 'rain' || snap.weather === 'fog') {
    weather.value = snap.weather
  }
  if (snap.water_mode === 'normal' || snap.water_mode === 'translucent' || snap.water_mode === 'hidden') {
    waterMode.value = snap.water_mode
  }
  setCamera(snap.camera_view as DamCamera)
}

function onMonitorChannelSelect(key: string | number) {
  const ch = monitoringChannels.value.find((item) => item.id === String(key))
  if (!ch?.partId || activeScene.value !== 'engineering') return
  const part = damFacilities.value.find((p) => p.id === ch.partId)
  if (part) locatePart(part)
}

function onCameraSelect(key: string | number) {
  const cam = reservoirCameras.value.find((c) => c.id === String(key))
  if (!cam) return
  shellStore.selectedCameraId = cam.id
  if (activeScene.value === 'engineering' && damReady.value) {
    if (cam.partId) {
      selectedPartId.value = cam.partId
      cameraRequest.value = { view: cam.cameraView, partId: cam.partId }
    } else {
      cameraRequest.value = { view: cam.cameraView }
    }
  }
}
</script>

<template>
  <TwinStyleScope
    theme="industrial-hud"
    family="industrial-hud"
    density="comfortable"
    class="single-scope-root"
  >
    <TwinLayout
      template="L04"
      entrance
      v-model:left-collapsed="shellStore.reservoirLeftCollapsed"
      v-model:right-collapsed="shellStore.reservoirRightCollapsed"
      :show-left="Boolean(activeSite)"
      :show-right="Boolean(activeSite)"
      :show-timeline="showBottomTimeline"
    >
      <template #header>
        <TwinHeader
          :title="compact ? '水库流域' : '水库流域数字孪生系统'"
          :subtitle="
            activeSite
              ? `${activeSite.name} · ${modeMeta[activeMode].label} · ${isRealDemActive ? '1:1 实景大坝' : '通用虚拟场景'}`
              : catalogState === 'loading'
                ? '加载中'
                : '未找到目标水库'
          "
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          :compact="compact"
          :status="activeSite ? (activeMode === 'simulation' ? 'demo' : 'unknown') : 'danger'"
          :status-label="activeSite ? modeMeta[activeMode].statusLabel : '异常'"
          :class="{ 'single-header--weather': Boolean(activeSite && !compact) }"
        >
          <template #left>
            <TwinButton variant="wireframe" size="sm" data-testid="single-back-overview" @click="backToOverview">
              <template #icon><ArrowLeft :size="13" aria-hidden="true" /></template>
              返回流域
            </TwinButton>
            <div v-if="activeSite && !compact" class="header-select-wrap">
              <TwinSelect
                :model-value="activeSite.id"
                :options="reservoirSelectOptions"
                size="small"
                aria-label="切换单体水库"
                data-testid="single-reservoir-switcher"
                @update:model-value="handleSwitchReservoir"
              />
            </div>
          </template>
          <template v-if="activeSite && !compact" #right>
            <TwinPanel title="库区天气" variant="overlay" frame-style="P04" hide-header :padded="false" data-testid="single-header-weather">
              <BasinWeather :longitude="activeSite.longitude" :latitude="activeSite.latitude" :location-name="activeSite.name" compact />
            </TwinPanel>
          </template>
        </TwinHeader>
      </template>

      <template #scene>
        <div v-if="catalogState === 'ready' && !activeSite" class="invalid-id-shell" data-testid="invalid-reservoir-state">
          <TwinPanel title="未找到目标水库" variant="highlight" class="invalid-id-card">
            <template #icon><AlertTriangle :size="16" color="#F59E0B" aria-hidden="true" /></template>
            <p class="scope-note">目标水库 <code class="twin-tabular">{{ reservoirId }}</code> 不在当前名录中。</p>
            <TwinButton variant="armor" data-testid="invalid-recover-btn" @click="backToOverview">
              <template #icon><ArrowLeft :size="14" aria-hidden="true" /></template>
              返回流域总览
            </TwinButton>
          </TwinPanel>
        </div>

        <UnifiedSceneHost
          v-else
          ref="sceneHostRef"
          :engine="activeHostEngine"
          :view-mode="activeScene"
          :sites="sites"
          :active-site="activeSite ?? undefined"
          :active-id="reservoirId"
          :catalog-ready="catalogState === 'ready'"
          :show-network="true"
          :show-enclosed="false"
          :dam-title="activeSite ? activeSite.name + (isRealDemActive ? ' · 1:1 实景大坝' : ' · 通用虚拟场景') : undefined"
          :selected-part-id="selectedPartId"
          :gate-states="visibleGateStates"
          :weather="weather"
          :camera-request="cameraRequest"
          :water-mode="waterMode"
          :water-level-offset-m="waterLevelOffsetM"
          :field-config="activeFieldConfig"
          :watershed-chain-state="activeWatershedChainState"
          :left-rail-open="!shellStore.reservoirLeftCollapsed"
          :right-rail-open="!shellStore.reservoirRightCollapsed"
          :real-dem-model="isRealDemActive"
          :show-terrain-notice="false"
          @state-change="sceneState = $event"
          @select-site="handleSwitchReservoir"
          @dam-ready="damReady = $event"
          @part-select="selectPart($event?.id ?? null)"
          @field-ready="handleFieldReady"
          @field-probe="handleFieldProbe"
        />
      </template>

      <template v-if="activeSite" #scene-overlay>
        <div
          v-if="activeMode === 'simulation'"
          class="sim-visual-banner"
          data-testid="single-sim-visual-badge"
          role="status"
        >
          <span class="sim-visual-banner__tag">
            {{ isFieldActive ? '三维水动力场' : activeWatershedChainState.visible ? '全链条孪生' : '虚拟仿真' }}
          </span>
          <span v-if="isFieldActive">
            {{ fieldVariable === 'temperature' ? '水温分层场' : '流速分布场' }} · {{ fieldSeasonLabel }}
          </span>
          <span v-else-if="activeWatershedChainState.visible" class="twin-tabular">
            玛曲→34子流域→玛尔挡→军功 · {{ activeWatershedDay?.obs_date ?? '全期' }}
          </span>
          <span v-else>已开启闸门 {{ openGateCount }}/{{ activeGateCount }}</span>
        </div>

        <div
          v-if="activeWatershedChainState.visible"
          class="ws-chain-legend"
          data-testid="single-watershed-chain-legend"
        >
          <div class="ws-chain-legend__flow twin-tabular">
            <div class="ws-chain-node">
              <span>玛曲实测</span>
              <strong>{{ activeWatershedDay?.upstream_obs_m3s != null ? `${activeWatershedDay.upstream_obs_m3s.toFixed(0)}` : '—' }} <small>m³/s</small></strong>
            </div>
            <span class="ws-chain-arrow">→</span>
            <div class="ws-chain-node ws-chain-node--accent">
              <span>34子流域产流</span>
              <strong>+{{ activeWatershedDay?.lateral_to_reservoir_m3s != null ? `${activeWatershedDay.lateral_to_reservoir_m3s.toFixed(1)}` : '—' }} <small>m³/s</small></strong>
            </div>
            <span class="ws-chain-arrow">→</span>
            <div class="ws-chain-node">
              <span>军功实测</span>
              <strong>{{ activeWatershedChainState.downstreamObsM3s != null ? `${activeWatershedChainState.downstreamObsM3s.toFixed(0)}` : '—' }} <small>m³/s</small></strong>
            </div>
          </div>
          <div class="ws-chain-legend__meta twin-tabular">
            <span>ERA5降水 {{ activeWatershedDay?.precip_mmday != null ? activeWatershedDay.precip_mmday.toFixed(1) : '—' }} mm/d</span>
            <span>HBV融雪 {{ activeWatershedDay?.snowmelt_mmday != null ? activeWatershedDay.snowmelt_mmday.toFixed(2) : '—' }} mm/d</span>
            <span>积雪 {{ activeWatershedDay?.snow_storage_mm != null ? activeWatershedDay.snow_storage_mm.toFixed(1) : '—' }} mm</span>
          </div>
          <div class="ws-chain-legend__ramp" />
          <div class="ws-chain-legend__ticks twin-tabular">
            <span>产流模数 0</span><span>1.5</span><span>3.0</span><span>5.0+ mm/d</span>
          </div>
        </div>

        <div
          v-if="isFieldActive"
          class="field-legend-bar"
          data-testid="single-field-legend"
        >
          <div class="field-legend-bar__head">
            <span>{{ fieldVariable === 'temperature' ? '水体温度 (°C)' : '断面流速 (m/s)' }}</span>
            <span class="field-legend-bar__flow-key">───► 流向</span>
          </div>
          <div
            class="field-legend-bar__ramp"
            :class="fieldVariable === 'temperature' ? 'field-legend-bar__ramp--temp' : 'field-legend-bar__ramp--vel'"
          />
          <div class="field-legend-bar__ticks twin-tabular">
            <template v-if="fieldVariable === 'temperature'">
              <span>4°C</span><span>9°C</span><span>13°C</span><span>17°C</span><span>22°C</span>
            </template>
            <template v-else>
              <span>0.00</span><span>0.09</span><span>0.18</span><span>0.27</span><span>0.36 m/s</span>
            </template>
          </div>
        </div>

        <div
          v-if="activeMode === 'video' && (shellStore.videoPresentation === 'grid-2x2' || shellStore.videoPresentation === 'grid-3x2')"
          class="video-grid-overlay"
          data-testid="single-video-grid-overlay"
        >
          <div class="video-grid-overlay__bar">
            <span class="video-grid-overlay__title">
              {{ shellStore.videoPresentation === 'grid-2x2' ? '2×2 四宫格' : '3×2 六宫格' }}
            </span>
            <TwinButton
              size="sm"
              variant="wireframe"
              data-testid="single-video-back-float"
              @click="shellStore.videoPresentation = 'float'"
            >
              切回悬浮窗
            </TwinButton>
          </div>
          <div
            class="video-grid-overlay__cells"
            :class="shellStore.videoPresentation === 'grid-3x2' ? 'video-grid-overlay__cells--3x2' : 'video-grid-overlay__cells--2x2'"
          >
            <TwinPanel
              v-for="tile in gridTiles"
              :key="tile.slotIndex"
              :title="tile.cam ? tile.cam.name : `画面槽位 #0${tile.slotIndex}`"
              :subtitle="tile.cam ? tile.cam.groupLabel : undefined"
              variant="standard"
            >
              <div class="video-grid-tile-body">
                <Video :size="18" :color="tile.cam ? '#00D8FF' : '#7D95B8'" aria-hidden="true" />
                <span>{{ tile.cam ? '未接入视频流' : '待配置' }}</span>
              </div>
            </TwinPanel>
          </div>
        </div>
      </template>

      <template v-if="showVideoFloat && selectedCamera" #video-float>
        <TwinPanel
          :title="selectedCamera.name"
          :subtitle="selectedCamera.groupLabel"
          variant="highlight"
          data-testid="single-video-float-player"
        >
          <template #extra>
            <TwinStatusTag :status="selectedCamera.status" :label="selectedCamera.statusLabel" compact />
          </template>
          <div class="video-placeholder-frame" :class="{ 'video-placeholder-frame--active': shellStore.videoPlaying }">
            <Video :size="22" color="#00D8FF" aria-hidden="true" />
            <strong>{{ shellStore.videoPlaying ? '等待视频流信号' : '未接入视频流' }}</strong>
            <span class="scope-note">{{ selectedCamera.note }}</span>
          </div>
          <div class="video-player-actions">
            <TwinButton
              size="sm"
              :variant="shellStore.videoPlaying ? 'wireframe' : 'chamfer'"
              data-testid="single-video-play-toggle"
              @click="shellStore.videoPlaying = !shellStore.videoPlaying"
            >
              <template #icon>
                <Pause v-if="shellStore.videoPlaying" :size="13" />
                <Play v-else :size="13" />
              </template>
              {{ shellStore.videoPlaying ? '暂停' : '连接画面' }}
            </TwinButton>
            <span class="scope-note twin-tabular">{{ selectedCamera.resolutionLabel }}</span>
          </div>
        </TwinPanel>
      </template>

      <!-- A02 Left Rail (Zero Outer Scrollbar) -->
      <template v-if="activeSite" #left>
        <div :key="activeMode" class="mode-content twin-mode-enter">
          <!-- MODE 1 LEFT: MONITOR -->
          <template v-if="activeMode === 'monitor'">
            <TwinPanel
              title="工程概况"
              :subtitle="[activeSite.region, activeSite.river].filter(Boolean).join(' · ')"
              frame-style="P04"
              variant="highlight"
              class="panel-fixed"
            >
              <div class="kpi-strip">
                <div class="kpi-cell" :title="monitorKpiLevel.title">
                  <div class="kpi-cell__head">
                    <span>库水位</span>
                    <TwinStatusTag :status="monitorKpiLevel.status" :label="monitorKpiLevel.label" compact />
                  </div>
                  <div class="kpi-cell__val twin-tabular">{{ monitorKpiLevel.value }} <small>m</small></div>
                  <div v-if="monitorKpiLevel.dateHint" class="kpi-cell__sub twin-tabular">{{ monitorKpiLevel.dateHint }}</div>
                </div>
                <div class="kpi-cell" :title="monitorKpiOutflow.title">
                  <div class="kpi-cell__head">
                    <span>{{ monitorKpiOutflow.fieldLabel }}</span>
                    <TwinStatusTag :status="monitorKpiOutflow.status" :label="monitorKpiOutflow.label" compact />
                  </div>
                  <div class="kpi-cell__val twin-tabular">{{ monitorKpiOutflow.value }} <small>m³/s</small></div>
                  <div v-if="monitorKpiOutflow.dateHint" class="kpi-cell__sub twin-tabular">{{ monitorKpiOutflow.dateHint }}</div>
                </div>
              </div>
              <dl class="spec-grid">
                <div v-for="spec in engineeringSpecs" :key="spec.label" class="spec-item">
                  <dt>{{ spec.label }}</dt>
                  <dd class="twin-tabular">{{ spec.value }}</dd>
                </div>
                <div v-if="bathymetryTierBadge" class="spec-item spec-item--wide" data-testid="single-bathymetry-tier">
                  <dt>水下地形</dt>
                  <dd class="twin-tabular">{{ bathymetryTierBadge }}</dd>
                </div>
              </dl>
            </TwinPanel>

            <TwinPanel
              title="枢纽构筑物"
              frame-style="P04"
              class="panel-fill"
              data-testid="single-monitor-facilities"
            >
              <template #extra>
                <TwinButton
                  size="sm"
                  variant="wireframe"
                  :disabled="!damReady"
                  title="复位大坝全景视角"
                  data-testid="single-monitor-reset-cam"
                  @click="setCamera('dam')"
                >
                  <template #icon><RotateCcw :size="12" aria-hidden="true" /></template>
                  复位
                </TwinButton>
              </template>
              <label class="hud-search-wrap">
                <Search :size="14" class="search-icon" aria-hidden="true" />
                <span class="sr-only">搜索本库构筑物</span>
                <input v-model="facilityFilter" class="hud-search-input twin-focus-ring" placeholder="搜索构筑物…" />
              </label>
              <div class="facility-list twin-scroll">
                <TwinButton
                  v-for="item in matchingDamFacilities"
                  :key="item.id"
                  variant="wireframe"
                  size="sm"
                  block
                  :selected="selectedPartId === item.id"
                  :aria-pressed="selectedPartId === item.id"
                  :disabled="!damReady"
                  @click="locatePart(item)"
                >
                  <template #icon><component :is="item.icon" :size="15" aria-hidden="true" /></template>
                  <span>{{ item.name }}</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </TwinButton>
              </div>
            </TwinPanel>
          </template>

          <!-- MODE 2 LEFT: VIDEO -->
          <template v-else-if="activeMode === 'video'">
            <TwinPanel
              title="监控点位"
              variant="highlight"
              frame-style="P04"
              class="panel-fixed"
              data-testid="single-video-directory"
            >
              <template #extra>
                <TwinButton
                  size="sm"
                  variant="wireframe"
                  :disabled="!damReady"
                  title="复位大坝全景视角"
                  @click="setCamera('dam')"
                >
                  <template #icon><RotateCcw :size="12" aria-hidden="true" /></template>
                  复位
                </TwinButton>
              </template>
              <div class="search-stack">
                <div class="hud-search-wrap">
                  <Search :size="13" class="search-icon" aria-hidden="true" />
                  <input
                    v-model="shellStore.videoSearch"
                    type="text"
                    class="hud-search-input twin-focus-ring"
                    placeholder="筛选点位或区域…"
                    aria-label="筛选摄像头列表"
                  />
                  <button
                    v-if="shellStore.videoSearch"
                    type="button"
                    class="search-clear"
                    aria-label="清空筛选"
                    @click="shellStore.videoSearch = ''"
                  >
                    <X :size="12" />
                  </button>
                </div>

                <div class="seg-full">
                  <TwinSegmented
                    v-model="shellStore.videoGroupFilter"
                    :options="videoGroupOptions"
                    size="sm"
                    aria-label="摄像头分区筛选"
                  />
                </div>

                <TwinTable
                  :columns="cameraColumns"
                  :rows="filteredCameras"
                  row-key="id"
                  variant="segmented"
                  :selected-key="selectedCamera?.id ?? null"
                  max-height="calc(100vh - 240px)"
                  empty-text="暂无匹配点位"
                  data-testid="single-video-table"
                  @select="onCameraSelect"
                >
                  <template #cell-statusLabel="{ row }">
                    <TwinStatusTag :status="toStatusKind(row.status)" :label="String(row.statusLabel)" compact />
                  </template>
                </TwinTable>
              </div>
            </TwinPanel>
          </template>

          <!-- MODE 3 LEFT: SIMULATION -->
          <template v-else>
            <TwinPanel
              title="场景控制"
              variant="highlight"
              frame-style="P04"
              class="panel-fixed"
              data-testid="single-sim-scene-panel"
            >
              <div class="sim-section-label">观察视角</div>
              <div class="sim-camera-grid" role="group" aria-label="观察视角">
                <TwinButton
                  v-for="view in cameraViews"
                  :key="view.id"
                  size="sm"
                  variant="wireframe"
                  block
                  :data-testid="`single-camera-${view.id}`"
                  :selected="cameraRequest.view === view.id"
                  :disabled="!damReady"
                  @click="setCamera(view.id)"
                >
                  <template #icon><component :is="view.icon" :size="13" aria-hidden="true" /></template>
                  {{ view.label }}
                </TwinButton>
                <TwinButton size="sm" variant="wireframe" block :disabled="!damReady" @click="setCamera(cameraRequest.view)">
                  <template #icon><RotateCcw :size="13" aria-hidden="true" /></template>
                  复位
                </TwinButton>
              </div>

              <template v-if="hasBasinExtension">
                <div class="sim-basin-grid" role="group" aria-label="流域多尺度视角">
                  <TwinButton
                    v-for="view in basinCameraViews"
                    :key="view.id"
                    size="sm"
                    variant="wireframe"
                    block
                    :data-testid="`single-camera-${view.id}`"
                    :selected="cameraRequest.view === view.id"
                    :disabled="!damReady"
                    @click="setCamera(view.id)"
                  >
                    <template #icon><component :is="view.icon" :size="13" aria-hidden="true" /></template>
                    {{ view.label }}
                  </TwinButton>
                </div>

                <div class="sim-section-label">{{ isFieldActive ? '水体模式' : '水体与气象' }}</div>
                <div class="sim-water-mode-row seg-full">
                  <TwinSegmented
                    :model-value="waterMode"
                    :options="waterModeOptions"
                    size="sm"
                    aria-label="库区水体显示模式"
                    data-testid="single-water-mode"
                    @update:model-value="(v) => { waterMode = v as ReservoirWaterMode }"
                  />
                </div>
              </template>

              <div v-if="!isFieldActive" class="sim-weather-grid" role="group" aria-label="模拟天气">
                <TwinButton
                  v-for="opt in weatherOptions"
                  :key="opt.value"
                  size="sm"
                  variant="wireframe"
                  block
                  :data-testid="`single-weather-${opt.value}`"
                  :selected="weather === opt.value"
                  :aria-pressed="weather === opt.value"
                  :disabled="!damReady"
                  @click="weather = opt.value"
                >
                  {{ opt.label }}
                </TwinButton>
              </div>

              <div v-if="hasFieldVisualization" class="field-mode-row">
                <div class="sim-section-label">水库三维场可视化</div>
                <div class="seg-full">
                  <TwinSegmented
                    :model-value="fieldMode"
                    :options="fieldModeOptions"
                    size="sm"
                    aria-label="水库三维场可视化模式"
                    data-testid="single-field-mode"
                    @update:model-value="(v) => { fieldMode = v as ReservoirFieldViewMode }"
                  />
                </div>
              </div>

              <div v-if="hasWatershedChain" class="ws-chain-toggle-row">
                <TwinButton
                  size="sm"
                  :variant="watershedChainActive ? 'armor' : 'wireframe'"
                  block
                  :selected="watershedChainActive"
                  :aria-pressed="watershedChainActive"
                  :disabled="!damReady"
                  data-testid="single-watershed-chain-toggle"
                  @click="toggleWatershedChain"
                >
                  <template #icon><Globe :size="13" aria-hidden="true" /></template>
                  {{ watershedChainActive ? '关闭 34 子流域产汇流热力' : '全流域产汇流链条（34子流域）' }}
                </TwinButton>
              </div>

              <TwinDivider style-id="D01" />

              <div class="sim-snapshot-row" data-testid="single-sim-isolation-banner">
                <div v-if="snapshotSelectOptions.length > 0" class="sim-snapshot-select-wrap">
                  <TwinSelect
                    :model-value="shellStore.simulation.initialSnapshotId"
                    :options="snapshotSelectOptions"
                    size="small"
                    aria-label="恢复已保存仿真快照"
                    data-testid="single-sim-snapshot-select"
                    @update:model-value="handleRestoreSnapshot"
                  />
                </div>
                <TwinButton
                  size="sm"
                  variant="chamfer"
                  :block="snapshotSelectOptions.length === 0"
                  :disabled="snapshotSaving"
                  data-testid="single-sim-snapshot-btn"
                  @click="handleCreateSnapshot"
                >
                  {{ snapshotSaving ? '保存中…' : snapshotSelectOptions.length > 0 ? '保存快照' : '保存当前情景快照' }}
                </TwinButton>
              </div>
            </TwinPanel>

            <TwinPanel
              v-if="isFieldActive"
              title="三维场调控"
              frame-style="P04"
              class="panel-fixed"
              data-testid="single-field-control-panel"
            >
              <div class="seg-full">
                <TwinSegmented
                  :model-value="fieldVariable"
                  :options="fieldVariableOptions"
                  size="sm"
                  aria-label="三维物理场变量"
                  data-testid="single-field-variable"
                  @update:model-value="(v) => { fieldVariable = v as ReservoirFieldVariable }"
                />
              </div>
              <div class="field-toggles-row">
                <TwinButton
                  size="sm"
                  variant="wireframe"
                  block
                  :selected="fieldShowParticles"
                  :aria-pressed="fieldShowParticles"
                  data-testid="single-field-particles-toggle"
                  @click="fieldShowParticles = !fieldShowParticles"
                >
                  流场粒子 {{ fieldShowParticles ? '开' : '关' }}
                </TwinButton>
                <TwinButton
                  v-if="fieldMode === 'volume'"
                  size="sm"
                  variant="wireframe"
                  block
                  :selected="fieldLongitudinalCut"
                  :aria-pressed="fieldLongitudinalCut"
                  data-testid="single-field-cut-toggle"
                  @click="fieldLongitudinalCut = !fieldLongitudinalCut"
                >
                  纵向剖切 {{ fieldLongitudinalCut ? '开' : '关' }}
                </TwinButton>
                <TwinButton
                  v-if="fieldMode === 'volume'"
                  size="sm"
                  variant="wireframe"
                  block
                  :selected="fieldLiftM === 0"
                  data-testid="single-field-drop-basin"
                  @click="toggleFieldLiftToBasin"
                >
                  {{ fieldLiftM === 0 ? '悬浮展开' : '落回库盆' }}
                </TwinButton>
              </div>
              <div class="field-sliders-stack">
                <TwinSlider
                  :model-value="fieldMonth"
                  label="季节月份"
                  unit="月"
                  :min="1"
                  :max="12"
                  :step="1"
                  data-testid="single-field-month"
                  @update:model-value="(v) => { fieldMonth = v }"
                />
                <TwinSlider
                  v-if="fieldMode === 'volume'"
                  :model-value="fieldLiftM"
                  label="悬浮高度"
                  unit="m"
                  :min="0"
                  :max="fieldLiftMaxM"
                  :step="100"
                  data-testid="single-field-lift"
                  @update:model-value="(v) => { fieldLiftM = v }"
                />
                <TwinSlider
                  v-if="fieldMode === 'volume' || fieldMode === 'section'"
                  :model-value="fieldZExag"
                  label="地形夸大"
                  unit="×"
                  :min="1"
                  :max="fieldZExagMax"
                  :step="1"
                  data-testid="single-field-zexag"
                  @update:model-value="(v) => { fieldZExag = v }"
                />
                <TwinSlider
                  v-if="fieldMode === 'volume' || fieldMode === 'plan'"
                  :model-value="fieldDepthSliceM"
                  label="切片水深"
                  unit="m"
                  :min="0"
                  :max="fieldMaxSliceDepthM"
                  :step="5"
                  data-testid="single-field-depth"
                  @update:model-value="(v) => { fieldDepthSliceM = v }"
                />
              </div>
              <div v-if="fieldAsset?.probes.length" class="field-probes-row">
                <TwinButton
                  v-for="pr in fieldAsset.probes"
                  :key="pr.id"
                  size="sm"
                  variant="wireframe"
                  block
                  :selected="fieldActiveProbeId === pr.id"
                  :data-testid="`single-field-probe-${pr.id}`"
                  @click="fieldActiveProbeId = pr.id"
                >
                  {{ pr.label.replace('断面', '') }}
                </TwinButton>
              </div>
            </TwinPanel>

            <TwinPanel
              v-else
              title="闸门控制"
              frame-style="P04"
              class="panel-fixed"
              data-testid="single-sim-gate-panel"
            >
              <div
                class="sim-gate-grid"
                :class="activeGateCount === 3 || activeGateCount === 5 ? 'sim-gate-grid--3' : 'sim-gate-grid--2'"
                role="group"
                aria-label="逐孔启闭"
              >
                <TwinButton
                  v-for="(open, index) in visibleGateStates"
                  :key="index"
                  size="sm"
                  variant="wireframe"
                  block
                  :data-testid="`single-gate-${index + 1}`"
                  :aria-label="`${index + 1} 号闸门`"
                  :aria-pressed="open"
                  :selected="open"
                  :disabled="!damReady"
                  @click="toggleGate(index)"
                >
                  <span>{{ index + 1 }}号闸</span>
                  <small :class="{ 'gate-open': open }">{{ open ? '开' : '关' }}</small>
                </TwinButton>
                <TwinButton
                  v-if="activeGateCount === 5"
                  size="sm"
                  variant="wireframe"
                  tone="warning"
                  block
                  :disabled="!damReady || !visibleGateStates.some(Boolean)"
                  @click="closeAllGates"
                >
                  全关
                </TwinButton>
              </div>
              <TwinButton
                v-if="activeGateCount !== 5"
                size="sm"
                variant="wireframe"
                block
                style="margin-top: 6px"
                :disabled="!damReady || !visibleGateStates.some(Boolean)"
                @click="closeAllGates"
              >
                全关
              </TwinButton>
            </TwinPanel>
          </template>
        </div>
      </template>

      <!-- A02 Right Rail (Zero Outer Scrollbar) -->
      <template v-if="activeSite" #right>
        <TwinPanel
          title="业务模式"
          variant="highlight"
          frame-style="P04"
          class="mode-panel-card panel-fixed"
        >
          <TwinModuleSwitcher
            :model-value="activeMode"
            :options="modeSwitcherOptions"
            variant="tabs"
            size="sm"
            aria-label="单库业务模式切换"
            data-testid="single-mode-switcher"
            @update:model-value="setMode"
          />
        </TwinPanel>

        <div :key="activeMode" class="mode-content twin-mode-enter">
          <!-- MODE 1 RIGHT: MONITOR (STRICTLY OBSERVED OR UNCONNECTED) -->
          <template v-if="activeMode === 'monitor'">
            <TwinPanel title="监测通道" frame-style="P04" class="panel-fixed">
              <div
                class="monitor-freshness-bar twin-tabular"
                :class="`monitor-freshness-bar--${monitorFreshnessSummary.tone}`"
                data-testid="single-monitor-freshness"
              >
                <span class="monitor-freshness-bar__today">今日 {{ monitorReferenceDate }}</span>
                <span class="monitor-freshness-bar__state">{{ monitorFreshnessSummary.text }}</span>
              </div>
              <div class="table-full">
                <TwinTable
                  :columns="monitorChannelColumns"
                  :rows="monitorChannelRows"
                  row-key="id"
                  variant="segmented"
                  compact
                  max-height="none"
                  data-testid="single-monitor-channels"
                  @select="onMonitorChannelSelect"
                >
                  <template #cell-statusLabel="{ row }">
                    <TwinStatusTag :status="toStatusKind(row.status)" :label="String(row.statusLabel)" compact />
                  </template>
                </TwinTable>
              </div>
            </TwinPanel>

            <TwinPanel :title="monitorRunoffPanelTitle" unit="m³/s" frame-style="P04" class="panel-fill" data-testid="single-monitor-runoff-panel">
              <template v-if="runoffChartOption" #extra>
                <TwinSegmented
                  v-model="monitorRangeMode"
                  :options="monitorRangeOptions"
                  size="sm"
                  aria-label="径流时段范围"
                />
              </template>
              <div class="chart-fill">
                <TwinChart
                  v-if="runoffChartOption"
                  kind="C03"
                  :option="runoffChartOption"
                  height="100%"
                  :animate="false"
                />
                <TwinChart v-else kind="C02" height="100%" empty empty-text="实测径流未连接" />
              </div>
            </TwinPanel>

            <TwinPanel :title="monitorLevelPanelTitle" unit="m" frame-style="P04" class="panel-fill" data-testid="single-monitor-level-panel">
              <template v-if="observedLevelRangeTag" #extra>
                <span class="metric-mini-tag twin-tabular">{{ observedLevelRangeTag }}</span>
              </template>
              <div class="chart-fill">
                <TwinChart
                  v-if="levelChartOption"
                  kind="C03"
                  :option="levelChartOption"
                  height="100%"
                  :animate="false"
                />
                <TwinChart v-else kind="C02" height="100%" empty empty-text="实测水位未连接" />
              </div>
            </TwinPanel>
          </template>

          <!-- MODE 2 RIGHT: VIDEO -->
          <template v-else-if="activeMode === 'video'">
            <TwinPanel title="画面排布" frame-style="P04" class="panel-fixed">
              <div class="seg-full">
                <TwinSegmented
                  v-model="shellStore.videoPresentation"
                  :options="videoPresentationOptions"
                  size="sm"
                  aria-label="视频监控画面排布方式"
                  data-testid="single-video-presentation"
                />
              </div>
              <TwinDivider style-id="D01" />
              <dl v-if="selectedCamera" class="kv-list">
                <div class="kv-list__row">
                  <dt>当前点位</dt>
                  <dd>{{ selectedCamera.name }}</dd>
                </div>
                <div class="kv-list__row">
                  <dt>所属分区</dt>
                  <dd>{{ selectedCamera.groupLabel }}</dd>
                </div>
                <div class="kv-list__row">
                  <dt>通道状态</dt>
                  <dd>{{ selectedCamera.statusLabel }}</dd>
                </div>
              </dl>
            </TwinPanel>
          </template>

          <!-- MODE 3 RIGHT: SIMULATION -->
          <template v-else>
            <TwinPanel title="仿真参数" frame-style="P04" variant="structural" class="panel-fixed">
              <div
                v-if="apiRuns.length > 0 && !isFieldActive"
                class="sim-scenario-strip"
                data-testid="single-sim-scenario-controls"
              >
                <div class="sim-scheme-row">
                  <label class="sim-scenario-field sim-scenario-field--full">
                    <span>方案</span>
                    <select
                      :value="selectedRunId ?? ''"
                      aria-label="选择模拟模型或开源数据集方案"
                      data-testid="single-sim-run-select"
                      @change="handleRunSelect"
                    >
                      <option v-for="opt in simRunOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                    </select>
                  </label>
                </div>

                <div class="sim-date-range-row twin-tabular">
                  <span class="sim-date-range-label">时段</span>
                  <input
                    type="date"
                    class="sim-date-input"
                    :value="simStartDate"
                    :min="activeRunMinDate"
                    :max="simEndDate || activeRunMaxDate"
                    aria-label="模拟开始日期"
                    data-testid="single-sim-start-date"
                    @change="handleSimStartDateChange"
                  />
                  <span class="sim-date-sep">~</span>
                  <input
                    type="date"
                    class="sim-date-input"
                    :value="simEndDate"
                    :min="simStartDate || activeRunMinDate"
                    :max="activeRunMaxDate"
                    aria-label="模拟结束日期"
                    data-testid="single-sim-end-date"
                    @change="handleSimEndDateChange"
                  />
                  <button
                    type="button"
                    class="sim-run-exec-btn"
                    :disabled="scenarioRunning || Boolean(simDateError)"
                    data-testid="single-sim-run-btn"
                    @click="executeOnlineScenario(true)"
                  >
                    {{ scenarioRunning ? '…' : '推演' }}
                  </button>
                </div>
                <div v-if="simDateError" class="sim-date-error">{{ simDateError }}</div>

                <div class="sim-scenario-presets" role="group" aria-label="快捷径流调节情景">
                  <button
                    v-for="preset in scenarioPresets"
                    :key="preset.id"
                    type="button"
                    class="sim-preset-btn"
                    :class="{ 'sim-preset-btn--active': activeScenarioPresetId === preset.id }"
                    :data-testid="`single-scenario-preset-${preset.id}`"
                    @click="applyScenarioPreset(preset.inflow, preset.offset, preset.cap)"
                  >
                    {{ preset.label }}
                  </button>
                </div>
                <div class="sim-scenario-inputs twin-tabular">
                  <label class="sim-scenario-field">
                    <span>来水</span>
                    <select
                      :value="scenarioInflowScale"
                      aria-label="预测来水倍率"
                      data-testid="single-scenario-inflow"
                      @change="handleInflowScaleSelect"
                    >
                      <option v-for="v in inflowScaleOptions" :key="v" :value="v">{{ v.toFixed(2).replace(/0$/, '') }}×</option>
                    </select>
                  </label>
                  <label class="sim-scenario-field">
                    <span>控蓄</span>
                    <select
                      :value="scenarioTargetOffsetM"
                      aria-label="目标控蓄水位偏移"
                      data-testid="single-scenario-offset"
                      @change="handleTargetOffsetSelect"
                    >
                      <option v-for="v in targetOffsetOptions" :key="v" :value="v">{{ v > 0 ? `+${v}m` : `${v}m` }}</option>
                    </select>
                  </label>
                  <label class="sim-scenario-field">
                    <span>控泄</span>
                    <select
                      :value="scenarioMaxReleaseM3s ?? ''"
                      aria-label="下游最大控泄上限"
                      data-testid="single-scenario-cap"
                      @change="handleMaxReleaseSelect"
                    >
                      <option v-for="opt in maxReleaseOptions" :key="opt.label" :value="opt.value ?? ''">{{ opt.label }}</option>
                    </select>
                  </label>
                </div>
              </div>

              <div class="sim-kpi-grid twin-tabular">
                <div class="sim-kpi-card">
                  <div class="sim-kpi-card__head">
                    <span>模拟水位</span>
                    <small v-if="!isFieldActive && activeSimPoint?.level_obs_m != null">
                      实测 {{ activeSimPoint.level_obs_m.toFixed(1) }}
                    </small>
                  </div>
                  <strong class="highlight-val">
                    {{ (shellStore.simulation.virtualLevelM ?? defaultSimLevelM).toFixed(1) }} <small>m</small>
                  </strong>
                </div>
                <div class="sim-kpi-card" data-testid="single-sim-hav-row">
                  <div class="sim-kpi-card__head">
                    <span>库容 / 水面</span>
                  </div>
                  <strong v-if="liveHavEstimate">
                    {{ liveHavEstimate.storageMm3.toFixed(1) }} <small>Mm³</small>
                    <span class="sim-kpi-sub">· {{ liveHavEstimate.areaKm2.toFixed(1) }} km²</span>
                  </strong>
                  <strong v-else>—</strong>
                </div>
                <div v-if="!isFieldActive" class="sim-kpi-card">
                  <div class="sim-kpi-card__head">
                    <span>入库 / 出库</span>
                  </div>
                  <strong v-if="activeSimPoint">
                    {{ activeSimPoint.inflow_eff_m3s != null ? activeSimPoint.inflow_eff_m3s.toFixed(0) : '—' }}
                    /
                    {{ activeSimPoint.outflow_total_m3s != null ? activeSimPoint.outflow_total_m3s.toFixed(0) : '—' }}
                    <small>m³/s</small>
                  </strong>
                  <strong v-else>—</strong>
                </div>
                <div v-if="!isFieldActive" class="sim-kpi-card">
                  <div class="sim-kpi-card__head">
                    <span>开启闸门</span>
                    <small v-if="activeSimPoint?.stage_label">
                      {{ activeSimPoint.stage_label.replace('期', '') }}
                    </small>
                  </div>
                  <strong class="highlight-val">{{ openGateCount }} / {{ activeGateCount }} <small>孔</small></strong>
                </div>
              </div>

              <div class="sim-level-slider-wrap">
                <TwinSlider
                  :model-value="shellStore.simulation.virtualLevelM ?? defaultSimLevelM"
                  label="模拟水位"
                  unit="m"
                  :min="simLevelMinM"
                  :max="simLevelMaxM"
                  :step="0.5"
                  data-testid="single-sim-level-slider"
                  @update:model-value="handleManualLevelChange"
                />
              </div>
            </TwinPanel>

            <TwinPanel
              v-if="isFieldActive && fieldProbeReading"
              title="垂向剖面分布"
              :subtitle="fieldProbeReading.label"
              :unit="fieldVariable === 'temperature' ? '°C' : 'm/s'"
              frame-style="P04"
              class="panel-fill"
              data-testid="single-field-profile-panel"
            >
              <div class="field-probe-kpis twin-tabular">
                <div class="field-probe-kpi">
                  <span>水温</span>
                  <strong>{{ fieldProbeReading.surfaceTempC.toFixed(1) }} °C</strong>
                </div>
                <div class="field-probe-kpi">
                  <span>流速</span>
                  <strong>{{ fieldProbeReading.surfaceVelocityMps.toFixed(3) }} m/s</strong>
                </div>
                <div class="field-probe-kpi">
                  <span>水深</span>
                  <strong>{{ fieldProbeReading.totalDepthM.toFixed(1) }} m</strong>
                </div>
              </div>
              <div class="field-vec-strip twin-tabular" data-testid="single-field-uvw">
                <span>U <strong>{{ fieldProbeReading.uMps.toFixed(3) }}</strong></span>
                <span>V <strong>{{ fieldProbeReading.vMps.toFixed(3) }}</strong></span>
                <span>W <strong>{{ fieldProbeReading.wMps.toFixed(3) }}</strong></span>
              </div>
              <div class="chart-fill">
                <TwinChart
                  v-if="fieldProfileChartOption"
                  kind="C01"
                  :option="fieldProfileChartOption"
                  height="100%"
                  :animate="false"
                />
              </div>
            </TwinPanel>

            <template v-else>
              <TwinPanel title="推演控制" frame-style="P04" class="panel-fixed" data-testid="single-sim-timeline-panel">
                <template #extra>
                  <span class="sim-date-badge twin-tabular">
                    {{
                      simIsManualLevel
                        ? '自定义水位情景'
                        : activeSimPoint
                          ? activeSimPoint.obs_date
                          : '手动工况调节'
                    }}
                  </span>
                </template>

                <div class="sim-progress-block" data-testid="single-sim-progress-bar">
                  <div class="sim-progress-track">
                    <input
                      type="range"
                      class="sim-progress-range"
                      :min="0"
                      :max="simProgressMax"
                      :step="1"
                      :value="simCurrentIdx"
                      :disabled="simPlaybackPoints.length <= 1"
                      :style="{ '--sim-pct': `${simProgressPct}%` }"
                      aria-label="仿真推演时间进度"
                      @input="handleSimProgressScrub"
                    />
                  </div>
                  <div class="sim-progress-meta twin-tabular">
                    <span>{{ simPlaybackPoints[0]?.obs_date ?? '无序列' }}</span>
                    <span>
                      {{
                        simPlaybackPoints.length > 1
                          ? `第 ${simCurrentIdx + 1} / ${simPlaybackPoints.length} 天`
                          : '可手动调节水位与闸门'
                      }}
                    </span>
                    <span>{{ simPlaybackPoints[simPlaybackPoints.length - 1]?.obs_date ?? '' }}</span>
                  </div>
                </div>

                <div class="sim-controls-row">
                  <TwinButton
                    size="sm"
                    :variant="shellStore.simulation.playing ? 'wireframe' : 'armor'"
                    block
                    :disabled="simPlaybackPoints.length <= 1"
                    data-testid="single-sim-play-toggle"
                    @click="shellStore.simulation.playing = !shellStore.simulation.playing"
                  >
                    <template #icon>
                      <Pause v-if="shellStore.simulation.playing" :size="13" />
                      <Play v-else :size="13" />
                    </template>
                    {{ shellStore.simulation.playing ? '暂停' : '开始' }}
                  </TwinButton>
                  <TwinButton
                    size="sm"
                    variant="wireframe"
                    block
                    :disabled="simPlaybackPoints.length <= 1"
                    title="切换推演播放倍速"
                    data-testid="single-sim-speed-btn"
                    @click="cycleSimSpeed"
                  >
                    {{ simSpeedMultiplier }}×
                  </TwinButton>
                  <TwinButton size="sm" variant="wireframe" block data-testid="single-sim-reset-btn" @click="handleSimReset">
                    <template #icon><RotateCcw :size="12" /></template>
                    复位
                  </TwinButton>
                  <TwinButton
                    size="sm"
                    variant="wireframe"
                    tone="warning"
                    block
                    @click="shellStore.stopSimulationAndResetVisual()"
                  >
                    <template #icon><Square :size="12" /></template>
                    停止
                  </TwinButton>
                </div>
              </TwinPanel>

              <TwinPanel
                :title="
                  hasWatershedDaily
                    ? simChartTab === 'level'
                      ? '水位'
                      : simChartTab === 'watershed'
                        ? '产汇流'
                        : '径流'
                    : simChartTab === 'level'
                      ? '水位过程线'
                      : '径流过程线'
                "
                :unit="hasWatershedDaily ? undefined : simChartTab === 'level' ? 'm' : 'm³/s'"
                frame-style="P04"
                class="panel-fill"
                data-testid="single-sim-hydro-chart-panel"
              >
                <template v-if="simHydroChartOption" #extra>
                  <TwinSegmented
                    v-model="simChartTab"
                    :options="simChartTabOptions"
                    size="sm"
                    aria-label="切换水位、径流或产汇流仿真曲线"
                    data-testid="single-sim-chart-tab"
                  />
                </template>
                <div v-if="simChartTab === 'watershed' && apiWatershedSummary" class="sim-chart-metrics-strip twin-tabular">
                  <span>{{ apiWatershedSummary.subbasin_count }}子流域 · {{ Math.round(apiWatershedSummary.total_area_km2).toLocaleString() }} km²</span>
                  <strong>
                    降水 {{ activeWatershedDay?.precip_mmday != null ? activeWatershedDay.precip_mmday.toFixed(1) : '—' }} ·
                    融雪 {{ activeWatershedDay?.snowmelt_mmday != null ? activeWatershedDay.snowmelt_mmday.toFixed(2) : '—' }}
                  </strong>
                </div>
                <div
                  v-else-if="isCustomScenario && scenarioMetricsBadge"
                  class="sim-chart-metrics-strip sim-chart-metrics-strip--scenario twin-tabular"
                  data-testid="single-scenario-metrics-strip"
                >
                  <span>{{ scenarioRunning ? '求解中…' : '在线调节' }}</span>
                  <strong>{{ scenarioMetricsBadge }}</strong>
                </div>
                <div v-else-if="simHydroChartOption && activeRunMetricBadge" class="sim-chart-metrics-strip twin-tabular">
                  <span>{{ activeRun?.model_code === 'SOP-G4' ? 'SOP-G4 基线' : `${activeRun?.model_code} 率定指标` }}</span>
                  <strong>{{ activeRunMetricBadge }}</strong>
                </div>
                <div class="chart-fill">
                  <TwinChart
                    v-if="simHydroChartOption"
                    kind="C03"
                    :option="simHydroChartOption"
                    height="100%"
                    :animate="false"
                  />
                  <TwinChart v-else kind="C02" height="100%" empty empty-text="水文模拟序列待接入" />
                </div>
              </TwinPanel>
            </template>
          </template>
        </div>
      </template>

      <!-- 暂隐藏底部仿真时间轴，相关逻辑先注释保留
      <template v-if="showBottomTimeline" #timeline>
        <TwinTimeController
          v-model="shellStore.simulation.elapsedSeconds"
          v-model:playing="shellStore.simulation.playing"
          v-model:speed="shellStore.simulation.speed"
          :min="0"
          :max="3600"
          :step="60"
          mode="simulation"
          layout="bottom-bar"
          range-label="仿真时钟"
        />
      </template>
      -->
    </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.single-scope-root {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

/* Guarantee ZERO outer scrollbars on left & right rails at all desktop viewports */
.single-scope-root :deep(.twin-layout__sidebar-scroll) {
  overflow: hidden;
  padding-right: 0;
}

.single-header--weather :deep(.twin-header__meta) {
  display: none;
}

.header-select-wrap {
  width: 186px;
}

.mode-content {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--twin-gap);
}

.panel-fixed {
  flex: 0 0 auto;
}

.panel-fill {
  flex: 1 1 0;
  min-height: 0;
}

.panel-fill--table {
  flex: 1.25 1 0;
}

.panel-fill :deep(.twin-panel__collapsible),
.panel-fill :deep(.twin-panel__collapsible-inner),
.panel-fill :deep(.twin-panel__body) {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.mode-panel-card :deep(.twin-switcher) {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px;
  padding: 3px;
}

.mode-panel-card :deep(.twin-switcher__btn) {
  justify-content: center;
  padding: 5px 4px;
  gap: 4px;
  font-size: 12px;
}

/* Compact 2-column KPI strip */
.kpi-strip {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 8px;
}

.kpi-cell {
  padding: 6px 8px;
  background: rgba(var(--twin-color-canvas-rgb), 0.68);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.92);
}

.kpi-cell__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
  font-size: 10.5px;
  color: var(--twin-color-muted);
}

.kpi-cell__head > span {
  white-space: nowrap;
}

.kpi-cell__val {
  margin-top: 3px;
  font-size: 14.5px;
  font-weight: 700;
  color: var(--twin-color-text);
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kpi-cell__val small {
  font-size: 10.5px;
  font-weight: 400;
  color: var(--twin-color-muted);
}

.kpi-cell__sub {
  margin-top: 2px;
  font-size: 10px;
  color: #f59e0b;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Compact 2-column engineering spec grid */
.spec-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}

.spec-item {
  padding: 5px 7px;
  background: rgba(var(--twin-color-canvas-rgb), 0.5);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.78);
}

.spec-item dt {
  font-size: 10.5px;
  color: var(--twin-color-muted);
  margin-bottom: 2px;
}

.spec-item dd {
  margin: 0;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.spec-item--wide {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 7px;
}

.spec-item--wide dt {
  margin-bottom: 0;
  white-space: nowrap;
}

.spec-item--wide dd {
  color: var(--twin-color-accent);
  font-size: 11px;
}

.scope-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--twin-color-muted);
}

.kv-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.kv-list__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  font-size: 12px;
}

.kv-list__row dt {
  color: var(--twin-color-muted);
  white-space: nowrap;
}

.kv-list__row dd {
  margin: 0;
  color: var(--twin-color-text);
  font-weight: 500;
  text-align: right;
}

.highlight-val {
  color: var(--twin-color-accent) !important;
  font-weight: 700 !important;
}

.hud-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.search-icon {
  position: absolute;
  left: 9px;
  color: var(--twin-color-muted);
  pointer-events: none;
}

.hud-search-input {
  width: 100%;
  height: 30px;
  padding: 0 26px 0 28px;
  font-size: 12px;
  color: var(--twin-color-text);
  background: rgba(var(--twin-color-canvas-rgb), 0.84);
  border: 1px solid var(--twin-color-structure);
}

.search-clear {
  position: absolute;
  right: 6px;
  padding: 2px;
  border: 0;
  background: transparent;
  color: var(--twin-color-muted);
  cursor: pointer;
}

.search-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.search-stack--fill {
  flex: 1 1 0;
  min-height: 0;
}

.search-stack :deep(.twin-table-wrap) {
  width: 100%;
}

.search-stack :deep(.twin-table) {
  width: 100%;
  table-layout: fixed;
}

.monitor-freshness-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 4px 7px;
  margin-bottom: 5px;
  font-size: 10.5px;
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  border-left: 2.5px solid var(--twin-color-muted);
}

.monitor-freshness-bar--online {
  border-left-color: #22c55e;
}

.monitor-freshness-bar--warning {
  border-left-color: #f59e0b;
}

.monitor-freshness-bar--offline {
  border-left-color: #64748b;
}

.monitor-freshness-bar__today {
  color: var(--twin-color-muted);
  white-space: nowrap;
}

.monitor-freshness-bar__state {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.monitor-freshness-bar--online .monitor-freshness-bar__state {
  color: #4ade80;
}

.monitor-freshness-bar--warning .monitor-freshness-bar__state {
  color: #fbbf24;
}

.monitor-freshness-bar--offline .monitor-freshness-bar__state {
  color: var(--twin-color-muted);
}

.table-full {
  width: 100%;
}

.table-full :deep(.twin-table-wrap) {
  width: 100%;
  overflow: visible;
}

.table-full :deep(.twin-table) {
  width: 100%;
  table-layout: fixed;
}

.table-full :deep(.twin-table th),
.table-full :deep(.twin-table td) {
  padding: 5px 4px;
}

.chart-fill {
  flex: 1 1 0;
  min-height: 74px;
  position: relative;
}

.facility-list {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 8px;
  overflow-y: auto;
  padding-right: 2px;
}

.facility-list :deep(.twin-btn) {
  flex: 0 0 auto;
}

.facility-list :deep(.twin-btn__content),
.facility-list :deep(.twin-btn__label) {
  width: 100%;
}

.facility-list :deep(.twin-btn__label) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 5px;
  text-align: left;
}

.sim-visual-banner {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 11px;
  background: rgba(var(--twin-color-bg-rgb), 0.9);
  border: 1px solid var(--twin-color-accent);
  font-size: 12px;
  color: var(--twin-color-text);
  pointer-events: auto;
}

.sim-visual-banner__tag {
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 600;
  color: #dff7ff;
  background: rgba(var(--twin-color-accent-rgb), 0.16);
  border: 1px solid rgba(var(--twin-color-accent-rgb), 0.48);
}

/* Full-width equal-column TwinSegmented wrapper (zero edits to twin-ui) */
.seg-full :deep(.twin-segmented) {
  display: block;
  width: 100%;
}

.seg-full :deep(.twin-switcher) {
  display: grid;
  width: 100%;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
}

.seg-full :deep(.twin-switcher__btn) {
  width: 100%;
  justify-content: center;
  padding-inline: 4px;
  white-space: nowrap;
}

.sim-section-label {
  font-size: 10.5px;
  color: var(--twin-color-muted);
  letter-spacing: 0.04em;
  margin-bottom: 4px;
}

.sim-snapshot-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.sim-snapshot-select-wrap {
  flex: 1 1 0;
  min-width: 0;
}

.sim-run-picker {
  margin-bottom: 6px;
}

.sim-scenario-strip {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 5px;
}

.sim-scheme-row {
  display: flex;
  width: 100%;
}

.sim-scenario-field--full {
  width: 100%;
  gap: 8px;
}

.sim-date-range-row {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 2px 4px;
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
}

.sim-date-range-label {
  font-size: 9.5px;
  color: var(--twin-color-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

.sim-date-input {
  flex: 1 1 0;
  min-width: 0;
  width: 0;
  border: 0;
  background: transparent;
  color: var(--twin-color-text);
  font-size: 10px;
  padding: 1px 0;
  outline: none;
  color-scheme: dark;
}

.sim-date-input::-webkit-calendar-picker-indicator {
  filter: invert(0.8) sepia(0.3) saturate(2) hue-rotate(165deg);
  cursor: pointer;
  padding: 0;
  margin-left: 1px;
  width: 11px;
  height: 11px;
}

.sim-date-sep {
  font-size: 10px;
  color: var(--twin-color-muted);
  flex-shrink: 0;
}

.sim-run-exec-btn {
  flex-shrink: 0;
  padding: 2px 7px;
  border: 1px solid rgba(var(--twin-color-accent-rgb), 0.7);
  background: rgba(var(--twin-color-accent-rgb), 0.16);
  color: #e8f8ff;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.3;
  cursor: pointer;
  white-space: nowrap;
}

.sim-run-exec-btn:hover:not(:disabled) {
  background: rgba(var(--twin-color-accent-rgb), 0.28);
  border-color: var(--twin-color-accent);
}

.sim-run-exec-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.sim-date-error {
  font-size: 10px;
  color: #f87171;
  line-height: 1.2;
}

.sim-scenario-presets {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}

.sim-preset-btn {
  padding: 3px 2px;
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.95);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  color: var(--twin-color-muted);
  font-size: 10.5px;
  cursor: pointer;
  white-space: nowrap;
}

.sim-preset-btn:hover {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-text);
}

.sim-preset-btn--active {
  border-color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.16);
  color: #e8f8ff;
  font-weight: 600;
}

.sim-scenario-inputs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}

.sim-scenario-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
  padding: 2px 5px;
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  background: rgba(var(--twin-color-canvas-rgb), 0.78);
  font-size: 10px;
  color: var(--twin-color-muted);
}

.sim-scenario-field select {
  width: 54px;
  border: 0;
  background: transparent;
  color: var(--twin-color-accent);
  font-size: 10.5px;
  font-weight: 600;
  outline: none;
  cursor: pointer;
  text-align: right;
}

.sim-scenario-field--full select {
  flex: 1 1 0;
  width: auto;
  min-width: 0;
  text-align: left;
  font-weight: 600;
}

.sim-scenario-field select option {
  background: #0b182a;
  color: #e8f4ff;
}

.sim-chart-metrics-strip--scenario strong {
  color: #38f2d2;
}

.metric-mini-tag {
  font-size: 10.5px;
  color: var(--twin-color-accent);
  white-space: nowrap;
}

.sim-camera-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 6px;
}

.sim-camera-grid :deep(.twin-btn) {
  padding-inline: 4px;
  gap: 3px;
}

.sim-basin-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 8px;
}

.sim-basin-grid :deep(.twin-btn) {
  padding-inline: 4px;
  gap: 3px;
}

.sim-water-mode-row {
  margin-bottom: 6px;
}

.sim-weather-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 8px;
}

.sim-gate-grid {
  display: grid;
  gap: 5px;
}

.sim-gate-grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.sim-gate-grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.sim-gate-grid :deep(.twin-btn) {
  padding-inline: 6px;
}

.sim-gate-grid :deep(.twin-btn__content),
.sim-gate-grid :deep(.twin-btn__label) {
  width: 100%;
}

.sim-gate-grid :deep(.twin-btn__label) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 3px;
}

.sim-gate-grid small {
  font-size: 0.68rem;
}

.sim-gate-grid .gate-open {
  color: #8afaed;
}

/* Compact 2x2 KPI cards in Simulation Parameters */
.sim-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  margin-bottom: 5px;
}

.sim-kpi-card {
  padding: 4px 6px;
  background: rgba(var(--twin-color-canvas-rgb), 0.62);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.88);
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.sim-kpi-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 10px;
  color: var(--twin-color-muted);
}

.sim-kpi-card__head span {
  white-space: nowrap;
  flex-shrink: 0;
}

.sim-kpi-card__head small {
  color: #f59e0b;
  font-size: 9.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sim-kpi-card strong {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sim-kpi-card strong small {
  font-size: 10px;
  font-weight: 400;
  color: var(--twin-color-muted);
}

.sim-kpi-sub {
  font-size: 10.5px;
  font-weight: 500;
  color: var(--twin-color-muted);
}

.sim-level-slider-wrap {
  padding-top: 2px;
}

/* Right-rail Simulation Time Progress Bar */
.sim-date-badge {
  font-size: 11px;
  color: var(--twin-color-accent);
  font-weight: 600;
}

.sim-chart-metrics-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 2px 6px;
  margin-bottom: 3px;
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
  font-size: 10px;
  color: var(--twin-color-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

.sim-chart-metrics-strip > span {
  flex-shrink: 0;
}

.sim-chart-metrics-strip strong {
  color: var(--twin-color-accent);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sim-progress-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 7px;
}

.sim-progress-track {
  display: flex;
  align-items: center;
}

.sim-progress-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  background: linear-gradient(
    90deg,
    var(--twin-color-accent) 0%,
    var(--twin-color-accent) var(--sim-pct, 0%),
    rgba(var(--twin-color-structure-rgb), 0.85) var(--sim-pct, 0%),
    rgba(var(--twin-color-structure-rgb), 0.85) 100%
  );
  border: 1px solid rgba(0, 216, 255, 0.32);
  outline: none;
  cursor: pointer;
}

.sim-progress-range:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.sim-progress-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 14px;
  background: #e6fbff;
  border: 1.5px solid var(--twin-color-accent);
  box-shadow: 0 0 8px rgba(0, 216, 255, 0.65);
  cursor: pointer;
}

.sim-progress-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10px;
  color: var(--twin-color-muted);
}

.sim-controls-row {
  display: grid;
  grid-template-columns: 1.3fr 0.72fr 1fr 1fr;
  gap: 5px;
}

.sim-controls-row :deep(.twin-btn) {
  padding-inline: 4px;
  gap: 3px;
}

.field-mode-row {
  margin-bottom: 2px;
}

.ws-chain-toggle-row {
  margin-top: 6px;
}

.ws-chain-legend {
  position: absolute;
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 20px);
  bottom: 18px;
  width: 344px;
  padding: 8px 10px;
  background: rgba(6, 19, 34, 0.9);
  border: 1px solid rgba(56, 242, 210, 0.5);
  backdrop-filter: blur(6px);
  pointer-events: auto;
}

.ws-chain-legend__flow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  margin-bottom: 6px;
}

.ws-chain-node {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 3px 6px;
  background: rgba(12, 34, 58, 0.72);
  border: 1px solid rgba(92, 138, 184, 0.35);
  flex: 1 1 0;
  min-width: 0;
}

.ws-chain-node--accent {
  border-color: rgba(56, 242, 210, 0.55);
}

.ws-chain-node span {
  font-size: 9.5px;
  color: var(--twin-color-muted);
  white-space: nowrap;
}

.ws-chain-node strong {
  font-size: 12px;
  color: var(--twin-color-text);
  white-space: nowrap;
}

.ws-chain-node--accent strong {
  color: #38f2d2;
}

.ws-chain-node strong small {
  font-size: 9.5px;
  font-weight: 400;
  color: var(--twin-color-muted);
}

.ws-chain-arrow {
  color: #38f2d2;
  font-size: 12px;
  font-weight: 700;
}

.ws-chain-legend__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: #a6c4e2;
  margin-bottom: 5px;
}

.ws-chain-legend__ramp {
  height: 7px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: linear-gradient(90deg, #14478f 0%, #0d9ecc 26%, #29d694 52%, #f5b829 78%, #f54d29 100%);
}

.ws-chain-legend__ticks {
  display: flex;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 9.5px;
  color: var(--twin-color-muted);
}

.field-sliders-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}

.field-probes-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  margin-top: 8px;
}

.field-probe-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 6px;
}

.field-probe-kpi {
  padding: 4px 6px;
  background: rgba(var(--twin-color-canvas-rgb), 0.62);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.85);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.field-probe-kpi span {
  font-size: 10px;
  color: var(--twin-color-muted);
}

.field-probe-kpi strong {
  font-size: 12px;
  color: var(--twin-color-accent);
}

.field-legend-bar {
  position: absolute;
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 20px);
  bottom: 18px;
  z-index: 3;
  width: 248px;
  padding: 8px 10px;
  background: rgba(6, 19, 34, 0.88);
  border: 1px solid rgba(0, 216, 255, 0.45);
  backdrop-filter: blur(6px);
  pointer-events: auto;
}

.field-legend-bar__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--twin-color-text);
  margin-bottom: 5px;
}

.field-legend-bar__flow-key {
  font-size: 10.5px;
  font-weight: 600;
  color: #bcefff;
  letter-spacing: 0.04em;
}

.field-toggles-row {
  display: flex;
  gap: 4px;
  margin: 4px 0 2px;
}

.field-toggles-row > * {
  flex: 1 1 0;
  min-width: 0;
}

.field-vec-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  margin: 0 0 6px;
  padding: 3px 6px;
  background: rgba(var(--twin-color-canvas-rgb), 0.62);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
  font-size: 10px;
  color: var(--twin-color-muted);
  text-align: center;
}

.field-vec-strip strong {
  color: var(--twin-color-accent);
  font-weight: 600;
}

.field-legend-bar__ramp {
  height: 9px;
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.field-legend-bar__ramp--temp {
  background: linear-gradient(
    90deg,
    #142694 0% 11%,
    #1258e0 11% 22%,
    #0ab0e6 22% 33%,
    #14d4c6 33% 44%,
    #76e45c 44% 55%,
    #d4e83a 55% 66%,
    #fccc22 66% 77%,
    #fc6c16 77% 88%,
    #e82218 88% 100%
  );
}

.field-legend-bar__ramp--vel {
  background: linear-gradient(
    90deg,
    #0e2676 0% 14%,
    #0a64b8 14% 28%,
    #0ea8d4 28% 42%,
    #12d6ba 42% 56%,
    #88e468 56% 70%,
    #fad230 70% 85%,
    #f8421e 85% 100%
  );
}

.field-legend-bar__ticks {
  display: flex;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 10px;
  color: var(--twin-color-muted);
}

.video-placeholder-frame {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 140px;
  padding: 12px;
  text-align: center;
  background: rgba(var(--twin-color-canvas-rgb), 0.85);
  border: 1px dashed var(--twin-color-border-subtle);
}

.video-placeholder-frame--active {
  border-color: var(--twin-color-accent);
  background: rgba(var(--twin-color-accent-rgb), 0.08);
}

.video-player-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}

.video-grid-overlay {
  position: absolute;
  top: 14px;
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 28px);
  right: calc(var(--twin-gap) + var(--twin-sidebar-width) + 28px);
  bottom: 40px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  background: rgba(var(--twin-color-canvas-rgb), 0.82);
  border: 1px solid var(--twin-color-border-strong);
  backdrop-filter: blur(8px);
  pointer-events: auto;
}

.video-grid-overlay__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.video-grid-overlay__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--twin-color-accent);
}

.video-grid-overlay__cells {
  flex: 1 1 auto;
  display: grid;
  gap: 8px;
  min-height: 0;
}

.video-grid-overlay__cells--2x2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
}

.video-grid-overlay__cells--3x2 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
}

.video-grid-tile-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 86px;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.invalid-id-shell {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: radial-gradient(ellipse at 50% 45%, #12283f, #07121f 75%);
}

.invalid-id-card {
  width: min(460px, 92%);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
