<script setup lang="ts">
import { computed, useId } from 'vue'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'
import type { TwinHeaderVariant } from './headerVariants'

const uid = useId()
const metalGradId = `hdr-metal-${uid}`
const pillarGradId = `hdr-pillar-${uid}`
const wingBladeGradId = `hdr-blade-${uid}`
const beamGradId = `hdr-beam-${uid}`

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
    <!-- Shared SVG gradient defs (zero visual area, keeps IDs unique across multiple headers) -->
    <svg class="twin-header__defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient :id="metalGradId" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 0.98" />
          <stop offset="52%" style="stop-color: var(--twin-color-panel); stop-opacity: 0.96" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>
        <linearGradient :id="pillarGradId" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color: var(--twin-color-panel-elevated); stop-opacity: 1" />
          <stop offset="48%" style="stop-color: var(--twin-color-structure); stop-opacity: 0.98" />
          <stop offset="100%" style="stop-color: var(--twin-color-bg); stop-opacity: 0.98" />
        </linearGradient>
        <linearGradient :id="wingBladeGradId" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" style="stop-color: var(--twin-color-accent); stop-opacity: 0" />
          <stop offset="55%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.55" />
          <stop offset="100%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.95" />
        </linearGradient>
        <linearGradient :id="beamGradId" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" style="stop-color: var(--twin-color-primary); stop-opacity: 0.25" />
          <stop offset="65%" style="stop-color: var(--twin-color-accent); stop-opacity: 0.9" />
          <stop offset="100%" style="stop-color: var(--twin-color-highlight); stop-opacity: 1" />
        </linearGradient>
      </defs>
    </svg>

    <!-- Full-width brushed backdrop chassis + volumetric ambient light wash -->
    <div class="twin-header__backdrop" aria-hidden="true">
      <span class="twin-header__ambient-glow" />
      <span v-if="animated && variant !== 'minimal-tactical'" class="twin-header__scan-trace" />
    </div>

    <!-- =========================================================================
         CENTERED ARCHITECTURAL MODES (6 styles)
         True mathematical 3-column centering (1fr auto 1fr) + non-stretched 1:1
         machined SVG end-caps welded directly onto the content-fitted center core!
         ========================================================================= -->
    <div v-if="isCentered" class="twin-header__grid-centered">
      <!-- LEFT WING: docked slot controls + seamless tapered conduit rail -->
      <div class="twin-header__wing twin-header__wing--left">
        <div v-if="$slots.left" class="twin-header__wing-tray">
          <slot name="left" />
        </div>
        <div class="twin-header__conduit twin-header__conduit--left" aria-hidden="true">
          <span class="twin-header__conduit-line" />
          <span class="twin-header__conduit-sub" />
        </div>
      </div>

      <!-- CENTERPIECE SCULPTURE: Left 1:1 SVG Cap + Welded Center Core + Mirrored Right 1:1 SVG Cap -->
      <div class="twin-header__sculpture">
        <!-- LEFT MACHINED END-CAP (fixed pixel width, zero stretching, open weld edge!) -->
        <svg
          v-if="variant === 'reactor-spine'"
          class="twin-header__cap twin-header__cap--left"
          viewBox="0 0 64 70"
          aria-hidden="true"
        >
          <!-- Stepped metallic shoulder armor (open weld side at x=64) -->
          <polygon points="64,3 24,3 4,34 22,64 64,64" :fill="`url(#${metalGradId})`" />
          <!-- Inner recessed fill (no closing vertical stroke at x=64) -->
          <polygon points="64,8 28,8 12,34 26,59 64,59" fill="rgba(var(--twin-color-canvas-rgb), 0.34)" />
          <polyline
            points="64,8 28,8 12,34 26,59 64,59"
            fill="none"
            stroke="rgba(var(--twin-color-accent-rgb), 0.35)"
            stroke-width="1"
          />
          <!-- Top metallic rim specular highlight -->
          <polyline points="24,3.5 64,3.5" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1" />
          <!-- Outer armored contour -->
          <polyline
            points="64,3 24,3 4,34 22,64 64,64"
            fill="none"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.4"
          />
          <!-- Lower luminous spine elbow seamlessly meeting left conduit at y=55 -->
          <polyline
            points="0,55 15,55 23,64 64,64"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-width="2"
          />
          <!-- Subtle diagonal energy louvers outside title bay -->
          <polygon points="18,22 24,22 18,34 12,34" fill="var(--twin-color-accent)" fill-opacity="0.58" />
          <polygon points="27,22 31,22 25,34 21,34" fill="var(--twin-color-highlight)" fill-opacity="0.34" />
        </svg>

        <svg
          v-else-if="variant === 'crown-reactor'"
          class="twin-header__cap twin-header__cap--left"
          viewBox="0 0 74 72"
          aria-hidden="true"
        >
          <!-- Outer flared crown wing -->
          <polygon points="74,2 30,2 6,42 22,64 36,68 74,68" :fill="`url(#${metalGradId})`" />
          <!-- Inner visor cheek (open weld edge at x=74) -->
          <polygon points="74,9 36,9 18,39 30,61 74,61" fill="rgba(var(--twin-color-canvas-rgb), 0.38)" />
          <polyline
            points="74,9 36,9 18,39 30,61 74,61"
            fill="none"
            stroke="rgba(var(--twin-color-accent-rgb), 0.45)"
            stroke-width="1.1"
          />
          <!-- Outer bevel stroke -->
          <polyline
            points="74,2 30,2 6,42 22,64 36,68 74,68"
            fill="none"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.4"
          />
          <!-- Flared aerodynamic energy fin -->
          <polygon points="4,22 14,22 26,48 16,48" fill="var(--twin-color-accent)" fill-opacity="0.34" />
          <!-- Stepped lower reactor glow pipe meeting left conduit at y=56 -->
          <polyline
            points="0,56 15,56 24,65 36,68.5 74,68.5"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-width="2.2"
          />
          <polyline points="30,2.5 74,2.5" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1" />
        </svg>

        <svg
          v-else-if="variant === 'command-console'"
          class="twin-header__cap twin-header__cap--left"
          viewBox="0 0 60 70"
          aria-hidden="true"
        >
          <!-- Recessed inner bay continuation -->
          <polygon points="60,5 32,5 46,65 60,65" fill="rgba(var(--twin-color-bg-rgb), 0.96)" />
          <!-- Heavy slanted armored bulkhead pillar (1:1 aspect ratio -> crisp round rivets!) -->
          <polygon
            points="6,4 36,4 52,66 22,66"
            :fill="`url(#${pillarGradId})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.35"
          />
          <!-- Metallic edge bevel catchlight -->
          <line x1="9" y1="6" x2="24" y2="64" stroke="rgba(255,255,255,0.24)" stroke-width="1.2" />
          <line x1="34" y1="6" x2="49" y2="64" stroke="rgba(0,0,0,0.42)" stroke-width="1.5" />
          <!-- 3 True Circular Machined Industrial Rivets -->
          <g>
            <circle cx="23" cy="17" r="4.2" fill="rgba(var(--twin-color-canvas-rgb), 0.85)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
            <circle cx="23" cy="17" r="2.1" fill="var(--twin-color-accent)" />
            <circle cx="22.2" cy="16.2" r="0.8" fill="#ffffff" fill-opacity="0.7" />

            <circle cx="29" cy="35" r="4.2" fill="rgba(var(--twin-color-canvas-rgb), 0.85)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
            <circle cx="29" cy="35" r="2.1" fill="var(--twin-color-highlight)" />
            <circle cx="28.2" cy="34.2" r="0.8" fill="#ffffff" fill-opacity="0.7" />

            <circle cx="35" cy="53" r="4.2" fill="rgba(var(--twin-color-canvas-rgb), 0.85)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
            <circle cx="35" cy="53" r="2.1" fill="var(--twin-color-accent)" />
            <circle cx="34.2" cy="52.2" r="0.8" fill="#ffffff" fill-opacity="0.7" />
          </g>
          <!-- Lower locking beam join -->
          <line x1="48" y1="65.5" x2="60" y2="65.5" stroke="var(--twin-color-accent)" stroke-width="2.5" />
        </svg>

        <svg
          v-else-if="variant === 'horizon-wings'"
          class="twin-header__cap twin-header__cap--left twin-header__cap--wide"
          viewBox="0 0 88 70"
          aria-hidden="true"
        >
          <!-- Sweeping tapered optical wing blade seamlessly meeting left conduit at y=55 -->
          <path
            d="M 88 61 L 46 61 Q 28 61 14 55 L 0 55"
            fill="none"
            :stroke="`url(#${wingBladeGradId})`"
            stroke-width="2.2"
            stroke-linecap="round"
          />
          <path
            d="M 88 65.5 L 50 65.5 Q 35 65.5 22 59"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.45"
            stroke-width="1.2"
          />
          <!-- Tapered translucent aero wing body -->
          <polygon
            points="88,12 52,12 30,54 88,60"
            fill="rgba(var(--twin-color-accent-rgb), 0.06)"
          />
          <!-- Crisp outer micro-chevrons (cleanly OUTSIDE the title bay!) -->
          <polyline points="42,24 34,35 42,46" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.85" />
          <polyline points="32,27 26,35 32,43" fill="none" stroke="var(--twin-color-highlight)" stroke-width="1.2" stroke-opacity="0.5" />
          <polyline points="23,30 19,35 23,40" fill="none" stroke="var(--twin-color-highlight)" stroke-width="1" stroke-opacity="0.28" />
        </svg>

        <svg
          v-else-if="variant === 'matrix-beam'"
          class="twin-header__cap twin-header__cap--left twin-header__cap--wide"
          viewBox="0 0 82 70"
          aria-hidden="true"
        >
          <!-- Chamfered edge of central glass visor -->
          <polygon
            points="82,8 68,8 58,20 58,62 82,62"
            fill="rgba(var(--twin-color-panel-rgb), 0.72)"
          />
          <polyline
            points="82,8 68,8 58,20 58,62 82,62"
            fill="none"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.3"
          />
          <!-- Graduated crisp 1:1 vertical LED spectrum pillars (strictly OUTSIDE visor) -->
          <g class="twin-header__matrix-bars">
            <rect x="48" y="16" width="5" height="44" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.95" />
            <rect x="40" y="22" width="5" height="38" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.78" />
            <rect x="32" y="28" width="5" height="32" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.6" />
            <rect x="24" y="34" width="5" height="26" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.44" />
            <rect x="16" y="40" width="5" height="20" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.3" />
            <rect x="8" y="46" width="5" height="14" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.18" />
          </g>
          <line x1="0" y1="64" x2="82" y2="64" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.7" />
        </svg>

        <svg
          v-else
          class="twin-header__cap twin-header__cap--left twin-header__cap--slim"
          viewBox="0 0 28 70"
          aria-hidden="true"
        >
          <!-- Minimal Tactical clean corner L-brackets -->
          <polyline points="24,14 14,14 14,24" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.4" stroke-opacity="0.7" />
          <polyline points="24,56 14,56 14,46" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.4" stroke-opacity="0.7" />
        </svg>

        <!-- WELDED CENTER CORE DECK (dynamically fits title width, seamless gradient + volumetric glow!) -->
        <div class="twin-header__core">
          <!-- Crown top crest notch for crown-reactor & reactor-spine -->
          <span
            v-if="variant === 'crown-reactor' || variant === 'reactor-spine'"
            class="twin-header__core-crest"
            aria-hidden="true"
          />

          <div class="twin-header__center-brand">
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

          <!-- White-hot feathered bottom energy beam -->
          <span class="twin-header__core-beam" aria-hidden="true" />
        </div>

        <!-- RIGHT MACHINED END-CAP (100% mathematically mirrored clone of Left Cap!) -->
        <svg
          v-if="variant === 'reactor-spine'"
          class="twin-header__cap twin-header__cap--right"
          viewBox="0 0 64 70"
          aria-hidden="true"
        >
          <polygon points="64,3 24,3 4,34 22,64 64,64" :fill="`url(#${metalGradId})`" />
          <polygon points="64,8 28,8 12,34 26,59 64,59" fill="rgba(var(--twin-color-canvas-rgb), 0.34)" />
          <polyline
            points="64,8 28,8 12,34 26,59 64,59"
            fill="none"
            stroke="rgba(var(--twin-color-accent-rgb), 0.35)"
            stroke-width="1"
          />
          <polyline points="24,3.5 64,3.5" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1" />
          <polyline
            points="64,3 24,3 4,34 22,64 64,64"
            fill="none"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.4"
          />
          <polyline
            points="0,55 15,55 23,64 64,64"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-width="2"
          />
          <polygon points="18,22 24,22 18,34 12,34" fill="var(--twin-color-accent)" fill-opacity="0.58" />
          <polygon points="27,22 31,22 25,34 21,34" fill="var(--twin-color-highlight)" fill-opacity="0.34" />
        </svg>

        <svg
          v-else-if="variant === 'crown-reactor'"
          class="twin-header__cap twin-header__cap--right"
          viewBox="0 0 74 72"
          aria-hidden="true"
        >
          <polygon points="74,2 30,2 6,42 22,64 36,68 74,68" :fill="`url(#${metalGradId})`" />
          <polygon points="74,9 36,9 18,39 30,61 74,61" fill="rgba(var(--twin-color-canvas-rgb), 0.38)" />
          <polyline
            points="74,9 36,9 18,39 30,61 74,61"
            fill="none"
            stroke="rgba(var(--twin-color-accent-rgb), 0.45)"
            stroke-width="1.1"
          />
          <polyline
            points="74,2 30,2 6,42 22,64 36,68 74,68"
            fill="none"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.4"
          />
          <polygon points="4,22 14,22 26,48 16,48" fill="var(--twin-color-accent)" fill-opacity="0.34" />
          <polyline
            points="0,56 15,56 24,65 36,68.5 74,68.5"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-width="2.2"
          />
          <polyline points="30,2.5 74,2.5" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1" />
        </svg>

        <svg
          v-else-if="variant === 'command-console'"
          class="twin-header__cap twin-header__cap--right"
          viewBox="0 0 60 70"
          aria-hidden="true"
        >
          <polygon points="60,5 32,5 46,65 60,65" fill="rgba(var(--twin-color-bg-rgb), 0.96)" />
          <polygon
            points="6,4 36,4 52,66 22,66"
            :fill="`url(#${pillarGradId})`"
            stroke="var(--twin-color-border-strong)"
            stroke-width="1.35"
          />
          <line x1="9" y1="6" x2="24" y2="64" stroke="rgba(255,255,255,0.24)" stroke-width="1.2" />
          <line x1="34" y1="6" x2="49" y2="64" stroke="rgba(0,0,0,0.42)" stroke-width="1.5" />
          <g>
            <circle cx="23" cy="17" r="4.2" fill="rgba(var(--twin-color-canvas-rgb), 0.85)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
            <circle cx="23" cy="17" r="2.1" fill="var(--twin-color-accent)" />
            <circle cx="22.2" cy="16.2" r="0.8" fill="#ffffff" fill-opacity="0.7" />

            <circle cx="29" cy="35" r="4.2" fill="rgba(var(--twin-color-canvas-rgb), 0.85)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
            <circle cx="29" cy="35" r="2.1" fill="var(--twin-color-highlight)" />
            <circle cx="28.2" cy="34.2" r="0.8" fill="#ffffff" fill-opacity="0.7" />

            <circle cx="35" cy="53" r="4.2" fill="rgba(var(--twin-color-canvas-rgb), 0.85)" stroke="var(--twin-color-border-subtle)" stroke-width="1" />
            <circle cx="35" cy="53" r="2.1" fill="var(--twin-color-accent)" />
            <circle cx="34.2" cy="52.2" r="0.8" fill="#ffffff" fill-opacity="0.7" />
          </g>
          <line x1="48" y1="65.5" x2="60" y2="65.5" stroke="var(--twin-color-accent)" stroke-width="2.5" />
        </svg>

        <svg
          v-else-if="variant === 'horizon-wings'"
          class="twin-header__cap twin-header__cap--right twin-header__cap--wide"
          viewBox="0 0 88 70"
          aria-hidden="true"
        >
          <path
            d="M 88 61 L 46 61 Q 28 61 14 55 L 0 55"
            fill="none"
            :stroke="`url(#${wingBladeGradId})`"
            stroke-width="2.2"
            stroke-linecap="round"
          />
          <path
            d="M 88 65.5 L 50 65.5 Q 35 65.5 22 59"
            fill="none"
            stroke="var(--twin-color-accent)"
            stroke-opacity="0.45"
            stroke-width="1.2"
          />
          <polygon points="88,12 52,12 30,54 88,60" fill="rgba(var(--twin-color-accent-rgb), 0.06)" />
          <polyline points="42,24 34,35 42,46" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.85" />
          <polyline points="32,27 26,35 32,43" fill="none" stroke="var(--twin-color-highlight)" stroke-width="1.2" stroke-opacity="0.5" />
          <polyline points="23,30 19,35 23,40" fill="none" stroke="var(--twin-color-highlight)" stroke-width="1" stroke-opacity="0.28" />
        </svg>

        <svg
          v-else-if="variant === 'matrix-beam'"
          class="twin-header__cap twin-header__cap--right twin-header__cap--wide"
          viewBox="0 0 82 70"
          aria-hidden="true"
        >
          <polygon points="82,8 68,8 58,20 58,62 82,62" fill="rgba(var(--twin-color-panel-rgb), 0.72)" />
          <polyline points="82,8 68,8 58,20 58,62 82,62" fill="none" stroke="var(--twin-color-border-strong)" stroke-width="1.3" />
          <g class="twin-header__matrix-bars">
            <rect x="48" y="16" width="5" height="44" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.95" />
            <rect x="40" y="22" width="5" height="38" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.78" />
            <rect x="32" y="28" width="5" height="32" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.6" />
            <rect x="24" y="34" width="5" height="26" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.44" />
            <rect x="16" y="40" width="5" height="20" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.3" />
            <rect x="8" y="46" width="5" height="14" rx="0.5" :fill="`url(#${beamGradId})`" fill-opacity="0.18" />
          </g>
          <line x1="0" y1="64" x2="82" y2="64" stroke="var(--twin-color-accent)" stroke-width="1.6" stroke-opacity="0.7" />
        </svg>

        <svg
          v-else
          class="twin-header__cap twin-header__cap--right twin-header__cap--slim"
          viewBox="0 0 28 70"
          aria-hidden="true"
        >
          <polyline points="24,14 14,14 14,24" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.4" stroke-opacity="0.7" />
          <polyline points="24,56 14,56 14,46" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.4" stroke-opacity="0.7" />
        </svg>
      </div>

      <!-- RIGHT WING: seamless conduit rail + docked actions & status capsule -->
      <div class="twin-header__wing twin-header__wing--right">
        <div class="twin-header__conduit twin-header__conduit--right" aria-hidden="true">
          <span class="twin-header__conduit-line" />
          <span class="twin-header__conduit-sub" />
        </div>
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

    <!-- =========================================================================
         LEFT-ANCHORED / 3-BAY MODULAR BRIDGE MODES (left-forge / chassis-bridge / beacon-deck)
         Every deck hugs its real content naturally + welded 1:1 SVG bevel joints!
         ========================================================================= -->
    <div v-else class="twin-header__flex-left">
      <!-- BAY 1: Forged Left Brand Housing + Welded 1:1 Diagonal Vent Shoulder -->
      <div class="twin-header__forge-unit">
        <div class="twin-header__forge-body">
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

          <span class="twin-header__forge-keel" aria-hidden="true" />
        </div>

        <!-- 1:1 Fixed-Aspect Forged 45° Shoulder + Graduated Cooling Louvers -->
        <svg class="twin-header__forge-cap" viewBox="0 0 68 70" aria-hidden="true">
          <polygon points="0,0 38,0 14,69 0,69" :fill="`url(#${metalGradId})`" />
          <polyline points="0,69 14,69 38,0" fill="none" stroke="var(--twin-color-accent)" stroke-width="1.6" />
          <line x1="0" y1="68" x2="14" y2="68" stroke="var(--twin-color-accent)" stroke-width="2.5" />
          <!-- Crisp 1:1 diagonal cooling vents -->
          <polygon points="44,8 51,8 31,62 24,62" fill="var(--twin-color-accent)" fill-opacity="0.58" />
          <polygon points="55,8 60,8 40,62 35,62" fill="var(--twin-color-accent)" fill-opacity="0.32" />
          <polygon points="63,8 66,8 46,62 43,62" fill="var(--twin-color-highlight)" fill-opacity="0.18" />
        </svg>
      </div>

      <!-- BAY 2: Optional Recessed Bridge / Beacon Modular Bay -->
      <div
        v-if="$slots.center"
        class="twin-header__bridge-bay"
        :class="{
          'twin-header__bridge-bay--chassis': variant === 'chassis-bridge',
          'twin-header__bridge-bay--beacon': variant === 'beacon-deck',
        }"
      >
        <slot name="center" />
      </div>
      <div v-else class="twin-header__bridge-spacer" aria-hidden="true" />

      <!-- BAY 3: Docked Right Actions & Status Deck -->
      <div class="twin-header__right-deck">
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
  --hdr-bay-shadow: rgba(0, 0, 0, 0.36);

  position: relative;
  width: 100%;
  height: var(--twin-header-height);
  min-height: 66px;
  display: flex;
  align-items: stretch;
  z-index: var(--twin-z-header);
  user-select: none;
  overflow: hidden;
}

