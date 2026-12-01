<script setup lang="ts">
import { computed, useId } from 'vue'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'
import type { TwinHeaderVariant } from './headerVariants'

const uid = useId()
const gradBgId = `hdr-bg-${uid}`
const gradPanelId = `hdr-panel-${uid}`
const gradStrokeId = `hdr-stroke-${uid}`
const gradGlowId = `hdr-glow-${uid}`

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

const isCentered = computed(
  () =>
    props.variant !== 'left-forge' &&
    props.variant !== 'chassis-bridge' &&
    props.variant !== 'beacon-deck',
)

const hasMetaRight = computed(() => Boolean(props.timestamp || props.statusLabel || props.status))
</script>

<template>
  <header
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
    <!-- 1. H-C01 Reactor Spine: Central multi-layer hexagonal armor core + stepped side wing conduits -->
    <svg
      v-if="variant === 'reactor-spine'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="gradBgId" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.94" />
        </linearGradient>
        <linearGradient :id="gradPanelId" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.98" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.96" />
        </linearGradient>
        <linearGradient :id="gradStrokeId" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.8" />
          <stop offset="28%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.78" />
          <stop offset="50%" style="stop-color: var(--twin-color-accent); stop-opacity: 1" />
          <stop offset="72%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.78" />
          <stop offset="100%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.8" />
        </linearGradient>
      </defs>
      <!-- Base full-width hull -->
      <polygon
        points="0,0 1920,0 1920,52 1898,60 1372,60 1336,74 584,74 548,60 22,60 0,52"
        :fill="`url(#${gradBgId})`"
      />
      <!-- Outer shoulder bevel armor -->
      <polygon
        points="540,6 1380,6 1344,70 576,70"
        :fill="`url(#${gradPanelId})`"
        stroke="var(--twin-color-border-subtle)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <!-- Inner recessed reactor core bay -->
      <polygon
        points="596,10 1324,10 1300,64 620,64"
        fill="rgba(var(--twin-color-accent-rgb), 0.08)"
        stroke="rgba(var(--twin-color-accent-rgb), 0.52)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <!-- Side armored wing plates -->
      <polygon points="16,14 522,14 546,56 16,56" fill="rgba(var(--twin-color-panel-rgb), 0.45)" stroke="var(--twin-color-border-subtle)" stroke-width="1" vector-effect="non-scaling-stroke" />
      <polygon points="1398,14 1904,14 1904,56 1374,56" fill="rgba(var(--twin-color-panel-rgb), 0.45)" stroke="var(--twin-color-border-subtle)" stroke-width="1" vector-effect="non-scaling-stroke" />
      <!-- Stepped energy conduit edge -->
      <polyline
        points="0,52 22,60 548,60 584,74 1336,74 1372,60 1898,60 1920,52"
        fill="none"
        :stroke="`url(#${gradStrokeId})`"
        stroke-width="1.8"
        vector-effect="non-scaling-stroke"
      />
      <!-- Central glowing reactor spine beam -->
      <line x1="650" y1="73" x2="1270" y2="73" stroke="var(--twin-color-accent)" stroke-width="3.2" />
      <line x1="760" y1="68" x2="1160" y2="68" stroke="var(--twin-color-highlight)" stroke-width="1.5" stroke-opacity="0.7" />
      <!-- Top notch indicator -->
      <rect x="890" y="2" width="140" height="3" fill="var(--twin-color-accent)" fill-opacity="0.75" />
    </svg>

    <!-- 2. H-C03 Crown Reactor: Stepped crown crest + dual-layer flared shield + glowing under-core -->
    <svg
      v-else-if="variant === 'crown-reactor'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="gradBgId" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-canvas); stop-opacity: 0.97" />
          <stop offset="100%" style="stop-color: var(--twin-color-panel); stop-opacity: 0.92" />
        </linearGradient>
        <radialGradient :id="gradGlowId" cx="50%" cy="100%" r="55%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.28" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
        </radialGradient>
      </defs>
      <!-- Base hull with dramatic double-stepped central crown -->
      <polygon
        points="0,0 1920,0 1920,50 1894,58 1406,58 1378,68 1332,68 1304,75 616,75 588,68 542,68 514,58 26,58 0,50"
        :fill="`url(#${gradBgId})`"
      />
      <!-- Flared outer crown armor wings -->
      <polygon
        points="518,4 1402,4 1368,66 552,66"
        fill="rgba(var(--twin-color-panel-rgb), 0.88)"
        stroke="rgba(var(--twin-color-accent-rgb), 0.48)"
        stroke-width="1.3"
        vector-effect="non-scaling-stroke"
      />
      <!-- Inner double-chamfered visor capsule -->
      <polygon
        points="586,10 1334,10 1352,38 1322,68 598,68 568,38"
        fill="rgba(var(--twin-color-canvas-rgb), 0.64)"
        stroke="var(--twin-color-accent)"
        stroke-width="1.4"
        vector-effect="non-scaling-stroke"
      />
      <!-- Core reactor ambient under-glow -->
      <polygon points="620,24 1300,24 1320,68 600,68" :fill="`url(#${gradGlowId})`" />
      <!-- Crown top micro-crest ticks -->
      <polygon points="846,0 1074,0 1062,8 858,8" fill="rgba(var(--twin-color-accent-rgb), 0.22)" stroke="var(--twin-color-accent)" stroke-width="1" />
      <!-- Mirrored side wing diagonal struts -->
      <polygon points="486,14 510,14 536,58 512,58" fill="rgba(var(--twin-color-accent-rgb), 0.24)" />
      <polygon points="1434,14 1410,14 1384,58 1408,58" fill="rgba(var(--twin-color-accent-rgb), 0.24)" />
      <polyline
        points="0,50 26,58 514,58 542,68 588,68 616,75 1304,75 1332,68 1378,68 1406,58 1894,58 1920,50"
        fill="none"
        stroke="var(--twin-color-accent)"
        stroke-opacity="0.72"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
      <line x1="690" y1="74" x2="1230" y2="74" stroke="var(--twin-color-accent)" stroke-width="3.5" />
    </svg>

    <!-- 3. UI-02 #03 Command Console: Heavy riveted side armored pillars + recessed glowing bay -->
    <svg
      v-else-if="variant === 'command-console'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="1920" height="72" fill="rgba(var(--twin-color-canvas-rgb), 0.94)" />
      <!-- Side wing tracks -->
      <rect x="14" y="16" width="500" height="40" fill="rgba(var(--twin-color-panel-rgb), 0.5)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
      <rect x="1406" y="16" width="500" height="40" fill="rgba(var(--twin-color-panel-rgb), 0.5)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
      <!-- Central recessed command bay -->
      <polygon
        points="548,6 1372,6 1344,70 576,70"
        fill="rgba(var(--twin-color-panel-rgb), 0.92)"
        stroke="rgba(var(--twin-color-accent-rgb), 0.58)"
        stroke-width="1.4"
        vector-effect="non-scaling-stroke"
      />
      <!-- Heavy slanted LEFT armored pillar with 3 industrial rivets -->
      <polygon
        points="496,4 548,4 584,72 532,72"
        fill="rgba(var(--twin-color-structure-rgb), 0.95)"
        stroke="var(--twin-color-border-strong)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <circle cx="524" cy="18" r="3" fill="var(--twin-color-accent)" />
      <circle cx="539" cy="39" r="3" fill="var(--twin-color-highlight)" />
      <circle cx="554" cy="60" r="3" fill="var(--twin-color-accent)" />
      <!-- Heavy slanted RIGHT armored pillar with 3 industrial rivets -->
      <polygon
        points="1424,4 1372,4 1336,72 1388,72"
        fill="rgba(var(--twin-color-structure-rgb), 0.95)"
        stroke="var(--twin-color-border-strong)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <circle cx="1396" cy="18" r="3" fill="var(--twin-color-accent)" />
      <circle cx="1381" cy="39" r="3" fill="var(--twin-color-highlight)" />
      <circle cx="1366" cy="60" r="3" fill="var(--twin-color-accent)" />
      <!-- Bottom heavy console beam -->
      <line x1="0" y1="71" x2="1920" y2="71" stroke="var(--twin-color-structure)" stroke-width="1.6" />
      <line x1="584" y1="70" x2="1336" y2="70" stroke="var(--twin-color-accent)" stroke-width="3.2" />
      <line x1="566" y1="6" x2="1354" y2="6" stroke="var(--twin-color-highlight)" stroke-opacity="0.55" stroke-width="1.5" />
    </svg>

    <!-- 4. H-C02 Twin Rail Axis: Parallel illuminated dual horizontal rails + sleek centered axis -->
    <svg
      v-else-if="variant === 'twin-rail-axis'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        points="0,0 1920,0 1920,56 1354,56 1326,70 594,70 566,56 0,56"
        fill="rgba(var(--twin-color-bg-rgb), 0.94)"
      />
      <!-- Upper rail -->
      <line x1="0" y1="6" x2="1920" y2="6" stroke="var(--twin-color-border-subtle)" stroke-width="1.2" />
      <line x1="600" y1="6" x2="1320" y2="6" stroke="var(--twin-color-accent)" stroke-width="2" />
      <!-- Parallel twin lower rails -->
      <polyline
        points="0,52 558,52 588,68 1332,68 1362,52 1920,52"
        fill="none"
        stroke="var(--twin-color-border-strong)"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
      <polyline
        points="110,60 550,60 582,74 1338,74 1370,60 1810,60"
        fill="none"
        stroke="rgba(var(--twin-color-highlight-rgb), 0.45)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <!-- Center glowing axis capsule -->
      <polygon
        points="584,12 1336,12 1316,64 604,64"
        fill="rgba(var(--twin-color-panel-rgb), 0.84)"
        stroke="rgba(var(--twin-color-accent-rgb), 0.45)"
        stroke-width="1"
      />
      <line x1="720" y1="68" x2="1200" y2="68" stroke="var(--twin-color-accent)" stroke-width="3" />
    </svg>

    <!-- 5. H-C04 Tactical Banner: Sharp slash-cut armor banner with bold angled dual chevrons -->
    <svg
      v-else-if="variant === 'tactical-banner'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        points="0,0 1920,0 1920,58 1360,58 1334,72 586,72 560,58 0,58"
        fill="rgba(var(--twin-color-canvas-rgb), 0.95)"
      />
      <!-- Central sharp banner plate -->
      <polygon
        points="574,8 1346,8 1376,38 1346,68 574,68 544,38"
        fill="rgba(var(--twin-color-panel-rgb), 0.94)"
        stroke="var(--twin-color-accent)"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
      <!-- Left tactical slash chevrons -->
      <polygon points="484,14 504,14 532,62 512,62" fill="rgba(var(--twin-color-accent-rgb), 0.55)" />
      <polygon points="512,14 526,14 554,62 540,62" fill="rgba(var(--twin-color-accent-rgb), 0.25)" />
      <!-- Right tactical slash chevrons -->
      <polygon points="1436,14 1416,14 1388,62 1408,62" fill="rgba(var(--twin-color-accent-rgb), 0.55)" />
      <polygon points="1408,14 1394,14 1366,62 1380,62" fill="rgba(var(--twin-color-accent-rgb), 0.25)" />
      <!-- Tactical bottom rail -->
      <polyline
        points="0,58 560,58 586,72 1334,72 1360,58 1920,58"
        fill="none"
        stroke="var(--twin-color-border-strong)"
        stroke-width="1.4"
        vector-effect="non-scaling-stroke"
      />
      <line x1="640" y1="71" x2="1280" y2="71" stroke="var(--twin-color-accent)" stroke-width="3" />
    </svg>

    <!-- 6. H-C06 Matrix Beam: Centered telemetry bay flanked by vertical LED matrix bars -->
    <svg
      v-else-if="variant === 'matrix-beam'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="1920" height="70" fill="rgba(var(--twin-color-canvas-rgb), 0.94)" />
      <polygon
        points="580,8 1340,8 1316,66 604,66"
        fill="rgba(var(--twin-color-panel-rgb), 0.88)"
        stroke="rgba(var(--twin-color-accent-rgb), 0.55)"
        stroke-width="1.3"
      />
      <!-- Left fading vertical matrix beam bars -->
      <g fill="var(--twin-color-accent)">
        <rect x="554" y="16" width="6" height="42" fill-opacity="0.88" />
        <rect x="542" y="22" width="6" height="36" fill-opacity="0.72" />
        <rect x="530" y="28" width="6" height="30" fill-opacity="0.56" />
        <rect x="518" y="34" width="6" height="24" fill-opacity="0.4" />
        <rect x="506" y="40" width="6" height="18" fill-opacity="0.26" />
        <rect x="494" y="45" width="6" height="13" fill-opacity="0.16" />
      </g>
      <!-- Right fading vertical matrix beam bars -->
      <g fill="var(--twin-color-accent)">
        <rect x="1360" y="16" width="6" height="42" fill-opacity="0.88" />
        <rect x="1372" y="22" width="6" height="36" fill-opacity="0.72" />
        <rect x="1384" y="28" width="6" height="30" fill-opacity="0.56" />
        <rect x="1396" y="34" width="6" height="24" fill-opacity="0.4" />
        <rect x="1408" y="40" width="6" height="18" fill-opacity="0.26" />
        <rect x="1420" y="45" width="6" height="13" fill-opacity="0.16" />
      </g>
      <!-- Laser base beam -->
      <line x1="0" y1="69" x2="1920" y2="69" stroke="var(--twin-color-border-subtle)" stroke-width="1.2" />
      <line x1="594" y1="69" x2="1326" y2="69" stroke="var(--twin-color-accent)" stroke-width="3" />
    </svg>

    <!-- 7. UI-02 #04 Minimal Tactical: Ultra-clean 1px tactical rail with subtle central micro-notch -->
    <svg
      v-else-if="variant === 'minimal-tactical'"
      class="twin-header__frame"
      viewBox="0 0 1920 72"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        points="0,0 1920,0 1920,62 1280,62 1266,68 654,68 640,62 0,62"
        fill="rgba(var(--twin-color-bg-rgb), 0.84)"
      />
      <polyline
        points="0,62 640,62 654,68 1266,68 1280,62 1920,62"
        fill="none"
        stroke="var(--twin-color-border-subtle)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <line x1="780" y1="68" x2="1140" y2="68" stroke="var(--twin-color-accent)" stroke-width="2.2" />
      <rect x="646" y="60" width="8" height="2" fill="var(--twin-color-accent)" />
      <rect x="1266" y="60" width="8" height="2" fill="var(--twin-color-accent)" />
    </svg>

    <!-- 8. UI-03 #07 Left Forge: Heavy forged hexagonal left armor anvil + right deck -->
    <svg
      v-else-if="variant === 'left-forge'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="1920" height="64" fill="rgba(var(--twin-color-canvas-rgb), 0.94)" />
      <!-- Left forged heavy title chassis -->
      <polygon
        points="0,0 740,0 704,72 18,72 0,58"
        fill="rgba(var(--twin-color-panel-rgb), 0.97)"
        stroke="var(--twin-color-accent)"
        stroke-width="1.6"
        vector-effect="non-scaling-stroke"
      />
      <!-- Inner forged frame highlight -->
      <polygon
        points="16,8 712,8 684,62 24,62 12,50"
        fill="rgba(var(--twin-color-accent-rgb), 0.06)"
        stroke="var(--twin-color-border-subtle)"
        stroke-width="1"
      />
      <!-- Diagonal forged cooling slashes -->
      <polygon points="750,8 766,8 738,62 722,62" fill="rgba(var(--twin-color-accent-rgb), 0.48)" />
      <polygon points="774,8 786,8 758,62 746,62" fill="rgba(var(--twin-color-accent-rgb), 0.28)" />
      <polygon points="794,8 803,8 775,62 766,62" fill="rgba(var(--twin-color-highlight-rgb), 0.16)" />
      <!-- Right status rail -->
      <polyline
        points="704,64 1900,64 1920,52"
        fill="none"
        stroke="var(--twin-color-border-subtle)"
        stroke-width="1.4"
        vector-effect="non-scaling-stroke"
      />
      <line x1="24" y1="71" x2="360" y2="71" stroke="var(--twin-color-accent)" stroke-width="3.2" />
      <line x1="1680" y1="64" x2="1898" y2="64" stroke="var(--twin-color-highlight)" stroke-width="2" />
    </svg>

    <!-- 9. UI-03 #08 Chassis Bridge: 3-Bay segmented industrial bridge (Left Anchor + Center Modular Bay + Right Status Bay) -->
    <svg
      v-else-if="variant === 'chassis-bridge'"
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="1920" height="70" fill="rgba(var(--twin-color-canvas-rgb), 0.94)" />
      <!-- Bay 1: Left brand chassis -->
      <polygon
        points="10,6 680,6 654,68 10,68"
        fill="rgba(var(--twin-color-panel-rgb), 0.96)"
        stroke="var(--twin-color-border-strong)"
        stroke-width="1.4"
        vector-effect="non-scaling-stroke"
      />
      <!-- Bay 2: Middle modular bridge slot -->
      <polygon
        points="700,10 1338,10 1316,66 678,66"
        fill="rgba(var(--twin-color-bg-rgb), 0.88)"
        stroke="var(--twin-color-border-subtle)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <!-- Bay 3: Right status & time chassis -->
      <polygon
        points="1358,6 1910,6 1910,68 1336,68"
        fill="rgba(var(--twin-color-panel-rgb), 0.94)"
        stroke="var(--twin-color-border-subtle)"
        stroke-width="1.3"
        vector-effect="non-scaling-stroke"
      />
      <!-- Glowing bridge accents -->
      <line x1="22" y1="68" x2="310" y2="68" stroke="var(--twin-color-accent)" stroke-width="3" />
      <line x1="740" y1="66" x2="1276" y2="66" stroke="rgba(var(--twin-color-accent-rgb), 0.55)" stroke-width="2" />
      <line x1="1680" y1="68" x2="1896" y2="68" stroke="var(--twin-color-accent)" stroke-width="2.5" />
    </svg>

    <!-- 10. UI-03 #12 Beacon Deck: Left command deck + middle telemetry beacon strip + right deck -->
    <svg
      v-else
      class="twin-header__frame"
      viewBox="0 0 1920 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        points="0,0 1920,0 1920,62 1898,70 22,70 0,62"
        fill="rgba(var(--twin-color-canvas-rgb), 0.95)"
      />
      <!-- Left command title deck -->
      <polygon
        points="0,4 654,4 624,68 0,68"
        fill="rgba(var(--twin-color-panel-rgb), 0.96)"
        stroke="var(--twin-color-accent)"
        stroke-width="1.4"
        vector-effect="non-scaling-stroke"
      />
      <!-- Diagonal beacon vent -->
      <polygon points="664,12 678,12 652,62 638,62" fill="rgba(var(--twin-color-accent-rgb), 0.5)" />
      <polygon points="684,12 694,12 668,62 658,62" fill="rgba(var(--twin-color-accent-rgb), 0.24)" />
      <!-- Middle telemetry beacon strip -->
      <polygon
        points="706,10 1378,10 1356,64 684,64"
        fill="rgba(var(--twin-color-accent-rgb), 0.06)"
        stroke="rgba(var(--twin-color-accent-rgb), 0.36)"
        stroke-width="1.1"
        vector-effect="non-scaling-stroke"
      />
      <!-- Continuous deck floor line -->
      <polyline
        points="0,62 22,70 1898,70 1920,62"
        fill="none"
        stroke="var(--twin-color-border-subtle)"
        stroke-width="1.3"
        vector-effect="non-scaling-stroke"
      />
      <line x1="20" y1="69" x2="290" y2="69" stroke="var(--twin-color-accent)" stroke-width="3" />
      <line x1="740" y1="64" x2="1320" y2="64" stroke="var(--twin-color-highlight)" stroke-opacity="0.55" stroke-width="1.8" />
    </svg>

    <!-- Optional restrained accent trace scanline (honors reduced-motion) -->
    <span
      v-if="animated && variant !== 'minimal-tactical'"
      class="twin-header__scan-trace"
      aria-hidden="true"
    />

    <!-- CENTERED LAYOUT MODE (true 3-column mathematical centering: 1fr auto 1fr) -->
    <div v-if="isCentered" class="twin-header__inner twin-header__inner--centered">
      <div class="twin-header__wing-left">
        <div v-if="$slots.left" class="twin-header__slot-group">
          <slot name="left" />
        </div>
        <span
          v-if="variant === 'reactor-spine' || variant === 'twin-rail-axis' || variant === 'tactical-banner'"
          class="twin-header__wing-hatch twin-header__wing-hatch--left"
          aria-hidden="true"
        />
      </div>

      <div class="twin-header__center-brand">
        <slot name="brand">
          <span v-if="showBrandMark" class="twin-header__brand-mark" aria-hidden="true">
            <svg width="26" height="22" viewBox="0 0 30 24" fill="none">
              <path
                d="M2 15L9.5 5L15 11.5L20 7.5L28 15"
                stroke="var(--twin-color-accent)"
                stroke-width="2"
                stroke-linecap="square"
              />
              <path
                d="M2 19.5C6.5 17 11 17 15 19.5C19 22 23.5 22 28 19.5"
                stroke="var(--twin-color-highlight)"
                stroke-width="1.8"
              />
              <rect x="8.5" y="4" width="2" height="2" fill="var(--twin-color-text)" />
            </svg>
          </span>
        </slot>

        <div class="twin-header__center-titles twin-header__center-titles--stacked">
          <h1 class="twin-header__title" :title="title">{{ title }}</h1>
          <span v-if="subtitle" class="twin-header__subtitle" :title="subtitle">
            {{ subtitle }}
          </span>
        </div>

        <div v-if="$slots.center" class="twin-header__center-extra">
          <slot name="center" />
        </div>
      </div>

      <div class="twin-header__wing-right">
        <span
          v-if="variant === 'reactor-spine' || variant === 'twin-rail-axis' || variant === 'tactical-banner'"
          class="twin-header__wing-hatch twin-header__wing-hatch--right"
          aria-hidden="true"
        />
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

    <!-- LEFT-ANCHORED / SPLIT-BAY LAYOUT MODE (left-forge / chassis-bridge / beacon-deck) -->
    <div v-else class="twin-header__inner twin-header__inner--left-split">
      <div class="twin-header__left">
        <slot name="brand">
          <span v-if="showBrandMark" class="twin-header__brand-mark" aria-hidden="true">
            <svg width="28" height="22" viewBox="0 0 30 24" fill="none">
              <path
                d="M2 15L9.5 5L15 11.5L20 7.5L28 15"
                stroke="var(--twin-color-accent)"
                stroke-width="2"
                stroke-linecap="square"
              />
              <path
                d="M2 19.5C6.5 17 11 17 15 19.5C19 22 23.5 22 28 19.5"
                stroke="var(--twin-color-highlight)"
                stroke-width="1.8"
              />
              <rect x="8.5" y="4" width="2" height="2" fill="var(--twin-color-text)" />
            </svg>
          </span>
        </slot>

        <span class="twin-header__divider" aria-hidden="true" />

        <div class="twin-header__titles twin-header__titles--stacked">
          <h1 class="twin-header__title" :title="title">{{ title }}</h1>
          <span v-if="subtitle" class="twin-header__subtitle" :title="subtitle">
            {{ subtitle }}
          </span>
        </div>

        <div v-if="$slots.left" class="twin-header__left-slot">
          <slot name="left" />
        </div>
      </div>

      <div v-if="$slots.center" class="twin-header__center-bay">
        <slot name="center" />
      </div>

      <div class="twin-header__right">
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
  position: relative;
  width: 100%;
  height: var(--twin-header-height);
  min-height: 64px;
  display: flex;
  align-items: stretch;
  z-index: var(--twin-z-header);
  user-select: none;
  overflow: hidden;
}

