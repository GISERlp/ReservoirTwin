<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronUp } from '@lucide/vue'
import type { TwinPanelVariant } from '../themes/tokens'
import { useTwinTheme } from '../themes/useTwinTheme'

export interface TwinPanelProps {
  title: string
  subtitle?: string
  variant?: TwinPanelVariant
  cutCorner?: number
  collapsible?: boolean
  collapsed?: boolean
  opacity?: number
  badge?: string
  padded?: boolean
  interactive?: boolean
  loading?: boolean
  sweep?: boolean
}

const props = withDefaults(defineProps<TwinPanelProps>(), {
  subtitle: '',
  variant: 'standard',
  cutCorner: undefined,
  collapsible: false,
  collapsed: false,
  opacity: undefined,
  badge: '',
  padded: true,
  interactive: false,
  loading: false,
  sweep: false,
})

const { tokens: themeTokens } = useTwinTheme()

const emit = defineEmits<{
  'update:collapsed': [value: boolean]
  toggle: [value: boolean]
}>()

const panelRef = ref<HTMLElement | null>(null)
const boxWidth = ref(340)
const boxHeight = ref(200)

let resizeObserver: ResizeObserver | null = null

function updateSize(el: HTMLElement) {
  const rect = el.getBoundingClientRect()
  if (rect.width > 0 && rect.height > 0) {
    boxWidth.value = Math.round(rect.width)
    boxHeight.value = Math.round(rect.height)
  }
}

onMounted(() => {
  if (!panelRef.value) return
  updateSize(panelRef.value)
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        if (width > 0 && height > 0) {
          boxWidth.value = Math.round(width)
          boxHeight.value = Math.round(height)
        }
      }
    })
    resizeObserver.observe(panelRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

const safeCut = computed(() => {
  const raw = props.cutCorner ?? themeTokens.value.geometry.cutCornerPx
  return Math.max(0, Math.min(16, Math.round(raw)))
})
const safeOpacity = computed(() => {
  const raw = props.opacity ?? themeTokens.value.geometry.panelOpacity
  return Math.max(0.45, Math.min(1, raw))
})

const chamferPoints = computed(() => {
  const w = Math.max(40, boxWidth.value)
  const h = Math.max(36, boxHeight.value)
  const c = Math.min(safeCut.value, Math.floor(Math.min(w, h) / 4))
  // Top-left & bottom-right 45-degree Industrial HUD bevel, plus crisp top-right micro-chamfer
  const cSmall = Math.max(0, Math.round(c * 0.5))
  return [
    `${c},0.5`,
    `${w - cSmall},0.5`,
    `${w - 0.5},${cSmall}`,
    `${w - 0.5},${h - c}`,
    `${w - c},${h - 0.5}`,
    `${cSmall},${h - 0.5}`,
    `0.5,${h - cSmall}`,
    `0.5,${c}`,
  ].join(' ')
})

const clipPolygonStyle = computed(() => {
  const c = safeCut.value
  const cSmall = Math.max(0, Math.round(c * 0.5))
  return {
    '--panel-cut': `${c}px`,
    '--panel-cut-small': `${cSmall}px`,
    '--panel-bg-alpha': String(props.variant === 'overlay' ? Math.min(safeOpacity.value, 0.78) : safeOpacity.value),
  }
})

const strokeColor = computed(() => {
  switch (props.variant) {
    case 'highlight':
      return 'var(--twin-color-border-strong)'
    case 'structural':
      return 'var(--twin-color-border-subtle)'
    case 'overlay':
      return 'var(--twin-color-border-subtle)'
    default:
      return 'var(--twin-color-border-subtle)'
  }
})

const cornerAccentColor = computed(() => {
  return props.variant === 'overlay' ? 'var(--twin-color-highlight)' : 'var(--twin-color-accent)'
})

function handleToggleCollapse() {
  if (!props.collapsible) return
  const next = !props.collapsed
  emit('update:collapsed', next)
  emit('toggle', next)
}
</script>

<template>
  <section
    ref="panelRef"
    class="twin-panel"
    :class="[
      `twin-panel--${variant}`,
      {
        'twin-panel--collapsed': collapsed,
        'twin-panel--interactive': interactive,
        'twin-panel--loading': loading,
        'twin-panel--sweep': sweep,
      },
    ]"
    :style="clipPolygonStyle"
    :data-variant="variant"
    :data-collapsed="collapsed ? 'true' : 'false'"
    :aria-busy="loading ? 'true' : undefined"
  >
    <!-- Chamfered background plate (isolated so interactive popovers are never clipped) -->
    <div class="twin-panel__bg" aria-hidden="true">
      <span v-if="sweep" class="twin-panel__sweep-bar" />
    </div>

    <!-- Pixel-accurate Industrial HUD SVG perimeter frame (pointer-events: none) -->
    <svg
      class="twin-panel__frame"
      :viewBox="`0 0 ${boxWidth} ${boxHeight}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        :points="chamferPoints"
        fill="none"
        :stroke="strokeColor"
        stroke-width="1"
        vector-effect="non-scaling-stroke"
      />
      <!-- Top-left beveled HUD bracket -->
      <polyline
        :points="`0.5,${safeCut + 12} 0.5,${safeCut} ${safeCut},0.5 ${safeCut + 20},0.5`"
        fill="none"
        :stroke="cornerAccentColor"
        :stroke-width="variant === 'highlight' ? 2 : 1.5"
        vector-effect="non-scaling-stroke"
      />
      <!-- Bottom-right beveled HUD bracket -->
      <polyline
        :points="`${boxWidth - safeCut - 20},${boxHeight - 0.5} ${boxWidth - safeCut},${boxHeight - 0.5} ${boxWidth - 0.5},${boxHeight - safeCut} ${boxWidth - 0.5},${boxHeight - safeCut - 12}`"
        fill="none"
        :stroke="cornerAccentColor"
        :stroke-width="variant === 'highlight' ? 2 : 1.5"
        vector-effect="non-scaling-stroke"
      />
      <!-- Top highlight scanline bar for highlight variant -->
      <line
        v-if="variant === 'highlight'"
        :x1="safeCut + 26"
        y1="1"
        :x2="Math.max(safeCut + 80, Math.round(boxWidth * 0.45))"
        y2="1"
        stroke="var(--twin-color-accent)"
        stroke-opacity="0.88"
        stroke-width="2"
      />
    </svg>

    <header class="twin-panel__header">
      <slot name="header">
        <div class="twin-panel__title-group">
          <span class="twin-panel__marker" aria-hidden="true">
            <span class="twin-panel__marker-bar" />
            <span class="twin-panel__marker-bar twin-panel__marker-bar--sub" />
          </span>
          <slot name="icon" />
          <div class="twin-panel__title-stack">
            <h2 class="twin-panel__title" :title="title">{{ title }}</h2>
            <span v-if="subtitle" class="twin-panel__subtitle" :title="subtitle">{{ subtitle }}</span>
          </div>
          <span v-if="badge" class="twin-panel__badge">{{ badge }}</span>
        </div>
      </slot>

      <div class="twin-panel__header-right">
        <span class="twin-panel__hatch" aria-hidden="true" />
        <slot name="extra" />
        <button
          v-if="collapsible"
          type="button"
          class="twin-panel__collapse-btn twin-focus-ring"
          :aria-expanded="!collapsed"
          :aria-label="collapsed ? `展开 ${title}` : `折叠 ${title}`"
          @click="handleToggleCollapse"
        >
          <ChevronUp
            class="twin-panel__chevron"
            :class="{ 'twin-panel__chevron--rotated': collapsed }"
            :size="14"
            aria-hidden="true"
          />
        </button>
      </div>
    </header>

    <!-- Smooth M02 animated collapse container (CSS grid-template-rows + opacity) -->
    <div class="twin-panel__collapsible" :class="{ 'twin-panel__collapsible--closed': collapsed }">
      <div class="twin-panel__collapsible-inner">
        <div
          class="twin-panel__body"
          :class="{ 'twin-panel__body--padded': padded }"
        >
          <slot />
          <div v-if="loading" class="twin-panel__loading-overlay" role="status" aria-label="加载中">
            <div class="twin-panel__loading-line twin-skeleton-bar" />
            <div class="twin-panel__loading-line twin-panel__loading-line--short twin-skeleton-bar" />
            <span class="twin-panel__loading-text">同步中…</span>
          </div>
        </div>

        <footer v-if="$slots.footer" class="twin-panel__footer">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </section>
