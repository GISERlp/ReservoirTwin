<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  Activity, ArrowLeft, Box, Building2, ChevronRight, ChevronsRight, Droplets, Gauge, Globe2, Landmark, Layers,
  LocateFixed, Map as MapIcon, MapPin, PanelTopClose, RotateCcw, Search, Waves,
} from '@lucide/vue'
import { TwinButton, TwinHeader, TwinLayout, TwinMapToolbar, TwinPanel, TwinSegmented, TwinStyleScope, type TwinMapAction } from '@reservoirtwin/twin-ui'
import BasinWeather from '@/components/BasinWeather.vue'
import UnifiedSceneHost from '@/components/UnifiedSceneHost.vue'
import { fetchBasinCatalog, type BasinCatalogInfo, type BasinFacility } from '@/data/basinCatalog'
import { BASEMAP_PRESETS, getBasemapSpec, type BasemapId } from '@/engines/basemaps'
import { hasRealDamModel, normalizeOverviewEngine, resolveHostEngine, type OverviewSpatialEngine, type UnifiedSceneState } from '@/engines/sceneTypes'
import type { ImageryStatus } from '@/engines/openlayers/upperYellowMap'
import type { DamCamera, DamWeather } from '@/engines/three/virtualDam'
import { damParts, virtualGateCount, type DamPart } from '@/engines/three/virtualDamParts'
import { getRealSceneDescriptor } from '@/data/realSceneRegistry'

const props = withDefaults(defineProps<{ model?: boolean }>(), { model: false })
const TwinChart = defineAsyncComponent(() => import('@reservoirtwin/twin-ui').then((m) => m.TwinChart))
const route = useRoute()
const router = useRouter()

const sites = ref<BasinFacility[]>([])
const basinInfo = ref<BasinCatalogInfo>()
const sceneHostRef = ref<InstanceType<typeof UnifiedSceneHost> | null>(null)
const catalogState = ref<'loading' | 'ready' | 'error'>('loading')
const mapState = ref<UnifiedSceneState>('loading')
const imageryState = ref<ImageryStatus>('loading')
const catalogRetry = ref(0)
const basemap = ref<BasemapId>('esri-sat')
const cesiumTerrain = ref(true)
const showNetwork = ref(false)
const showEnclosed = ref(false)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const compact = ref(false)
const filter = ref('')
const facilityFilter = ref('')
const gateStates = ref(new Array<boolean>(virtualGateCount).fill(false))
const damReady = ref(false)
const selectedPartId = ref<string | null>(null)
const cameraRequest = ref<{ view: DamCamera; partId?: string }>({ view: 'dam' })

const overviewEngine = computed<OverviewSpatialEngine>(() => normalizeOverviewEngine(route.query.engine))
const activeHostEngine = computed(() =>
  props.model ? 'three-dam' : resolveHostEngine('overview', { overviewEngine: overviewEngine.value }),
)
const activeBasemapSpec = computed(() => getBasemapSpec(basemap.value))
const engineOptions = [
  { value: '2d', label: '2D 地图', icon: MapIcon },
  { value: '3d', label: '3D 地球', icon: Globe2 },
]

const cameraViews = [
  { id: 'dam', label: '枢纽定位', icon: LocateFixed },
  { id: 'reservoir', label: '库区定位', icon: MapPin },
  { id: 'river', label: '下游定位', icon: ChevronsRight },
] as const
const facilityOrder = new Map(
  ['spillway-tunnels', 'spillway-chute', 'dam-crest', 'rockfill-slope', 'powerhouse', 'intake-yintao', 'intake-tower', 'chute-1', 'gate-1', 'service-house', 'river-gauge', 'river-gauge-station', 'environmental-outlet'].map((id, index) => [id, index]),
)
const facilityIcons = new Map([
  ['service-house', Building2],
  ['powerhouse', Building2],
  ['river-gauge', Gauge],
  ['river-gauge-station', Gauge],
  ['environmental-outlet', Droplets],
])

