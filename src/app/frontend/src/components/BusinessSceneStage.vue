<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Compass, Crosshair, Layers } from '@lucide/vue'
import { TwinSpatialMarker } from '@reservoirtwin/twin-ui'
import type {
  BusinessMode,
  SceneCommand,
  SceneFeatureItem,
  SceneKind,
  SceneViewportState,
} from '@/types/contracts'

export interface SimulationOverlayState {
  active: boolean
  virtualLevelM: number
  gateAvgPct: number
  elapsedSeconds: number
}

export interface BusinessSceneStageProps {
  sceneKind: SceneKind
  mode?: BusinessMode
  headline: string
  engineTarget: string
  visibleLayers?: readonly string[]
  features?: readonly SceneFeatureItem[]
  selectedFeatureId?: string | null
  viewport?: SceneViewportState
  initialPick?: { x: number; y: number } | null
  simulationOverlay?: SimulationOverlayState | null
  showCascadeArrows?: boolean
}

const props = withDefaults(defineProps<BusinessSceneStageProps>(), {
  mode: 'monitor',
  visibleLayers: () => ['terrain', 'river', 'reservoir', 'station', 'facilities'],
  features: () => [],
  selectedFeatureId: null,
  viewport: () => ({ zoom: 1, panX: 0, panY: 0 }),
  initialPick: null,
  simulationOverlay: null,
  showCascadeArrows: true,
})

const emit = defineEmits<{
  'canvas-pick': [coords: { x: number; y: number }]
  'select-feature': [featureId: string]
  'update:viewport': [viewport: SceneViewportState]
}>()

const mountCount = ref(0)
const lastPick = ref<{ x: number; y: number } | null>(props.initialPick)
const dragging = ref(false)
let dragStartX = 0
let dragStartY = 0
let originPanX = 0
let originPanY = 0
let movedDuringDrag = false

onMounted(() => {
  mountCount.value += 1
})

const visibleLayerSet = computed(() => new Set(props.visibleLayers))

const filteredFeatures = computed(() =>
  props.features.filter((f) => visibleLayerSet.value.has(f.layerKey)),
)

const stageTransformStyle = computed(() => ({
  transform: `translate3d(${props.viewport.panX}px, ${props.viewport.panY}px, 0) scale(${props.viewport.zoom})`,
}))

const simWaterOffsetPx = computed(() => {
  if (!props.simulationOverlay?.active) return 0
  const lvl = props.simulationOverlay.virtualLevelM
  // Map DEMO virtual range 2560..2605m into subtle SVG water surface rise (-24px..+14px)
  return Math.max(-26, Math.min(18, Math.round((2595 - lvl) * 1.1)))
})

function clampZoom(next: number): number {
  return Number(Math.max(0.75, Math.min(2.0, next)).toFixed(2))
}

function dispatchCommand(cmd: SceneCommand) {
  if (cmd.type === 'select' || cmd.type === 'focus') {
    emit('select-feature', cmd.featureId)
    if (cmd.type === 'focus') {
      const target = props.features.find((f) => f.id === cmd.featureId)
      if (target) {
        const nextPanX = Math.round((50 - target.xPct) * 3.5)
        const nextPanY = Math.round((50 - target.yPct) * 2.2)
        emit('update:viewport', {
          zoom: Math.max(1.08, props.viewport.zoom),
          panX: Math.max(-180, Math.min(180, nextPanX)),
          panY: Math.max(-120, Math.min(120, nextPanY)),
        })
      }
    }
    return
  }

  if (cmd.type === 'reset-view') {
    emit('update:viewport', { zoom: 1, panX: 0, panY: 0 })
    return
  }

  if (cmd.type === 'zoom') {
    const delta = cmd.direction === 'in' ? 0.15 : -0.15
    emit('update:viewport', {
      ...props.viewport,
      zoom: clampZoom(props.viewport.zoom + delta),
    })
  }
}

