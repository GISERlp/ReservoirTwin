<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronUp, Inbox } from '@lucide/vue'
import type { TwinPanelVariant, TwinStatusKind } from '../themes/tokens'
import { useTwinTheme } from '../themes/useTwinTheme'
import { resolveDefaultFrameForVariant, type TwinPanelFrameId } from '../decorations/panelFrames'
import type { TwinTitleStyleId } from '../decorations/titleStyles'
import TwinPanelFrame from '../decorations/TwinPanelFrame.vue'
import TwinSectionTitle from '../decorations/TwinSectionTitle.vue'

export interface TwinPanelProps {
  title: string
  subtitle?: string
  variant?: TwinPanelVariant
  /** Decoupled UI-03 panel border style (P01–P10). Auto-mapped from variant when omitted. */
  frameStyle?: TwinPanelFrameId
  /** Decoupled UI-04 title decoration style (T01–T08). */
  titleStyle?: TwinTitleStyleId
  titleAlign?: 'left' | 'center'
  status?: TwinStatusKind
  statusLabel?: string
  cutCorner?: number
  collapsible?: boolean
  collapsed?: boolean
  opacity?: number
  badge?: string
  padded?: boolean
  interactive?: boolean
  loading?: boolean
  empty?: boolean
  emptyText?: string
  sweep?: boolean
  animated?: boolean
  hideHeader?: boolean
}

