<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { TwinButton, TwinFloatingInfoCard, TwinStatusTag, type TwinInfoRow } from '@reservoirtwin/twin-ui'
import { mountVirtualDam, type DamCamera, type DamPartAnchor, type DamWeather, type ReservoirWaterMode } from '@/engines/three/virtualDam'
import { damParts, type DamPart } from '@/engines/three/virtualDamParts'
import { loadReservoirTerrain, type ReservoirTerrain } from '@/engines/three/reservoirTerrain'
import { getRealSceneDescriptor } from '@/data/realSceneRegistry'
import type { RealDemSceneInstance } from '@/engines/three/realDemDamScene'
import type {
  FieldProbeReading,
  ReservoirFieldConfig,
  ReservoirFieldGridAsset,
} from '@/engines/three/reservoirField3D'
import type { WatershedChainLiveValues } from '@/engines/three/watershedChain3D'

const props = withDefaults(defineProps<{
  siteId?: string
  title?: string
  selectedPartId?: string | null
  gateStates: readonly boolean[]
  weather: DamWeather
  cameraRequest: { view: DamCamera; partId?: string }
  waterMode?: ReservoirWaterMode
  waterLevelOffsetM?: number
  fieldConfig?: ReservoirFieldConfig
  watershedChainState?: WatershedChainLiveValues
  terrainSite?: string
  realDemModel?: boolean
  showTerrainNotice?: boolean
  leftRailOpen?: boolean
  rightRailOpen?: boolean
}>(), {
  siteId: '',
  title: '峡谷水库 · 虚拟调度',
  selectedPartId: null,
  waterMode: 'normal',
  waterLevelOffsetM: 0,
  realDemModel: false,
  showTerrainNotice: true,
})
const emit = defineEmits<{
  ready: [ready: boolean]
  'part-select': [part: DamPart | null]
  'field-ready': [asset: ReservoirFieldGridAsset]
  'field-probe': [reading: FieldProbeReading | null]
}>()

const host = ref<HTMLDivElement>()
const available = ref<HTMLDivElement>()
const popover = ref<HTMLElement>()
const phase = ref<'loading' | 'ready' | 'error'>('loading')
const terrainMode = ref<'procedural' | 'dsm' | 'real-dem'>('procedural')
const terrainState = ref<'loading' | 'ready' | 'error'>('ready')
const anchor = shallowRef<DamPartAnchor | null>(null)
const resolvedRealSiteId = computed(() => props.siteId || (props.realDemModel ? 'jiudianxia' : ''))
const activeDescriptor = computed(() => (props.realDemModel ? getRealSceneDescriptor(resolvedRealSiteId.value) : undefined))
const activeCatalog = computed(() => (activeDescriptor.value ? activeDescriptor.value.fallbackParts : damParts))
const part = computed(() => anchor.value?.id === props.selectedPartId
  ? activeCatalog.value.find((entry) => entry.id === props.selectedPartId) : undefined)
const infoRows = computed<TwinInfoRow[]>(() => {
  const gate = part.value?.gateIndex
  return gate === undefined ? [] : [{ label: '闸门状态', value: props.gateStates[gate] ? '开启 · 放水动画' : '关闭' }]
})
let instance: ReturnType<typeof mountVirtualDam> | RealDemSceneInstance | undefined
let terrainRequest: AbortController | undefined
const availableSize = shallowRef({ x: 0, y: 0, width: 0, height: 0, stageWidth: 0, stageHeight: 0 })
const popoverSize = shallowRef({ width: 276, height: 128 })
const position = computed(() => {
  if (!anchor.value) return null
  const area = availableSize.value
  if (!area.width || !area.height) return null
  const x = anchor.value.x * area.stageWidth
  const y = anchor.value.y * area.stageHeight
  const width = Math.min(popoverSize.value.width, area.width)
  const height = Math.min(popoverSize.value.height, area.height)
  const right = area.x + area.width
  const bottom = area.y + area.height
  const gap = 14
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
  let left = x + gap
  let top = y - height / 2
  if (left + width > right) left = x - gap - width
  if (left < area.x) {
    left = x - width / 2
    top = y - gap - height >= area.y ? y - gap - height : y + gap
  }
  left = clamp(left, area.x, right - width)
  top = clamp(top, area.y, bottom - height)
  return { x, y, left, top, lineX: clamp(x, left, left + width), lineY: clamp(y, top, top + height), maxWidth: area.width, maxHeight: area.height }
})

