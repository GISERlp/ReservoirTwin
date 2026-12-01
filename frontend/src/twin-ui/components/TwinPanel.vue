<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronUp, Inbox } from '@lucide/vue'
import type { TwinPanelVariant, TwinStatusKind } from '../themes/tokens'
import { useTwinScope } from '../themes/useTwinTheme'
import { resolveDefaultFrameForVariant, type TwinPanelFrameId } from '../decorations/panelFrames'
import type { TwinTitleStyleId } from '../decorations/titleStyles'
import type { ScientificPanelVariant, ScientificTitleVariant } from '../registry/scientificProVariants'
import TwinPanelFrame from '../decorations/TwinPanelFrame.vue'
import TwinSectionTitle from '../decorations/TwinSectionTitle.vue'

export interface TwinPanelProps {
  title: string
  subtitle?: string
  variant?: TwinPanelVariant
  /** Decoupled UI-03 panel border style (P01–P10) or Scientific Pro surface (SP-P01–SP-P04). */
  frameStyle?: TwinPanelFrameId | ScientificPanelVariant
  /** Decoupled UI-04 title decoration style (T01–T08) or Scientific Pro title (SP-T01–SP-T03). */
  titleStyle?: TwinTitleStyleId | ScientificTitleVariant
  titleAlign?: 'left' | 'center'
  /** Optional scientific metadata displayed in SP-T03 Labeled title */
  unit?: string
  updatedAt?: string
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
  unit: '',
  updatedAt: '',
  status: undefined,
  statusLabel: '',
  cutCorner: undefined,
  collapsible: false,
  collapsed: undefined,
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

const scope = useTwinScope()
const themeTokens = scope.tokens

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

const isScientificMode = computed(() => {
  if (typeof props.frameStyle === 'string' && props.frameStyle.startsWith('SP-')) return true
  return scope.family.value === 'scientific-pro'
})

const resolvedScientificSurface = computed<ScientificPanelVariant>(() => {
  if (props.frameStyle === 'SP-P01' || props.frameStyle === 'SP-P02' || props.frameStyle === 'SP-P03' || props.frameStyle === 'SP-P04') {
    return props.frameStyle
  }
  if (props.variant === 'overlay') return 'SP-P03'
  if (props.variant === 'structural') return 'SP-P04'
  return 'SP-P01'
})

const resolvedFrame = computed<TwinPanelFrameId>(() => {
  if (props.frameStyle && !props.frameStyle.startsWith('SP-')) {
    return props.frameStyle as TwinPanelFrameId
  }
  return resolveDefaultFrameForVariant(props.variant)
})

const resolvedTitleStyle = computed<TwinTitleStyleId | ScientificTitleVariant>(() => {
  if (isScientificMode.value) {
    if (props.titleStyle === 'SP-T01' || props.titleStyle === 'SP-T02' || props.titleStyle === 'SP-T03') {
      return props.titleStyle
    }
    if (resolvedScientificSurface.value === 'SP-P04') return 'SP-T03'
    return 'SP-T01'
  }
  if (props.titleStyle && !props.titleStyle.startsWith('SP-')) return props.titleStyle as TwinTitleStyleId
  if (resolvedFrame.value === 'P08') return 'T08'
  if (resolvedFrame.value === 'P10') return 'T07'
  if (props.variant === 'structural') return 'T03'
  return 'T01'
})

const safeCut = computed(() => {
  if (isScientificMode.value) return 0
  if (resolvedFrame.value === 'P05' || resolvedFrame.value === 'P08' || resolvedFrame.value === 'P10') {
    return 0
  }
  const raw = props.cutCorner ?? themeTokens.value.geometry.cutCornerPx
  return Math.max(0, Math.min(16, Math.round(raw)))
})

const safeOpacity = computed(() => {
  if (isScientificMode.value) {
    const raw = props.opacity ?? (resolvedScientificSurface.value === 'SP-P03' ? 0.98 : 1)
    return Math.max(0.92, Math.min(1, raw))
  }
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

const internalCollapsed = ref(false)
const isCollapsed = computed(() =>
  props.collapsed !== undefined ? props.collapsed : internalCollapsed.value,
)

function handleToggleCollapse() {
  if (!props.collapsible) return
  const next = !isCollapsed.value
  if (props.collapsed === undefined) {
    internalCollapsed.value = next
  }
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
      isScientificMode ? `twin-panel--sp twin-panel--sp-${resolvedScientificSurface}` : `twin-panel--frame-${resolvedFrame}`,
      {
        'twin-panel--collapsed': isCollapsed,
        'twin-panel--interactive': interactive,
        'twin-panel--loading': loading,
        'twin-panel--sweep': !isScientificMode && sweep,
      },
    ]"
    :style="clipPolygonStyle"
    :data-variant="variant"
    :data-frame-style="isScientificMode ? resolvedScientificSurface : resolvedFrame"
    :data-title-style="resolvedTitleStyle"
    :data-collapsed="isCollapsed ? 'true' : 'false'"
    :aria-busy="loading ? 'true' : undefined"
  >
    <!-- Industrial HUD Chamfered Plate + 1:1 SVG Frame (skipped completely in Scientific Pro) -->
    <template v-if="!isScientificMode">
      <div class="twin-panel__bg" aria-hidden="true">
        <span v-if="sweep" class="twin-panel__sweep-bar" />
      </div>

      <TwinPanelFrame
        :frame-style="resolvedFrame"
        :width="boxWidth"
        :height="boxHeight"
        :cut-corner="safeCut"
        :accent-level="accentLevel"
        :animated="animated || sweep"
      />
    </template>

    <!-- Decoupled UI-04 Panel Header -->
    <header v-if="!hideHeader" class="twin-panel__header-wrap">
      <slot name="header">
        <TwinSectionTitle
          :title="title"
          :subtitle="subtitle"
          :badge="badge"
          :unit="unit"
          :updated-at="updatedAt"
          :title-style="resolvedTitleStyle"
          :align="titleAlign"
          :status="status"
          :status-label="statusLabel"
          :animated="!isScientificMode && (animated || sweep)"
          :compact="!isScientificMode && resolvedFrame === 'P08'"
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
              :aria-expanded="!isCollapsed"
              :aria-label="isCollapsed ? `展开 ${title}` : `折叠 ${title}`"
              @click="handleToggleCollapse"
            >
              <ChevronUp
                class="twin-panel__chevron"
                :class="{ 'twin-panel__chevron--rotated': isCollapsed }"
                :size="14"
                aria-hidden="true"
              />
            </button>
          </template>
        </TwinSectionTitle>
      </slot>
    </header>

    <!-- Smooth M02 animated collapse container (CSS grid-template-rows + opacity) -->
    <div class="twin-panel__collapsible" :class="{ 'twin-panel__collapsible--closed': isCollapsed }">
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

/* ==========================================================================
   Scientific Pro Surfaces (SP-P01 / SP-P02 / SP-P03 / SP-P04)
   Pure CSS, neutral-first, zero mechanical SVG, zero clip-path, zero glow.
   ========================================================================== */
.twin-panel--sp {
  color: var(--twin-sp-text, #182230);
  font-family: var(--twin-font-sans);
  transition:
    box-shadow 180ms cubic-bezier(0.2, 0, 0, 1),
    border-color 180ms cubic-bezier(0.2, 0, 0, 1);
}

.twin-panel--sp-SP-P01 {
  background: var(--twin-sp-surface, #ffffff);
  border: 1px solid var(--twin-sp-border, #dde2e8);
  border-radius: var(--twin-sp-radius, 4px);
  box-shadow: var(--twin-sp-shadow-panel, 0 1px 2px rgba(24, 34, 48, 0.06));
}

.twin-panel--sp-SP-P02 {
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--twin-sp-border, #dde2e8);
  border-radius: 0;
  box-shadow: none;
}

.twin-panel--sp-SP-P03 {
  background: rgba(255, 255, 255, var(--panel-bg-alpha, 0.98));
  border: 1px solid var(--twin-sp-border, #dde2e8);
  border-radius: var(--twin-sp-radius-float, 6px);
  box-shadow: var(--twin-sp-shadow-float, 0 2px 8px rgba(24, 34, 48, 0.12));
}

.twin-panel--sp-SP-P04 {
  background: var(--twin-sp-surface, #ffffff);
  border: 1px solid var(--twin-sp-border, #dde2e8);
  border-radius: var(--twin-sp-radius, 4px);
  box-shadow: var(--twin-sp-shadow-panel, 0 1px 2px rgba(24, 34, 48, 0.06));
  overflow: hidden;
}

.twin-panel--sp-SP-P04 > .twin-panel__header-wrap {
  background: var(--twin-sp-surface-subtle, #f8f9fb);
}

.twin-panel--sp .twin-panel__body--padded {
  padding: 12px 16px;
}

.twin-panel--sp-SP-P02 .twin-panel__body--padded {
  padding: 10px 4px 14px;
}

.twin-panel--sp .twin-panel__footer {
  padding: 10px 16px;
  border-top: 1px solid var(--twin-sp-border, #dde2e8);
  background: var(--twin-sp-surface-subtle, #f8f9fb);
  color: var(--twin-sp-text-muted, #5e6b7b);
}

.twin-panel--sp-SP-P02 .twin-panel__footer {
  background: transparent;
  padding: 8px 4px;
}

.twin-panel--sp .twin-panel__collapse-btn {
  width: 26px;
  height: 26px;
  border-radius: 4px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--twin-sp-text-secondary, #465469);
}

.twin-panel--sp .twin-panel__collapse-btn:hover {
  background: var(--twin-sp-surface-hover, #f0f3f7);
  border-color: var(--twin-sp-border, #dde2e8);
  color: var(--twin-sp-text, #182230);
}

.twin-panel--sp .twin-panel__loading-overlay {
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: none;
}

.twin-panel--sp .twin-panel__loading-text {
  color: var(--twin-sp-text-secondary, #465469);
  letter-spacing: 0;
}

.twin-panel--sp .twin-panel__empty {
  color: var(--twin-sp-text-muted, #5e6b7b);
}

.twin-panel--sp.twin-panel--interactive:hover {
  filter: none;
  border-color: var(--twin-sp-border-interactive, #7b8798);
}
</style>
