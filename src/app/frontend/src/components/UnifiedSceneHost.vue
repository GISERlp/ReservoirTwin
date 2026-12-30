<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import { TwinButton, useVisibilityPause } from '@reservoirtwin/twin-ui'
import type { BasinFacility } from '@/data/basinCatalog'
import type { BasemapId } from '@/engines/basemaps'
import type { ImageryStatus } from '@/engines/openlayers/upperYellowMap'
import type { DamCamera, DamWeather, ReservoirWaterMode } from '@/engines/three/virtualDam'
import type { DamPart } from '@/engines/three/virtualDamParts'
import type {
  FieldProbeReading,
  ReservoirFieldConfig,
  ReservoirFieldGridAsset,
} from '@/engines/three/reservoirField3D'
import type { WatershedChainLiveValues } from '@/engines/three/watershedChain3D'
import {
  hasRealDamModel,
  type CascadeMapOverlay,
  type UnifiedEngineKind,
  type UnifiedSceneState,
  type UnifiedSpatialAdapter,
} from '@/engines/sceneTypes'

const VirtualDamPreview = defineAsyncComponent(() => import('@/components/VirtualDamPreview.vue'))

const props = withDefaults(
  defineProps<{
    engine: UnifiedEngineKind
    viewMode?: 'basin' | 'reservoir' | 'engineering'
    sites?: readonly BasinFacility[]
    activeSite?: BasinFacility
    activeId?: string
    catalogReady?: boolean
    showNetwork?: boolean
    showEnclosed?: boolean
    basemap?: BasemapId
    cascadeOverlay?: CascadeMapOverlay | null
    cesiumTerrain?: boolean
    // Three.js engineering dam props (only consumed when engine === 'three-dam')
    damTitle?: string
    selectedPartId?: string | null
    gateStates?: readonly boolean[]
    weather?: DamWeather
    cameraRequest?: { view: DamCamera; partId?: string }
    waterMode?: ReservoirWaterMode
    waterLevelOffsetM?: number
    fieldConfig?: ReservoirFieldConfig
    watershedChainState?: WatershedChainLiveValues
    terrainSite?: string
    realDemModel?: boolean
    showTerrainNotice?: boolean
    leftRailOpen?: boolean
    rightRailOpen?: boolean
  }>(),
  {
    viewMode: 'basin',
    sites: () => [],
    activeId: '',
    catalogReady: true,
    showNetwork: false,
    showEnclosed: false,
    basemap: 'esri-sat',
    cascadeOverlay: null,
    cesiumTerrain: true,
    damTitle: '水库枢纽 · 三维演示',
    selectedPartId: null,
    gateStates: () => [],
    weather: 'sunny',
    cameraRequest: () => ({ view: 'dam' }),
    waterMode: 'normal',
    waterLevelOffsetM: 0,
    realDemModel: false,
    showTerrainNotice: true,
    leftRailOpen: true,
    rightRailOpen: true,
  },
)

const emit = defineEmits<{
  'state-change': [state: UnifiedSceneState]
  'imagery-change': [status: ImageryStatus]
  'select-site': [id: string]
  'dam-ready': [ready: boolean]
  'part-select': [part: DamPart | null]
  'field-ready': [asset: ReservoirFieldGridAsset]
  'field-probe': [reading: FieldProbeReading | null]
}>()

const mapHost = ref<HTMLDivElement>()
const sceneState = ref<UnifiedSceneState>('loading')
const imageryState = ref<ImageryStatus>('loading')
const retryNonce = ref(0)
const mountCount = ref(0)
const { isPageHidden } = useVisibilityPause()

let adapter: UnifiedSpatialAdapter | undefined
let loadTask: AbortController | undefined

const isMapEngine = computed(() => props.engine === 'ol-2d' || props.engine === 'cesium-3d')

function updateState(next: UnifiedSceneState) {
  sceneState.value = next
  emit('state-change', next)
}

function updateImagery(next: ImageryStatus) {
  imageryState.value = next
  emit('imagery-change', next)
}

function disposeAdapter() {
  loadTask?.abort()
  loadTask = undefined
  adapter?.dispose()
  adapter = undefined
}

function syncActiveSite() {
  if (!adapter) return
  adapter.select(props.activeSite?.id ?? '')
  if (props.viewMode === 'reservoir' && props.activeSite) {
    adapter.focus(props.activeSite)
  } else if (props.activeSite && props.activeId) {
    adapter.focus(props.activeSite)
  } else {
    adapter.fit()
  }
}

