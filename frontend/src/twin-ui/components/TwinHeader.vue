<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'
import type { TwinHeaderVariant } from './headerVariants'

const uid = useId()
const ids = {
  hullBg: `hdr-hull-${uid}`,
  metal: `hdr-metal-${uid}`,
  steelBevel: `hdr-steel-${uid}`,
  wingTray: `hdr-wing-${uid}`,
  pillar: `hdr-pillar-${uid}`,
  coreGlow: `hdr-glow-${uid}`,
  coreBloom: `hdr-bloom-${uid}`,
  jointGlow: `hdr-jglow-${uid}`,
  leftGlow: `hdr-lglow-${uid}`,
  beam: `hdr-beam-${uid}`,
  railL: `hdr-rail-l-${uid}`,
  railR: `hdr-rail-r-${uid}`,
  barGrad: `hdr-bar-${uid}`,
  gridPat: `hdr-grid-${uid}`,
  techGrid: `hdr-tgrid-${uid}`,
  softGlow: `hdr-f-glow-${uid}`,
  wideGlow: `hdr-f-wide-${uid}`,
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
const rightRef = ref<HTMLElement | null>(null)

const boxW = ref(1560)
const boxH = ref(72)
const brandW = ref(420)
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
  rightW.value = rightRef.value ? Math.round(rightRef.value.getBoundingClientRect().width) : 0
}

