<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from '@lucide/vue'
import TwinStatusTag from './TwinStatusTag.vue'
import { useVisibilityPause } from '../animations/useVisibilityPause'
import type { TwinStatusKind } from '../themes/tokens'

export type TwinTimeMode = 'realtime' | 'history' | 'simulation'
export type TwinTimeLayout = 'bottom-bar' | 'compact' | 'scale-ruler' | 'floating'

export interface TwinTimeControllerProps {
  modelValue: number
  min?: number
  max?: number
  step?: number
  playing?: boolean
  speed?: number
  speeds?: readonly number[]
  mode?: TwinTimeMode
  /** UI-10 layout variants sharing one unified rAF playback engine */
  layout?: TwinTimeLayout
  rangeLabel?: string
  formatter?: (value: number) => string
  disabled?: boolean
}

const props = withDefaults(defineProps<TwinTimeControllerProps>(), {
  min: 0,
  max: 3600,
  step: 60,
  playing: false,
  speed: 1,
  speeds: () => [0.5, 1, 2, 4],
  mode: 'history',
  layout: 'bottom-bar',
  rangeLabel: '',
  formatter: undefined,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: number]
  'update:playing': [playing: boolean]
  'update:speed': [speed: number]
  seek: [value: number]
  play: []
  pause: []
  reset: []
}>()

const { isPageHidden } = useVisibilityPause()
let rafId: number | null = null
let lastFrameTime = 0
let internalCursor = props.modelValue

const modeBadge = computed<{ status: TwinStatusKind; label: string }>(() => {
  if (props.mode === 'realtime') return { status: 'normal', label: '实时态' }
  if (props.mode === 'simulation') return { status: 'demo', label: '相对仿真时间' }
  return { status: 'warning', label: '历史回溯' }
})

const progressPct = computed(() => {
  const span = props.max - props.min
  if (span <= 0) return 0
  return Math.max(0, Math.min(100, ((props.modelValue - props.min) / span) * 100))
})

function defaultFormat(val: number): string {
  const totalSec = Math.max(0, Math.round(val))
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0')
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0')
  const s = String(totalSec % 60).padStart(2, '0')
  return props.mode === 'simulation' ? `T+${h}:${m}:${s}` : `${h}:${m}:${s}`
}

const formattedCurrent = computed(() =>
  props.formatter ? props.formatter(props.modelValue) : defaultFormat(props.modelValue),
)
const formattedMax = computed(() =>
  props.formatter ? props.formatter(props.max) : defaultFormat(props.max),
)

const scaleTicks = computed(() => {
  const count = 6
  const span = Math.max(1, props.max - props.min)
  return Array.from({ length: count + 1 }, (_, i) => {
    const val = props.min + (span * i) / count
    return props.formatter ? props.formatter(val) : defaultFormat(val)
  })
})

function stopLoop() {
  if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(rafId)
  }
  rafId = null
  lastFrameTime = 0
}

function startLoop() {
  stopLoop()
  if (typeof requestAnimationFrame === 'undefined' || typeof performance === 'undefined') return
  lastFrameTime = performance.now()

  const tick = (now: number) => {
    const dtSec = Math.min(0.25, (now - lastFrameTime) / 1000)
    lastFrameTime = now
    const ratePerSec = Math.max(1, props.step) * props.speed
    internalCursor = Math.min(props.max, internalCursor + dtSec * ratePerSec)
    const rounded = Math.round(internalCursor)
    if (rounded !== props.modelValue) {
      emit('update:modelValue', rounded)
      emit('seek', rounded)
    }
    if (internalCursor >= props.max) {
      stopLoop()
      emit('update:playing', false)
      emit('pause')
      return
    }
    rafId = requestAnimationFrame(tick)
  }

  rafId = requestAnimationFrame(tick)
}