const activeId = computed(() => String(props.model ? route.params.reservoirId ?? '' : route.query.facility ?? ''))
const active = computed(() => sites.value.find((s) => s.id === activeId.value) ?? (!activeId.value ? sites.value[0] : undefined))
const terrainSelection = computed<'procedural' | 'dsm' | 'real-dem'>(() => {
  if (!props.model || !active.value) return 'procedural'
  if (route.query.terrain === 'real-dem' && hasRealDamModel(active.value.id)) return 'real-dem'
  if (route.query.terrain === 'dsm' && active.value.id === 'jiudianxia') return 'dsm'
  if (route.query.terrain === 'procedural') return 'procedural'
  return hasRealDamModel(active.value.id) ? 'real-dem' : 'procedural'
})
const terrainPilotSelected = computed(() => terrainSelection.value === 'dsm')
const realDemSelected = computed(() => terrainSelection.value === 'real-dem')

function setOverviewEngine(next: string) {
  const normalized = normalizeOverviewEngine(next)
  if (normalized === overviewEngine.value) return
  void router.push({
    name: 'basin-overview',
    query: {
      facility: activeId.value || undefined,
      engine: normalized === '3d' ? '3d' : undefined,
    },
  })
}

const activeRealDescriptor = computed(() =>
  realDemSelected.value && active.value ? getRealSceneDescriptor(active.value.id) : undefined,
)
const activeGateCount = computed(() => (activeRealDescriptor.value ? activeRealDescriptor.value.gateCount : virtualGateCount))
const visibleGateStates = computed(() =>
  Array.from({ length: activeGateCount.value }, (_, index) => Boolean(gateStates.value[index])),
)
const facilities = computed(() => {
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
    .sort((first, second) => (facilityOrder.get(first.id) ?? source.length) - (facilityOrder.get(second.id) ?? source.length))
})
const matchingFacilities = computed(() => facilities.value.filter((facility) => facility.searchText.includes(facilityFilter.value.trim())))
const weather = ref<DamWeather>('sunny')
const weatherOptions = [
  { value: 'sunny', label: '晴天' },
  { value: 'overcast', label: '阴天' },
  { value: 'rain', label: '雨天' },
  { value: 'fog', label: '雾天' },
] as const

function selectPart(id: string | null) {
  selectedPartId.value = id
  if (id && compact.value) {
    leftCollapsed.value = true
    rightCollapsed.value = true
  }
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
  selectPart(part.id)
  cameraRequest.value = { view, partId: part.id }
}

function setCamera(view: DamCamera) {
  cameraRequest.value = { view }
}

function toggleGate(index: number) {
  const next = Array.from({ length: Math.max(gateStates.value.length, activeGateCount.value) }, (_, gate) =>
    gate === index ? !gateStates.value[gate] : Boolean(gateStates.value[gate]),
  )
  gateStates.value = next
}

function closeGates() {
  gateStates.value = new Array<boolean>(Math.max(virtualGateCount, activeGateCount.value)).fill(false)
}

const showHeaderWeather = computed(() => props.model && !compact.value && !!active.value)
const details = computed(() => active.value?.taoheDetail)
const filtered = computed(() =>
  sites.value.filter((site) => [site.name, site.river, site.region].some((v) => v?.includes(filter.value.trim()))),
)

let narrowScreen: MediaQueryList | undefined
const actions: readonly TwinMapAction[] = [
  { id: 'in', label: '放大地图', icon: 'zoom-in' },
  { id: 'out', label: '缩小地图', icon: 'zoom-out' },
  { id: 'fit', label: '定位全流域', icon: 'reset-view' },
]

function syncRails() {
  compact.value = narrowScreen?.matches ?? false
  leftCollapsed.value = compact.value
  rightCollapsed.value = compact.value
}

function toggleRail(side: 'left' | 'right', collapsed: boolean) {
  if (side === 'left') {
    leftCollapsed.value = collapsed
    if (compact.value && !collapsed) rightCollapsed.value = true
  } else {
    rightCollapsed.value = collapsed
    if (compact.value && !collapsed) leftCollapsed.value = true
  }
}

