<script setup lang="ts">
import { computed, toRef } from 'vue'
import { ArrowDownRight, ArrowUpRight, Minus } from '@lucide/vue'
import { useNumberTween } from '../animations/useNumberTween'
import TwinStatusTag from './TwinStatusTag.vue'
import type { TwinStatusKind } from '../themes/tokens'

export type TwinDataQuality = 'valid' | 'stale' | 'missing' | 'invalid' | 'unknown'
export type TwinMetricDisplayStyle =
  | 'standard'
  | 'hero'
  | 'icon-kpi'
  | 'unit-split'
  | 'trend-delta'
  | 'sparkline'
  | 'progress'
  | 'ring'
  | 'scale'
  | 'compact'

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
  /** UI-06 expanded visual display modes (all share unified rAF tween & data quality semantics) */
  displayStyle?: TwinMetricDisplayStyle
  /** Optional percentage (0–100) or progress value (combined with max) for progress / ring / scale styles */
  progress?: number | null
  max?: number
  /** Inline lightweight SVG sparkline points (alternative to #sparkline slot) */
  sparkline?: readonly (number | null)[]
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
  displayStyle: undefined,
  progress: null,
  max: 100,
  sparkline: undefined,
  animate: true,
  observedAt: '',
  demo: false,
})

const resolvedDisplayStyle = computed<TwinMetricDisplayStyle>(() => {
  if (props.displayStyle) return props.displayStyle
  if (props.variant === 'compact') return 'compact'
  if (props.variant === 'highlight') return 'standard'
  return 'standard'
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

const resolvedPct = computed(() => {
  if (!hasUsableNumber.value) return 0
  if (typeof props.progress === 'number' && Number.isFinite(props.progress)) {
    return Math.max(0, Math.min(100, props.progress))
  }
  if (typeof props.value === 'number' && props.max > 0) {
    return Math.max(0, Math.min(100, (props.value / props.max) * 100))
  }
  return 0
})

const ringCircumference = 2 * Math.PI * 20
const ringDashOffset = computed(() => ringCircumference * (1 - resolvedPct.value / 100))
const scaleSegments = 12
const activeScaleCount = computed(() => Math.round((resolvedPct.value / 100) * scaleSegments))

// Inline lightweight SVG sparkline polyline path
const inlineSparkPath = computed(() => {
  const arr = props.sparkline
  if (!arr || arr.length < 2) return { line: '', area: '', lastPt: null as { x: number; y: number } | null }
  const nums = arr.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (nums.length < 2) return { line: '', area: '', lastPt: null }
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const span = Math.max(1e-6, max - min)
  const w = 96
  const h = 28
  const pad = 3
  const pts: string[] = []
  let lastPt: { x: number; y: number } | null = null
  arr.forEach((v, idx) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return
    const x = pad + (idx / Math.max(1, arr.length - 1)) * (w - pad * 2)
    const y = h - pad - ((v - min) / span) * (h - pad * 2)
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`)
    lastPt = { x, y }
  })
  const line = pts.join(' ')
  const area = pts.length >= 2 ? `${pts[0].split(',')[0]},${h} ${line} ${pts[pts.length - 1].split(',')[0]},${h}` : ''
  return { line, area, lastPt }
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

const labelRef = toRef(props, 'label')
</script>

<template>
  <article
    class="twin-metric"
    :class="[
      `twin-metric--${variant}`,
      `twin-metric--style-${resolvedDisplayStyle}`,
      `twin-metric--quality-${quality}`,
      { 'twin-metric--animating': isAnimating },
    ]"
    :data-quality="quality"
    :data-metric-style="resolvedDisplayStyle"
  >
    <span class="twin-metric__corner twin-metric__corner--tl" aria-hidden="true" />
    <span class="twin-metric__corner twin-metric__corner--br" aria-hidden="true" />

    <!-- Icon-KPI Layout Wrapper -->
    <div class="twin-metric__layout">
      <div v-if="resolvedDisplayStyle === 'icon-kpi' && $slots.icon" class="twin-metric__icon-box" aria-hidden="true">
        <slot name="icon" />
      </div>

      <div class="twin-metric__core">
        <div class="twin-metric__top">
          <div class="twin-metric__label-wrap">
            <slot v-if="resolvedDisplayStyle !== 'icon-kpi'" name="icon" />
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
            <span
              v-if="unit"
              class="twin-metric__unit"
              :class="{ 'twin-metric__unit--pill': resolvedDisplayStyle === 'unit-split' }"
            >
              {{ unit }}
            </span>
          </div>

          <!-- Ring Gauge visual -->
          <div v-if="resolvedDisplayStyle === 'ring'" class="twin-metric__ring" aria-hidden="true">
            <svg viewBox="0 0 48 48" width="46" height="46">
              <circle cx="24" cy="24" r="20" fill="none" stroke="var(--twin-color-structure)" stroke-width="4" />
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="var(--twin-color-accent)"
                stroke-width="4"
                stroke-linecap="butt"
                :stroke-dasharray="ringCircumference"
                :stroke-dashoffset="ringDashOffset"
                transform="rotate(-90 24 24)"
              />
              <text x="24" y="27" text-anchor="middle" class="twin-metric__ring-txt twin-tabular">
                {{ hasUsableNumber ? `${Math.round(resolvedPct)}%` : '—' }}
              </text>
            </svg>
          </div>

          <!-- Sparkline slot or built-in lightweight SVG sparkline -->
          <div v-else-if="$slots.sparkline || inlineSparkPath.line" class="twin-metric__sparkline">
            <slot name="sparkline">
              <svg viewBox="0 0 96 28" width="96" height="28" aria-hidden="true">
                <polygon
                  v-if="inlineSparkPath.area"
                  :points="inlineSparkPath.area"
                  fill="var(--twin-color-accent)"
                  fill-opacity="0.16"
                />
                <polyline
                  :points="inlineSparkPath.line"
                  fill="none"
                  stroke="var(--twin-color-accent)"
                  stroke-width="1.8"
                />
                <circle
                  v-if="inlineSparkPath.lastPt"
                  :cx="inlineSparkPath.lastPt.x"
                  :cy="inlineSparkPath.lastPt.y"
                  r="2.4"
                  fill="var(--twin-color-highlight)"
                />
              </svg>
            </slot>
          </div>
        </div>

        <!-- Horizontal progress bar (M07) -->
        <div v-if="resolvedDisplayStyle === 'progress'" class="twin-metric__progress" aria-hidden="true">
          <div class="twin-metric__progress-track">
            <div class="twin-metric__progress-fill" :style="{ width: `${resolvedPct}%` }" />
          </div>
          <span class="twin-metric__progress-pct twin-tabular">{{ hasUsableNumber ? `${Math.round(resolvedPct)}%` : '—' }}</span>
        </div>

        <!-- Industrial graduated 12-segment LED scale bar (M09) -->
        <div v-else-if="resolvedDisplayStyle === 'scale'" class="twin-metric__scale" aria-hidden="true">
          <span
            v-for="seg in scaleSegments"
            :key="seg"
            class="twin-metric__scale-cell"
            :class="{
              'twin-metric__scale-cell--on': hasUsableNumber && seg <= activeScaleCount,
              'twin-metric__scale-cell--warn': hasUsableNumber && seg <= activeScaleCount && seg >= 9 && seg < 11,
              'twin-metric__scale-cell--danger': hasUsableNumber && seg <= activeScaleCount && seg >= 11,
            }"
          />
        </div>

        <!-- Hero focal energy underline -->
        <div v-if="resolvedDisplayStyle === 'hero'" class="twin-metric__hero-rail" aria-hidden="true" />

        <div v-if="trendState || observedAt" class="twin-metric__foot">
          <span
            v-if="trendState"
            class="twin-metric__trend twin-tabular"
            :class="[
              `twin-metric__trend--${trendState}`,
              { 'twin-metric__trend--pill': resolvedDisplayStyle === 'trend-delta' },
            ]"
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
      </div>
    </div>
  </article>
</template>

<style scoped>
.twin-metric {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 11px 12px;
  min-width: 0;
  background:
    radial-gradient(ellipse 70% 55% at 0% 0%, rgba(var(--twin-color-accent-rgb), 0.07), transparent 70%),
    rgba(var(--twin-color-canvas-rgb), 0.64);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: 0;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    box-shadow var(--twin-motion-hover) var(--twin-ease-hud),
    transform var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-metric:hover {
  border-color: var(--twin-color-border-strong);
  background: rgba(var(--twin-color-bg-rgb), 0.86);
  transform: translateY(-1px);
}

.twin-metric--highlight,
.twin-metric--style-hero {
  background: linear-gradient(
    135deg,
    rgba(var(--twin-color-accent-rgb), 0.15) 0%,
    rgba(var(--twin-color-bg-rgb), 0.88) 68%
  );
  border-color: var(--twin-color-border-strong);
}

.twin-metric--compact,
.twin-metric--style-compact {
  padding: 8px 10px;
}

.twin-metric--animating {
  border-color: var(--twin-color-accent);
  box-shadow: inset 0 0 14px rgba(var(--twin-color-accent-rgb), 0.18);
}

.twin-metric--quality-stale {
  border-color: rgba(245, 158, 11, 0.45);
}

.twin-metric--quality-invalid {
  border-color: rgba(239, 68, 68, 0.52);
}

.twin-metric__layout {
  display: flex;
  align-items: stretch;
  gap: 10px;
  min-width: 0;
}

.twin-metric__icon-box {
  width: 44px;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--twin-color-accent);
  background: linear-gradient(180deg, rgba(var(--twin-color-accent-rgb), 0.18), rgba(var(--twin-color-canvas-rgb), 0.72));
  border: 1px solid var(--twin-color-border-strong);
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
}

.twin-metric__core {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.twin-metric--compact .twin-metric__core,
.twin-metric--style-compact .twin-metric__core {
  gap: 4px;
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
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.twin-metric__value {
  font-size: var(--twin-font-size-metric);
  font-weight: 700;
  line-height: 1.08;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-metric--style-hero .twin-metric__value {
  font-size: clamp(28px, 1.9vw, 36px);
  letter-spacing: 0.03em;
}

.twin-metric--compact .twin-metric__value,
.twin-metric--style-compact .twin-metric__value {
  font-size: 20px;
}

.twin-metric--animating .twin-metric__value {
  color: var(--twin-color-accent);
}

.twin-metric__unit {
  font-size: 12px;
  color: var(--twin-color-highlight);
  flex-shrink: 0;
}

.twin-metric__unit--pill {
  padding: 1px 6px;
  font-size: 11px;
  border: 1px solid var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
  color: var(--twin-color-accent);
}

.twin-metric__sparkline {
  width: 96px;
  height: 30px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.twin-metric__ring {
  flex-shrink: 0;
}

.twin-metric__ring-txt {
  font-size: 11px;
  font-weight: 700;
  fill: var(--twin-color-text);
}

.twin-metric__progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.twin-metric__progress-track {
  flex: 1 1 auto;
  height: 6px;
  background: rgba(var(--twin-color-structure-rgb), 0.72);
  border: 1px solid var(--twin-color-border-subtle);
}

.twin-metric__progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--twin-color-primary), var(--twin-color-accent));
  box-shadow: 0 0 8px rgba(var(--twin-color-accent-rgb), 0.42);
  transition: width 280ms var(--twin-ease-hud);
}

.twin-metric__progress-pct {
  font-size: 11px;
  color: var(--twin-color-highlight);
  flex-shrink: 0;
}

.twin-metric__scale {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 3px;
  height: 9px;
}

.twin-metric__scale-cell {
  background: rgba(var(--twin-color-structure-rgb), 0.58);
  transition: background-color 180ms var(--twin-ease-hud);
}

.twin-metric__scale-cell--on {
  background: var(--twin-color-accent);
  box-shadow: 0 0 6px rgba(var(--twin-color-accent-rgb), 0.45);
}

.twin-metric__scale-cell--warn {
  background: var(--twin-color-warning);
  box-shadow: 0 0 6px rgba(245, 158, 11, 0.45);
}

.twin-metric__scale-cell--danger {
  background: var(--twin-color-danger);
  box-shadow: 0 0 6px rgba(239, 68, 68, 0.5);
}

.twin-metric__hero-rail {
  height: 2px;
  width: 100%;
  background: linear-gradient(90deg, var(--twin-color-accent), rgba(var(--twin-color-highlight-rgb), 0.25) 65%, transparent);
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

.twin-metric__trend--pill {
  padding: 1px 7px;
  border: 1px solid currentColor;
  background: rgba(var(--twin-color-canvas-rgb), 0.55);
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