watch(
  [() => props.playing, () => props.disabled, isPageHidden],
  ([isPlaying, disabled, hidden], previous) => {
    if (!isPlaying || disabled || hidden) {
      stopLoop()
    } else {
      if (props.modelValue >= props.max) {
        emit('update:modelValue', props.min)
        internalCursor = props.min
      } else if (!previous?.[0]) {
        internalCursor = props.modelValue
      }
      startLoop()
    }
  },
  { immediate: true },
)

watch(
  () => props.modelValue,
  (val) => {
    if (Math.abs(val - internalCursor) > props.step) {
      internalCursor = val
    }
  },
)

onBeforeUnmount(() => {
  stopLoop()
})

function togglePlay() {
  if (props.disabled) return
  const next = !props.playing
  emit('update:playing', next)
  if (next) emit('play')
  else emit('pause')
}

function handleReset() {
  if (props.disabled) return
  stopLoop()
  internalCursor = props.min
  emit('update:playing', false)
  emit('update:modelValue', props.min)
  emit('reset')
}

function stepBy(delta: number) {
  if (props.disabled) return
  const next = Math.max(props.min, Math.min(props.max, props.modelValue + delta))
  internalCursor = next
  emit('update:modelValue', next)
  emit('seek', next)
}

function handleRangeInput(event: Event) {
  if (props.disabled) return
  const next = Number((event.target as HTMLInputElement).value)
  internalCursor = next
  emit('update:modelValue', next)
  emit('seek', next)
}

function cycleSpeed() {
  if (props.disabled || props.speeds.length === 0) return
  const idx = props.speeds.indexOf(props.speed)
  const next = props.speeds[(idx + 1) % props.speeds.length]
  emit('update:speed', next)
}
</script>

<template>
  <div
    class="twin-time"
    :class="[
      `twin-time--${layout}`,
      `twin-time--mode-${mode}`,
      { 'twin-time--playing': playing, 'twin-time--disabled': disabled },
    ]"
    :data-time-layout="layout"
    :data-time-mode="mode"
    role="group"
    aria-label="时间轴与播放控制器"
  >
    <div class="twin-time__controls">
      <button
        type="button"
        class="twin-time__btn twin-time__btn--primary twin-focus-ring"
        :disabled="disabled"
        :aria-label="playing ? '暂停播放' : '开始播放'"
        data-testid="time-play-btn"
        @click="togglePlay"
      >
        <Pause v-if="playing" :size="14" aria-hidden="true" />
        <Play v-else :size="14" aria-hidden="true" />
      </button>

      <button
        v-if="layout !== 'compact'"
        type="button"
        class="twin-time__btn twin-focus-ring"
        :disabled="disabled"
        aria-label="后退一步"
        @click="stepBy(-step)"
      >
        <SkipBack :size="13" aria-hidden="true" />
      </button>

      <button
        v-if="layout !== 'compact'"
        type="button"
        class="twin-time__btn twin-focus-ring"
        :disabled="disabled"
        aria-label="前进一步"
        @click="stepBy(step)"
      >
        <SkipForward :size="13" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="twin-time__btn twin-focus-ring"
        :disabled="disabled"
        aria-label="重置时间轴"
        data-testid="time-reset-btn"
        @click="handleReset"
      >
        <RotateCcw :size="13" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="twin-time__speed twin-tabular twin-focus-ring"
        :disabled="disabled"
        aria-label="切换播放倍速"
        data-testid="time-speed-btn"
        @click="cycleSpeed"
      >
        {{ speed }}×
      </button>
    </div>

    <div class="twin-time__scrubber-col">
      <div class="twin-time__scrubber">
        <div class="twin-time__track" aria-hidden="true">
          <div class="twin-time__fill" :style="{ width: `${progressPct}%` }" />
          <span class="twin-time__thumb" :style="{ left: `${progressPct}%` }" />
        </div>
        <input
          type="range"
          class="twin-time__input twin-focus-ring"
          :min="min"
          :max="max"
          :step="step"
          :value="modelValue"
          :disabled="disabled"
          aria-label="拖动选择时间点"
          @input="handleRangeInput"
        />
      </div>

      <div v-if="layout === 'scale-ruler'" class="twin-time__ruler twin-tabular" aria-hidden="true">
        <span v-for="(tk, i) in scaleTicks" :key="i">{{ tk }}</span>
      </div>
    </div>

    <div class="twin-time__meta">
      <span v-if="rangeLabel" class="twin-time__range twin-tabular">{{ rangeLabel }}</span>
      <span class="twin-time__readout twin-tabular" data-testid="time-readout">
        {{ formattedCurrent }} <span class="twin-time__sep">/</span> {{ formattedMax }}
      </span>
      <TwinStatusTag :status="modeBadge.status" :label="modeBadge.label" :pulse="playing" compact />
    </div>
  </div>