defineExpose({ dispatchCommand })

function onPointerDown(event: PointerEvent) {
  if ((event.target as HTMLElement)?.closest('.scene-marker-slot')) return
  dragging.value = true
  movedDuringDrag = false
  dragStartX = event.clientX
  dragStartY = event.clientY
  originPanX = props.viewport.panX
  originPanY = props.viewport.panY
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value) return
  const dx = event.clientX - dragStartX
  const dy = event.clientY - dragStartY
  if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
    movedDuringDrag = true
    emit('update:viewport', {
      ...props.viewport,
      panX: Math.max(-240, Math.min(240, Math.round(originPanX + dx))),
      panY: Math.max(-160, Math.min(160, Math.round(originPanY + dy))),
    })
  }
}

function onPointerUp() {
  dragging.value = false
}

function onWheel(event: WheelEvent) {
  const delta = event.deltaY < 0 ? 0.1 : -0.1
  emit('update:viewport', {
    ...props.viewport,
    zoom: clampZoom(props.viewport.zoom + delta),
  })
}

function handleCanvasClick(event: MouseEvent) {
  if (movedDuringDrag) {
    movedDuringDrag = false
    return
  }
  if ((event.target as HTMLElement)?.closest('.scene-marker-slot')) return
  const target = event.currentTarget as HTMLElement | null
  if (!target) return
  const rect = target.getBoundingClientRect()
  const coords = {
    x: Math.round(event.clientX - rect.left),
    y: Math.round(event.clientY - rect.top),
  }
  lastPick.value = coords
  emit('canvas-pick', coords)
}

function handleMarkerSelect(id: string) {
  emit('select-feature', id)
}
</script>

