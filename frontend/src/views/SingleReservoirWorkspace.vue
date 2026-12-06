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
  Cpu,
  Droplets,
  Gauge,
  Globe2,
  Landmark,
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
  TwinMapToolbar,
  TwinMetric,
  TwinMetricGrid,
  TwinModuleSwitcher,
  TwinPanel,
  TwinSectionTitle,
  TwinSegmented,
  TwinSelect,
  TwinSlider,
  TwinStatusTag,
  TwinStyleScope,
  TwinSwitch,
  TwinTable,
  TwinTimeController,
  type TwinMapAction,
  type TwinSelectOption,
  type TwinSwitcherOption,
  type TwinTableColumn,
} from '@twin-ui'
import BasinWeather from '@/components/BasinWeather.vue'
import UnifiedSceneHost from '@/components/UnifiedSceneHost.vue'
import {
  fetchBasinCatalog,
  getRealReservoirCameras,
  getRealReservoirMonitoringChannels,
  type BasinFacility,
  type BasinSourceLink,
} from '@/data/basinCatalog'
import {
  normalizeOverviewEngine,
  normalizeSingleMode,
  resolveHostEngine,
  resolveSingleScene,
  resolveSingleTerrain,
  type DamTerrainVariant,
  type SingleSceneKind,
  type UnifiedSceneState,
} from '@/engines/sceneTypes'
import type { DamCamera, DamWeather } from '@/engines/three/virtualDam'
import { damParts, virtualGateCount, type DamPart } from '@/engines/three/virtualDamParts'
import { jiudianxiaDemGateCount, jiudianxiaDemParts } from '@/engines/three/jiudianxiaDemScene'
import { useAppShellStore, type VideoPresentationKind } from '@/stores/appShell'
import type { BusinessMode } from '@/types/contracts'

const TwinChart = defineAsyncComponent(() => import('@twin-ui/charts/TwinChart.vue'))

const route = useRoute()
const router = useRouter()
const shellStore = useAppShellStore()

const sceneHostRef = ref<InstanceType<typeof UnifiedSceneHost> | null>(null)
const sites = ref<BasinFacility[]>([])
const sourceLinks = ref<BasinSourceLink[]>([])
const catalogState = ref<'loading' | 'ready' | 'error'>('loading')
const catalogRetry = ref(0)
const sceneState = ref<UnifiedSceneState>('loading')
const damReady = ref(false)
const compact = ref(false)
const facilityFilter = ref('')
const selectedPartId = ref<string | null>(null)
const cameraRequest = ref<{ view: DamCamera; partId?: string }>({ view: 'dam' })
const weather = ref<DamWeather>('sunny')
const gateStates = ref(new Array<boolean>(virtualGateCount).fill(false))
const showNetwork = ref(true)
const showCesiumSatellite = ref(false)

const reservoirId = computed(() => String(route.params.reservoirId ?? ''))
const activeSite = computed(() => sites.value.find((s) => s.id === reservoirId.value) ?? null)
const activeMode = computed<BusinessMode>(() => normalizeSingleMode(route.query.mode))
const activeScene = computed<SingleSceneKind>(() => resolveSingleScene(reservoirId.value, route.query.scene))
const activeTerrain = computed<DamTerrainVariant>(() => resolveSingleTerrain(reservoirId.value, route.query.terrain))
const activeHostEngine = computed(() => resolveHostEngine('reservoir', { singleScene: activeScene.value }))
const fromOverviewEngine = computed(() => normalizeOverviewEngine(route.query.fromEngine))

const supportsJiudianxiaRealDem = computed(() => activeSite.value?.id === 'jiudianxia')
const isRealDemActive = computed(() => activeScene.value === 'engineering' && activeTerrain.value === 'real-dem')
const isDsmActive = computed(() => activeScene.value === 'engineering' && activeTerrain.value === 'dsm')

const modeMeta: Record<BusinessMode, { label: string; statusLabel: string }> = {
  monitor: { label: '运行监测', statusLabel: '工程档案 · 实测待接入' },
  video: { label: '视频监控', statusLabel: '只读占位 · 未接入流' },
  simulation: { label: '虚拟仿真', statusLabel: '虚拟仿真 · DEMO隔离' },
}

const sceneMeta: Record<SingleSceneKind, { label: string }> = {
  reservoir: { label: '库区三维 · Cesium' },
  engineering: { label: '枢纽三维 · Three.js' },
}

const modeSwitcherOptions: readonly TwinSwitcherOption[] = [
  { value: 'monitor', label: '运行监测', icon: Activity, testId: 'single-mode-monitor' },
  { value: 'video', label: '视频监控', icon: Video, testId: 'single-mode-video' },
  { value: 'simulation', label: '虚拟仿真', icon: Box, testId: 'single-mode-simulation' },
]

