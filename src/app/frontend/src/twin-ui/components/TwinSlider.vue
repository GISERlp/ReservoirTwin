<script setup lang="ts">
import { computed } from 'vue'

export interface TwinSliderProps {
  modelValue: number
  min?: number
  max?: number
  step?: number
  label?: string
  unit?: string
  showTicks?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<TwinSliderProps>(), {
  min: 0,
  max: 100,
  step: 1,
  label: '',
  unit: '',
  showTicks: true,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: number]
  change: [value: number]
}>()

const pct = computed(() => {
  const span = props.max - props.min
  if (span <= 0) return 0
  return Math.max(0, Math.min(100, ((props.modelValue - props.min) / span) * 100))
})

function handleInput(event: Event) {
  if (props.disabled) return
  const val = Number((event.target as HTMLInputElement).value)
  emit('update:modelValue', val)
  emit('change', val)
}
</script>

<template>
  <div class="twin-slider" :class="{ 'twin-slider--disabled': disabled }">
    <div v-if="label || unit" class="twin-slider__head">
      <span class="twin-slider__label">{{ label }}</span>
      <span class="twin-slider__val twin-tabular">{{ modelValue }}{{ unit }}</span>
    </div>

    <div class="twin-slider__body">
      <div class="twin-slider__track" aria-hidden="true">
        <div class="twin-slider__fill" :style="{ width: `${pct}%` }" />
        <span class="twin-slider__thumb" :style="{ left: `${pct}%` }" />
      </div>
      <input
        type="range"
        class="twin-slider__input twin-focus-ring"
        :min="min"
        :max="max"
        :step="step"
        :value="modelValue"
        :disabled="disabled"
        :aria-label="label || '工业数值滑块'"
        @input="handleInput"
      />
    </div>

    <div v-if="showTicks" class="twin-slider__ticks twin-tabular" aria-hidden="true">
      <span>{{ min }}{{ unit }}</span>
      <span>{{ step < 1 ? Number(((min + max) / 2).toFixed(2)) : Math.round((min + max) / 2) }}{{ unit }}</span>
      <span>{{ max }}{{ unit }}</span>
    </div>
  </div>
</template>

<style scoped>
.twin-slider {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  min-width: 0;
}

.twin-slider--disabled {
  opacity: 0.45;
}

.twin-slider__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}

.twin-slider__label {
  color: var(--twin-color-muted);
}

.twin-slider__val {
  color: var(--twin-color-accent);
  font-weight: 600;
}

.twin-slider__body {
  position: relative;
  height: 22px;
  display: flex;
  align-items: center;
}

.twin-slider__track {
  position: relative;
  width: 100%;
  height: 6px;
  background: rgba(var(--twin-color-structure-rgb), 0.78);
  border: 1px solid var(--twin-color-border-subtle);
}

.twin-slider__fill {
  height: 100%;
  background: linear-gradient(90deg, var(--twin-color-primary), var(--twin-color-accent));
  box-shadow: 0 0 8px rgba(var(--twin-color-accent-rgb), 0.45);
}

.twin-slider__thumb {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 16px;
  transform: translate(-50%, -50%);
  background: var(--twin-color-accent);
  border: 1.5px solid var(--twin-color-text);
  clip-path: polygon(3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px), 0 3px);
  box-shadow: 0 0 10px rgba(var(--twin-color-accent-rgb), 0.65);
  pointer-events: none;
}

.twin-slider__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.twin-slider--disabled .twin-slider__input {
  cursor: not-allowed;
}

.twin-slider__ticks {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--twin-color-offline);
}
</style>