function bindObserver() {
  resizeObserver?.disconnect()
  if (typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(() => measure())
  if (headerRef.value) resizeObserver.observe(headerRef.value)
  if (brandRef.value) resizeObserver.observe(brandRef.value)
  if (rightRef.value) resizeObserver.observe(rightRef.value)
}

onMounted(() => {
  measure()
  bindObserver()
})

watch([headerRef, brandRef, rightRef], () => {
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

const isWingTech = computed(
  () =>
    props.variant === 'wing-armada' ||
    props.variant === 'telemetry-circuit' ||
    props.variant === 'radar-horizon' ||
    props.variant === 'cyber-turbine',
)

const hasMetaRight = computed(() => Boolean(props.timestamp || props.statusLabel || props.status))

/**
 * 1:1 Pixel-Exact Geometry Model (100% Mirror-Symmetrical about cx, zero rectangular seams!)
 * Every centered wing architecture satisfies xLeft + xRight === W strictly, independent of slot widths.
 */
const geom = computed(() => {
  const W = Math.max(480, boxW.value)
  const H = Math.max(54, boxH.value)
  const cx = Math.round(W / 2)
  const topY = H <= 62 ? 5 : 6
  const wingTop = H <= 62 ? 10 : 12
  const wingBot = H - 14
  const midY = Math.round((wingTop + wingBot) / 2)
  const railY = H - 14
  const floorY = H - 5

  // Centered core half-width adapts organically to real title width; L + R === W strictly!
  const half = Math.round(Math.min(W * 0.31, Math.max(162, brandW.value / 2 + 42)))
  const L = cx - half
  const R = W - L

  // Left-anchored forged chassis width adapts organically to real left brand width
  const leftEnd = Math.round(Math.min(W * 0.44, Math.max(260, brandW.value + 66)))
  const rightStart = Math.round(Math.max(leftEnd + 80, W - Math.max(280, rightW.value + 38)))
  const bayL = leftEnd + 28
  const bayR = Math.max(bayL + 80, rightStart - 16)

  return {
    W,
    H,
    cx,
    topY,
    wingTop,
    wingBot,
    midY,
    railY,
    floorY,
    half,
    L,
    R,
    leftEnd,
    rightStart,
    bayL,
    bayR,
  }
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
        'twin-header--wing-tech': isWingTech,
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
          <stop offset="0%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.92" />
        </linearGradient>

        <linearGradient :id="ids.metal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.98" />
          <stop offset="48%" style="stop-color: var(--twin-color-panel); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>

        <!-- Brushed 3D machined steel bevel gradient (gives real metallic thickness!) -->
        <linearGradient :id="ids.steelBevel" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.36" />
          <stop offset="16%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.98" />
          <stop offset="56%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>

        <!-- Recessed dark metallic left/right wing tray fill -->
        <linearGradient :id="ids.wingTray" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.68" />
          <stop offset="50%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.82" />
          <stop offset="100%" style="stop-color: var(--twin-color-panel); stop-opacity: 0.78" />
        </linearGradient>

        <linearGradient :id="ids.pillar" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 1" />
          <stop offset="50%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.98" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>

        <!-- Seamless polygon-clipped volumetric core aura -->
        <radialGradient :id="ids.coreGlow" cx="50%" cy="100%" r="62%" fx="50%" fy="98%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.34" />
          <stop offset="46%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.12" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <!-- Richer multi-stop atmospheric bottom bloom for architectural full-wing styles -->
        <radialGradient :id="ids.coreBloom" cx="50%" cy="100%" r="68%" fx="50%" fy="98%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.44" />
          <stop offset="36%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.18" />
          <stop offset="72%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.06" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <!-- Soft luminous sheen at symmetrical shoulder joints -->
        <radialGradient :id="ids.jointGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.42" />
          <stop offset="55%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.12" />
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
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.12" />
          <stop offset="55%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.52" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.95" />
        </linearGradient>

        <linearGradient :id="ids.railR" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.12" />
          <stop offset="55%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.52" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.95" />
        </linearGradient>

        <linearGradient :id="ids.barGrad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.25" />
          <stop offset="65%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.88" />
          <stop offset="100%" style="stop-color: var(--twin-color-highlight); stop-opacity: 1" />
        </linearGradient>

        <pattern :id="ids.gridPat" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.85" fill="var(--twin-color-highlight)" fill-opacity="0.14" />
        </pattern>

        <pattern :id="ids.techGrid" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M 14 0 L 0 0 0 14" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.07" stroke-width="0.8" />
        </pattern>

        <filter :id="ids.softGlow" filterUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.H">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <filter :id="ids.wideGlow" filterUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.H">
          <feGaussianBlur stdDeviation="4.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- =========================================================
           H-10: CROWN WING DECK — Faithful to Mockup UI-02 #01 Crown Spine
           100% Mirror-Symmetrical (xLeft + xRight === W strictly!)
           ========================================================= -->
      <g v-if="variant === 'wing-armada'">
        <!-- Full-width stepped chassis hull -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.wingBot + 2} ${geom.W - 18},${geom.wingBot + 7} ${geom.R + 36},${geom.wingBot + 7} ${geom.R + 14},${geom.floorY + 2} ${geom.L - 14},${geom.floorY + 2} ${geom.L - 36},${geom.wingBot + 7} 18,${geom.wingBot + 7} 0,${geom.wingBot + 2}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Symmetrical Left & Right Beveled Wing Armor Decks (100% Exact Mirrors) -->
        <g v-if="geom.L > 96">
          <!-- Left Wing Deck -->
          <polygon
            :points="`12,${geom.wingTop} ${geom.L - 56},${geom.wingTop} ${geom.L - 32},${geom.wingBot} 20,${geom.wingBot} 12,${geom.wingBot - 8}`"
            :fill="`url(#${ids.wingTray})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.15"
          />
          <line :x1="14" :y1="geom.wingTop + 0.6" :x2="geom.L - 57" :y2="geom.wingTop + 0.6" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <!-- Left outer metallic corner accent -->
          <polyline
            :points="`12,${geom.wingTop + 14} 12,${geom.wingTop} 30,${geom.wingTop}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.72"
            stroke-width="1.5"
          />
          <polyline
            :points="`12,${geom.wingBot - 12} 12,${geom.wingBot - 8} 20,${geom.wingBot} 42,${geom.wingBot}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.48"
            stroke-width="1.3"
          />

          <!-- Right Wing Deck (Exact Mirror) -->
          <polygon
            :points="`${geom.W - 12},${geom.wingTop} ${geom.R + 56},${geom.wingTop} ${geom.R + 32},${geom.wingBot} ${geom.W - 20},${geom.wingBot} ${geom.W - 12},${geom.wingBot - 8}`"
            :fill="`url(#${ids.wingTray})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.15"
          />
          <line :x1="geom.W - 14" :y1="geom.wingTop + 0.6" :x2="geom.R + 57" :y2="geom.wingTop + 0.6" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <!-- Right outer metallic corner accent -->
          <polyline
            :points="`${geom.W - 12},${geom.wingTop + 14} ${geom.W - 12},${geom.wingTop} ${geom.W - 30},${geom.wingTop}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.72"
            stroke-width="1.5"
          />
          <polyline
            :points="`${geom.W - 12},${geom.wingBot - 12} ${geom.W - 12},${geom.wingBot - 8} ${geom.W - 20},${geom.wingBot} ${geom.W - 42},${geom.wingBot}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.48"
            stroke-width="1.3"
          />

          <!-- Symmetrical Angled Wing-Root Shoulder Buttresses (3D Metallic Steel Joints) -->
          <polygon
            :points="`${geom.L - 52},${geom.wingTop} ${geom.L - 36},${geom.wingTop} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 30},${geom.floorY - 1}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.1"
          />
          <polygon
            :points="`${geom.R + 52},${geom.wingTop} ${geom.R + 36},${geom.wingTop} ${geom.R + 14},${geom.floorY - 1} ${geom.R + 30},${geom.floorY - 1}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.1"
          />
          <!-- Soft luminous shoulder joint blooms -->
          <ellipse :cx="geom.L - 26" :cy="geom.midY + 6" rx="28" ry="18" :fill="`url(#${ids.jointGlow})`" />
          <ellipse :cx="geom.R + 26" :cy="geom.midY + 6" rx="28" ry="18" :fill="`url(#${ids.jointGlow})`" />

          <!-- Glowing inner diagonal seams interlocking wings into center hexagon -->
          <line
            :x1="geom.L - 52"
            :y1="geom.wingTop"
            :x2="geom.L - 30"
            :y2="geom.floorY - 1"
            stroke="var(--twin-color-accent)"
            stroke-width="1.6"
            stroke-opacity="0.78"
            :filter="`url(#${ids.softGlow})`"
          />
          <line
            :x1="geom.R + 52"
            :y1="geom.wingTop"
            :x2="geom.R + 30"
            :y2="geom.floorY - 1"
            stroke="var(--twin-color-accent)"
            stroke-width="1.6"
            stroke-opacity="0.78"
            :filter="`url(#${ids.softGlow})`"
          />

          <!-- Symmetrical Lower Outer Wing Slit Arrays (5 mirrored glowing slits on each side!) -->
          <g v-for="i in 5" :key="`h10-slit-${i}`">
            <polygon
              :points="`${geom.L - 44 - i * 9},${geom.wingBot + 2} ${geom.L - 39 - i * 9},${geom.wingBot + 2} ${geom.L - 35 - i * 9},${geom.floorY} ${geom.L - 40 - i * 9},${geom.floorY}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.78 - (i - 1) * 0.13).toFixed(2)"
            />
            <polygon
              :points="`${geom.R + 44 + i * 9},${geom.wingBot + 2} ${geom.R + 39 + i * 9},${geom.wingBot + 2} ${geom.R + 35 + i * 9},${geom.floorY} ${geom.R + 40 + i * 9},${geom.floorY}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.78 - (i - 1) * 0.13).toFixed(2)"
            />
          </g>
        </g>

        <!-- Raised Stepped Metallic Crown Cap at Top Center (Mockup #01 Hallmark) -->
        <polygon
          :points="`${geom.cx - 64},${geom.topY + 2} ${geom.cx - 54},1.5 ${geom.cx + 54},1.5 ${geom.cx + 64},${geom.topY + 2}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.1"
        />
        <line :x1="geom.cx - 50" y1="2" :x2="geom.cx + 50" y2="2" stroke="var(--hdr-rim-hi)" stroke-width="1" />
        <!-- 5 precision micro-LED indicator ticks centered in the crown cap -->
        <g fill="var(--twin-color-accent)">
          <rect :x="geom.cx - 13" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.55" />
          <rect :x="geom.cx - 7" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.82" />
          <rect :x="geom.cx - 1.1" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="1" />
          <rect :x="geom.cx + 4.8" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.82" />
          <rect :x="geom.cx + 10.8" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.55" />
        </g>

        <!-- ONE Unified Central Hexagonal Shield (Zero Seams, Rich Multi-Layer Bloom!) -->
        <polygon
          :points="`${geom.L - 18},${geom.topY + 2} ${geom.R + 18},${geom.topY + 2} ${geom.R + 36},${geom.midY} ${geom.R + 12},${geom.floorY - 1} ${geom.L - 12},${geom.floorY - 1} ${geom.L - 36},${geom.midY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 18},${geom.topY + 2} ${geom.R + 18},${geom.topY + 2} ${geom.R + 36},${geom.midY} ${geom.R + 12},${geom.floorY - 1} ${geom.L - 12},${geom.floorY - 1} ${geom.L - 36},${geom.midY}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <!-- Recessed inner bevel contour -->
        <polygon
          :points="`${geom.L - 11},${geom.topY + 7} ${geom.R + 11},${geom.topY + 7} ${geom.R + 26},${geom.midY} ${geom.R + 7},${geom.floorY - 6} ${geom.L - 7},${geom.floorY - 6} ${geom.L - 26},${geom.midY}`"
          fill="none"
          stroke="rgba(var(--twin-color-accent-rgb), 0.26)"
          stroke-width="1"
        />
        <!-- Outer metallic rim -->
        <polygon
          :points="`${geom.L - 18},${geom.topY + 2} ${geom.R + 18},${geom.topY + 2} ${geom.R + 36},${geom.midY} ${geom.R + 12},${geom.floorY - 1} ${geom.L - 12},${geom.floorY - 1} ${geom.L - 36},${geom.midY}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.78"
          stroke-width="1.45"
        />

        <!-- Continuous Symmetrical Lower Architectural Conduits -->
        <polyline
          :points="`14,${geom.wingBot + 4} ${geom.L - 36},${geom.wingBot + 4} ${geom.L - 16},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.6"
        />
        <polyline
          :points="`${geom.W - 14},${geom.wingBot + 4} ${geom.R + 36},${geom.wingBot + 4} ${geom.R + 16},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.6"
        />

        <!-- Wide Atmospheric Floor Glow + White-Hot Energy Spine -->
        <line
          :x1="geom.L - 10"
          :y1="geom.floorY"
          :x2="geom.R + 10"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="5.5"
          stroke-opacity="0.45"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 10"
          :y1="geom.floorY - 0.5"
          :x2="geom.R + 10"
          :y2="geom.floorY - 0.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.6"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-11: DUAL WING BLADES — Faithful to Mockup UI-02 #02 Dual Wings
           100% Mirror-Symmetrical V-Trapezoid Shield + Swept Steel Wing Blades + Thruster Louvers
           ========================================================= -->
      <g v-else-if="variant === 'telemetry-circuit'">
        <!-- Full-width recessed backdrop hull -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.wingBot + 2} ${geom.W - 14},${geom.wingBot + 6} ${geom.R + 32},${geom.wingBot + 6} ${geom.R + 10},${geom.floorY + 1} ${geom.L - 10},${geom.floorY + 1} ${geom.L - 32},${geom.wingBot + 6} 14,${geom.wingBot + 6} 0,${geom.wingBot + 2}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Symmetrical Twin Swept Wing Decks with Thick Machined Steel Top Bezel -->
        <g v-if="geom.L > 104">
          <!-- Left Wing Deck -->
          <polygon
            :points="`10,${geom.wingTop} ${geom.L - 62},${geom.wingTop} ${geom.L - 38},${geom.wingBot} 18,${geom.wingBot} 10,${geom.wingBot - 7}`"
            :fill="`url(#${ids.wingTray})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.15"
          />
          <!-- Left Thick Brushed-Steel Upper Wing Blade -->
          <polygon
            :points="`10,${geom.wingTop - 3} ${geom.L - 58},${geom.wingTop - 3} ${geom.L - 54},${geom.wingTop + 2} 10,${geom.wingTop + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />
          <line :x1="12" :y1="geom.wingTop - 2.5" :x2="geom.L - 60" :y2="geom.wingTop - 2.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <line :x1="geom.L - 62" :y1="geom.wingTop" :x2="geom.L - 38" :y2="geom.wingBot" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.82" />

          <!-- Right Wing Deck (Exact Mirror) -->
          <polygon
            :points="`${geom.W - 10},${geom.wingTop} ${geom.R + 62},${geom.wingTop} ${geom.R + 38},${geom.wingBot} ${geom.W - 18},${geom.wingBot} ${geom.W - 10},${geom.wingBot - 7}`"
            :fill="`url(#${ids.wingTray})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.15"
          />
          <!-- Right Thick Brushed-Steel Upper Wing Blade -->
          <polygon
            :points="`${geom.W - 10},${geom.wingTop - 3} ${geom.R + 58},${geom.wingTop - 3} ${geom.R + 54},${geom.wingTop + 2} ${geom.W - 10},${geom.wingTop + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />
          <line :x1="geom.W - 12" :y1="geom.wingTop - 2.5" :x2="geom.R + 60" :y2="geom.wingTop - 2.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <line :x1="geom.R + 62" :y1="geom.wingTop" :x2="geom.R + 38" :y2="geom.wingBot" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.82" />

          <!-- Symmetrical 4 Bold Diagonal Thruster Louver Blades Locked Between Wing & V-Shield (100% In-Phase Mirror!) -->
          <g class="twin-header__thrusters">
            <polygon
              v-for="i in 4"
              :key="`h11-thl-${i}`"
              :points="`${geom.L - 56 + (i - 1) * 7},${geom.wingTop + 5} ${geom.L - 52 + (i - 1) * 7},${geom.wingTop + 5} ${geom.L - 36 + (i - 1) * 7},${geom.wingBot - 4} ${geom.L - 40 + (i - 1) * 7},${geom.wingBot - 4}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.34 + i * 0.16).toFixed(2)"
            />
          </g>
          <g class="twin-header__thrusters">
            <polygon
              v-for="i in 4"
              :key="`h11-thr-${i}`"
              :points="`${geom.R + 56 - (i - 1) * 7},${geom.wingTop + 5} ${geom.R + 52 - (i - 1) * 7},${geom.wingTop + 5} ${geom.R + 36 - (i - 1) * 7},${geom.wingBot - 4} ${geom.R + 40 - (i - 1) * 7},${geom.wingBot - 4}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.34 + i * 0.16).toFixed(2)"
            />
          </g>

          <!-- Symmetrical Segmented Under-Wing Light Bars (5 Mirrored Segments) -->
          <g>
            <rect :x="geom.L - 66" :y="geom.wingBot + 3" width="26" height="2.4" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.88" />
            <rect :x="geom.L - 92" :y="geom.wingBot + 3" width="20" height="2.4" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.68" />
            <rect :x="geom.L - 114" :y="geom.wingBot + 3" width="16" height="2.4" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.48" />
            <rect :x="geom.L - 132" :y="geom.wingBot + 3" width="12" height="2.4" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.34" />
            <rect :x="geom.L - 146" :y="geom.wingBot + 3" width="8" height="2.4" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.22" />

            <rect :x="geom.R + 40" :y="geom.wingBot + 3" width="26" height="2.4" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.88" />
            <rect :x="geom.R + 72" :y="geom.wingBot + 3" width="20" height="2.4" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.68" />
            <rect :x="geom.R + 98" :y="geom.wingBot + 3" width="16" height="2.4" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.48" />
            <rect :x="geom.R + 120" :y="geom.wingBot + 3" width="12" height="2.4" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.34" />
            <rect :x="geom.R + 138" :y="geom.wingBot + 3" width="8" height="2.4" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.22" />
          </g>
        </g>

        <!-- Wide V-Tapered Central Trapezoid Shield (Iconic Mockup #02 Silhouette!) -->
        <polygon
          :points="`${geom.L - 30},${geom.topY} ${geom.R + 30},${geom.topY} ${geom.R + 8},${geom.floorY - 1} ${geom.L - 8},${geom.floorY - 1}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 30},${geom.topY} ${geom.R + 30},${geom.topY} ${geom.R + 8},${geom.floorY - 1} ${geom.L - 8},${geom.floorY - 1}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <!-- Inner recessed V-contour -->
        <polygon
          :points="`${geom.L - 21},${geom.topY + 5} ${geom.R + 21},${geom.topY + 5} ${geom.R + 3},${geom.floorY - 6} ${geom.L - 3},${geom.floorY - 6}`"
          fill="none"
          stroke="rgba(var(--twin-color-accent-rgb), 0.25)"
          stroke-width="1"
        />
        <polygon
          :points="`${geom.L - 30},${geom.topY} ${geom.R + 30},${geom.topY} ${geom.R + 8},${geom.floorY - 1} ${geom.L - 8},${geom.floorY - 1}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.8"
          stroke-width="1.45"
        />
        <!-- Sleek metallic top-center notch -->
        <polygon
          :points="`${geom.cx - 48},${geom.topY} ${geom.cx - 42},2 ${geom.cx + 42},2 ${geom.cx + 48},${geom.topY}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1"
        />

        <!-- Continuous Symmetrical Lower Rails + Wide Floor Bloom -->
        <polyline
          :points="`14,${geom.wingBot + 4} ${geom.L - 32},${geom.wingBot + 4} ${geom.L - 10},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.4"
        />
        <polyline
          :points="`${geom.W - 14},${geom.wingBot + 4} ${geom.R + 32},${geom.wingBot + 4} ${geom.R + 10},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.4"
        />
        <line
          :x1="geom.L - 8"
          :y1="geom.floorY"
          :x2="geom.R + 8"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="5.5"
          stroke-opacity="0.46"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 8"
          :y1="geom.floorY - 0.5"
          :x2="geom.R + 8"
          :y2="geom.floorY - 0.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.6"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-12: COMMAND WING CONSOLE — Faithful to Mockup UI-02 #03 Command Console
           100% Mirror-Symmetrical Heavy Riveted Steel C-Clamps + Tech-Grid Wing Trays + Vents
           ========================================================= -->
      <g v-else-if="variant === 'radar-horizon'">
        <!-- Heavy full-width armored steel chassis -->
        <rect x="0" y="0" :width="geom.W" :height="geom.H - 3" :fill="`url(#${ids.hullBg})`" />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />
        <line x1="0" :y1="geom.H - 3.5" :x2="geom.W" :y2="geom.H - 3.5" stroke="var(--twin-color-border-subtle)" stroke-width="1.2" />

        <!-- Symmetrical Recessed Command Trays with Subtle Engineering Micro-Grid -->
        <g v-if="geom.L > 96">
          <!-- Left Command Tray -->
          <polygon
            :points="`12,${geom.wingTop} ${geom.L - 44},${geom.wingTop} ${geom.L - 30},${geom.wingBot} 18,${geom.wingBot} 12,${geom.wingBot - 6}`"
            :fill="`url(#${ids.wingTray})`"
          />
          <polygon
            :points="`12,${geom.wingTop} ${geom.L - 44},${geom.wingTop} ${geom.L - 30},${geom.wingBot} 18,${geom.wingBot} 12,${geom.wingBot - 6}`"
            :fill="`url(#${ids.techGrid})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.2"
          />
          <line :x1="14" :y1="geom.wingTop + 0.6" :x2="geom.L - 45" :y2="geom.wingTop + 0.6" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <!-- Left machined edge armor cap -->
          <polygon
            :points="`0,${geom.wingTop - 2} 10,${geom.wingTop - 2} 10,${geom.wingBot + 2} 0,${geom.wingBot + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />

          <!-- Right Command Tray (Exact Mirror) -->
          <polygon
            :points="`${geom.W - 12},${geom.wingTop} ${geom.R + 44},${geom.wingTop} ${geom.R + 30},${geom.wingBot} ${geom.W - 18},${geom.wingBot} ${geom.W - 12},${geom.wingBot - 6}`"
            :fill="`url(#${ids.wingTray})`"
          />
          <polygon
            :points="`${geom.W - 12},${geom.wingTop} ${geom.R + 44},${geom.wingTop} ${geom.R + 30},${geom.wingBot} ${geom.W - 18},${geom.wingBot} ${geom.W - 12},${geom.wingBot - 6}`"
            :fill="`url(#${ids.techGrid})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.2"
          />
          <line :x1="geom.W - 14" :y1="geom.wingTop + 0.6" :x2="geom.R + 45" :y2="geom.wingTop + 0.6" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <!-- Right machined edge armor cap -->
          <polygon
            :points="`${geom.W},${geom.wingTop - 2} ${geom.W - 10},${geom.wingTop - 2} ${geom.W - 10},${geom.wingBot + 2} ${geom.W},${geom.wingBot + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />

          <!-- Symmetrical Diagonal Cooling Louver Vents Along Lower Outer Ledges -->
          <g v-for="i in 5" :key="`h12-vent-${i}`">
            <polygon
              :points="`${geom.L - 40 - i * 8},${geom.wingBot + 2} ${geom.L - 36 - i * 8},${geom.wingBot + 2} ${geom.L - 33 - i * 8},${geom.floorY + 1} ${geom.L - 37 - i * 8},${geom.floorY + 1}`"
              fill="var(--twin-color-highlight)"
              :fill-opacity="(0.58 - (i - 1) * 0.08).toFixed(2)"
            />
            <polygon
              :points="`${geom.R + 40 + i * 8},${geom.wingBot + 2} ${geom.R + 36 + i * 8},${geom.wingBot + 2} ${geom.R + 33 + i * 8},${geom.floorY + 1} ${geom.R + 37 + i * 8},${geom.floorY + 1}`"
              fill="var(--twin-color-highlight)"
              :fill-opacity="(0.58 - (i - 1) * 0.08).toFixed(2)"
            />
          </g>
        </g>

        <!-- Central Recessed Tactical Chamber (Clamped Between Heavy Steel Pillars) -->
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.floorY - 1} ${geom.L - 8},${geom.floorY - 1}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.floorY - 1} ${geom.L - 8},${geom.floorY - 1}`"
          :fill="`url(#${ids.gridPat})`"
        />
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.floorY - 1} ${geom.L - 8},${geom.floorY - 1}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.floorY - 1} ${geom.L - 8},${geom.floorY - 1}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.35"
        />

        <!-- Heavy Machined Steel Angled C-Clamp Pillars with 3 True 1:1 Round Glowing Rivets Each -->
        <!-- Left Steel Clamp Pillar -->
        <polygon
          :points="`${geom.L - 44},${geom.topY - 2} ${geom.L - 22},${geom.topY - 2} ${geom.L - 8},${geom.floorY + 1} ${geom.L - 30},${geom.floorY + 1}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.25"
        />
        <line :x1="geom.L - 24" :y1="geom.topY" :x2="geom.L - 10" :y2="geom.floorY - 1" stroke="var(--twin-color-accent)" stroke-opacity="0.72" stroke-width="1.3" />
        <g>
          <circle :cx="geom.L - 31" :cy="geom.topY + 8" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.L - 31" :cy="geom.topY + 8" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.L - 25" :cy="geom.midY + 2" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.L - 25" :cy="geom.midY + 2" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.L - 19" :cy="geom.floorY - 8" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.L - 19" :cy="geom.floorY - 8" r="1.1" fill="var(--twin-color-accent)" />
        </g>

        <!-- Right Steel Clamp Pillar (100% Exact Mirror) -->
        <polygon
          :points="`${geom.R + 44},${geom.topY - 2} ${geom.R + 22},${geom.topY - 2} ${geom.R + 8},${geom.floorY + 1} ${geom.R + 30},${geom.floorY + 1}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.25"
        />
        <line :x1="geom.R + 24" :y1="geom.topY" :x2="geom.R + 10" :y2="geom.floorY - 1" stroke="var(--twin-color-accent)" stroke-opacity="0.72" stroke-width="1.3" />
        <g>
          <circle :cx="geom.R + 31" :cy="geom.topY + 8" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.R + 31" :cy="geom.topY + 8" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.R + 25" :cy="geom.midY + 2" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.R + 25" :cy="geom.midY + 2" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.R + 19" :cy="geom.floorY - 8" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.R + 19" :cy="geom.floorY - 8" r="1.1" fill="var(--twin-color-accent)" />
        </g>

        <!-- Locked Heavy Luminous Floor Bar -->
        <line
          :x1="geom.L - 8"
          :y1="geom.floorY"
          :x2="geom.R + 8"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="5.5"
          stroke-opacity="0.44"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 8"
          :y1="geom.floorY - 0.5"
          :x2="geom.R + 8"
          :y2="geom.floorY - 0.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.6"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-13: CROWN PRISM REACTOR — Faithful to Mockup H-C03 Crown Reactor & H-C05 Command Prism
           100% Mirror-Symmetrical 2-Tier Crown + Layered Terraced Wing Armor + Twin Fiber Rails
           ========================================================= -->
      <g v-else-if="variant === 'cyber-turbine'">
        <!-- Full-width terraced flagship hull -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.wingBot + 2} ${geom.W - 16},${geom.wingBot + 7} ${geom.R + 38},${geom.wingBot + 7} ${geom.R + 16},${geom.floorY + 2} ${geom.L - 16},${geom.floorY + 2} ${geom.L - 38},${geom.wingBot + 7} 16,${geom.wingBot + 7} 0,${geom.wingBot + 2}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- 2-Tier Layered Symmetrical Wing Armor Decks -->
        <g v-if="geom.L > 108">
          <!-- Left Outer Swept Wing Bay -->
          <polygon
            :points="`14,${geom.wingTop + 1} ${geom.L - 60},${geom.wingTop + 1} ${geom.L - 40},${geom.wingBot} 22,${geom.wingBot} 14,${geom.wingBot - 7}`"
            :fill="`url(#${ids.wingTray})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.15"
          />
          <line :x1="18" :y1="geom.wingTop + 1.5" :x2="geom.L - 62" :y2="geom.wingTop + 1.5" :stroke="`url(#${ids.railL})`" stroke-width="1.35" />
          <!-- Left Outer Corner Armor Cap -->
          <polygon
            :points="`0,${geom.wingTop - 1} 12,${geom.wingTop - 1} 8,${geom.midY} 12,${geom.wingBot + 2} 0,${geom.wingBot - 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />

          <!-- Right Outer Swept Wing Bay (Exact Mirror) -->
          <polygon
            :points="`${geom.W - 14},${geom.wingTop + 1} ${geom.R + 60},${geom.wingTop + 1} ${geom.R + 40},${geom.wingBot} ${geom.W - 22},${geom.wingBot} ${geom.W - 14},${geom.wingBot - 7}`"
            :fill="`url(#${ids.wingTray})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1.15"
          />
          <line :x1="geom.W - 18" :y1="geom.wingTop + 1.5" :x2="geom.R + 62" :y2="geom.wingTop + 1.5" :stroke="`url(#${ids.railR})`" stroke-width="1.35" />
          <!-- Right Outer Corner Armor Cap -->
          <polygon
            :points="`${geom.W},${geom.wingTop - 1} ${geom.W - 12},${geom.wingTop - 1} ${geom.W - 8},${geom.midY} ${geom.W - 12},${geom.wingBot + 2} ${geom.W},${geom.wingBot - 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />

          <!-- Inner Terraced Prism Shoulder Wings Stepping Up Into Center Reactor -->
          <polygon
            :points="`${geom.L - 58},${geom.wingTop + 1} ${geom.L - 36},${geom.topY + 2} ${geom.L - 18},${geom.floorY - 1} ${geom.L - 40},${geom.wingBot}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.62"
            stroke-width="1.15"
          />
          <polygon
            :points="`${geom.R + 58},${geom.wingTop + 1} ${geom.R + 36},${geom.topY + 2} ${geom.R + 18},${geom.floorY - 1} ${geom.R + 40},${geom.wingBot}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.62"
            stroke-width="1.15"
          />
          <!-- Soft luminous elbow blooms -->
          <ellipse :cx="geom.L - 34" :cy="geom.midY + 4" rx="26" ry="16" :fill="`url(#${ids.jointGlow})`" />
          <ellipse :cx="geom.R + 34" :cy="geom.midY + 4" rx="26" ry="16" :fill="`url(#${ids.jointGlow})`" />

          <!-- Twin Mirrored Diagonal Luminous Accent Fins inside shoulder joint -->
          <polygon
            :points="`${geom.L - 52},${geom.wingTop + 5} ${geom.L - 46},${geom.wingTop + 5} ${geom.L - 36},${geom.wingBot - 5} ${geom.L - 42},${geom.wingBot - 5}`"
            fill="var(--twin-color-accent)"
            fill-opacity="0.72"
          />
          <polygon
            :points="`${geom.R + 52},${geom.wingTop + 5} ${geom.R + 46},${geom.wingTop + 5} ${geom.R + 36},${geom.wingBot - 5} ${geom.R + 42},${geom.wingBot - 5}`"
            fill="var(--twin-color-accent)"
            fill-opacity="0.72"
          />
        </g>

        <!-- 2-Tier Stepped Crown Superstructure Above Central Chamber -->
        <polygon
          :points="`${geom.L + 10},${geom.topY + 4} ${geom.L + 24},${geom.topY - 1} ${geom.R - 24},${geom.topY - 1} ${geom.R - 10},${geom.topY + 4}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1"
        />
        <polygon
          :points="`${geom.cx - 56},${geom.topY - 1} ${geom.cx - 46},1 ${geom.cx + 46},1 ${geom.cx + 56},${geom.topY - 1}`"
          :fill="`url(#${ids.metal})`"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.75"
          stroke-width="1.1"
        />
        <line
          :x1="geom.cx - 42"
          y1="1.5"
          :x2="geom.cx + 42"
          y2="1.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2"
          :filter="`url(#${ids.softGlow})`"
        />

        <!-- Unified Central Prism Core -->
        <polygon
          :points="`${geom.L - 28},${geom.topY + 3} ${geom.R + 28},${geom.topY + 3} ${geom.R + 40},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 40},${geom.midY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 28},${geom.topY + 3} ${geom.R + 28},${geom.topY + 3} ${geom.R + 40},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 40},${geom.midY}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <polygon
          :points="`${geom.L - 20},${geom.topY + 8} ${geom.R + 20},${geom.topY + 8} ${geom.R + 30},${geom.midY} ${geom.R + 9},${geom.floorY - 6} ${geom.L - 9},${geom.floorY - 6} ${geom.L - 30},${geom.midY}`"
          fill="none"
          stroke="rgba(var(--twin-color-accent-rgb), 0.28)"
          stroke-width="1"
        />
        <polygon
          :points="`${geom.L - 28},${geom.topY + 3} ${geom.R + 28},${geom.topY + 3} ${geom.R + 40},${geom.midY} ${geom.R + 14},${geom.floorY - 1} ${geom.L - 14},${geom.floorY - 1} ${geom.L - 40},${geom.midY}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.82"
          stroke-width="1.5"
        />

        <!-- Twin Continuous Luminous Under-Rail Energy Conduits -->
        <polyline
          :points="`14,${geom.wingBot + 3} ${geom.L - 40},${geom.wingBot + 3} ${geom.L - 16},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.6"
        />
        <polyline
          :points="`22,${geom.wingBot + 6.5} ${geom.L - 42},${geom.wingBot + 6.5} ${geom.L - 18},${geom.floorY + 3}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.32"
          stroke-width="1"
        />
        <polyline
          :points="`${geom.W - 14},${geom.wingBot + 3} ${geom.R + 40},${geom.wingBot + 3} ${geom.R + 16},${geom.floorY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.6"
        />
        <polyline
          :points="`${geom.W - 22},${geom.wingBot + 6.5} ${geom.R + 42},${geom.wingBot + 6.5} ${geom.R + 18},${geom.floorY + 3}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.32"
          stroke-width="1"
        />

        <!-- Wide Atmospheric Floor Glow + White-Hot Energy Core -->
        <line
          :x1="geom.L - 12"
          :y1="geom.floorY"
          :x2="geom.R + 12"
          :y2="geom.floorY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="5.5"
          stroke-opacity="0.46"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 12"
          :y1="geom.floorY - 0.5"
          :x2="geom.R + 12"
          :y2="geom.floorY - 0.5"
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
        <div v-if="$slots.left" class="twin-header__wing-tray">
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

.twin-header--wing-tech .twin-header__grid-centered {
  padding: 0 26px 2px;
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

.twin-header--wing-tech .twin-header__center-brand {
  padding-top: 4px;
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
  overflow: visible;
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
  line-height: 1.18;
  letter-spacing: 0.08em;
  color: var(--twin-color-text);
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  /* Crisp subtle drop shadow only — avoids rectangular blur clipping against h1 bounding box */
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.48);
}

:global([data-twin-mode='light']) .twin-header__title {
  text-shadow: none;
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

.twin-header--minimal-tactical .twin-header__meta,
.twin-header--wing-tech .twin-header__meta {
  background: transparent;
  border-color: transparent;
  box-shadow: none;
  padding: 2px 4px;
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
.twin-header--animated .twin-header__thrusters polygon:nth-child(odd) {
  animation: twinMatrixBreath 2.8s ease-in-out infinite;
}

.twin-header--animated .twin-header__matrix-bars rect:nth-child(even),
.twin-header--animated .twin-header__thrusters polygon:nth-child(even) {
  animation: twinMatrixBreath 2.8s ease-in-out 1.4s infinite;
}

@media (max-width: 1440px) {
  .twin-header__grid-centered,
  .twin-header__flex-left {
    padding: 0 16px 4px;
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
  .twin-header--animated .twin-header__thrusters polygon {
    animation: none;
  }

  .twin-header__scan-trace {
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-header__scan-trace,
[data-twin-motion='reduced'] .twin-header--animated .twin-header__matrix-bars rect,
[data-twin-motion='reduced'] .twin-header--animated .twin-header__thrusters polygon {
  animation: none;
}

[data-twin-motion='reduced'] .twin-header__scan-trace {
  display: none;
}
</style>