watch(
  [mapHost, () => props.engine, () => props.viewMode, () => props.catalogReady, retryNonce],
  async ([container, engine, viewMode, ready], _, onCleanup) => {
    disposeAdapter()
    if (engine === 'three-dam') {
      updateState('ready')
      return
    }
    if (!container || !ready) return
    const controller = new AbortController()
    loadTask = controller
    onCleanup(() => {
      controller.abort()
    })

    updateState('loading')
    updateImagery('loading')

    try {
      if (engine === 'ol-2d') {
        const { mountUpperYellowMap } = await import('@/engines/openlayers/upperYellowMap')
        controller.signal.throwIfAborted()
        const enrichedSites = props.sites.map((s) => ({ ...s, has3d: hasRealDamModel(s.id) }))
        const mounted = await mountUpperYellowMap(
          container,
          enrichedSites,
          (id) => emit('select-site', id),
          controller.signal,
          (status) => updateImagery(status),
          props.basemap,
        )
        if (controller.signal.aborted) {
          mounted.dispose()
          return
        }
        adapter = mounted
        adapter.showNetwork(props.showNetwork)
        adapter.showEnclosed(props.showEnclosed)
        adapter.setCascadeOverlay?.(props.cascadeOverlay ?? null)
        adapter.setVisible?.(!isPageHidden.value)
        mountCount.value += 1
        syncActiveSite()
        updateState('ready')
        return
      }

      if (engine === 'cesium-3d') {
        const { mountBasinGlobe } = await import('@/engines/cesium/basinGlobe')
        controller.signal.throwIfAborted()
        const mounted = await mountBasinGlobe(
          container,
          props.sites,
          (id) => emit('select-site', id),
          controller.signal,
          {
            viewMode: viewMode === 'reservoir' ? 'reservoir' : 'basin',
            initialSite: props.activeSite,
            showNetwork: props.showNetwork,
            showEnclosed: props.showEnclosed,
            basemap: props.basemap,
            enableTerrain: props.cesiumTerrain,
            onImageryStatus: (status) => updateImagery(status),
          },
        )
        if (controller.signal.aborted) {
          mounted.dispose()
          return
        }
        adapter = mounted
        adapter.setVisible?.(!isPageHidden.value)
        mountCount.value += 1
        syncActiveSite()
        updateState('ready')
      }
    } catch {
      if (!controller.signal.aborted) updateState('error')
    }
  },
  { flush: 'post' },
)

watch(
  () => [props.activeId, props.activeSite?.id] as const,
  () => {
    if (isMapEngine.value && sceneState.value === 'ready') {
      syncActiveSite()
    }
  },
)

watch(
  () => props.showNetwork,
  (show) => adapter?.showNetwork(show),
)

watch(
  () => props.showEnclosed,
  (show) => adapter?.showEnclosed(show),
)

watch(
  () => props.basemap,
  (id) => {
    if (isMapEngine.value) adapter?.setBasemap?.(id)
  },
)

watch(
  () => props.cascadeOverlay,
  (overlay) => {
    if (props.engine === 'ol-2d') adapter?.setCascadeOverlay?.(overlay ?? null)
  },
  { deep: true },
)

watch(
  () => props.cesiumTerrain,
  (enabled) => {
    if (props.engine === 'cesium-3d') adapter?.setTerrainEnabled?.(enabled)
  },
)

watch(isPageHidden, (hidden) => {
  adapter?.setVisible?.(!hidden)
})

function onDamReady(ready: boolean) {
  if (ready) mountCount.value += 1
  emit('dam-ready', ready)
}

function reload() {
  retryNonce.value += 1
}

function zoom(delta: 1 | -1) {
  adapter?.zoom(delta)
}

function fit() {
  adapter?.fit()
}

function focus(site: BasinFacility) {
  adapter?.focus(site)
}

function focusExtent(bounds: [number, number, number, number], maxZoom?: number) {
  adapter?.focusExtent?.(bounds, maxZoom)
}

function retryImagery() {
  adapter?.retryImagery?.()
}

onBeforeUnmount(() => {
  disposeAdapter()
})

defineExpose({
  zoom,
  fit,
  focus,
  focusExtent,
  retryImagery,
  reload,
})
</script>

