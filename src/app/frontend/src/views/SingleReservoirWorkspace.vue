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
  Gauge,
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
import type { DamCamera, DamWeather } from '@/engines/three/virtualDam'
import { damParts, virtualGateCount, type DamPart } from '@/engines/three/virtualDamParts'
import { getRealSceneDescriptor } from '@/data/realSceneRegistry'
import { useAppShellStore, type VideoPresentationKind } from '@/stores/appShell'
import type { BusinessMode } from '@/types/contracts'

const TwinChart = defineAsyncComponent(() => import('@twin-ui/charts/TwinChart.vue'))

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
const gateStates = ref(new Array<boolean>(virtualGateCount).fill(false))

const reservoirId = computed(() => String(route.params.reservoirId ?? ''))
const activeSite = computed(() => sites.value.find((s) => s.id === reservoirId.value) ?? null)
const activeMode = computed<BusinessMode>(() => normalizeSingleMode(route.query.mode))
const activeScene = computed<SingleSceneKind>(() => resolveSingleScene(reservoirId.value, route.query.scene))
const activeTerrain = computed<DamTerrainVariant>(() => resolveSingleTerrain(reservoirId.value))
const activeHostEngine = computed(() => resolveHostEngine('reservoir', { singleScene: activeScene.value }))
const fromOverviewEngine = computed(() => normalizeOverviewEngine(route.query.fromEngine))

const isRealDemActive = computed(() => activeScene.value === 'engineering' && activeTerrain.value === 'real-dem')
const activeRealDescriptor = computed(() => (isRealDemActive.value ? getRealSceneDescriptor(reservoirId.value) : undefined))

const modeMeta: Record<BusinessMode, { label: string; statusLabel: string }> = {
  monitor: { label: '运行监测', statusLabel: '运行监测' },
  video: { label: '视频监控', statusLabel: '视频监控' },
  simulation: { label: '虚拟仿真', statusLabel: '仿真演示' },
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
  { id: 'dam', label: '枢纽定位', icon: LocateFixed },
  { id: 'reservoir', label: '库区定位', icon: MapPin },
  { id: 'river', label: '下游定位', icon: ChevronsRight },
] as const

const toolbarActions = computed<readonly TwinMapAction[]>(() => {
  if (activeScene.value === 'reservoir') {
    return [
      { id: 'zoom-in', label: '放大视图', icon: 'zoom-in' },
      { id: 'zoom-out', label: '缩小视图', icon: 'zoom-out' },
      { id: 'reset-view', label: '复位视角', icon: 'reset-view' },
    ]
  }
  return [
    { id: 'cam-dam', label: '枢纽定位', icon: LocateFixed },
    { id: 'cam-reservoir', label: '库区定位', icon: MapPin },
    { id: 'cam-river', label: '下游定位', icon: ChevronsRight },
    { id: 'reset-view', label: '复位视角', icon: RotateCcw },
  ]
})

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
    items.push({ label: '所属流域', value: site.river || '黄河上游' })
    items.push({ label: '所在区域', value: site.region || '—' })
    items.push({ label: '工程类别', value: site.kind || '水利枢纽' })
  }
  items.push({
    label: '坝址坐标',
    value: `${site.longitude.toFixed(2)}°E, ${site.latitude.toFixed(2)}°N`,
  })
  return items
})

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

const monitoringChannels = computed(() =>
  activeSite.value ? getRealReservoirMonitoringChannels(activeSite.value) : [],
)
const monitorChannelColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '测点' },
  { key: 'readingLabel', label: '当前值', width: '54px', align: 'center' },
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
const simLevelMinM = computed(() => activeRealDescriptor.value?.simLevelMinM ?? 2060.0)
const simLevelMaxM = computed(() => activeRealDescriptor.value?.simLevelMaxM ?? 2120.0)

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
    const siteDesc = getRealSceneDescriptor(nextId)
    gateStates.value = new Array<boolean>(Math.max(virtualGateCount, siteDesc?.gateCount ?? virtualGateCount)).fill(false)
    weather.value = 'sunny'
    shellStore.resetReservoirContext(nextId)
    shellStore.simulation.virtualLevelM = siteDesc?.defaultSimLevelM ?? 2100.0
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
  cameraRequest.value = { view }
}

function toggleGate(index: number) {
  gateStates.value = Array.from({ length: Math.max(gateStates.value.length, activeGateCount.value) }, (_, i) =>
    i === index ? !gateStates.value[i] : Boolean(gateStates.value[i]),
  )
}