<template>
  <div
    class="biz-scene"
    :class="[`biz-scene--${sceneKind}`, { 'biz-scene--dragging': dragging }]"
    :data-scene-kind="sceneKind"
    :data-scene-mode="mode"
    :data-scene-mount-count="String(mountCount)"
    :data-scene-zoom="viewport.zoom.toFixed(2)"
    data-testid="scene-canvas"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointerleave="onPointerUp"
    @wheel.prevent="onWheel"
    @click="handleCanvasClick"
  >
    <!-- Transformable SVG + Spatial Marker Layer (100% Procedural DEMO Canvas) -->
    <div class="biz-scene__world" :style="stageTransformStyle">
      <svg
        class="biz-scene__grid"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id="bizMinorGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(110, 200, 255, 0.07)" stroke-width="1" />
          </pattern>
          <pattern id="bizMajorGrid" width="200" height="200" patternUnits="userSpaceOnUse">
            <rect width="200" height="200" fill="url(#bizMinorGrid)" />
            <path d="M 200 0 L 0 0 0 200" fill="none" stroke="rgba(0, 216, 255, 0.14)" stroke-width="1" />
          </pattern>
          <radialGradient id="bizDepth" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stop-color="#132944" stop-opacity="0.9" />
            <stop offset="65%" stop-color="#0D1B2E" stop-opacity="0.96" />
            <stop offset="100%" stop-color="#08101C" stop-opacity="1" />
          </radialGradient>
        </defs>

        <rect width="1920" height="1080" fill="url(#bizDepth)" />
        <rect v-if="visibleLayerSet.has('terrain')" width="1920" height="1080" fill="url(#bizMajorGrid)" />

        <!-- Basin Scene Vector Placeholder -->
        <g v-if="sceneKind === 'basin'" fill="none" stroke-linecap="square">
          <polygon
            v-if="visibleLayerSet.has('terrain')"
            points="580,250 1160,210 1440,420 1350,780 760,820 490,560"
            stroke="rgba(110, 200, 255, 0.24)"
            stroke-width="1.5"
            fill="rgba(0, 216, 255, 0.03)"
          />
          <polygon
            v-if="visibleLayerSet.has('terrain')"
            points="660,310 1090,280 1330,450 1240,710 800,740 580,530"
            stroke="rgba(110, 200, 255, 0.14)"
            stroke-width="1"
            stroke-dasharray="6 4"
          />
          <path
            v-if="visibleLayerSet.has('river')"
            d="M 460 445 C 630 435, 780 480, 920 510 C 1080 545, 1220 558, 1460 612"
            stroke="rgba(0, 216, 255, 0.52)"
            stroke-width="3"
          />
          <path
            v-if="visibleLayerSet.has('river') && showCascadeArrows"
            d="M 480 455 C 640 492, 790 508, 1420 606"
            stroke="rgba(110, 200, 255, 0.28)"
            stroke-width="1.5"
            stroke-dasharray="10 8"
          />
        </g>

        <!-- Engineering Three.js Scene Isometric Dam Frame Placeholder -->
        <g v-else-if="sceneKind === 'engineering'" class="twin-scene-enter" fill="none">
          <polygon
            v-if="visibleLayerSet.has('facilities') || visibleLayerSet.has('terrain')"
            points="680,410 1240,410 1310,610 610,610"
            stroke="rgba(0, 216, 255, 0.48)"
            stroke-width="1.8"
            fill="rgba(0, 216, 255, 0.06)"
          />
          <line x1="790" y1="410" x2="765" y2="610" stroke="rgba(110, 200, 255, 0.36)" stroke-width="1" />
          <line x1="910" y1="410" x2="900" y2="610" stroke="rgba(110, 200, 255, 0.36)" stroke-width="1" />
          <line x1="1010" y1="410" x2="1020" y2="610" stroke="rgba(110, 200, 255, 0.36)" stroke-width="1" />
          <line x1="1130" y1="410" x2="1155" y2="610" stroke="rgba(110, 200, 255, 0.36)" stroke-width="1" />
          <!-- Visual-only virtual water elevation indicator when simulation active -->
          <rect
            v-if="simulationOverlay?.active"
            x="640"
            :y="460 + simWaterOffsetPx"
            width="640"
            :height="Math.max(40, 140 - simWaterOffsetPx)"
            fill="rgba(0, 216, 255, 0.16)"
            stroke="rgba(0, 216, 255, 0.65)"
            stroke-dasharray="6 3"
          />
          <rect
            v-if="simulationOverlay?.active && simulationOverlay.gateAvgPct > 0"
            x="840"
            y="610"
            width="240"
            :height="Math.round(35 + simulationOverlay.gateAvgPct * 0.7)"
            fill="rgba(110, 200, 255, 0.22)"
            stroke="rgba(0, 216, 255, 0.55)"
            stroke-dasharray="4 4"
          />
        </g>

        <!-- Reservoir Cesium Scene Contour Placeholder -->
        <g v-else class="twin-scene-enter" fill="none">
          <ellipse
            v-if="visibleLayerSet.has('terrain')"
            cx="960"
            cy="520"
            rx="380"
            ry="200"
            stroke="rgba(0, 216, 255, 0.28)"
            stroke-dasharray="8 6"
          />
          <ellipse
            v-if="visibleLayerSet.has('river') || visibleLayerSet.has('reservoir')"
            cx="960"
            cy="520"
            :rx="240"
            :ry="120 - Math.round(simWaterOffsetPx * 0.5)"
            stroke="rgba(110, 200, 255, 0.35)"
            fill="rgba(0, 216, 255, 0.06)"
          />
          <line x1="960" y1="280" x2="960" y2="760" stroke="rgba(110, 200, 255, 0.14)" />
          <line x1="540" y1="520" x2="1380" y2="520" stroke="rgba(110, 200, 255, 0.14)" />
        </g>
      </svg>

      <!-- Interactive Feature Markers (click stops propagation cleanly) -->
      <div
        v-for="feat in filteredFeatures"
        :key="feat.id"
        class="scene-marker-slot"
        :style="{ left: `${feat.xPct}%`, top: `${feat.yPct}%` }"
        :data-feature-id="feat.id"
        @click.stop
      >
        <TwinSpatialMarker
          :label="feat.label"
          :kind="feat.kind"
          :value="feat.value"
          :unit="feat.unit"
          :status="feat.status"
          :selected="selectedFeatureId === feat.id"
          :pulse="selectedFeatureId === feat.id"
          @select="handleMarkerSelect(feat.id)"
        />
      </div>
    </div>

    <!-- Top-center subtle engine/mode status & pointer pick readout (non-blocking) -->
    <div class="biz-scene__hud-chip">
      <span class="hud-chip__tag">
        <Layers :size="13" aria-hidden="true" />
        <span>DEMO 占位 · {{ engineTarget }}</span>
      </span>
      <strong class="hud-chip__title">{{ headline }}</strong>
      <span v-if="simulationOverlay?.active" class="hud-chip__sim" data-testid="scene-sim-visual-badge">
        虚拟演示视觉状态 · 设定库水位 {{ simulationOverlay.virtualLevelM.toFixed(1) }}m / 均开度 {{ simulationOverlay.gateAvgPct }}%（仅示意）
      </span>
      <span class="hud-chip__pick twin-tabular" data-testid="scene-pick-readout">
        <Crosshair :size="12" aria-hidden="true" />
        <template v-if="lastPick">场景拾取 ({{ lastPick.x }}px, {{ lastPick.y }}px)</template>
        <template v-else>点击/拖拽画布体验空间交互</template>
      </span>
    </div>

    <!-- Top-right HUD compass & scale bar placeholder (tracks outside right sidebar) -->
    <div class="biz-scene__compass" aria-hidden="true">
      <Compass :size="16" />
      <span class="twin-tabular">N · ZOOM {{ Math.round(viewport.zoom * 100) }}% · DEMO</span>
    </div>

    <!-- Optional caller non-blocking overlay slot -->
    <slot name="overlay" />
  </div>
