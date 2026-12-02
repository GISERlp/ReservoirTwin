<script setup lang="ts">
import { computed } from 'vue'
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from '@lucide/vue'
import type { TwinGridPreset, TwinLayoutId } from './layoutPresets'

export interface TwinLayoutProps {
  template?: TwinLayoutId
  leftCollapsed?: boolean
  rightCollapsed?: boolean
  showLeft?: boolean
  showRight?: boolean
  collapsibleSidebars?: boolean
  showTimeline?: boolean
  singleSide?: 'left' | 'right'
  gridPreset?: TwinGridPreset
  telemetryColumns?: number
  contained?: boolean
  entrance?: boolean
}

const props = withDefaults(defineProps<TwinLayoutProps>(), {
  template: 'L01',
  leftCollapsed: false,
  rightCollapsed: false,
  showLeft: true,
  showRight: true,
  collapsibleSidebars: true,
  showTimeline: false,
  singleSide: 'right',
  gridPreset: '2x2',
  telemetryColumns: 3,
  contained: false,
  entrance: false,
})

const emit = defineEmits<{
  'update:leftCollapsed': [value: boolean]
  'update:rightCollapsed': [value: boolean]
}>()

const hasSceneBackdrop = computed(() => ['L01', 'L02', 'L03', 'L04'].includes(props.template))

const showLeftSidebar = computed(() => {
  if (!props.showLeft) return false
  if (props.template === 'L06') return false
  if (props.template === 'L03') return props.singleSide === 'left'
  return true
})

const showRightSidebar = computed(() => {
  if (!props.showRight) return false
  if (props.template === 'L06') return false
  if (props.template === 'L03') return props.singleSide === 'right'
  return true
})

const isSplitWorkspace = computed(() => props.template === 'L05')
const isTelemetryGrid = computed(() => props.template === 'L06')

function toggleLeft() {
  emit('update:leftCollapsed', !props.leftCollapsed)
}

function toggleRight() {
  emit('update:rightCollapsed', !props.rightCollapsed)
}
</script>

