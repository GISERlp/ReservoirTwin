<script lang="ts">
export type ScientificMapBackdrop =
  | 'light-vector'
  | 'dark-contrast'
  | 'workspace-gray'
  | 'satellite-not-run'

export interface DemoStationFeature {
  id: string
  name: string
  code: string
  x: number
  y: number
  value: number | null
  unit: string
  status: 'normal' | 'warning' | 'unknown'
  statusLabel: string
  elevation: string
  updatedAt: string
  note: string
}

export const DEMO_SCIENTIFIC_STATIONS: readonly DemoStationFeature[] = [
  {
    id: 'st-01',
    name: '示例上游水文断面 A',
    code: 'HYD-01',
    x: 34,
    y: 38,
    value: 1284.6,
    unit: 'm',
    status: 'normal',
    statusLabel: '正常',
    elevation: '2594.2 m',
    updatedAt: '2026-12-01 10:40',
    note: 'DEMO 断面观测样本 · 实时校核正常',
  },
  {
    id: 'st-02',
    name: '示例湿地监测站 B',
    code: 'WET-02',
    x: 56,
    y: 47,
    value: 68.4,
    unit: '%',
    status: 'warning',
    statusLabel: '关注',
    elevation: '2488.0 m',
    updatedAt: '2026-12-01 10:35',
    note: 'DEMO 浅水湿地含水量接近关注阈值',
  },
  {
    id: 'st-03',
    name: '示例支流控制点 C',
    code: 'TRB-03',
    x: 64,
    y: 66,
    value: null,
    unit: 'm³/s',
    status: 'unknown',
    statusLabel: '缺测',
    elevation: '2412.5 m',
    updatedAt: '—',
    note: 'DEMO 传感器待接入（缺测不补零）',
  },
]
</script>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { TwinCalloutLabel, TwinSpatialMarker } from '@twin-ui'

export interface ScientificMapCanvasProps {
  backdrop?: ScientificMapBackdrop
  visibleLayers?: readonly string[]
  selectedStationId?: string | null
  compact?: boolean
}

const props = withDefaults(defineProps<ScientificMapCanvasProps>(), {
  backdrop: 'light-vector',
  visibleLayers: () => ['basin-boundary', 'river-network', 'contours', 'stations', 'wetland'],
  selectedStationId: 'st-01',
  compact: false,
})

const emit = defineEmits<{
  'select-station': [station: DemoStationFeature]
  'viewport-change': [payload: { zoom: number; panX: number; panY: number }]
}>()

const zoom = ref(1)
const panX = ref(0)
const panY = ref(0)
const dragging = ref(false)
let dragStartX = 0
let dragStartY = 0
let startPanX = 0
let startPanY = 0

const layerSet = computed(() => new Set(props.visibleLayers))
const isDarkMap = computed(() => props.backdrop === 'dark-contrast')

const scaleKm = computed(() => {
  const baseKm = 10 / zoom.value
  return baseKm >= 10 ? Math.round(baseKm) : Number(baseKm.toFixed(1))
})

const mapTransformStyle = computed(() => ({
  transform: `translate(${panX.value}px, ${panY.value}px) scale(${zoom.value})`,
}))

function notifyViewport() {
  emit('viewport-change', { zoom: Number(zoom.value.toFixed(2)), panX: Math.round(panX.value), panY: Math.round(panY.value) })
}

function zoomIn() {
  zoom.value = Math.min(2.4, Number((zoom.value + 0.25).toFixed(2)))
  notifyViewport()
}

function zoomOut() {
  zoom.value = Math.max(0.7, Number((zoom.value - 0.25).toFixed(2)))
  notifyViewport()
}

function resetView() {
  zoom.value = 1
  panX.value = 0
  panY.value = 0
  notifyViewport()
}

function flyToPreset(presetId: string) {
  if (presetId === 'upper-reach') {
    zoom.value = 1.45
    panX.value = 80
    panY.value = 46
  } else if (presetId === 'wetland-core') {
    zoom.value = 1.6
    panX.value = -42
    panY.value = -10
  } else if (presetId === 'tributary-out') {
    zoom.value = 1.5
    panX.value = -90
    panY.value = -68
  } else {
    resetView()
    return
  }
  notifyViewport()
}

function onPointerDown(e: PointerEvent) {
  if ((e.target as HTMLElement)?.closest('button')) return
  dragging.value = true
  dragStartX = e.clientX
  dragStartY = e.clientY
  startPanX = panX.value
  startPanY = panY.value
  ;(e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value) return
  panX.value = Math.max(-220, Math.min(220, startPanX + (e.clientX - dragStartX)))
  panY.value = Math.max(-160, Math.min(160, startPanY + (e.clientY - dragStartY)))
}