function mapAction(id: string) {
  if (id === 'in') sceneHostRef.value?.zoom(1)
  if (id === 'out') sceneHostRef.value?.zoom(-1)
  if (id === 'fit') {
    if (activeId.value) {
      void router.push({
        name: 'basin-overview',
        query: overviewEngine.value === '3d' ? { engine: '3d' } : {},
      })
    } else {
      sceneHostRef.value?.fit()
    }
  }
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
      basinInfo.value = data.basin
      catalogState.value = 'ready'
    } catch {
      if (!task.signal.aborted) catalogState.value = 'error'
    }
  },
  { immediate: true },
)

function select(id: string) {
  if (compact.value) leftCollapsed.value = true
  void router.push({
    name: 'basin-overview',
    query: {
      facility: id,
      engine: overviewEngine.value === '3d' ? '3d' : undefined,
    },
  })
}

function enterThreeDimensionalScene() {
  if (!active.value) return
  void router.push({
    name: 'reservoir-twin',
    params: { reservoirId: active.value.id },
    query: {
      mode: 'monitor',
      fromEngine: overviewEngine.value === '3d' ? '3d' : undefined,
    },
  })
}

watch(activeId, () => {
  selectedPartId.value = null
  facilityFilter.value = ''
  setCamera('dam')
  damReady.value = false
  closeGates()
})

onMounted(() => {
  narrowScreen = matchMedia('(max-width: 1050px)')
  narrowScreen.addEventListener('change', syncRails)
  syncRails()
})

onBeforeUnmount(() => {
  narrowScreen?.removeEventListener('change', syncRails)
})
</script>