<template>
  <div
    class="twin-layout"
    :class="[
      `twin-layout--${template.toLowerCase()}`,
      {
        'twin-layout--contained': contained,
        'twin-layout--split': isSplitWorkspace,
        'twin-layout--telemetry': isTelemetryGrid,
      },
    ]"
    :data-layout-template="template"
    :data-left-collapsed="leftCollapsed ? 'true' : 'false'"
    :data-right-collapsed="rightCollapsed ? 'true' : 'false'"
  >
    <!-- Layer 0: Full-bleed spatial canvas (L01 / L02 / L03 / L04) -->
    <main v-if="hasSceneBackdrop" class="twin-layout__scene" aria-label="空间场景主画布">
      <slot name="scene" />
    </main>

    <!-- Layer 10: Non-blocking scene HUD overlay -->
    <div v-if="hasSceneBackdrop && $slots['scene-overlay']" class="twin-layout__scene-overlay">
      <slot name="scene-overlay" />
    </div>

    <!-- Floating map toolbar slot (engine-agnostic, tracks right rail state smoothly) -->
    <div
      v-if="hasSceneBackdrop && $slots.toolbar"
      class="twin-layout__toolbar"
      :class="{
        'twin-layout__toolbar--expanded': !showRightSidebar || rightCollapsed,
        'twin-layout__toolbar--raised': showTimeline && Boolean($slots.timeline),
      }"
    >
      <slot name="toolbar" />
    </div>

    <!-- L03 floating feature popover slot -->
    <Transition name="twin-float">
      <div v-if="template === 'L03' && $slots.popover" class="twin-layout__popover">
        <slot name="popover" />
      </div>
    </Transition>

    <!-- L04 floating video/media picture-in-picture slot -->
    <Transition name="twin-float">
      <div v-if="template === 'L04' && $slots['video-float']" class="twin-layout__video-float">
        <slot name="video-float" />
      </div>
    </Transition>

    <!-- Top Single Global Header -->
    <div class="twin-layout__header" :class="{ 'twin-hud-enter': entrance }">
      <slot name="header" />
    </div>

    <!-- L05 Multi-feed workspace body (Left rail + Central switchable 1x1 / 2x2 / 3x2 grid + Right rail) -->
    <div v-if="isSplitWorkspace" class="twin-layout__split-body">
      <aside
        v-if="$slots.left"
        class="twin-layout__split-rail twin-layout__split-rail--left twin-scroll"
        :class="{ 'twin-layout__split-rail--collapsed': leftCollapsed }"
        aria-label="左侧分组栏"
      >
        <slot name="left" />
      </aside>

      <section class="twin-layout__grid-stage" aria-label="多画面网格工作区">
        <div
          class="twin-layout__media-grid"
          :class="`twin-layout__media-grid--${gridPreset}`"
          :data-grid-preset="gridPreset"
        >
          <slot name="grid" />
        </div>
        <Transition name="twin-slide-up">
          <div v-if="showTimeline && $slots.timeline" class="twin-layout__split-timeline">
            <slot name="timeline" />
          </div>
        </Transition>
      </section>

      <aside
        v-if="$slots.right"
        class="twin-layout__split-rail twin-layout__split-rail--right twin-scroll"
        :class="{ 'twin-layout__split-rail--collapsed': rightCollapsed }"
        aria-label="右侧详情栏"
      >
        <slot name="right" />
      </aside>
    </div>

    <!-- L06 Industrial Telemetry Grid workspace (non-GIS Grafana-inspired responsive grid) -->
    <main v-else-if="isTelemetryGrid" class="twin-layout__telemetry-body twin-scroll" aria-label="工业监测网格工作区">
      <div
        class="twin-layout__telemetry-grid"
        :style="{ '--telemetry-cols': String(Math.max(1, Math.min(4, telemetryColumns))) }"
      >
        <slot name="telemetry" />
      </div>
    </main>

    <!-- Floating sidebars for GIS spatial templates (L01 / L02 / L03 / L04) -->
    <template v-else>
      <aside
        v-if="showLeftSidebar && $slots.left"
        class="twin-layout__sidebar twin-layout__sidebar--left"
        :class="{ 'twin-layout__sidebar--collapsed': leftCollapsed }"
        aria-label="左侧功能栏"
      >
        <div
          class="twin-layout__sidebar-scroll twin-scroll"
          :class="{ 'twin-hud-enter': entrance }"
          style="--twin-stagger-index: 1"
          :inert="leftCollapsed"
        >
          <slot name="left" />
        </div>
      </aside>

      <button
        v-if="showLeftSidebar && $slots.left && collapsibleSidebars"
        type="button"
        class="twin-layout__rail-toggle twin-layout__rail-toggle--left twin-focus-ring"
        :class="{ 'twin-layout__rail-toggle--collapsed': leftCollapsed }"
        :aria-expanded="!leftCollapsed"
        :aria-label="leftCollapsed ? '展开左侧面板' : '收起左侧面板'"
        @click="toggleLeft"
      >
        <PanelLeftOpen v-if="leftCollapsed" :size="15" aria-hidden="true" />
        <PanelLeftClose v-else :size="15" aria-hidden="true" />
      </button>

      <aside
        v-if="showRightSidebar && $slots.right"
        class="twin-layout__sidebar twin-layout__sidebar--right"
        :class="{ 'twin-layout__sidebar--collapsed': rightCollapsed }"
        aria-label="右侧功能栏"
      >
        <div
          class="twin-layout__sidebar-scroll twin-scroll"
          :class="{ 'twin-hud-enter': entrance }"
          style="--twin-stagger-index: 2"
          :inert="rightCollapsed"
        >
          <slot name="right" />
        </div>
      </aside>

      <button
        v-if="showRightSidebar && $slots.right && collapsibleSidebars"
        type="button"
        class="twin-layout__rail-toggle twin-layout__rail-toggle--right twin-focus-ring"
        :class="{ 'twin-layout__rail-toggle--collapsed': rightCollapsed }"
        :aria-expanded="!rightCollapsed"
        :aria-label="rightCollapsed ? '展开右侧面板' : '收起右侧面板'"
        @click="toggleRight"
      >
        <PanelRightOpen v-if="rightCollapsed" :size="15" aria-hidden="true" />
        <PanelRightClose v-else :size="15" aria-hidden="true" />
      </button>

      <!-- Bottom dock stack (L02 optional scene-switcher + collapsible timeline + single bottom bar) -->
      <div
        v-if="$slots['scene-switcher'] || (showTimeline && $slots.timeline) || $slots.bottom"
        class="twin-layout__bottom-stack"
      >
        <div v-if="$slots['scene-switcher']" class="twin-layout__scene-switcher">
          <slot name="scene-switcher" />
        </div>

        <Transition name="twin-slide-up">
          <div v-if="showTimeline && $slots.timeline" class="twin-layout__timeline-dock">
            <slot name="timeline" />
          </div>
        </Transition>

        <div v-if="$slots.bottom" class="twin-layout__bottom-bar">
          <slot name="bottom" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.twin-layout {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: var(--twin-color-canvas);
}