</template>

<style scoped>
.twin-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: var(--twin-color-text);
  transition: transform var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-panel__bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 68% 42% at 14% 0%, rgba(var(--twin-color-accent-rgb), 0.08), transparent 70%),
    linear-gradient(
      180deg,
      rgba(var(--twin-color-panel-rgb), var(--panel-bg-alpha, 0.92)) 0%,
      rgba(var(--twin-color-bg-rgb), var(--panel-bg-alpha, 0.94)) 100%
    );
  backdrop-filter: blur(10px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  clip-path: polygon(
    var(--panel-cut, 10px) 0,
    calc(100% - var(--panel-cut-small, 5px)) 0,
    100% var(--panel-cut-small, 5px),
    100% calc(100% - var(--panel-cut, 10px)),
    calc(100% - var(--panel-cut, 10px)) 100%,
    var(--panel-cut-small, 5px) 100%,
    0 calc(100% - var(--panel-cut-small, 5px)),
    0 var(--panel-cut, 10px)
  );
}

.twin-panel--highlight .twin-panel__bg {
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-accent-rgb), 0.14) 0%,
    rgba(var(--twin-color-panel-rgb), var(--panel-bg-alpha, 0.92)) 26%,
    rgba(var(--twin-color-bg-rgb), var(--panel-bg-alpha, 0.94)) 100%
  );
}

.twin-panel--structural .twin-panel__bg {
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-bg-rgb), 0.96) 0%,
    rgba(var(--twin-color-panel-rgb), var(--panel-bg-alpha, 0.92)) 100%
  );
}

