<script setup lang="ts">
import { Camera } from '@lucide/vue'

export interface TwinViewPresetItem {
  id: string
  label: string
  shortcut?: string
  disabled?: boolean
}

export interface TwinViewPresetBarProps {
  presets: readonly TwinViewPresetItem[]
  activeId?: string | null
}

withDefaults(defineProps<TwinViewPresetBarProps>(), {
  activeId: null,
})

const emit = defineEmits<{
  select: [id: string]
}>()
</script>

<template>
  <div class="twin-view-presets" role="toolbar" aria-label="空间视角预设切换">
    <button
      v-for="item in presets"
      :key="item.id"
      type="button"
      class="twin-view-presets__btn twin-focus-ring"
      :class="{ 'twin-view-presets__btn--active': activeId === item.id }"
      :aria-pressed="activeId === item.id"
      :disabled="item.disabled"
      @click="emit('select', item.id)"
    >
      <Camera :size="12" aria-hidden="true" />
      <span>{{ item.label }}</span>
      <kbd v-if="item.shortcut" class="twin-view-presets__kbd twin-tabular">{{ item.shortcut }}</kbd>
    </button>
  </div>
</template>

<style scoped>
.twin-view-presets {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 5px;
  padding: 4px;
  background: rgba(var(--twin-color-bg-rgb), 0.88);
  border: 1px solid var(--twin-color-border-subtle);
}

.twin-view-presets__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.65);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
  transition:
    color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-view-presets__btn:hover:not(:disabled) {
  color: var(--twin-color-text);
  border-color: var(--twin-color-border-strong);
}

.twin-view-presets__btn--active {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  box-shadow: inset 0 -2px 0 var(--twin-color-accent);
}

.twin-view-presets__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.twin-view-presets__kbd {
  padding: 0 4px;
  font-size: 10px;
  border: 1px solid var(--twin-color-border-subtle);
  color: var(--twin-color-highlight);
}
</style>
