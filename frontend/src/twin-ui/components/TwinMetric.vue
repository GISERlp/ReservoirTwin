<script setup lang="ts">
import { computed, toRef } from 'vue'
import { ArrowDownRight, ArrowUpRight, Minus } from '@lucide/vue'
import { useNumberTween } from '../animations/useNumberTween'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'

export type TwinDataQuality = 'valid' | 'stale' | 'missing' | 'invalid' | 'unknown'

export interface TwinMetricProps {
  label: string
  value?: number | null
  unit?: string
  precision?: number
  quality?: TwinDataQuality
  trend?: number | null
  trendLabel?: string
  status?: TwinStatusKind
  variant?: 'card' | 'compact' | 'highlight'
  animate?: boolean
  observedAt?: string
  demo?: boolean
}

const props = withDefaults(defineProps<TwinMetricProps>(), {
  value: null,
  unit: '',
  precision: 2,
  quality: 'valid',
  trend: null,
  trendLabel: '',
  status: undefined,
  variant: 'card',
  animate: true,
  observedAt: '',
  demo: false,
})

const hasUsableNumber = computed(
  () =>
    typeof props.value === 'number' &&
    Number.isFinite(props.value) &&
    props.quality !== 'missing' &&
    props.quality !== 'invalid',
)

const tweenSource = computed(() => (hasUsableNumber.value ? props.value : null))
const animateEnabled = computed(() => props.animate && props.quality === 'valid')

const { displayValue, isAnimating } = useNumberTween(tweenSource, {
  durationMs: 360,
  animate: animateEnabled,
})

const formattedValue = computed(() => {
  if (!hasUsableNumber.value || displayValue.value === null) {
    return '—'
  }
  const p = Math.max(0, Math.min(6, props.precision))
  return displayValue.value.toLocaleString('en-US', {
    minimumFractionDigits: p,
    maximumFractionDigits: p,
  })
})

const qualityBadge = computed<{ status: TwinStatusKind; label: string } | null>(() => {
  if (props.status) {
    return { status: props.status, label: '' }
  }
  if (props.quality === 'missing') return { status: 'unknown', label: '待接入' }
  if (props.quality === 'unknown') return { status: 'unknown', label: '未知' }
  if (props.quality === 'stale') return { status: 'warning', label: '已过期' }
  if (props.quality === 'invalid') return { status: 'danger', label: '异常值' }
  if (props.demo) return { status: 'demo', label: 'DEMO' }
  return null
})

const trendState = computed<'up' | 'down' | 'flat' | null>(() => {
  if (typeof props.trend !== 'number' || !Number.isFinite(props.trend)) return null
  if (props.trend > 0) return 'up'
  if (props.trend < 0) return 'down'
  return 'flat'
})

const formattedTrend = computed(() => {
  if (typeof props.trend !== 'number' || !Number.isFinite(props.trend)) return ''
  const sign = props.trend > 0 ? '+' : ''
  return `${sign}${props.trend.toFixed(Math.min(2, Math.max(0, props.precision)))}`
})

// Keep reactive tracking for observedAt / label
const labelRef = toRef(props, 'label')
</script>

<template>
  <article
    class="twin-metric"
    :class="[
      `twin-metric--${variant}`,
      `twin-metric--quality-${quality}`,
      { 'twin-metric--animating': isAnimating },
    ]"
    :data-quality="quality"
  >
    <span class="twin-metric__corner twin-metric__corner--tl" aria-hidden="true" />
    <span class="twin-metric__corner twin-metric__corner--br" aria-hidden="true" />

    <div class="twin-metric__top">
      <div class="twin-metric__label-wrap">
        <slot name="icon" />
        <span class="twin-metric__label" :title="labelRef">{{ labelRef }}</span>
      </div>
      <div class="twin-metric__top-right">
        <slot name="extra">
          <TwinStatusTag
            v-if="qualityBadge"
            :status="qualityBadge.status"
            :label="qualityBadge.label"
            compact
          />
        </slot>
      </div>
    </div>

    <div class="twin-metric__main">
      <div class="twin-metric__value-row">
        <strong class="twin-metric__value twin-tabular" data-testid="metric-value">
          {{ formattedValue }}
        </strong>
        <span v-if="unit" class="twin-metric__unit">{{ unit }}</span>
      </div>

      <div v-if="$slots.sparkline" class="twin-metric__sparkline">
        <slot name="sparkline" />
      </div>
    </div>

    <div v-if="trendState || observedAt" class="twin-metric__foot">
      <span
        v-if="trendState"
        class="twin-metric__trend twin-tabular"
        :class="`twin-metric__trend--${trendState}`"
      >
        <ArrowUpRight v-if="trendState === 'up'" :size="13" aria-hidden="true" />
        <ArrowDownRight v-else-if="trendState === 'down'" :size="13" aria-hidden="true" />
        <Minus v-else :size="13" aria-hidden="true" />
        <span>{{ formattedTrend }}</span>
        <span v-if="trendLabel" class="twin-metric__trend-label">{{ trendLabel }}</span>
      </span>

      <span v-if="observedAt" class="twin-metric__time twin-tabular" :title="observedAt">
        {{ observedAt }}
      </span>
    </div>
  </article>