.twin-header--compact {
  height: 60px;
  min-height: 58px;
}

.twin-header__frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}

.twin-header__scan-trace {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 24%;
  height: 2px;
  z-index: 1;
  background: linear-gradient(90deg, transparent, var(--twin-color-accent), transparent);
  pointer-events: none;
  animation: twinScanSweep 5.2s linear infinite;
}

.twin-header__inner {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 22px 6px;
  min-width: 0;
}

/* True mathematical 3-column grid for all 7 centered styles */
.twin-header__inner--centered {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  padding: 0 20px 5px;
}

.twin-header__wing-left {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  min-width: 0;
}

.twin-header__wing-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  min-width: 0;
}

.twin-header__slot-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.twin-header__wing-hatch {
  flex: 0 1 78px;
  min-width: 20px;
  height: 10px;
  opacity: 0.72;
}

.twin-header__wing-hatch--left {
  margin-left: auto;
  background: repeating-linear-gradient(
    -55deg,
    rgba(var(--twin-color-accent-rgb), 0.62) 0px,
    rgba(var(--twin-color-accent-rgb), 0.62) 3px,
    transparent 3px,
    transparent 8px
  );
}

.twin-header__wing-hatch--right {
  margin-right: auto;
  background: repeating-linear-gradient(
    55deg,
    rgba(var(--twin-color-accent-rgb), 0.62) 0px,
    rgba(var(--twin-color-accent-rgb), 0.62) 3px,
    transparent 3px,
    transparent 8px
  );
}

