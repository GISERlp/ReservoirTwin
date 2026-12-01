<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'
import type { TwinHeaderVariant } from './headerVariants'

const uid = useId()
const ids = {
  hullBg: `hdr-hull-${uid}`,
  metal: `hdr-metal-${uid}`,
  pillar: `hdr-pillar-${uid}`,
  coreGlow: `hdr-glow-${uid}`,
  leftGlow: `hdr-lglow-${uid}`,
  beam: `hdr-beam-${uid}`,
  railL: `hdr-rail-l-${uid}`,
  railR: `hdr-rail-r-${uid}`,
  barGrad: `hdr-bar-${uid}`,
  gridPat: `hdr-grid-${uid}`,
  softGlow: `hdr-f-glow-${uid}`,
}

export interface TwinHeaderProps {
  title: string
  subtitle?: string
  timestamp?: string
  status?: TwinStatusKind
  statusLabel?: string
  variant?: TwinHeaderVariant
  showBrandMark?: boolean
  compact?: boolean
  animated?: boolean
}

const props = withDefaults(defineProps<TwinHeaderProps>(), {
  subtitle: '',
  timestamp: '',
  status: 'demo',
  statusLabel: '',
  variant: 'reactor-spine',
  showBrandMark: true,
  compact: false,
  animated: true,
})

const headerRef = ref<HTMLElement | null>(null)
const brandRef = ref<HTMLElement | null>(null)
const leftRef = ref<HTMLElement | null>(null)
const rightRef = ref<HTMLElement | null>(null)

const boxW = ref(1560)
const boxH = ref(72)
const brandW = ref(420)
const leftW = ref(0)
const rightW = ref(340)

let resizeObserver: ResizeObserver | null = null

function measure() {
  if (headerRef.value) {
    const r = headerRef.value.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) {
      boxW.value = Math.round(r.width)
      boxH.value = Math.round(r.height)
    }
  }
  if (brandRef.value) {
    const r = brandRef.value.getBoundingClientRect()
    if (r.width > 0) {
      brandW.value = Math.round(r.width)
    }
  }
  leftW.value = leftRef.value ? Math.round(leftRef.value.getBoundingClientRect().width) : 0
  rightW.value = rightRef.value ? Math.round(rightRef.value.getBoundingClientRect().width) : 0
}

