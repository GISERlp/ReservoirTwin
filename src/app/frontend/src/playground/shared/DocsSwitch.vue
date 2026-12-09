<script setup lang="ts">
export interface DocsSwitchProps {
  modelValue: boolean
  label?: string
  disabled?: boolean
}

withDefaults(defineProps<DocsSwitchProps>(), {
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()
</script>

<template>
  <button
    type="button"
    role="switch"
    class="docs-switch"
    :class="{ 'docs-switch--on': modelValue, 'docs-switch--disabled': disabled }"
    :aria-checked="modelValue"
    :disabled="disabled"
    @click="!disabled && emit('update:modelValue', !modelValue)"
  >
    <span class="docs-switch__track" aria-hidden="true">
      <span class="docs-switch__thumb" />
    </span>
    <span v-if="label" class="docs-switch__label">{{ label }}</span>
  </button>
</template>

<style scoped>
.docs-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px 3px 4px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.docs-switch:hover:not(:disabled) {
  border-color: #94a3b8;
}

.docs-switch--on {
  border-color: #bfdbfe;
  background: #f8fbff;
  color: #0f172a;
}

.docs-switch--disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.docs-switch__track {
  width: 28px;
  height: 16px;
  border-radius: 999px;
  background: #cbd5e1;
  position: relative;
  transition: background-color 140ms ease;
}

.docs-switch--on .docs-switch__track {
  background: #245db5;
}

.docs-switch__thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.2);
  transition: transform 140ms ease;
}

.docs-switch--on .docs-switch__thumb {
  transform: translateX(12px);
}
</style>