:global([data-twin-mode='light']) .twin-header {
  --hdr-rim-hi: rgba(255, 255, 255, 0.9);
  --hdr-hot-core: var(--twin-color-accent);
  --hdr-bay-shadow: rgba(15, 23, 42, 0.1);
}

.twin-header--compact {
  height: 60px;
  min-height: 58px;
}

.twin-header__defs {
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
}

/* =========================================================
   FULL-WIDTH BRUSHED BACKDROP & VOLUMETRIC AMBIENT GLOW
   ========================================================= */
.twin-header__backdrop {
  position: absolute;
  inset: 0 0 6px 0;
  z-index: 0;
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-canvas-rgb), 0.96) 0%,
    rgba(var(--twin-color-bg-rgb), 0.92) 72%,
    rgba(var(--twin-color-panel-rgb), 0.86) 100%
  );
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--hdr-rim-hi);
  border-bottom: 1px solid var(--twin-color-border-subtle);
  box-shadow: 0 8px 24px var(--hdr-bay-shadow);
  pointer-events: none;
}

.twin-header--minimal-tactical .twin-header__backdrop {
  inset: 0 0 2px 0;
  background: rgba(var(--twin-color-bg-rgb), 0.78);
  backdrop-filter: blur(16px);
  box-shadow: 0 4px 14px var(--hdr-bay-shadow);
}

