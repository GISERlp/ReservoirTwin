<script setup lang="ts">
import type { TwinStatusKind } from '../themes/tokens'
import TwinStatusTag from '../components/TwinStatusTag.vue'

export interface TwinCalloutLabelProps {
  title: string
  subtitle?: string
  value?: string | number | null
  unit?: string
  status?: TwinStatusKind
  statusLabel?: string
  direction?: 'top-right' | 'top-left'
  selected?: boolean
}

withDefaults(defineProps<TwinCalloutLabelProps>(), {
  subtitle: '',
  value: null,
  unit: '',
  status: 'demo',
  statusLabel: '',
  direction: 'top-right',
  selected: false,
})

const emit = defineEmits<{
  select: []
}>()
</script>

<template>
  <div
    class="twin-callout"
    :class="[
      `twin-callout--${direction}`,
      { 'twin-callout--selected': selected },
    ]"
    :data-callout-dir="direction"
  >
    <!-- Crisp elbow HUD leader line SVG -->
    <svg class="twin-callout__leader" width="54" height="36" viewBox="0 0 54 36" aria-hidden="true">
      <polyline
        :points="direction === 'top-right' ? '4,32 22,12 54,12' : '50,32 32,12 0,12'"
        fill="none"
        stroke="var(--twin-color-accent)"
        stroke-width="1.5"
      />
      <circle
        :cx="direction === 'top-right' ? 4 : 50"
        cy="32"
        r="3.2"
        fill="var(--twin-color-accent)"
      />
      <circle
        :cx="direction === 'top-right' ? 4 : 50"
        cy="32"
        r="6"
        fill="none"
        stroke="var(--twin-color-accent)"
        stroke-opacity="0.45"
        stroke-width="1"
      />
    </svg>

    <button type="button" class="twin-callout__card twin-focus-ring" @click="emit('select')">
      <div class="twin-callout__top">
        <span class="twin-callout__title">{{ title }}</span>
        <TwinStatusTag v-if="statusLabel" :status="status" :label="statusLabel" compact />
      </div>
      <div v-if="value !== null && value !== undefined && value !== ''" class="twin-callout__val twin-tabular">
        <strong>{{ value }}</strong>
        <span v-if="unit">{{ unit }}</span>
      </div>
      <div v-if="subtitle" class="twin-callout__sub">{{ subtitle }}</div>
      <span class="twin-callout__hatch" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.twin-callout {
  display: inline-flex;
  align-items: flex-start;
  user-select: none;
}

.twin-callout--top-left {
  flex-direction: row-reverse;
}

.twin-callout__leader {
  flex-shrink: 0;
  margin-top: 8px;
  pointer-events: none;
}

.twin-callout__card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 158px;
  padding: 7px 11px 9px;
  text-align: left;
  color: var(--twin-color-text);
  background: linear-gradient(
    135deg,
    rgba(var(--twin-color-accent-rgb), 0.16) 0%,
    rgba(var(--twin-color-bg-rgb), 0.94) 48%
  );
  border: 1px solid var(--twin-color-border-strong);
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.38);
  cursor: pointer;
  transition: border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-callout--selected .twin-callout__card,
.twin-callout__card:hover {
  border-color: var(--twin-color-accent);
  box-shadow: 0 0 16px rgba(var(--twin-color-accent-rgb), 0.32);
}

.twin-callout__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.twin-callout__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--twin-color-highlight);
}

.twin-callout__val {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.twin-callout__val strong {
  font-size: 18px;
  color: var(--twin-color-text);
}

.twin-callout__val span {
  font-size: 11px;
  color: var(--twin-color-accent);
}

.twin-callout__sub {
  font-size: 10.5px;
  color: var(--twin-color-muted);
}

.twin-callout__hatch {
  position: absolute;
  right: 12px;
  bottom: 2px;
  width: 30px;
  height: 4px;
  background: repeating-linear-gradient(
    -58deg,
    var(--twin-color-accent) 0px,
    var(--twin-color-accent) 2px,
    transparent 2px,
    transparent 5px
  );
  opacity: 0.65;
}
</style>
