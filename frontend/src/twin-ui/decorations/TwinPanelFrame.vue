<script setup lang="ts">
import { computed, useId } from 'vue'
import type { TwinPanelFrameId } from './panelFrames'
import { useReducedMotion } from '../animations/useReducedMotion'
import { useVisibilityPause } from '../animations/useVisibilityPause'

export interface TwinPanelFrameProps {
  frameStyle?: TwinPanelFrameId
  width: number
  height: number
  cutCorner?: number
  accentLevel?: 'normal' | 'strong' | 'subtle'
  animated?: boolean
}

const props = withDefaults(defineProps<TwinPanelFrameProps>(), {
  frameStyle: 'P01',
  cutCorner: 10,
  accentLevel: 'normal',
  animated: false,
})

const { isReducedMotion } = useReducedMotion()
const { isPageHidden } = useVisibilityPause()
const uid = useId()
const ids = {
  railGrad: `tpf-rail-${uid}`,
  glowGrad: `tpf-glow-${uid}`,
  pulseGrad: `tpf-pulse-${uid}`,
  softGlow: `tpf-fglow-${uid}`,
  topPath: `tpf-tpath-${uid}`,
  pulseMask: `tpf-pmask-${uid}`,
}

const W = computed(() => Math.max(48, Math.round(props.width)))
const H = computed(() => Math.max(40, Math.round(props.height)))
const C = computed(() => {
  const maxC = Math.floor(Math.min(W.value, H.value) / 5)
  if (props.frameStyle === 'P05' || props.frameStyle === 'P08' || props.frameStyle === 'P10') return 0
  return Math.max(0, Math.min(maxC, Math.round(props.cutCorner)))
})
const Cs = computed(() => Math.max(0, Math.round(C.value * 0.55)))

const strokePrimary = computed(() =>
  props.accentLevel === 'strong'
    ? 'var(--twin-color-border-strong)'
    : props.accentLevel === 'subtle'
      ? 'var(--twin-color-border-subtle)'
      : 'var(--twin-color-border-subtle)',
)

const showPulse = computed(
  () =>
    props.animated &&
    !isReducedMotion.value &&
    !isPageHidden.value &&
    (props.frameStyle === 'P01' ||
      props.frameStyle === 'P02' ||
      props.frameStyle === 'P03' ||
      props.frameStyle === 'P04' ||
      props.frameStyle === 'P06' ||
      props.frameStyle === 'P09'),
)

// P01 standard industrial polygon
const p01Poly = computed(() => {
  const w = W.value
  const h = H.value
  const c = C.value
  const cs = Cs.value
  return `${c},0.5 ${w - cs},0.5 ${w - 0.5},${cs} ${w - 0.5},${h - c} ${w - c},${h - 0.5} ${cs},${h - 0.5} 0.5,${h - cs} 0.5,${c}`
})

// P03 chamfer armor (asymmetric stepped top-left tab + beveled body)
const p03Outer = computed(() => {
  const w = W.value
  const h = H.value
  const c = Math.max(8, C.value)
  const tabW = Math.min(Math.round(w * 0.34), 128)
  return `${c},0.5 ${tabW},0.5 ${tabW + 10},6 ${w - c},6 ${w - 0.5},${6 + c} ${w - 0.5},${h - c} ${w - c},${h - 0.5} ${c},${h - 0.5} 0.5,${h - c} 0.5,${c}`
})

const p03Inner = computed(() => {
  const w = W.value
  const h = H.value
  const c = Math.max(6, C.value - 2)
  const tabW = Math.min(Math.round(w * 0.34), 128)
  return `${c + 3},4.5 ${tabW - 2},4.5 ${tabW + 8},10 ${w - c - 3},10 ${w - 4.5},${10 + c} ${w - 4.5},${h - c - 3} ${w - c - 3},${h - 4.5} ${c + 3},${h - 4.5} 4.5,${h - c - 3} 4.5,${c + 3}`
})

