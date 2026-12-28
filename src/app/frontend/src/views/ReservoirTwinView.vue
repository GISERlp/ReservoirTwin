<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Box,
  Cpu,
  Globe2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  Video,
  X,
} from '@lucide/vue'
import {
  TwinButton,
  TwinDivider,
  TwinFloatingInfoCard,
  TwinHeader,
  TwinLayerControl,
  TwinLayout,
  TwinLegend,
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
  TwinChart,
  type TwinChartDataInput,
  type TwinLayerItem,
  type TwinLegendItem,
  type TwinMapAction,
  type TwinSelectOption,
  type TwinSwitcherOption,
  type TwinTableColumn,
} from '@reservoirtwin/twin-ui'
import BusinessSceneStage from '@/components/BusinessSceneStage.vue'
import { useAppShellStore, type VideoPresentationKind } from '@/stores/appShell'
import {
  DEMO_RESERVOIR_CATALOG,
  VALID_BUSINESS_MODES,
  VALID_SINGLE_SCENES,
  type BusinessMode,
  type SceneFeatureItem,
  type SceneKind,
} from '@/types/contracts'

const route = useRoute()
const router = useRouter()
const shellStore = useAppShellStore()

const sceneRef = ref<InstanceType<typeof BusinessSceneStage> | null>(null)
const layerPopoverOpen = ref(false)

const reservoirId = computed(() => String(route.params.reservoirId ?? ''))

const reservoir = computed(
  () => DEMO_RESERVOIR_CATALOG.find((item) => item.id === reservoirId.value) ?? null,
)

const activeMode = computed<BusinessMode>(() => {
  const raw = String(route.query.mode ?? 'monitor')
  return VALID_BUSINESS_MODES.includes(raw as BusinessMode) ? (raw as BusinessMode) : 'monitor'
})

const activeScene = computed<Exclude<SceneKind, 'basin'>>(() => {
  const raw = String(route.query.scene ?? 'reservoir')
  return VALID_SINGLE_SCENES.includes(raw as Exclude<SceneKind, 'basin'>)
    ? (raw as Exclude<SceneKind, 'basin'>)
    : 'reservoir'
})

const modeMeta: Record<BusinessMode, { label: string; short: string }> = {
  monitor: { label: '运行监测', short: '实时框架与缺失/DEMO显式标注' },
  video: { label: '视频监控', short: '只读播放框架占位（无 AI/云台）' },
  simulation: { label: '虚拟仿真', short: '与实测隔离的可视化推演演示' },
}

const sceneMeta: Record<Exclude<SceneKind, 'basin'>, { short: string; engine: string }> = {
  reservoir: { short: '库区场景', engine: 'P4 Cesium 库区场景' },
  engineering: { short: '枢纽场景', engine: 'P4 Three.js 枢纽场景' },
}

const reservoirSelectOptions: readonly TwinSelectOption[] = DEMO_RESERVOIR_CATALOG.map((item) => ({
  value: item.id,
  label: item.name.replace('（DEMO 占位）', '').replace('（DEMO 空态验证）', ' (空态)'),
  badge: item.code,
}))

const modeSwitcherOptions: readonly TwinSwitcherOption[] = [
  { value: 'monitor', label: '运行监测', icon: Activity, testId: 'mode-tab-monitor' },
  { value: 'video', label: '视频监控', icon: Video, testId: 'mode-tab-video' },
  { value: 'simulation', label: '虚拟仿真', icon: Box, testId: 'mode-tab-simulation' },
]

const sceneSwitcherOptions: readonly TwinSwitcherOption[] = [
  { value: 'reservoir', label: '库区场景（Cesium 占位）', icon: Globe2, testId: 'scene-btn-reservoir' },
  { value: 'engineering', label: '枢纽场景（Three.js 占位）', icon: Cpu, testId: 'scene-btn-engineering' },
]

const RESERVOIR_LAYERS: readonly TwinLayerItem[] = [
  { key: 'terrain', label: '库区地形边界（占位）', color: '#6EC8FF' },
  { key: 'river', label: '水域范围示意（占位）', color: '#00D8FF' },
  { key: 'reservoir', label: '库容等高线（占位）', color: '#22C55E' },
  { key: 'station', label: '水情测站点位（DEMO）', color: '#F59E0B' },
  { key: 'facilities', label: '工程结构/相机点位', color: '#A855F7' },
]

const RESERVOIR_LEGEND_ITEMS: readonly TwinLegendItem[] = [
  { id: 'wl', label: '水情测站（DEMO）', color: '#00D8FF', symbol: 'point' },
  { id: 'eng', label: '工程/监控点位', color: '#F59E0B', symbol: 'point' },
  { id: 'water', label: '水域参考边界', color: '#6EC8FF', symbol: 'line' },
  { id: 'zone', label: '地形范围框', color: '#6EC8FF', symbol: 'fill' },
]