async function load() {
  const container = host.value
  if (!container) return
  terrainRequest?.abort()
  const request = new AbortController()
  terrainRequest = request
  instance?.dispose()
  instance = undefined
  phase.value = 'loading'
  terrainMode.value = 'procedural'
  terrainState.value = props.realDemModel || props.terrainSite ? 'loading' : 'ready'
  anchor.value = null
  emit('ready', false)
  function fail() {
    phase.value = 'error'
    anchor.value = null
    emit('ready', false)
  }
  if (props.realDemModel && activeDescriptor.value) {
    try {
      const { mountRealDemScene } = await import('@/engines/three/realDemDamScene')
      if (request.signal.aborted) return
      const demScene = mountRealDemScene(
        activeDescriptor.value.siteId,
        container,
        fail,
        (selection) => emit('part-select', selection),
        (next) => { anchor.value = next },
        (asset) => emit('field-ready', asset),
        (reading) => emit('field-probe', reading),
      )
      instance = demScene
      updateGates(props.gateStates)
      demScene.setWeather(props.weather)
      await demScene.ready
      if (request.signal.aborted) {
        demScene.dispose()
        return
      }
      applyCamera(props.cameraRequest)
      demScene.selectPart(props.selectedPartId)
      demScene.setWaterMode?.(props.waterMode)
      demScene.setWaterLevelOffset?.(props.waterLevelOffsetM)
      if (props.fieldConfig) demScene.setFieldConfig?.(props.fieldConfig)
      if (props.watershedChainState) demScene.setWatershedChain?.(props.watershedChainState)
      terrainMode.value = 'real-dem'
      terrainState.value = 'ready'
      phase.value = 'ready'
      emit('ready', true)
      return
    } catch {
      if (request.signal.aborted) return
      instance?.dispose()
      instance = undefined
      terrainState.value = 'error'
    }
  }
  let dsm: ReservoirTerrain | undefined
  if (!props.realDemModel && props.terrainSite) {
    try {
      dsm = await loadReservoirTerrain(props.terrainSite, request.signal)
    } catch {
      if (request.signal.aborted) return
      terrainState.value = 'error'
    }
  }
  if (request.signal.aborted) return
  try {
    instance = mountVirtualDam(container, fail, (selection) => emit('part-select', selection),
      (next) => { anchor.value = next }, dsm)
    applyCamera(props.cameraRequest)
    updateGates(props.gateStates)
    instance.setWeather(props.weather)
    instance.selectPart(props.selectedPartId)
    if (dsm) {
      terrainMode.value = 'dsm'
      terrainState.value = 'ready'
    }
    phase.value = 'ready'
    emit('ready', true)
  } catch {
    fail()
  }
}

function applyCamera({ view, partId }: typeof props.cameraRequest) {
  if (partId && partId === props.selectedPartId) instance?.focusPart(partId, view)
  else instance?.preset(view)
}

function updateGates(states: readonly boolean[]) {
  states.forEach((open, index) => instance?.setGate(index, open))
}
onMounted(load)
watch(() => [props.siteId, props.terrainSite, props.realDemModel], load)
watch(() => props.gateStates, updateGates)
watch(() => props.weather, (weather) => instance?.setWeather(weather))
watch(() => props.cameraRequest, applyCamera)
watch(() => props.selectedPartId, (id) => instance?.selectPart(id))
watch(() => props.waterMode, (mode) => {
  if (instance && 'setWaterMode' in instance) instance.setWaterMode?.(mode)
})
watch(() => props.waterLevelOffsetM, (offset) => {
  if (instance && 'setWaterLevelOffset' in instance) instance.setWaterLevelOffset?.(offset)
})
watch(
  () => props.fieldConfig,
  (cfg) => {
    if (cfg && instance && 'setFieldConfig' in instance) instance.setFieldConfig?.(cfg)
  },
  { deep: true },
)
watch(
  () => props.watershedChainState,
  (st) => {
    if (st && instance && 'setWatershedChain' in instance) instance.setWatershedChain?.(st)
  },
  { deep: true },
)
watch([host, available, popover], ([stage, area, card], _, cleanup) => {
  if (!stage || !area) return
  function measure() {
    if (!stage || !area) return
    availableSize.value = { x: area.offsetLeft, y: area.offsetTop, width: area.clientWidth, height: area.clientHeight,
      stageWidth: stage.clientWidth, stageHeight: stage.clientHeight }
    if (card) popoverSize.value = { width: card.offsetWidth, height: card.offsetHeight }
  }
  const observer = new ResizeObserver(measure)
  observer.observe(stage)
  observer.observe(area)
  if (card) observer.observe(card)
  measure()
  cleanup(() => observer.disconnect())
}, { flush: 'post' })
onBeforeUnmount(() => { terrainRequest?.abort(); instance?.dispose(); instance = undefined })
</script>

