<script setup lang="ts">
import type { Component } from 'vue'
import TwinModuleSwitcher from './TwinModuleSwitcher.vue'

export interface TwinSegmentedOption {
  value: string
  label: string
  badge?: string
  disabled?: boolean
  icon?: Component
}

export interface TwinSegmentedProps {
  options: readonly TwinSegmentedOption[]
  modelValue: string
  size?: 'sm' | 'md'
  ariaLabel?: string
}

withDefaults(defineProps<TwinSegmentedProps>(), {
  size: 'md',
  ariaLabel: '工业分段选择器',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
}>()

function onUpdate(val: string) {
  emit('update:modelValue', val)
  emit('change', val)
}
</script>

<template>
  <div class="twin-segmented">
    <TwinModuleSwitcher
      :options="options"
      :model-value="modelValue"
      variant="tabs"
      :size="size"
      :aria-label="ariaLabel"
      @update:model-value="onUpdate"
    />
  </div>
</template>

<style scoped>
.twin-segmented {
  display: inline-flex;
  max-width: 100%;
}

.twin-segmented :deep(.twin-switcher) {
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  border-color: var(--twin-color-border-strong);
}
</style>