.twin-header--horizon-wings .twin-header__backdrop {
  inset: 0 0 8px 0;
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-canvas-rgb), 0.92) 0%,
    rgba(var(--twin-color-bg-rgb), 0.78) 100%
  );
  border-bottom-color: rgba(var(--twin-color-accent-rgb), 0.18);
}

.twin-header__ambient-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    ellipse 44% 115% at 50% 100%,
    rgba(var(--twin-color-accent-rgb), 0.24) 0%,
    rgba(var(--twin-color-accent-rgb), 0.08) 45%,
    transparent 74%
  );
}

.twin-header--left-split .twin-header__ambient-glow {
  background: radial-gradient(
    ellipse 36% 120% at 18% 100%,
    rgba(var(--twin-color-accent-rgb), 0.24) 0%,
    rgba(var(--twin-color-accent-rgb), 0.06) 52%,
    transparent 78%
  );
}

.twin-header--minimal-tactical .twin-header__ambient-glow {
  opacity: 0.38;
}

.twin-header__scan-trace {
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 20%;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--twin-color-accent), transparent);
  opacity: 0.85;
  animation: twinScanSweep 5.6s linear infinite;
}

/* =========================================================
   CENTERED 3-COLUMN ARCHITECTURE (1fr auto 1fr)
   ========================================================= */