const reservoirMapActions = computed<readonly TwinMapAction[]>(() => [
  { id: 'zoom-in', label: '放大视图', icon: 'zoom-in' },
  { id: 'zoom-out', label: '缩小视图', icon: 'zoom-out' },
  { id: 'reset-view', label: '复位单库视口', icon: 'reset-view' },
  {
    id: 'layers',
    label: '单库图层控制（单一入口）',
    icon: 'layers',
  },
])

const monitorStationColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '设施 / 测点' },
  { key: 'readingLabel', label: '当前值', width: '58px', align: 'center' },
  { key: 'status', label: '质量', width: '58px', align: 'center' },
]

const deviceColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '设备通道（骨架）' },
  { key: 'statusText', label: '状态', width: '68px', align: 'center' },
]

const cameraColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '摄像头点位（占位）' },
  { key: 'groupLabel', label: '区域', width: '56px', align: 'center' },
  { key: 'statusLabel', label: '通道', width: '64px', align: 'center' },
]

const videoGroupOptions = [
  { value: 'all', label: '全部' },
  { value: 'reservoir', label: '库区' },
  { value: 'dam', label: '闸门' },
  { value: 'spillway', label: '泄洪' },
  { value: 'channel', label: '河道' },
]

const videoPresentationOptions: { value: VideoPresentationKind; label: string }[] = [
  { value: 'float', label: '悬浮窗' },
  { value: 'grid-2x2', label: '2×2 宫格' },
  { value: 'grid-3x2', label: '3×2 宫格' },
]

const monitorChartData = computed<TwinChartDataInput>(() => {
  const offset = reservoir.value ? (reservoir.value.cascadeOrder - 1) * 1.4 : 0
  return {
    categories: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'],
    unit: 'm (DEMO)',
    connectNulls: false,
    series: [
      {
        name: '库水位过程（DEMO 示例含断点）',
        data: [
          Number((2594.2 - offset).toFixed(1)),
          Number((2594.5 - offset).toFixed(1)),
          null,
          null,
          Number((2594.8 - offset).toFixed(1)),
          Number((2595.0 - offset).toFixed(1)),
          Number((2594.9 - offset).toFixed(1)),
        ],
      },
    ],
  }
})

const filteredCameras = computed(() => {
  const cams = reservoir.value?.demoCameras ?? []
  const kw = shellStore.videoSearch.trim().toLowerCase()
  const grp = shellStore.videoGroupFilter
  return cams
    .filter((cam) => {
      if (grp !== 'all' && cam.group !== grp) return false
      if (!kw) return true
      return (
        cam.name.toLowerCase().includes(kw) ||
        cam.groupLabel.toLowerCase().includes(kw) ||
        cam.id.toLowerCase().includes(kw)
      )
    })
    .map((cam) => ({ ...cam }))
})

const stationTableRows = computed(() =>
  (reservoir.value?.demoStations ?? []).map((s) => ({ ...s })),
)

const deviceTableRows = computed(() =>
  (reservoir.value?.demoDevices ?? []).map((d) => ({ ...d })),
)

function toStatusKind(val: unknown): 'unknown' | 'offline' | 'demo' {
  if (val === 'offline' || val === 'demo') return val
  return 'unknown'
}

const selectedCamera = computed(() => {
  const cams = reservoir.value?.demoCameras ?? []
  if (cams.length === 0) return null
  return cams.find((c) => c.id === shellStore.selectedCameraId) ?? cams[0]
})

const selectedStation = computed(() => {
  const stations = reservoir.value?.demoStations ?? []
  return stations.find((s) => s.id === shellStore.selectedFeatureId) ?? null
})

const gateAvgPct = computed(() =>
  Math.round(
    ((shellStore.simulation.virtualGateOpeningsPct.gate1 ?? 0) +
      (shellStore.simulation.virtualGateOpeningsPct.gate2 ?? 0)) /
      2,
  ),
)

const simulationOverlay = computed(() => {
  if (!reservoir.value?.hasData || activeMode.value !== 'simulation') return null
  return {
    active: true,
    virtualLevelM: shellStore.simulation.virtualLevelM ?? 2595.0,
    gateAvgPct: gateAvgPct.value,
    elapsedSeconds: shellStore.simulation.elapsedSeconds,
  }
})

const showBottomTimeline = computed(() =>
  Boolean(
    reservoir.value &&
      reservoir.value.hasData &&
      (activeMode.value === 'simulation' ||
        (activeMode.value === 'monitor' && shellStore.monitorShowHistoryTimeline)),
  ),
)

const showVideoFloat = computed(() =>
  Boolean(
    reservoir.value?.hasData &&
      activeMode.value === 'video' &&
      shellStore.videoPresentation === 'float' &&
      selectedCamera.value,
  ),
)

