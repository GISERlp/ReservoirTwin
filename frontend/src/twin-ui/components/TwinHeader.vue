<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import TwinStatusTag from './TwinStatusTag.vue'
import { useReducedMotion } from '../animations/useReducedMotion'
import { useVisibilityPause } from '../animations/useVisibilityPause'
import type { TwinStatusKind } from '../themes/tokens'
import type { TwinHeaderFx, TwinHeaderPulseMode, TwinHeaderVariant } from './headerVariants'

const uid = useId()
const ids = {
  hullBg: `hdr-hull-${uid}`,
  metal: `hdr-metal-${uid}`,
  steelBevel: `hdr-steel-${uid}`,
  wingTrayL: `hdr-wing-l-${uid}`,
  wingTrayR: `hdr-wing-r-${uid}`,
  wingRimL: `hdr-wrim-l-${uid}`,
  wingRimR: `hdr-wrim-r-${uid}`,
  pillar: `hdr-pillar-${uid}`,
  coreGlow: `hdr-glow-${uid}`,
  coreBloom: `hdr-bloom-${uid}`,
  cobaltDepth: `hdr-cobalt-${uid}`,
  ambientSpill: `hdr-spill-${uid}`,
  hotSpill: `hdr-hspill-${uid}`,
  jointGlow: `hdr-jglow-${uid}`,
  leftGlow: `hdr-lglow-${uid}`,
  beam: `hdr-beam-${uid}`,
  railL: `hdr-rail-l-${uid}`,
  railR: `hdr-rail-r-${uid}`,
  barGrad: `hdr-bar-${uid}`,
  sheenGrad: `hdr-sheen-${uid}`,
  gridPat: `hdr-grid-${uid}`,
  techGrid: `hdr-tgrid-${uid}`,
  hexPat: `hdr-hex-${uid}`,
  podClip: `hdr-pclip-${uid}`,
  wingMaskL: `hdr-wmask-l-${uid}`,
  wingMaskR: `hdr-wmask-r-${uid}`,
  wingMaskGradL: `hdr-wmgl-${uid}`,
  wingMaskGradR: `hdr-wmgr-${uid}`,
  pulseGradFade: `hdr-pgf-${uid}`,
  pulseOrbGrad: `hdr-porb-${uid}`,
  pulsePath: `hdr-ppath-${uid}`,
  pulseMaskHead: `hdr-pmh-${uid}`,
  pulseMaskBody: `hdr-pmb-${uid}`,
  pulseMaskMid: `hdr-pmm-${uid}`,
  pulseMaskTail: `hdr-pmt-${uid}`,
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
  fx?: TwinHeaderFx
  pulseMode?: TwinHeaderPulseMode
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
  fx: 'full',
  pulseMode: 'single',
  showBrandMark: true,
  compact: false,
  animated: true,
})

const { isReducedMotion } = useReducedMotion()
const { isPageHidden } = useVisibilityPause()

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

const fxLit = computed(() => props.fx !== 'none')
const fxFull = computed(() => props.fx === 'full' && props.animated)
const hasOverhang = computed(() => isWingTech.value && fxLit.value)

const hasMetaRight = computed(() => Boolean(props.timestamp || props.statusLabel || props.status))

/**
 * 1:1 Pixel-Exact Geometry Model (100% Mirror-Symmetrical about cx, zero rectangular seams!)
 * - Extended svgH (H + 46) hosts the overhanging central bridge pod + downward ambient light spill
 *   with pointer-events: none so underlying 3D maps stay 100% interactive.
 */
const geom = computed(() => {
  const W = Math.max(480, boxW.value)
  const H = Math.max(54, boxH.value)
  const svgH = H + 46
  const cx = Math.round(W / 2)
  const topY = H <= 62 ? 5 : 6
  const wingTop = H <= 62 ? 6 : 8
  const wingBot = H - (H <= 62 ? 12 : 14)
  const wingOuterTop = wingTop + (fxLit.value ? 2 : 0)
  const wingOuterBot = wingBot - (fxLit.value ? 5 : 0)
  const midY = Math.round(H * 0.48)
  const railY = H - 14
  const floorY = H - 5

  // Sculpted downward center overhang pod (drops cleanly below the sleek outer wings!)
  const drop = hasOverhang.value ? (props.compact ? 10 : 14) : 0
  const podY = H + drop - 4
  const podMidY = Math.round((topY + 4 + podY) / 2)

  // Centered core half-width adapts organically to real title width; L + R === W strictly!
  const half = Math.round(Math.min(W * 0.31, Math.max(166, brandW.value / 2 + 44)))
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
    svgH,
    cx,
    topY,
    wingTop,
    wingBot,
    wingOuterTop,
    wingOuterBot,
    midY,
    railY,
    floorY,
    drop,
    podY,
    podMidY,
    half,
    L,
    R,
    leftEnd,
    rightStart,
    bayL,
    bayR,
  }
})

/** Exact central pod polygon for clip-masked diagonal glass sheen animation */
const podClipPoints = computed(() => {
  const g = geom.value
  switch (props.variant) {
    case 'wing-armada':
      return `${g.L - 18},${g.topY + 2} ${g.R + 18},${g.topY + 2} ${g.R + 38},${g.podMidY} ${g.R + 14},${g.podY - 1} ${g.L - 14},${g.podY - 1} ${g.L - 38},${g.podMidY}`
    case 'telemetry-circuit':
      return `${g.L - 32},${g.topY} ${g.R + 32},${g.topY} ${g.R + 10},${g.podY - 1} ${g.L - 10},${g.podY - 1}`
    case 'radar-horizon':
      return `${g.L - 22},${g.topY + 1} ${g.R + 22},${g.topY + 1} ${g.R + 8},${g.podY - 1} ${g.L - 8},${g.podY - 1}`
    case 'cyber-turbine':
      return `${g.L - 28},${g.topY + 3} ${g.R + 28},${g.topY + 3} ${g.R + 42},${g.podMidY} ${g.R + 16},${g.podY - 1} ${g.L - 16},${g.podY - 1} ${g.L - 42},${g.podMidY}`
    case 'reactor-spine':
      return `${g.L - 18},${g.topY} ${g.R + 18},${g.topY} ${g.R + 38},${g.midY} ${g.R + 14},${g.floorY - 1} ${g.L - 14},${g.floorY - 1} ${g.L - 38},${g.midY}`
    case 'crown-reactor':
      return `${g.L - 14},6 ${g.R + 14},6 ${g.R + 34},${g.midY + 1} ${g.R + 14},${g.floorY - 1} ${g.L - 14},${g.floorY - 1} ${g.L - 34},${g.midY + 1}`
    case 'command-console':
      return `${g.L - 20},4 ${g.R + 20},4 ${g.R + 8},${g.floorY - 1} ${g.L - 8},${g.floorY - 1}`
    case 'matrix-beam':
      return `${g.L - 6},6 ${g.R + 6},6 ${g.R + 16},17 ${g.R + 16},${g.floorY - 1} ${g.L - 16},${g.floorY - 1} ${g.L - 16},17`
    default:
      return ''
  }
})

const pulseEnabled = computed(
  () =>
    fxFull.value &&
    !isReducedMotion.value &&
    !isPageHidden.value &&
    props.pulseMode !== 'off' &&
    props.variant !== 'minimal-tactical',
)

const pulseDur = computed(() => (props.pulseMode === 'symmetric' ? '8.6s' : '9.4s'))
const pulseKeyTimes = computed(() => (props.pulseMode === 'symmetric' ? '0; 0.68; 1' : '0; 0.72; 1'))
const pulseOpacityTimes = computed(() =>
  props.pulseMode === 'symmetric' ? '0; 0.06; 0.60; 0.68; 1' : '0; 0.05; 0.66; 0.72; 1',
)

/**
 * DataV-inspired feathered photon pulse path(s) along the exact bottom contour:
 * - pulseMode="single": 1 calm pale tapered comet gliding left -> right
 * - pulseMode="symmetric": 1 mirrored pair converging gently from both outer wings -> center core
 */
const activePulsePaths = computed<string[]>(() => {
  if (!pulseEnabled.value) return []
  const g = geom.value

  if (isWingTech.value) {
    const stepX = props.variant === 'cyber-turbine' ? 42 : props.variant === 'radar-horizon' ? 32 : 38
    const podEdge = props.variant === 'radar-horizon' ? 8 : props.variant === 'telemetry-circuit' ? 10 : 14
    const yOut = g.wingOuterBot + 3
    const yIn = g.wingBot + 4
    const x1 = Math.round(g.L * 0.42)
    const x2 = Math.round(g.L * 0.48)
    if (props.pulseMode === 'symmetric') {
      return [
        `M 14 ${yOut} L ${x1} ${yOut} L ${x2} ${yIn} L ${g.L - stepX} ${yIn} L ${g.L - podEdge} ${g.podY} L ${g.cx} ${g.podY}`,
        `M ${g.W - 14} ${yOut} L ${g.W - x1} ${yOut} L ${g.W - x2} ${yIn} L ${g.R + stepX} ${yIn} L ${g.R + podEdge} ${g.podY} L ${g.cx} ${g.podY}`,
      ]
    }
    return [
      `M 14 ${yOut} L ${x1} ${yOut} L ${x2} ${yIn} L ${g.L - stepX} ${yIn} L ${g.L - podEdge} ${g.podY} L ${g.R + podEdge} ${g.podY} L ${g.R + stepX} ${yIn} L ${g.W - x2} ${yIn} L ${g.W - x1} ${yOut} L ${g.W - 14} ${yOut}`,
    ]
  }

  if (isCentered.value) {
    if (props.pulseMode === 'symmetric') {
      return [
        `M 14 ${g.railY} L ${g.L - 30} ${g.railY} L ${g.L - 12} ${g.floorY} L ${g.cx} ${g.floorY}`,
        `M ${g.W - 14} ${g.railY} L ${g.R + 30} ${g.railY} L ${g.R + 12} ${g.floorY} L ${g.cx} ${g.floorY}`,
      ]
    }
    return [
      `M 14 ${g.railY} L ${g.L - 30} ${g.railY} L ${g.L - 12} ${g.floorY} L ${g.R + 12} ${g.floorY} L ${g.R + 30} ${g.railY} L ${g.W - 14} ${g.railY}`,
    ]
  }

  // Left-anchored / 3-bay bridge variants
  if (props.pulseMode === 'symmetric') {
    return [
      `M 14 ${g.floorY} L ${g.cx} ${g.floorY}`,
      `M ${g.W - 14} ${g.floorY} L ${g.cx} ${g.floorY}`,
    ]
  }
  return [`M 14 ${g.floorY} L ${g.W - 14} ${g.floorY}`]
})