.twin-layout--contained {
  width: 100%;
  height: 100%;
  min-height: 540px;
  --twin-sidebar-width: clamp(230px, 24%, 300px);
  --twin-header-height: 56px;
}

.twin-layout__scene {
  position: absolute;
  inset: 0;
  z-index: var(--twin-z-scene);
  pointer-events: auto;
}

.twin-layout__scene-overlay {
  position: absolute;
  top: var(--twin-header-height);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--twin-z-scene-overlay);
  pointer-events: none;
}

.twin-layout__scene-overlay :deep(> *) {
  pointer-events: auto;
}

.twin-layout__header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: var(--twin-z-header);
  pointer-events: auto;
}

.twin-layout__sidebar {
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

.twin-layout__sidebar--left {
  left: var(--twin-gap);
}

.twin-layout__sidebar--right {
  right: var(--twin-gap);
}

.twin-layout__sidebar--left.twin-layout__sidebar--collapsed {
  transform: translateX(calc(-100% - var(--twin-gap) - 10px));
  opacity: 0;
}

.twin-layout__sidebar--right.twin-layout__sidebar--collapsed {
  transform: translateX(calc(100% + var(--twin-gap) + 10px));
  opacity: 0;
}

.twin-layout__sidebar-scroll {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--twin-gap);
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 2px;
  pointer-events: auto;
}

.twin-layout__sidebar--collapsed .twin-layout__sidebar-scroll {
  pointer-events: none;
}

.twin-layout__rail-toggle {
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

.twin-layout__rail-toggle:hover {
  background: var(--twin-color-accent-soft);
  border-color: var(--twin-color-accent);
}

.twin-layout__rail-toggle--left {
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 4px);
  clip-path: polygon(0 0, 100% 6px, 100% calc(100% - 6px), 0 100%);
}

.twin-layout__rail-toggle--left.twin-layout__rail-toggle--collapsed {
  left: 0;
}

.twin-layout__rail-toggle--right {
  right: calc(var(--twin-gap) + var(--twin-sidebar-width) + 4px);
  clip-path: polygon(0 6px, 100% 0, 100% 100%, 0 calc(100% - 6px));
}

.twin-layout__rail-toggle--right.twin-layout__rail-toggle--collapsed {
  right: 0;
}

.twin-layout__toolbar {
  position: absolute;
  right: calc(var(--twin-gap) + var(--twin-sidebar-width) + 34px);
  bottom: calc(var(--twin-gap) + 56px);
  z-index: var(--twin-z-toolbar);
  transition: right var(--twin-motion-panel) var(--twin-ease-hud);
}