.twin-panel--overlay .twin-panel__bg {
  background: rgba(var(--twin-color-bg-rgb), var(--panel-bg-alpha, 0.78));
}

.twin-panel__frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 2;
  pointer-events: none;
}

.twin-panel__header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px 8px 14px;
  border-bottom: 1px solid var(--twin-color-border-subtle);
  background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.11) 0%, rgba(var(--twin-color-panel-rgb), 0) 68%);
  min-width: 0;
}

.twin-panel--structural .twin-panel__header {
  background: linear-gradient(90deg, rgba(var(--twin-color-structure-rgb), 0.55) 0%, rgba(var(--twin-color-bg-rgb), 0.28) 100%);
  border-bottom-color: var(--twin-color-border-subtle);
}

.twin-panel--collapsed .twin-panel__header {
  border-bottom-color: transparent;
}

.twin-panel__header::after {
  content: '';
  position: absolute;
  left: 14px;
  bottom: -1px;
  width: 72px;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--twin-color-accent) 0%,
    rgba(var(--twin-color-accent-rgb), 0.3) 65%,
    transparent 100%
  );
  pointer-events: none;
}

.twin-panel--collapsed .twin-panel__header::after {
  opacity: 0.4;
}

.twin-panel__title-group {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}

.twin-panel__marker {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.twin-panel__marker-bar {
  display: block;
  width: 3px;
  height: 14px;
  background: var(--twin-color-accent);
  transform: skewX(-18deg);
}

.twin-panel__marker-bar--sub {
  width: 2px;
  height: 11px;
  background: var(--twin-color-primary);
  opacity: 0.75;
}

.twin-panel__title-stack {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
}

.twin-panel__title {
  margin: 0;
  font-size: var(--twin-font-size-panel-title);
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 0 1 auto;
  min-width: 0;
}

.twin-panel__subtitle {
  font-size: 11px;
  color: var(--twin-color-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1 10 0;
  min-width: 0;
}

.twin-panel__badge {
  padding: 1px 6px;
  font-size: 11px;
  font-family: var(--twin-font-numeric);
  color: var(--twin-color-accent);
  border: 1px solid var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
  flex-shrink: 0;
}

.twin-panel__header-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.twin-panel__hatch {
  width: 24px;
  height: 9px;
  background: repeating-linear-gradient(
    -58deg,
    rgba(var(--twin-color-highlight-rgb), 0.42) 0px,
    rgba(var(--twin-color-highlight-rgb), 0.42) 2px,
    transparent 2px,
    transparent 5px
  );
  opacity: 0.72;
  flex-shrink: 0;
}

@media (max-width: 1440px) {
  .twin-panel__hatch,
  .twin-panel__subtitle {
    display: none;
  }

  .twin-panel__title {
    font-size: 15px;
  }
}

.twin-panel__collapse-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.65);
  color: var(--twin-color-highlight);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-panel__collapse-btn:hover {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  color: var(--twin-color-text);
}

.twin-panel__body {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.twin-panel__body--padded {
  padding: 12px 14px;
}

.twin-panel__collapsible {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition:
    grid-template-rows var(--twin-motion-panel) var(--twin-ease-hud),
    opacity var(--twin-motion-panel) var(--twin-ease-hud);
}

.twin-panel__collapsible--closed {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}

.twin-panel__collapsible-inner {
  overflow: hidden;
  min-height: 0;
}

.twin-panel__chevron {
  transition: transform var(--twin-motion-panel) var(--twin-ease-hud);
}

.twin-panel__chevron--rotated {
  transform: rotate(180deg);
}

.twin-panel__sweep-bar {
  position: absolute;
  top: 0;
  left: 0;
  width: 38%;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--twin-color-accent), transparent);
  animation: twinScanSweep 3.8s linear infinite;
}

.twin-panel__loading-overlay {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  padding: 14px;
  background: rgba(var(--twin-color-canvas-rgb), 0.78);
  backdrop-filter: blur(2px);
}

.twin-panel__loading-line {
  height: 10px;
  width: 82%;
}

.twin-panel__loading-line--short {
  width: 54%;
}

.twin-panel__loading-text {
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--twin-color-accent);
}

.twin-panel__footer {
  position: relative;
  z-index: 1;
  padding: 8px 14px;
  border-top: 1px solid var(--twin-color-border-subtle);
  font-size: 12px;
  color: var(--twin-color-muted);
}

.twin-panel--interactive {
  transition:
    transform var(--twin-motion-hover) var(--twin-ease-hud),
    filter var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-panel--interactive:hover {
  filter: drop-shadow(0 0 10px rgba(var(--twin-color-accent-rgb), 0.22));
}

.twin-panel--interactive:hover .twin-panel__header {
  background: linear-gradient(
    90deg,
    rgba(var(--twin-color-accent-rgb), 0.18) 0%,
    rgba(var(--twin-color-panel-rgb), 0) 76%
  );
}

@media (prefers-reduced-motion: reduce) {
  .twin-panel__sweep-bar {
    animation: none;
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-panel__sweep-bar {
  animation: none;
  display: none;
}
</style>