.twin-header__center-brand {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 0;
  max-width: min(740px, 50vw);
  padding: 0 16px;
}

.twin-header__center-titles {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.twin-header__center-titles--stacked {
  flex-direction: column;
  align-items: center;
  gap: 1px;
}

.twin-header__center-titles--stacked .twin-header__title,
.twin-header__titles--stacked .twin-header__title {
  line-height: 1.14;
}

.twin-header__center-titles--stacked .twin-header__subtitle {
  font-size: 10.5px;
  letter-spacing: 0.12em;
  color: var(--twin-color-highlight);
  opacity: 0.92;
}

.twin-header--reactor-spine .twin-header__title,
.twin-header--crown-reactor .twin-header__title,
.twin-header--command-console .twin-header__title {
  letter-spacing: 0.09em;
  text-shadow: 0 0 22px rgba(var(--twin-color-accent-rgb), 0.34);
}

.twin-header--minimal-tactical .twin-header__title {
  font-weight: 600;
  letter-spacing: 0.08em;
  text-shadow: none;
}

.twin-header--minimal-tactical .twin-header__meta {
  background: transparent;
  border-color: var(--twin-color-border-subtle);
}

.twin-header__left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 0 1 auto;
}

.twin-header__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.twin-header__divider {
  width: 2px;
  height: 24px;
  background: linear-gradient(180deg, var(--twin-color-accent), rgba(var(--twin-color-accent-rgb), 0.2));
  flex-shrink: 0;
}

