<script setup lang="ts">
export interface TwinSwitchProps {
  modelValue: boolean
  activeText?: string
  inactiveText?: string
  label?: string
  disabled?: boolean
  size?: 'sm' | 'md'
}

const props = withDefaults(defineProps<TwinSwitchProps>(), {
  activeText: 'ON',
  inactiveText: 'OFF',
  label: '',
  disabled: false,
  size: 'md',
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
    role="switch"
    class="twin-switch twin-focus-ring"
    :class="[
      `twin-switch--${size}`,
      {
        'twin-switch--on': modelValue,
        'twin-switch--disabled': disabled,
      },
    ]"
    :aria-checked="modelValue"
    :aria-label="label || (modelValue ? activeText : inactiveText)"
    :disabled="disabled"
    @click="toggle"
  >
    <span class="twin-switch__track">
      <span class="twin-switch__text twin-switch__text--on twin-tabular">{{ activeText }}</span>
      <span class="twin-switch__text twin-switch__text--off twin-tabular">{{ inactiveText }}</span>
      <span class="twin-switch__thumb" aria-hidden="true">
        <i class="twin-switch__grip" />
      </span>
    </span>
    <span v-if="label" class="twin-switch__label">{{ label }}</span>
  </button>
</template>

<style scoped>
.twin-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--twin-color-text);
  cursor: pointer;
  user-select: none;
}

.twin-switch--disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.twin-switch__track {
  position: relative;
  display: inline-grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  min-width: 68px;
  height: 24px;
  padding: 2px;
  background: rgba(var(--twin-color-canvas-rgb), 0.88);
  border: 1px solid var(--twin-color-structure);
  box-shadow: inset 0 1px 4px rgba(0, 0, 0, 0.35);
  transition: border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-switch--sm .twin-switch__track {
  min-width: 56px;
  height: 20px;
}

.twin-switch--on .twin-switch__track {
  border-color: var(--twin-color-accent);
  background: rgba(var(--twin-color-accent-rgb), 0.14);
}

.twin-switch__text {
  position: relative;
  z-index: 1;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-align: center;
  color: var(--twin-color-muted);
  transition: color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-switch--on .twin-switch__text--on {
  color: var(--twin-color-accent);
}

.twin-switch:not(.twin-switch--on) .twin-switch__text--off {
  color: var(--twin-color-text);
}

.twin-switch__thumb {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  z-index: 2;
  width: calc(50% - 2px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, var(--twin-color-structure), var(--twin-color-panel));
  border: 1px solid var(--twin-color-border-subtle);
  transform: translateX(0);
  transition:
    transform var(--twin-motion-mode) var(--twin-ease-hud),
    background var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-switch--on .twin-switch__thumb {
  transform: translateX(100%);
  background: linear-gradient(180deg, var(--twin-color-highlight), var(--twin-color-accent));
  border-color: var(--twin-color-accent);
  box-shadow: 0 0 8px rgba(var(--twin-color-accent-rgb), 0.55);
}

.twin-switch__grip {
  display: block;
  width: 6px;
  height: 8px;
  border-left: 1px solid rgba(0, 0, 0, 0.35);
  border-right: 1px solid rgba(0, 0, 0, 0.35);
}

.twin-switch__label {
  font-size: 12.5px;
  color: var(--twin-color-text);
}
</style>
