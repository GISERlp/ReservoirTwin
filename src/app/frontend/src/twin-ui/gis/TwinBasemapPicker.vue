<script setup lang="ts">
export interface TwinBasemapOption {
  id: string
  label: string
  subtitle?: string
  previewBackground: string
  disabled?: boolean
}

export interface TwinBasemapPickerProps {
  options: readonly TwinBasemapOption[]
  modelValue: string
}

defineProps<TwinBasemapPickerProps>()

const emit = defineEmits<{
  'update:modelValue': [id: string]
  change: [id: string]
}>()

function select(opt: TwinBasemapOption) {
  if (opt.disabled) return
  emit('update:modelValue', opt.id)
  emit('change', opt.id)
}
</script>

<template>
  <div class="twin-basemap" role="radiogroup" aria-label="底图方案选择">
    <button
      v-for="opt in options"
      :key="opt.id"
      type="button"
      role="radio"
      class="twin-basemap__card twin-focus-ring"
      :class="{ 'twin-basemap__card--active': modelValue === opt.id }"
      :aria-checked="modelValue === opt.id"
      :disabled="opt.disabled"
      @click="select(opt)"
    >
      <span class="twin-basemap__swatch" :style="{ background: opt.previewBackground }" aria-hidden="true">
        <i v-if="modelValue === opt.id" class="twin-basemap__active-bar" />
      </span>
      <span class="twin-basemap__meta">
        <strong>{{ opt.label }}</strong>
        <small v-if="opt.subtitle">{{ opt.subtitle }}</small>
      </span>
    </button>
  </div>
</template>

<style scoped>
.twin-basemap {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  gap: 8px;
}

.twin-basemap__card {
  display: flex;
  flex-direction: column;
  padding: 5px;
  gap: 5px;
  text-align: left;
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-structure);
  color: var(--twin-color-muted);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-basemap__card:hover:not(:disabled) {
  border-color: var(--twin-color-border-strong);
  color: var(--twin-color-text);
}

.twin-basemap__card--active {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.twin-basemap__card:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.twin-basemap__swatch {
  position: relative;
  display: block;
  width: 100%;
  height: 36px;
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.twin-basemap__active-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--twin-color-accent);
}

.twin-basemap__meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.twin-basemap__meta strong {
  font-size: 12px;
  color: var(--twin-color-text);
}

.twin-basemap__meta small {
  font-size: 10.5px;
  color: var(--twin-color-muted);
}
</style>