const sceneFeatures = computed<SceneFeatureItem[]>(() => {
  const res = reservoir.value
  if (!res || !res.hasData) return []

  if (activeMode.value === 'monitor') {
    return res.demoStations.map((st) => ({
      id: st.id,
      label: st.name.replace('（DEMO 占位）', ''),
      kind: st.kind === 'deformation' || st.kind === 'seepage' ? 'anomaly' : 'point',
      layerKey: st.layerKey,
      xPct: st.xPct,
      yPct: st.yPct,
      status: st.status,
      value: '待接入',
    }))
  }

  if (activeMode.value === 'video') {
    return res.demoCameras.map((cam) => ({
      id: cam.id,
      label: cam.name.replace('（DEMO 占位）', ''),
      kind: 'equipment',
      layerKey: 'facilities',
      xPct: cam.xPct,
      yPct: cam.yPct,
      status: cam.status,
      value: cam.groupLabel,
    }))
  }

  return [
    {
      id: `${res.id}-sim-level`,
      label: '虚拟库水标尺（演示）',
      kind: 'metric-bubble',
      layerKey: 'river',
      xPct: 44,
      yPct: 42,
      status: 'demo',
      value: (shellStore.simulation.virtualLevelM ?? 2595).toFixed(1),
      unit: 'm',
    },
    {
      id: `${res.id}-sim-gate`,
      label: '闸门虚拟开度指示',
      kind: 'equipment',
      layerKey: 'facilities',
      xPct: 60,
      yPct: 56,
      status: 'demo',
      value: `${gateAvgPct.value}%`,
    },
  ]
})

const effectiveSelectedFeatureId = computed(() => {
  if (activeMode.value === 'video') {
    return selectedCamera.value?.id ?? null
  }
  return shellStore.selectedFeatureId
})

const gridTiles = computed(() => {
  const count = shellStore.videoPresentation === 'grid-3x2' ? 6 : 4
  const cams = reservoir.value?.demoCameras ?? []
  return Array.from({ length: count }, (_, idx) => {
    const cam = cams[idx] ?? null
    return {
      slotIndex: idx + 1,
      cam,
    }
  })
})