<template>
  <TwinStyleScope class="upper-workspace" family="industrial-hud" theme="industrial-hud" density="comfortable">
    <TwinLayout
      template="L01"
      :class="{ 'upper-reservoir-layout': model }"
      :left-collapsed="leftCollapsed"
      :right-collapsed="rightCollapsed"
      @update:left-collapsed="toggleRail('left', $event)"
      @update:right-collapsed="toggleRail('right', $event)"
    >
      <template #header>
        <TwinHeader
          :title="compact ? '水库流域' : '水库流域数字孪生系统'"
          :subtitle="model ? '单库三维演示 · 枢纽模型' : overviewEngine === '3d' ? '河源至河口镇 · Cesium 三维地形' : '河源至河口镇 · 流域与水库'"
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          :compact="compact"
          :status="model ? 'demo' : 'unknown'"
          :status-label="model ? '虚拟调度' : overviewEngine === '3d' ? '三维地形' : '流域总览'"
          :class="{ 'upper-header--weather': showHeaderWeather }"
        >
          <template #left>
            <nav v-if="!compact" class="upper-nav" :class="{ 'upper-nav--reservoir': model }" aria-label="工作台导航">
              <RouterLink :to="{ name: 'basin-overview', query: overviewEngine === '3d' ? { engine: '3d' } : {} }">
                <Layers v-if="model" :size="17" aria-hidden="true" />流域总览
              </RouterLink>
              <RouterLink v-if="model" :to="{ name: 'basin-overview', query: { facility: activeId } }">
                <ArrowLeft :size="17" aria-hidden="true" />返回所选水库
              </RouterLink>
              <RouterLink v-if="model && active" :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { mode: 'monitor' } }">
                <Activity :size="16" aria-hidden="true" />三态工作台
              </RouterLink>
              <RouterLink
                v-else-if="!model"
                :to="{ name: 'basin-overview', query: { facility: 'jiudianxia', engine: overviewEngine === '3d' ? '3d' : undefined } }"
              >
                洮河 · 九甸峡
              </RouterLink>
            </nav>
          </template>
          <template v-if="showHeaderWeather && active" #right>
            <TwinPanel title="库区天气" variant="overlay" frame-style="P04" hide-header :padded="false" data-testid="upper-header-weather">
              <BasinWeather :longitude="active.longitude" :latitude="active.latitude" :location-name="active.name" compact />
            </TwinPanel>
          </template>
        </TwinHeader>
      </template>

      <template #left>
        <TwinPanel v-if="model && active" title="水库设施查询" frame-style="P04" data-testid="virtual-facility-panel">
          <label class="upper-search upper-facility-search">
            <Search :size="16" aria-hidden="true" />
            <span class="sr-only">搜索本库设施</span>
            <input v-model="facilityFilter" placeholder="搜索本库设施（如泄槽、取水塔）" />
          </label>
          <div class="upper-facilities twin-scroll">
            <TwinButton
              v-for="facility in matchingFacilities"
              :key="facility.id"
              variant="wireframe"
              block
              :selected="selectedPartId === facility.id"
              :aria-pressed="selectedPartId === facility.id"
              :disabled="!damReady"
              @click="locatePart(facility)"
            >
              <template #icon><component :is="facility.icon" :size="17" aria-hidden="true" /></template>
              <span>{{ facility.name }}</span><ChevronRight :size="15" aria-hidden="true" />
            </TwinButton>
            <p v-if="!matchingFacilities.length" role="status" class="muted">暂无匹配设施</p>
          </div>
        </TwinPanel>

        <TwinPanel v-else-if="!model" title="流域工程" frame-style="P04" class="upper-panel-fill">
          <label class="upper-search">
            <span class="sr-only">搜索水库或河流</span>
            <input v-model="filter" placeholder="搜索水库或河流" />
          </label>
          <p v-if="catalogState === 'loading'" role="status">正在读取工程名录</p>
          <div v-else-if="catalogState === 'error'">
            <p role="alert">工程名录暂不可用</p>
            <TwinButton size="sm" @click="catalogRetry++">重试</TwinButton>
          </div>
          <div v-else class="upper-sites twin-scroll">
            <button
              v-for="site in filtered"
              :key="site.id"
              type="button"
              :data-testid="`overview-site-${site.id}`"
              :aria-pressed="active?.id === site.id"
              @click="select(site.id)"
            >
              <span><strong>{{ site.name }}</strong><small>{{ site.river || '黄河上游' }}</small></span>
              <ChevronRight :size="16" />
            </button>
            <p v-if="!filtered.length">暂无匹配工程</p>
          </div>
        </TwinPanel>

        <TwinPanel v-if="!model" title="底图与图层" class="upper-layers upper-panel-fixed" frame-style="P04">
          <div class="basemap-grid" role="group" aria-label="底图切换" data-testid="overview-basemap-picker">
            <TwinButton
              v-for="preset in BASEMAP_PRESETS"
              :key="preset.id"
              size="sm"
              variant="wireframe"
              block
              :data-testid="`basemap-${preset.id}`"
              :selected="basemap === preset.id"
              :aria-pressed="basemap === preset.id"
              @click="basemap = preset.id"
            >
              {{ preset.label }}
            </TwinButton>
          </div>
          <div class="layer-toggles">
            <label><input v-model="showNetwork" type="checkbox" /> 河网水系</label>
            <label><input v-model="showEnclosed" type="checkbox" /> 归并内流区</label>
            <label v-if="overviewEngine === '3d'">
              <input v-model="cesiumTerrain" type="checkbox" data-testid="cesium-terrain-toggle" />
              Cesium 三维地形
            </label>
          </div>
          <div class="layer-legend">
            <span><i class="legend-basin" />汇水区</span>
            <span><i class="legend-site" />工程点位</span>
            <span><i class="legend-extent" />工程范围</span>
          </div>
        </TwinPanel>

        <div v-else-if="active" class="upper-scene-controls">
          <TwinPanel title="场景控制" frame-style="P04" data-testid="virtual-scene-panel">
            <div class="upper-view-options" role="group" aria-label="观察视角">
              <TwinButton
                v-for="view in cameraViews"
                :key="view.id"
                variant="wireframe"
                block
                :data-testid="`virtual-camera-${view.id}`"
                :selected="cameraRequest.view === view.id"
                :aria-pressed="cameraRequest.view === view.id"
                :disabled="!damReady"
                @click="setCamera(view.id)"
              >
                <template #icon><component :is="view.icon" :size="21" aria-hidden="true" /></template>
                {{ view.label }}
              </TwinButton>
              <TwinButton aria-label="复位当前视角" variant="wireframe" block :disabled="!damReady" @click="setCamera(cameraRequest.view)">
                <template #icon><RotateCcw :size="21" aria-hidden="true" /></template>
                视角复位
              </TwinButton>
            </div>
            <div class="upper-weather-options" role="group" aria-label="手动天气" data-testid="virtual-weather-panel">
              <TwinButton
                v-for="option in weatherOptions"
                :key="option.value"
                size="sm"
                variant="wireframe"
                :data-testid="`virtual-weather-${option.value}`"
                :selected="weather === option.value"
                :aria-pressed="weather === option.value"
                :disabled="!damReady"
                @click="weather = option.value"
              >
                {{ option.label }}
              </TwinButton>
            </div>
          </TwinPanel>
          <TwinPanel
            title="闸门控制"
            status="demo"
            status-label="演示"
            frame-style="P04"
            role="region"
            aria-label="演示闸门控制"
            data-testid="virtual-gate-panel"
          >
            <div class="upper-gate-controls" role="group" aria-label="逐孔启闭">
              <TwinButton
                v-for="(open, index) in visibleGateStates"
                :key="index"
                size="sm"
                variant="wireframe"
                block
                :data-testid="`virtual-gate-${index + 1}`"
                :aria-label="`${index + 1} 号闸门`"
                :aria-pressed="open"
                :selected="open"
                :disabled="!damReady"
                @click="toggleGate(index)"
              >
                <span>{{ index + 1 }} 号闸</span><small :class="{ 'gate-open': open }">{{ open ? '开启 · 放水动画' : '关闭' }}</small>
              </TwinButton>
            </div>
            <TwinButton
              class="upper-close-gates"
              size="sm"
              variant="wireframe"
              block
              :disabled="!damReady || !visibleGateStates.some(Boolean)"
              @click="closeGates"
            >
              全关
            </TwinButton>
          </TwinPanel>
        </div>
      </template>

      <template #scene>
        <div class="upper-stage" aria-label="流域与枢纽场景">
          <template v-if="model && !active">
            <p class="upper-stage-message" role="status">{{ catalogState === 'loading' ? '正在读取设施信息' : '当前目录没有该设施' }}</p>
          </template>
          <UnifiedSceneHost
            v-else
            ref="sceneHostRef"
            :engine="activeHostEngine"
            :view-mode="model ? 'engineering' : 'basin'"
            :sites="sites"
            :active-site="active"
            :active-id="activeId"
            :catalog-ready="catalogState === 'ready'"
            :show-network="showNetwork"
            :show-enclosed="showEnclosed"
            :basemap="basemap"
            :cesium-terrain="cesiumTerrain"
            :dam-title="active ? active.name + (realDemSelected ? ' · 1:1 实景 DEM 枢纽' : ' · 通用虚拟枢纽') : undefined"
            :selected-part-id="selectedPartId"
            :gate-states="visibleGateStates"
            :weather="weather"
            :camera-request="cameraRequest"
            :left-rail-open="!leftCollapsed"
            :right-rail-open="!rightCollapsed"
            :terrain-site="terrainPilotSelected && active ? active.id : undefined"
            :real-dem-model="realDemSelected"
            :show-terrain-notice="false"
            @state-change="mapState = $event"
            @imagery-change="imageryState = $event"
            @select-site="select"
            @dam-ready="damReady = $event"
            @part-select="selectPart($event?.id ?? null)"
          />

          <template v-if="!model">
            <div class="upper-scene-heading">
              <span class="scene-chip">{{ overviewEngine === '3d' ? '三维地形 · Cesium' : `二维地图 · ${activeBasemapSpec.label}` }}</span>
              <strong>{{ activeId && active ? active.name : '黄河上游' }}</strong>
              <small>{{ activeId && active ? active.river || '工程定位' : '河源 → 河口镇' }}</small>
              <small v-if="!activeId && basinInfo">{{ basinInfo.subbasinCount }} 个子流域 · {{ sites.length }} 处工程</small>
            </div>
            <div v-if="catalogState === 'error'" class="upper-stage-message">
              <p role="alert">地图资料暂不可用</p>
              <TwinButton size="sm" @click="catalogRetry++">重试</TwinButton>
            </div>
          </template>
        </div>
      </template>

      <template v-if="!model && mapState === 'ready'" #toolbar>
        <TwinMapToolbar :actions="actions" @action="mapAction" />
      </template>

      <template #right>
        <TwinPanel title="工程档案" frame-style="P04" class="upper-panel-fixed" data-testid="upper-site-detail">
          <template v-if="active">
            <h2 class="upper-site-name">{{ active.name }}</h2>
            <p class="muted">{{ [active.region, active.river || '黄河上游', active.kind || '水利工程'].filter(Boolean).join(' · ') }}</p>
            <dl v-if="details" class="upper-facts">
              <div v-for="item in details.specifications" :key="item.label"><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div>
            </dl>
            <p class="muted twin-tabular">{{ active.longitude.toFixed(3) }}°E · {{ active.latitude.toFixed(3) }}°N</p>

            <button
              v-if="!model"
              type="button"
              class="upper-action upper-action--twin"
              data-testid="upper-enter-scene"
              @click="enterThreeDimensionalScene"
            >
              <Box :size="16" />
              <span>进入三维场景</span>
              <small class="upper-action__badge">{{ hasRealDamModel(active.id) ? '1:1 实景' : '通用虚拟' }}</small>
              <ChevronRight :size="15" />
            </button>
          </template>
          <p v-else>请从地图或目录选择一座水库。</p>
        </TwinPanel>
        <TwinPanel v-if="active && (!model || compact)" title="库区天气" frame-style="P04" class="upper-panel-fixed">
          <BasinWeather :longitude="active.longitude" :latitude="active.latitude" :location-name="active.name" />
        </TwinPanel>
        <template v-if="model && active">
          <TwinPanel title="径流监测" frame-style="P04" data-testid="upper-runoff-panel" class="upper-monitoring">
            <div class="upper-monitoring__scope"><span>历史径流过程（近 30 天）</span><small>径流量（m³/s）</small></div>
            <TwinChart kind="C02" height="var(--upper-monitoring-chart-height)" empty empty-text="径流监测数据待接入" />
          </TwinPanel>
          <TwinPanel title="历史水位" frame-style="P04" data-testid="upper-water-level-panel" class="upper-monitoring">
            <div class="upper-monitoring__scope"><span>历史水位过程（近 30 天）</span><small>水位（m）</small></div>
            <TwinChart kind="C02" height="var(--upper-monitoring-chart-height)" empty empty-text="历史水位数据待接入" />
          </TwinPanel>
        </template>
        <TwinPanel v-if="!model" title="数据接入" frame-style="P04" class="upper-panel-fixed">
          <dl class="upper-facts">
            <div><dt>实时水位与入出流量</dt><dd>待接入</dd></div>
            <div><dt>设备遥测与巡检</dt><dd>待接入</dd></div>
          </dl>
        </TwinPanel>
      </template>

      <template v-if="!model" #bottom>
        <div class="upper-footer-dock">
          <TwinSegmented
            :options="engineOptions"
            :model-value="overviewEngine"
            size="sm"
            aria-label="二三维地图引擎切换"
            data-testid="overview-engine-switch"
            @update:model-value="setOverviewEngine"
          />
        </div>
      </template>
    </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.upper-nav, .upper-nav a { display: flex; align-items: center; gap: 7px; }
