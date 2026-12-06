<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  Activity, ArrowLeft, Box, Building2, ChevronRight, ChevronsRight, Database, Droplets, Gauge, Globe2, Landmark, Layers,
  LocateFixed, Map as MapIcon, MapPin, PanelTopClose, RotateCcw, Search, Video, Waves,
} from '@lucide/vue'
import { TwinButton, TwinHeader, TwinLayout, TwinMapToolbar, TwinPanel, TwinSegmented, TwinStyleScope, type TwinMapAction } from '@twin-ui'
import BasinWeather from '@/components/BasinWeather.vue'
import UnifiedSceneHost from '@/components/UnifiedSceneHost.vue'
import { fetchBasinCatalog, type BasinCatalogInfo, type BasinFacility, type BasinSourceLink } from '@/data/basinCatalog'
import { normalizeOverviewEngine, resolveHostEngine, type OverviewSpatialEngine, type UnifiedSceneState } from '@/engines/sceneTypes'
import type { ImageryStatus } from '@/engines/openlayers/upperYellowMap'
import type { DamCamera, DamWeather } from '@/engines/three/virtualDam'
import { damParts, virtualGateCount, type DamPart } from '@/engines/three/virtualDamParts'
import { jiudianxiaDemGateCount, jiudianxiaDemParts } from '@/engines/three/jiudianxiaDemScene'
import type { BusinessMode } from '@/types/contracts'

const props = withDefaults(defineProps<{ model?: boolean }>(), { model: false })
const TwinChart = defineAsyncComponent(() => import('@twin-ui/charts/TwinChart.vue'))
const route = useRoute()
const router = useRouter()

const sites = ref<BasinFacility[]>([])
const basinInfo = ref<BasinCatalogInfo>()
const sourceLinks = ref<BasinSourceLink[]>([])
const sceneHostRef = ref<InstanceType<typeof UnifiedSceneHost> | null>(null)
const catalogState = ref<'loading' | 'ready' | 'error'>('loading')
const mapState = ref<UnifiedSceneState>('loading')
const imageryState = ref<ImageryStatus>('loading')
const catalogRetry = ref(0)
const showNetwork = ref(false)
const showEnclosed = ref(false)
const showCesiumSatellite = ref(false)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const compact = ref(false)
const filter = ref('')
const facilityFilter = ref('')
const section = ref<'facility' | 'data'>('facility')
const gateStates = ref(new Array<boolean>(virtualGateCount).fill(false))
const damReady = ref(false)
const selectedPartId = ref<string | null>(null)
const cameraRequest = ref<{ view: DamCamera; partId?: string }>({ view: 'dam' })

const overviewEngine = computed<OverviewSpatialEngine>(() => normalizeOverviewEngine(route.query.engine))
const activeHostEngine = computed(() =>
  props.model ? 'three-dam' : resolveHostEngine('overview', { overviewEngine: overviewEngine.value }),
)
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
const supportsTerrainPilot = computed(() => props.model && active.value?.id === 'jiudianxia')
const terrainSelection = computed<'procedural' | 'dsm' | 'real-dem'>(() => {
  if (!supportsTerrainPilot.value) return 'procedural'
  if (route.query.terrain === 'real-dem') return 'real-dem'
  if (route.query.terrain === 'dsm') return 'dsm'
  return 'procedural'
})
const terrainPilotSelected = computed(() => terrainSelection.value === 'dsm')
const realDemSelected = computed(() => terrainSelection.value === 'real-dem')
const terrainOptions = [
  { value: 'procedural', label: '示意地形' },
  { value: 'dsm', label: 'DSM 地形试点' },
  { value: 'real-dem', label: '1:1 实景大坝' },
]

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

function setTerrainMode(mode: string) {
  if (!supportsTerrainPilot.value) return
  const nextTerrain = mode === 'real-dem' || mode === 'dsm' ? mode : undefined
  selectedPartId.value = null
  void router.replace({ query: { ...route.query, terrain: nextTerrain } })
}