function bindObserver() {
  resizeObserver?.disconnect()
  if (typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(() => measure())
  if (headerRef.value) resizeObserver.observe(headerRef.value)
  if (brandRef.value) resizeObserver.observe(brandRef.value)
  if (leftRef.value) resizeObserver.observe(leftRef.value)
  if (rightRef.value) resizeObserver.observe(rightRef.value)
}

onMounted(() => {
  measure()
  bindObserver()
})

watch([headerRef, brandRef, leftRef, rightRef], () => {
  bindObserver()
  measure()
}, { flush: 'post' })

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

const isCentered = computed(
  () =>
    props.variant !== 'left-forge' &&
    props.variant !== 'chassis-bridge' &&
    props.variant !== 'beacon-deck',
)

const hasMetaRight = computed(() => Boolean(props.timestamp || props.statusLabel || props.status))

/**
 * 1:1 Pixel-Exact Geometry Model (Zero stretching, zero rectangular div seams!)
 * Every polygon, bevel, rivet, conduit, and volumetric glow shares exact pixel coordinates.
 */
const geom = computed(() => {
  const W = Math.max(480, boxW.value)
  const H = Math.max(54, boxH.value)
  const cx = Math.round(W / 2)
  const midY = Math.round(H * 0.48)
  const topY = 3
  const railY = H - 14
  const floorY = H - 5

  // Centered core half-width adapts organically to real title width
  const half = Math.round(Math.min(W * 0.34, Math.max(150, brandW.value / 2 + 40)))
  const L = cx - half
  const R = cx + half

  // Left-anchored forged chassis width adapts organically to real left brand width
  const leftEnd = Math.round(Math.min(W * 0.44, Math.max(260, brandW.value + 66)))
  const rightStart = Math.round(Math.max(leftEnd + 80, W - Math.max(280, rightW.value + 38)))
  const bayL = leftEnd + 28
  const bayR = Math.max(bayL + 80, rightStart - 16)

  // Open wing safe spans for full-span sci-fi wing styles (never collide with #left or #right slots!)
  const wL0 = leftW.value > 4 ? Math.min(L - 44, 22 + leftW.value + 16) : 26
  const wL1 = L - 40
  const wLSpan = Math.max(0, wL1 - wL0)

  const wR0 = R + 40
  const wR1 = rightW.value > 4 ? Math.max(wR0, W - 22 - rightW.value - 16) : W - 26
  const wRSpan = Math.max(0, wR1 - wR0)

  return {
    W,
    H,
    cx,
    midY,
    topY,
    railY,
    floorY,
    half,
    L,
    R,
    leftEnd,
    rightStart,
    bayL,
    bayR,
    wL0,
    wL1,
    wLSpan,
    wR0,
    wR1,
    wRSpan,
  }
})

/** Dynamically generated 1:1 chevron positions filling each open wing naturally */
const armadaChevrons = computed(() => {
  const { wL0, wL1, wLSpan, wR0, wR1, wRSpan } = geom.value
  const left: { x: number; opacity: number }[] = []
  const right: { x: number; opacity: number }[] = []

  if (wLSpan >= 60) {
    const reserveOuter = wLSpan >= 230 ? 84 : 18
    const usable = Math.max(0, wLSpan - reserveOuter - 16)
    const count = Math.min(12, Math.max(3, Math.floor(usable / 19)))
    for (let i = 0; i < count; i += 1) {
      const x = wL1 - 14 - i * 18
      if (x <= wL0 + reserveOuter) break
      left.push({ x, opacity: Number((0.82 - (i / Math.max(1, count)) * 0.56).toFixed(2)) })
    }
  }
  if (wRSpan >= 60) {
    const reserveOuter = wRSpan >= 230 ? 84 : 18
    const usable = Math.max(0, wRSpan - reserveOuter - 16)
    const count = Math.min(12, Math.max(3, Math.floor(usable / 19)))
    for (let i = 0; i < count; i += 1) {
      const x = wR0 + 14 + i * 18
      if (x >= wR1 - reserveOuter) break
      right.push({ x, opacity: Number((0.82 - (i / Math.max(1, count)) * 0.56).toFixed(2)) })
    }
  }
  return { left, right }
})

/** 1:1 Aerospace HUD ruler calibration ticks along left & right wing horizons */
const horizonTicks = computed(() => {
  const { wL0, wL1, wLSpan, wR0, wR1, wRSpan } = geom.value
  const ticks: { x: number; major: boolean }[] = []
  if (wLSpan >= 48) {
    for (let x = wL1 - 8, idx = 0; x >= wL0 + 8; x -= 12, idx += 1) {
      ticks.push({ x, major: idx % 5 === 0 })
    }
  }
  if (wRSpan >= 48) {
    for (let x = wR0 + 8, idx = 0; x <= wR1 - 8; x += 12, idx += 1) {
      ticks.push({ x, major: idx % 5 === 0 })
    }
  }
  return ticks
})

/** Symmetrical hydraulic turbine telemetry wave bars for H-13 Cyber Turbine */
const turbineBars = computed(() => {
  const { wL0, wL1, wLSpan, wR0, wR1, wRSpan } = geom.value
  const pattern = [24, 18, 28, 14, 22, 30, 16, 20, 12, 24, 15, 19, 11, 16, 13, 21, 14, 18, 10, 15]
  const left: { x: number; h: number; opacity: number }[] = []
  const right: { x: number; h: number; opacity: number }[] = []
  if (wLSpan >= 56) {
    const reserveOuter = wLSpan >= 210 ? 64 : 14
    const maxBars = Math.max(4, Math.floor((wLSpan - reserveOuter - 14) / 11))
    let idx = 0
    for (let x = wL1 - 12; x >= wL0 + reserveOuter && idx < maxBars; x -= 11, idx += 1) {
      const fade = Math.max(0.22, 0.88 - (idx / Math.max(1, maxBars)) * 0.62)
      left.push({ x, h: pattern[idx % pattern.length], opacity: Number(fade.toFixed(2)) })
    }
  }
  if (wRSpan >= 56) {
    const reserveOuter = wRSpan >= 210 ? 64 : 14
    const maxBars = Math.max(4, Math.floor((wRSpan - reserveOuter - 14) / 11))
    let idx = 0
    for (let x = wR0 + 10; x <= wR1 - reserveOuter - 5 && idx < maxBars; x += 11, idx += 1) {
      const fade = Math.max(0.22, 0.88 - (idx / Math.max(1, maxBars)) * 0.62)
      right.push({ x, h: pattern[idx % pattern.length], opacity: Number(fade.toFixed(2)) })
    }
  }
  return { left, right }
})

const matrixOffsets = [12, 20, 28, 36, 44, 52]
const matrixHeights = [40, 34, 28, 22, 16, 11]
const matrixOpacities = [0.95, 0.78, 0.62, 0.46, 0.32, 0.18]
</script>

<template>
  <header
    ref="headerRef"
    class="twin-header"
    :class="[
      `twin-header--${variant}`,
      {
        'twin-header--centered': isCentered,
        'twin-header--left-split': !isCentered,
        'twin-header--compact': compact,
        'twin-header--animated': animated,
      },
    ]"
    :data-header-variant="variant"
    role="banner"
  >
    <!-- =========================================================================
         UNIFIED 1:1 PIXEL-EXACT MONOLITHIC SVG ARCHITECTURE
         Measures real header & title dimensions via ResizeObserver so gradients,
         volumetric glows, chamfers, conduits, and 3D rivets flow as ONE piece
         with ZERO rectangular div backgrounds and ZERO distortion!
         ========================================================================= -->
    <svg
      class="twin-header__canvas"
      :viewBox="`0 0 ${geom.W} ${geom.H}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="ids.hullBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.94" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.88" />
        </linearGradient>

        <linearGradient :id="ids.metal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.98" />
          <stop offset="54%" style="stop-color: var(--twin-color-panel); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>

        <linearGradient :id="ids.pillar" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 1" />
          <stop offset="50%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.98" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>

        <!-- Seamless polygon-clipped volumetric core aura (replaces rectangular CSS div glow!) -->
        <radialGradient :id="ids.coreGlow" cx="50%" cy="100%" r="62%" fx="50%" fy="98%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.34" />
          <stop offset="46%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.12" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <radialGradient :id="ids.leftGlow" cx="28%" cy="100%" r="68%" fx="26%" fy="98%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.3" />
          <stop offset="50%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.1" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <!-- White-hot feathered focal energy spine -->
        <linearGradient :id="ids.beam" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
          <stop offset="22%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.88" />
          <stop offset="50%" style="stop-color: var(--hdr-hot-core); stop-opacity: 1" />
          <stop offset="78%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.88" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </linearGradient>

        <linearGradient :id="ids.railL" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.08" />
          <stop offset="55%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.45" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.92" />
        </linearGradient>

        <linearGradient :id="ids.railR" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.08" />
          <stop offset="55%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.45" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.92" />
        </linearGradient>

        <linearGradient :id="ids.barGrad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.25" />
          <stop offset="65%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.88" />
          <stop offset="100%" style="stop-color: var(--twin-color-highlight); stop-opacity: 1" />
        </linearGradient>

        <pattern :id="ids.gridPat" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.85" fill="var(--twin-color-highlight)" fill-opacity="0.14" />
        </pattern>

        <filter :id="ids.softGlow" filterUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.H">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- =========================================================
           H-10: WING ARMADA — Full-Span Armored Wing Pods + Kinetic Chevron Arrays
           ========================================================= -->
      <g v-if="variant === 'wing-armada'">
        <!-- Full-width stepped battleship hull -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.railY - 4} ${geom.W - 18},${geom.railY + 2} ${geom.R + 34},${geom.railY + 2} ${geom.R + 14},${geom.floorY} ${geom.L - 14},${geom.floorY} ${geom.L - 34},${geom.railY + 2} 18,${geom.railY + 2} 0,${geom.railY - 4}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Far-left & far-right armored corner claw brackets (strictly inside 16px outer margin) -->
        <polygon
          :points="`0,0 18,0 11,14 11,${geom.railY - 8} 16,${geom.railY + 2} 12,${geom.railY + 2} 0,${geom.railY - 4}`"
          fill="rgba(var(--twin-color-accent-rgb), 0.22)"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1"
        />
        <polygon
          :points="`${geom.W},0 ${geom.W - 18},0 ${geom.W - 11},14 ${geom.W - 11},${geom.railY - 8} ${geom.W - 16},${geom.railY + 2} ${geom.W - 12},${geom.railY + 2} ${geom.W},${geom.railY - 4}`"
          fill="rgba(var(--twin-color-accent-rgb), 0.22)"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1"
        />

        <!-- Left & Right recessed armored wing pods spanning available open wings -->
        <g v-if="geom.wLSpan >= 60">
          <polygon
            :points="`${geom.wL0 + 10},10 ${geom.wL1 - 4},10 ${geom.wL1 + 10},${geom.midY} ${geom.wL1 - 4},${geom.railY - 5} ${geom.wL0 + 10},${geom.railY - 5} ${geom.wL0},${geom.midY}`"
            fill="rgba(var(--twin-color-panel-rgb), 0.56)"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.1"
          />
          <line :x1="geom.wL0 + 14" y1="10.5" :x2="geom.wL1 - 8" y2="10.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <line :x1="geom.wL0 + 14" :y1="geom.railY - 5" :x2="geom.wL1 - 6" :y2="geom.railY - 5" :stroke="`url(#${ids.railL})`" stroke-width="1.4" />
          <!-- Outer pod tactical conduit + status LEDs filling wide open wing spans cleanly -->
          <g v-if="geom.wLSpan >= 230">
            <rect :x="geom.wL0 + 16" :y="geom.midY - 3" width="12" height="6" rx="1" fill="var(--twin-color-accent)" fill-opacity="0.72" />
            <rect :x="geom.wL0 + 32" :y="geom.midY - 3" width="7" height="6" rx="1" fill="var(--twin-color-accent)" fill-opacity="0.45" />
            <rect :x="geom.wL0 + 43" :y="geom.midY - 3" width="4" height="6" rx="1" fill="var(--twin-color-highlight)" fill-opacity="0.32" />
            <line
              :x1="geom.wL0 + 52"
              :y1="geom.midY"
              :x2="Math.max(geom.wL0 + 62, (armadaChevrons.left[armadaChevrons.left.length - 1]?.x ?? geom.wL1 - 60) - 16)"
              :y2="geom.midY"
              stroke="var(--twin-color-accent)"
              stroke-opacity="0.35"
              stroke-width="1.2"
              stroke-dasharray="6 4"
            />
          </g>
          <g class="twin-header__chevrons" fill="none" stroke-linecap="square">
            <polyline
              v-for="(c, idx) in armadaChevrons.left"
              :key="`acl-${idx}`"
              :points="`${c.x - 7},${geom.midY - 8} ${c.x + 1},${geom.midY} ${c.x - 7},${geom.midY + 8}`"
              stroke="var(--twin-color-accent)"
              stroke-width="1.8"
              :stroke-opacity="c.opacity"
            />
          </g>
        </g>

        <g v-if="geom.wRSpan >= 60">
          <polygon
            :points="`${geom.wR0 + 4},10 ${geom.wR1 - 10},10 ${geom.wR1},${geom.midY} ${geom.wR1 - 10},${geom.railY - 5} ${geom.wR0 + 4},${geom.railY - 5} ${geom.wR0 - 10},${geom.midY}`"
            fill="rgba(var(--twin-color-panel-rgb), 0.56)"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.1"
          />
          <line :x1="geom.wR0 + 8" y1="10.5" :x2="geom.wR1 - 14" y2="10.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <line :x1="geom.wR1 - 14" :y1="geom.railY - 5" :x2="geom.wR0 + 6" :y2="geom.railY - 5" :stroke="`url(#${ids.railR})`" stroke-width="1.4" />
          <g v-if="geom.wRSpan >= 230">
            <rect :x="geom.wR1 - 28" :y="geom.midY - 3" width="12" height="6" rx="1" fill="var(--twin-color-accent)" fill-opacity="0.72" />
            <rect :x="geom.wR1 - 39" :y="geom.midY - 3" width="7" height="6" rx="1" fill="var(--twin-color-accent)" fill-opacity="0.45" />
            <rect :x="geom.wR1 - 47" :y="geom.midY - 3" width="4" height="6" rx="1" fill="var(--twin-color-highlight)" fill-opacity="0.32" />
            <line
              :x1="geom.wR1 - 52"
              :y1="geom.midY"
              :x2="Math.min(geom.wR1 - 62, (armadaChevrons.right[armadaChevrons.right.length - 1]?.x ?? geom.wR0 + 60) + 16)"
              :y2="geom.midY"
              stroke="var(--twin-color-accent)"
              stroke-opacity="0.35"
              stroke-width="1.2"
              stroke-dasharray="6 4"
            />
          </g>
          <g class="twin-header__chevrons" fill="none" stroke-linecap="square">
            <polyline
              v-for="(c, idx) in armadaChevrons.right"
              :key="`acr-${idx}`"
              :points="`${c.x + 7},${geom.midY - 8} ${c.x - 1},${geom.midY} ${c.x + 7},${geom.midY + 8}`"
              stroke="var(--twin-color-accent)"
              stroke-width="1.8"
              :stroke-opacity="c.opacity"
            />
          </g>
        </g>

        <!-- ONE unified central hexagonal bridge core (zero seam!) -->
        <polygon
          :points="`${geom.L - 18},${geom.topY} ${geom.R + 18},${geom.topY} ${geom.R + 38},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 38},${geom.midY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 18},${geom.topY} ${geom.R + 18},${geom.topY} ${geom.R + 38},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 38},${geom.midY}`"
          :fill="`url(#${ids.coreGlow})`"
        />
        <polygon
          :points="`${geom.L - 18},${geom.topY} ${geom.R + 18},${geom.topY} ${geom.R + 38},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 38},${geom.midY}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.45"
        />
        <polyline
          :points="`0,${geom.railY - 4} 18,${geom.railY + 2} ${geom.L - 34},${geom.railY + 2} ${geom.L - 14},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.6"
        />
        <polyline
          :points="`${geom.W},${geom.railY - 4} ${geom.W - 18},${geom.railY + 2} ${geom.R + 34},${geom.railY + 2} ${geom.R + 14},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.6"
        />
        <line
          :x1="geom.cx - 66"
          :y1="geom.topY"
          :x2="geom.cx + 66"
          :y2="geom.topY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.4"
          :filter="`url(#${ids.softGlow})`"
        />
        <line
          :x1="geom.L - 12"
          :y1="geom.floorY"
          :x2="geom.R + 12"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-11: TELEMETRY CIRCUIT — 45° Optical PCB Traces & Glowing Nodes
           ========================================================= -->
      <g v-else-if="variant === 'telemetry-circuit'">
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.railY - 4} ${geom.W - 14},${geom.railY} ${geom.R + 30},${geom.railY} ${geom.R + 12},${geom.floorY} ${geom.L - 12},${geom.floorY} ${geom.L - 30},${geom.railY} 14,${geom.railY} 0,${geom.railY - 4}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Top aerospace micro-ruler along both open wings -->
        <g stroke="var(--twin-color-highlight)">
          <line
            v-for="(tk, i) in horizonTicks"
            :key="`tc-tk-${i}`"
            :x1="tk.x"
            y1="2"
            :x2="tk.x"
            :y2="tk.major ? 10 : 6"
            :stroke-width="tk.major ? 1.3 : 1"
            :stroke-opacity="tk.major ? 0.65 : 0.28"
          />
        </g>

        <!-- Left Wing 3-Lane 45° Stepped Optical Fiber Circuitry + Nodes -->
        <g v-if="geom.wLSpan >= 72" fill="none">
          <!-- Lane 1 (upper) -->
          <polyline
            :points="`${geom.L - 28},20 ${geom.wL0 + Math.round(geom.wLSpan * 0.52)},20 ${geom.wL0 + Math.round(geom.wLSpan * 0.44)},28 ${geom.wL0 + 18},28`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.58"
            stroke-width="1.35"
          />
          <circle :cx="geom.wL0 + 15" cy="28" r="3.6" fill="rgba(var(--twin-color-canvas-rgb), 0.9)" stroke="var(--twin-color-accent)" stroke-width="1.3" />
          <circle :cx="geom.wL0 + 15" cy="28" r="1.5" fill="var(--twin-color-accent)" class="twin-header__circuit-node" />
          <!-- Lane 2 (middle main bus) -->
          <polyline
            :points="`${geom.L - 34},${geom.midY + 2} ${geom.wL0 + Math.round(geom.wLSpan * 0.66)},${geom.midY + 2} ${geom.wL0 + Math.round(geom.wLSpan * 0.58)},${geom.midY + 10} ${geom.wL0 + Math.round(geom.wLSpan * 0.22)},${geom.midY + 10}`"
            stroke="var(--twin-color-highlight)"
            stroke-opacity="0.45"
            stroke-width="1.2"
          />
          <circle :cx="geom.wL0 + Math.round(geom.wLSpan * 0.22) - 3" :cy="geom.midY + 10" r="3" fill="rgba(var(--twin-color-canvas-rgb), 0.9)" stroke="var(--twin-color-highlight)" stroke-width="1.1" />
          <!-- Lane 3 (lower short branch) -->
          <polyline
            :points="`${geom.L - 22},${geom.railY - 7} ${geom.wL0 + Math.round(geom.wLSpan * 0.72)},${geom.railY - 7} ${geom.wL0 + Math.round(geom.wLSpan * 0.66)},${geom.railY - 14} ${geom.wL0 + Math.round(geom.wLSpan * 0.36)},${geom.railY - 14}`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.34"
            stroke-width="1.1"
          />
          <rect :x="geom.wL0 + Math.round(geom.wLSpan * 0.36) - 6" :y="geom.railY - 16" width="5" height="4" fill="var(--twin-color-accent)" fill-opacity="0.65" />
          <!-- Junction glowing node near center -->
          <circle :cx="geom.wL0 + Math.round(geom.wLSpan * 0.66)" :cy="geom.midY + 2" r="2.2" fill="var(--twin-color-accent)" fill-opacity="0.8" />
        </g>

        <!-- Right Wing 3-Lane 45° Stepped Optical Fiber Circuitry + Nodes (Mirrored) -->
        <g v-if="geom.wRSpan >= 72" fill="none">
          <polyline
            :points="`${geom.R + 28},20 ${geom.wR1 - Math.round(geom.wRSpan * 0.52)},20 ${geom.wR1 - Math.round(geom.wRSpan * 0.44)},28 ${geom.wR1 - 18},28`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.58"
            stroke-width="1.35"
          />
          <circle :cx="geom.wR1 - 15" cy="28" r="3.6" fill="rgba(var(--twin-color-canvas-rgb), 0.9)" stroke="var(--twin-color-accent)" stroke-width="1.3" />
          <circle :cx="geom.wR1 - 15" cy="28" r="1.5" fill="var(--twin-color-accent)" class="twin-header__circuit-node" />

          <polyline
            :points="`${geom.R + 34},${geom.midY + 2} ${geom.wR1 - Math.round(geom.wRSpan * 0.66)},${geom.midY + 2} ${geom.wR1 - Math.round(geom.wRSpan * 0.58)},${geom.midY + 10} ${geom.wR1 - Math.round(geom.wRSpan * 0.22)},${geom.midY + 10}`"
            stroke="var(--twin-color-highlight)"
            stroke-opacity="0.45"
            stroke-width="1.2"
          />
          <circle :cx="geom.wR1 - Math.round(geom.wRSpan * 0.22) + 3" :cy="geom.midY + 10" r="3" fill="rgba(var(--twin-color-canvas-rgb), 0.9)" stroke="var(--twin-color-highlight)" stroke-width="1.1" />

          <polyline
            :points="`${geom.R + 22},${geom.railY - 7} ${geom.wR1 - Math.round(geom.wRSpan * 0.72)},${geom.railY - 7} ${geom.wR1 - Math.round(geom.wRSpan * 0.66)},${geom.railY - 14} ${geom.wR1 - Math.round(geom.wRSpan * 0.36)},${geom.railY - 14}`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.34"
            stroke-width="1.1"
          />
          <rect :x="geom.wR1 - Math.round(geom.wRSpan * 0.36) + 1" :y="geom.railY - 16" width="5" height="4" fill="var(--twin-color-accent)" fill-opacity="0.65" />
          <circle :cx="geom.wR1 - Math.round(geom.wRSpan * 0.66)" :cy="geom.midY + 2" r="2.2" fill="var(--twin-color-accent)" fill-opacity="0.8" />
        </g>

        <!-- ONE unified sleek dark-crystal core polygon -->
        <polygon
          :points="`${geom.L - 12},4 ${geom.R + 12},4 ${geom.R + 30},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 30},${geom.midY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 12},4 ${geom.R + 12},4 ${geom.R + 30},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 30},${geom.midY}`"
          :fill="`url(#${ids.coreGlow})`"
        />
        <polygon
          :points="`${geom.L - 12},4 ${geom.R + 12},4 ${geom.R + 30},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 30},${geom.midY}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.35"
        />

        <!-- Lower continuous rails + glowing focal edges -->
        <polyline
          :points="`0,${geom.railY - 4} 14,${geom.railY} ${geom.L - 30},${geom.railY} ${geom.L - 12},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.5"
        />
        <polyline
          :points="`${geom.W},${geom.railY - 4} ${geom.W - 14},${geom.railY} ${geom.R + 30},${geom.railY} ${geom.R + 12},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.5"
        />
        <line :x1="geom.L - 10" y1="4" :x2="geom.R + 10" y2="4" :stroke="`url(#${ids.beam})`" stroke-width="2" :filter="`url(#${ids.softGlow})`" />
        <line :x1="geom.L - 10" :y1="geom.floorY" :x2="geom.R + 10" :y2="geom.floorY" :stroke="`url(#${ids.beam})`" stroke-width="2.8" :filter="`url(#${ids.softGlow})`" />
      </g>

      <!-- =========================================================
           H-12: RADAR HORIZON — Symmetrical Radar Arcs + Calibration Tape
           ========================================================= -->
      <g v-else-if="variant === 'radar-horizon'">
        <rect x="0" y="0" :width="geom.W" :height="geom.railY + 2" :fill="`url(#${ids.hullBg})`" fill-opacity="0.92" />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Soft radial title aura -->
        <ellipse :cx="geom.cx" :cy="geom.floorY" :rx="geom.half + 64" :ry="geom.H * 0.8" :fill="`url(#${ids.coreGlow})`" />

        <!-- Top-left & top-right precision reticle brackets -->
        <polyline points="8,18 8,7 22,7" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.5" stroke-opacity="0.72" />
        <polyline :points="`${geom.W - 8},18 ${geom.W - 8},7 ${geom.W - 22},7`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.5" stroke-opacity="0.72" />

        <!-- Symmetrical Radar Range Arcs + subtle sector sweep etched into outer open wings -->
        <g v-if="geom.wLSpan >= 84" fill="none">
          <path
            :d="`M ${geom.wL0 + 52} ${geom.railY - 2} L ${geom.wL0 + 26} ${geom.railY - 2} A 26 26 0 0 1 ${geom.wL0 + 52} ${geom.railY - 28} Z`"
            fill="rgba(var(--twin-color-accent-rgb), 0.08)"
          />
          <path
            :d="`M ${geom.wL0 + 26} ${geom.railY - 2} A 26 26 0 0 1 ${geom.wL0 + 52} ${geom.railY - 28}`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.4"
            stroke-width="1.2"
            stroke-dasharray="4 3"
          />
          <path
            :d="`M ${geom.wL0 + 12} ${geom.railY - 2} A 40 40 0 0 1 ${geom.wL0 + 52} ${geom.railY - 42}`"
            stroke="var(--twin-color-highlight)"
            stroke-opacity="0.24"
            stroke-width="1.1"
          />
          <!-- Radar sweep crosshair -->
          <line :x1="geom.wL0 + 44" :y1="geom.midY - 6" :x2="geom.wL0 + 60" :y2="geom.midY - 6" stroke="var(--twin-color-accent)" stroke-opacity="0.52" stroke-width="1" />
          <line :x1="geom.wL0 + 52" :y1="geom.midY - 14" :x2="geom.wL0 + 52" :y2="geom.midY + 2" stroke="var(--twin-color-accent)" stroke-opacity="0.52" stroke-width="1" />
          <circle :cx="geom.wL0 + 52" :cy="geom.midY - 6" r="2.2" fill="var(--twin-color-accent)" fill-opacity="0.85" />
          <!-- Mid-wing telemetry attitude horizon marker -->
          <g v-if="geom.wLSpan >= 200">
            <line :x1="geom.wL0 + 78" :y1="geom.midY - 6" :x2="geom.wL1 - 24" :y2="geom.midY - 6" stroke="var(--twin-color-highlight)" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="14 6 3 6" />
            <polyline :points="`${geom.wL1 - 24},${geom.midY - 10} ${geom.wL1 - 18},${geom.midY - 6} ${geom.wL1 - 24},${geom.midY - 2}`" stroke="var(--twin-color-accent)" stroke-opacity="0.65" stroke-width="1.2" />
          </g>
        </g>

        <g v-if="geom.wRSpan >= 84" fill="none">
          <path
            :d="`M ${geom.wR1 - 52} ${geom.railY - 2} L ${geom.wR1 - 26} ${geom.railY - 2} A 26 26 0 0 0 ${geom.wR1 - 52} ${geom.railY - 28} Z`"
            fill="rgba(var(--twin-color-accent-rgb), 0.08)"
          />
          <path
            :d="`M ${geom.wR1 - 26} ${geom.railY - 2} A 26 26 0 0 0 ${geom.wR1 - 52} ${geom.railY - 28}`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.4"
            stroke-width="1.2"
            stroke-dasharray="4 3"
          />
          <path
            :d="`M ${geom.wR1 - 12} ${geom.railY - 2} A 40 40 0 0 0 ${geom.wR1 - 52} ${geom.railY - 42}`"
            stroke="var(--twin-color-highlight)"
            stroke-opacity="0.24"
            stroke-width="1.1"
          />
          <line :x1="geom.wR1 - 44" :y1="geom.midY - 6" :x2="geom.wR1 - 60" :y2="geom.midY - 6" stroke="var(--twin-color-accent)" stroke-opacity="0.52" stroke-width="1" />
          <line :x1="geom.wR1 - 52" :y1="geom.midY - 14" :x2="geom.wR1 - 52" :y2="geom.midY + 2" stroke="var(--twin-color-accent)" stroke-opacity="0.52" stroke-width="1" />
          <circle :cx="geom.wR1 - 52" :cy="geom.midY - 6" r="2.2" fill="var(--twin-color-accent)" fill-opacity="0.85" />
          <g v-if="geom.wRSpan >= 200">
            <line :x1="geom.wR0 + 24" :y1="geom.midY - 6" :x2="geom.wR1 - 78" :y2="geom.midY - 6" stroke="var(--twin-color-highlight)" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="14 6 3 6" />
            <polyline :points="`${geom.wR0 + 24},${geom.midY - 10} ${geom.wR0 + 18},${geom.midY - 6} ${geom.wR0 + 24},${geom.midY - 2}`" stroke="var(--twin-color-accent)" stroke-opacity="0.65" stroke-width="1.2" />
          </g>
        </g>

        <!-- Full-span HUD horizon calibration ticks sitting neatly above the lower horizon line -->
        <g stroke="var(--twin-color-accent)">
          <line
            v-for="(tk, i) in horizonTicks"
            :key="`rh-tk-${i}`"
            :x1="tk.x"
            :y1="geom.railY - 1"
            :x2="tk.x"
            :y2="tk.major ? geom.railY - 10 : geom.railY - 5"
            :stroke-width="tk.major ? 1.3 : 1"
            :stroke-opacity="tk.major ? 0.62 : 0.28"
          />
        </g>

        <!-- Top center heading caret + micro-scale (clear of H1 ascenders) -->
        <polygon :points="`${geom.cx - 4.5},1 ${geom.cx + 4.5},1 ${geom.cx},5.5`" fill="var(--twin-color-accent)" />
        <line :x1="geom.cx - 88" y1="3" :x2="geom.cx - 12" y2="3" stroke="var(--twin-color-border-subtle)" stroke-width="1" stroke-dasharray="3 4" />
        <line :x1="geom.cx + 12" y1="3" :x2="geom.cx + 88" y2="3" stroke="var(--twin-color-border-subtle)" stroke-width="1" stroke-dasharray="3 4" />

        <!-- Continuous sweeping optical horizon wing curve -->
        <path
          :d="`M 12 ${geom.railY} L ${geom.L - 44} ${geom.railY} Q ${geom.L - 24} ${geom.railY} ${geom.L - 10} ${geom.floorY - 1} L ${geom.R + 10} ${geom.floorY - 1} Q ${geom.R + 24} ${geom.railY} ${geom.R + 44} ${geom.railY} L ${geom.W - 12} ${geom.railY}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.5"
        />
        <line
          :x1="geom.L - 12"
          :y1="geom.floorY - 1"
          :x2="geom.R + 12"
          :y2="geom.floorY - 1"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-13: CYBER TURBINE — Heavy Hydro-Powerhouse Truss + Wave Bars + Corner Bolts
           ========================================================= -->
      <g v-else-if="variant === 'cyber-turbine'">
        <rect x="0" y="0" :width="geom.W" :height="geom.H - 4" :fill="`url(#${ids.hullBg})`" />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />
        <line x1="0" :y1="geom.H - 4" :x2="geom.W" :y2="geom.H - 4" stroke="var(--twin-color-border-subtle)" stroke-width="1.2" />

        <!-- Far-left & far-right riveted steel mounting plates -->
        <g>
          <polygon :points="`0,4 16,4 16,${geom.H - 8} 0,${geom.H - 8}`" :fill="`url(#${ids.pillar})`" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
          <circle cx="8" cy="14" r="2.6" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1" />
          <circle cx="8" :cy="geom.H - 18" r="2.6" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1" />

          <polygon :points="`${geom.W},4 ${geom.W - 16},4 ${geom.W - 16},${geom.H - 8} ${geom.W},${geom.H - 8}`" :fill="`url(#${ids.pillar})`" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
          <circle :cx="geom.W - 8" cy="14" r="2.6" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1" />
          <circle :cx="geom.W - 8" :cy="geom.H - 18" r="2.6" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1" />
        </g>

        <!-- Left & Right Heavy Girder Channels + Outer Louvers + Symmetrical Telemetry Wave Bars -->
        <g v-if="geom.wLSpan >= 64">
          <polygon
            :points="`${geom.wL0 + 6},12 ${geom.wL1 - 2},12 ${geom.wL1 + 8},${geom.railY - 2} ${geom.wL0},${geom.railY - 2}`"
            fill="rgba(var(--twin-color-panel-rgb), 0.45)"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />
          <!-- Outer slanted hydraulic cooling louvers when channel is wide -->
          <g v-if="geom.wLSpan >= 210">
            <polygon :points="`${geom.wL0 + 14},18 ${geom.wL0 + 21},18 ${geom.wL0 + 15},${geom.railY - 8} ${geom.wL0 + 8},${geom.railY - 8}`" fill="var(--twin-color-accent)" fill-opacity="0.46" />
            <polygon :points="`${geom.wL0 + 26},18 ${geom.wL0 + 33},18 ${geom.wL0 + 27},${geom.railY - 8} ${geom.wL0 + 20},${geom.railY - 8}`" fill="var(--twin-color-accent)" fill-opacity="0.3" />
            <polygon :points="`${geom.wL0 + 38},18 ${geom.wL0 + 44},18 ${geom.wL0 + 38},${geom.railY - 8} ${geom.wL0 + 32},${geom.railY - 8}`" fill="var(--twin-color-highlight)" fill-opacity="0.18" />
          </g>
          <g class="twin-header__matrix-bars">
            <rect
              v-for="(bar, idx) in turbineBars.left"
              :key="`tbl-${idx}`"
              :x="bar.x"
              :y="geom.railY - 5 - bar.h"
              width="5"
              :height="bar.h"
              rx="0.5"
              :fill="`url(#${ids.barGrad})`"
              :fill-opacity="bar.opacity"
            />
          </g>
        </g>

        <g v-if="geom.wRSpan >= 64">
          <polygon
            :points="`${geom.wR0 + 2},12 ${geom.wR1 - 6},12 ${geom.wR1},${geom.railY - 2} ${geom.wR0 - 8},${geom.railY - 2}`"
            fill="rgba(var(--twin-color-panel-rgb), 0.45)"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />
          <g v-if="geom.wRSpan >= 210">
            <polygon :points="`${geom.wR1 - 14},18 ${geom.wR1 - 21},18 ${geom.wR1 - 15},${geom.railY - 8} ${geom.wR1 - 8},${geom.railY - 8}`" fill="var(--twin-color-accent)" fill-opacity="0.46" />
            <polygon :points="`${geom.wR1 - 26},18 ${geom.wR1 - 33},18 ${geom.wR1 - 27},${geom.railY - 8} ${geom.wR1 - 20},${geom.railY - 8}`" fill="var(--twin-color-accent)" fill-opacity="0.3" />
            <polygon :points="`${geom.wR1 - 38},18 ${geom.wR1 - 44},18 ${geom.wR1 - 38},${geom.railY - 8} ${geom.wR1 - 32},${geom.railY - 8}`" fill="var(--twin-color-highlight)" fill-opacity="0.18" />
          </g>
          <g class="twin-header__matrix-bars">
            <rect
              v-for="(bar, idx) in turbineBars.right"
              :key="`tbr-${idx}`"
              :x="bar.x"
              :y="geom.railY - 5 - bar.h"
              width="5"
              :height="bar.h"
              rx="0.5"
              :fill="`url(#${ids.barGrad})`"
              :fill-opacity="bar.opacity"
            />
          </g>
        </g>

        <!-- ONE unified turbine center housing (metal + microgrid + volumetric core glow) -->
        <polygon
          :points="`${geom.L - 22},3 ${geom.R + 22},3 ${geom.R + 10},${geom.floorY} ${geom.L - 10},${geom.floorY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 22},3 ${geom.R + 22},3 ${geom.R + 10},${geom.floorY} ${geom.L - 10},${geom.floorY}`"
          :fill="`url(#${ids.gridPat})`"
        />
        <polygon
          :points="`${geom.L - 22},3 ${geom.R + 22},3 ${geom.R + 10},${geom.floorY} ${geom.L - 10},${geom.floorY}`"
          :fill="`url(#${ids.coreGlow})`"
        />
        <polygon
          :points="`${geom.L - 22},3 ${geom.R + 22},3 ${geom.R + 10},${geom.floorY} ${geom.L - 10},${geom.floorY}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.4"
        />
        <!-- Slanted steel hydraulic flanking fins -->
        <polygon :points="`${geom.L - 36},5 ${geom.L - 24},5 ${geom.L - 12},${geom.floorY - 1} ${geom.L - 24},${geom.floorY - 1}`" :fill="`url(#${ids.pillar})`" stroke="var(--twin-color-accent)" stroke-opacity="0.6" stroke-width="1" />
        <polygon :points="`${geom.R + 36},5 ${geom.R + 24},5 ${geom.R + 12},${geom.floorY - 1} ${geom.R + 24},${geom.floorY - 1}`" :fill="`url(#${ids.pillar})`" stroke="var(--twin-color-accent)" stroke-opacity="0.6" stroke-width="1" />

        <line
          :x1="geom.L - 10"
          :y1="geom.floorY"
          :x2="geom.R + 10"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-01: REACTOR SPINE — Monolithic Hexagonal Reactor Core
           ========================================================= -->
      <g v-else-if="variant === 'reactor-spine'">
        <!-- Full-width stepped chassis backdrop -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.railY - 5} ${geom.W - 14},${geom.railY} ${geom.R + 30},${geom.railY} ${geom.R + 12},${geom.floorY} ${geom.L - 12},${geom.floorY} ${geom.L - 30},${geom.railY} 14,${geom.railY} 0,${geom.railY - 5}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <!-- Subtle top rim catchlight -->
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- ONE unified hexagonal central armor hull filled seamlessly end-to-end -->
        <polygon
          :points="`${geom.L - 18},${geom.topY} ${geom.R + 18},${geom.topY} ${geom.R + 38},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 38},${geom.midY}`"
          :fill="`url(#${ids.metal})`"
        />
        <!-- Volumetric accent glow clipped inside the EXACT same hexagon (zero rectangle!) -->
        <polygon
          :points="`${geom.L - 18},${geom.topY} ${geom.R + 18},${geom.topY} ${geom.R + 38},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 38},${geom.midY}`"
          :fill="`url(#${ids.coreGlow})`"
        />
        <!-- Inner recessed chamfered contour (continuous closed octagon) -->
        <polygon
          :points="`${geom.L - 11},${geom.topY + 5} ${geom.R + 11},${geom.topY + 5} ${geom.R + 28},${geom.midY} ${geom.R + 9},${geom.floorY - 6} ${geom.L - 9},${geom.floorY - 6} ${geom.L - 28},${geom.midY}`"
          fill="rgba(var(--twin-color-canvas-rgb), 0.16)"
          stroke="rgba(var(--twin-color-accent-rgb), 0.3)"
          stroke-width="1"
        />
        <!-- Crisp outer hexagon rim & top specular highlight -->
        <polygon
          :points="`${geom.L - 18},${geom.topY} ${geom.R + 18},${geom.topY} ${geom.R + 38},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 38},${geom.midY}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.35"
        />
        <line
          :x1="geom.L - 16"
          :y1="geom.topY + 1"
          :x2="geom.R + 16"
          :y2="geom.topY + 1"
          stroke="var(--hdr-rim-hi)"
          stroke-width="1"
        />

        <!-- 1:1 symmetrical energy louvers nestled cleanly inside the angled shoulder cheeks -->
        <polygon
          :points="`${geom.L - 17},${geom.midY - 8} ${geom.L - 12},${geom.midY - 8} ${geom.L - 17},${geom.midY + 4} ${geom.L - 22},${geom.midY + 4}`"
          fill="var(--twin-color-accent)"
          fill-opacity="0.62"
        />
        <polygon
          :points="`${geom.L - 9},${geom.midY - 8} ${geom.L - 6},${geom.midY - 8} ${geom.L - 11},${geom.midY + 4} ${geom.L - 14},${geom.midY + 4}`"
          fill="var(--twin-color-highlight)"
          fill-opacity="0.34"
        />
        <polygon
          :points="`${geom.R + 17},${geom.midY - 8} ${geom.R + 12},${geom.midY - 8} ${geom.R + 17},${geom.midY + 4} ${geom.R + 22},${geom.midY + 4}`"
          fill="var(--twin-color-accent)"
          fill-opacity="0.62"
        />
        <polygon
          :points="`${geom.R + 9},${geom.midY - 8} ${geom.R + 6},${geom.midY - 8} ${geom.R + 11},${geom.midY + 4} ${geom.R + 14},${geom.midY + 4}`"
          fill="var(--twin-color-highlight)"
          fill-opacity="0.34"
        />

        <!-- Continuous edge-to-edge lower conduit rails -->
        <polyline
          :points="`0,${geom.railY - 5} 14,${geom.railY} ${geom.L - 30},${geom.railY} ${geom.L - 12},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.6"
        />
        <polyline
          :points="`${geom.W},${geom.railY - 5} ${geom.W - 14},${geom.railY} ${geom.R + 30},${geom.railY} ${geom.R + 12},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.6"
        />

        <!-- Soft-glowing top crest & bottom white-hot reactor spine -->
        <line
          :x1="geom.cx - 64"
          :y1="geom.topY"
          :x2="geom.cx + 64"
          :y2="geom.topY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.4"
          :filter="`url(#${ids.softGlow})`"
        />
        <line
          :x1="geom.L - 10"
          :y1="geom.floorY"
          :x2="geom.R + 10"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-02: CROWN REACTOR — Stepped Crown Crest + Flared Shield
           ========================================================= -->
      <g v-else-if="variant === 'crown-reactor'">
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.railY - 6} ${geom.W - 18},${geom.railY} ${geom.R + 46},${geom.railY} ${geom.R + 28},${geom.floorY - 3} ${geom.R + 12},${geom.floorY + 1} ${geom.L - 12},${geom.floorY + 1} ${geom.L - 28},${geom.floorY - 3} ${geom.L - 46},${geom.railY} 18,${geom.railY} 0,${geom.railY - 6}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- ONE unified flared crown shield filled seamlessly -->
        <polygon
          :points="`${geom.L - 26},${geom.topY} ${geom.R + 26},${geom.topY} ${geom.R + 50},${geom.midY + 4} ${geom.R + 28},${geom.floorY - 3} ${geom.R + 12},${geom.floorY} ${geom.L - 12},${geom.floorY} ${geom.L - 28},${geom.floorY - 3} ${geom.L - 50},${geom.midY + 4}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 26},${geom.topY} ${geom.R + 26},${geom.topY} ${geom.R + 50},${geom.midY + 4} ${geom.R + 28},${geom.floorY - 3} ${geom.R + 12},${geom.floorY} ${geom.L - 12},${geom.floorY} ${geom.L - 28},${geom.floorY - 3} ${geom.L - 50},${geom.midY + 4}`"
          :fill="`url(#${ids.coreGlow})`"
        />
        <!-- Inner visor shield -->
        <polygon
          :points="`${geom.L - 16},${geom.topY + 7} ${geom.R + 16},${geom.topY + 7} ${geom.R + 34},${geom.midY + 2} ${geom.R + 14},${geom.floorY - 6} ${geom.L - 14},${geom.floorY - 6} ${geom.L - 34},${geom.midY + 2}`"
          fill="rgba(var(--twin-color-canvas-rgb), 0.18)"
          stroke="rgba(var(--twin-color-accent-rgb), 0.42)"
          stroke-width="1.1"
        />
        <polygon
          :points="`${geom.L - 26},${geom.topY} ${geom.R + 26},${geom.topY} ${geom.R + 50},${geom.midY + 4} ${geom.R + 28},${geom.floorY - 3} ${geom.R + 12},${geom.floorY} ${geom.L - 12},${geom.floorY} ${geom.L - 28},${geom.floorY - 3} ${geom.L - 50},${geom.midY + 4}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.4"
        />

        <!-- Stepped Crown Top Crest Cap -->
        <polygon
          :points="`${geom.cx - 82},0 ${geom.cx + 82},0 ${geom.cx + 70},7 ${geom.cx - 70},7`"
          fill="rgba(var(--twin-color-accent-rgb), 0.22)"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1"
        />
        <line
          :x1="geom.cx - 50"
          y1="3.5"
          :x2="geom.cx + 50"
          y2="3.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2"
          :filter="`url(#${ids.softGlow})`"
        />

        <!-- Outer flared aerodynamic fins -->
        <polygon
          :points="`${geom.L - 58},${geom.midY - 12} ${geom.L - 48},${geom.midY - 12} ${geom.L - 36},${geom.midY + 12} ${geom.L - 46},${geom.midY + 12}`"
          fill="var(--twin-color-accent)"
          fill-opacity="0.34"
        />
        <polygon
          :points="`${geom.R + 58},${geom.midY - 12} ${geom.R + 48},${geom.midY - 12} ${geom.R + 36},${geom.midY + 12} ${geom.R + 46},${geom.midY + 12}`"
          fill="var(--twin-color-accent)"
          fill-opacity="0.34"
        />

        <!-- Continuous stepped lower wings + glowing core -->
        <polyline
          :points="`0,${geom.railY - 6} 18,${geom.railY} ${geom.L - 46},${geom.railY} ${geom.L - 28},${geom.floorY - 3} ${geom.L - 12},${geom.floorY + 1}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.6"
        />
        <polyline
          :points="`${geom.W},${geom.railY - 6} ${geom.W - 18},${geom.railY} ${geom.R + 46},${geom.railY} ${geom.R + 28},${geom.floorY - 3} ${geom.R + 12},${geom.floorY + 1}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.6"
        />
        <line
          :x1="geom.L - 12"
          :y1="geom.floorY + 0.5"
          :x2="geom.R + 12"
          :y2="geom.floorY + 0.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="3"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-03: COMMAND CONSOLE — Heavy 1:1 Circular-Riveted Pillars
           ========================================================= -->
      <g v-else-if="variant === 'command-console'">
        <rect x="0" y="0" :width="geom.W" :height="geom.H - 4" :fill="`url(#${ids.hullBg})`" />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />
        <line x1="0" :y1="geom.H - 4" :x2="geom.W" :y2="geom.H - 4" stroke="var(--twin-color-border-subtle)" stroke-width="1.2" />

        <!-- Wing recessed horizontal tracks -->
        <line
          x1="16"
          :y1="geom.midY"
          :x2="geom.L - 36"
          :y2="geom.midY"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.3"
        />
        <line
          :x1="geom.W - 16"
          :y1="geom.midY"
          :x2="geom.R + 36"
          :y2="geom.midY"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.3"
        />

        <!-- ONE unified trapezoidal central screen bay (metal + dot microgrid + radial glow!) -->
        <polygon
          :points="`${geom.L - 16},4 ${geom.R + 16},4 ${geom.R + 3},${geom.floorY} ${geom.L - 3},${geom.floorY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 16},4 ${geom.R + 16},4 ${geom.R + 3},${geom.floorY} ${geom.L - 3},${geom.floorY}`"
          :fill="`url(#${ids.gridPat})`"
        />
        <polygon
          :points="`${geom.L - 16},4 ${geom.R + 16},4 ${geom.R + 3},${geom.floorY} ${geom.L - 3},${geom.floorY}`"
          :fill="`url(#${ids.coreGlow})`"
        />
        <line :x1="geom.L - 16" y1="4" :x2="geom.R + 16" y2="4" stroke="var(--twin-color-border-strong)" stroke-width="1.4" />

        <!-- LEFT Heavy Slanted Armored Pillar with 3 1:1 Perfect Circular 3D Rivets -->
        <polygon
          :points="`${geom.L - 44},3 ${geom.L - 16},3 ${geom.L - 2},${geom.floorY + 1} ${geom.L - 30},${geom.floorY + 1}`"
          :fill="`url(#${ids.pillar})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.3"
        />
        <line :x1="geom.L - 41" y1="5" :x2="geom.L - 28" :y2="geom.floorY - 1" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />
        <g v-for="(f, idx) in [0.24, 0.5, 0.76]" :key="`rl-${idx}`">
          <circle
            :cx="geom.L - 30 + Math.round(f * 14)"
            :cy="Math.round(3 + f * (geom.floorY - 2))"
            r="3.8"
            fill="rgba(var(--twin-color-canvas-rgb), 0.84)"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />
          <circle
            :cx="geom.L - 30 + Math.round(f * 14)"
            :cy="Math.round(3 + f * (geom.floorY - 2))"
            r="1.9"
            :fill="idx === 1 ? 'var(--twin-color-highlight)' : 'var(--twin-color-accent)'"
          />
          <circle
            :cx="geom.L - 30.8 + Math.round(f * 14)"
            :cy="Math.round(2.2 + f * (geom.floorY - 2))"
            r="0.7"
            fill="#ffffff"
            fill-opacity="0.75"
          />
        </g>

        <!-- RIGHT Heavy Slanted Armored Pillar with 3 1:1 Perfect Circular 3D Rivets -->
        <polygon
          :points="`${geom.R + 44},3 ${geom.R + 16},3 ${geom.R + 2},${geom.floorY + 1} ${geom.R + 30},${geom.floorY + 1}`"
          :fill="`url(#${ids.pillar})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.3"
        />
        <line :x1="geom.R + 41" y1="5" :x2="geom.R + 28" :y2="geom.floorY - 1" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />
        <g v-for="(f, idx) in [0.24, 0.5, 0.76]" :key="`rr-${idx}`">
          <circle
            :cx="geom.R + 30 - Math.round(f * 14)"
            :cy="Math.round(3 + f * (geom.floorY - 2))"
            r="3.8"
            fill="rgba(var(--twin-color-canvas-rgb), 0.84)"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />
          <circle
            :cx="geom.R + 30 - Math.round(f * 14)"
            :cy="Math.round(3 + f * (geom.floorY - 2))"
            r="1.9"
            :fill="idx === 1 ? 'var(--twin-color-highlight)' : 'var(--twin-color-accent)'"
          />
          <circle
            :cx="geom.R + 29.2 - Math.round(f * 14)"
            :cy="Math.round(2.2 + f * (geom.floorY - 2))"
            r="0.7"
            fill="#ffffff"
            fill-opacity="0.75"
          />
        </g>

        <!-- Bottom glowing lock bar -->
        <line
          :x1="geom.L - 4"
          :y1="geom.floorY"
          :x2="geom.R + 4"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-04: HORIZON WINGS — Open-Air Tapered Aerospace Light Blades
           ========================================================= -->
      <g v-else-if="variant === 'horizon-wings'">
        <!-- Soft open translucent horizon canopy (no clunky box around title!) -->
        <rect x="0" y="0" :width="geom.W" :height="geom.railY" :fill="`url(#${ids.hullBg})`" fill-opacity="0.9" />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Feathered organic elliptical halo behind the title (zero rectangular cutoff!) -->
        <ellipse
          :cx="geom.cx"
          :cy="geom.floorY"
          :rx="geom.half + 56"
          :ry="geom.H * 0.78"
          :fill="`url(#${ids.coreGlow})`"
        />

        <!-- ONE continuous sweeping tapered wing-blade path across the full width -->
        <path
          :d="`M 16 ${geom.railY} L ${geom.L - 46} ${geom.railY} Q ${geom.L - 26} ${geom.railY} ${geom.L - 12} ${geom.floorY - 2} L ${geom.R + 12} ${geom.floorY - 2} Q ${geom.R + 26} ${geom.railY} ${geom.R + 46} ${geom.railY} L ${geom.W - 16} ${geom.railY}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.5"
        />
        <!-- Secondary delicate lower arc -->
        <path
          :d="`M ${geom.L - 40} ${geom.railY + 5} Q ${geom.L - 22} ${geom.floorY + 2} ${geom.L - 6} ${geom.floorY + 2} L ${geom.R + 6} ${geom.floorY + 2} Q ${geom.R + 22} ${geom.floorY + 2} ${geom.R + 40} ${geom.railY + 5}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.45"
          stroke-width="1.1"
        />
        <!-- Center glowing focal blade -->
        <line
          :x1="geom.L - 12"
          :y1="geom.floorY - 2"
          :x2="geom.R + 12"
          :y2="geom.floorY - 2"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.6"
          :filter="`url(#${ids.softGlow})`"
        />

        <!-- Delicate outer aero chevrons (cleanly outside title bay) -->
        <g fill="none" stroke-linecap="square">
          <polyline :points="`${geom.L - 12},${geom.midY - 10} ${geom.L - 20},${geom.midY} ${geom.L - 12},${geom.midY + 10}`" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.88" />
          <polyline :points="`${geom.L - 22},${geom.midY - 7} ${geom.L - 28},${geom.midY} ${geom.L - 22},${geom.midY + 7}`" stroke="var(--twin-color-highlight)" stroke-width="1.2" stroke-opacity="0.52" />
          <polyline :points="`${geom.L - 31},${geom.midY - 4} ${geom.L - 35},${geom.midY} ${geom.L - 31},${geom.midY + 4}`" stroke="var(--twin-color-highlight)" stroke-width="1" stroke-opacity="0.28" />

          <polyline :points="`${geom.R + 12},${geom.midY - 10} ${geom.R + 20},${geom.midY} ${geom.R + 12},${geom.midY + 10}`" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.88" />
          <polyline :points="`${geom.R + 22},${geom.midY - 7} ${geom.R + 28},${geom.midY} ${geom.R + 22},${geom.midY + 7}`" stroke="var(--twin-color-highlight)" stroke-width="1.2" stroke-opacity="0.52" />
          <polyline :points="`${geom.R + 31},${geom.midY - 4} ${geom.R + 35},${geom.midY} ${geom.R + 31},${geom.midY + 4}`" stroke="var(--twin-color-highlight)" stroke-width="1" stroke-opacity="0.28" />
        </g>
      </g>

      <!-- =========================================================
           H-05: MATRIX BEAM — Unified Octagonal Glass Visor + 1:1 LED Columns
           ========================================================= -->
      <g v-else-if="variant === 'matrix-beam'">
        <rect x="0" y="0" :width="geom.W" :height="geom.H - 4" :fill="`url(#${ids.hullBg})`" />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- ONE unified octagonal frosted visor behind title -->
        <polygon
          :points="`${geom.L - 6},6 ${geom.R + 6},6 ${geom.R + 16},17 ${geom.R + 16},${geom.floorY - 1} ${geom.L - 16},${geom.floorY - 1} ${geom.L - 16},17`"
          :fill="`url(#${ids.metal})`"
          fill-opacity="0.86"
        />
        <polygon
          :points="`${geom.L - 6},6 ${geom.R + 6},6 ${geom.R + 16},17 ${geom.R + 16},${geom.floorY - 1} ${geom.L - 16},${geom.floorY - 1} ${geom.L - 16},17`"
          :fill="`url(#${ids.coreGlow})`"
        />
        <polygon
          :points="`${geom.L - 6},6 ${geom.R + 6},6 ${geom.R + 16},17 ${geom.R + 16},${geom.floorY - 1} ${geom.L - 16},${geom.floorY - 1} ${geom.L - 16},17`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.25"
        />

        <!-- Crisp 1:1 graduated vertical LED matrix bars OUTSIDE the visor -->
        <g class="twin-header__matrix-bars">
          <rect
            v-for="(dx, i) in matrixOffsets"
            :key="`ml-${i}`"
            :x="geom.L - 16 - dx - 5"
            :y="geom.floorY - 3 - matrixHeights[i]"
            width="5"
            :height="matrixHeights[i]"
            rx="0.5"
            :fill="`url(#${ids.barGrad})`"
            :fill-opacity="matrixOpacities[i]"
          />
          <rect
            v-for="(dx, i) in matrixOffsets"
            :key="`mr-${i}`"
            :x="geom.R + 16 + dx"
            :y="geom.floorY - 3 - matrixHeights[i]"
            width="5"
            :height="matrixHeights[i]"
            rx="0.5"
            :fill="`url(#${ids.barGrad})`"
            :fill-opacity="matrixOpacities[i]"
          />
        </g>

        <!-- Dual fiber-optic laser baseline -->
        <line x1="0" :y1="geom.floorY - 1" :x2="geom.L - 16" :y2="geom.floorY - 1" :stroke="`url(#${ids.railL})`" stroke-width="1.3" />
        <line :x1="geom.W" :y1="geom.floorY - 1" :x2="geom.R + 16" :y2="geom.floorY - 1" :stroke="`url(#${ids.railR})`" stroke-width="1.3" />
        <line
          :x1="geom.L - 16"
          :y1="geom.floorY - 1"
          :x2="geom.R + 16"
          :y2="geom.floorY - 1"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.6"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-06: MINIMAL TACTICAL — Ultra-Clean Smoked Glass Rail
           ========================================================= -->
      <g v-else-if="variant === 'minimal-tactical'">
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.H - 6} ${geom.R + 24},${geom.H - 6} ${geom.R + 14},${geom.H - 2} ${geom.L - 14},${geom.H - 2} ${geom.L - 24},${geom.H - 6} 0,${geom.H - 6}`"
          :fill="`url(#${ids.hullBg})`"
          fill-opacity="0.82"
        />
        <polyline
          :points="`0,${geom.H - 6} ${geom.L - 24},${geom.H - 6} ${geom.L - 14},${geom.H - 2} ${geom.R + 14},${geom.H - 2} ${geom.R + 24},${geom.H - 6} ${geom.W},${geom.H - 6}`"
          fill="none"
          stroke="var(--twin-color-border-subtle)"
          stroke-width="1.1"
        />
        <!-- Refined L-brackets framing the title -->
        <polyline :points="`${geom.L + 2},14 ${geom.L - 8},14 ${geom.L - 8},24`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.3" stroke-opacity="0.72" />
        <polyline :points="`${geom.L + 2},${geom.H - 16} ${geom.L - 8},${geom.H - 16} ${geom.L - 8},${geom.H - 26}`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.3" stroke-opacity="0.72" />
        <polyline :points="`${geom.R - 2},14 ${geom.R + 8},14 ${geom.R + 8},24`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.3" stroke-opacity="0.72" />
        <polyline :points="`${geom.R - 2},${geom.H - 16} ${geom.R + 8},${geom.H - 16} ${geom.R + 8},${geom.H - 26}`" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.3" stroke-opacity="0.72" />
        <line
          :x1="geom.cx - Math.round(geom.half * 0.65)"
          :y1="geom.H - 2"
          :x2="geom.cx + Math.round(geom.half * 0.65)"
          :y2="geom.H - 2"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2"
        />
      </g>

      <!-- =========================================================
           H-07: LEFT FORGE — Monolithic Left Forged Armor + 45° Louvers
           ========================================================= -->
      <g v-else-if="variant === 'left-forge'">
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.railY - 4} ${geom.W - 14},${geom.railY} ${geom.leftEnd - 18},${geom.railY} ${geom.leftEnd - 28},${geom.floorY} 14,${geom.floorY} 0,${geom.floorY - 10}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <!-- ONE unified forged left armor polygon (zero seam!) -->
        <polygon
          :points="`0,0 ${geom.leftEnd},0 ${geom.leftEnd - 26},${geom.floorY} 14,${geom.floorY} 0,${geom.floorY - 10}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`0,0 ${geom.leftEnd},0 ${geom.leftEnd - 26},${geom.floorY} 14,${geom.floorY} 0,${geom.floorY - 10}`"
          :fill="`url(#${ids.leftGlow})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />
        <!-- Forged diagonal contour & right deck rail -->
        <polyline
          :points="`0,${geom.floorY - 10} 14,${geom.floorY} ${geom.leftEnd - 26},${geom.floorY} ${geom.leftEnd},0`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-width="1.5"
        />
        <polyline
          :points="`${geom.leftEnd - 20},${geom.railY} ${geom.W - 14},${geom.railY} ${geom.W},${geom.railY - 4}`"
          fill="none"
          stroke="var(--twin-color-border-subtle)"
          stroke-width="1.3"
        />
        <!-- 3 crisp 1:1 45° cooling louvers outside forged shoulder -->
        <polygon :points="`${geom.leftEnd + 8},8 ${geom.leftEnd + 15},8 ${geom.leftEnd - 5},${geom.railY - 3} ${geom.leftEnd - 12},${geom.railY - 3}`" fill="var(--twin-color-accent)" fill-opacity="0.58" />
        <polygon :points="`${geom.leftEnd + 19},8 ${geom.leftEnd + 24},8 ${geom.leftEnd + 4},${geom.railY - 3} ${geom.leftEnd - 1},${geom.railY - 3}`" fill="var(--twin-color-accent)" fill-opacity="0.32" />
        <polygon :points="`${geom.leftEnd + 28},8 ${geom.leftEnd + 31},8 ${geom.leftEnd + 11},${geom.railY - 3} ${geom.leftEnd + 8},${geom.railY - 3}`" fill="var(--twin-color-highlight)" fill-opacity="0.18" />

        <!-- Glowing forged keel under title -->
        <line
          x1="18"
          :y1="geom.floorY"
          :x2="geom.leftEnd - 30"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.6"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-08: CHASSIS BRIDGE — Unified 3-Bay Jointed Industrial Bridge
           ========================================================= -->
      <g v-else-if="variant === 'chassis-bridge'">
        <rect x="0" y="0" :width="geom.W" :height="geom.H - 4" :fill="`url(#${ids.hullBg})`" />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Bay 1: Left forged brand chassis -->
        <polygon
          :points="`8,4 ${geom.leftEnd},4 ${geom.leftEnd - 22},${geom.floorY} 8,${geom.floorY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`8,4 ${geom.leftEnd},4 ${geom.leftEnd - 22},${geom.floorY} 8,${geom.floorY}`"
          :fill="`url(#${ids.leftGlow})`"
        />
        <polygon
          :points="`8,4 ${geom.leftEnd},4 ${geom.leftEnd - 22},${geom.floorY} 8,${geom.floorY}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.3"
        />

        <!-- Bridge Coupler Left -->
        <line :x1="geom.leftEnd - 8" :y1="geom.midY" :x2="geom.bayL - 4" :y2="geom.midY" stroke="var(--twin-color-accent)" stroke-width="2" stroke-opacity="0.7" />

        <!-- Bay 2: Recessed Center Modular Bridge Tray (NO separate rectangular div!) -->
        <polygon
          :points="`${geom.bayL},8 ${geom.bayR},8 ${geom.bayR - 14},${geom.floorY - 3} ${geom.bayL - 14},${geom.floorY - 3}`"
          fill="rgba(var(--twin-color-canvas-rgb), 0.48)"
          stroke="var(--twin-color-border-subtle)"
          stroke-width="1.2"
        />
        <line
          :x1="geom.bayL + 8"
          :y1="geom.floorY - 3"
          :x2="geom.bayR - 22"
          :y2="geom.floorY - 3"
          :stroke="`url(#${ids.beam})`"
          stroke-width="1.8"
        />

        <!-- Bridge Coupler Right -->
        <line :x1="geom.bayR - 4" :y1="geom.midY" :x2="geom.rightStart + 4" :y2="geom.midY" stroke="var(--twin-color-accent)" stroke-width="2" stroke-opacity="0.7" />

        <!-- Bay 3: Right Status Chassis -->
        <polygon
          :points="`${geom.rightStart + 10},4 ${geom.W - 8},4 ${geom.W - 8},${geom.floorY} ${geom.rightStart - 6},${geom.floorY}`"
          :fill="`url(#${ids.metal})`"
          stroke="var(--twin-color-border-subtle)"
          stroke-width="1.25"
        />
        <line
          x1="18"
          :y1="geom.floorY"
          :x2="geom.leftEnd - 28"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.5"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-09: BEACON DECK — Left Deck + Luminous Telemetry Strip
           ========================================================= -->
      <g v-else>
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.floorY - 6} ${geom.W - 16},${geom.floorY} 16,${geom.floorY} 0,${geom.floorY - 6}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Left command deck -->
        <polygon
          :points="`0,3 ${geom.leftEnd - 8},3 ${geom.leftEnd - 30},${geom.floorY - 1} 14,${geom.floorY - 1} 0,${geom.floorY - 8}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`0,3 ${geom.leftEnd - 8},3 ${geom.leftEnd - 30},${geom.floorY - 1} 14,${geom.floorY - 1} 0,${geom.floorY - 8}`"
          :fill="`url(#${ids.leftGlow})`"
        />
        <polyline
          :points="`0,${geom.floorY - 8} 14,${geom.floorY - 1} ${geom.leftEnd - 30},${geom.floorY - 1} ${geom.leftEnd - 8},3`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-width="1.4"
        />
        <!-- Diagonal beacon vents -->
        <polygon :points="`${geom.leftEnd},10 ${geom.leftEnd + 7},10 ${geom.leftEnd - 11},${geom.floorY - 5} ${geom.leftEnd - 18},${geom.floorY - 5}`" fill="var(--twin-color-accent)" fill-opacity="0.52" />
        <polygon :points="`${geom.leftEnd + 11},10 ${geom.leftEnd + 16},10 ${geom.leftEnd - 2},${geom.floorY - 5} ${geom.leftEnd - 7},${geom.floorY - 5}`" fill="var(--twin-color-highlight)" fill-opacity="0.24" />

        <!-- Recessed luminous telemetry beacon strip -->
        <polygon
          :points="`${geom.bayL},9 ${geom.bayR},9 ${geom.bayR - 14},${geom.floorY - 4} ${geom.bayL - 14},${geom.floorY - 4}`"
          :fill="`url(#${ids.coreGlow})`"
          stroke="rgba(var(--twin-color-accent-rgb), 0.36)"
          stroke-width="1.1"
        />
        <polyline
          :points="`0,${geom.floorY - 6} 16,${geom.floorY} ${geom.W - 16},${geom.floorY} ${geom.W},${geom.floorY - 6}`"
          fill="none"
          stroke="var(--twin-color-border-subtle)"
          stroke-width="1.2"
        />
        <line
          x1="18"
          :y1="geom.floorY - 1"
          :x2="geom.leftEnd - 34"
          :y2="geom.floorY - 1"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.5"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>
    </svg>

    <!-- Restrained animated sweep trace along baseline (honors reduced motion) -->
    <span
      v-if="animated && variant !== 'minimal-tactical'"
      class="twin-header__scan-trace"
      aria-hidden="true"
    />

    <!-- =========================================================================
         FOREGROUND CONTENT LAYER (100% transparent background — NO rectangular div!)
         ========================================================================= -->
    <div v-if="isCentered" class="twin-header__grid-centered">
      <div class="twin-header__wing twin-header__wing--left">
        <div ref="leftRef" class="twin-header__wing-tray">
          <slot name="left" />
        </div>
      </div>

      <div ref="brandRef" class="twin-header__center-brand">
        <slot name="brand">
          <span v-if="showBrandMark" class="twin-header__brand-mark" aria-hidden="true">
            <svg width="26" height="22" viewBox="0 0 30 24" fill="none">
              <path
                d="M2 15L9.5 5L15 11.5L20 7.5L28 15"
                stroke="var(--twin-color-accent)"
                stroke-width="2.1"
                stroke-linecap="square"
              />
              <path
                d="M2 19.5C6.5 17 11 17 15 19.5C19 22 23.5 22 28 19.5"
                stroke="var(--twin-color-highlight)"
                stroke-width="1.8"
              />
              <rect x="8.5" y="4" width="2.2" height="2.2" fill="var(--twin-color-text)" />
            </svg>
          </span>
        </slot>

        <div class="twin-header__title-stack twin-header__title-stack--center">
          <h1 class="twin-header__title" :title="title">{{ title }}</h1>
          <span v-if="subtitle" class="twin-header__subtitle" :title="subtitle">
            {{ subtitle }}
          </span>
        </div>

        <div v-if="$slots.center" class="twin-header__center-extra">
          <slot name="center" />
        </div>
      </div>

      <div class="twin-header__wing twin-header__wing--right">
        <div ref="rightRef" class="twin-header__wing-tray">
          <div v-if="$slots.actions" class="twin-header__actions">
            <slot name="actions" />
          </div>
          <div v-if="hasMetaRight" class="twin-header__meta">
            <span v-if="timestamp" class="twin-header__timestamp twin-tabular">
              {{ timestamp }}
            </span>
            <span v-if="timestamp" class="twin-header__meta-sep" aria-hidden="true" />
            <TwinStatusTag :status="status" :label="statusLabel" :compact="compact" />
          </div>
          <div v-if="$slots.right" class="twin-header__right-slot">
            <slot name="right" />
          </div>
        </div>
      </div>
    </div>

    <!-- LEFT-ANCHORED / 3-BAY MODULAR FOREGROUND (zero rectangular box behind brand or center!) -->
    <div v-else class="twin-header__flex-left">
      <div ref="brandRef" class="twin-header__left-brand">
        <slot name="brand">
          <span v-if="showBrandMark" class="twin-header__brand-mark" aria-hidden="true">
            <svg width="26" height="22" viewBox="0 0 30 24" fill="none">
              <path
                d="M2 15L9.5 5L15 11.5L20 7.5L28 15"
                stroke="var(--twin-color-accent)"
                stroke-width="2.1"
                stroke-linecap="square"
              />
              <path
                d="M2 19.5C6.5 17 11 17 15 19.5C19 22 23.5 22 28 19.5"
                stroke="var(--twin-color-highlight)"
                stroke-width="1.8"
              />
              <rect x="8.5" y="4" width="2.2" height="2.2" fill="var(--twin-color-text)" />
            </svg>
          </span>
        </slot>

        <span class="twin-header__divider" aria-hidden="true" />

        <div class="twin-header__title-stack twin-header__title-stack--left">
          <h1 class="twin-header__title" :title="title">{{ title }}</h1>
          <span v-if="subtitle" class="twin-header__subtitle" :title="subtitle">
            {{ subtitle }}
          </span>
        </div>

        <div v-if="$slots.left" class="twin-header__left-slot">
          <slot name="left" />
        </div>
      </div>

      <div v-if="$slots.center" class="twin-header__center-slot-bay">
        <slot name="center" />
      </div>
      <div v-else class="twin-header__bridge-spacer" aria-hidden="true" />

      <div ref="rightRef" class="twin-header__right-deck">
        <div v-if="$slots.actions" class="twin-header__actions">
          <slot name="actions" />
        </div>
        <div v-if="hasMetaRight" class="twin-header__meta">
          <span v-if="timestamp" class="twin-header__timestamp twin-tabular">
            {{ timestamp }}
          </span>
          <span v-if="timestamp" class="twin-header__meta-sep" aria-hidden="true" />
          <TwinStatusTag :status="status" :label="statusLabel" :compact="compact" />
        </div>
        <div v-if="$slots.right" class="twin-header__right-slot">
          <slot name="right" />
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.twin-header {
  --hdr-rim-hi: rgba(255, 255, 255, 0.16);
  --hdr-hot-core: #ffffff;

  position: relative;
  width: 100%;
  height: var(--twin-header-height);
  min-height: 66px;
  display: flex;
  align-items: stretch;
  z-index: var(--twin-z-header);
  user-select: none;
  overflow: hidden;
  backdrop-filter: blur(10px);
}