<template>
  <div
    class="unified-scene-host"
    data-testid="unified-scene-host"
    :data-active-engine="engine"
    :data-scene-state="sceneState"
    :data-scene-host-mounts="String(mountCount)"
  >
    <VirtualDamPreview
      v-if="engine === 'three-dam' && activeSite"
      :key="activeSite.id"
      :site-id="activeSite.id"
      :title="damTitle"
      :selected-part-id="selectedPartId"
      :gate-states="gateStates"
      :weather="weather"
      :camera-request="cameraRequest"
      :water-mode="waterMode"
      :water-level-offset-m="waterLevelOffsetM"
      :field-config="fieldConfig"
      :watershed-chain-state="watershedChainState"
      :left-rail-open="leftRailOpen"
      :right-rail-open="rightRailOpen"
      :terrain-site="terrainSite"
      :real-dem-model="realDemModel"
      :show-terrain-notice="showTerrainNotice"
      @ready="onDamReady"
      @part-select="emit('part-select', $event)"
      @field-ready="emit('field-ready', $event)"
      @field-probe="emit('field-probe', $event)"
    />

    <div
      v-else-if="isMapEngine"
      ref="mapHost"
      :key="engine"
      class="unified-scene-host__canvas"
      :class="{
        'unified-scene-host__canvas--cesium': engine === 'cesium-3d',
        'unified-scene-host__canvas--ol': engine === 'ol-2d',
        'unified-scene-host__canvas--rail-left': leftRailOpen,
      }"
      :data-testid="engine === 'ol-2d' ? 'upper-yellow-map' : 'basin-cesium-globe'"
      :data-map-state="sceneState"
      :data-imagery-state="imageryState"
      tabindex="0"
      :aria-label="engine === 'ol-2d' ? '黄河上游 OpenLayers 二维地图' : '黄河上游 Cesium 三维地球'"
    />

    <div v-if="isMapEngine && sceneState !== 'ready'" class="unified-scene-host__status">
      <p v-if="sceneState === 'loading'" role="status">
        {{ engine === 'ol-2d' ? '正在加载二维流域与河网' : '正在加载 Cesium 三维地球' }}
      </p>
      <template v-else>
        <p role="alert">
          {{ engine === 'ol-2d' ? '二维地图资料暂不可用' : 'Cesium 三维地球加载失败，请检查 WebGL2 支持' }}
        </p>
        <TwinButton size="sm" @click="reload">重试</TwinButton>
      </template>
    </div>
  </div>
</template>

<style scoped>
.unified-scene-host,
.unified-scene-host__canvas {
  position: absolute;
  inset: 0;
}

.unified-scene-host {
  overflow: hidden;
  background: radial-gradient(ellipse at 52% 45%, #143759, #081624 78%);
}

.unified-scene-host__canvas--cesium :deep(.cesium-viewer-bottom) {
  bottom: 58px;
  left: 50%;
  transform: translateX(-50%);
}

.unified-scene-host__canvas--ol::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
  background: radial-gradient(ellipse 68% 66% at 50% 50%, rgba(5, 14, 28, 0) 56%, rgba(4, 11, 22, 0.56) 100%);
}

.unified-scene-host__canvas :deep(.ol-scale-line) {
  bottom: 16px;
  left: 18px;
  z-index: 4;
  padding: 4px 8px 5px;
  background: rgba(6, 18, 32, 0.86);
  border: 1px solid rgba(56, 232, 255, 0.36);
  border-radius: 0;
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
  transition: left 0.2s ease;
}

.unified-scene-host__canvas--rail-left :deep(.ol-scale-line) {
  left: calc(var(--twin-sidebar-width, 320px) + 26px);
}

.unified-scene-host__canvas :deep(.ol-scale-line-inner) {
  color: #dff7ff;
  border-color: #4ef0ff;
  border-width: 1.5px;
  font-family: var(--twin-font-mono, monospace);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1.25;
  padding: 0 4px 2px;
}

@media (max-width: 1050px) {
  .unified-scene-host__canvas--rail-left :deep(.ol-scale-line) {
    left: 18px;
  }
}

.unified-scene-host__status {
  position: absolute;
  top: 48%;
  left: 50%;
  z-index: 3;
  transform: translate(-50%, -50%);
  text-align: center;
  padding: 12px 16px;
  background: #0d2c41f0;
  border: 1px solid var(--twin-color-border-strong);
  border-radius: 6px;
}

.unified-scene-host__status p {
  margin: 0 0 8px;
}

@media (max-width: 560px) {
  .unified-scene-host__canvas :deep(.ol-scale-line) {
    bottom: 62px;
    left: 12px;
  }
}
</style>
