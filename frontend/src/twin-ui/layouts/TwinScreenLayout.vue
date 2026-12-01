<script setup lang="ts">
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from '@lucide/vue'

export interface TwinScreenLayoutProps {
  leftCollapsed?: boolean
  rightCollapsed?: boolean
  showLeft?: boolean
  showRight?: boolean
  collapsibleSidebars?: boolean
}

const props = withDefaults(defineProps<TwinScreenLayoutProps>(), {
  leftCollapsed: false,
  rightCollapsed: false,
  showLeft: true,
  showRight: true,
  collapsibleSidebars: true,
})

const emit = defineEmits<{
  'update:leftCollapsed': [value: boolean]
  'update:rightCollapsed': [value: boolean]
}>()

function toggleLeft() {
  emit('update:leftCollapsed', !props.leftCollapsed)
}

function toggleRight() {
  emit('update:rightCollapsed', !props.rightCollapsed)
}
</script>

<template>
  <div
    class="twin-screen"
    :data-left-collapsed="leftCollapsed ? 'true' : 'false'"
    :data-right-collapsed="rightCollapsed ? 'true' : 'false'"
  >
    <!-- Full-bleed central spatial scene layer (unobstructed pointer interaction) -->
    <main class="twin-screen__scene" aria-label="空间场景主画布">
      <slot name="scene" />
    </main>

    <!-- Non-blocking HUD scene overlays (scale bar, compass, annotations) -->
    <div v-if="$slots['scene-overlay']" class="twin-screen__scene-overlay">
      <slot name="scene-overlay" />
    </div>

    <!-- Single top global header -->
    <div class="twin-screen__header">
      <slot name="header" />
    </div>

    <!-- Left floating equal-height sidebar -->
    <aside
      v-if="showLeft && $slots.left"
      class="twin-screen__sidebar twin-screen__sidebar--left"
      :class="{ 'twin-screen__sidebar--collapsed': leftCollapsed }"
      aria-label="左侧功能栏"
    >
      <div class="twin-screen__sidebar-scroll twin-scroll">
        <slot name="left" />
      </div>
    </aside>

    <!-- Always-accessible Left collapse/restore HUD tab -->
    <button
      v-if="showLeft && $slots.left && collapsibleSidebars"
      type="button"
      class="twin-screen__rail-toggle twin-screen__rail-toggle--left twin-focus-ring"
      :class="{ 'twin-screen__rail-toggle--collapsed': leftCollapsed }"
      :aria-expanded="!leftCollapsed"
      :aria-label="leftCollapsed ? '展开左侧面板' : '收起左侧面板'"
      :title="leftCollapsed ? '展开左侧面板' : '收起左侧面板'"
      @click="toggleLeft"
    >
      <PanelLeftOpen v-if="leftCollapsed" :size="15" aria-hidden="true" />
      <PanelLeftClose v-else :size="15" aria-hidden="true" />
    </button>

    <!-- Right floating equal-height sidebar -->
    <aside
      v-if="showRight && $slots.right"
      class="twin-screen__sidebar twin-screen__sidebar--right"
      :class="{ 'twin-screen__sidebar--collapsed': rightCollapsed }"
      aria-label="右侧功能栏"
    >
      <div class="twin-screen__sidebar-scroll twin-scroll">
        <slot name="right" />
      </div>
    </aside>

    <!-- Always-accessible Right collapse/restore HUD tab -->
    <button
      v-if="showRight && $slots.right && collapsibleSidebars"
      type="button"
      class="twin-screen__rail-toggle twin-screen__rail-toggle--right twin-focus-ring"
      :class="{ 'twin-screen__rail-toggle--collapsed': rightCollapsed }"
      :aria-expanded="!rightCollapsed"
      :aria-label="rightCollapsed ? '展开右侧面板' : '收起右侧面板'"
      :title="rightCollapsed ? '展开右侧面板' : '收起右侧面板'"
      @click="toggleRight"
    >
      <PanelRightOpen v-if="rightCollapsed" :size="15" aria-hidden="true" />
      <PanelRightClose v-else :size="15" aria-hidden="true" />
    </button>

    <!-- Bottom floating dock (single non-duplicate tool/scene strip) -->
    <div v-if="$slots.bottom" class="twin-screen__bottom">
      <slot name="bottom" />
    </div>
  </div>