:global([data-twin-mode='light']) .twin-header {
  --hdr-rim-hi: rgba(255, 255, 255, 0.9);
  --hdr-hot-core: var(--twin-color-accent);
}

.twin-header--compact {
  height: 60px;
  min-height: 58px;
}

.twin-header__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
  z-index: 0;
}

.twin-header__scan-trace {
  position: absolute;
  bottom: 4px;
  left: 0;
  width: 18%;
  height: 2px;
  z-index: 1;
  background: linear-gradient(90deg, transparent, var(--twin-color-accent), transparent);
  opacity: 0.72;
  pointer-events: none;
  animation: twinScanSweep 5.8s linear infinite;
}

/* =========================================================
   CENTERED FOREGROUND (100% transparent, zero box borders!)
   ========================================================= */
.twin-header__grid-centered {
  position: relative;
  z-index: 2;
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  padding: 0 22px 6px;
  min-width: 0;
}

.twin-header__wing {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.twin-header__wing--left {
  justify-content: flex-start;
}

.twin-header__wing--right {
  justify-content: flex-end;
}

.twin-header__wing-tray {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.twin-header__center-brand {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 0;
  max-width: min(740px, 52vw);
  padding: 2px 14px;
  background: transparent;
}

/* =========================================================
   LEFT-ANCHORED / 3-BAY FOREGROUND
   ========================================================= */
.twin-header__flex-left {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 0 20px 5px 22px;
  min-width: 0;
}

.twin-header__left-brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  flex: 0 1 auto;
  background: transparent;
}

.twin-header__center-slot-bay {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 0 14px;
  background: transparent;
}

.twin-header__bridge-spacer {
  flex: 1 1 auto;
}

.twin-header__right-deck {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  flex-shrink: 0;
}

/* =========================================================
   TYPOGRAPHY, BRAND MARK & INTEGRATED METADATA DOCK
   ========================================================= */
.twin-header__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  filter: drop-shadow(0 0 8px rgba(var(--twin-color-accent-rgb), 0.48));
}