const sceneSwitcherOptions = computed<readonly TwinSwitcherOption[]>(() => [
  {
    value: 'reservoir',
    label: '库区三维（Cesium）',
    icon: Globe2,
    testId: 'single-scene-reservoir',
  },
  {
    value: 'engineering',
    label: supportsJiudianxiaRealDem.value ? '枢纽三维（1:1 实景大坝）' : '枢纽三维（Three.js）',
    icon: Cpu,
    testId: 'single-scene-engineering',
  },
])

const reservoirSelectOptions = computed<readonly TwinSelectOption[]>(() =>
  sites.value.map((site) => ({
    value: site.id,
    label: site.name,
    badge: site.river || site.region || '黄河上游',
  })),
)

const terrainOptions = [
  { value: 'real-dem', label: '1:1 实景大坝' },
  { value: 'dsm', label: 'DSM 试点' },
  { value: 'procedural', label: '示意地形' },
]

const weatherOptions = [
  { value: 'sunny', label: '晴天' },
  { value: 'overcast', label: '阴天' },
  { value: 'rain', label: '雨天' },
  { value: 'fog', label: '雾天' },
] as const

const cameraViews = [
  { id: 'dam', label: '枢纽定位', icon: LocateFixed },
  { id: 'reservoir', label: '库区定位', icon: MapPin },
  { id: 'river', label: '下游定位', icon: ChevronsRight },
] as const

const toolbarActions = computed<readonly TwinMapAction[]>(() => {
  if (activeScene.value === 'reservoir') {
    return [
      { id: 'zoom-in', label: '放大库区视图', icon: 'zoom-in' },
      { id: 'zoom-out', label: '缩小库区视图', icon: 'zoom-out' },
      { id: 'reset-view', label: '复位当前库区', icon: 'reset-view' },
    ]
  }
  return [
    { id: 'cam-dam', label: '枢纽定位', icon: LocateFixed },
    { id: 'cam-reservoir', label: '库区定位', icon: MapPin },
    { id: 'cam-river', label: '下游定位', icon: ChevronsRight },
    { id: 'reset-view', label: '复位当前视角', icon: RotateCcw },
  ]
})

const facilityOrder = new Map(
  [
    'spillway-tunnels',
    'spillway-chute',
    'dam-crest',
    'rockfill-slope',
    'powerhouse',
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
  ['river-gauge', Gauge],
  ['river-gauge-station', Gauge],
  ['environmental-outlet', Droplets],
])

const activeGateCount = computed(() => (activeTerrain.value === 'real-dem' ? jiudianxiaDemGateCount : virtualGateCount))
const visibleGateStates = computed(() => gateStates.value.slice(0, activeGateCount.value))
const openGateCount = computed(() => visibleGateStates.value.filter(Boolean).length)

const damFacilities = computed(() => {
  const source = isRealDemActive.value ? jiudianxiaDemParts : damParts
  return source
    .map((part) => ({
      ...part,
      icon:
        part.gateIndex !== undefined
          ? PanelTopClose
          : part.id.startsWith('chute-') || part.id === 'spillway-chute' || part.id === 'spillway-tunnels'
            ? Waves
            : facilityIcons.get(part.id) ?? Landmark,
      searchText: [
        part.name,
        part.category,
        part.gateIndex !== undefined ? '闸门 开关' : '',
        part.id.startsWith('chute-') || part.id === 'spillway-chute' || part.id === 'spillway-tunnels' ? '溢洪道 泄洪洞 放空洞' : '',
      ].join(' '),
    }))
    .sort((a, b) => (facilityOrder.get(a.id) ?? source.length) - (facilityOrder.get(b.id) ?? source.length))
})

const matchingDamFacilities = computed(() =>
  damFacilities.value.filter((item) => item.searchText.includes(facilityFilter.value.trim())),
)

const monitoringChannels = computed(() =>
  activeSite.value ? getRealReservoirMonitoringChannels(activeSite.value) : [],
)
const monitorChannelColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '监测通道' },
  { key: 'readingLabel', label: '当前值', width: '74px', align: 'center' },
  { key: 'statusLabel', label: '状态', width: '80px', align: 'center' },
]
const monitorChannelRows = computed(() => monitoringChannels.value.map((ch) => ({ ...ch })))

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
  { key: 'name', label: '监控点位（占位）' },
  { key: 'groupLabel', label: '区域', width: '68px', align: 'center' },
  { key: 'statusLabel', label: '通道', width: '86px', align: 'center' },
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