</template>

<style scoped>
.twin-metric {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  min-width: 0;
  background:
    radial-gradient(ellipse 70% 55% at 0% 0%, rgba(var(--twin-color-accent-rgb), 0.06), transparent 70%),
    rgba(var(--twin-color-canvas-rgb), 0.62);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: 2px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    box-shadow var(--twin-motion-hover) var(--twin-ease-hud),
    transform var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-metric:hover {
  border-color: var(--twin-color-border-strong);
  background: rgba(var(--twin-color-bg-rgb), 0.85);
  transform: translateY(-1px);
}

.twin-metric--highlight {
  background: linear-gradient(
    135deg,
    rgba(var(--twin-color-accent-rgb), 0.14) 0%,
    rgba(var(--twin-color-bg-rgb), 0.86) 68%
  );
  border-color: var(--twin-color-border-strong);
}

.twin-metric--compact {
  padding: 8px 10px;
  gap: 5px;
}

.twin-metric--animating {
  border-color: var(--twin-color-accent);
  box-shadow: inset 0 0 14px rgba(var(--twin-color-accent-rgb), 0.16);
}

.twin-metric--quality-stale {
  border-color: rgba(245, 158, 11, 0.45);
}

.twin-metric--quality-invalid {
  border-color: rgba(239, 68, 68, 0.52);
}

.twin-metric__corner {
  position: absolute;
  width: 7px;
  height: 7px;
  pointer-events: none;
  transition: border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-metric__corner--tl {
  top: 0;
  left: 0;
  border-top: 2px solid var(--twin-color-accent);
  border-left: 2px solid var(--twin-color-accent);
}

.twin-metric__corner--br {
  right: 0;
  bottom: 0;
  border-right: 2px solid rgba(var(--twin-color-highlight-rgb), 0.55);
  border-bottom: 2px solid rgba(var(--twin-color-highlight-rgb), 0.55);
}

.twin-metric:hover .twin-metric__corner--br {
  border-color: var(--twin-color-accent);
}

.twin-metric__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.twin-metric__label-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--twin-color-muted);
}

.twin-metric__label {
  font-size: 12.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-metric__top-right {
  flex-shrink: 0;
}

.twin-metric__main {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}

.twin-metric__value-row {
  display: flex;
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
}

.twin-metric__value {
  font-size: var(--twin-font-size-metric);
  font-weight: 700;
  line-height: 1.1;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-metric--compact .twin-metric__value {
  font-size: 21px;
}

.twin-metric--animating .twin-metric__value {
  color: var(--twin-color-accent);
}

.twin-metric__unit {
  font-size: 12px;
  color: var(--twin-color-highlight);
  flex-shrink: 0;
}

.twin-metric__sparkline {
  width: 82px;
  height: 30px;
  flex-shrink: 0;
}

.twin-metric__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  padding-top: 5px;
  border-top: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
}

.twin-metric__trend {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.twin-metric__trend--up {
  color: var(--twin-color-success);
}

.twin-metric__trend--down {
  color: var(--twin-color-warning);
}

.twin-metric__trend--flat {
  color: var(--twin-color-muted);
}

.twin-metric__trend-label {
  color: var(--twin-color-muted);
  margin-left: 2px;
}

.twin-metric__time {
  color: var(--twin-color-offline);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