</template>

<style scoped>
.twin-screen {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: var(--twin-color-canvas);
}

.twin-screen__scene {
  position: absolute;
  inset: 0;
  z-index: var(--twin-z-scene);
  pointer-events: auto;
}

.twin-screen__scene-overlay {
  position: absolute;
  top: var(--twin-header-height);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--twin-z-scene-overlay);
  pointer-events: none;
}

.twin-screen__scene-overlay :deep(> *) {
  pointer-events: auto;
}

.twin-screen__header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: var(--twin-z-header);
  pointer-events: auto;
}

.twin-screen__sidebar {
  position: absolute;
  top: calc(var(--twin-header-height) + var(--twin-gap));
  bottom: var(--twin-gap);
  width: var(--twin-sidebar-width);
  z-index: var(--twin-z-sidebar);
  display: flex;
  flex-direction: column;
  pointer-events: none;
  transition:
    transform var(--twin-motion-panel) var(--twin-ease-hud),
    opacity var(--twin-motion-panel) var(--twin-ease-hud);
}

.twin-screen__sidebar--left {
  left: var(--twin-gap);
}

.twin-screen__sidebar--right {
  right: var(--twin-gap);
}

.twin-screen__sidebar--left.twin-screen__sidebar--collapsed {
  transform: translateX(calc(-100% - var(--twin-gap) - 8px));
  opacity: 0;
  pointer-events: none;
}

.twin-screen__sidebar--right.twin-screen__sidebar--collapsed {
  transform: translateX(calc(100% + var(--twin-gap) + 8px));
  opacity: 0;
  pointer-events: none;
}

.twin-screen__sidebar-scroll {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--twin-gap);
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 2px;
  pointer-events: auto;
}

.twin-screen__sidebar--collapsed .twin-screen__sidebar-scroll {
  pointer-events: none;
}

.twin-screen__rail-toggle {
  position: absolute;
  top: calc(var(--twin-header-height) + 22px);
  z-index: var(--twin-z-toolbar);
  width: 24px;
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-bg-rgb), 0.92);
  color: var(--twin-color-accent);
  cursor: pointer;
  transition:
    left var(--twin-motion-panel) var(--twin-ease-hud),
    right var(--twin-motion-panel) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-screen__rail-toggle:hover {
  background: var(--twin-color-accent-soft);
  border-color: var(--twin-color-accent);
}

.twin-screen__rail-toggle--left {
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 4px);
  clip-path: polygon(0 0, 100% 6px, 100% calc(100% - 6px), 0 100%);
}

.twin-screen__rail-toggle--left.twin-screen__rail-toggle--collapsed {
  left: 0;
}

.twin-screen__rail-toggle--right {
  right: calc(var(--twin-gap) + var(--twin-sidebar-width) + 4px);
  clip-path: polygon(0 6px, 100% 0, 100% 100%, 0 calc(100% - 6px));
}

.twin-screen__rail-toggle--right.twin-screen__rail-toggle--collapsed {
  right: 0;
}

.twin-screen__bottom {
  position: absolute;
  left: 50%;
  bottom: var(--twin-gap);
  transform: translateX(-50%);
  z-index: var(--twin-z-toolbar);
  max-width: calc(100vw - 2 * var(--twin-gap) - 48px);
  pointer-events: none;
}

.twin-screen__bottom :deep(> *) {
  pointer-events: auto;
}

@media (max-width: 1440px) {
  .twin-screen {
    --twin-sidebar-width: 280px;
    --twin-gap: 10px;
  }
}
</style>
