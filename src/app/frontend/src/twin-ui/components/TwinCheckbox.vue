<script setup lang="ts">
import { Check, Minus } from '@lucide/vue'

export interface TwinCheckboxProps {
  modelValue: boolean
  label?: string
  indeterminate?: boolean
  disabled?: boolean
  color?: string
  badge?: string
}

const props = withDefaults(defineProps<TwinCheckboxProps>(), {
  label: '',
  indeterminate: false,
  disabled: false,
  color: '',
  badge: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  change: [value: boolean]
}>()

function toggle() {
  if (props.disabled) return
  const next = !props.modelValue
  emit('update:modelValue', next)
  emit('change', next)
}
</script>

<template>
  <button
    type="button"
    role="checkbox"
    class="twin-checkbox twin-focus-ring"
    :class="{
      'twin-checkbox--checked': modelValue,
      'twin-checkbox--indeterminate': indeterminate && !modelValue,
      'twin-checkbox--disabled': disabled,
    }"
    :aria-checked="indeterminate && !modelValue ? 'mixed' : modelValue"
    :disabled="disabled"
    @click="toggle"
  >
    <span class="twin-checkbox__box" aria-hidden="true">
      <Check v-if="modelValue" :size="12" />
      <Minus v-else-if="indeterminate" :size="12" />
    </span>
    <span v-if="color" class="twin-checkbox__swatch" :style="{ background: color }" aria-hidden="true" />
    <span v-if="label || $slots.default" class="twin-checkbox__label">
      <slot>{{ label }}</slot>
    </span>
    <span v-if="badge" class="twin-checkbox__badge twin-tabular">{{ badge }}</span>
  </button>
</template>

<style scoped>
.twin-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
  user-select: none;
  transition:
    color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-checkbox:hover:not(:disabled) {
  color: var(--twin-color-text);
  border-color: var(--twin-color-border-strong);
}

.twin-checkbox--checked,
.twin-checkbox--indeterminate {
  color: var(--twin-color-text);
  border-color: var(--twin-color-border-strong);
  background: rgba(var(--twin-color-accent-rgb), 0.12);
}

.twin-checkbox--disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.twin-checkbox__box {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--twin-color-border-strong);
  background: rgba(var(--twin-color-canvas-rgb), 0.9);
  color: var(--twin-color-on-accent);
  clip-path: polygon(3px 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 0 100%, 0 3px);
  flex-shrink: 0;
  transition: background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-checkbox--checked .twin-checkbox__box,
.twin-checkbox--indeterminate .twin-checkbox__box {
  background: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
}

.twin-checkbox__swatch {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
}

.twin-checkbox__label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-checkbox__badge {
  padding: 0 5px;
  font-size: 10.5px;
  color: var(--twin-color-highlight);
  border: 1px solid var(--twin-color-border-subtle);
}
</style>
