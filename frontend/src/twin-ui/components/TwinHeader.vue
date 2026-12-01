<script setup lang="ts">
import { computed, useId } from 'vue'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'
import type { TwinHeaderVariant } from './headerVariants'

const uid = useId()
const crownBgId = `crown-bg-${uid}`
const crownStrokeId = `crown-stroke-${uid}`
const bevelBgId = `bevel-bg-${uid}`
const bevelAccentId = `bevel-accent-${uid}`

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
  variant: 'left-bevel',
  showBrandMark: true,
  compact: false,
  animated: true,
})

const isCentered = computed(() =>
  props.variant === 'center-crown' ||
  props.variant === 'center-wings' ||
  props.variant === 'center-console' ||
  props.variant === 'minimal-hud',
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
        'twin-header--compact': compact,
        'twin-header--animated': animated,
      },
    ]"
    :data-header-variant="variant"
    role="banner"
  >
    <!-- Variant 1: Center Command Crown SVG (symmetric trapezoid crown + mirrored wings) -->
    <svg
      v-if="variant === 'center-crown'"
      class="twin-header__frame"
      viewBox="0 0 1920 72"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="crownBgId" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#091322" stop-opacity="0.97" />
          <stop offset="100%" stop-color="#14263F" stop-opacity="0.92" />
        </linearGradient>
        <linearGradient :id="crownStrokeId" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#2A3A4F" stop-opacity="0.8" />
          <stop offset="30%" stop-color="#1BA7FF" stop-opacity="0.72" />
          <stop offset="50%" stop-color="#00D8FF" stop-opacity="1" />
          <stop offset="70%" stop-color="#1BA7FF" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#2A3A4F" stop-opacity="0.8" />
        </linearGradient>
      </defs>
      <polygon
        points="0,0 1920,0 1920,48 1898,56 1320,56 1286,70 634,70 600,56 22,56 0,48"
        :fill="`url(#${crownBgId})`"
      />
      <polygon
        points="612,0 1308,0 1280,68 640,68"
        fill="rgba(0, 216, 255, 0.06)"
      />
      <polyline
        points="0,48 22,56 600,56 634,70 1286,70 1320,56 1898,56 1920,48"
        fill="none"
        :stroke="`url(#${crownStrokeId})`"
        stroke-width="1.6"
        vector-effect="non-scaling-stroke"
      />
      <line x1="658" y1="69" x2="1262" y2="69" stroke="#00D8FF" stroke-width="3" />
      <polyline points="602,12 634,62" stroke="#00D8FF" stroke-opacity="0.45" stroke-width="1.5" />
      <polyline points="1318,12 1286,62" stroke="#00D8FF" stroke-opacity="0.45" stroke-width="1.5" />
      <line x1="0" y1="1" x2="1920" y2="1" stroke="rgba(110, 200, 255, 0.25)" stroke-width="1" />
    </svg>

    <!-- Variant 2: Center Wings Rail SVG -->
    <svg
      v-else-if="variant === 'center-wings'"
      class="twin-header__frame"
      viewBox="0 0 1920 72"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        points="0,0 1920,0 1920,54 1340,54 1318,66 602,66 580,54 0,54"
        fill="rgba(10, 20, 35, 0.92)"
      />
      <polyline
        points="0,50 572,50 598,66 1322,66 1348,50 1920,50"
        fill="none"
        stroke="rgba(110, 200, 255, 0.45)"
        stroke-width="1.2"
        vector-effect="non-scaling-stroke"
      />
      <polyline
        points="160,57 564,57 592,70 1328,70 1356,57 1760,57"
        fill="none"
        stroke="rgba(0, 216, 255, 0.34)"
        stroke-width="1"
        vector-effect="non-scaling-stroke"
      />
      <line x1="760" y1="66" x2="1160" y2="66" stroke="#00D8FF" stroke-width="2.5" />
      <polygon points="560,6 590,6 576,20 546,20" fill="rgba(0, 216, 255, 0.22)" />
      <polygon points="1360,6 1330,6 1344,20 1374,20" fill="rgba(0, 216, 255, 0.22)" />
    </svg>

    <!-- Variant 3: Center Precision Console SVG -->
    <svg
      v-else-if="variant === 'center-console'"
      class="twin-header__frame"
      viewBox="0 0 1920 72"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="1920" height="68" fill="rgba(11, 18, 32, 0.94)" />
      <line x1="0" y1="67" x2="1920" y2="67" stroke="#2A3A4F" stroke-width="1.5" />
      <line x1="620" y1="67" x2="1300" y2="67" stroke="#00D8FF" stroke-width="2" />
      <line x1="620" y1="2" x2="1300" y2="2" stroke="rgba(0, 216, 255, 0.55)" stroke-width="2" />
      <polyline points="620,12 620,2 642,2" fill="none" stroke="#00D8FF" stroke-width="2" />
      <polyline points="1300,12 1300,2 1278,2" fill="none" stroke="#00D8FF" stroke-width="2" />
      <polyline points="620,56 620,67 642,67" fill="none" stroke="#00D8FF" stroke-width="2" />
      <polyline points="1300,56 1300,67 1278,67" fill="none" stroke="#00D8FF" stroke-width="2" />
    </svg>

    <!-- Variant 4: Minimal Immersive HUD SVG -->
    <svg
      v-else-if="variant === 'minimal-hud'"
      class="twin-header__frame"
      viewBox="0 0 1920 68"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="1920" height="64" fill="rgba(11, 18, 32, 0.78)" />
      <line x1="0" y1="64" x2="1920" y2="64" stroke="rgba(110, 200, 255, 0.24)" stroke-width="1" />
      <line x1="860" y1="64" x2="1060" y2="64" stroke="#00D8FF" stroke-width="2" />
    </svg>

    <!-- Variant 5: Left Armor Chassis SVG -->
    <svg
      v-else-if="variant === 'left-chassis'"
      class="twin-header__frame"
      viewBox="0 0 1920 70"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="1920" height="60" fill="rgba(10, 18, 31, 0.94)" />
      <polygon points="0,0 710,0 676,68 0,68" fill="rgba(22, 39, 62, 0.96)" />
      <polyline points="0,68 676,68 710,0" fill="none" stroke="#00D8FF" stroke-width="1.8" vector-effect="non-scaling-stroke" />
      <line x1="696" y1="60" x2="1920" y2="60" stroke="rgba(110, 200, 255, 0.34)" stroke-width="1.2" />
      <line x1="18" y1="67" x2="260" y2="67" stroke="#00D8FF" stroke-width="3" />
      <polygon points="718,4 734,4 706,60 690,60" fill="rgba(0, 216, 255, 0.26)" />
      <polygon points="742,4 752,4 724,60 714,60" fill="rgba(110, 200, 255, 0.16)" />
    </svg>

    <!-- Variant 6 (Default P0 Baseline): Left Industrial Bevel SVG -->
    <svg
      v-else
      class="twin-header__frame"
      viewBox="0 0 1920 68"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="bevelBgId" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0B1526" stop-opacity="0.96" />
          <stop offset="100%" stop-color="#132238" stop-opacity="0.9" />
        </linearGradient>
        <linearGradient :id="bevelAccentId" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#00D8FF" stop-opacity="0.88" />
          <stop offset="32%" stop-color="#1BA7FF" stop-opacity="0.55" />
          <stop offset="68%" stop-color="#2A3A4F" stop-opacity="0.85" />
          <stop offset="100%" stop-color="#00D8FF" stop-opacity="0.65" />
        </linearGradient>
      </defs>
      <polygon
        points="0,0 1920,0 1920,56 1898,66 1380,66 1362,54 680,54 662,66 22,66 0,56"
        :fill="`url(#${bevelBgId})`"
      />
      <polyline
        points="0,56 22,66 662,66 680,54 1362,54 1380,66 1898,66 1920,56"
        fill="none"
        :stroke="`url(#${bevelAccentId})`"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
      <line x1="0" y1="1" x2="420" y2="1" stroke="#00D8FF" stroke-opacity="0.48" stroke-width="2" />
      <line x1="28" y1="65" x2="210" y2="65" stroke="#00D8FF" stroke-opacity="0.9" stroke-width="2.5" />
      <line x1="1710" y1="65" x2="1892" y2="65" stroke="#6EC8FF" stroke-opacity="0.6" stroke-width="2" />
    </svg>

    <!-- Optional restrained cyan trace scanline (honors reduced-motion) -->
    <span v-if="animated && variant !== 'minimal-hud'" class="twin-header__scan-trace" aria-hidden="true" />

    <!-- CENTERED LAYOUT MODE (true 3-column mathematical centering: 1fr auto 1fr) -->
    <div v-if="isCentered" class="twin-header__inner twin-header__inner--centered">
      <div class="twin-header__wing-left">
        <div v-if="$slots.left" class="twin-header__slot-group">
          <slot name="left" />
        </div>
        <span
          v-if="variant === 'center-crown' || variant === 'center-wings'"
          class="twin-header__wing-hatch twin-header__wing-hatch--left"
          aria-hidden="true"
        />
      </div>

      <div class="twin-header__center-brand">
        <slot name="brand">
          <span v-if="showBrandMark" class="twin-header__brand-mark" aria-hidden="true">
            <svg width="26" height="22" viewBox="0 0 30 24" fill="none">
              <path d="M2 15L9.5 5L15 11.5L20 7.5L28 15" stroke="#00D8FF" stroke-width="2" stroke-linecap="square" />
              <path d="M2 19.5C6.5 17 11 17 15 19.5C19 22 23.5 22 28 19.5" stroke="#6EC8FF" stroke-width="1.8" />
              <rect x="8.5" y="4" width="2" height="2" fill="#E7F2FA" />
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
          v-if="variant === 'center-crown' || variant === 'center-wings'"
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

    <!-- LEFT-ALIGNED LAYOUT MODE (left-bevel / left-chassis) -->
    <div v-else class="twin-header__inner">
      <div class="twin-header__left">
        <slot name="brand">
          <span v-if="showBrandMark" class="twin-header__brand-mark" aria-hidden="true">
            <svg width="30" height="24" viewBox="0 0 30 24" fill="none">
              <path d="M2 15L9.5 5L15 11.5L20 7.5L28 15" stroke="#00D8FF" stroke-width="2" stroke-linecap="square" />
              <path d="M2 19.5C6.5 17 11 17 15 19.5C19 22 23.5 22 28 19.5" stroke="#6EC8FF" stroke-width="1.8" />
              <rect x="8.5" y="4" width="2" height="2" fill="#E7F2FA" />
            </svg>
          </span>
        </slot>

        <span class="twin-header__divider" aria-hidden="true" />

        <div class="twin-header__titles">
          <h1 class="twin-header__title" :title="title">{{ title }}</h1>
          <span v-if="subtitle" class="twin-header__subtitle" :title="subtitle">
            <span class="twin-header__slash" aria-hidden="true">/</span>
            {{ subtitle }}
          </span>
        </div>

        <div v-if="$slots.left" class="twin-header__left-slot">
          <slot name="left" />
        </div>
      </div>

      <div v-if="$slots.center" class="twin-header__center">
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
  min-height: 60px;
  display: flex;
  align-items: stretch;
  z-index: var(--twin-z-header);
  user-select: none;
  overflow: hidden;
}