const showBottomTimeline = computed(
  () =>
    Boolean(activeSite.value) &&
    (activeMode.value === 'simulation' || (activeMode.value === 'monitor' && shellStore.monitorShowHistoryTimeline)),
)

const defaultSimLevelM = computed(() => (activeSite.value?.id === 'jiudianxia' ? 2202.0 : 2100.0))
const simLevelMinM = computed(() => (activeSite.value?.id === 'jiudianxia' ? 2145.0 : 2060.0))
const simLevelMaxM = computed(() => (activeSite.value?.id === 'jiudianxia' ? 2206.0 : 2120.0))

function toStatusKind(val: unknown): 'unknown' | 'offline' | 'demo' {
  if (val === 'offline' || val === 'demo') return val
  return 'unknown'
}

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
      sourceLinks.value = data.sources
      catalogState.value = 'ready'
    } catch {
      if (!task.signal.aborted) catalogState.value = 'error'
    }
  },
  { immediate: true },
)

watch(
  [reservoirId, activeSite],
  ([nextId, site]) => {
    selectedPartId.value = null
    facilityFilter.value = ''
    cameraRequest.value = { view: 'dam' }
    gateStates.value = new Array<boolean>(virtualGateCount).fill(false)
    weather.value = 'sunny'
    shellStore.resetReservoirContext(nextId)
    shellStore.simulation.virtualLevelM = nextId === 'jiudianxia' ? 2202.0 : 2100.0
    if (site) {
      const cams = getRealReservoirCameras(site)
      shellStore.selectedCameraId = cams[0]?.id ?? null
    }
  },
  { immediate: true },
)

watch(activeMode, (nextMode, prevMode) => {
  if (prevMode === 'simulation' && nextMode !== 'simulation') {
    shellStore.stopSimulationAndResetVisual()
  }
  if (prevMode === 'monitor' && nextMode !== 'monitor') {
    shellStore.monitorHistoryPlaying = false
  }
  if (prevMode === 'video' && nextMode !== 'video') {
    shellStore.videoPlaying = false
  }
})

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
  narrowScreen?.removeEventListener('change', syncCompact)
  shellStore.stopSimulationAndResetVisual()
  shellStore.monitorHistoryPlaying = false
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

function setScene(nextVal: string) {
  const scene = resolveSingleScene(reservoirId.value, nextVal)
  if (scene === activeScene.value) return
  selectedPartId.value = null
  switchRouteQuery({ scene })
}

function setTerrain(nextVal: string) {
  if (!supportsJiudianxiaRealDem.value) return
  const terrain = resolveSingleTerrain(reservoirId.value, nextVal)
  selectedPartId.value = null
  void router.replace({
    query: {
      ...route.query,
      scene: 'engineering',
      terrain,
    },
  })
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
      scene: resolveSingleScene(nextId, undefined),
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
  const view: DamCamera =
    part.id === 'river-gauge-station' ||
    part.id === 'river-gauge' ||
    part.id === 'environmental-outlet' ||
    part.id === 'powerhouse' ||
    part.id === 'stilling-basin' ||
    part.id === 'spillway-tunnels'
      ? 'river'
      : part.id === 'intake-tower' || part.id === 'intake-yintao' || part.id === 'upstream-face'
        ? 'reservoir'
        : 'dam'
  selectedPartId.value = part.id
  cameraRequest.value = { view, partId: part.id }
}

function setCamera(view: DamCamera) {
  cameraRequest.value = { view }
}

function toggleGate(index: number) {
  gateStates.value = gateStates.value.map((open, i) => (i === index ? !open : open))
}

function closeAllGates() {
  gateStates.value = gateStates.value.map(() => false)
}

