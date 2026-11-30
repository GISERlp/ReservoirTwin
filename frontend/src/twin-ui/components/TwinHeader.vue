<script setup lang="ts">
import { computed } from 'vue'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'

export interface TwinHeaderProps {
  title: string
  subtitle?: string
  timestamp?: string
  status?: TwinStatusKind
  statusLabel?: string
  showBrandMark?: boolean
  compact?: boolean
}

const props = withDefaults(defineProps<TwinHeaderProps>(), {
  subtitle: '',
  timestamp: '',
  status: 'demo',
  statusLabel: '',
  showBrandMark: true,
  compact: false,
})

const hasMetaRight = computed(() => Boolean(props.timestamp || props.statusLabel || props.status))
</script>

<template>
  <header
    class="twin-header"
    :class="{ 'twin-header--compact': compact }"
    role="banner"
  >
    <!-- Architectural Industrial HUD SVG Perimeter (decorative, non-interactive) -->
    <svg
      class="twin-header__frame"
      viewBox="0 0 1920 68"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="twinHeaderBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0B1526" stop-opacity="0.96" />
          <stop offset="100%" stop-color="#132238" stop-opacity="0.9" />
        </linearGradient>
        <linearGradient id="twinHeaderAccent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#00D8FF" stop-opacity="0.88" />
          <stop offset="32%" stop-color="#1BA7FF" stop-opacity="0.55" />
          <stop offset="68%" stop-color="#2A3A4F" stop-opacity="0.85" />
          <stop offset="100%" stop-color="#00D8FF" stop-opacity="0.65" />
        </linearGradient>
      </defs>
      <polygon
        points="0,0 1920,0 1920,56 1898,66 1380,66 1362,54 680,54 662,66 22,66 0,56"
        fill="url(#twinHeaderBg)"
      />
      <polyline
        points="0,56 22,66 662,66 680,54 1362,54 1380,66 1898,66 1920,56"
        fill="none"
        stroke="url(#twinHeaderAccent)"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
      <!-- Precision top cyan highlight ticks -->
      <line x1="0" y1="1" x2="420" y2="1" stroke="#00D8FF" stroke-opacity="0.48" stroke-width="2" />
      <line x1="28" y1="65" x2="210" y2="65" stroke="#00D8FF" stroke-opacity="0.9" stroke-width="2.5" />
      <line x1="1710" y1="65" x2="1892" y2="65" stroke="#6EC8FF" stroke-opacity="0.6" stroke-width="2" />
    </svg>

    <div class="twin-header__inner">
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
  min-height: 58px;
  display: flex;
  align-items: stretch;
  z-index: var(--twin-z-header);
  user-select: none;
}

.twin-header--compact {
  height: 56px;
  min-height: 52px;
}

.twin-header__frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}

.twin-header__inner {
  position: relative;
  z-index: 1;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 20px 6px;
  min-width: 0;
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
  font-size: 20px;
}

.twin-header__subtitle {
  font-size: 13px;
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
  font-size: 13px;
  color: var(--twin-color-text);
  white-space: nowrap;
}

.twin-header__meta-sep {
  width: 1px;
  height: 14px;
  background: var(--twin-color-structure);
}

@media (max-width: 1440px) {
  .twin-header__inner {
    padding: 0 14px 6px;
    gap: 10px;
  }

  .twin-header__subtitle {
    display: none;
  }
}
</style>