const activeGateCount = computed(() => (realDemSelected.value ? jiudianxiaDemGateCount : virtualGateCount))
const visibleGateStates = computed(() => gateStates.value.slice(0, activeGateCount.value))
const facilities = computed(() => {
  const source = realDemSelected.value ? jiudianxiaDemParts : damParts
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
  const view =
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
  selectPart(part.id)
  cameraRequest.value = { view, partId: part.id }
}

function setCamera(view: DamCamera) {
  cameraRequest.value = { view }
}

function toggleGate(index: number) {
  gateStates.value = gateStates.value.map((open, gate) => (gate === index ? !open : open))
}

function closeGates() {
  gateStates.value = gateStates.value.map(() => false)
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
const tabs = [
  { value: 'facility', label: '工程资料' },
  { value: 'data', label: '数据来源', icon: Database },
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
      sourceLinks.value = data.sources
      catalogState.value = 'ready'
    } catch {
      if (!task.signal.aborted) catalogState.value = 'error'
    }
  },
  { immediate: true },
)

function select(id: string) {
  section.value = 'facility'
  if (compact.value) leftCollapsed.value = true
  void router.push({
    name: 'basin-overview',
    query: {
      facility: id,
      engine: overviewEngine.value === '3d' ? '3d' : undefined,
    },
  })
}