</template>

<style scoped>
.biz-scene {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  cursor: grab;
  user-select: none;
  background: var(--twin-color-canvas);
}

.biz-scene--dragging {
  cursor: grabbing;
}

.biz-scene__world {
  position: absolute;
  inset: 0;
  transform-origin: center center;
  transition: transform 140ms ease-out;
}

.biz-scene--dragging .biz-scene__world {
  transition: none;
}

.biz-scene__grid {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.scene-marker-slot {
  position: absolute;
  transform: translate(-50%, -86%);
  z-index: 4;
}

.biz-scene__hud-chip {
  position: absolute;
  top: calc(var(--twin-header-height) + 14px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 5;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  max-width: min(760px, 44vw);
  padding: 6px 12px;
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(0, 216, 255, 0.34);
  backdrop-filter: blur(8px);
  pointer-events: none;
}

.hud-chip__tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 7px;
  font-size: 11px;
  color: var(--twin-color-accent);
  border: 1px solid rgba(0, 216, 255, 0.42);
  background: rgba(0, 216, 255, 0.1);
}

.hud-chip__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--twin-color-text);
}

.hud-chip__sim {
  padding: 1px 7px;
  font-size: 11px;
  color: var(--twin-color-highlight);
  background: rgba(27, 167, 255, 0.16);
  border: 1px solid rgba(110, 200, 255, 0.35);
}

.hud-chip__pick {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
}

.biz-scene__compass {
  position: absolute;
  top: calc(var(--twin-header-height) + 14px);
  right: calc(var(--twin-sidebar-width) + 46px);
  z-index: 5;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
  background: rgba(11, 18, 32, 0.7);
  border: 1px solid rgba(110, 200, 255, 0.24);
  pointer-events: none;
}

@media (max-width: 1440px) {
  .biz-scene__compass {
    display: none;
  }

  .biz-scene__hud-chip {
    max-width: min(560px, 42vw);
  }
}
</style>