.twin-header__divider {
  width: 2px;
  height: 24px;
  background: linear-gradient(180deg, var(--twin-color-accent), rgba(var(--twin-color-accent-rgb), 0.15));
  flex-shrink: 0;
}

.twin-header__title-stack {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  overflow: hidden;
}

.twin-header__title-stack--center {
  align-items: center;
}

.twin-header__title-stack--left {
  align-items: flex-start;
}

.twin-header__title {
  margin: 0;
  font-size: var(--twin-font-size-header-title);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: 0.08em;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 0 20px rgba(var(--twin-color-accent-rgb), 0.26);
}

.twin-header--compact .twin-header__title {
  font-size: 19px;
}

.twin-header--left-split .twin-header__title {
  font-size: clamp(18px, 1.32vw, 23px);
  letter-spacing: 0.05em;
}

.twin-header--minimal-tactical .twin-header__title {
  font-weight: 600;
  text-shadow: none;
}

.twin-header__subtitle {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--twin-color-highlight);
  opacity: 0.88;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-header__left-slot,
.twin-header__center-extra,
.twin-header__actions,
.twin-header__right-slot {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.twin-header__meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 11px;
  background: rgba(var(--twin-color-canvas-rgb), 0.52);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: 2px;
  box-shadow: inset 0 1px 0 var(--hdr-rim-hi);
}