.twin-header__grid-centered {
  position: relative;
  z-index: 2;
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: stretch;
  padding: 0 18px;
  min-width: 0;
}

.twin-header__wing {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding-bottom: 6px;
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

/* Continuous horizontal light conduit rails connecting wings directly into center shoulder elbows */
.twin-header__conduit {
  flex: 1 1 auto;
  min-width: 14px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 4px;
  height: 100%;
  padding-bottom: 9px;
  pointer-events: none;
}

.twin-header--command-console .twin-header__conduit,
.twin-header--minimal-tactical .twin-header__conduit {
  justify-content: center;
  padding-bottom: 0;
}

.twin-header--matrix-beam .twin-header__conduit {
  padding-bottom: 2px;
}

.twin-header__conduit-line {
  display: block;
  width: 100%;
  height: 1.5px;
}

.twin-header__conduit--left .twin-header__conduit-line {
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(var(--twin-color-highlight-rgb), 0.3) 35%,
    rgba(var(--twin-color-accent-rgb), 0.82) 100%
  );
}

.twin-header__conduit--right .twin-header__conduit-line {
  background: linear-gradient(
    270deg,
    transparent 0%,
    rgba(var(--twin-color-highlight-rgb), 0.3) 35%,
    rgba(var(--twin-color-accent-rgb), 0.82) 100%
  );
}