const pulseAnimKey = computed(() => `${props.variant}-${props.pulseMode}-${geom.value.W}-${geom.value.podY}`)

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
      `twin-header--fx-${fx}`,
      {
        'twin-header--centered': isCentered,
        'twin-header--wing-tech': isWingTech,
        'twin-header--overhang': hasOverhang,
        'twin-header--fx-lit': fxLit,
        'twin-header--fx-full': fxFull,
        'twin-header--left-split': !isCentered,
        'twin-header--compact': compact,
        'twin-header--animated': animated,
      },
    ]"
    :data-header-variant="variant"
    :data-header-fx="fx"
    :data-header-pulse="pulseMode"
    role="banner"
  >
    <!-- =========================================================================
         UNIFIED 1:1 PIXEL-EXACT MONOLITHIC 3D HUD SVG ARCHITECTURE
         Extended vertical canvas (H + 46px, pointer-events: none) hosts the
         suspended center bridge overhang pod + real downward ambient light spill!
         ========================================================================= -->
    <svg
      class="twin-header__canvas"
      :viewBox="`0 0 ${geom.W} ${geom.svgH}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="ids.hullBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.92" />
        </linearGradient>

        <linearGradient :id="ids.metal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.99" />
          <stop offset="46%" style="stop-color: var(--twin-color-panel); stop-opacity: 0.97" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.99" />
        </linearGradient>

        <!-- Brushed 3D machined steel bevel gradient (top highlight -> mid steel -> deep shadow) -->
        <linearGradient :id="ids.steelBevel" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.44" />
          <stop offset="15%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.98" />
          <stop offset="56%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.99" />
        </linearGradient>

        <!-- Perspective-faded metallic wing trays (brighter near center shoulder, deeper outward) -->
        <linearGradient :id="ids.wingTrayL" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.68" />
          <stop offset="55%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.86" />
          <stop offset="100%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.94" />
        </linearGradient>

        <linearGradient :id="ids.wingTrayR" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.68" />
          <stop offset="55%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.86" />
          <stop offset="100%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.94" />
        </linearGradient>

        <!-- Perspective-faded wing rim borders -->
        <linearGradient :id="ids.wingRimL" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.22" />
          <stop offset="62%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.48" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.9" />
        </linearGradient>

        <linearGradient :id="ids.wingRimR" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.22" />
          <stop offset="62%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.48" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.9" />
        </linearGradient>

        <linearGradient :id="ids.pillar" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 1" />
          <stop offset="50%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.98" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>

        <!-- Tier-3 secondary cobalt-primary atmospheric depth inside central pod -->
        <radialGradient :id="ids.cobaltDepth" cx="50%" cy="22%" r="76%">
          <stop offset="0%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.2" />
          <stop offset="65%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.06" />
          <stop offset="100%" style="stop-color: var(--twin-color-primary); stop-opacity: 0" />
        </radialGradient>

        <!-- Seamless polygon-clipped volumetric core aura -->
        <radialGradient :id="ids.coreGlow" cx="50%" cy="100%" r="62%" fx="50%" fy="98%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.34" />
          <stop offset="46%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.12" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <!-- Rich 3-tier bottom-up reactor radiance inside overhanging center pod -->
        <radialGradient :id="ids.coreBloom" cx="50%" cy="100%" r="72%" fx="50%" fy="98%">
          <stop offset="0%" style="stop-color: var(--hdr-hot-core); stop-opacity: 0.36" />
          <stop offset="22%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.44" />
          <stop offset="56%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.16" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <!-- Downward Ambient Light Pool cast BELOW the header onto the 3D scene / grid -->
        <radialGradient :id="ids.ambientSpill" cx="50%" cy="22%" r="64%" fx="50%" fy="15%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: var(--hdr-spill-peak)" />
          <stop offset="38%" style="stop-color: var(--twin-color-primary); stop-opacity: var(--hdr-spill-mid)" />
          <stop offset="76%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.04" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <radialGradient :id="ids.hotSpill" cx="50%" cy="24%" r="58%">
          <stop offset="0%" style="stop-color: var(--hdr-hot-core); stop-opacity: var(--hdr-hot-spill)" />
          <stop offset="45%" style="stop-color: var(--twin-color-accent); stop-opacity: var(--hdr-spill-peak)" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>

        <!-- Soft luminous sheen at symmetrical shoulder joints -->
        <radialGradient :id="ids.jointGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.46" />
          <stop offset="55%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.14" />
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
          <stop offset="18%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.9" />
          <stop offset="50%" style="stop-color: var(--hdr-hot-core); stop-opacity: 1" />
          <stop offset="82%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.9" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </linearGradient>

        <linearGradient :id="ids.railL" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.1" />
          <stop offset="52%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.56" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.98" />
        </linearGradient>

        <linearGradient :id="ids.railR" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.1" />
          <stop offset="52%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.56" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.98" />
        </linearGradient>

        <linearGradient :id="ids.barGrad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.25" />
          <stop offset="65%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.88" />
          <stop offset="100%" style="stop-color: var(--twin-color-highlight); stop-opacity: 1" />
        </linearGradient>

        <!-- Diagonal cockpit glass sheen gradient (clipped inside central pod) -->
        <linearGradient :id="ids.sheenGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color: var(--hdr-hot-core); stop-opacity: 0" />
          <stop offset="45%" style="stop-color: var(--hdr-hot-core); stop-opacity: 0.13" />
          <stop offset="55%" style="stop-color: var(--twin-color-highlight); stop-opacity: 0.18" />
          <stop offset="100%" style="stop-color: var(--hdr-hot-core); stop-opacity: 0" />
        </linearGradient>

        <pattern :id="ids.gridPat" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.85" fill="var(--twin-color-highlight)" fill-opacity="0.15" />
        </pattern>

        <pattern :id="ids.techGrid" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M 14 0 L 0 0 0 14" fill="none" stroke="var(--twin-color-highlight)" stroke-opacity="0.08" stroke-width="0.8" />
        </pattern>

        <!-- Delicate honeycomb hex mesh for tapered wings -->
        <pattern :id="ids.hexPat" width="18" height="15.6" patternUnits="userSpaceOnUse">
          <path
            d="M 4.5 0 L 13.5 0 L 18 7.8 L 13.5 15.6 L 4.5 15.6 L 0 7.8 Z"
            fill="none"
            stroke="var(--twin-color-highlight)"
            stroke-opacity="0.1"
            stroke-width="0.7"
          />
        </pattern>

        <!-- Perspective fade masks so hex texture glows near center shoulders and dissolves outward -->
        <linearGradient :id="ids.wingMaskGradL" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="white" stop-opacity="0.06" />
          <stop offset="55%" stop-color="white" stop-opacity="0.45" />
          <stop offset="100%" stop-color="white" stop-opacity="1" />
        </linearGradient>
        <linearGradient :id="ids.wingMaskGradR" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="white" stop-opacity="0.06" />
          <stop offset="55%" stop-color="white" stop-opacity="0.45" />
          <stop offset="100%" stop-color="white" stop-opacity="1" />
        </linearGradient>
        <mask :id="ids.wingMaskL">
          <rect x="0" y="0" :width="geom.cx" :height="geom.H" :fill="`url(#${ids.wingMaskGradL})`" />
        </mask>
        <mask :id="ids.wingMaskR">
          <rect :x="geom.cx" y="0" :width="geom.cx + 2" :height="geom.H" :fill="`url(#${ids.wingMaskGradR})`" />
        </mask>

        <clipPath v-if="podClipPoints" :id="ids.podClip">
          <polygon :points="podClipPoints" />
        </clipPath>

        <!-- DataV-inspired 5-Tier Feathered Tapered Photon Comet Gradients & Animated SVG Masks -->
        <linearGradient :id="ids.pulseGradFade" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
          <stop offset="32%" stop-color="#ffffff" stop-opacity="0.32" />
          <stop offset="68%" stop-color="#ffffff" stop-opacity="0.78" />
          <stop offset="92%" stop-color="#ffffff" stop-opacity="1" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </linearGradient>

        <!-- Airy pale-ice teardrop head gradient (broad soft nose tapering smoothly into the wake) -->
        <radialGradient :id="ids.pulseOrbGrad" cx="72%" cy="50%" r="54%" fx="78%" fy="50%">
          <stop offset="0%" style="stop-color: var(--hdr-pulse-pale); stop-opacity: 0.92" />
          <stop offset="46%" style="stop-color: var(--hdr-pulse-tint); stop-opacity: 0.58" />
          <stop offset="82%" style="stop-color: var(--hdr-pulse-tail); stop-opacity: 0.16" />
          <stop offset="100%" style="stop-color: var(--hdr-pulse-tail); stop-opacity: 0" />
        </radialGradient>

        <template v-for="(p, idx) in activePulsePaths" :key="`${pulseAnimKey}-def-${idx}`">
          <path :id="`${ids.pulsePath}-${idx}`" :d="p" />
          <!-- Mask 1: Broad energy shoulder right behind the nose (46px) -->
          <mask :id="`${ids.pulseMaskHead}-${idx}`" maskUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.svgH">
            <g>
              <rect x="-48" y="-36" width="56" height="72" :fill="`url(#${ids.pulseGradFade})`" />
              <animateMotion :dur="pulseDur" keyPoints="0;1;1" :keyTimes="pulseKeyTimes" calcMode="linear" rotate="auto" repeatCount="indefinite">
                <mpath :href="`#${ids.pulsePath}-${idx}`" />
              </animateMotion>
              <animate attributeName="opacity" values="0;1;1;0;0" :keyTimes="pulseOpacityTimes" :dur="pulseDur" repeatCount="indefinite" />
            </g>
          </mask>
          <!-- Mask 2: Upper tapered plasma body (96px) -->
          <mask :id="`${ids.pulseMaskBody}-${idx}`" maskUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.svgH">
            <g>
              <rect x="-98" y="-36" width="106" height="72" :fill="`url(#${ids.pulseGradFade})`" />
              <animateMotion :dur="pulseDur" keyPoints="0;1;1" :keyTimes="pulseKeyTimes" calcMode="linear" rotate="auto" repeatCount="indefinite">
                <mpath :href="`#${ids.pulsePath}-${idx}`" />
              </animateMotion>
              <animate attributeName="opacity" values="0;1;1;0;0" :keyTimes="pulseOpacityTimes" :dur="pulseDur" repeatCount="indefinite" />
            </g>
          </mask>
          <!-- Mask 3: Slender mid-tail taper (154px) -->
          <mask :id="`${ids.pulseMaskMid}-${idx}`" maskUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.svgH">
            <g>
              <rect x="-156" y="-36" width="164" height="72" :fill="`url(#${ids.pulseGradFade})`" />
              <animateMotion :dur="pulseDur" keyPoints="0;1;1" :keyTimes="pulseKeyTimes" calcMode="linear" rotate="auto" repeatCount="indefinite">
                <mpath :href="`#${ids.pulsePath}-${idx}`" />
              </animateMotion>
              <animate attributeName="opacity" values="0;1;1;0;0" :keyTimes="pulseOpacityTimes" :dur="pulseDur" repeatCount="indefinite" />
            </g>
          </mask>
          <!-- Mask 4: Long needle-fine wispy plasma wake (224px) -->
          <mask :id="`${ids.pulseMaskTail}-${idx}`" maskUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.svgH">
            <g>
              <rect x="-226" y="-36" width="234" height="72" :fill="`url(#${ids.pulseGradFade})`" />
              <animateMotion :dur="pulseDur" keyPoints="0;1;1" :keyTimes="pulseKeyTimes" calcMode="linear" rotate="auto" repeatCount="indefinite">
                <mpath :href="`#${ids.pulsePath}-${idx}`" />
              </animateMotion>
              <animate attributeName="opacity" values="0;1;1;0;0" :keyTimes="pulseOpacityTimes" :dur="pulseDur" repeatCount="indefinite" />
            </g>
          </mask>
        </template>

        <filter :id="ids.softGlow" filterUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.svgH">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <filter :id="ids.wideGlow" filterUnits="userSpaceOnUse" x="0" y="0" :width="geom.W" :height="geom.svgH">
          <feGaussianBlur stdDeviation="5.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- =========================================================
           H-10: CROWN WING DECK — Sculpted Overhang Pod + 3-Layer Tapered Wings
           100% Mirror-Symmetrical (xLeft + xRight === W strictly!)
           ========================================================= -->
      <g v-if="variant === 'wing-armada'">
        <!-- Soft architectural elevation drop shadow under suspended center pod -->
        <polygon
          v-if="hasOverhang"
          :points="`${geom.L - 36},${geom.podMidY + 5} ${geom.R + 36},${geom.podMidY + 5} ${geom.R + 15},${geom.podY + 6} ${geom.L - 15},${geom.podY + 6}`"
          fill="var(--hdr-drop-shadow)"
          :filter="`url(#${ids.wideGlow})`"
        />

        <!-- Full-width tapered stepped backdrop hull (slimmer outer wings + protruding center bridge!) -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.wingOuterBot + 2} ${geom.W - 22},${geom.wingOuterBot + 6} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 6} ${geom.R + 38},${geom.wingBot + 6} ${geom.R + 14},${geom.podY + 2} ${geom.L - 14},${geom.podY + 2} ${geom.L - 38},${geom.wingBot + 6} ${Math.round(geom.L * 0.48)},${geom.wingBot + 6} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6} 22,${geom.wingOuterBot + 6} 0,${geom.wingOuterBot + 2}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- 3-Layer Symmetrical Tapered Perspective Wing Decks (100% Exact Mirrors) -->
        <g v-if="geom.L > 96">
          <!-- Left Tapered Wing Deck + Masked Hex Texture -->
          <polygon
            :points="`12,${geom.wingOuterTop} ${geom.L - 58},${geom.wingTop} ${geom.L - 36},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 20,${geom.wingOuterBot} 12,${geom.wingOuterBot - 7}`"
            :fill="`url(#${ids.wingTrayL})`"
            :stroke="`url(#${ids.wingRimL})`"
            stroke-width="1.15"
          />
          <polygon
            :points="`12,${geom.wingOuterTop} ${geom.L - 58},${geom.wingTop} ${geom.L - 36},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 20,${geom.wingOuterBot} 12,${geom.wingOuterBot - 7}`"
            :fill="`url(#${ids.hexPat})`"
            :mask="`url(#${ids.wingMaskL})`"
          />
          <!-- CNC double-bevel top bright highlight + bottom dark undercut -->
          <line :x1="14" :y1="geom.wingOuterTop + 0.8" :x2="geom.L - 59" :y2="geom.wingTop + 0.8" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <line :x1="22" :y1="geom.wingOuterBot + 1.2" :x2="Math.round(geom.L * 0.4)" :y2="geom.wingOuterBot + 1.2" stroke="var(--hdr-bevel-dark)" stroke-width="1.5" />
          <!-- Left outer metallic corner bracket -->
          <polyline
            :points="`12,${geom.wingOuterTop + 12} 12,${geom.wingOuterTop} 32,${geom.wingOuterTop}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.72"
            stroke-width="1.5"
          />
          <polyline
            :points="`12,${geom.wingOuterBot - 11} 12,${geom.wingOuterBot - 7} 20,${geom.wingOuterBot} 44,${geom.wingOuterBot}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.45"
            stroke-width="1.3"
          />

          <!-- Right Tapered Wing Deck + Masked Hex Texture (100% Exact Mirror) -->
          <polygon
            :points="`${geom.W - 12},${geom.wingOuterTop} ${geom.R + 58},${geom.wingTop} ${geom.R + 36},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 20},${geom.wingOuterBot} ${geom.W - 12},${geom.wingOuterBot - 7}`"
            :fill="`url(#${ids.wingTrayR})`"
            :stroke="`url(#${ids.wingRimR})`"
            stroke-width="1.15"
          />
          <polygon
            :points="`${geom.W - 12},${geom.wingOuterTop} ${geom.R + 58},${geom.wingTop} ${geom.R + 36},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 20},${geom.wingOuterBot} ${geom.W - 12},${geom.wingOuterBot - 7}`"
            :fill="`url(#${ids.hexPat})`"
            :mask="`url(#${ids.wingMaskR})`"
          />
          <line :x1="geom.W - 14" :y1="geom.wingOuterTop + 0.8" :x2="geom.R + 59" :y2="geom.wingTop + 0.8" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <line :x1="geom.W - 22" :y1="geom.wingOuterBot + 1.2" :x2="geom.W - Math.round(geom.L * 0.4)" :y2="geom.wingOuterBot + 1.2" stroke="var(--hdr-bevel-dark)" stroke-width="1.5" />
          <polyline
            :points="`${geom.W - 12},${geom.wingOuterTop + 12} ${geom.W - 12},${geom.wingOuterTop} ${geom.W - 32},${geom.wingOuterTop}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.72"
            stroke-width="1.5"
          />
          <polyline
            :points="`${geom.W - 12},${geom.wingOuterBot - 11} ${geom.W - 12},${geom.wingOuterBot - 7} ${geom.W - 20},${geom.wingOuterBot} ${geom.W - 44},${geom.wingOuterBot}`"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.45"
            stroke-width="1.3"
          />

          <!-- Symmetrical 3D Angled Wing-Root Shoulder Buttresses (Dual-Bevel Steel Joints) -->
          <polygon
            :points="`${geom.L - 54},${geom.wingTop} ${geom.L - 36},${geom.wingTop} ${geom.L - 14},${geom.podY - 1} ${geom.L - 32},${geom.podY - 1}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.15"
          />
          <line :x1="geom.L - 53" :y1="geom.wingTop + 0.8" :x2="geom.L - 37" :y2="geom.wingTop + 0.8" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />
          <polygon
            :points="`${geom.R + 54},${geom.wingTop} ${geom.R + 36},${geom.wingTop} ${geom.R + 14},${geom.podY - 1} ${geom.R + 32},${geom.podY - 1}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.15"
          />
          <line :x1="geom.R + 53" :y1="geom.wingTop + 0.8" :x2="geom.R + 37" :y2="geom.wingTop + 0.8" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />

          <!-- Soft luminous shoulder joint blooms -->
          <ellipse :cx="geom.L - 28" :cy="geom.podMidY + 4" rx="30" ry="20" :fill="`url(#${ids.jointGlow})`" />
          <ellipse :cx="geom.R + 28" :cy="geom.podMidY + 4" rx="30" ry="20" :fill="`url(#${ids.jointGlow})`" />

          <!-- Glowing inner diagonal seams interlocking wings into suspended central pod -->
          <line
            :x1="geom.L - 54"
            :y1="geom.wingTop"
            :x2="geom.L - 32"
            :y2="geom.podY - 1"
            stroke="var(--twin-color-accent)"
            stroke-width="1.8"
            stroke-opacity="0.86"
            :filter="`url(#${ids.softGlow})`"
          />
          <line
            :x1="geom.R + 54"
            :y1="geom.wingTop"
            :x2="geom.R + 32"
            :y2="geom.podY - 1"
            stroke="var(--twin-color-accent)"
            stroke-width="1.8"
            stroke-opacity="0.86"
            :filter="`url(#${ids.softGlow})`"
          />

          <!-- Symmetrical Lower Outer Wing Slit Arrays (5 mirrored glowing slits on each side!) -->
          <g v-for="i in 5" :key="`h10-slit-${i}`">
            <polygon
              :points="`${geom.L - 44 - i * 9},${geom.wingBot + 2} ${geom.L - 39 - i * 9},${geom.wingBot + 2} ${geom.L - 35 - i * 9},${geom.wingBot + 8} ${geom.L - 40 - i * 9},${geom.wingBot + 8}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.84 - (i - 1) * 0.14).toFixed(2)"
            />
            <polygon
              :points="`${geom.R + 44 + i * 9},${geom.wingBot + 2} ${geom.R + 39 + i * 9},${geom.wingBot + 2} ${geom.R + 35 + i * 9},${geom.wingBot + 8} ${geom.R + 40 + i * 9},${geom.wingBot + 8}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.84 - (i - 1) * 0.14).toFixed(2)"
            />
          </g>
        </g>

        <!-- Raised Stepped Metallic Crown Cap at Top Center -->
        <polygon
          :points="`${geom.cx - 66},${geom.topY + 2} ${geom.cx - 56},1.5 ${geom.cx + 56},1.5 ${geom.cx + 66},${geom.topY + 2}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.15"
        />
        <line :x1="geom.cx - 52" y1="2" :x2="geom.cx + 52" y2="2" stroke="var(--hdr-rim-hi)" stroke-width="1.1" />
        <g fill="var(--twin-color-accent)">
          <rect :x="geom.cx - 13" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.58" />
          <rect :x="geom.cx - 7" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.85" />
          <rect :x="geom.cx - 1.1" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="1" />
          <rect :x="geom.cx + 4.8" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.85" />
          <rect :x="geom.cx + 10.8" y="3.2" width="2.2" height="3.2" rx="0.4" fill-opacity="0.58" />
        </g>

        <!-- ONE Unified Suspended Central Hexagonal Pod (Protrudes Downward + 3-Tier Radiance!) -->
        <polygon
          :points="`${geom.L - 18},${geom.topY + 2} ${geom.R + 18},${geom.topY + 2} ${geom.R + 38},${geom.podMidY} ${geom.R + 14},${geom.podY - 1} ${geom.L - 14},${geom.podY - 1} ${geom.L - 38},${geom.podMidY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 18},${geom.topY + 2} ${geom.R + 18},${geom.topY + 2} ${geom.R + 38},${geom.podMidY} ${geom.R + 14},${geom.podY - 1} ${geom.L - 14},${geom.podY - 1} ${geom.L - 38},${geom.podMidY}`"
          :fill="`url(#${ids.cobaltDepth})`"
        />
        <polygon
          class="twin-header__core-bloom"
          :points="`${geom.L - 18},${geom.topY + 2} ${geom.R + 18},${geom.topY + 2} ${geom.R + 38},${geom.podMidY} ${geom.R + 14},${geom.podY - 1} ${geom.L - 14},${geom.podY - 1} ${geom.L - 38},${geom.podMidY}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <!-- Recessed CNC inner chamfer bevel -->
        <polygon
          :points="`${geom.L - 11},${geom.topY + 7} ${geom.R + 11},${geom.topY + 7} ${geom.R + 28},${geom.podMidY} ${geom.R + 8},${geom.podY - 6} ${geom.L - 8},${geom.podY - 6} ${geom.L - 28},${geom.podMidY}`"
          fill="none"
          stroke="rgba(var(--twin-color-accent-rgb), 0.3)"
          stroke-width="1"
        />
        <line :x1="geom.L - 16" :y1="geom.topY + 3.2" :x2="geom.R + 16" :y2="geom.topY + 3.2" stroke="var(--hdr-rim-hi)" stroke-width="1" />
        <polygon
          :points="`${geom.L - 18},${geom.topY + 2} ${geom.R + 18},${geom.topY + 2} ${geom.R + 38},${geom.podMidY} ${geom.R + 14},${geom.podY - 1} ${geom.L - 14},${geom.podY - 1} ${geom.L - 38},${geom.podMidY}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.86"
          stroke-width="1.55"
        />

        <!-- Continuous Symmetrical Lower Architectural Conduits (Stepped Outer -> Pod Floor) -->
        <polyline
          :points="`14,${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.L - 38},${geom.wingBot + 4} ${geom.L - 14},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.65"
        />
        <polyline
          :points="`${geom.W - 14},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.R + 38},${geom.wingBot + 4} ${geom.R + 14},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.65"
        />

        <!-- 3-Tier Bottom Energy Spine (Wide Atmospheric Halo + White-Hot Core) -->
        <line
          :x1="geom.L - 12"
          :y1="geom.podY"
          :x2="geom.R + 12"
          :y2="geom.podY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="6.5"
          stroke-opacity="0.52"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 12"
          :y1="geom.podY - 0.5"
          :x2="geom.R + 12"
          :y2="geom.podY - 0.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-11: DUAL WING BLADES — Suspended V-Shield + Tapered Steel Wing Blades + Thrusters
           100% Mirror-Symmetrical
           ========================================================= -->
      <g v-else-if="variant === 'telemetry-circuit'">
        <!-- Soft drop shadow under suspended V-shield -->
        <polygon
          v-if="hasOverhang"
          :points="`${geom.L - 30},${geom.wingBot} ${geom.R + 30},${geom.wingBot} ${geom.R + 12},${geom.podY + 6} ${geom.L - 12},${geom.podY + 6}`"
          fill="var(--hdr-drop-shadow)"
          :filter="`url(#${ids.wideGlow})`"
        />

        <!-- Full-width tapered backdrop hull -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.wingOuterBot + 2} ${geom.W - 18},${geom.wingOuterBot + 6} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 5} ${geom.R + 36},${geom.wingBot + 5} ${geom.R + 10},${geom.podY + 2} ${geom.L - 10},${geom.podY + 2} ${geom.L - 36},${geom.wingBot + 5} ${Math.round(geom.L * 0.48)},${geom.wingBot + 5} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6} 18,${geom.wingOuterBot + 6} 0,${geom.wingOuterBot + 2}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- Symmetrical Twin Tapered Swept Wing Decks with Thick Machined Steel Blades -->
        <g v-if="geom.L > 104">
          <!-- Left Tapered Wing Deck -->
          <polygon
            :points="`10,${geom.wingOuterTop} ${geom.L - 64},${geom.wingTop} ${geom.L - 40},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 18,${geom.wingOuterBot} 10,${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.wingTrayL})`"
            :stroke="`url(#${ids.wingRimL})`"
            stroke-width="1.15"
          />
          <polygon
            :points="`10,${geom.wingOuterTop} ${geom.L - 64},${geom.wingTop} ${geom.L - 40},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 18,${geom.wingOuterBot} 10,${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.hexPat})`"
            :mask="`url(#${ids.wingMaskL})`"
          />
          <!-- Left Thick Brushed-Steel Upper Wing Blade (Tapered Outward!) -->
          <polygon
            :points="`10,${geom.wingOuterTop - 2} ${geom.L - 60},${geom.wingTop - 3} ${geom.L - 56},${geom.wingTop + 3} 10,${geom.wingOuterTop + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />
          <line :x1="12" :y1="geom.wingOuterTop - 1.5" :x2="geom.L - 62" :y2="geom.wingTop - 2.3" stroke="var(--hdr-rim-hi)" stroke-width="1.1" />
          <line :x1="geom.L - 64" :y1="geom.wingTop" :x2="geom.L - 40" :y2="geom.wingBot" stroke="var(--twin-color-accent)" stroke-width="1.75" stroke-opacity="0.88" />

          <!-- Right Tapered Wing Deck (Exact Mirror) -->
          <polygon
            :points="`${geom.W - 10},${geom.wingOuterTop} ${geom.R + 64},${geom.wingTop} ${geom.R + 40},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 18},${geom.wingOuterBot} ${geom.W - 10},${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.wingTrayR})`"
            :stroke="`url(#${ids.wingRimR})`"
            stroke-width="1.15"
          />
          <polygon
            :points="`${geom.W - 10},${geom.wingOuterTop} ${geom.R + 64},${geom.wingTop} ${geom.R + 40},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 18},${geom.wingOuterBot} ${geom.W - 10},${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.hexPat})`"
            :mask="`url(#${ids.wingMaskR})`"
          />
          <polygon
            :points="`${geom.W - 10},${geom.wingOuterTop - 2} ${geom.R + 60},${geom.wingTop - 3} ${geom.R + 56},${geom.wingTop + 3} ${geom.W - 10},${geom.wingOuterTop + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />
          <line :x1="geom.W - 12" :y1="geom.wingOuterTop - 1.5" :x2="geom.R + 62" :y2="geom.wingTop - 2.3" stroke="var(--hdr-rim-hi)" stroke-width="1.1" />
          <line :x1="geom.R + 64" :y1="geom.wingTop" :x2="geom.R + 40" :y2="geom.wingBot" stroke="var(--twin-color-accent)" stroke-width="1.75" stroke-opacity="0.88" />

          <!-- Symmetrical 4 Bold Diagonal Thruster Louver Blades (100% In-Phase Mirror!) -->
          <g class="twin-header__thrusters">
            <polygon
              v-for="i in 4"
              :key="`h11-thl-${i}`"
              :points="`${geom.L - 58 + (i - 1) * 7},${geom.wingTop + 4} ${geom.L - 53.5 + (i - 1) * 7},${geom.wingTop + 4} ${geom.L - 37.5 + (i - 1) * 7},${geom.wingBot - 3} ${geom.L - 42 + (i - 1) * 7},${geom.wingBot - 3}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.36 + i * 0.16).toFixed(2)"
            />
          </g>
          <g class="twin-header__thrusters">
            <polygon
              v-for="i in 4"
              :key="`h11-thr-${i}`"
              :points="`${geom.R + 58 - (i - 1) * 7},${geom.wingTop + 4} ${geom.R + 53.5 - (i - 1) * 7},${geom.wingTop + 4} ${geom.R + 37.5 - (i - 1) * 7},${geom.wingBot - 3} ${geom.R + 42 - (i - 1) * 7},${geom.wingBot - 3}`"
              fill="var(--twin-color-accent)"
              :fill-opacity="(0.36 + i * 0.16).toFixed(2)"
            />
          </g>

          <!-- Symmetrical Segmented Under-Wing Light Bars -->
          <g>
            <rect :x="geom.L - 68" :y="geom.wingBot + 3" width="26" height="2.5" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.92" />
            <rect :x="geom.L - 94" :y="geom.wingBot + 3" width="20" height="2.5" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.7" />
            <rect :x="geom.L - 116" :y="geom.wingBot + 3" width="16" height="2.5" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.5" />
            <rect :x="geom.L - 134" :y="geom.wingBot + 3" width="12" height="2.5" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.34" />
            <rect :x="geom.L - 148" :y="geom.wingBot + 3" width="8" height="2.5" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.22" />

            <rect :x="geom.R + 42" :y="geom.wingBot + 3" width="26" height="2.5" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.92" />
            <rect :x="geom.R + 74" :y="geom.wingBot + 3" width="20" height="2.5" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.7" />
            <rect :x="geom.R + 100" :y="geom.wingBot + 3" width="16" height="2.5" rx="0.6" fill="var(--twin-color-accent)" fill-opacity="0.5" />
            <rect :x="geom.R + 122" :y="geom.wingBot + 3" width="12" height="2.5" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.34" />
            <rect :x="geom.R + 140" :y="geom.wingBot + 3" width="8" height="2.5" rx="0.6" fill="var(--twin-color-highlight)" fill-opacity="0.22" />
          </g>
        </g>

        <!-- Wide V-Tapered Suspended Central Trapezoid Shield -->
        <polygon
          :points="`${geom.L - 32},${geom.topY} ${geom.R + 32},${geom.topY} ${geom.R + 10},${geom.podY - 1} ${geom.L - 10},${geom.podY - 1}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 32},${geom.topY} ${geom.R + 32},${geom.topY} ${geom.R + 10},${geom.podY - 1} ${geom.L - 10},${geom.podY - 1}`"
          :fill="`url(#${ids.cobaltDepth})`"
        />
        <polygon
          class="twin-header__core-bloom"
          :points="`${geom.L - 32},${geom.topY} ${geom.R + 32},${geom.topY} ${geom.R + 10},${geom.podY - 1} ${geom.L - 10},${geom.podY - 1}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <polygon
          :points="`${geom.L - 22},${geom.topY + 5} ${geom.R + 22},${geom.topY + 5} ${geom.R + 4},${geom.podY - 6} ${geom.L - 4},${geom.podY - 6}`"
          fill="none"
          stroke="rgba(var(--twin-color-accent-rgb), 0.28)"
          stroke-width="1"
        />
        <line :x1="geom.L - 30" :y1="geom.topY + 1.2" :x2="geom.R + 30" :y2="geom.topY + 1.2" stroke="var(--hdr-rim-hi)" stroke-width="1" />
        <polygon
          :points="`${geom.L - 32},${geom.topY} ${geom.R + 32},${geom.topY} ${geom.R + 10},${geom.podY - 1} ${geom.L - 10},${geom.podY - 1}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.86"
          stroke-width="1.55"
        />
        <!-- Sleek metallic top-center notch -->
        <polygon
          :points="`${geom.cx - 50},${geom.topY} ${geom.cx - 43},1.5 ${geom.cx + 43},1.5 ${geom.cx + 50},${geom.topY}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1"
        />

        <!-- Continuous Symmetrical Lower Rails + Wide Floor Bloom -->
        <polyline
          :points="`14,${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.L - 38},${geom.wingBot + 4} ${geom.L - 10},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.55"
        />
        <polyline
          :points="`${geom.W - 14},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.R + 38},${geom.wingBot + 4} ${geom.R + 10},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.55"
        />
        <line
          :x1="geom.L - 10"
          :y1="geom.podY"
          :x2="geom.R + 10"
          :y2="geom.podY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="6.5"
          stroke-opacity="0.52"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 10"
          :y1="geom.podY - 0.5"
          :x2="geom.R + 10"
          :y2="geom.podY - 0.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-12: COMMAND WING CONSOLE — Suspended Riveted Steel C-Clamps + Tapered Grid Trays
           100% Mirror-Symmetrical
           ========================================================= -->
      <g v-else-if="variant === 'radar-horizon'">
        <!-- Soft architectural drop shadow under clamped center pod -->
        <polygon
          v-if="hasOverhang"
          :points="`${geom.L - 32},${geom.wingBot} ${geom.R + 32},${geom.wingBot} ${geom.R + 30},${geom.podY + 7} ${geom.L - 30},${geom.podY + 7}`"
          fill="var(--hdr-drop-shadow)"
          :filter="`url(#${ids.wideGlow})`"
        />

        <!-- Stepped armored steel hull (tapered wings + suspended heavy center deck!) -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.wingOuterBot + 5} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 5} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 6} ${geom.R + 34},${geom.wingBot + 6} ${geom.R + 28},${geom.podY + 2} ${geom.L - 28},${geom.podY + 2} ${geom.L - 34},${geom.wingBot + 6} ${Math.round(geom.L * 0.48)},${geom.wingBot + 6} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 5} 0,${geom.wingOuterBot + 5}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />

        <!-- Symmetrical Tapered Recessed Command Trays with Engineering Micro-Grid -->
        <g v-if="geom.L > 96">
          <!-- Left Command Tray -->
          <polygon
            :points="`12,${geom.wingOuterTop} ${geom.L - 44},${geom.wingTop} ${geom.L - 32},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 18,${geom.wingOuterBot} 12,${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.wingTrayL})`"
          />
          <polygon
            :points="`12,${geom.wingOuterTop} ${geom.L - 44},${geom.wingTop} ${geom.L - 32},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 18,${geom.wingOuterBot} 12,${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.techGrid})`"
            :stroke="`url(#${ids.wingRimL})`"
            stroke-width="1.2"
          />
          <line :x1="14" :y1="geom.wingOuterTop + 0.8" :x2="geom.L - 45" :y2="geom.wingTop + 0.8" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <polygon
            :points="`0,${geom.wingOuterTop - 2} 10,${geom.wingOuterTop - 2} 10,${geom.wingOuterBot + 2} 0,${geom.wingOuterBot + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />

          <!-- Right Command Tray (Exact Mirror) -->
          <polygon
            :points="`${geom.W - 12},${geom.wingOuterTop} ${geom.R + 44},${geom.wingTop} ${geom.R + 32},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 18},${geom.wingOuterBot} ${geom.W - 12},${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.wingTrayR})`"
          />
          <polygon
            :points="`${geom.W - 12},${geom.wingOuterTop} ${geom.R + 44},${geom.wingTop} ${geom.R + 32},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 18},${geom.wingOuterBot} ${geom.W - 12},${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.techGrid})`"
            :stroke="`url(#${ids.wingRimR})`"
            stroke-width="1.2"
          />
          <line :x1="geom.W - 14" :y1="geom.wingOuterTop + 0.8" :x2="geom.R + 45" :y2="geom.wingTop + 0.8" stroke="var(--hdr-rim-hi)" stroke-width="1" />
          <polygon
            :points="`${geom.W},${geom.wingOuterTop - 2} ${geom.W - 10},${geom.wingOuterTop - 2} ${geom.W - 10},${geom.wingOuterBot + 2} ${geom.W},${geom.wingOuterBot + 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-subtle)"
            stroke-width="1"
          />

          <!-- Symmetrical Diagonal Cooling Louver Vents Along Lower Outer Ledges -->
          <g v-for="i in 5" :key="`h12-vent-${i}`">
            <polygon
              :points="`${geom.L - 40 - i * 8},${geom.wingBot + 2} ${geom.L - 36 - i * 8},${geom.wingBot + 2} ${geom.L - 33 - i * 8},${geom.wingBot + 8} ${geom.L - 37 - i * 8},${geom.wingBot + 8}`"
              fill="var(--twin-color-highlight)"
              :fill-opacity="(0.64 - (i - 1) * 0.09).toFixed(2)"
            />
            <polygon
              :points="`${geom.R + 40 + i * 8},${geom.wingBot + 2} ${geom.R + 36 + i * 8},${geom.wingBot + 2} ${geom.R + 33 + i * 8},${geom.wingBot + 8} ${geom.R + 37 + i * 8},${geom.wingBot + 8}`"
              fill="var(--twin-color-highlight)"
              :fill-opacity="(0.64 - (i - 1) * 0.09).toFixed(2)"
            />
          </g>
        </g>

        <!-- Central Recessed Suspended Tactical Chamber -->
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.podY - 1} ${geom.L - 8},${geom.podY - 1}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.podY - 1} ${geom.L - 8},${geom.podY - 1}`"
          :fill="`url(#${ids.gridPat})`"
        />
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.podY - 1} ${geom.L - 8},${geom.podY - 1}`"
          :fill="`url(#${ids.cobaltDepth})`"
        />
        <polygon
          class="twin-header__core-bloom"
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.podY - 1} ${geom.L - 8},${geom.podY - 1}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <line :x1="geom.L - 20" :y1="geom.topY + 2" :x2="geom.R + 20" :y2="geom.topY + 2" stroke="var(--hdr-rim-hi)" stroke-width="1" />
        <polygon
          :points="`${geom.L - 22},${geom.topY + 1} ${geom.R + 22},${geom.topY + 1} ${geom.R + 8},${geom.podY - 1} ${geom.L - 8},${geom.podY - 1}`"
          fill="none"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.4"
        />

        <!-- Heavy Machined Steel Angled C-Clamp Pillars with 3 True 1:1 Round Glowing Rivets Each -->
        <polygon
          :points="`${geom.L - 44},${geom.topY - 2} ${geom.L - 22},${geom.topY - 2} ${geom.L - 8},${geom.podY + 1} ${geom.L - 30},${geom.podY + 1}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.25"
        />
        <line :x1="geom.L - 42" :y1="geom.topY - 1" :x2="geom.L - 23" :y2="geom.topY - 1" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />
        <line :x1="geom.L - 24" :y1="geom.topY" :x2="geom.L - 10" :y2="geom.podY - 1" stroke="var(--twin-color-accent)" stroke-opacity="0.82" stroke-width="1.4" />
        <g>
          <circle :cx="geom.L - 31" :cy="geom.topY + 9" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.L - 31" :cy="geom.topY + 9" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.L - 25" :cy="geom.podMidY" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.L - 25" :cy="geom.podMidY" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.L - 19" :cy="geom.podY - 9" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.L - 19" :cy="geom.podY - 9" r="1.1" fill="var(--twin-color-accent)" />
        </g>

        <polygon
          :points="`${geom.R + 44},${geom.topY - 2} ${geom.R + 22},${geom.topY - 2} ${geom.R + 8},${geom.podY + 1} ${geom.R + 30},${geom.podY + 1}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1.25"
        />
        <line :x1="geom.R + 42" :y1="geom.topY - 1" :x2="geom.R + 23" :y2="geom.topY - 1" stroke="var(--hdr-rim-hi)" stroke-width="1.2" />
        <line :x1="geom.R + 24" :y1="geom.topY" :x2="geom.R + 10" :y2="geom.podY - 1" stroke="var(--twin-color-accent)" stroke-opacity="0.82" stroke-width="1.4" />
        <g>
          <circle :cx="geom.R + 31" :cy="geom.topY + 9" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.R + 31" :cy="geom.topY + 9" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.R + 25" :cy="geom.podMidY" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.R + 25" :cy="geom.podMidY" r="1.1" fill="var(--twin-color-accent)" />
          <circle :cx="geom.R + 19" :cy="geom.podY - 9" r="2.7" fill="var(--twin-color-canvas)" stroke="var(--twin-color-accent)" stroke-width="1.05" />
          <circle :cx="geom.R + 19" :cy="geom.podY - 9" r="1.1" fill="var(--twin-color-accent)" />
        </g>

        <!-- Continuous Lower Conduit + Locked Heavy Luminous Floor Bar -->
        <polyline
          :points="`14,${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.L - 32},${geom.wingBot + 4} ${geom.L - 8},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.5"
        />
        <polyline
          :points="`${geom.W - 14},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.R + 32},${geom.wingBot + 4} ${geom.R + 8},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.5"
        />
        <line
          :x1="geom.L - 8"
          :y1="geom.podY"
          :x2="geom.R + 8"
          :y2="geom.podY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="6.5"
          stroke-opacity="0.52"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 8"
          :y1="geom.podY - 0.5"
          :x2="geom.R + 8"
          :y2="geom.podY - 0.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.8"
          :filter="`url(#${ids.softGlow})`"
        />
      </g>

      <!-- =========================================================
           H-13: CROWN PRISM REACTOR — Suspended 2-Tier Crown Prism + Tapered Layered Wings
           100% Mirror-Symmetrical
           ========================================================= -->
      <g v-else-if="variant === 'cyber-turbine'">
        <polygon
          v-if="hasOverhang"
          :points="`${geom.L - 40},${geom.podMidY + 5} ${geom.R + 40},${geom.podMidY + 5} ${geom.R + 18},${geom.podY + 6} ${geom.L - 18},${geom.podY + 6}`"
          fill="var(--hdr-drop-shadow)"
          :filter="`url(#${ids.wideGlow})`"
        />

        <!-- Full-width terraced tapered flagship hull -->
        <polygon
          :points="`0,0 ${geom.W},0 ${geom.W},${geom.wingOuterBot + 2} ${geom.W - 18},${geom.wingOuterBot + 6} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 7} ${geom.R + 40},${geom.wingBot + 7} ${geom.R + 16},${geom.podY + 2} ${geom.L - 16},${geom.podY + 2} ${geom.L - 40},${geom.wingBot + 7} ${Math.round(geom.L * 0.48)},${geom.wingBot + 7} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6} 18,${geom.wingOuterBot + 6} 0,${geom.wingOuterBot + 2}`"
          :fill="`url(#${ids.hullBg})`"
        />
        <line x1="0" y1="0.5" :x2="geom.W" y2="0.5" stroke="var(--hdr-rim-hi)" stroke-width="1" />

        <!-- 2-Tier Layered Symmetrical Tapered Wing Armor Decks -->
        <g v-if="geom.L > 108">
          <!-- Left Outer Swept Wing Bay -->
          <polygon
            :points="`14,${geom.wingOuterTop} ${geom.L - 62},${geom.wingTop + 1} ${geom.L - 42},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 22,${geom.wingOuterBot} 14,${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.wingTrayL})`"
            :stroke="`url(#${ids.wingRimL})`"
            stroke-width="1.15"
          />
          <polygon
            :points="`14,${geom.wingOuterTop} ${geom.L - 62},${geom.wingTop + 1} ${geom.L - 42},${geom.wingBot} ${Math.round(geom.L * 0.46)},${geom.wingBot} ${Math.round(geom.L * 0.4)},${geom.wingOuterBot} 22,${geom.wingOuterBot} 14,${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.hexPat})`"
            :mask="`url(#${ids.wingMaskL})`"
          />
          <line :x1="18" :y1="geom.wingOuterTop + 0.8" :x2="geom.L - 64" :y2="geom.wingTop + 1.8" :stroke="`url(#${ids.railL})`" stroke-width="1.4" />
          <polygon
            :points="`0,${geom.wingOuterTop - 1} 12,${geom.wingOuterTop - 1} 8,${Math.round((geom.wingOuterTop + geom.wingOuterBot) / 2)} 12,${geom.wingOuterBot + 2} 0,${geom.wingOuterBot - 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />

          <!-- Right Outer Swept Wing Bay (Exact Mirror) -->
          <polygon
            :points="`${geom.W - 14},${geom.wingOuterTop} ${geom.R + 62},${geom.wingTop + 1} ${geom.R + 42},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 22},${geom.wingOuterBot} ${geom.W - 14},${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.wingTrayR})`"
            :stroke="`url(#${ids.wingRimR})`"
            stroke-width="1.15"
          />
          <polygon
            :points="`${geom.W - 14},${geom.wingOuterTop} ${geom.R + 62},${geom.wingTop + 1} ${geom.R + 42},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.46)},${geom.wingBot} ${geom.W - Math.round(geom.L * 0.4)},${geom.wingOuterBot} ${geom.W - 22},${geom.wingOuterBot} ${geom.W - 14},${geom.wingOuterBot - 6}`"
            :fill="`url(#${ids.hexPat})`"
            :mask="`url(#${ids.wingMaskR})`"
          />
          <line :x1="geom.W - 18" :y1="geom.wingOuterTop + 0.8" :x2="geom.R + 64" :y2="geom.wingTop + 1.8" :stroke="`url(#${ids.railR})`" stroke-width="1.4" />
          <polygon
            :points="`${geom.W},${geom.wingOuterTop - 1} ${geom.W - 12},${geom.wingOuterTop - 1} ${geom.W - 8},${Math.round((geom.wingOuterTop + geom.wingOuterBot) / 2)} ${geom.W - 12},${geom.wingOuterBot + 2} ${geom.W},${geom.wingOuterBot - 2}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="0.9"
          />

          <!-- Inner Terraced Prism Shoulder Wings Stepping Into Suspended Reactor -->
          <polygon
            :points="`${geom.L - 60},${geom.wingTop + 1} ${geom.L - 36},${geom.topY + 2} ${geom.L - 18},${geom.podY - 1} ${geom.L - 42},${geom.wingBot}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.68"
            stroke-width="1.2"
          />
          <polygon
            :points="`${geom.R + 60},${geom.wingTop + 1} ${geom.R + 36},${geom.topY + 2} ${geom.R + 18},${geom.podY - 1} ${geom.R + 42},${geom.wingBot}`"
            :fill="`url(#${ids.steelBevel})`"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.68"
            stroke-width="1.2"
          />
          <ellipse :cx="geom.L - 34" :cy="geom.podMidY + 4" rx="28" ry="18" :fill="`url(#${ids.jointGlow})`" />
          <ellipse :cx="geom.R + 34" :cy="geom.podMidY + 4" rx="28" ry="18" :fill="`url(#${ids.jointGlow})`" />

          <!-- Twin Mirrored Diagonal Luminous Accent Fins inside shoulder joint -->
          <polygon
            :points="`${geom.L - 54},${geom.wingTop + 5} ${geom.L - 48},${geom.wingTop + 5} ${geom.L - 36},${geom.wingBot - 4} ${geom.L - 42},${geom.wingBot - 4}`"
            fill="var(--twin-color-accent)"
            fill-opacity="0.78"
          />
          <polygon
            :points="`${geom.R + 54},${geom.wingTop + 5} ${geom.R + 48},${geom.wingTop + 5} ${geom.R + 36},${geom.wingBot - 4} ${geom.R + 42},${geom.wingBot - 4}`"
            fill="var(--twin-color-accent)"
            fill-opacity="0.78"
          />
        </g>

        <!-- 2-Tier Stepped Crown Superstructure Above Suspended Central Chamber -->
        <polygon
          :points="`${geom.L + 10},${geom.topY + 4} ${geom.L + 24},${geom.topY - 1} ${geom.R - 24},${geom.topY - 1} ${geom.R - 10},${geom.topY + 4}`"
          :fill="`url(#${ids.steelBevel})`"
          stroke="var(--twin-color-border-strong)"
          stroke-width="1"
        />
        <polygon
          :points="`${geom.cx - 58},${geom.topY - 1} ${geom.cx - 48},1 ${geom.cx + 48},1 ${geom.cx + 58},${geom.topY - 1}`"
          :fill="`url(#${ids.metal})`"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.8"
          stroke-width="1.1"
        />
        <line
          :x1="geom.cx - 44"
          y1="1.5"
          :x2="geom.cx + 44"
          y2="1.5"
          :stroke="`url(#${ids.beam})`"
          stroke-width="2.2"
          :filter="`url(#${ids.softGlow})`"
        />

        <!-- Unified Suspended Central Prism Core -->
        <polygon
          :points="`${geom.L - 28},${geom.topY + 3} ${geom.R + 28},${geom.topY + 3} ${geom.R + 42},${geom.podMidY} ${geom.R + 16},${geom.podY - 1} ${geom.L - 16},${geom.podY - 1} ${geom.L - 42},${geom.podMidY}`"
          :fill="`url(#${ids.metal})`"
        />
        <polygon
          :points="`${geom.L - 28},${geom.topY + 3} ${geom.R + 28},${geom.topY + 3} ${geom.R + 42},${geom.podMidY} ${geom.R + 16},${geom.podY - 1} ${geom.L - 16},${geom.podY - 1} ${geom.L - 42},${geom.podMidY}`"
          :fill="`url(#${ids.cobaltDepth})`"
        />
        <polygon
          class="twin-header__core-bloom"
          :points="`${geom.L - 28},${geom.topY + 3} ${geom.R + 28},${geom.topY + 3} ${geom.R + 42},${geom.podMidY} ${geom.R + 16},${geom.podY - 1} ${geom.L - 16},${geom.podY - 1} ${geom.L - 42},${geom.podMidY}`"
          :fill="`url(#${ids.coreBloom})`"
        />
        <polygon
          :points="`${geom.L - 20},${geom.topY + 8} ${geom.R + 20},${geom.topY + 8} ${geom.R + 32},${geom.podMidY} ${geom.R + 10},${geom.podY - 6} ${geom.L - 10},${geom.podY - 6} ${geom.L - 32},${geom.podMidY}`"
          fill="none"
          stroke="rgba(var(--twin-color-accent-rgb), 0.3)"
          stroke-width="1"
        />
        <polygon
          :points="`${geom.L - 28},${geom.topY + 3} ${geom.R + 28},${geom.topY + 3} ${geom.R + 42},${geom.podMidY} ${geom.R + 16},${geom.podY - 1} ${geom.L - 16},${geom.podY - 1} ${geom.L - 42},${geom.podMidY}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.88"
          stroke-width="1.55"
        />

        <!-- Twin Continuous Luminous Under-Rail Energy Conduits -->
        <polyline
          :points="`14,${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.L - 42},${geom.wingBot + 4} ${geom.L - 16},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railL})`"
          stroke-width="1.65"
        />
        <polyline
          :points="`22,${geom.wingOuterBot + 6.5} ${Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6.5} ${Math.round(geom.L * 0.48)},${geom.wingBot + 7.5} ${geom.L - 44},${geom.wingBot + 7.5} ${geom.L - 18},${geom.podY + 3}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.34"
          stroke-width="1"
        />
        <polyline
          :points="`${geom.W - 14},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 3} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 4} ${geom.R + 42},${geom.wingBot + 4} ${geom.R + 16},${geom.podY}`"
          fill="none"
          :stroke="`url(#${ids.railR})`"
          stroke-width="1.65"
        />
        <polyline
          :points="`${geom.W - 22},${geom.wingOuterBot + 6.5} ${geom.W - Math.round(geom.L * 0.42)},${geom.wingOuterBot + 6.5} ${geom.W - Math.round(geom.L * 0.48)},${geom.wingBot + 7.5} ${geom.R + 44},${geom.wingBot + 7.5} ${geom.R + 18},${geom.podY + 3}`"
          fill="none"
          stroke="var(--twin-color-accent)"
          stroke-opacity="0.34"
          stroke-width="1"
        />

        <!-- Wide Atmospheric Floor Glow + White-Hot Energy Core -->
        <line
          :x1="geom.L - 14"
          :y1="geom.podY"
          :x2="geom.R + 14"
          :y2="geom.podY"
          :stroke="`url(#${ids.beam})`"
          stroke-width="6.5"
          stroke-opacity="0.52"
          :filter="`url(#${ids.wideGlow})`"
        />
        <line
          :x1="geom.L - 14"
          :y1="geom.podY - 0.5"
          :x2="geom.R + 14"
          :y2="geom.podY - 0.5"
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

      <!-- =========================================================================
           TIER-2 LIVING SHEEN + FOCUSED DOWNWARD AMBIENT LIGHT POOL
           1) Focused radiant under-pod ambient light pool (casts visible light onto scene below)
           2) Polygon-clipped diagonal cockpit glass sheen every ~7s
           ========================================================================= -->
      <g v-if="fxLit && isCentered && variant !== 'minimal-tactical'" class="twin-header__ambient-spill">
        <ellipse
          :cx="geom.cx"
          :cy="(isWingTech ? geom.podY : geom.floorY) + 10"
          :rx="geom.half + (isWingTech ? 110 : 72)"
          :ry="isWingTech ? 26 : 16"
          :fill="`url(#${ids.ambientSpill})`"
        />
        <ellipse
          :cx="geom.cx"
          :cy="(isWingTech ? geom.podY : geom.floorY) + 3"
          :rx="Math.round(geom.half * 0.68)"
          :ry="isWingTech ? 10 : 7"
          :fill="`url(#${ids.hotSpill})`"
        />
      </g>

      <g v-if="fxFull && podClipPoints" :clip-path="`url(#${ids.podClip})`" :style="{ '--pod-sheen-span': `${geom.half * 2 + 280}px` }">
        <polygon
          class="twin-header__pod-sheen"
          :points="`${geom.L - 110},0 ${geom.L - 36},0 ${geom.L - 76},${geom.svgH} ${geom.L - 150},${geom.svgH}`"
          :fill="`url(#${ids.sheenGrad})`"
        />
      </g>

      <!-- DataV-inspired 5-Tier Feathered Tapered Photon Comet Pulse(s): single (1) or symmetric (2) -->
      <g
        v-for="(p, idx) in activePulsePaths"
        :key="`${pulseAnimKey}-render-${idx}`"
        class="twin-header__pulse-comet"
        fill="none"
        stroke-linecap="round"
        :filter="`url(#${ids.softGlow})`"
      >
        <!-- Layer 1: Long needle-fine wispy plasma wake (0.85px, 224px) -->
        <path
          :d="p"
          stroke="var(--hdr-pulse-tail)"
          stroke-width="0.85"
          stroke-opacity="0.72"
          :mask="`url(#${ids.pulseMaskTail}-${idx})`"
        />
        <!-- Layer 2: Slender mid-tail taper (1.55px, 154px) -->
        <path
          :d="p"
          stroke="var(--hdr-pulse-tail)"
          stroke-width="1.55"
          stroke-opacity="0.78"
          :mask="`url(#${ids.pulseMaskMid}-${idx})`"
        />
        <!-- Layer 3: Tapering pale-ice plasma body (2.35px, 96px) -->
        <path
          :d="p"
          stroke="var(--hdr-pulse-tint)"
          stroke-width="2.35"
          stroke-opacity="0.82"
          :mask="`url(#${ids.pulseMaskBody}-${idx})`"
        />
        <!-- Layer 4: Broad luminous pale-frost front shoulder (3.3px, 46px) -->
        <path
          :d="p"
          stroke="var(--hdr-pulse-pale)"
          stroke-width="3.3"
          stroke-opacity="0.88"
          :mask="`url(#${ids.pulseMaskHead}-${idx})`"
        />
        <!-- Layer 5: Broad soft teardrop photon nose tapering smoothly into the shoulder -->
        <g>
          <path
            d="M -28,0 Q -8,-3.6 4,-2.5 Q 10,0 4,2.5 Q -8,3.6 -28,0 Z"
            :fill="`url(#${ids.pulseOrbGrad})`"
          />
          <animateMotion :dur="pulseDur" keyPoints="0;1;1" :keyTimes="pulseKeyTimes" calcMode="linear" rotate="auto" repeatCount="indefinite">
            <mpath :href="`#${ids.pulsePath}-${idx}`" />
          </animateMotion>
          <animate attributeName="opacity" values="0;1;1;0;0" :keyTimes="pulseOpacityTimes" :dur="pulseDur" repeatCount="indefinite" />
        </g>
      </g>
    </svg>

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
            <TwinStatusTag :status="status" :label="statusLabel" :compact="compact" :pulse="fxFull" />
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
          <TwinStatusTag :status="status" :label="statusLabel" :compact="compact" :pulse="fxFull" />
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
  --hdr-rim-hi: rgba(255, 255, 255, 0.22);
  --hdr-bevel-dark: rgba(0, 0, 0, 0.62);
  --hdr-drop-shadow: rgba(0, 4, 12, 0.72);
  --hdr-hot-core: #ffffff;
  --hdr-pulse-pale: color-mix(in srgb, var(--twin-color-highlight) 32%, #ffffff 68%);
  --hdr-pulse-tint: color-mix(in srgb, var(--twin-color-highlight) 58%, #ffffff 42%);
  --hdr-pulse-tail: color-mix(in srgb, var(--twin-color-highlight) 78%, #ffffff 22%);
  --hdr-spill-peak: 0.42;
  --hdr-spill-mid: 0.2;
  --hdr-hot-spill: 0.52;

  position: relative;
  width: 100%;
  height: var(--twin-header-height);
  min-height: 66px;
  display: flex;
  align-items: stretch;
  z-index: var(--twin-z-header);
  user-select: none;
  overflow: visible;
  background: transparent;
}

.twin-header--compact {
  height: 60px;
  min-height: 58px;
}

.twin-header__canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: calc(100% + 46px);
  display: block;
  pointer-events: none;
  overflow: visible;
  z-index: 0;
}

.twin-header--fx-full .twin-header__canvas {
  animation: twinHeaderUnfold 0.75s cubic-bezier(0.16, 1, 0.3, 1) both;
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

/* In overhang mode, wings sit centered inside the sleeker upper wing deck */
.twin-header--overhang .twin-header__wing {
  transform: translateY(-7px);
}

.twin-header--overhang.twin-header--compact .twin-header__wing {
  transform: translateY(-5px);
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
  min-width: 0;
  max-width: 100%;
  flex-shrink: 1;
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

/* In overhang mode, center brand drops smoothly into the suspended bridge pod */
.twin-header--overhang .twin-header__center-brand {
  transform: translateY(8px);
}

.twin-header--overhang.twin-header--compact .twin-header__center-brand {
  transform: translateY(6px);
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
   TYPOGRAPHY, METALLIC CHROME TITLE & COCKPIT METADATA
   ========================================================= */
.twin-header__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  filter: drop-shadow(0 0 8px rgba(var(--twin-color-accent-rgb), 0.55));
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
  gap: 2px;
  min-width: 0;
  overflow: visible;
}

.twin-header--fx-lit:not(.twin-header--minimal-tactical) .twin-header__title-stack {
  filter: drop-shadow(0 0 10px rgba(var(--twin-color-accent-rgb), 0.4))
    drop-shadow(0 2px 3px rgba(0, 0, 0, 0.72));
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
  letter-spacing: 0.09em;
  color: var(--twin-color-text);
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.48);
}

/* Silver-white to ice-highlight metallic gradient text (zero box clipping!) */
.twin-header--fx-lit:not(.twin-header--minimal-tactical) .twin-header__title {
  background: linear-gradient(180deg, #ffffff 0%, #eef8ff 52%, var(--twin-color-highlight) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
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
  letter-spacing: 0.16em;
  color: var(--twin-color-highlight);
  opacity: 0.9;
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
  min-width: 0;
  max-width: 100%;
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
  font-family: var(--twin-font-mono);
  font-size: 12px;
  letter-spacing: 0.04em;
  color: var(--twin-color-text);
  white-space: nowrap;
}

.twin-header__meta-sep {
  width: 1px;
  height: 14px;
  background: linear-gradient(180deg, transparent, var(--twin-color-accent), transparent);
  opacity: 0.65;
}

/* =========================================================
   TIER-2 SYNCHRONIZED LIVING MOTION (fx="full" only)
   ========================================================= */
@keyframes twinHeaderUnfold {
  0% {
    opacity: 0.45;
    transform: scaleX(0.94) translateY(-4px);
  }
  100% {
    opacity: 1;
    transform: scaleX(1) translateY(0);
  }
}

@keyframes twinMatrixBreath {
  0%,
  100% {
    opacity: 0.96;
  }
  50% {
    opacity: 0.48;
  }
}

@keyframes twinBloomBreath {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.68;
  }
}

@keyframes twinPodSheen {
  0% {
    transform: translateX(0);
    opacity: 0;
  }
  4% {
    opacity: 1;
  }
  22% {
    transform: translateX(var(--pod-sheen-span, 780px));
    opacity: 0.9;
  }
  26%,
  100% {
    transform: translateX(var(--pod-sheen-span, 780px));
    opacity: 0;
  }
}

.twin-header--fx-full .twin-header__matrix-bars rect:nth-child(odd),
.twin-header--fx-full .twin-header__thrusters polygon:nth-child(odd) {
  animation: twinMatrixBreath 2.8s ease-in-out infinite;
}

.twin-header--fx-full .twin-header__matrix-bars rect:nth-child(even),
.twin-header--fx-full .twin-header__thrusters polygon:nth-child(even) {
  animation: twinMatrixBreath 2.8s ease-in-out 1.4s infinite;
}

.twin-header--fx-full .twin-header__ambient-spill,
.twin-header--fx-full .twin-header__core-bloom {
  animation: twinBloomBreath 4.2s ease-in-out infinite;
}

.twin-header__pod-sheen {
  animation: twinPodSheen 8.8s cubic-bezier(0.35, 0, 0.25, 1) infinite;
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
  .twin-header--fx-full .twin-header__canvas,
  .twin-header--fx-full .twin-header__matrix-bars rect,
  .twin-header--fx-full .twin-header__thrusters polygon,
  .twin-header--fx-full .twin-header__ambient-spill,
  .twin-header--fx-full .twin-header__core-bloom,
  .twin-header__pod-sheen {
    animation: none;
  }

  .twin-header__pod-sheen,
  .twin-header__pulse-comet {
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-header--fx-full .twin-header__canvas,
[data-twin-motion='reduced'] .twin-header--fx-full .twin-header__matrix-bars rect,
[data-twin-motion='reduced'] .twin-header--fx-full .twin-header__thrusters polygon,
[data-twin-motion='reduced'] .twin-header--fx-full .twin-header__ambient-spill,
[data-twin-motion='reduced'] .twin-header--fx-full .twin-header__core-bloom,
[data-twin-motion='reduced'] .twin-header__pod-sheen {
  animation: none;
}

[data-twin-motion='reduced'] .twin-header__pod-sheen,
[data-twin-motion='reduced'] .twin-header__pulse-comet {
  display: none;
}
</style>

<style>
/* Light-mode overrides scoped explicitly to .twin-header so Vue SFC scoped CSS
   never truncates ancestor [data-twin-mode='light'] selectors onto the root scope. */
[data-twin-mode='light'] .twin-header {
  --hdr-rim-hi: rgba(255, 255, 255, 0.94);
  --hdr-bevel-dark: rgba(15, 23, 42, 0.14);
  --hdr-drop-shadow: rgba(15, 23, 42, 0.18);
  --hdr-hot-core: var(--twin-color-accent);
  --hdr-pulse-pale: color-mix(in srgb, var(--twin-color-accent) 56%, #ffffff 44%);
  --hdr-pulse-tint: color-mix(in srgb, var(--twin-color-accent) 36%, #ffffff 64%);
  --hdr-pulse-tail: color-mix(in srgb, var(--twin-color-accent) 22%, #ffffff 78%);
  --hdr-spill-peak: 0.16;
  --hdr-spill-mid: 0.08;
  --hdr-hot-spill: 0.18;
}

[data-twin-mode='light'] .twin-header--fx-lit:not(.twin-header--minimal-tactical) .twin-header__title-stack {
  filter: none;
}

[data-twin-mode='light'] .twin-header .twin-header__title,
[data-twin-mode='light'] .twin-header--fx-lit:not(.twin-header--minimal-tactical) .twin-header__title {
  background: none;
  color: var(--twin-color-text);
  -webkit-text-fill-color: currentColor;
  text-shadow: none;
}
</style>