function closeAllGates() {
  gateStates.value = new Array<boolean>(Math.max(virtualGateCount, activeGateCount.value)).fill(false)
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
          :left-rail-open="!shellStore.reservoirLeftCollapsed"
          :right-rail-open="!shellStore.reservoirRightCollapsed"
          :real-dem-model="isRealDemActive"
          :show-terrain-notice="false"
          @state-change="sceneState = $event"
          @select-site="handleSwitchReservoir"
          @dam-ready="damReady = $event"
          @part-select="selectPart($event?.id ?? null)"
        />
      </template>

      <template v-if="activeSite" #scene-overlay>
        <div
          v-if="activeMode === 'simulation'"
          class="sim-visual-banner"
          data-testid="single-sim-visual-badge"
          role="status"
        >
          <TwinStatusTag status="demo" label="虚拟仿真" compact />
          <span>已开启闸门 {{ openGateCount }}/{{ activeGateCount }}</span>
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

      <template v-if="activeSite && (sceneState === 'ready' || damReady)" #toolbar>
        <TwinMapToolbar :actions="toolbarActions" @action="onToolbarAction" />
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
                <div class="kpi-cell">
                  <div class="kpi-cell__head">
                    <span>当前水位</span>
                    <TwinStatusTag status="unknown" label="待接入" compact />
                  </div>
                  <div class="kpi-cell__val twin-tabular">— <small>m</small></div>
                </div>
                <div class="kpi-cell">
                  <div class="kpi-cell__head">
                    <span>出库流量</span>
                    <TwinStatusTag status="unknown" label="待接入" compact />
                  </div>
                  <div class="kpi-cell__val twin-tabular">— <small>m³/s</small></div>
                </div>
              </div>
              <dl class="spec-grid">
                <div v-for="spec in engineeringSpecs" :key="spec.label" class="spec-item">
                  <dt>{{ spec.label }}</dt>
                  <dd class="twin-tabular">{{ spec.value }}</dd>
                </div>
              </dl>
            </TwinPanel>

            <TwinPanel
              title="枢纽构筑物"
              frame-style="P04"
              class="panel-fill"
              data-testid="single-monitor-facilities"
            >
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
              badge="DEMO"
              variant="highlight"
              frame-style="P04"
              class="panel-fixed"
              data-testid="single-sim-scene-panel"
            >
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
                  <template #icon><component :is="view.icon" :size="15" aria-hidden="true" /></template>
                  {{ view.label }}
                </TwinButton>
                <TwinButton size="sm" variant="wireframe" block :disabled="!damReady" @click="setCamera(cameraRequest.view)">
                  <template #icon><RotateCcw :size="15" aria-hidden="true" /></template>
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

              <TwinDivider style-id="D01" />

              <div class="sim-snapshot-row" data-testid="single-sim-isolation-banner">
                <span class="sim-snapshot-id twin-tabular">{{ shellStore.simulation.initialSnapshotId }}</span>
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

            <TwinPanel
              title="闸门控制"
              status="demo"
              status-label="演示"
              frame-style="P04"
              class="panel-fixed"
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
                  <small :class="{ 'gate-open': open }">{{ open ? '开启' : '关闭' }}</small>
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
          <!-- MODE 1 RIGHT: MONITOR -->
          <template v-if="activeMode === 'monitor'">
            <TwinPanel title="监测通道" frame-style="P04" class="panel-fixed">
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

            <TwinPanel title="径流监测" unit="m³/s" frame-style="P04" class="panel-fill">
              <div class="chart-fill">
                <TwinChart kind="C02" height="100%" empty empty-text="径流监测待接入" />
              </div>
            </TwinPanel>

            <TwinPanel title="历史水位" unit="m" frame-style="P04" class="panel-fill">
              <div class="chart-fill">
                <TwinChart kind="C02" height="100%" empty empty-text="历史水位待接入" />
              </div>
            </TwinPanel>
          </template>

          <!-- MODE 2 RIGHT: VIDEO -->
          <template v-else-if="activeMode === 'video'">
            <TwinPanel title="画面排布" frame-style="P04" class="panel-fixed">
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
              <dl class="kv-list">
                <div class="kv-list__row">
                  <dt>实测水位</dt>
                  <dd class="twin-tabular">—</dd>
                </div>
                <div class="kv-list__row">
                  <dt>模拟水位</dt>
                  <dd class="twin-tabular highlight-val">
                    {{ (shellStore.simulation.virtualLevelM ?? defaultSimLevelM).toFixed(1) }} m
                  </dd>
                </div>
                <div class="kv-list__row">
                  <dt>开启闸门</dt>
                  <dd class="twin-tabular highlight-val">{{ openGateCount }} / {{ activeGateCount }}</dd>
                </div>
              </dl>
              <TwinDivider style-id="D01" />
              <TwinSlider
                :model-value="shellStore.simulation.virtualLevelM ?? defaultSimLevelM"
                label="模拟水位"
                unit="m"
                :min="simLevelMinM"
                :max="simLevelMaxM"
                :step="0.5"
                data-testid="single-sim-level-slider"
                @update:model-value="(v) => { shellStore.simulation.virtualLevelM = v }"
              />
            </TwinPanel>

            <TwinPanel title="推演控制" frame-style="P04" class="panel-fixed">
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
                  {{ shellStore.simulation.playing ? '暂停' : '开始' }}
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
  gap: 4px;
  font-size: 11px;
  color: var(--twin-color-muted);
}

.kpi-cell__val {
  margin-top: 4px;
  font-size: 16px;
  font-weight: 700;
  color: var(--twin-color-text);
  line-height: 1.1;
}

.kpi-cell__val small {
  font-size: 11px;
  font-weight: 400;
  color: var(--twin-color-muted);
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
  padding-top: 5px;
  padding-bottom: 5px;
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

.sim-snapshot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sim-snapshot-id {
  font-size: 11.5px;
  color: var(--twin-color-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