.twin-header__conduit-sub {
  display: block;
  width: 68%;
  height: 1px;
  opacity: 0.45;
}

.twin-header__conduit--left .twin-header__conduit-sub {
  margin-left: auto;
  background: linear-gradient(90deg, transparent, var(--twin-color-highlight));
}

.twin-header__conduit--right .twin-header__conduit-sub {
  margin-right: auto;
  background: linear-gradient(270deg, transparent, var(--twin-color-highlight));
}

.twin-header--minimal-tactical .twin-header__conduit {
  opacity: 0.28;
}

/* =========================================================
   CENTERPIECE SCULPTURE: 1:1 SVG Caps + Welded Core Deck
   ========================================================= */
.twin-header__sculpture {
  position: relative;
  display: inline-flex;
  align-items: stretch;
  justify-content: center;
  height: 100%;
  max-width: min(820px, 58vw);
  filter: drop-shadow(0 6px 16px rgba(var(--twin-color-canvas-rgb), 0.48));
}

.twin-header--minimal-tactical .twin-header__sculpture {
  filter: none;
}

.twin-header__cap {
  flex: 0 0 auto;
  width: 64px;
  height: 100%;
  display: block;
  pointer-events: none;
}

.twin-header--crown-reactor .twin-header__cap {
  width: 72px;
}