function onPointerUp(e: PointerEvent) {
  if (!dragging.value) return
  dragging.value = false
  ;(e.currentTarget as HTMLElement)?.releasePointerCapture?.(e.pointerId)
  notifyViewport()
}

function onWheel(e: WheelEvent) {
  e.preventDefault()
  if (e.deltaY < 0) zoomIn()
  else zoomOut()
}

defineExpose({
  zoomIn,
  zoomOut,
  resetView,
  flyToPreset,
  zoom,
  panX,
  panY,
})
</script>

<template>
  <div
    class="sp-map-canvas"
    :class="[
      `sp-map-canvas--${backdrop}`,
      { 'sp-map-canvas--dragging': dragging, 'sp-map-canvas--compact': compact },
    ]"
    :data-map-backdrop="backdrop"
    :data-map-zoom="zoom"
    data-testid="sp-map-canvas"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @wheel.prevent="onWheel"
  >
    <!-- Interactive Pan/Zoom Vector Stage (100% original local SVG DEMO cartography) -->
    <div class="sp-map-stage" :style="mapTransformStyle">
      <svg
        v-if="backdrop === 'light-vector' || backdrop === 'dark-contrast'"
        class="sp-map-svg"
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id="spWetlandHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              :stroke="isDarkMap ? 'rgba(56, 189, 148, 0.36)' : 'rgba(0, 127, 112, 0.26)'"
              stroke-width="2"
            />
          </pattern>
        </defs>

        <!-- Cartographic Graticule -->
        <g :stroke="isDarkMap ? 'rgba(148,163,184,0.12)' : 'rgba(70,84,105,0.08)'" stroke-width="1">
          <line v-for="x in 11" :key="`gx-${x}`" :x1="x * 100" y1="0" :x2="x * 100" y2="720" />
          <line v-for="y in 6" :key="`gy-${y}`" x1="0" :y1="y * 120" x2="1200" :y2="y * 120" />
        </g>

        <!-- Elevation Contour Lines -->
        <g
          v-if="layerSet.has('contours')"
          fill="none"
          :stroke="isDarkMap ? 'rgba(148,163,184,0.22)' : 'rgba(123,135,152,0.28)'"
          stroke-width="1.2"
        >
          <path d="M 80 140 C 260 110, 440 210, 660 175 C 860 140, 1020 220, 1140 165" />
          <path d="M 50 260 C 240 230, 420 330, 690 295 C 900 265, 1040 340, 1160 280" />
          <path d="M 70 430 C 290 400, 510 510, 740 460 C 930 415, 1060 490, 1150 445" />
          <path d="M 110 570 C 310 545, 530 620, 780 575 C 960 540, 1070 595, 1140 560" />
        </g>

        <!-- Basin Boundary Polygon -->
        <path
          v-if="layerSet.has('basin-boundary')"
          d="M 250 185 L 495 145 L 820 190 L 945 340 L 875 555 L 595 600 L 325 520 L 220 355 Z"
          :fill="isDarkMap ? 'rgba(36, 93, 181, 0.14)' : 'rgba(36, 93, 181, 0.05)'"
          :stroke="isDarkMap ? '#60A5FA' : '#465469'"
          stroke-width="1.5"
          stroke-dasharray="6 4"
        />

        <!-- Wetland / Eco Zone Overlay -->
        <path
          v-if="layerSet.has('wetland')"
          d="M 555 295 C 630 270, 735 295, 765 355 C 790 410, 725 460, 640 450 C 570 442, 520 365, 555 295 Z"
          fill="url(#spWetlandHatch)"
          :stroke="isDarkMap ? '#2DD4BF' : '#007F70'"
          stroke-width="1.4"
        />

        <!-- Hydrological Main Stem + Tributaries -->
        <g v-if="layerSet.has('river-network')" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path
            d="M 180 230 C 300 245, 390 290, 480 315 C 580 345, 650 340, 745 395 C 835 445, 920 495, 1060 520"
            :stroke="isDarkMap ? '#38BDF8' : '#245DB5'"
            stroke-width="4"
          />
          <path
            d="M 420 160 C 455 215, 485 265, 515 322"
            :stroke="isDarkMap ? '#7DD3FC' : '#5889CC'"
            stroke-width="2"
          />
          <path
            d="M 760 402 C 745 458, 725 510, 685 570"
            :stroke="isDarkMap ? '#7DD3FC' : '#5889CC'"
            stroke-width="2"
          />
        </g>
      </svg>

      <!-- Satellite NOT_RUN explicit honest state -->
      <div v-else-if="backdrop === 'satellite-not-run'" class="sp-map-not-run">
        <div class="sp-map-not-run__card">
          <strong>实景卫星影像底图 · NOT_RUN</strong>
          <p>按合规要求不外链未授权第三方影像瓦片，也不以 AI 风景图冒充 GIS 卫星底图。接入经授权本地瓦片后即可直接验证。</p>
        </div>
      </div>

      <!-- Interactive Spatial Markers & Callout Labels -->
      <div v-if="layerSet.has('stations') && backdrop !== 'satellite-not-run'" class="sp-map-markers">
        <div
          v-for="st in DEMO_SCIENTIFIC_STATIONS"
          :key="st.id"
          class="sp-map-pin-wrap"
          :style="{ left: `${st.x}%`, top: `${st.y}%` }"
        >
          <TwinCalloutLabel
            v-if="selectedStationId === st.id && !compact"
            :title="st.name"
            :value="st.value"
            :unit="st.unit"
            :status="st.status"
            :status-label="st.statusLabel"
            direction="top-right"
            selected
            @select="emit('select-station', st)"
          />
          <TwinSpatialMarker
            :label="st.code"
            :kind="st.status === 'warning' ? 'anomaly' : 'point'"
            :value="st.value"
            :unit="st.unit"
            :status="st.status"
            :selected="selectedStationId === st.id"
            :pulse="false"
            :data-testid="`sp-station-${st.id}`"
            @select="emit('select-station', st)"
          />
        </div>
      </div>
    </div>

    <!-- Bottom-left Cartographic Scale Bar (non-blocking) -->
    <div class="sp-map-scale twin-tabular" :class="{ 'sp-map-scale--dark': isDarkMap }" aria-label="地图比例尺">
      <span class="sp-map-scale__bar" />
      <span>0 — {{ scaleKm }} km · {{ Math.round(zoom * 100) }}%</span>
    </div>

    <!-- Bottom-right Attribution / DEMO Notice (non-blocking, unobstructed) -->
    <div class="sp-map-attrib" :class="{ 'sp-map-attrib--dark': isDarkMap }">
      DEMO 本地原创矢量测试画布（拖拽平移 · 滚轮缩放）
    </div>
  </div>
