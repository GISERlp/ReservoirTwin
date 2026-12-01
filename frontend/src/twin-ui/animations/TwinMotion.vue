<script setup lang="ts">
import { computed } from 'vue'
import { useReducedMotion } from './useReducedMotion'
import type { TwinMotionPresetId } from './motionPresets'

export interface TwinMotionProps {
  preset?: TwinMotionPresetId
  mode?: 'in-out' | 'out-in' | 'default'
  disabled?: boolean
}

const props = withDefaults(defineProps<TwinMotionProps>(), {
  preset: 'panel-fade',
  mode: 'out-in',
  disabled: false,
})

const { isReducedMotion } = useReducedMotion()

const transitionName = computed(() =>
  props.disabled || isReducedMotion.value ? '' : `twin-m-${props.preset}`,
)
</script>

<template>
  <Transition :name="transitionName" :mode="mode === 'default' ? undefined : mode">
    <slot />
  </Transition>
</template>

<style scoped>
/* FX01: panel-fade */
.twin-m-panel-fade-enter-active,
.twin-m-panel-fade-leave-active {
  transition:
    opacity var(--twin-motion-panel) var(--twin-ease-hud),
    transform var(--twin-motion-panel) var(--twin-ease-hud);
}
.twin-m-panel-fade-enter-from,
.twin-m-panel-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

/* FX02: mechanical-unfold */
.twin-m-mechanical-unfold-enter-active,
.twin-m-mechanical-unfold-leave-active {
  transition:
    opacity var(--twin-motion-entrance) var(--twin-ease-hud),
    transform var(--twin-motion-entrance) var(--twin-ease-hud);
  transform-origin: center top;
}
.twin-m-mechanical-unfold-enter-from,
.twin-m-mechanical-unfold-leave-to {
  opacity: 0;
  transform: scaleX(0.94) scaleY(0.96);
}

/* FX03: sidebar-slide-left / right */
.twin-m-sidebar-slide-left-enter-active,
.twin-m-sidebar-slide-left-leave-active,
.twin-m-sidebar-slide-right-enter-active,
.twin-m-sidebar-slide-right-leave-active {
  transition:
    opacity var(--twin-motion-panel) var(--twin-ease-hud),
    transform var(--twin-motion-panel) var(--twin-ease-hud);
}
.twin-m-sidebar-slide-left-enter-from,
.twin-m-sidebar-slide-left-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
.twin-m-sidebar-slide-right-enter-from,
.twin-m-sidebar-slide-right-leave-to {
  opacity: 0;
  transform: translateX(20px);
}

/* FX08: module-switch */
.twin-m-module-switch-enter-active,
.twin-m-module-switch-leave-active {
  transition:
    opacity var(--twin-motion-mode) var(--twin-ease-hud),
    transform var(--twin-motion-mode) var(--twin-ease-hud);
}
.twin-m-module-switch-enter-from {
  opacity: 0;
  transform: translateX(6px);
}
.twin-m-module-switch-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}

/* FX09: state-fade */
.twin-m-state-fade-enter-active,
.twin-m-state-fade-leave-active {
  transition: opacity 180ms var(--twin-ease-hud);
}
.twin-m-state-fade-enter-from,
.twin-m-state-fade-leave-to {
  opacity: 0;
}
</style>