.twin-header__titles {
  display: flex;
  min-width: 0;
  overflow: hidden;
}

.twin-header__titles--stacked {
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
}

.twin-header__title {
  margin: 0;
  font-size: var(--twin-font-size-header-title);
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 0 16px rgba(var(--twin-color-accent-rgb), 0.22);
}

.twin-header--compact .twin-header__title {
  font-size: 19px;
}

.twin-header--left-split .twin-header__title {
  font-size: clamp(18px, 1.35vw, 24px);
}

.twin-header__subtitle {
  font-size: 10.5px;
  font-weight: 500;
  color: var(--twin-color-highlight);
  letter-spacing: 0.1em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex-shrink: 1;
}

.twin-header__left-slot {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  margin-left: 10px;
}

.twin-header__center-bay {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 0 10px;
}

.twin-header__right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  flex-shrink: 0;
}

.twin-header__actions,
.twin-header__right-slot {
  display: flex;
  align-items: center;
  gap: 8px;
}

.twin-header__meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px;
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid var(--twin-color-border-subtle);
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

@media (max-width: 1440px) {
  .twin-header__inner,
  .twin-header__inner--centered {
    padding: 0 12px 5px;
    gap: 8px;
  }

  .twin-header__wing-hatch,
  .twin-header__subtitle {
    display: none;
  }

  .twin-header__timestamp,
  .twin-header__meta-sep {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .twin-header__scan-trace {
    animation: none;
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-header__scan-trace {
  animation: none;
  display: none;
}
</style>
