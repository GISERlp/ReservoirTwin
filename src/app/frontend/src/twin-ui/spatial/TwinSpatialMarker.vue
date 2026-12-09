<script setup lang="ts">
import { AlertTriangle, Cpu, MapPin, Radio } from '@lucide/vue'
import type { TwinStatusKind } from '../themes/tokens'

export type TwinSpatialMarkerKind = 'point' | 'equipment' | 'metric-bubble' | 'anomaly'

export interface TwinSpatialMarkerProps {
  label: string
  kind?: TwinSpatialMarkerKind
  value?: string | number | null
  unit?: string
  status?: TwinStatusKind
  selected?: boolean
  pulse?: boolean
}

withDefaults(defineProps<TwinSpatialMarkerProps>(), {
  kind: 'point',
  value: null,
  unit: '',
  status: 'normal',
  selected: false,
  pulse: true,
})

const emit = defineEmits<{
  select: []
}>()
</script>

<template>
  <button
    type="button"
    class="twin-marker twin-focus-ring"
    :class="[
      `twin-marker--${kind}`,
      `twin-marker--status-${status}`,
      {
        'twin-marker--selected': selected,
        'twin-marker--pulse': pulse,
      },
    ]"
    :aria-pressed="selected"
    :data-marker-kind="kind"
    @click="emit('select')"
  >
    <span class="twin-marker__badge">
      <AlertTriangle v-if="kind === 'anomaly' || status === 'danger'" :size="13" aria-hidden="true" />
      <Cpu v-else-if="kind === 'equipment'" :size="13" aria-hidden="true" />
      <Radio v-else-if="kind === 'metric-bubble'" :size="12" aria-hidden="true" />
      <MapPin v-else :size="13" aria-hidden="true" />
      <span class="twin-marker__label">{{ label }}</span>
      <strong v-if="value !== null && value !== undefined && value !== ''" class="twin-marker__val twin-tabular">
        {{ value }}<small v-if="unit">{{ unit }}</small>
      </strong>
    </span>
    <span class="twin-marker__stem" aria-hidden="true" />
    <span class="twin-marker__anchor" aria-hidden="true">
      <i class="twin-marker__ring" />
      <i class="twin-marker__dot" />
    </span>
  </button>
</template>

<style scoped>
.twin-marker {
  --mk-c: var(--twin-color-accent);

  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  user-select: none;
  transition: transform var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-marker:hover {
  transform: translateY(-2px);
}

.twin-marker--status-normal { --mk-c: var(--twin-color-success); }
.twin-marker--status-warning { --mk-c: var(--twin-color-warning); }
.twin-marker--status-danger,
.twin-marker--anomaly { --mk-c: var(--twin-color-danger); }
.twin-marker--status-demo { --mk-c: var(--twin-color-accent); }
.twin-marker--status-unknown,
.twin-marker--status-offline { --mk-c: var(--twin-color-offline); }

.twin-marker__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 12px;
  color: var(--twin-color-text);
  background: rgba(var(--twin-color-bg-rgb), 0.92);
  border: 1px solid var(--mk-c);
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.36);
  white-space: nowrap;
}

.twin-marker__badge svg {
  color: var(--mk-c);
  flex-shrink: 0;
}

.twin-marker--selected .twin-marker__badge {
  background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.28), rgba(var(--twin-color-bg-rgb), 0.95));
  box-shadow: 0 0 14px rgba(var(--twin-color-accent-rgb), 0.42);
}

.twin-marker__val {
  color: var(--mk-c);
  font-size: 12px;
  padding-left: 4px;
  border-left: 1px solid rgba(255, 255, 255, 0.16);
}

.twin-marker__val small {
  margin-left: 2px;
  font-weight: 400;
  color: var(--twin-color-muted);
}

.twin-marker__stem {
  width: 1.5px;
  height: 14px;
  background: linear-gradient(180deg, var(--mk-c), transparent);
}

.twin-marker__anchor {
  position: relative;
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.twin-marker__dot {
  width: 7px;
  height: 7px;
  background: var(--mk-c);
  transform: rotate(45deg);
  box-shadow: 0 0 8px var(--mk-c);
}

.twin-marker__ring {
  position: absolute;
  inset: 1px;
  border: 1px solid var(--mk-c);
  border-radius: 50%;
  opacity: 0;
}

.twin-marker--pulse .twin-marker__ring {
  animation: twinPulseRing 2s var(--twin-ease-hud) infinite;
}

@media (prefers-reduced-motion: reduce) {
  .twin-marker--pulse .twin-marker__ring {
    animation: none;
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-marker--pulse .twin-marker__ring {
  animation: none;
  display: none;
}
</style>