.twin-layout__toolbar--expanded {
  right: calc(var(--twin-gap) + 32px);
}

.twin-layout__toolbar--raised {
  bottom: calc(var(--twin-gap) + 128px);
}

.twin-layout__popover {
  position: absolute;
  top: calc(var(--twin-header-height) + 42px);
  left: 36%;
  transform: translateX(-50%);
  z-index: var(--twin-z-toolbar);
  max-width: min(380px, 44%);
}

.twin-layout__video-float {
  position: absolute;
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 36px);
  top: calc(var(--twin-header-height) + 22px);
  z-index: var(--twin-z-toolbar);
  width: min(400px, 36%);
}

.twin-layout__bottom-stack {
  position: absolute;
  left: 50%;
  bottom: var(--twin-gap);
  transform: translateX(-50%);
  z-index: var(--twin-z-toolbar);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: min(760px, calc(100% - 2 * var(--twin-gap) - 40px));
  pointer-events: none;
}

.twin-layout__scene-switcher,
.twin-layout__timeline-dock,
.twin-layout__bottom-bar {
  pointer-events: auto;
}

.twin-layout__timeline-dock {
  width: min(580px, calc(100vw - 2 * var(--twin-sidebar-width) - 120px));
}

.twin-layout--contained .twin-layout__timeline-dock {
  width: min(580px, 100%);
}

/* L05 Multi-feed Split Workspace */
.twin-layout__split-body {
  position: absolute;
  top: calc(var(--twin-header-height) + var(--twin-gap));
  right: var(--twin-gap);
  bottom: var(--twin-gap);
  left: var(--twin-gap);
  display: grid;
  grid-template-columns: var(--twin-sidebar-width) minmax(0, 1fr) var(--twin-sidebar-width);
  gap: var(--twin-gap);
}

.twin-layout__split-rail {
  display: flex;
  flex-direction: column;
  gap: var(--twin-gap);
  overflow-y: auto;
  overflow-x: hidden;
  transition: opacity var(--twin-motion-panel) var(--twin-ease-hud);
}

.twin-layout__split-rail--collapsed {
  opacity: 0.35;
}

.twin-layout__grid-stage {
  display: flex;
  flex-direction: column;
  gap: var(--twin-gap);
  min-width: 0;
  min-height: 0;
}

.twin-layout__media-grid {
  flex: 1 1 auto;
  display: grid;
  gap: 10px;
  min-height: 0;
}

.twin-layout__media-grid--1x1 {
  grid-template-columns: 1fr;
  grid-template-rows: 1fr;
}

.twin-layout__media-grid--2x2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
}

.twin-layout__media-grid--3x2 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
}

.twin-layout__split-timeline {
  flex-shrink: 0;
}

/* L06 Telemetry Grid */
.twin-layout__telemetry-body {
  position: absolute;
  top: calc(var(--twin-header-height) + var(--twin-gap));
  right: var(--twin-gap);
  bottom: var(--twin-gap);
  left: var(--twin-gap);
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 4px;
}

.twin-layout__telemetry-grid {
  display: grid;
  grid-template-columns: repeat(var(--telemetry-cols, 3), minmax(0, 1fr));
  gap: var(--twin-gap);
  align-items: start;
}

/* Transitions (M02 / M03) */
.twin-slide-up-enter-active,
.twin-slide-up-leave-active,
.twin-float-enter-active,
.twin-float-leave-active {
  transition:
    opacity var(--twin-motion-mode) var(--twin-ease-hud),
    transform var(--twin-motion-mode) var(--twin-ease-hud);
}

.twin-slide-up-enter-from,
.twin-slide-up-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

.twin-float-enter-from,
.twin-float-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

@media (max-width: 1440px) {
  .twin-layout:not(.twin-layout--contained) {
    --twin-sidebar-width: 280px;
    --twin-gap: 10px;
  }

  .twin-layout__telemetry-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
