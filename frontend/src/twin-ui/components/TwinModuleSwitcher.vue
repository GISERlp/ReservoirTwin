<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'

export interface TwinSwitcherOption {
  value: string
  label: string
  description?: string
  badge?: string
  disabled?: boolean
  icon?: Component
  testId?: string
}

export interface TwinModuleSwitcherProps {
  options: readonly TwinSwitcherOption[]
  modelValue: string
  variant?: 'tabs' | 'cards' | 'dock'
  size?: 'sm' | 'md'
  ariaLabel?: string
}

const props = withDefaults(defineProps<TwinModuleSwitcherProps>(), {
  variant: 'tabs',
  size: 'md',
  ariaLabel: '模块模式切换',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
}>()

const containerRef = ref<HTMLElement | null>(null)
const itemRefs = ref<HTMLElement[]>([])
const indicatorStyle = ref<{ transform: string; width: string; opacity: string }>({
  transform: 'translateX(0px)',
  width: '0px',
  opacity: '0',
})

let resizeObserver: ResizeObserver | null = null

function setItemRef(el: unknown, index: number) {
  if (el instanceof HTMLElement) {
    itemRefs.value[index] = el
  }
}

function updateIndicator() {
  const activeIdx = props.options.findIndex((o) => o.value === props.modelValue)
  const el = activeIdx >= 0 ? itemRefs.value[activeIdx] : undefined
  if (!el) {
    indicatorStyle.value = { transform: 'translateX(0px)', width: '0px', opacity: '0' }
    return
  }
  indicatorStyle.value = {
    transform: `translateX(${el.offsetLeft}px)`,
    width: `${el.offsetWidth}px`,
    opacity: '1',
  }
}

function selectOption(opt: TwinSwitcherOption) {
  if (opt.disabled || opt.value === props.modelValue) return
  emit('update:modelValue', opt.value)
  emit('change', opt.value)
}

function handleKeydown(event: KeyboardEvent, index: number) {
  const enabledIndices = props.options
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => !o.disabled)
    .map(({ i }) => i)

  if (enabledIndices.length === 0) return

  const pos = enabledIndices.indexOf(index)
  let targetIdx: number | null = null

  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    targetIdx = enabledIndices[(pos + 1) % enabledIndices.length]
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    targetIdx = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length]
  } else if (event.key === 'Home') {
    targetIdx = enabledIndices[0]
  } else if (event.key === 'End') {
    targetIdx = enabledIndices[enabledIndices.length - 1]
  }

  if (targetIdx !== null) {
    event.preventDefault()
    const nextOpt = props.options[targetIdx]
    selectOption(nextOpt)
    itemRefs.value[targetIdx]?.focus()
  }
}

watch(
  () => [props.modelValue, props.options, props.variant],
  async () => {
    await nextTick()
    updateIndicator()
  },
  { deep: true },
)

onMounted(async () => {
  await nextTick()
  updateIndicator()
  if (containerRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => updateIndicator())
    resizeObserver.observe(containerRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<template>
  <div
    ref="containerRef"
    class="twin-switcher"
    :class="[`twin-switcher--${variant}`, `twin-switcher--${size}`]"
    role="tablist"
    :aria-label="ariaLabel"
  >
    <!-- Smooth sliding cyan HUD active indicator (M03 / M05) -->
    <span
      v-if="variant !== 'cards'"
      class="twin-switcher__indicator"
      :style="indicatorStyle"
      aria-hidden="true"
    />

    <button
      v-for="(opt, idx) in options"
      :key="opt.value"
      :ref="(el) => setItemRef(el, idx)"
      type="button"
      role="tab"
      class="twin-switcher__btn twin-focus-ring"
      :class="{
        'twin-switcher__btn--active': opt.value === modelValue,
      }"
      :aria-selected="opt.value === modelValue"
      :tabindex="opt.value === modelValue ? 0 : -1"
      :disabled="opt.disabled"
      :data-value="opt.value"
      :data-testid="opt.testId"
      @click="selectOption(opt)"
      @keydown="handleKeydown($event, idx)"
    >
      <component :is="opt.icon" v-if="opt.icon" :size="variant === 'cards' ? 18 : 14" aria-hidden="true" />
      <span class="twin-switcher__label">{{ opt.label }}</span>
      <span v-if="opt.description && variant === 'cards'" class="twin-switcher__desc">
        {{ opt.description }}
      </span>
      <span v-if="opt.badge" class="twin-switcher__badge twin-tabular">{{ opt.badge }}</span>
    </button>
  </div>
</template>

<style scoped>
.twin-switcher {
  position: relative;
  display: inline-flex;
  align-items: stretch;
  gap: 4px;
  padding: 4px;
  background: rgba(var(--twin-color-bg-rgb), 0.88);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: 2px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  max-width: 100%;
}

.twin-switcher--dock {
  padding: 5px 10px;
  border-color: var(--twin-color-border-strong);
  backdrop-filter: blur(10px);
}

.twin-switcher--cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  width: 100%;
  gap: 8px;
  padding: 0;
  background: transparent;
  border: 0;
  box-shadow: none;
}

.twin-switcher__indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  z-index: 0;
  background: var(--twin-color-accent-soft);
  border: 1px solid var(--twin-color-accent);
  border-radius: 2px;
  box-shadow:
    inset 0 -2px 0 var(--twin-color-accent),
    0 0 10px rgba(var(--twin-color-accent-rgb), 0.18);
  pointer-events: none;
  transition:
    transform var(--twin-motion-mode) var(--twin-ease-hud),
    width var(--twin-motion-mode) var(--twin-ease-hud),
    opacity var(--twin-motion-mode) var(--twin-ease-hud);
}

.twin-switcher--dock .twin-switcher__indicator {
  top: 5px;
  bottom: 5px;
}

.twin-switcher__btn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 13px;
  font-size: 13px;
  font-weight: 500;
  color: var(--twin-color-muted);
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  white-space: nowrap;
  transition:
    color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    transform 100ms var(--twin-ease-hud);
}

.twin-switcher--sm .twin-switcher__btn {
  padding: 4px 10px;
  font-size: 12px;
}

.twin-switcher__btn:hover:not(:disabled) {
  color: var(--twin-color-text);
}

.twin-switcher__btn:active:not(:disabled) {
  transform: scale(0.97);
}

.twin-switcher__btn--active {
  color: var(--twin-color-accent);
}

.twin-switcher--cards .twin-switcher__btn {
  flex-direction: column;
  padding: 11px 8px;
  background: rgba(var(--twin-color-canvas-rgb), 0.62);
  border-color: var(--twin-color-border-subtle);
  border-radius: 2px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.twin-switcher--cards .twin-switcher__btn:hover:not(:disabled) {
  border-color: var(--twin-color-border-strong);
  background: rgba(var(--twin-color-accent-rgb), 0.08);
}

.twin-switcher--cards .twin-switcher__btn--active {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  box-shadow: inset 0 -2px 0 var(--twin-color-accent);
}

.twin-switcher__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.twin-switcher__desc {
  font-size: 11px;
  color: var(--twin-color-muted);
  font-weight: 400;
}

.twin-switcher__badge {
  padding: 0 5px;
  font-size: 10px;
  color: var(--twin-color-accent);
  border: 1px solid rgba(var(--twin-color-accent-rgb), 0.44);
}
</style>