const props = withDefaults(defineProps<TwinPanelProps>(), {
  subtitle: '',
  variant: 'standard',
  frameStyle: undefined,
  titleStyle: undefined,
  titleAlign: 'left',
  status: undefined,
  statusLabel: '',
  cutCorner: undefined,
  collapsible: false,
  collapsed: false,
  opacity: undefined,
  badge: '',
  padded: true,
  interactive: false,
  loading: false,
  empty: false,
  emptyText: '暂无可用内容',
  sweep: false,
  animated: false,
  hideHeader: false,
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

const resolvedFrame = computed<TwinPanelFrameId>(
  () => props.frameStyle ?? resolveDefaultFrameForVariant(props.variant),
)

const resolvedTitleStyle = computed<TwinTitleStyleId>(() => {
  if (props.titleStyle) return props.titleStyle
  if (resolvedFrame.value === 'P08') return 'T08'
  if (resolvedFrame.value === 'P10') return 'T07'
  if (props.variant === 'structural') return 'T03'
  return 'T01'
})

const safeCut = computed(() => {
  if (resolvedFrame.value === 'P05' || resolvedFrame.value === 'P08' || resolvedFrame.value === 'P10') {
    return 0
  }
  const raw = props.cutCorner ?? themeTokens.value.geometry.cutCornerPx
  return Math.max(0, Math.min(16, Math.round(raw)))
})

const safeOpacity = computed(() => {
  const raw = props.opacity ?? themeTokens.value.geometry.panelOpacity
  const clamped = Math.max(0.45, Math.min(1, raw))
  if (resolvedFrame.value === 'P07' || props.variant === 'overlay') {
    return Math.min(clamped, 0.78)
  }
  return clamped
})

const accentLevel = computed<'normal' | 'strong' | 'subtle'>(() => {
  if (props.variant === 'highlight' || resolvedFrame.value === 'P03' || resolvedFrame.value === 'P04') {
    return 'strong'
  }
  if (props.variant === 'overlay' || resolvedFrame.value === 'P07' || resolvedFrame.value === 'P10') {
    return 'subtle'
  }
  return 'normal'
})

const clipPolygonStyle = computed(() => {
  const c = safeCut.value
  const cSmall = Math.max(0, Math.round(c * 0.55))
  return {
    '--panel-cut': `${c}px`,
    '--panel-cut-small': `${cSmall}px`,
    '--panel-bg-alpha': String(safeOpacity.value),
  }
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
      `twin-panel--frame-${resolvedFrame}`,
      {
        'twin-panel--collapsed': collapsed,
        'twin-panel--interactive': interactive,
        'twin-panel--loading': loading,
        'twin-panel--sweep': sweep,
      },
    ]"
    :style="clipPolygonStyle"
    :data-variant="variant"
    :data-frame-style="resolvedFrame"
    :data-title-style="resolvedTitleStyle"
    :data-collapsed="collapsed ? 'true' : 'false'"
    :aria-busy="loading ? 'true' : undefined"
  >
    <!-- Chamfered background plate (isolated so interactive popovers are never clipped) -->
    <div class="twin-panel__bg" aria-hidden="true">
      <span v-if="sweep" class="twin-panel__sweep-bar" />
    </div>

    <!-- Decoupled UI-03 1:1 non-stretched Industrial HUD SVG Frame (pointer-events: none) -->
    <TwinPanelFrame
      :frame-style="resolvedFrame"
      :width="boxWidth"
      :height="boxHeight"
      :cut-corner="safeCut"
      :accent-level="accentLevel"
      :animated="animated || sweep"
    />

    <!-- Decoupled UI-04 Panel Header -->
    <header v-if="!hideHeader" class="twin-panel__header-wrap">
      <slot name="header">
        <TwinSectionTitle
          :title="title"
          :subtitle="subtitle"
          :badge="badge"
          :title-style="resolvedTitleStyle"
          :align="titleAlign"
          :status="status"
          :status-label="statusLabel"
          :animated="animated || sweep"
          :compact="resolvedFrame === 'P08'"
          class="twin-panel__header"
        >
          <template v-if="$slots.icon" #icon>
            <slot name="icon" />
          </template>
          <template #default>
            <h2 class="twin-panel__title" :title="title">{{ title }}</h2>
          </template>
          <template #extra>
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
          </template>
        </TwinSectionTitle>
      </slot>
    </header>

    <!-- Smooth M02 animated collapse container (CSS grid-template-rows + opacity) -->
    <div class="twin-panel__collapsible" :class="{ 'twin-panel__collapsible--closed': collapsed }">
      <div class="twin-panel__collapsible-inner">
        <div
          class="twin-panel__body"
          :class="{ 'twin-panel__body--padded': padded }"
        >
          <div v-if="empty && !loading" class="twin-panel__empty">
            <slot name="empty">
              <Inbox :size="18" aria-hidden="true" />
              <span>{{ emptyText }}</span>
            </slot>
          </div>
          <slot v-else />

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

.twin-panel--frame-P05 .twin-panel__bg,
.twin-panel--frame-P08 .twin-panel__bg,
.twin-panel--frame-P10 .twin-panel__bg {
  clip-path: none;
}

.twin-panel--frame-P05 .twin-panel__bg {
  inset: 5px;
}

.twin-panel--frame-P02 .twin-panel__bg {
  inset: 2px;
}

.twin-panel--frame-P09 .twin-panel__bg {
  inset: 4px 1px;
  clip-path: none;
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

.twin-panel--overlay .twin-panel__bg,
.twin-panel--frame-P07 .twin-panel__bg {
  background: rgba(var(--twin-color-bg-rgb), var(--panel-bg-alpha, 0.76));
  backdrop-filter: blur(12px);
}

.twin-panel--frame-P08 .twin-panel__bg {
  background: rgba(var(--twin-color-bg-rgb), var(--panel-bg-alpha, 0.95));
  backdrop-filter: none;
}

.twin-panel--frame-P10 .twin-panel__bg {
  background: rgba(var(--twin-color-bg-rgb), var(--panel-bg-alpha, 0.84));
  box-shadow: none;
}

.twin-panel__header-wrap {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.twin-panel--frame-P03 .twin-panel__header-wrap {
  padding-top: 6px;
}

.twin-panel--frame-P05 .twin-panel__header-wrap {
  padding: 5px 5px 0;
}

.twin-panel--frame-P06 .twin-panel__header-wrap {
  padding: 5px 4px 0;
}

.twin-panel--frame-P09 .twin-panel__header-wrap {
  padding-top: 4px;
}

.twin-panel--collapsed :deep(.twin-sec-title) {
  border-bottom-color: transparent;
}

.twin-panel__title {
  margin: 0;
  font-size: inherit;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 0 1 auto;
  min-width: 0;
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

.twin-panel--frame-P08 .twin-panel__body--padded {
  padding: 9px 11px;
}

.twin-panel--frame-P05 .twin-panel__body--padded,
.twin-panel--frame-P06 .twin-panel__body--padded {
  padding: 12px 16px;
}

.twin-panel__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 76px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  border: 1px dashed var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.36);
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
