<script setup lang="ts">
import { computed, type Component } from 'vue'
import { Compass, Layers, LocateFixed, Maximize2, Minus, Plus, Ruler } from '@lucide/vue'

export interface TwinMapAction {
  id: string
  label: string
  icon?: 'zoom-in' | 'zoom-out' | 'reset-view' | 'compass' | 'layers' | 'measure' | 'fullscreen' | Component
  badge?: string
}

export interface TwinMapToolbarProps {
  actions: readonly TwinMapAction[]
  activeIds?: readonly string[]
  disabledIds?: readonly string[]
  orientation?: 'vertical' | 'horizontal'
}

const props = withDefaults(defineProps<TwinMapToolbarProps>(), {
  activeIds: () => [],
  disabledIds: () => [],
  orientation: 'vertical',
})

const emit = defineEmits<{
  action: [id: string]
}>()

const activeSet = computed(() => new Set(props.activeIds))
const disabledSet = computed(() => new Set(props.disabledIds))

const ICON_MAP: Record<string, Component> = {
  'zoom-in': Plus,
  'zoom-out': Minus,
  'reset-view': LocateFixed,
  compass: Compass,
  layers: Layers,
  measure: Ruler,
  fullscreen: Maximize2,
}

function resolveIcon(action: TwinMapAction): Component {
  if (typeof action.icon === 'string' && ICON_MAP[action.icon]) {
    return ICON_MAP[action.icon]
  }
  if (action.icon && typeof action.icon !== 'string') {
    return action.icon
  }
  return ICON_MAP[action.id] ?? LocateFixed
}

function trigger(id: string) {
  if (disabledSet.value.has(id)) return
  emit('action', id)
}
</script>

<template>
  <div
    class="twin-map-toolbar"
    :class="`twin-map-toolbar--${orientation}`"
    role="toolbar"
    aria-label="空间视图语义工具栏"
  >
    <button
      v-for="item in actions"
      :key="item.id"
      type="button"
      class="twin-map-toolbar__btn twin-focus-ring"
      :class="{
        'twin-map-toolbar__btn--active': activeSet.has(item.id),
      }"
      :disabled="disabledSet.has(item.id)"
      :aria-label="item.label"
      :aria-pressed="activeSet.has(item.id)"
      :title="item.label"
      @click="trigger(item.id)"
    >
      <component :is="resolveIcon(item)" :size="16" aria-hidden="true" />
      <span v-if="item.badge" class="twin-map-toolbar__badge twin-tabular">{{ item.badge }}</span>
    </button>
  </div>
</template>

<style scoped>
.twin-map-toolbar {
  display: inline-flex;
  padding: 4px;
  gap: 4px;
  background: rgba(var(--twin-color-bg-rgb), 0.9);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: 2px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07);
  backdrop-filter: blur(10px);
}

.twin-map-toolbar--vertical {
  flex-direction: column;
}

.twin-map-toolbar--horizontal {
  flex-direction: row;
}

.twin-map-toolbar__btn {
  position: relative;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-panel-rgb), 0.78);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  cursor: pointer;
  transition:
    color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    transform 100ms var(--twin-ease-hud);
}

.twin-map-toolbar__btn:hover:not(:disabled) {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
}

.twin-map-toolbar__btn:active:not(:disabled) {
  transform: scale(0.94);
}

.twin-map-toolbar__btn--active {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: rgba(var(--twin-color-accent-rgb), 0.2);
  box-shadow: inset 2px 0 0 var(--twin-color-accent);
}

.twin-map-toolbar__btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.twin-map-toolbar__badge {
  position: absolute;
  top: 1px;
  right: 2px;
  font-size: 9px;
  color: var(--twin-color-accent);
}
</style>