// P06 double chassis (waisted symmetrical top/bottom notches)
const p06Outer = computed(() => {
  const w = W.value
  const h = H.value
  const c = Math.max(8, C.value)
  const nL = Math.round(w * 0.28)
  const nR = w - nL
  return `${c},0.5 ${nL},0.5 ${nL + 8},5.5 ${nR - 8},5.5 ${nR},0.5 ${w - c},0.5 ${w - 0.5},${c} ${w - 0.5},${h - c} ${w - c},${h - 0.5} ${nR},${h - 0.5} ${nR - 8},${h - 5.5} ${nL + 8},${h - 5.5} ${nL},${h - 0.5} ${c},${h - 0.5} 0.5,${h - c} 0.5,${c}`
})

const p06Inner = computed(() => {
  const w = W.value
  const h = H.value
  const c = Math.max(5, C.value - 3)
  const nL = Math.round(w * 0.28) + 2
  const nR = w - nL
  return `${c + 4},4.5 ${nL - 2},4.5 ${nL + 6},9.5 ${nR - 6},9.5 ${nR + 2},4.5 ${w - c - 4},4.5 ${w - 4.5},${c + 4} ${w - 4.5},${h - c - 4} ${w - c - 4},${h - 4.5} ${nR + 2},${h - 4.5} ${nR - 6},${h - 9.5} ${nL + 6},${h - 9.5} ${nL - 2},${h - 4.5} ${c + 4},${h - 4.5} 4.5,${h - c - 4} 4.5,${c + 4}`
})

// P05 side ruler ticks
const p05Ticks = computed(() => {
  const h = H.value
  const start = 28
  const end = Math.max(start + 8, h - 28)
  const step = 10
  const list: { y: number; major: boolean }[] = []
  let idx = 0
  for (let y = start; y <= end; y += step) {
    list.push({ y, major: idx % 3 === 0 })
    idx += 1
  }
  return list.slice(0, 26)
})

// Top perimeter path for calm DataV-inspired luminous pulse
const pulsePathD = computed(() => {
  const w = W.value
  const c = C.value
  if (props.frameStyle === 'P03') {
    const tabW = Math.min(Math.round(w * 0.34), 128)
    return `M ${c + 4} 1 L ${tabW} 1 L ${tabW + 10} 6.5 L ${w - c - 4} 6.5`
  }
  if (props.frameStyle === 'P06') {
    const nL = Math.round(w * 0.28)
    const nR = w - nL
    return `M ${c + 4} 1 L ${nL} 1 L ${nL + 8} 6 L ${nR - 8} 6 L ${nR} 1 L ${w - c - 4} 1`
  }
  return `M ${Math.max(12, c + 4)} 1 L ${w - Math.max(12, Cs.value + 4)} 1`
})
</script>