function enterUnifiedReservoir(mode: BusinessMode = 'monitor') {
  if (!active.value) return
  void router.push({
    name: 'reservoir-twin',
    params: { reservoirId: active.value.id },
    query: {
      mode,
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
          :title="compact ? '黄河上游' : '黄河上游数字孪生'"
          :subtitle="model ? '单库三维演示 · 枢纽模型' : overviewEngine === '3d' ? '河源至河口镇 · Cesium 三维地球' : '河源至河口镇 · 流域与水库'"
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          :compact="compact"
          :status="model ? 'demo' : 'unknown'"
          :status-label="model ? '虚拟调度' : overviewEngine === '3d' ? '三维地球' : '公开数据'"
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

        <TwinPanel v-else-if="!model" title="流域工程" subtitle="工程名录" frame-style="P04">
          <label class="upper-search">
            <span class="sr-only">搜索水库或河流</span>
            <input v-model="filter" placeholder="搜索水库或河流" />
          </label>
          <p v-if="catalogState === 'loading'" role="status">正在读取工程名录</p>
          <div v-else-if="catalogState === 'error'">
            <p role="alert">工程名录暂不可用</p>
            <TwinButton size="sm" @click="catalogRetry++">重试</TwinButton>
          </div>
          <div v-else class="upper-sites">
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

        <TwinPanel v-if="!model" title="地图图层" class="upper-layers" frame-style="P04">
          <p v-if="mapState === 'ready' && overviewEngine === '2d'" role="status" aria-live="polite" class="imagery-state">
            <span>
              {{
                imageryState === 'ready'
                  ? '卫星底图 · Sentinel-2 2025'
                  : imageryState === 'loading'
                    ? '卫星影像加载中'
                    : imageryState === 'partial'
                      ? '部分卫星影像未加载'
                      : '卫星影像暂不可用，已显示矢量图层'
              }}
            </span>
            <TwinButton v-if="imageryState === 'unavailable' || imageryState === 'partial'" size="sm" @click="sceneHostRef?.retryImagery()">
              重试影像
            </TwinButton>
          </p>
          <p v-else-if="mapState === 'ready' && overviewEngine === '3d'" role="status" aria-live="polite" class="imagery-state">
            <span>三维底图 · Natural Earth II（离线）</span>
          </p>
          <p><i class="legend-basin" /> 上游汇水区</p>
          <label><input v-model="showNetwork" type="checkbox" /> 河网</label>
          <label><input v-model="showEnclosed" type="checkbox" /> 归并内流区</label>
          <label v-if="overviewEngine === '3d'">
            <input v-model="showCesiumSatellite" type="checkbox" data-testid="cesium-satellite-toggle" />
            Sentinel-2 卫星叠层
          </label>
          <p><i class="legend-site" /> 公开资料收录工程</p>
          <p><i class="legend-extent" /> 工程资料范围</p>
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
            <TwinSegmented
              v-if="supportsTerrainPilot"
              class="upper-terrain-switch"
              data-testid="virtual-terrain-switch"
              :options="terrainOptions"
              :model-value="terrainSelection"
              size="sm"
              aria-label="地形切换"
              @update:model-value="setTerrainMode"
            />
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
            :show-cesium-satellite="showCesiumSatellite"
            :dam-title="active ? active.name + (realDemSelected ? ' · 1:1 实景 DEM 枢纽' : ' · 虚拟枢纽') : undefined"
            :selected-part-id="selectedPartId"
            :gate-states="visibleGateStates"
            :weather="weather"
            :camera-request="cameraRequest"
            :left-rail-open="!leftCollapsed"
            :right-rail-open="!rightCollapsed"
            :terrain-site="terrainPilotSelected && active ? active.id : undefined"
            :real-dem-model="realDemSelected"
            @state-change="mapState = $event"
            @imagery-change="imageryState = $event"
            @select-site="select"
            @dam-ready="damReady = $event"
            @part-select="selectPart($event?.id ?? null)"
          />

          <template v-if="!model">
            <div class="upper-scene-heading">
              <span class="scene-chip">{{ overviewEngine === '3d' ? '三维地球 · Cesium' : '二维流域 · OpenLayers' }}</span>
              <strong>{{ activeId && active ? active.name : '黄河上游' }}</strong>
              <small>{{ activeId && active ? active.river || '工程定位' : '河源 → 河口镇' }}</small>
              <small v-if="!activeId && basinInfo">{{ basinInfo.subbasinCount }} 个子流域 · {{ sites.length }} 处工程</small>
            </div>
            <div v-if="catalogState === 'error'" class="upper-stage-message">
              <p role="alert">地图资料暂不可用</p>
              <TwinButton size="sm" @click="catalogRetry++">重试</TwinButton>
            </div>
            <div v-if="overviewEngine === '2d'" class="upper-map-credit">
              <span v-if="mapState === 'ready'">
                <a href="https://cloudless.eox.at/" target="_blank" rel="noreferrer">EOxCloudless</a> by
                <a href="https://eox.at/" target="_blank" rel="noreferrer">EOX IT Services GmbH</a> (Contains modified
                <a href="https://www.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Sentinel</a> data 2025)
              </span>
              <span>
                <a href="https://data.hydrosheds.org/file/technical-documentation/HydroSHEDS_TechDoc_v1_4.pdf#page=29" target="_blank" rel="noreferrer">HydroSHEDS v1 © WWF 2006–2022</a>
                ·
                <a href="https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GDW/GDW_v1_delta_shp/copyright.txt" target="_blank" rel="noreferrer">GDW © EU 1995–2026</a>
              </span>
            </div>
          </template>
        </div>
      </template>

      <template v-if="!model && mapState === 'ready'" #toolbar>
        <TwinMapToolbar :actions="actions" @action="mapAction" />
      </template>

      <template #right>
        <TwinPanel title="工程档案" frame-style="P04" data-testid="upper-site-detail">
          <div class="upper-tab" aria-label="资料视图">
            <TwinSegmented
              :options="tabs"
              :model-value="section"
              size="sm"
              aria-label="资料视图"
              @update:model-value="section = $event === 'data' ? 'data' : 'facility'"
            />
          </div>
          <template v-if="section === 'facility' && active">
            <h2>{{ active.name }}</h2>
            <p class="muted">{{ [active.region, active.river || '黄河上游', active.kind || '水利工程'].filter(Boolean).join(' · ') }}</p>
            <p v-if="active.note">{{ active.note }}</p>
            <dl v-if="details" class="upper-facts">
              <div v-for="item in details.specifications" :key="item.label"><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div>
            </dl>
            <p class="muted">{{ active.bounds ? '资料范围中心 · ' : '' }}{{ active.longitude.toFixed(3) }}°E · {{ active.latitude.toFixed(3) }}°N</p>

            <template v-if="!model">
              <button
                type="button"
                class="upper-action upper-action--twin"
                data-testid="upper-enter-twin"
                @click="enterUnifiedReservoir('monitor')"
              >
                <Layers :size="16" />
                <span>进入单库数字孪生</span>
                <ChevronRight :size="15" />
              </button>
              <div class="upper-mode-shortcuts" role="group" aria-label="单库模式快捷入口">
                <TwinButton size="sm" variant="wireframe" data-testid="upper-quick-monitor" @click="enterUnifiedReservoir('monitor')">
                  <template #icon><Activity :size="13" /></template>监测
                </TwinButton>
                <TwinButton size="sm" variant="wireframe" data-testid="upper-quick-video" @click="enterUnifiedReservoir('video')">
                  <template #icon><Video :size="13" /></template>视频
                </TwinButton>
                <TwinButton size="sm" variant="wireframe" data-testid="upper-quick-simulation" @click="enterUnifiedReservoir('simulation')">
                  <template #icon><Box :size="13" /></template>仿真
                </TwinButton>
              </div>
              <RouterLink
                class="upper-action upper-action--secondary"
                data-testid="upper-enter-dam"
                :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { scene: 'virtual' } }"
              >
                <Box :size="16" />进入三维演示<ChevronRight :size="15" />
              </RouterLink>
              <RouterLink
                v-if="active.id === 'jiudianxia'"
                class="upper-action upper-action--real-dem"
                data-testid="upper-enter-real-dem"
                :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { scene: 'virtual', terrain: 'real-dem' } }"
              >
                <Layers :size="16" />进入 1:1 实景 DEM 大坝<ChevronRight :size="15" />
              </RouterLink>
            </template>
          </template>
          <p v-else-if="section === 'facility'">请从地图或目录选择一座水库。</p>
          <template v-else>
            <h2>公开资料</h2>
            <ul class="upper-sources">
              <li><a href="https://cloudless.eox.at/documentation/license" target="_blank" rel="noreferrer">EOxCloudless 卫星影像 · 非商业使用许可</a></li>
              <li v-if="active?.sourceUrl?.startsWith('https://')"><a :href="active.sourceUrl" target="_blank" rel="noreferrer">所选工程来源</a></li>
              <li v-for="source in sourceLinks" :key="source.url"><a :href="source.url" target="_blank" rel="noreferrer">{{ source.name }}</a></li>
            </ul>
            <p v-if="basinInfo" class="muted">地图显示 {{ basinInfo.displayReachCount.toLocaleString() }} 段河网。{{ basinInfo.note }}</p>
          </template>
        </TwinPanel>
        <TwinPanel v-if="active && (!model || compact)" title="库区天气" frame-style="P04">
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
        <TwinPanel v-if="!model" title="数据接入" frame-style="P04">
          <dl class="upper-facts">
            <div><dt>实时水位与入出流量</dt><dd>待接入</dd></div>
            <div><dt>设备遥测与巡检</dt><dd>待接入</dd></div>
          </dl>
        </TwinPanel>
      </template>

      <template #bottom>
        <div class="upper-footer-dock">
          <TwinSegmented
            v-if="!model"
            :options="engineOptions"
            :model-value="overviewEngine"
            size="sm"
            aria-label="二三维地图引擎切换"
            data-testid="overview-engine-switch"
            @update:model-value="setOverviewEngine"
          />
          <nav class="upper-footer" aria-label="场景导航">
            <RouterLink :to="{ name: 'basin-overview', query: active ? { facility: active.id, engine: overviewEngine === '3d' ? '3d' : undefined } : {} }" :aria-current="!model ? 'page' : undefined">
              <MapIcon :size="16" />流域与设施
            </RouterLink>
            <RouterLink v-if="active && !compact" :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { mode: 'monitor' } }">
              <Activity :size="16" />单库数字孪生
            </RouterLink>
            <RouterLink v-if="active" :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { scene: 'virtual' } }" :aria-current="model ? 'page' : undefined">
              <Box :size="16" />三维调度演示
            </RouterLink>
          </nav>
        </div>
      </template>
    </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.upper-nav, .upper-nav a, .upper-footer a { display: flex; align-items: center; gap: 7px; }
.upper-nav a, .upper-footer a { padding: 6px 9px; color: var(--twin-color-text); text-decoration: none; font-size: .82rem; }
.upper-nav a:hover, .upper-footer a:hover, a[aria-current=page] { background: var(--twin-color-accent-soft); color: var(--twin-color-accent); }
.upper-nav--reservoir a { padding: 6px 11px; border: 1px solid var(--twin-color-border-strong);
  background: rgba(var(--twin-color-bg-rgb), .76); white-space: nowrap; }
.upper-nav--reservoir svg { color: var(--twin-color-accent); }
.upper-stage { position: absolute; inset: 0; background: radial-gradient(ellipse at 52% 45%, #143759, #081624 78%); overflow: hidden; }
.upper-workspace :deep(.twin-panel p) { margin: 0 0 8px; line-height: 1.5; }
.upper-sites button { cursor: pointer; background: var(--twin-color-surface); color: var(--twin-color-text); border: 1px solid var(--twin-color-border-subtle); }
.upper-search input { width: 100%; padding: 8px; border: 1px solid #416b86; color: #def4ff; background: #0a2032; border-radius: 4px; }
.upper-sites { display: grid; gap: 5px; margin-top: 9px; max-height: 35dvh; overflow: auto; }
.upper-sites button { text-align: left; display: flex; justify-content: space-between; align-items: center; padding: 7px 9px; }
.upper-sites button:hover, .upper-sites button[aria-pressed=true] { background: var(--twin-color-accent-soft); border-color: var(--twin-color-accent); }
.upper-sites strong { display: block; font-size: .87rem; }
.upper-sites small, .muted { color: #a5cada; }
.upper-layers label, .upper-layers p { display: flex; align-items: center; gap: 8px; font-size: .82rem; }
.upper-layers i { display: inline-block; width: 11px; height: 11px; }
.legend-basin { background: #23b4e519; border: 1px solid #95ebff; } .legend-site { border-radius: 50%; background: #9ceeff; }
.imagery-state { flex-wrap: wrap; color: #b1dff1; }
.legend-extent { background: #eec56c61; border: 1px solid #efce88; }
.upper-tab { display: flex; gap: 5px; margin-bottom: 12px; }
.upper-facts { margin: 0 0 8px; }
.upper-facts div { display: flex; justify-content: space-between; gap: 6px; padding: 7px 0; border-bottom: 1px solid #264f68; font-size: .8rem; }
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
.upper-terrain-switch { margin-top: 9px; }
.upper-gate-controls :deep(.twin-btn) { height: 36px; padding-inline: 8px; }
.upper-gate-controls :deep(.twin-btn__content), .upper-gate-controls :deep(.twin-btn__label) { width: 100%; }
.upper-gate-controls :deep(.twin-btn__label) { display: flex; align-items: center; justify-content: space-between; gap: 3px; }
.upper-gate-controls small { font-size: .64rem; }
.upper-gate-controls .gate-open { color: #8afaed; }
.upper-close-gates { margin-top: 7px; height: 34px; }
.upper-action { display: flex; align-items: center; gap: 7px; width: 100%; padding: 8px; border: 1px solid #4e9eae; border-radius: 5px;
  background: #15506a; color: #d7fbff; text-decoration: none; font-weight: 650; font-size: .86rem; cursor: pointer; text-align: left; }
.upper-action--twin { border-color: var(--twin-color-accent); background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), .26), rgba(21, 80, 106, .92)); }
.upper-action--secondary { margin-top: 7px; background: rgba(14, 48, 70, .86); font-size: .82rem; font-weight: 500; }
.upper-action--real-dem { margin-top: 7px; border-color: var(--twin-color-accent); background: rgba(var(--twin-color-accent-rgb), .18); font-size: .82rem; }
.upper-action svg:last-child { margin-left: auto; }
.upper-mode-shortcuts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; margin-top: 6px; }
.upper-sources { padding-left: 18px; font-size: .83rem; line-height: 1.8; } .upper-sources a { color: #a3e6ff; }
.upper-scene-heading { position: absolute; top: calc(var(--twin-header-height) + 20px); left: 50%; transform: translateX(-50%); display: grid; gap: 4px; justify-items: center; padding: 6px 14px; border-radius: 6px; background: #071829ba; letter-spacing: .12em; pointer-events: none; text-align: center; z-index: 2; }
.upper-scene-heading strong { font-size: 1.65rem; } .upper-scene-heading small { color: #acd9ef; }
.scene-chip { border: 1px solid #3f83a9; border-radius: 4px; padding: 3px 9px; color: #a8eafd; font-size: .73rem; }
.upper-map-credit { position: absolute; display: grid; gap: 2px; bottom: 58px; left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100% - 30px); padding: 4px 8px; text-align: center; color: #d9eff9; background: #0b2336e8; border-radius: 4px; font-size: .72rem; z-index: 2; }
.upper-map-credit a { color: inherit; }
.upper-stage-message { position: absolute; top: 48%; left: 50%; transform: translate(-50%, -50%); text-align: center; padding: 12px; background: #0d2c41; border-radius: 6px; z-index: 3; }
.upper-footer-dock { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
.upper-footer { display: flex; white-space: nowrap; gap: 5px; padding: 4px; border: 1px solid var(--twin-color-border-strong); background: var(--twin-color-bg); }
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
  .upper-map-credit { font-size: .62rem; }
  .upper-footer { flex-wrap: wrap; justify-content: center; }
}
</style>