.twin-header--command-console .twin-header__cap {
  width: 58px;
}

.twin-header__cap--wide {
  width: 82px;
}

.twin-header__cap--slim {
  width: 26px;
}

.twin-header__cap--right {
  transform: scaleX(-1);
}

/* Welded Center Core Deck (joins seamlessly with left/right caps at -1px) */
.twin-header__core {
  position: relative;
  margin: 0 -1px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 24px 7px;
  min-width: 0;
}

/* Per-variant Center Core Surface Materiality (exact stop alignment with 1:1 SVG caps) */
.twin-header--reactor-spine .twin-header__core {
  margin-top: 3px;
  margin-bottom: 6px;
  padding: 2px 26px 5px;
  background:
    radial-gradient(ellipse 85% 90% at 50% 100%, rgba(var(--twin-color-accent-rgb), 0.22), transparent 72%),
    linear-gradient(
      180deg,
      rgba(var(--twin-color-panel-rgb), 0.96) 0%,
      rgba(var(--twin-color-panel-rgb), 0.95) 52%,
      rgba(var(--twin-color-bg-rgb), 0.98) 100%
    );
  border-top: 1.5px solid var(--twin-color-border-strong);
  border-bottom: 2px solid var(--twin-color-accent);
  box-shadow:
    inset 0 1px 0 var(--hdr-rim-hi),
    inset 0 -10px 22px rgba(var(--twin-color-accent-rgb), 0.16);
}