<template>
  <svg
    class="twin-panel-frame twin-panel__frame"
    :viewBox="`0 0 ${W} ${H}`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient :id="ids.railGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        <stop offset="22%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.85" />
        <stop offset="50%" style="stop-color: var(--twin-color-highlight); stop-opacity: 1" />
        <stop offset="78%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.85" />
        <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
      </linearGradient>

      <linearGradient :id="ids.pulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
        <stop offset="55%" stop-color="#ffffff" stop-opacity="0.45" />
        <stop offset="90%" stop-color="#ffffff" stop-opacity="1" />
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
      </linearGradient>

      <filter :id="ids.softGlow" filterUnits="userSpaceOnUse" x="-4" y="-4" :width="W + 8" :height="H + 8">
        <feGaussianBlur stdDeviation="1.8" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <template v-if="showPulse">
        <path :id="ids.topPath" :d="pulsePathD" />
        <mask :id="ids.pulseMask" maskUnits="userSpaceOnUse" x="0" y="0" :width="W" :height="H">
          <g>
            <rect x="-86" y="-12" width="92" height="24" :fill="`url(#${ids.pulseGrad})`" />
            <animateMotion dur="7.6s" keyPoints="0;1;1" keyTimes="0;0.58;1" calcMode="linear" rotate="auto" repeatCount="indefinite">
              <mpath :href="`#${ids.topPath}`" />
            </animateMotion>
            <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.06;0.52;0.58;1" dur="7.6s" repeatCount="indefinite" />
          </g>
        </mask>
      </template>
    </defs>

    <!-- P01: Standard Industrial Chamfer Frame -->
    <g v-if="frameStyle === 'P01'">
      <polygon :points="p01Poly" fill="none" :stroke="strokePrimary" stroke-width="1" />
      <polyline
        :points="`0.5,${C + 14} 0.5,${C} ${C},0.5 ${C + 22},0.5`"
        fill="none"
        stroke="var(--twin-color-accent)"
        :stroke-width="accentLevel === 'strong' ? 2 : 1.6"
      />
      <polyline
        :points="`${W - C - 22},${H - 0.5} ${W - C},${H - 0.5} ${W - 0.5},${H - C} ${W - 0.5},${H - C - 14}`"
        fill="none"
        stroke="var(--twin-color-accent)"
        :stroke-width="accentLevel === 'strong' ? 2 : 1.6"
      />
      <line :x1="C + 28" y1="1.5" :x2="Math.min(W - 32, C + 74)" y2="1.5" stroke="var(--twin-color-highlight)" stroke-opacity="0.65" stroke-width="1.5" />
    </g>

    <!-- P02: Four-Corner Heavy CNC Armor -->
    <g v-else-if="frameStyle === 'P02'">
      <rect x="2.5" y="2.5" :width="W - 5" :height="H - 5" fill="none" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
      <!-- Top-Left Heavy Armor Bracket -->
      <path d="M 0.5 22 L 0.5 6 L 6 0.5 L 26 0.5 L 22 4 L 8 4 L 4 8 L 4 22 Z" fill="var(--twin-color-accent)" fill-opacity="0.82" />
      <!-- Top-Right Heavy Armor Bracket -->
      <path :d="`M ${W - 0.5} 22 L ${W - 0.5} 6 L ${W - 6} 0.5 L ${W - 26} 0.5 L ${W - 22} 4 L ${W - 8} 4 L ${W - 4} 8 L ${W - 4} 22 Z`" fill="var(--twin-color-accent)" fill-opacity="0.82" />
      <!-- Bottom-Left Heavy Armor Bracket -->
      <path :d="`M 0.5 ${H - 22} L 0.5 ${H - 6} L 6 ${H - 0.5} L 26 ${H - 0.5} L 22 ${H - 4} L 8 ${H - 4} L 4 ${H - 8} L 4 ${H - 22} Z`" fill="var(--twin-color-accent)" fill-opacity="0.72" />
      <!-- Bottom-Right Heavy Armor Bracket -->
      <path :d="`M ${W - 0.5} ${H - 22} L ${W - 0.5} ${H - 6} L ${W - 6} ${H - 0.5} L ${W - 26} ${H - 0.5} L ${W - 22} ${H - 4} L ${W - 8} ${H - 4} L ${W - 4} ${H - 8} L ${W - 4} ${H - 22} Z`" fill="var(--twin-color-accent)" fill-opacity="0.72" />
      <!-- Mid-side calibration rivets -->
      <circle cx="8" :cy="Math.round(H / 2)" r="2" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.7" stroke-width="1" />
      <circle :cx="W - 8" :cy="Math.round(H / 2)" r="2" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.7" stroke-width="1" />
      <!-- Bottom focal center bar -->
      <rect :x="Math.round(W * 0.36)" :y="H - 3.5" :width="Math.round(W * 0.28)" height="2.5" fill="var(--twin-color-accent)" fill-opacity="0.78" />
    </g>

    <!-- P03: Chamfered Heavy Armor (Stepped Top-Left Flange + Double Bevel + Diagonal Vents) -->
    <g v-else-if="frameStyle === 'P03'">
      <polygon :points="p03Outer" fill="none" stroke="var(--twin-color-border-strong)" stroke-width="1.25" />
      <polygon :points="p03Inner" fill="none" stroke="var(--twin-color-border-subtle)" stroke-width="0.9" />
      <!-- Top-left beveled armor flange plate -->
      <polygon
        :points="`${C + 2},1 ${Math.min(Math.round(W * 0.26), 92)},1 ${Math.min(Math.round(W * 0.26), 92) - 5},5 ${C},5`"
        fill="var(--twin-color-accent)"
        fill-opacity="0.78"
      />
      <!-- Right-side micro diagonal vent notches -->
      <g v-if="W > 180" fill="var(--twin-color-highlight)" fill-opacity="0.55">
        <polygon :points="`${W - 68},2 ${W - 63},2 ${W - 66},5.5 ${W - 71},5.5`" />
        <polygon :points="`${W - 59},2 ${W - 54},2 ${W - 57},5.5 ${W - 62},5.5`" />
        <polygon :points="`${W - 50},2 ${W - 45},2 ${W - 48},5.5 ${W - 53},5.5`" />
        <polygon :points="`${W - 41},2 ${W - 36},2 ${W - 39},5.5 ${W - 44},5.5`" />
      </g>
      <!-- Bottom-left mechanical accent ticks -->
      <rect :x="C + 8" :y="H - 3" width="22" height="2" fill="var(--twin-color-accent)" fill-opacity="0.82" />
      <rect :x="C + 34" :y="H - 3" width="8" height="2" fill="var(--twin-color-highlight)" fill-opacity="0.55" />
      <rect :x="C + 46" :y="H - 3" width="4" height="2" fill="var(--twin-color-highlight)" fill-opacity="0.35" />
    </g>

    <!-- P04: Luminous Energy Guide Rails -->
    <g v-else-if="frameStyle === 'P04'">
      <polygon :points="p01Poly" fill="none" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
      <!-- Top & bottom feathered energy rails -->
      <line :x1="C + 10" y1="1.2" :x2="W - Cs - 10" y2="1.2" :stroke="`url(#${ids.railGrad})`" stroke-width="2" :filter="`url(#${ids.softGlow})`" />
      <line :x1="Cs + 14" :y1="H - 1.2" :x2="W - C - 14" :y2="H - 1.2" :stroke="`url(#${ids.railGrad})`" stroke-width="1.8" />
      <!-- Precision side rail clips -->
      <polyline :points="`0.5,${C + 16} 0.5,${C} ${C},0.5 ${C + 16},0.5`" fill="none" stroke="var(--twin-color-accent)" stroke-width="2" />
      <polyline :points="`${W - 0.5},${H - C - 16} ${W - 0.5},${H - C} ${W - C},${H - 0.5} ${W - C - 16},${H - 0.5}`" fill="none" stroke="var(--twin-color-accent)" stroke-width="2" />
      <rect x="0.5" :y="Math.round(H * 0.36)" width="2" :height="Math.round(H * 0.28)" fill="var(--twin-color-accent)" fill-opacity="0.55" />
      <rect :x="W - 2.5" :y="Math.round(H * 0.36)" width="2" :height="Math.round(H * 0.28)" fill="var(--twin-color-accent)" fill-opacity="0.55" />
    </g>

    <!-- P05: Tactical Reticle & Calibration Scale Frame -->
    <g v-else-if="frameStyle === 'P05'">
      <rect x="5" y="5" :width="W - 10" :height="H - 10" fill="none" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
      <!-- Outer tactical corner brackets -->
      <polyline points="0.5,18 0.5,0.5 20,0.5" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.6" />
      <polyline :points="`${W - 20},0.5 ${W - 0.5},0.5 ${W - 0.5},18`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.6" />
      <polyline :points="`0.5,${H - 18} 0.5,${H - 0.5} 20,${H - 0.5}`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.6" />
      <polyline :points="`${W - 20},${H - 0.5} ${W - 0.5},${H - 0.5} ${W - 0.5},${H - 18}`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.6" />
      <!-- Top center crown lock plate -->
      <polygon
        :points="`${Math.round(W / 2) - 30},4 ${Math.round(W / 2) - 24},0.5 ${Math.round(W / 2) + 24},0.5 ${Math.round(W / 2) + 30},4`"
        fill="var(--twin-color-accent)"
        fill-opacity="0.58"
      />
      <!-- Left & right vertical millimeter graduation ticks -->
      <g stroke="var(--twin-color-highlight)" stroke-opacity="0.48" stroke-width="1">
        <template v-for="(tk, i) in p05Ticks" :key="i">
          <line x1="0.5" :y1="tk.y" :x2="tk.major ? 4.5 : 2.8" :y2="tk.y" />
          <line :x1="W - (tk.major ? 4.5 : 2.8)" :y1="tk.y" :x2="W - 0.5" :y2="tk.y" />
        </template>
      </g>
      <!-- Bottom 3 telemetry micro-dots -->
      <circle :cx="Math.round(W / 2) - 10" :cy="H - 2.5" r="1.5" fill="var(--twin-color-accent)" fill-opacity="0.8" />
      <circle :cx="Math.round(W / 2)" :cy="H - 2.5" r="1.5" fill="var(--twin-color-highlight)" fill-opacity="0.55" />
      <circle :cx="Math.round(W / 2) + 10" :cy="H - 2.5" r="1.5" fill="var(--twin-color-highlight)" fill-opacity="0.35" />
    </g>

    <!-- P06: Double-Layer Machined Chassis -->
    <g v-else-if="frameStyle === 'P06'">
      <polygon :points="p06Outer" fill="none" stroke="var(--twin-color-border-strong)" stroke-width="1.2" />
      <polygon :points="p06Inner" fill="none" stroke="var(--twin-color-border-subtle)" stroke-width="0.95" />
      <!-- Center waist energy bars -->
      <line :x1="Math.round(W * 0.28) + 12" y1="3" :x2="Math.round(W * 0.72) - 12" y2="3" stroke="var(--twin-color-accent)" stroke-opacity="0.72" stroke-width="1.5" />
      <line :x1="Math.round(W * 0.28) + 12" :y1="H - 3" :x2="Math.round(W * 0.72) - 12" :y2="H - 3" stroke="var(--twin-color-accent)" stroke-opacity="0.55" stroke-width="1.5" />
      <!-- 4 corner hex rivets -->
      <circle :cx="C + 2" cy="8.5" r="1.4" fill="var(--twin-color-highlight)" fill-opacity="0.75" />
      <circle :cx="W - C - 2" cy="8.5" r="1.4" fill="var(--twin-color-highlight)" fill-opacity="0.75" />
      <circle :cx="C + 2" :cy="H - 8.5" r="1.4" fill="var(--twin-color-highlight)" fill-opacity="0.75" />
      <circle :cx="W - C - 2" :cy="H - 8.5" r="1.4" fill="var(--twin-color-highlight)" fill-opacity="0.75" />
    </g>

    <!-- P07: GIS Translucent Optical Overlay Frame -->
    <g v-else-if="frameStyle === 'P07'">
      <polygon :points="p01Poly" fill="none" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
      <polyline :points="`0.5,${C + 8} 0.5,${C} ${C},0.5 ${C + 10},0.5`" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.82" stroke-width="1.4" />
      <polyline :points="`${W - C - 10},${H - 0.5} ${W - C},${H - 0.5} ${W - 0.5},${H - C} ${W - 0.5},${H - C - 8}`" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.82" stroke-width="1.4" />
    </g>

    <!-- P08: High-Density Monitoring Frame (Grafana-inspired crisp structural box) -->
    <g v-else-if="frameStyle === 'P08'">
      <rect x="0.5" y="0.5" :width="W - 1" :height="H - 1" fill="none" stroke="var(--twin-color-structure)" stroke-width="1" />
      <line x1="1" y1="1.2" :x2="W - 1" y2="1.2" stroke="var(--twin-color-accent)" stroke-opacity="0.62" stroke-width="1.6" />
      <rect x="1" y="1" width="3" height="3" fill="var(--twin-color-accent)" />
      <rect :x="W - 4" y="1" width="3" height="3" fill="var(--twin-color-accent)" />
    </g>

    <!-- P09: Segmented Asymmetric Highlight Frame -->
    <g v-else-if="frameStyle === 'P09'">
      <rect x="1" y="4" :width="W - 2" :height="H - 8" fill="none" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
      <!-- Top-left bright flange -->
      <polygon points="1,4 64,4 58,1 1,1" fill="var(--twin-color-accent)" fill-opacity="0.84" />
      <!-- Top-right angled cap -->
      <polygon :points="`${W - 28},1 ${W - 5},1 ${W - 1},6 ${W - 1},16 ${W - 4},13 ${W - 4},4 ${W - 24},4`" fill="var(--twin-color-accent)" fill-opacity="0.72" />
      <!-- Bottom-left segmented underline + right chevron ticks -->
      <rect x="10" :y="H - 3.5" :width="Math.round(W * 0.48)" height="2.5" fill="var(--twin-color-accent)" fill-opacity="0.32" />
      <rect :x="Math.round(W * 0.62)" :y="H - 3.5" width="32" height="2.5" fill="var(--twin-color-accent)" fill-opacity="0.85" />
      <g fill="var(--twin-color-highlight)" fill-opacity="0.55">
        <polygon :points="`${W - 36},${H - 3.5} ${W - 31},${H - 3.5} ${W - 34},${H - 0.5} ${W - 39},${H - 0.5}`" />
        <polygon :points="`${W - 27},${H - 3.5} ${W - 22},${H - 3.5} ${W - 25},${H - 0.5} ${W - 30},${H - 0.5}`" />
        <polygon :points="`${W - 18},${H - 3.5} ${W - 13},${H - 3.5} ${W - 16},${H - 0.5} ${W - 21},${H - 0.5}`" />
      </g>
      <!-- Lateral anchor micro-dots -->
      <circle cx="6" :cy="Math.round(H / 2)" r="1.5" fill="var(--twin-color-highlight)" />
      <circle :cx="W - 6" :cy="Math.round(H / 2)" r="1.5" fill="var(--twin-color-highlight)" />
    </g>

    <!-- P10: Minimal HUD Hairline Frame -->
    <g v-else>
      <rect x="0.5" y="0.5" :width="W - 1" :height="H - 1" fill="none" stroke="var(--twin-color-border-subtle)" stroke-opacity="0.72" stroke-width="1" />
      <!-- Delicate corner micro-ticks -->
      <polyline points="0.5,8 0.5,0.5 8,0.5" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.65" stroke-width="1.2" />
      <polyline :points="`${W - 8},0.5 ${W - 0.5},0.5 ${W - 0.5},8`" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.65" stroke-width="1.2" />
      <polyline :points="`0.5,${H - 8} 0.5,${H - 0.5} 8,${H - 0.5}`" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.65" stroke-width="1.2" />
      <polyline :points="`${W - 8},${H - 0.5} ${W - 0.5},${H - 0.5} ${W - 0.5},${H - 8}`" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.65" stroke-width="1.2" />
    </g>

    <!-- Optional calm top perimeter DataV-style feathered shimmer when animated=true -->
    <g v-if="showPulse" class="twin-panel-frame__pulse" :filter="`url(#${ids.softGlow})`">
      <path
        :d="pulsePathD"
        fill="none"
        stroke="var(--twin-color-highlight)"
        stroke-width="2.2"
        stroke-linecap="round"
        :mask="`url(#${ids.pulseMask})`"
      />
    </g>
  </svg>
</template>

<style scoped>
.twin-panel-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 2;
  pointer-events: none;
  overflow: visible;
}

@media (prefers-reduced-motion: reduce) {
  .twin-panel-frame__pulse {
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-panel-frame__pulse {
  display: none;
}
</style>