function handleSimReset() {
  closeAllGates()
  weather.value = 'sunny'
  cameraRequest.value = { view: 'dam' }
  shellStore.resetSimulationParams()
  shellStore.simulation.virtualLevelM = defaultSimLevelM.value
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

function onToolbarAction(id: string) {
  if (activeScene.value === 'reservoir') {
    if (id === 'zoom-in') sceneHostRef.value?.zoom(1)
    else if (id === 'zoom-out') sceneHostRef.value?.zoom(-1)
    else if (id === 'reset-view') sceneHostRef.value?.fit()
    return
  }
  if (id === 'cam-dam') setCamera('dam')
  else if (id === 'cam-reservoir') setCamera('reservoir')
  else if (id === 'cam-river') setCamera('river')
  else if (id === 'reset-view') setCamera(cameraRequest.value.view)
}
</script>

<template>
  <TwinStyleScope
    theme="industrial-hud"
    family="industrial-hud"
    density="comfortable"
    class="single-scope-root"
    :class="{ 'single-scope-root--timeline': showBottomTimeline }"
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
          :title="compact ? '黄河上游' : '黄河上游数字孪生'"
          :subtitle="
            activeSite
              ? `${activeSite.name} · ${modeMeta[activeMode].label} · ${sceneMeta[activeScene].label}`
              : catalogState === 'loading'
                ? '正在读取工程档案'
                : '未找到目标水库'
          "
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          :compact="compact"
          :status="activeSite ? (activeMode === 'simulation' ? 'demo' : 'unknown') : 'danger'"
          :status-label="activeSite ? modeMeta[activeMode].statusLabel : '目录异常'"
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

      <!-- Unified Spatial Stage: NEVER unmounts when switching monitor / video / simulation -->
      <template #scene>
        <div v-if="catalogState === 'ready' && !activeSite" class="invalid-id-shell" data-testid="invalid-reservoir-state">
          <TwinPanel title="未找到目标水库标识" subtitle="路由参数保护与恢复入口" variant="highlight" badge="BLOCKED" class="invalid-id-card">
            <template #icon><AlertTriangle :size="16" color="#F59E0B" aria-hidden="true" /></template>
            <p class="scope-note">
              路由参数 <code class="twin-tabular">{{ reservoirId }}</code> 不在当前公开工程名录中，系统不会擅自回退渲染其他水库。
            </p>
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
          :show-network="showNetwork"
          :show-enclosed="false"
          :show-cesium-satellite="showCesiumSatellite"
          :dam-title="activeSite ? activeSite.name + (isRealDemActive ? ' · 1:1 实景 DEM 枢纽' : ' · 虚拟枢纽') : undefined"
          :selected-part-id="selectedPartId"
          :gate-states="visibleGateStates"
          :weather="weather"
          :camera-request="cameraRequest"
          :left-rail-open="!shellStore.reservoirLeftCollapsed"
          :right-rail-open="!shellStore.reservoirRightCollapsed"
          :terrain-site="isDsmActive && activeSite ? activeSite.id : undefined"
          :real-dem-model="isRealDemActive"
          @state-change="sceneState = $event"
          @select-site="handleSwitchReservoir"
          @dam-ready="damReady = $event"
          @part-select="selectPart($event?.id ?? null)"
        />
      </template>

      <!-- Non-destructive scene overlays (simulation badge + multi-camera grid overlay) -->
      <template v-if="activeSite" #scene-overlay>
        <div
          v-if="activeMode === 'simulation'"
          class="sim-visual-banner"
          data-testid="single-sim-visual-badge"
          role="status"
        >
          <TwinStatusTag status="demo" label="虚拟仿真 DEMO 隔离态" compact />
          <span>
            {{
              activeScene === 'engineering'
                ? `已开启闸门 ${openGateCount}/${activeGateCount} · 视觉演练不影响实测`
                : '当前为库区 Cesium 视角，切至枢纽三维可驱动实时泄洪与天气演练'
            }}
          </span>
        </div>

        <div
          v-if="activeMode === 'video' && (shellStore.videoPresentation === 'grid-2x2' || shellStore.videoPresentation === 'grid-3x2')"
          class="video-grid-overlay"
          data-testid="single-video-grid-overlay"
        >
          <div class="video-grid-overlay__bar">
            <span class="video-grid-overlay__title">
              多画面只读预览叠层（{{ shellStore.videoPresentation === 'grid-2x2' ? '2×2 四宫格' : '3×2 六宫格' }} · 底层三维场景保持挂载）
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
              :title="tile.cam ? tile.cam.name : `保留画面槽位 #0${tile.slotIndex}`"
              :subtitle="tile.cam ? tile.cam.groupLabel : '未绑定视频源'"
              variant="standard"
              :badge="tile.cam ? 'READ-ONLY' : 'EMPTY'"
            >
              <div class="video-grid-tile-body">
                <Video :size="18" :color="tile.cam ? '#00D8FF' : '#7D95B8'" aria-hidden="true" />
                <span>{{ tile.cam ? `${tile.cam.statusLabel}（只读占位）` : '通道待配置（占位）' }}</span>
              </div>
            </TwinPanel>
          </div>
        </div>
      </template>

      <!-- L04 native floating read-only video player window -->
      <template v-if="showVideoFloat && selectedCamera" #video-float>
        <TwinPanel
          :title="selectedCamera.name"
          :subtitle="`${selectedCamera.groupLabel} · L04 悬浮媒体窗（只读）`"
          variant="highlight"
          badge="READ-ONLY"
          data-testid="single-video-float-player"
        >
          <template #extra>
            <TwinStatusTag :status="selectedCamera.status" :label="selectedCamera.statusLabel" compact />
          </template>
          <div class="video-placeholder-frame" :class="{ 'video-placeholder-frame--active': shellStore.videoPlaying }">
            <Video :size="24" color="#00D8FF" aria-hidden="true" />
            <strong>{{ shellStore.videoPlaying ? '只读播放占位激活态（无实时视频流）' : '只读播放框架（默认暂停）' }}</strong>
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
              {{ shellStore.videoPlaying ? '暂停占位预览' : '预览播放状态' }}
            </TwinButton>
            <span class="scope-note twin-tabular">{{ selectedCamera.resolutionLabel }}</span>
          </div>
        </TwinPanel>
      </template>

      <template v-if="activeSite && (sceneState === 'ready' || damReady)" #toolbar>
        <TwinMapToolbar :actions="toolbarActions" @action="onToolbarAction" />
      </template>

      <!-- A02 Left Rail -->
      <template v-if="activeSite" #left>
        <div :key="activeMode" class="mode-content twin-mode-enter">
          <!-- MODE 1 LEFT: MONITOR -->
          <template v-if="activeMode === 'monitor'">
            <TwinPanel title="单库工程档案" :subtitle="[activeSite.region, activeSite.river, activeSite.kind].filter(Boolean).join(' · ')" frame-style="P04" variant="highlight">
              <TwinMetricGrid :columns="1" :gap="6">
                <TwinMetric label="当前库水位" :value="null" unit="m" quality="missing" variant="compact" observed-at="待接入" />
                <TwinMetric label="实时出库流量" :value="null" unit="m³/s" quality="missing" variant="compact" observed-at="待接入" />
              </TwinMetricGrid>
              <TwinDivider style-id="D01" />
              <dl class="kv-list">
                <div class="kv-list__row">
                  <dt>工程坐标</dt>
                  <dd class="twin-tabular">{{ activeSite.longitude.toFixed(4) }}°E, {{ activeSite.latitude.toFixed(4) }}°N</dd>
                </div>
                <div v-for="spec in activeSite.taoheDetail?.specifications ?? []" :key="spec.label" class="kv-list__row">
                  <dt>{{ spec.label }}</dt>
                  <dd class="twin-tabular">{{ spec.value }}</dd>
                </div>
              </dl>
              <p v-if="activeSite.note" class="scope-note" style="margin-top: 6px">{{ activeSite.note }}</p>
            </TwinPanel>

            <TwinPanel
              v-if="activeScene === 'engineering'"
              title="枢纽构筑物定位"
              subtitle="点击联动三维视角与信息浮窗"
              frame-style="P04"
              data-testid="single-monitor-facilities"
            >
              <label class="hud-search-wrap">
                <Search :size="14" class="search-icon" aria-hidden="true" />
                <span class="sr-only">搜索本库设施</span>
                <input v-model="facilityFilter" class="hud-search-input twin-focus-ring" placeholder="搜索泄洪洞、厂房、取水塔…" />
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

            <TwinPanel v-else title="库区空间图层（Cesium）" frame-style="P04">
              <div class="cesium-layer-toggles">
                <label><input v-model="showNetwork" type="checkbox" /> 河网水系</label>
                <label><input v-model="showCesiumSatellite" type="checkbox" /> Sentinel-2 卫星叠层</label>
              </div>
              <TwinButton size="sm" variant="chamfer" block style="margin-top: 8px" @click="setScene('engineering')">
                <template #icon><Cpu :size="14" /></template>
                切至枢纽三维定位构筑物
              </TwinButton>
            </TwinPanel>

            <TwinPanel title="历史回放与相邻梯级" frame-style="P04" variant="structural">
              <TwinSwitch
                v-model="shellStore.monitorShowHistoryTimeline"
                label="开启历史回溯时间轴（#timeline）"
                size="sm"
                data-testid="single-history-toggle"
              />
              <ul v-if="activeSite.taoheDetail?.relations.length" class="relations-list">
                <li v-for="rel in activeSite.taoheDetail.relations" :key="rel">{{ rel }}</li>
              </ul>
            </TwinPanel>
          </template>

          <!-- MODE 2 LEFT: VIDEO -->
          <template v-else-if="activeMode === 'video'">
            <TwinPanel
              title="监控点位目录"
              subtitle="只读占位点位 · 点击可同步三维视角"
              variant="highlight"
              badge="READ-ONLY"
              frame-style="P04"
              data-testid="single-video-directory"
            >
              <div class="search-stack">
                <div class="hud-search-wrap">
                  <Search :size="13" class="search-icon" aria-hidden="true" />
                  <input
                    v-model="shellStore.videoSearch"
                    type="text"
                    class="hud-search-input twin-focus-ring"
                    placeholder="筛选点位名称或区域…"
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

                <TwinSegmented
                  v-model="shellStore.videoGroupFilter"
                  :options="videoGroupOptions"
                  size="sm"
                  aria-label="摄像头分区筛选"
                />

                <TwinTable
                  :columns="cameraColumns"
                  :rows="filteredCameras"
                  row-key="id"
                  variant="segmented"
                  :selected-key="selectedCamera?.id ?? null"
                  max-height="260px"
                  empty-text="未找到匹配的监控点位"
                  data-testid="single-video-table"
                  @select="onCameraSelect"
                >
                  <template #cell-statusLabel="{ row }">
                    <TwinStatusTag
                      :status="toStatusKind(row.status)"
                      :label="String(row.statusLabel)"
                      compact
                    />
                  </template>
                </TwinTable>
              </div>
            </TwinPanel>
          </template>

          <!-- MODE 3 LEFT: SIMULATION -->
          <template v-else>
            <TwinPanel
              title="虚拟仿真隔离域"
              subtitle="与真实监测严格隔离 · 视觉演练"
              variant="highlight"
              badge="DEMO"
              frame-style="P04"
              data-testid="single-sim-isolation-banner"
            >
              <div class="sim-isolation-box">
                <TwinStatusTag status="demo" label="source: simulated · 非真实调度控制" compact />
                <p class="scope-note">
                  当前闸门放水、天气与库水位滑块仅驱动前端三维可视化演示，不承诺水动力数值计算，也不下发任何真实设备控制指令。
                </p>
              </div>
              <div class="sim-snapshot-row">
                <div class="sim-snapshot-meta">
                  <strong class="twin-tabular">{{ shellStore.simulation.initialSnapshotId }}</strong>
                  <span class="scope-note">{{ shellStore.simulation.snapshotCreatedAt }}</span>
                </div>
                <TwinButton
                  size="sm"
                  variant="chamfer"
                  data-testid="single-sim-snapshot-btn"
                  @click="shellStore.createSimulationSnapshot(activeSite.id)"
                >
                  新建快照
                </TwinButton>
              </div>
            </TwinPanel>

            <TwinPanel title="三维场景控制" frame-style="P04" data-testid="single-sim-scene-panel">
              <div v-if="activeScene === 'reservoir'" class="sim-switch-hint">
                <p class="scope-note">当前位于库区 Cesium 地球视角。切换至枢纽三维（Three.js）即可实时控制泄洪闸门、射流动画与天气光影。</p>
                <TwinButton
                  size="sm"
                  variant="armor"
                  block
                  data-testid="single-sim-switch-engineering"
                  @click="setScene('engineering')"
                >
                  <template #icon><Cpu :size="14" /></template>
                  切至枢纽三维（Three.js）
                </TwinButton>
              </div>
              <template v-else>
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
                    <template #icon><component :is="view.icon" :size="16" aria-hidden="true" /></template>
                    {{ view.label }}
                  </TwinButton>
                  <TwinButton size="sm" variant="wireframe" block :disabled="!damReady" @click="setCamera(cameraRequest.view)">
                    <template #icon><RotateCcw :size="16" aria-hidden="true" /></template>
                    复位
                  </TwinButton>
                </div>

                <div class="sim-weather-grid" role="group" aria-label="模拟天气">
                  <TwinButton
                    v-for="opt in weatherOptions"
                    :key="opt.value"
                    size="sm"
                    variant="wireframe"
                    :data-testid="`single-weather-${opt.value}`"
                    :selected="weather === opt.value"
                    :aria-pressed="weather === opt.value"
                    :disabled="!damReady"
                    @click="weather = opt.value"
                  >
                    {{ opt.label }}
                  </TwinButton>
                </div>

                <TwinSegmented
                  v-if="supportsJiudianxiaRealDem"
                  class="sim-terrain-switch"
                  data-testid="single-terrain-switch"
                  :options="terrainOptions"
                  :model-value="activeTerrain"
                  size="sm"
                  aria-label="地形模型切换"
                  @update:model-value="setTerrain"
                />
              </template>
            </TwinPanel>

            <TwinPanel
              v-if="activeScene === 'engineering'"
              title="演示闸门与泄洪控制"
              status="demo"
              status-label="演示"
              frame-style="P04"
              data-testid="single-sim-gate-panel"
            >
              <div class="sim-gate-grid" role="group" aria-label="逐孔启闭">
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
                  <span>{{ index + 1 }} 号闸</span>
                  <small :class="{ 'gate-open': open }">{{ open ? '开启 · 放水' : '关闭' }}</small>
                </TwinButton>
              </div>
              <TwinButton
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

      <!-- A02 Right Rail -->
      <template v-if="activeSite" #right>
        <!-- Persistent Flat 3-Mode Business Switcher (NEVER unmounts central scene!) -->
        <TwinPanel
          title="平级业务模式切换"
          subtitle="切换模式不卸载中央空间场景"
          variant="highlight"
          frame-style="P04"
          class="mode-panel-card"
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
          <!-- MODE 1 RIGHT: MONITOR -->
          <template v-if="activeMode === 'monitor'">
            <TwinPanel title="监测通道与设备状态" subtitle="缺失项显式标注“— / 待接入”" frame-style="P04">
              <TwinTable
                :columns="monitorChannelColumns"
                :rows="monitorChannelRows"
                row-key="id"
                variant="segmented"
                max-height="190px"
                data-testid="single-monitor-channels"
                @select="onMonitorChannelSelect"
              >
                <template #cell-statusLabel="{ row }">
                  <TwinStatusTag :status="toStatusKind(row.status)" :label="String(row.statusLabel)" compact />
                </template>
              </TwinTable>
            </TwinPanel>

            <TwinPanel title="径流监测" frame-style="P04" class="monitor-chart-panel">
              <div class="chart-scope"><span>历史径流过程（近 30 天）</span><small>m³/s</small></div>
              <TwinChart kind="C02" height="118px" empty empty-text="径流监测数据待接入" />
            </TwinPanel>

            <TwinPanel title="历史水位" frame-style="P04" class="monitor-chart-panel">
              <div class="chart-scope"><span>历史水位过程（近 30 天）</span><small>m</small></div>
              <TwinChart kind="C02" height="118px" empty empty-text="历史水位数据待接入" />
            </TwinPanel>

            <TwinPanel v-if="sourceLinks.length" title="公开资料来源" frame-style="P04" variant="structural">
              <ul class="source-list">
                <li v-for="src in sourceLinks.slice(0, 4)" :key="src.url">
                  <a :href="src.url" target="_blank" rel="noreferrer">{{ src.name }}</a>
                </li>
              </ul>
            </TwinPanel>
          </template>

          <!-- MODE 2 RIGHT: VIDEO -->
          <template v-else-if="activeMode === 'video'">
            <TwinPanel title="画面排布（非破坏性叠层）" subtitle="多画面叠层时底层三维场景保持挂载" frame-style="P04">
              <TwinSegmented
                v-model="shellStore.videoPresentation"
                :options="videoPresentationOptions"
                size="sm"
                aria-label="视频监控画面排布方式"
                data-testid="single-video-presentation"
              />
              <TwinDivider style-id="D01" />
              <dl v-if="selectedCamera" class="kv-list">
                <div class="kv-list__row">
                  <dt>当前选中点位</dt>
                  <dd>{{ selectedCamera.name }}</dd>
                </div>
                <div class="kv-list__row">
                  <dt>所属分区</dt>
                  <dd>{{ selectedCamera.groupLabel }}</dd>
                </div>
                <div class="kv-list__row">
                  <dt>接入状态</dt>
                  <dd>{{ selectedCamera.statusLabel }}</dd>
                </div>
                <div class="kv-list__row">
                  <dt>能力边界</dt>
                  <dd>仅只读预览框 · 无 AI/PTZ</dd>
                </div>
              </dl>
            </TwinPanel>
          </template>

          <!-- MODE 3 RIGHT: SIMULATION -->
          <template v-else>
            <TwinPanel title="基准实测 vs 虚拟参数对照" subtitle="实测待接入与演示参数严格分列" frame-style="P04" variant="structural">
              <dl class="kv-list">
                <div class="kv-list__row">
                  <dt>实测基准水位</dt>
                  <dd class="twin-tabular">— / 待接入</dd>
                </div>
                <div class="kv-list__row">
                  <dt>虚拟演示水位 (DEMO)</dt>
                  <dd class="twin-tabular highlight-val">
                    {{ (shellStore.simulation.virtualLevelM ?? defaultSimLevelM).toFixed(1) }} m
                  </dd>
                </div>
                <div class="kv-list__row">
                  <dt>开启泄洪孔数</dt>
                  <dd class="twin-tabular highlight-val">{{ openGateCount }} / {{ activeGateCount }}</dd>
                </div>
              </dl>
              <TwinDivider style-id="D01" />
              <TwinSectionTitle title="视觉演示设定（仅作对照展示）" variant="T04" compact />
              <TwinSlider
                :model-value="shellStore.simulation.virtualLevelM ?? defaultSimLevelM"
                label="虚拟参考水位（DEMO）"
                unit="m"
                :min="simLevelMinM"
                :max="simLevelMaxM"
                :step="0.5"
                data-testid="single-sim-level-slider"
                @update:model-value="(v) => { shellStore.simulation.virtualLevelM = v }"
              />
            </TwinPanel>

            <TwinPanel title="推演时钟控制" subtitle="联动底部相对仿真时钟（T+00:00:00）" frame-style="P04">
              <div class="sim-controls-row">
                <TwinButton
                  size="sm"
                  :variant="shellStore.simulation.playing ? 'wireframe' : 'armor'"
                  data-testid="single-sim-play-toggle"
                  @click="shellStore.simulation.playing = !shellStore.simulation.playing"
                >
                  <template #icon>
                    <Pause v-if="shellStore.simulation.playing" :size="13" />
                    <Play v-else :size="13" />
                  </template>
                  {{ shellStore.simulation.playing ? '暂停' : '开始演示' }}
                </TwinButton>
                <TwinButton size="sm" variant="wireframe" data-testid="single-sim-reset-btn" @click="handleSimReset">
                  <template #icon><RotateCcw :size="13" /></template>
                  复位
                </TwinButton>
                <TwinButton
                  size="sm"
                  variant="wireframe"
                  tone="warning"
                  @click="shellStore.stopSimulationAndResetVisual()"
                >
                  <template #icon><Square :size="13" /></template>
                  停止
                </TwinButton>
              </div>
            </TwinPanel>
          </template>
        </div>
      </template>

      <!-- Independent Spatial Scene Switcher (L04 #scene-switcher, preserves active business mode!) -->
      <template v-if="activeSite" #scene-switcher>
        <TwinModuleSwitcher
          :model-value="activeScene"
          :options="sceneSwitcherOptions"
          variant="dock"
          size="sm"
          aria-label="单库空间场景引擎切换"
          data-testid="single-scene-switcher"
          @update:model-value="setScene"
        />
      </template>

      <!-- Conditional Bottom Timeline -->
      <template v-if="showBottomTimeline" #timeline>
        <TwinTimeController
          v-if="activeMode === 'monitor'"
          v-model="shellStore.monitorHistoryCursor"
          v-model:playing="shellStore.monitorHistoryPlaying"
          :min="0"
          :max="1440"
          :step="30"
          mode="history"
          layout="bottom-bar"
          range-label="历史回溯演练（实测待接入）"
        />
        <TwinTimeController
          v-else
          v-model="shellStore.simulation.elapsedSeconds"
          v-model:playing="shellStore.simulation.playing"
          v-model:speed="shellStore.simulation.speed"
          :min="0"
          :max="3600"
          :step="60"
          mode="simulation"
          layout="bottom-bar"
          range-label="相对仿真时钟 · 隔离实测时间"
        />
      </template>
    </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.single-scope-root {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  --virtual-dam-notice-bottom: 66px;
}

.single-scope-root--timeline {
  --virtual-dam-notice-bottom: 132px;
}

.single-header--weather :deep(.twin-header__meta) {
  display: none;
}

.header-select-wrap {
  width: 176px;
}

.mode-content {
  display: flex;
  flex-direction: column;
  gap: var(--twin-gap);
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

.scope-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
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

.facility-list {
  display: grid;
  gap: 4px;
  margin-top: 8px;
  max-height: min(28dvh, 240px);
  overflow-y: auto;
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

.cesium-layer-toggles {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
}

.cesium-layer-toggles label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.relations-list,
.source-list {
  margin: 8px 0 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--twin-color-muted);
}

.source-list a {
  color: #9ce6ff;
}

.chart-scope {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 6px;
  font-size: 12px;
}

.chart-scope small {
  color: var(--twin-color-muted);
}

.sim-visual-banner {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: rgba(var(--twin-color-bg-rgb), 0.9);
  border: 1px solid var(--twin-color-accent);
  font-size: 12px;
  color: var(--twin-color-text);
  pointer-events: auto;
}

.sim-isolation-box {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 8px;
  margin-bottom: 8px;
  background: rgba(var(--twin-color-accent-rgb), 0.08);
  border: 1px solid rgba(var(--twin-color-accent-rgb), 0.35);
}

.sim-snapshot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sim-snapshot-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: 12px;
}

.sim-switch-hint {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sim-camera-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 8px;
}

.sim-weather-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
}

.sim-terrain-switch {
  margin-top: 8px;
}

.sim-gate-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}

.sim-gate-grid :deep(.twin-btn__content),
.sim-gate-grid :deep(.twin-btn__label) {
  width: 100%;
}

.sim-gate-grid :deep(.twin-btn__label) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
}

.sim-gate-grid small {
  font-size: 0.68rem;
}

.sim-gate-grid .gate-open {
  color: #8afaed;
}

.sim-controls-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.video-placeholder-frame {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 156px;
  padding: 14px;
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
  bottom: 76px;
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