.twin-header--crown-reactor .twin-header__core {
  margin-top: 2px;
  margin-bottom: 3px;
  padding: 5px 28px 6px;
  background:
    radial-gradient(ellipse 90% 95% at 50% 100%, rgba(var(--twin-color-accent-rgb), 0.26), transparent 70%),
    linear-gradient(
      180deg,
      rgba(var(--twin-color-panel-rgb), 0.96) 0%,
      rgba(var(--twin-color-panel-rgb), 0.95) 54%,
      rgba(var(--twin-color-bg-rgb), 0.98) 100%
    );
  border-top: 1.5px solid var(--twin-color-border-strong);
  border-bottom: 2.2px solid var(--twin-color-accent);
  box-shadow:
    inset 0 1px 0 var(--hdr-rim-hi),
    inset 0 -14px 26px rgba(var(--twin-color-accent-rgb), 0.2);
}

.twin-header--command-console .twin-header__core {
  margin-top: 5px;
  margin-bottom: 5px;
  padding: 2px 26px 5px;
  background:
    radial-gradient(rgba(var(--twin-color-highlight-rgb), 0.1) 1px, transparent 1px),
    radial-gradient(ellipse 80% 85% at 50% 100%, rgba(var(--twin-color-accent-rgb), 0.2), transparent 72%),
    linear-gradient(180deg, rgba(var(--twin-color-bg-rgb), 0.97) 0%, rgba(var(--twin-color-canvas-rgb), 0.98) 100%);
  background-size: 8px 8px, 100% 100%, 100% 100%;
  border-top: 1.5px solid var(--twin-color-border-strong);
  border-bottom: 2.5px solid var(--twin-color-accent);
  box-shadow:
    inset 0 2px 8px var(--hdr-bay-shadow),
    inset 0 -8px 18px rgba(var(--twin-color-accent-rgb), 0.16);
}

.twin-header--horizon-wings .twin-header__core {
  margin-top: 4px;
  margin-bottom: 8px;
  padding: 2px 20px 6px;
  background: radial-gradient(
    ellipse 95% 110% at 50% 100%,
    rgba(var(--twin-color-accent-rgb), 0.18) 0%,
    rgba(var(--twin-color-accent-rgb), 0.04) 55%,
    transparent 82%
  );
  border-bottom: 2px solid var(--twin-color-accent);
}

.twin-header--matrix-beam .twin-header__core {
  margin-top: 8px;
  margin-bottom: 8px;
  padding: 2px 24px 4px;
  background:
    radial-gradient(ellipse 85% 95% at 50% 100%, rgba(var(--twin-color-accent-rgb), 0.18), transparent 75%),
    rgba(var(--twin-color-panel-rgb), 0.72);
  border-top: 1.2px solid var(--twin-color-border-strong);
  border-bottom: 2px solid var(--twin-color-accent);
  box-shadow: inset 0 1px 0 var(--hdr-rim-hi);
}

.twin-header--minimal-tactical .twin-header__core {
  padding: 2px 14px 4px;
}

/* Top machined crest micro-plate */
.twin-header__core-crest {
  position: absolute;
  top: -1px;
  left: 50%;
  transform: translateX(-50%);
  width: 112px;
  height: 4px;
  background: linear-gradient(
    90deg,
    transparent,
    var(--twin-color-accent) 20%,
    var(--hdr-hot-core) 50%,
    var(--twin-color-accent) 80%,
    transparent
  );
  box-shadow: 0 0 10px rgba(var(--twin-color-accent-rgb), 0.7);
}

.twin-header--crown-reactor .twin-header__core-crest {
  width: 148px;
  height: 5px;
  clip-path: polygon(0 0, 100% 0, calc(100% - 8px) 100%, 8px 100%);
}

/* White-hot centered bottom energy filament */
.twin-header__core-beam {
  position: absolute;
  bottom: -2px;
  left: 12%;
  right: 12%;
  height: 2.5px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--twin-color-accent) 22%,
    var(--hdr-hot-core) 50%,
    var(--twin-color-accent) 78%,
    transparent 100%
  );
  box-shadow: 0 0 14px rgba(var(--twin-color-accent-rgb), 0.85);
  pointer-events: none;
}

.twin-header--minimal-tactical .twin-header__core-beam {
  bottom: 2px;
  left: 24%;
  right: 24%;
  height: 2px;
  box-shadow: 0 0 8px rgba(var(--twin-color-accent-rgb), 0.55);
}