.twin-header--minimal-tactical .twin-header__meta {
  background: transparent;
  box-shadow: none;
}

.twin-header__timestamp {
  font-size: 12px;
  color: var(--twin-color-text);
  white-space: nowrap;
}

.twin-header__meta-sep {
  width: 1px;
  height: 14px;
  background: var(--twin-color-structure);
}

@keyframes twinMatrixBreath {
  0%,
  100% {
    opacity: 0.95;
  }
  50% {
    opacity: 0.52;
  }
}

.twin-header--animated .twin-header__matrix-bars rect:nth-child(odd),
.twin-header--animated .twin-header__chevrons polyline:nth-child(odd),
.twin-header--animated .twin-header__circuit-node {
  animation: twinMatrixBreath 2.8s ease-in-out infinite;
}

.twin-header--animated .twin-header__matrix-bars rect:nth-child(even),
.twin-header--animated .twin-header__chevrons polyline:nth-child(even) {
  animation: twinMatrixBreath 2.8s ease-in-out 1.4s infinite;
}

@media (max-width: 1440px) {
  .twin-header__grid-centered,
  .twin-header__flex-left {
    padding: 0 12px 5px;
    gap: 8px;
  }

  .twin-header__subtitle,
  .twin-header__timestamp,
  .twin-header__meta-sep {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .twin-header__scan-trace,
  .twin-header--animated .twin-header__matrix-bars rect,
  .twin-header--animated .twin-header__chevrons polyline,
  .twin-header--animated .twin-header__circuit-node {
    animation: none;
  }

  .twin-header__scan-trace {
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-header__scan-trace,
[data-twin-motion='reduced'] .twin-header--animated .twin-header__matrix-bars rect,
[data-twin-motion='reduced'] .twin-header--animated .twin-header__chevrons polyline,
[data-twin-motion='reduced'] .twin-header--animated .twin-header__circuit-node {
  animation: none;
}

[data-twin-motion='reduced'] .twin-header__scan-trace {
  display: none;
}
</style>