</template>

<style scoped>
.sp-map-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  cursor: grab;
  user-select: none;
}

.sp-map-canvas--dragging {
  cursor: grabbing;
}

.sp-map-canvas--light-vector {
  background: #edf1f5;
}

.sp-map-canvas--dark-contrast {
  background: #16202e;
}

.sp-map-canvas--workspace-gray {
  background: #f5f6f8;
}

.sp-map-canvas--satellite-not-run {
  background:
    repeating-linear-gradient(
      0deg,
      rgba(70, 84, 105, 0.06) 0px,
      rgba(70, 84, 105, 0.06) 1px,
      transparent 1px,
      transparent 28px
    ),
    repeating-linear-gradient(
      90deg,
      rgba(70, 84, 105, 0.06) 0px,
      rgba(70, 84, 105, 0.06) 1px,
      transparent 1px,
      transparent 28px
    ),
    #eef1f5;
}

.sp-map-stage {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: center center;
  transition: transform 140ms cubic-bezier(0.2, 0, 0, 1);
}

.sp-map-canvas--dragging .sp-map-stage {
  transition: none;
}

.sp-map-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.sp-map-markers {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.sp-map-pin-wrap {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.sp-map-not-run {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.sp-map-not-run__card {
  max-width: 420px;
  padding: 14px 16px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #dde2e8;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(24, 34, 48, 0.08);
  color: #182230;
}

.sp-map-not-run__card strong {
  display: block;
  font-size: 13.5px;
  margin-bottom: 4px;
}

.sp-map-not-run__card p {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: #465469;
}

.sp-map-scale {
  position: absolute;
  left: 14px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  font-size: 11px;
  color: #182230;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid #dde2e8;
  border-radius: 3px;
  pointer-events: none;
  z-index: 4;
}

.sp-map-scale__bar {
  width: 44px;
  height: 5px;
  border-left: 1.5px solid currentColor;
  border-right: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
}

.sp-map-attrib {
  position: absolute;
  right: 14px;
  bottom: 10px;
  padding: 2px 8px;
  font-size: 11px;
  color: #465469;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid #dde2e8;
  border-radius: 3px;
  pointer-events: none;
  z-index: 4;
}

.sp-map-scale--dark,
.sp-map-attrib--dark {
  color: #e7f2fa;
  background: rgba(24, 34, 48, 0.88);
  border-color: rgba(148, 163, 184, 0.35);
}
</style>