watch(
  reservoirId,
  (nextId) => {
    layerPopoverOpen.value = false
    if (DEMO_RESERVOIR_CATALOG.some((r) => r.id === nextId)) {
      shellStore.resetReservoirContext(nextId)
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

onBeforeUnmount(() => {
  shellStore.stopSimulationAndResetVisual()
  shellStore.monitorHistoryPlaying = false
  shellStore.videoPlaying = false
})

let pendingSwitch: { mode: BusinessMode; scene: typeof activeScene.value } | undefined

async function switchView(change: Partial<NonNullable<typeof pendingSwitch>>) {
  const current = pendingSwitch ?? { mode: activeMode.value, scene: activeScene.value }
  const next = { ...current, ...change }
  if (next.mode === current.mode && next.scene === current.scene) return

  pendingSwitch = next
  try {
    await router.push({
      name: 'reservoir-twin',
      params: { reservoirId: reservoirId.value },
      query: { ...route.query, ...next },
    })
  } finally {
    if (pendingSwitch === next) pendingSwitch = undefined
  }
}

function setMode(nextVal: string) {
  return switchView({
    mode: VALID_BUSINESS_MODES.includes(nextVal as BusinessMode) ? nextVal as BusinessMode : 'monitor',
  })
}

function setScene(nextVal: string) {
  const scene = nextVal as typeof activeScene.value
  return switchView({ scene: VALID_SINGLE_SCENES.includes(scene) ? scene : 'reservoir' })
}

function handleSwitchReservoir(nextIdVal: string | number | null) {
  if (!nextIdVal) return
  const nextId = String(nextIdVal)
  if (nextId === reservoirId.value) return
  router.push({
    name: 'reservoir-twin',
    params: { reservoirId: nextId },
    query: { mode: activeMode.value, scene: activeScene.value },
  })
}

function backToOverview() {
  router.push({ name: 'basin-overview', query: { demo: '1' } })
}

function onFeatureSelect(featureId: string) {
  if (activeMode.value === 'video') {
    shellStore.selectedCameraId = featureId
    return
  }
  shellStore.selectedFeatureId = featureId
}

function onTableStationSelect(key: string | number) {
  const id = String(key)
  shellStore.selectedFeatureId = id
  sceneRef.value?.dispatchCommand({ type: 'focus', featureId: id })
}

function onTableCameraSelect(key: string | number) {
  const id = String(key)
  shellStore.selectedCameraId = id
  sceneRef.value?.dispatchCommand({ type: 'focus', featureId: id })
}

function onCanvasPick(_coords: { x: number; y: number }) {
  layerPopoverOpen.value = false
}

function onToolbarAction(id: string) {
  if (id === 'layers') {
    layerPopoverOpen.value = !layerPopoverOpen.value
    return
  }
  if (id === 'zoom-in') sceneRef.value?.dispatchCommand({ type: 'zoom', direction: 'in' })
  else if (id === 'zoom-out') sceneRef.value?.dispatchCommand({ type: 'zoom', direction: 'out' })
  else if (id === 'reset-view') sceneRef.value?.dispatchCommand({ type: 'reset-view' })
}

function handleSimReset() {
  shellStore.resetSimulationParams()
}
</script>

<template>
  <TwinStyleScope theme="industrial-hud" family="industrial-hud" density="comfortable" class="biz-scope-root">
  <TwinLayout
    template="L04"
    entrance
    v-model:left-collapsed="shellStore.reservoirLeftCollapsed"
    v-model:right-collapsed="shellStore.reservoirRightCollapsed"
    :show-left="Boolean(reservoir)"
    :show-right="Boolean(reservoir)"
    :show-timeline="showBottomTimeline"
  >
    <!-- Global Header Bar (H-11 telemetry-circuit + full fx + symmetric pulse; Studio runs in :5181) -->
    <template #header>
      <TwinHeader
        title="水库流域数字孪生系统"
        :subtitle="
          reservoir
            ? `${reservoir.name} · ${modeMeta[activeMode].label} · ${sceneMeta[activeScene].short}`
            : '无效水库标识 · 参数保护'
        "
        variant="telemetry-circuit"
        fx="full"
        pulse-mode="symmetric"
        timestamp="2026.12.02 DEMO"
        :status="reservoir ? (reservoir.hasData ? 'demo' : 'unknown') : 'danger'"
        :status-label="reservoir ? (reservoir.hasData ? 'P2 单库孪生' : '空态站点') : '路由参数异常'"
      >
        <template #left>
          <TwinButton
            variant="wireframe"
            size="sm"
            data-testid="back-to-overview-btn"
            @click="backToOverview"
          >
            <template #icon><ArrowLeft :size="13" aria-hidden="true" /></template>
            返回流域
          </TwinButton>

          <div v-if="reservoir" class="header-select-wrap" data-testid="reservoir-switcher-wrap">
            <TwinSelect
              :model-value="reservoir.id"
              :options="reservoirSelectOptions"
              size="small"
              aria-label="切换单体水库"
              data-testid="reservoir-switcher"
              @update:model-value="handleSwitchReservoir"
            />
          </div>
        </template>
      </TwinHeader>
    </template>

    <!-- Persistently Mounted Central Scene (NEVER unmounted across mode/scene switches when valid) -->
    <template #scene>
      <div v-if="!reservoir" class="invalid-id-shell" data-testid="invalid-reservoir-state">
        <TwinPanel
          title="未找到目标水库标识"
          subtitle="路由参数保护与恢复入口"
          variant="highlight"
          badge="BLOCKED"
          class="invalid-id-card"
        >
          <template #icon>
            <AlertTriangle :size="16" color="#F59E0B" aria-hidden="true" />
          </template>
          <p class="invalid-id-text">
            路由参数 <code class="twin-tabular">{{ reservoirId }}</code> 不在当前可用目录中。按工程规范，系统不会擅自回退渲染另一座水库的数据。
          </p>
          <TwinButton variant="armor" data-testid="invalid-recover-btn" @click="backToOverview">
            <template #icon><ArrowLeft :size="14" aria-hidden="true" /></template>
            返回流域综合态势
          </TwinButton>
        </TwinPanel>
      </div>

      <BusinessSceneStage
        v-else
        ref="sceneRef"
        :scene-kind="activeScene"
        :mode="activeMode"
        :headline="`${reservoir.name} · ${sceneMeta[activeScene].short} · ${modeMeta[activeMode].label}`"
        :engine-target="sceneMeta[activeScene].engine"
        :visible-layers="shellStore.reservoirVisibleLayers"
        :features="sceneFeatures"
        :selected-feature-id="effectiveSelectedFeatureId"
        v-model:viewport="shellStore.reservoirViewport"
        :simulation-overlay="simulationOverlay"
        :show-cascade-arrows="false"
        @select-feature="onFeatureSelect"
        @canvas-pick="onCanvasPick"
      />
    </template>

    <!-- Non-blocking Spatial Popover / Read-only Video Overlay inside Scene Overlay Layer -->
    <template v-if="reservoir && reservoir.hasData" #scene-overlay>
      <!-- Monitor Selected Station Floating Card -->
      <div
        v-if="activeMode === 'monitor' && selectedStation"
        class="reservoir-quick-popover"
        data-testid="reservoir-feature-popover"
      >
        <TwinFloatingInfoCard
          :title="selectedStation.name"
          :subtitle="`测站编码 · ${selectedStation.id}`"
          :status="selectedStation.status"
          :status-label="selectedStation.quality === 'stale' ? '滞后/离线' : '待接入'"
          width="246px"
          :rows="[
            { label: '监测类型', value: selectedStation.kind },
            { label: '当前读数', value: selectedStation.readingLabel },
          ]"
          @close="shellStore.selectedFeatureId = null"
        />
      </div>

      <!-- Video Mode Non-Destructive Grid Overlay (Central Scene Remains Mounted Underneath) -->
      <div
        v-if="activeMode === 'video' && (shellStore.videoPresentation === 'grid-2x2' || shellStore.videoPresentation === 'grid-3x2')"
        class="video-grid-overlay"
        data-testid="video-grid-overlay"
      >
        <div class="video-grid-overlay__bar">
          <span class="video-grid-overlay__title">
            多画面只读预览叠层（{{ shellStore.videoPresentation === 'grid-2x2' ? '2×2 四宫格' : '3×2 六宫格' }} · 底层空间场景保持挂载）
          </span>
          <TwinButton
            size="sm"
            variant="wireframe"
            data-testid="video-grid-back-float-btn"
            @click="shellStore.videoPresentation = 'float'"
          >
            切回悬浮窗口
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

    <!-- L04 Native Floating Media Window Slot (Video Mode Float Presentation) -->
    <template v-if="showVideoFloat" #video-float>
      <TwinPanel
        :title="selectedCamera!.name"
        :subtitle="`${selectedCamera!.groupLabel} · L04 悬浮媒体窗（只读）`"
        variant="highlight"
        badge="READ-ONLY"
        data-testid="video-float-player"
      >
        <template #extra>
          <TwinStatusTag :status="selectedCamera!.status" :label="selectedCamera!.statusLabel" compact />
        </template>
        <div class="video-placeholder-frame" :class="{ 'video-placeholder-frame--active': shellStore.videoPlaying }">
          <Video :size="24" color="#00D8FF" aria-hidden="true" />
          <strong>{{ shellStore.videoPlaying ? '框架预检激活态（无实时视频流）' : '只读播放框架（默认暂停）' }}</strong>
          <span class="scope-note">不含 AI 识别、云台 PTZ 或本地录像功能；流地址待 P5/P6 接入。</span>
        </div>
        <div class="video-player-actions">
          <TwinButton
            size="sm"
            :variant="shellStore.videoPlaying ? 'wireframe' : 'chamfer'"
            data-testid="video-play-toggle"
            @click="shellStore.videoPlaying = !shellStore.videoPlaying"
          >
            <template #icon>
              <Pause v-if="shellStore.videoPlaying" :size="13" />
              <Play v-else :size="13" />
            </template>
            {{ shellStore.videoPlaying ? '暂停占位预览' : '预览播放状态' }}
          </TwinButton>
          <span class="scope-note twin-tabular">{{ selectedCamera!.resolutionLabel }}</span>
        </div>
      </TwinPanel>
    </template>

    <!-- Map Toolbar + Single Layer Control Entry -->
    <template v-if="reservoir" #toolbar>
      <div class="toolbar-anchor">
        <div
          v-if="layerPopoverOpen"
          class="layer-popover"
          data-testid="reservoir-layer-popover"
        >
          <div class="layer-popover__head">
            <strong>单库空间图层控制</strong>
            <button
              type="button"
              class="layer-popover__close twin-focus-ring"
              aria-label="关闭图层控制"
              @click="layerPopoverOpen = false"
            >
              <X :size="13" />
            </button>
          </div>
          <TwinLayerControl
            :layers="RESERVOIR_LAYERS"
            layout="tree"
            :show-select-all="true"
            v-model:checked-keys="shellStore.reservoirVisibleLayers"
          />
        </div>

        <TwinMapToolbar
          :actions="reservoirMapActions"
          :active-ids="layerPopoverOpen ? ['layers'] : []"
          @action="onToolbarAction"
        />
      </div>
    </template>

    <!-- A02 Left Equal-Height Collapsible Scrollable Rail -->
    <template v-if="reservoir" #left>
      <!-- Empty Data Reservoir Guardrail -->
      <TwinPanel
        v-if="!reservoir.hasData"
        title="站点暂无接入数据（空态保护）"
        subtitle="严格不以零值或他库数据替代"
        variant="highlight"
        badge="EMPTY"
        data-testid="reservoir-empty-data-panel"
      >
        <div class="empty-data-stack">
          <TwinStatusTag status="unknown" label="监测 / 设施工况待接入" compact />
          <p class="scope-note">{{ reservoir.note }}</p>
          <TwinDivider style-id="D01" />
          <TwinMetricGrid :columns="1" :gap="8">
            <TwinMetric label="当前坝前水位" :value="null" unit="m" quality="missing" variant="compact" />
            <TwinMetric label="出入库流量" :value="null" unit="m³/s" quality="missing" variant="compact" />
          </TwinMetricGrid>
        </div>
      </TwinPanel>

      <!-- MODE 1 LEFT: MONITOR -->
      <div v-else :key="activeMode" class="mode-content twin-mode-enter">
        <template v-if="activeMode === 'monitor'">
          <TwinPanel
            title="单库工程概况与核心水情"
            subtitle="缺失项统一显式标注“— / 待接入”"
            variant="highlight"
            badge="DEMO"
          >
            <TwinMetricGrid :columns="1" :gap="8">
              <TwinMetric
                label="当前水位"
                :value="null"
                unit="m"
                quality="missing"
                variant="compact"
                observed-at="待 P6 接入"
              />
              <TwinMetric
                label="出库流量"
                :value="null"
                unit="m³/s"
                quality="missing"
                variant="compact"
                observed-at="待 P6 接入"
              />
            </TwinMetricGrid>

            <TwinDivider style-id="D01" />

            <dl class="kv-list">
              <div class="kv-list__row">
                <dt>工程分类</dt>
                <dd>{{ reservoir.engineeringMeta.projectType }}</dd>
              </div>
              <div class="kv-list__row">
                <dt>挡水建筑物</dt>
                <dd>{{ reservoir.engineeringMeta.damType }}</dd>
              </div>
              <div class="kv-list__row">
                <dt>特征水位口径</dt>
                <dd class="twin-tabular">{{ reservoir.engineeringMeta.normalLevelLabel }}</dd>
              </div>
            </dl>
          </TwinPanel>

          <TwinPanel
            title="水位与出入流时序占位"
            subtitle="DEMO 示例过程（含缺失断点 · 非实测）"
            variant="standard"
          >
            <TwinChart
              kind="C01"
              height="148px"
              :data="monitorChartData"
              demo
            />
            <div class="timeline-switch-row">
              <TwinSwitch
                v-model="shellStore.monitorShowHistoryTimeline"
                label="开启历史回溯时间轴（#timeline）"
                size="sm"
                data-testid="monitor-history-toggle"
              />
            </div>
          </TwinPanel>

          <TwinPanel
            title="单库监测图例"
            subtitle="空间要素标识说明"
            variant="structural"
          >
            <TwinLegend :items="RESERVOIR_LEGEND_ITEMS" :columns="2" compact />
          </TwinPanel>
        </template>

        <!-- MODE 2 LEFT: VIDEO -->
        <template v-else-if="activeMode === 'video'">
          <TwinPanel
            title="摄像头检索与分区列表"
            subtitle="点击列表联动高亮场景点位与只读窗"
            variant="highlight"
            badge="READ-ONLY"
          >
            <div class="search-stack">
              <div class="search-input-wrap">
                <Search :size="13" class="search-icon" aria-hidden="true" />
                <input
                  v-model="shellStore.videoSearch"
                  type="text"
                  class="hud-search-input twin-focus-ring"
                  placeholder="筛选点位名称或分区…"
                  aria-label="筛选摄像头列表"
                  data-testid="video-search-input"
                />
                <button
                  v-if="shellStore.videoSearch"
                  type="button"
                  class="search-clear"
                  aria-label="清空摄像头筛选"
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
                max-height="230px"
                empty-text="未找到匹配的监控点位"
                data-testid="video-camera-table"
                @select="onTableCameraSelect"
              >
                <template #cell-name="{ value }">
                  <span>{{ String(value).replace('（DEMO 占位）', '') }}</span>
                </template>
                <template #cell-statusLabel="{ row }">
                  <TwinStatusTag
                    :status="row.status === 'demo' ? 'demo' : row.status === 'offline' ? 'offline' : 'unknown'"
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
            title="虚拟仿真初始快照与参数设定"
            subtitle="严格隔离真实监测 · 非水动力预测"
            variant="highlight"
            badge="DEMO"
            data-testid="sim-snapshot-panel"
          >
            <div class="sim-isolation-box" data-testid="sim-isolation-banner">
              <TwinStatusTag status="demo" label="独立隔离演示域 (source: simulated)" compact />
              <p class="scope-note">
                当前参数与真实监测状态完全隔离，仅作可视化演示，不承诺水动力预测或真实设备控制。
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
                data-testid="sim-create-snapshot-btn"
                @click="shellStore.createSimulationSnapshot(reservoir.id)"
              >
                新建对比快照
              </TwinButton>
            </div>

            <TwinDivider style-id="D01" />

            <TwinSectionTitle title="视觉演示设定滑块（仅驱动画布示意）" variant="T04" compact />

            <div class="slider-stack">
              <TwinSlider
                :model-value="shellStore.simulation.virtualLevelM ?? 2595"
                label="虚拟对比库水位（演示）"
                unit="m"
                :min="2560"
                :max="2605"
                :step="0.5"
                data-testid="sim-level-slider"
                @update:model-value="(v) => { shellStore.simulation.virtualLevelM = v }"
              />

              <TwinSlider
                :model-value="shellStore.simulation.virtualGateOpeningsPct.gate1 ?? 25"
                label="1# 泄洪虚拟闸门开度"
                unit="%"
                :min="0"
                :max="100"
                :step="5"
                @update:model-value="(v) => { shellStore.simulation.virtualGateOpeningsPct.gate1 = v }"
              />

              <TwinSlider
                :model-value="shellStore.simulation.virtualGateOpeningsPct.gate2 ?? 20"
                label="2# 泄洪虚拟闸门开度"
                unit="%"
                :min="0"
                :max="100"
                :step="5"
                @update:model-value="(v) => { shellStore.simulation.virtualGateOpeningsPct.gate2 = v }"
              />
            </div>
          </TwinPanel>
        </template>
      </div>
    </template>

    <!-- A02 Right Equal-Height Collapsible Scrollable Rail -->
    <template v-if="reservoir" #right>
      <!-- Persistent Flat Mode Switcher (Never Resets Mounted Spatial Scene) -->
      <TwinPanel
        title="平级业务模式切换"
        subtitle="切换模式不卸载中央空间场景"
        variant="highlight"
        class="mode-panel-card"
      >
        <TwinModuleSwitcher
          :model-value="activeMode"
          :options="modeSwitcherOptions"
          variant="tabs"
          size="sm"
          aria-label="单库业务模式切换"
          @update:model-value="setMode"
        />
      </TwinPanel>

      <!-- Empty Data Right Guardrail -->
      <TwinPanel
        v-if="!reservoir.hasData"
        title="暂无接入设备与媒体目录"
        subtitle="空态验证保护"
        variant="structural"
      >
        <p class="scope-note">
          当前选定站点（{{ reservoir.code }}）尚未对接测站、监控与仿真初始化参数，面板明确保持空态提示，禁止自动跳转或使用模拟数值充当实测。
        </p>
      </TwinPanel>

      <!-- MODE 1 RIGHT: MONITOR -->
      <div v-else :key="activeMode" class="mode-content twin-mode-enter">
        <template v-if="activeMode === 'monitor'">
          <TwinPanel
            title="监测站点与工程设施骨架"
            subtitle="点击测点联动场景焦点（禁止虚构在线状态）"
            variant="standard"
          >
            <TwinTable
              :columns="monitorStationColumns"
              :rows="stationTableRows"
              row-key="id"
              variant="segmented"
              :selected-key="shellStore.selectedFeatureId"
              max-height="196px"
              data-testid="monitor-device-table"
              @select="onTableStationSelect"
            >
              <template #cell-name="{ value }">
                <span>{{ String(value).replace('（DEMO 占位）', '') }}</span>
              </template>
              <template #cell-status="{ row }">
                <TwinStatusTag
                  :status="toStatusKind(row.status)"
                  :label="row.status === 'offline' ? '离线' : row.status === 'demo' ? 'DEMO' : '未知'"
                  compact
                />
              </template>
            </TwinTable>

            <TwinDivider style-id="D01" />

            <TwinTable
              :columns="deviceColumns"
              :rows="deviceTableRows"
              row-key="id"
              variant="equipment"
              max-height="170px"
            >
              <template #cell-name="{ value }">
                <span>{{ String(value).replace('（DEMO 骨架）', '') }}</span>
              </template>
              <template #cell-statusText="{ row }">
                <TwinStatusTag
                  :status="toStatusKind(row.status)"
                  :label="String(row.statusText)"
                  compact
                />
              </template>
            </TwinTable>
          </TwinPanel>
        </template>

        <!-- MODE 2 RIGHT: VIDEO -->
        <template v-else-if="activeMode === 'video'">
          <TwinPanel
            title="视频展示形式（非破坏性叠层）"
            subtitle="多画面叠层时中央三维/地形画布保持挂载"
            variant="standard"
          >
            <TwinSegmented
              v-model="shellStore.videoPresentation"
              :options="videoPresentationOptions"
              size="sm"
              aria-label="视频监控画面排布方式"
              data-testid="video-presentation-segmented"
            />

            <TwinDivider style-id="D01" />

            <dl v-if="selectedCamera" class="kv-list">
              <div class="kv-list__row">
                <dt>当前选中点位</dt>
                <dd>{{ selectedCamera.name }}</dd>
              </div>
              <div class="kv-list__row">
                <dt>所属区域</dt>
                <dd>{{ selectedCamera.groupLabel }}</dd>
              </div>
              <div class="kv-list__row">
                <dt>能力边界声明</dt>
                <dd>仅只读预览框 · 无 AI/PTZ</dd>
              </div>
            </dl>
          </TwinPanel>
        </template>

        <!-- MODE 3 RIGHT: SIMULATION -->
        <template v-else>
          <TwinPanel
            title="基准实测 vs 虚拟参数对照"
            subtitle="实测待接入与虚拟设定严格分列"
            variant="structural"
          >
            <dl class="kv-list">
              <div class="kv-list__row">
                <dt>实测基准水位</dt>
                <dd class="twin-tabular">— / 待接入</dd>
              </div>
              <div class="kv-list__row">
                <dt>虚拟设定水位 (DEMO)</dt>
                <dd class="twin-tabular highlight-val">
                  {{ (shellStore.simulation.virtualLevelM ?? 2595).toFixed(1) }} m
                </dd>
              </div>
              <div class="kv-list__row">
                <dt>综合闸门虚拟开度</dt>
                <dd class="twin-tabular highlight-val">{{ gateAvgPct }}%</dd>
              </div>
            </dl>
          </TwinPanel>

          <TwinPanel
            title="仿真播放控制与边界声明"
            subtitle="联动底部相对仿真时间轴（T+00:00:00）"
            variant="standard"
          >
            <div class="sim-controls-row">
              <TwinButton
                size="sm"
                :variant="shellStore.simulation.playing ? 'wireframe' : 'armor'"
                data-testid="sim-play-toggle"
                @click="shellStore.simulation.playing = !shellStore.simulation.playing"
              >
                <template #icon>
                  <Pause v-if="shellStore.simulation.playing" :size="13" />
                  <Play v-else :size="13" />
                </template>
                {{ shellStore.simulation.playing ? '暂停推演' : '开始演示' }}
              </TwinButton>

              <TwinButton
                size="sm"
                variant="wireframe"
                data-testid="sim-reset-btn"
                @click="handleSimReset"
              >
                <template #icon><RotateCcw :size="13" /></template>
                复位参数
              </TwinButton>

              <TwinButton
                size="sm"
                variant="wireframe"
                tone="warning"
                data-testid="sim-stop-btn"
                @click="shellStore.stopSimulationAndResetVisual()"
              >
                <template #icon><Square :size="13" /></template>
                停止
              </TwinButton>
            </div>

            <p class="scope-note" style="margin-top: 8px">
              P2 仅构建界面交互与虚拟视觉演示状态：不展示未实现的 P=1% 洪水工况、水深云图、风险区划或安全评分。
            </p>
          </TwinPanel>
        </template>
      </div>
    </template>

    <!-- Bottom Scene Switcher (L02 slot #scene-switcher, ALWAYS independent of business mode) -->
    <template v-if="reservoir" #scene-switcher>
      <TwinModuleSwitcher
        :model-value="activeScene"
        :options="sceneSwitcherOptions"
        variant="dock"
        size="sm"
        aria-label="单库空间场景切换"
        @update:model-value="setScene"
      />
    </template>

    <!-- Conditional Bottom Timeline (History Playback vs Relative Simulation Time) -->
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
        range-label="历史回溯演练 (DEMO)"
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
.biz-scope-root {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

:deep(.twin-metric__head) {
  flex-wrap: wrap;
  row-gap: 3px;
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
  font-size: 11.5px;
  white-space: nowrap;
}

@media (max-width: 1440px) {
  .mode-panel-card :deep(.twin-switcher__btn) {
    font-size: 11px;
    gap: 3px;
    padding: 4px 2px;
  }

  .mode-panel-card :deep(.twin-switcher__btn svg) {
    width: 12px;
    height: 12px;
  }
}

.header-select-wrap {
  width: 144px;
  max-width: 144px;
  flex-shrink: 1;
}

.header-select-wrap :deep(.twin-select) {
  min-width: 0;
}

.reservoir-quick-popover {
  position: absolute;
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 22px);
  bottom: calc(var(--twin-gap) + 74px);
  pointer-events: auto;
}

.video-placeholder-frame {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 6px;
  min-height: 112px;
  padding: 12px;
  background: rgba(var(--twin-color-canvas-rgb), 0.86);
  border: 1px dashed var(--twin-color-border-subtle);
}

.video-placeholder-frame--active {
  border-style: solid;
  border-color: var(--twin-color-accent);
  box-shadow: inset 0 0 18px rgba(0, 216, 255, 0.12);
}

.video-placeholder-frame strong {
  font-size: 12.5px;
  color: var(--twin-color-text);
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
  top: 18px;
  right: calc(var(--twin-gap) + var(--twin-sidebar-width) + 32px);
  bottom: 86px;
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 32px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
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
  flex-shrink: 0;
}

.video-grid-overlay__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--twin-color-highlight);
}

.video-grid-overlay__cells {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  gap: 10px;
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
  min-height: 82px;
  padding: 8px;
  border: 1px dashed rgba(var(--twin-color-structure-rgb), 0.7);
  font-size: 12px;
  color: var(--twin-color-muted);
  text-align: center;
}

.toolbar-anchor {
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.layer-popover {
  width: 248px;
  padding: 10px;
  background: rgba(var(--twin-color-bg-rgb), 0.94);
  border: 1px solid var(--twin-color-border-strong);
  backdrop-filter: blur(10px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
}

.layer-popover__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12.5px;
  color: var(--twin-color-text);
}

.layer-popover__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 1px solid var(--twin-color-structure);
  background: transparent;
  color: var(--twin-color-muted);
  cursor: pointer;
}

.scope-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--twin-color-muted);
}

.empty-data-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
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
}

.kv-list__row dd {
  margin: 0;
  color: var(--twin-color-text);
  font-weight: 500;
  text-align: right;
}

.kv-list__row dd.highlight-val {
  color: var(--twin-color-accent);
  font-weight: 700;
}

.timeline-switch-row {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(var(--twin-color-structure-rgb), 0.65);
}

.search-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.search-input-wrap {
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

.sim-isolation-box {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 8px;
  background: rgba(var(--twin-color-accent-rgb), 0.08);
  border: 1px solid rgba(var(--twin-color-accent-rgb), 0.35);
}

.sim-snapshot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}

.sim-snapshot-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sim-snapshot-meta strong {
  font-size: 12px;
  color: var(--twin-color-highlight);
}

.slider-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 6px;
}

.sim-controls-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.invalid-id-shell {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: radial-gradient(circle at center, #132238 0%, #0b1220 75%);
}

.invalid-id-card {
  width: min(480px, 92vw);
}

.invalid-id-text {
  margin: 0 0 14px;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--twin-color-muted);
}

@media (max-width: 1440px) {
  .header-select-wrap {
    width: 122px;
    max-width: 122px;
  }

  .reservoir-quick-popover {
    display: none;
  }
}
</style>