.twin-header__center-brand {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 0;
}

/* =========================================================
   LEFT-ANCHORED / 3-BAY BRIDGE MODES
   ========================================================= */
.twin-header__flex-left {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 10px;
  padding-right: 18px;
  min-width: 0;
}

.twin-header__forge-unit {
  display: inline-flex;
  align-items: stretch;
  flex: 0 1 auto;
  min-width: 0;
  filter: drop-shadow(0 4px 12px var(--hdr-bay-shadow));
}

.twin-header__forge-body {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 11px;
  padding: 2px 18px 6px 20px;
  min-width: 0;
  background:
    radial-gradient(ellipse 80% 100% at 30% 100%, rgba(var(--twin-color-accent-rgb), 0.16), transparent 72%),
    linear-gradient(
      180deg,
      rgba(var(--twin-color-panel-rgb), 0.98) 0%,
      rgba(var(--twin-color-bg-rgb), 0.97) 100%
    );
  border-top: 1px solid var(--hdr-rim-hi);
  border-bottom: 2px solid var(--twin-color-accent);
  box-shadow: inset 0 -8px 18px rgba(var(--twin-color-accent-rgb), 0.12);
}

.twin-header__forge-keel {
  position: absolute;
  left: 18px;
  bottom: -2px;
  width: 55%;
  max-width: 260px;
  height: 2.5px;
  background: linear-gradient(90deg, var(--twin-color-accent), var(--hdr-hot-core) 45%, transparent);
  box-shadow: 0 0 10px rgba(var(--twin-color-accent-rgb), 0.75);
}

.twin-header__forge-cap {
  flex: 0 0 auto;
  width: 66px;
  height: 100%;
  margin-left: -1px;
  display: block;
  pointer-events: none;
}

/* Recessed Middle Modular Bridge / Beacon Bay */
.twin-header__bridge-bay {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  max-width: 640px;
  margin-bottom: 5px;
  padding: 5px 16px;
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid var(--twin-color-border-subtle);
  box-shadow: inset 0 2px 8px var(--hdr-bay-shadow);
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px));
}

.twin-header__bridge-bay--beacon {
  background:
    radial-gradient(ellipse 80% 120% at 50% 100%, rgba(var(--twin-color-accent-rgb), 0.14), transparent 72%),
    rgba(var(--twin-color-panel-rgb), 0.58);
  border-bottom: 1.5px solid var(--twin-color-border-strong);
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
  padding-bottom: 6px;
}

/* =========================================================
   TYPOGRAPHY, BRAND MARK & INTEGRATED METADATA DOCK
   ========================================================= */
.twin-header__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  filter: drop-shadow(0 0 8px rgba(var(--twin-color-accent-rgb), 0.45));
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
  text-shadow: 0 0 18px rgba(var(--twin-color-accent-rgb), 0.28);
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

/* Integrated beveled cockpit status dock */
.twin-header__meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-panel-rgb), 0.88) 0%,
    rgba(var(--twin-color-canvas-rgb), 0.82) 100%
  );
  border: 1px solid var(--twin-color-border-subtle);
  box-shadow: inset 0 1px 0 var(--hdr-rim-hi);
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
}

.twin-header--minimal-tactical .twin-header__meta {
  background: transparent;
  clip-path: none;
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

/* Subtle matrix bar breathing animation (honors reduced motion) */
@keyframes twinMatrixBreath {
  0%,
  100% {
    opacity: 0.95;
  }
  50% {
    opacity: 0.55;
  }
}

.twin-header--animated .twin-header__matrix-bars rect:nth-child(odd) {
  animation: twinMatrixBreath 2.8s ease-in-out infinite;
}

.twin-header--animated .twin-header__matrix-bars rect:nth-child(even) {
  animation: twinMatrixBreath 2.8s ease-in-out 1.4s infinite;
}

@media (max-width: 1440px) {
  .twin-header__grid-centered {
    padding: 0 12px;
  }

  .twin-header__cap {
    width: 44px;
  }

  .twin-header__cap--wide {
    width: 56px;
  }

  .twin-header__core {
    padding-left: 14px;
    padding-right: 14px;
  }

  .twin-header__conduit,
  .twin-header__subtitle,
  .twin-header__timestamp,
  .twin-header__meta-sep {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .twin-header__scan-trace,
  .twin-header--animated .twin-header__matrix-bars rect {
    animation: none;
  }

  .twin-header__scan-trace {
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-header__scan-trace,
[data-twin-motion='reduced'] .twin-header--animated .twin-header__matrix-bars rect {
  animation: none;
}

[data-twin-motion='reduced'] .twin-header__scan-trace {
  display: none;
}
</style>