</template>

<style scoped>
.twin-time {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: rgba(var(--twin-color-bg-rgb), 0.92);
  border: 1px solid var(--twin-color-border-subtle);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07);
  backdrop-filter: blur(10px);
  width: 100%;
  min-width: 0;
}

.twin-time--compact {
  padding: 5px 10px;
  gap: 8px;
}

.twin-time--floating {
  border-color: var(--twin-color-border-strong);
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%, 0 10px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
}

.twin-time--scale-ruler {
  padding: 10px 14px;
}

.twin-time--playing {
  border-color: var(--twin-color-border-strong);
}

.twin-time--disabled {
  opacity: 0.52;
}

.twin-time__controls {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.twin-time__btn,
.twin-time__speed {
  height: 28px;
  min-width: 28px;
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--twin-color-text);
  background: rgba(var(--twin-color-panel-rgb), 0.82);
  border: 1px solid var(--twin-color-border-subtle);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    transform 100ms var(--twin-ease-hud);
}

.twin-time--compact .twin-time__btn,
.twin-time--compact .twin-time__speed {
  height: 24px;
  min-width: 24px;
}

.twin-time__btn:hover:not(:disabled),
.twin-time__speed:hover:not(:disabled) {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.twin-time__btn:active:not(:disabled) {
  transform: scale(0.94);
}

.twin-time__btn--primary {
  color: var(--twin-color-on-accent);
  background: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
}

.twin-time__speed {
  min-width: 40px;
  color: var(--twin-color-highlight);
}

.twin-time__scrubber-col {
  flex: 1 1 auto;
  min-width: 100px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.twin-time__scrubber {
  position: relative;
  width: 100%;
  height: 22px;
  display: flex;
  align-items: center;
}

.twin-time__track {
  position: relative;
  width: 100%;
  height: 6px;
  background: rgba(var(--twin-color-structure-rgb), 0.88);
  border: 1px solid var(--twin-color-border-subtle);
}

.twin-time--scale-ruler .twin-time__track {
  background-image: repeating-linear-gradient(
    90deg,
    rgba(var(--twin-color-highlight-rgb), 0.32) 0px,
    rgba(var(--twin-color-highlight-rgb), 0.32) 1px,
    transparent 1px,
    transparent 16px
  );
}

.twin-time__fill {
  height: 100%;
  background: linear-gradient(90deg, var(--twin-color-primary), var(--twin-color-accent));
  box-shadow: 0 0 8px rgba(var(--twin-color-accent-rgb), 0.45);
  transition: width 60ms linear;
}

.twin-time__thumb {
  position: absolute;
  top: 50%;
  width: 11px;
  height: 16px;
  transform: translate(-50%, -50%);
  background: var(--twin-color-accent);
  border: 1.5px solid var(--twin-color-text);
  box-shadow: 0 0 10px rgba(var(--twin-color-accent-rgb), 0.72);
  pointer-events: none;
}

.twin-time__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.twin-time__ruler {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--twin-color-muted);
}

.twin-time__meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.twin-time__range {
  font-size: 11px;
  color: var(--twin-color-muted);
}

.twin-time__readout {
  font-size: 12px;
  color: var(--twin-color-text);
  white-space: nowrap;
}

.twin-time__sep {
  color: var(--twin-color-structure);
}
</style>