.twin-header--compact {
  height: 58px;
  min-height: 54px;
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
  background: linear-gradient(90deg, transparent, rgba(0, 216, 255, 0.92), transparent);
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
  padding: 0 20px 6px;
  min-width: 0;
}

/* True mathematical 3-column grid for all centered styles */
.twin-header__inner--centered {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  padding: 0 18px 4px;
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
  flex: 0 1 92px;
  min-width: 22px;
  height: 10px;
  opacity: 0.72;
}

.twin-header__wing-hatch--left {
  margin-left: auto;
  background: repeating-linear-gradient(
    -55deg,
    rgba(0, 216, 255, 0.55) 0px,
    rgba(0, 216, 255, 0.55) 3px,
    transparent 3px,
    transparent 8px
  );
}

.twin-header__wing-hatch--right {
  margin-right: auto;
  background: repeating-linear-gradient(
    55deg,
    rgba(0, 216, 255, 0.55) 0px,
    rgba(0, 216, 255, 0.55) 3px,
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
  max-width: min(740px, 52vw);
  padding: 0 12px;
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

.twin-header__center-titles--stacked .twin-header__title {
  line-height: 1.15;
}

.twin-header__center-titles--stacked .twin-header__subtitle {
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--twin-color-highlight);
  opacity: 0.9;
}

.twin-header--center-crown .twin-header__title {
  letter-spacing: 0.1em;
  text-shadow: 0 0 22px rgba(0, 216, 255, 0.32);
}

.twin-header--center-wings .twin-header__center-brand {
  padding: 2px 18px;
  background: rgba(0, 216, 255, 0.06);
  border-left: 2px solid rgba(0, 216, 255, 0.65);
  border-right: 2px solid rgba(0, 216, 255, 0.65);
}

.twin-header--minimal-hud .twin-header__title {
  font-weight: 600;
  letter-spacing: 0.08em;
  text-shadow: none;
}

.twin-header--minimal-hud .twin-header__meta {
  background: transparent;
  border-color: rgba(110, 200, 255, 0.22);
}

.twin-header__left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1 1 auto;
}

.twin-header__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.twin-header__divider {
  width: 2px;
  height: 22px;
  background: linear-gradient(180deg, var(--twin-color-accent), rgba(0, 216, 255, 0.25));
  flex-shrink: 0;
}

.twin-header__titles {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
  overflow: hidden;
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
  text-shadow: 0 0 18px rgba(0, 216, 255, 0.2);
}

.twin-header--compact .twin-header__title {
  font-size: 19px;
}

.twin-header__subtitle {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--twin-color-highlight);
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex-shrink: 1;
}

.twin-header__slash {
  color: var(--twin-color-structure);
  margin-right: 6px;
}

.twin-header__left-slot {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  margin-left: 8px;
}

.twin-header__center {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-shrink: 0;
}

.twin-header__right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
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
  background: rgba(11, 18, 32, 0.56);
  border: 1px solid rgba(110, 200, 255, 0.2);
}

.twin-header__timestamp {
  font-size: 12.5px;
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

  .twin-header__timestamp {
    display: none;
  }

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
