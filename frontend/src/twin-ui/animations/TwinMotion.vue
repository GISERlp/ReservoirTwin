<script setup lang="ts">
import { computed } from 'vue'
import { useReducedMotion } from './useReducedMotion'
import { useVisibilityPause } from './useVisibilityPause'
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
const { isPageHidden } = useVisibilityPause()
const animate = computed(() => !props.disabled && !isReducedMotion.value && !isPageHidden.value)
</script>

<template>
  <Transition :name="`twin-m-${preset}`" :css="animate" :mode="!animate || mode === 'default' ? undefined : mode">
    <slot />
  </Transition>
</template>

<!-- Unscoped & strictly .twin-m-* namespaced so slotted child components (e.g. TwinPanel)
     always receive active transitions without being overridden by child hover transitions. -->
<style>
/* FX01: panel-fade — vertical lift + crisp opacity fade */
.twin-m-panel-fade-enter-active,
.twin-m-panel-fade-leave-active {
  transition:
    opacity calc(320ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)),
    transform calc(320ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)) !important;
  will-change: opacity, transform;
}
.twin-m-panel-fade-enter-from,
.twin-m-panel-fade-leave-to {
  opacity: 0;
  transform: translateY(18px);
}

/* FX02: mechanical-unfold — top-anchored industrial hatch unfold (clip-path + scale) */
.twin-m-mechanical-unfold-enter-active,
.twin-m-mechanical-unfold-leave-active {
  transition:
    opacity calc(420ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)),
    transform calc(420ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)),
    clip-path calc(420ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)) !important;
  transform-origin: center top;
  will-change: opacity, transform, clip-path;
}
.twin-m-mechanical-unfold-enter-to,
.twin-m-mechanical-unfold-leave-from {
  clip-path: inset(0 0 0 0);
}
.twin-m-mechanical-unfold-enter-from,
.twin-m-mechanical-unfold-leave-to {
  opacity: 0;
  transform: scaleX(0.88) scaleY(0.56);
  clip-path: inset(0 0 58% 0);
}

/* FX03: sidebar-slide-left / right — directional lateral glide from viewport edge */
.twin-m-sidebar-slide-left-enter-active,
.twin-m-sidebar-slide-left-leave-active,
.twin-m-sidebar-slide-right-enter-active,
.twin-m-sidebar-slide-right-leave-active {
  transition:
    opacity calc(300ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)),
    transform calc(300ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)) !important;
  will-change: opacity, transform;
}
.twin-m-sidebar-slide-left-enter-from,
.twin-m-sidebar-slide-left-leave-to {
  opacity: 0;
  transform: translateX(-64px);
}
.twin-m-sidebar-slide-right-enter-from,
.twin-m-sidebar-slide-right-leave-to {
  opacity: 0;
  transform: translateX(64px);
}

/* FX08: module-switch — peer relay (old glides left, new enters from right) */
.twin-m-module-switch-enter-active,
.twin-m-module-switch-leave-active {
  transition:
    opacity calc(240ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)),
    transform calc(240ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)) !important;
  will-change: opacity, transform;
}
.twin-m-module-switch-enter-from {
  opacity: 0;
  transform: translateX(30px) scale(0.985);
}
.twin-m-module-switch-leave-to {
  opacity: 0;
  transform: translateX(-30px) scale(0.985);
}

/* FX09: state-fade — strictly in-place crossfade (zero spatial shift) */
.twin-m-state-fade-enter-active,
.twin-m-state-fade-leave-active {
  transition:
    opacity calc(260ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)),
    filter calc(260ms * var(--twin-motion-scale, 1)) var(--twin-ease-hud, cubic-bezier(0.22, 1, 0.36, 1)) !important;
  will-change: opacity, filter;
}
.twin-m-state-fade-enter-from,
.twin-m-state-fade-leave-to {
  opacity: 0;
  filter: blur(2px);
}

/* SP-FX01: Scientific Pro utility fade (180ms cubic-bezier(0.2,0,0,1), zero shift) */
.twin-m-sp-fade-enter-active,
.twin-m-sp-fade-leave-active {
  transition: opacity calc(180ms * var(--twin-motion-scale, 1)) cubic-bezier(0.2, 0, 0, 1) !important;
  will-change: opacity;
}
.twin-m-sp-fade-enter-from,
.twin-m-sp-fade-leave-to {
  opacity: 0;
}

/* SP-FX02: Scientific Pro short reveal/collapse slide (200ms, 8px calm glide) */
.twin-m-sp-slide-enter-active,
.twin-m-sp-slide-leave-active {
  transition:
    opacity calc(200ms * var(--twin-motion-scale, 1)) cubic-bezier(0.2, 0, 0, 1),
    transform calc(200ms * var(--twin-motion-scale, 1)) cubic-bezier(0.2, 0, 0, 1) !important;
  will-change: opacity, transform;
}
.twin-m-sp-slide-enter-from,
.twin-m-sp-slide-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