<template>
  <section class="virtual-dam" data-testid="virtual-dam-view" :data-state="phase" :data-weather="weather" :aria-label="title"
    :data-terrain-mode="terrainMode" :data-terrain-state="terrainState"
    @keydown.esc="emit('part-select', null)">
    <div ref="host" class="virtual-dam__canvas" />
    <div ref="available" aria-hidden="true" class="virtual-dam__available"
      :class="{ 'virtual-dam__available--left': leftRailOpen, 'virtual-dam__available--right': rightRailOpen }" />
    <template v-if="part && position">
      <svg aria-hidden="true" class="virtual-dam__leader">
        <line :x1="position.x" :y1="position.y" :x2="position.lineX" :y2="position.lineY" />
        <circle :cx="position.x" :cy="position.y" r="4" />
      </svg>
      <div ref="popover" class="virtual-dam__popover" :style="{ left: `${position.left}px`, top: `${position.top}px`,
          maxWidth: `${position.maxWidth}px`, maxHeight: `${position.maxHeight}px` }">
        <TwinFloatingInfoCard :title="part.name" :subtitle="part.category" status-label="枢纽设施" :rows="infoRows" width="100%"
          data-testid="virtual-part-popover" :data-part-id="part.id" @close="emit('part-select', null)">
          <p class="virtual-dam__part-description">{{ part.description }}</p>
        </TwinFloatingInfoCard>
      </div>
    </template>
    <div v-if="phase !== 'ready'" class="virtual-dam__hud">
      <div v-if="phase === 'loading'" role="status">{{ activeDescriptor ? activeDescriptor.loadingLabel : terrainSite ? '正在加载 DSM 地形' : '正在加载三维' }}</div>
      <div v-else class="virtual-dam__error">
        <span role="alert">三维场景需要 WebGL2。</span>
        <TwinButton size="sm" @click="load">重试</TwinButton>
      </div>
    </div>
    <div v-else-if="showTerrainNotice && (realDemModel || terrainSite)" class="virtual-dam__terrain-notice" role="status">
      <template v-if="terrainMode === 'real-dem'">
        <TwinStatusTag status="demo" label="1:1 实景 DEM 枢纽" compact />
        <span>{{ activeDescriptor?.terrainNoticeSummary }}</span>
      </template>
      <template v-else-if="terrainMode === 'dsm'">
        <TwinStatusTag status="demo" label="DSM 地形试点" compact />
        <span>约 30 米 · 设施与水面示意</span>
      </template>
      <template v-else>
        <span>{{ realDemModel ? '1:1 实景模型未加载，已回退到示意场景' : 'DSM 地形未加载，已回退到示意地形' }}</span>
        <TwinButton size="sm" aria-label="重试试点地形" @click="load">重试</TwinButton>
      </template>
    </div>
  </section>
</template>

<style scoped>
.virtual-dam, .virtual-dam__canvas { position: absolute; inset: 0; }
.virtual-dam { isolation: isolate; background: #102f40; color: #deedf3; }
.virtual-dam__canvas :deep(canvas) { display: block; touch-action: none; }
.virtual-dam__canvas :deep(canvas:focus-visible) { outline: 2px solid #a1f7ec; outline-offset: -2px; }
.virtual-dam__available { position: absolute; inset: calc(var(--twin-header-height, 68px) + 16px) 12px 54px; pointer-events: none; }
.virtual-dam__available--left { left: calc(var(--twin-sidebar-width, 324px) + var(--twin-gap, 12px) + 8px); }
.virtual-dam__available--right { right: calc(var(--twin-sidebar-width, 324px) + var(--twin-gap, 12px) + 8px); }
.virtual-dam__leader { position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; pointer-events: none; }
.virtual-dam__leader line, .virtual-dam__leader circle { stroke: var(--twin-color-accent); stroke-width: 1.5; fill: var(--twin-color-bg); }
.virtual-dam__popover { position: absolute; z-index: 4; width: 276px; }
.virtual-dam__popover :deep(.twin-float-card) { max-height: inherit; }
.virtual-dam__popover :deep(.twin-float-card__body) { min-height: 0; overflow: auto; }
.virtual-dam__part-description { margin: 5px 0 0; font-size: .8rem; line-height: 1.5; }
.virtual-dam__hud {
  position: absolute;
  z-index: 2;
  top: clamp(86px, 11vh, 118px);
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: min(90%, 390px);
  display: grid;
  justify-items: center;
  gap: 7px;
  padding: 9px 13px 7px;
  border: 1px solid #58aec388;
  border-radius: 7px;
  background: #0b263ae8;
  box-shadow: 0 6px 18px #03121f44;
}
.virtual-dam__error { display: flex; align-items: center; gap: 8px; }
.virtual-dam__terrain-notice { position: absolute; left: 50%; bottom: var(--virtual-dam-notice-bottom, 56px); z-index: 2; transform: translateX(-50%);
  display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 5px 8px; width: max-content;
  max-width: calc(100% - 18px); padding: 5px 8px; background: var(--twin-color-bg); color: var(--twin-color-text);
  border: 1px solid var(--twin-color-border-subtle); font-size: .72rem; }
</style>