.upper-nav a { padding: 6px 9px; color: var(--twin-color-text); text-decoration: none; font-size: .82rem; }
.upper-nav a:hover, a[aria-current=page] { background: var(--twin-color-accent-soft); color: var(--twin-color-accent); }
.upper-nav--reservoir a { padding: 6px 11px; border: 1px solid var(--twin-color-border-strong);
  background: rgba(var(--twin-color-bg-rgb), .76); white-space: nowrap; }
.upper-nav--reservoir svg { color: var(--twin-color-accent); }
.upper-stage { position: absolute; inset: 0; background: radial-gradient(ellipse at 52% 45%, #143759, #081624 78%); overflow: hidden; }
.upper-workspace :deep(.twin-panel p) { margin: 0 0 6px; line-height: 1.45; }
.upper-workspace :deep(.twin-layout:not(.upper-reservoir-layout) .twin-layout__sidebar-scroll) { overflow: hidden; padding-right: 0; }
.upper-panel-fixed { flex: 0 0 auto; }
.upper-panel-fill { flex: 1 1 0; min-height: 0; }
.upper-panel-fill :deep(.twin-panel__collapsible),
.upper-panel-fill :deep(.twin-panel__collapsible-inner),
.upper-panel-fill :deep(.twin-panel__body) { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.upper-site-name { margin: 0 0 4px; font-size: 1.05rem; }
.upper-sites button { cursor: pointer; background: var(--twin-color-surface); color: var(--twin-color-text); border: 1px solid var(--twin-color-border-subtle); }
.upper-search input { width: 100%; padding: 7px 8px; border: 1px solid #416b86; color: #def4ff; background: #0a2032; border-radius: 4px; }
.upper-sites { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 5px; margin-top: 8px; overflow-y: auto; padding-right: 2px; }
.upper-sites button { flex: 0 0 auto; text-align: left; display: flex; justify-content: space-between; align-items: center; padding: 6px 9px; }
.upper-sites button:hover, .upper-sites button[aria-pressed=true] { background: var(--twin-color-accent-soft); border-color: var(--twin-color-accent); }
.upper-sites strong { display: block; font-size: .85rem; }
.upper-sites small, .muted { color: #a5cada; font-size: .78rem; }
.basemap-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; margin-bottom: 8px; }
.layer-toggles { display: flex; flex-wrap: wrap; gap: 6px 12px; margin-bottom: 7px; font-size: .78rem; }
.layer-toggles label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.layer-legend { display: flex; flex-wrap: wrap; gap: 8px 12px; font-size: .74rem; color: #9fc4d6; }
.layer-legend span { display: inline-flex; align-items: center; gap: 5px; }
.upper-layers i { display: inline-block; width: 10px; height: 10px; }
.legend-basin { background: #23b4e519; border: 1px solid #95ebff; }
.legend-site { border-radius: 50%; background: #9ceeff; }
.legend-extent { background: #eec56c61; border: 1px solid #efce88; }
.upper-facts { margin: 0 0 6px; }
.upper-facts div { display: flex; justify-content: space-between; gap: 6px; padding: 5px 0; border-bottom: 1px solid #264f68; font-size: .78rem; }
.upper-facts dt { color: #a6c8d9; } .upper-facts dd { margin: 0; text-align: right; }
.upper-header--weather :deep(.twin-header__meta) { display: none; }
.upper-monitoring { --upper-monitoring-chart-height: clamp(90px, calc(40dvh - 230px), 152px); }
.upper-monitoring__scope { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 8px; align-items: baseline;
  color: var(--twin-color-text); font-size: .8rem; margin-block-end: 8px; }
.upper-monitoring__scope small { color: var(--twin-color-muted); white-space: nowrap; }
.upper-facility-search { display: flex; align-items: center; gap: 8px; padding: 0 10px; border: 1px solid #416b86;
  color: var(--twin-color-muted); background: rgba(var(--twin-color-bg-rgb), .8); }
.upper-facility-search:focus-within { border-color: var(--twin-color-accent); }
.upper-facility-search input { min-width: 0; padding-inline: 0; outline: 0; border: 0; background: transparent; }
.upper-facility-search svg { flex: none; }
.upper-facilities { display: grid; gap: 4px; margin-top: 9px; max-height: min(30dvh, 264px); overflow-y: auto; }
.upper-facilities :deep(.twin-btn__content), .upper-facilities :deep(.twin-btn__label) { width: 100%; }
.upper-facilities :deep(.twin-btn__label) { display: flex; justify-content: space-between; align-items: center; text-align: start; gap: 5px; }
.upper-facilities :deep(.twin-btn__content > svg) { flex: none; color: var(--twin-color-highlight); }
.upper-scene-controls { flex: none; display: grid; gap: var(--twin-gap); }
.upper-view-options, .upper-weather-options, .upper-gate-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.upper-view-options, .upper-weather-options { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.upper-view-options { margin-bottom: 10px; }
.upper-view-options :deep(.twin-btn) { height: 56px; padding-inline: 3px; font-size: .74rem; }
.upper-view-options :deep(.twin-btn__content) { flex-direction: column; gap: 4px; }
.upper-view-options :deep(svg) { color: var(--twin-color-accent); }
.upper-weather-options :deep(.twin-btn) { padding-inline: 3px; }
.upper-gate-controls :deep(.twin-btn) { height: 36px; padding-inline: 8px; }
.upper-gate-controls :deep(.twin-btn__content), .upper-gate-controls :deep(.twin-btn__label) { width: 100%; }
.upper-gate-controls :deep(.twin-btn__label) { display: flex; align-items: center; justify-content: space-between; gap: 3px; }
.upper-gate-controls small { font-size: .64rem; }
.upper-gate-controls .gate-open { color: #8afaed; }
.upper-close-gates { margin-top: 7px; height: 34px; }
.upper-action { display: flex; align-items: center; gap: 7px; width: 100%; padding: 9px 10px; border: 1px solid #4e9eae; border-radius: 5px;
  background: #15506a; color: #d7fbff; text-decoration: none; font-weight: 650; font-size: .86rem; cursor: pointer; text-align: left; }
.upper-action--twin { border-color: var(--twin-color-accent); background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), .26), rgba(21, 80, 106, .92)); }
.upper-action--twin:hover { background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), .38), rgba(21, 96, 128, .96)); }
.upper-action__badge { margin-left: auto; padding: 1px 6px; border: 1px solid rgba(var(--twin-color-accent-rgb), .45); border-radius: 3px;
  font-size: .7rem; font-weight: 500; color: #b7f6ff; background: rgba(6, 22, 36, .6); }
.upper-scene-heading { position: absolute; top: calc(var(--twin-header-height) + 20px); left: 50%; transform: translateX(-50%); display: grid; gap: 4px; justify-items: center; padding: 6px 14px; border-radius: 6px; background: #071829ba; letter-spacing: .12em; pointer-events: none; text-align: center; z-index: 2; }
.upper-scene-heading strong { font-size: 1.65rem; } .upper-scene-heading small { color: #acd9ef; }
.scene-chip { border: 1px solid #3f83a9; border-radius: 4px; padding: 3px 9px; color: #a8eafd; font-size: .73rem; }
.upper-stage-message { position: absolute; top: 48%; left: 50%; transform: translate(-50%, -50%); text-align: center; padding: 12px; background: #0d2c41; border-radius: 6px; z-index: 3; }
.upper-footer-dock { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (min-width: 1441px) {
  .upper-reservoir-layout { --twin-sidebar-width: clamp(324px, 22vw, 380px); }
}
@media (max-width: 760px) {
  .upper-scene-controls { margin-block-end: 68px; }
}
@media (max-width: 560px) {
  .upper-workspace :deep(.twin-header__wing--right) { display: none; }
  .upper-scene-heading { top: calc(var(--twin-header-height) + 13px); }
  .upper-scene-heading strong { font-size: 1.3rem; }
}
</style>
