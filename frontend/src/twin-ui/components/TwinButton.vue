<script setup lang="ts">
export type TwinButtonVariant =
  | 'chamfer'
  | 'armor'
  | 'energy-rail'
  | 'wireframe'
  | 'icon-ring'
  | 'sp-solid'
  | 'sp-outline'
  | 'sp-ghost'
export type TwinButtonTone = 'accent' | 'primary' | 'neutral' | 'success' | 'warning' | 'danger'
export type TwinButtonSize = 'sm' | 'md' | 'lg'

export interface TwinButtonProps {
  variant?: TwinButtonVariant
  tone?: TwinButtonTone
  size?: TwinButtonSize
  selected?: boolean
  disabled?: boolean
  loading?: boolean
  block?: boolean
  type?: 'button' | 'submit' | 'reset'
  ariaLabel?: string
}

const props = withDefaults(defineProps<TwinButtonProps>(), {
  variant: 'chamfer',
  tone: 'accent',
  size: 'md',
  selected: false,
  disabled: false,
  loading: false,
  block: false,
  type: 'button',
  ariaLabel: undefined,
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()

function onClick(event: MouseEvent) {
  if (props.disabled || props.loading) return
  emit('click', event)
}
</script>

<template>
  <button
    :type="type"
    class="twin-btn twin-focus-ring"
    :class="[
      `twin-btn--${variant}`,
      `twin-btn--tone-${tone}`,
      `twin-btn--${size}`,
      {
        'twin-btn--selected': selected,
        'twin-btn--loading': loading,
        'twin-btn--block': block,
      },
    ]"
    :disabled="disabled || loading"
    :aria-pressed="selected ? 'true' : undefined"
    :aria-busy="loading ? 'true' : undefined"
    :aria-label="ariaLabel"
    :data-btn-variant="variant"
    @click="onClick"
  >
    <!-- Armor variant mechanical corner brackets -->
    <template v-if="variant === 'armor'">
      <span class="twin-btn__bracket twin-btn__bracket--tl" aria-hidden="true" />
      <span class="twin-btn__bracket twin-btn__bracket--tr" aria-hidden="true" />
      <span class="twin-btn__bracket twin-btn__bracket--bl" aria-hidden="true" />
      <span class="twin-btn__bracket twin-btn__bracket--br" aria-hidden="true" />
    </template>

    <!-- Energy rail top/bottom luminous guide tracks -->
    <template v-else-if="variant === 'energy-rail'">
      <span class="twin-btn__rail twin-btn__rail--top" aria-hidden="true" />
      <span class="twin-btn__rail twin-btn__rail--bot" aria-hidden="true" />
    </template>

    <!-- Circular segmented HUD icon ring -->
    <svg
      v-else-if="variant === 'icon-ring'"
      class="twin-btn__ring-svg"
      viewBox="0 0 44 44"
      aria-hidden="true"
    >
      <circle cx="22" cy="22" r="19" fill="none" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.2" />
      <circle
        class="twin-btn__ring-arc"
        cx="22"
        cy="22"
        r="19"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-dasharray="20 10 12 10"
        stroke-linecap="butt"
      />
      <circle cx="22" cy="22" r="14.5" fill="none" stroke="currentColor" stroke-opacity="0.2" stroke-width="0.9" />
    </svg>

    <span class="twin-btn__content">
      <svg
        v-if="loading"
        class="twin-btn__spinner"
        viewBox="0 0 18 18"
        width="14"
        height="14"
        aria-hidden="true"
      >
        <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="2" />
        <path d="M 9 2 A 7 7 0 0 1 16 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" />
      </svg>
      <slot name="icon" v-if="!loading" />
      <span v-if="$slots.default" class="twin-btn__label">
        <slot />
      </span>
    </span>
  </button>
</template>

<style scoped>
.twin-btn {
  --btn-c: var(--twin-color-accent);
  --btn-c-rgb: var(--twin-color-accent-rgb);
  --btn-fg: var(--twin-color-text);

  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: var(--twin-font-sans);
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--btn-fg);
  background: rgba(var(--twin-color-panel-rgb), 0.78);
  border: 1px solid rgba(var(--btn-c-rgb), 0.45);
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  transition:
    color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    box-shadow var(--twin-motion-hover) var(--twin-ease-hud),
    transform 100ms var(--twin-ease-hud);
}

.twin-btn--block {
  width: 100%;
}

/* Sizes */
.twin-btn--sm {
  height: 28px;
  padding: 0 11px;
  font-size: 12px;
}

.twin-btn--md {
  height: 34px;
  padding: 0 16px;
  font-size: 13px;
}

.twin-btn--lg {
  height: 40px;
  padding: 0 22px;
  font-size: 14px;
}

/* Tone mapping (theme-safe across all 5 presets) */
.twin-btn--tone-primary {
  --btn-c: var(--twin-color-primary);
}

.twin-btn--tone-neutral {
  --btn-c: var(--twin-color-highlight);
  --btn-c-rgb: var(--twin-color-highlight-rgb);
}

.twin-btn--tone-success {
  --btn-c: var(--twin-color-success);
  --btn-c-rgb: 34, 197, 94;
}

.twin-btn--tone-warning {
  --btn-c: var(--twin-color-warning);
  --btn-c-rgb: 245, 158, 11;
}

.twin-btn--tone-danger {
  --btn-c: var(--twin-color-danger);
  --btn-c-rgb: 239, 68, 68;
}

.twin-btn__content {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

/* B01: Chamfer Industrial Button */
.twin-btn--chamfer {
  background: linear-gradient(
    180deg,
    rgba(var(--btn-c-rgb), 0.2) 0%,
    rgba(var(--twin-color-panel-rgb), 0.88) 46%,
    rgba(var(--twin-color-bg-rgb), 0.94) 100%
  );
  border-color: rgba(var(--btn-c-rgb), 0.62);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
}

.twin-btn--chamfer:hover:not(:disabled) {
  background: linear-gradient(
    180deg,
    rgba(var(--btn-c-rgb), 0.34) 0%,
    rgba(var(--twin-color-panel-rgb), 0.92) 60%,
    rgba(var(--twin-color-bg-rgb), 0.96) 100%
  );
  color: var(--btn-c);
}

.twin-btn--chamfer.twin-btn--selected {
  color: var(--twin-color-on-accent);
  background: linear-gradient(90deg, var(--btn-c), rgba(var(--btn-c-rgb), 0.82));
  border-color: var(--btn-c);
  font-weight: 600;
}

/* B02: Mechanical Armor Button */
.twin-btn--armor {
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-panel-rgb), 0.94) 0%,
    rgba(var(--twin-color-bg-rgb), 0.96) 100%
  );
  border: 1px solid rgba(var(--btn-c-rgb), 0.32);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    inset 0 -2px 0 rgba(0, 0, 0, 0.35);
}

.twin-btn__bracket {
  position: absolute;
  width: 7px;
  height: 7px;
  pointer-events: none;
  border-color: var(--btn-c);
  border-style: solid;
  border-width: 0;
  transition: width var(--twin-motion-hover) var(--twin-ease-hud), height var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-btn__bracket--tl { top: -1px; left: -1px; border-top-width: 2px; border-left-width: 2px; }
.twin-btn__bracket--tr { top: -1px; right: -1px; border-top-width: 2px; border-right-width: 2px; }
.twin-btn__bracket--bl { bottom: -1px; left: -1px; border-bottom-width: 2px; border-left-width: 2px; }
.twin-btn__bracket--br { bottom: -1px; right: -1px; border-bottom-width: 2px; border-right-width: 2px; }

.twin-btn--armor:hover:not(:disabled) {
  border-color: rgba(var(--btn-c-rgb), 0.72);
  background: rgba(var(--btn-c-rgb), 0.14);
  box-shadow: 0 0 12px rgba(var(--btn-c-rgb), 0.2);
}

.twin-btn--armor:hover:not(:disabled) .twin-btn__bracket {
  width: 10px;
  height: 10px;
}

.twin-btn--armor.twin-btn--selected {
  color: var(--btn-c);
  border-color: var(--btn-c);
  background: rgba(var(--btn-c-rgb), 0.22);
  box-shadow: inset 0 0 14px rgba(var(--btn-c-rgb), 0.22);
}

/* B03: Energy Rail Button */
.twin-btn--energy-rail {
  border-color: rgba(var(--btn-c-rgb), 0.24);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
}

.twin-btn__rail {
  position: absolute;
  left: 10%;
  right: 10%;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--btn-c), transparent);
  opacity: 0.65;
  transition: left var(--twin-motion-hover) var(--twin-ease-hud), right var(--twin-motion-hover) var(--twin-ease-hud), opacity var(--twin-motion-hover) var(--twin-ease-hud);
  pointer-events: none;
}

.twin-btn__rail--top { top: -1px; }
.twin-btn__rail--bot { bottom: -1px; }

.twin-btn--energy-rail:hover:not(:disabled) {
  color: var(--btn-c);
  background: rgba(var(--btn-c-rgb), 0.12);
}

.twin-btn--energy-rail:hover:not(:disabled) .twin-btn__rail,
.twin-btn--energy-rail.twin-btn--selected .twin-btn__rail {
  left: 2%;
  right: 2%;
  opacity: 1;
  box-shadow: 0 0 8px rgba(var(--btn-c-rgb), 0.68);
}

.twin-btn--energy-rail.twin-btn--selected {
  color: var(--btn-c);
  background: rgba(var(--btn-c-rgb), 0.18);
  border-color: rgba(var(--btn-c-rgb), 0.58);
}

/* B04: Minimal Wireframe Button */
.twin-btn--wireframe {
  background: transparent;
  border-color: var(--twin-color-border-subtle);
  color: var(--twin-color-muted);
}

.twin-btn--wireframe:hover:not(:disabled) {
  color: var(--btn-c);
  border-color: var(--btn-c);
  background: rgba(var(--btn-c-rgb), 0.09);
}

.twin-btn--wireframe.twin-btn--selected {
  color: var(--btn-c);
  border-color: var(--btn-c);
  background: rgba(var(--btn-c-rgb), 0.16);
  box-shadow: inset 2px 0 0 var(--btn-c);
}

/* B05: Circular Segmented HUD Icon Ring */
.twin-btn--icon-ring {
  width: 42px;
  height: 42px;
  padding: 0;
  border-radius: 50%;
  border: 0;
  color: var(--btn-c);
  background: radial-gradient(circle, rgba(var(--btn-c-rgb), 0.16) 0%, rgba(var(--twin-color-canvas-rgb), 0.78) 72%);
}

.twin-btn--icon-ring.twin-btn--sm {
  width: 34px;
  height: 34px;
}

.twin-btn--icon-ring.twin-btn--lg {
  width: 52px;
  height: 52px;
}

.twin-btn__ring-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.twin-btn__ring-arc {
  transform-origin: center;
  transition: transform 320ms var(--twin-ease-hud);
}

.twin-btn--icon-ring:hover:not(:disabled) {
  box-shadow: 0 0 14px rgba(var(--btn-c-rgb), 0.36);
}

.twin-btn--icon-ring:hover:not(:disabled) .twin-btn__ring-arc {
  transform: rotate(45deg);
}

.twin-btn--icon-ring.twin-btn--selected {
  background: radial-gradient(circle, rgba(var(--btn-c-rgb), 0.32) 0%, rgba(var(--twin-color-canvas-rgb), 0.88) 74%);
  box-shadow: 0 0 16px rgba(var(--btn-c-rgb), 0.48);
}

/* Scientific Pro Native Button Variants (SP-B01 Solid / SP-B02 Outline / SP-B03 Ghost) */
.twin-btn--sp-solid {
  clip-path: none;
  border-radius: var(--twin-sp-radius, 4px);
  background: var(--twin-sp-accent, #245db5);
  color: var(--twin-sp-on-accent, #ffffff);
  border: 1px solid var(--twin-sp-accent, #245db5);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
  font-weight: 500;
  letter-spacing: 0;
}

.twin-btn--sp-solid:hover:not(:disabled) {
  background: var(--twin-sp-accent-hover, #1e4d97);
  border-color: var(--twin-sp-accent-hover, #1e4d97);
  color: var(--twin-sp-on-accent, #ffffff);
}

.twin-btn--sp-solid:active:not(:disabled) {
  background: var(--twin-sp-accent-pressed, #193e7c);
  border-color: var(--twin-sp-accent-pressed, #193e7c);
  transform: none;
}

.twin-btn--sp-solid.twin-btn--tone-danger {
  background: var(--twin-sp-danger, #b4232c);
  border-color: var(--twin-sp-danger, #b4232c);
  color: #ffffff;
}

.twin-btn--sp-solid.twin-btn--tone-danger:hover:not(:disabled) {
  background: #961b23;
  border-color: #961b23;
  color: #ffffff;
}

.twin-btn--sp-solid.twin-btn--tone-success {
  background: var(--twin-sp-success, #16734a);
  border-color: var(--twin-sp-success, #16734a);
  color: #ffffff;
}

.twin-btn--sp-outline {
  clip-path: none;
  border-radius: var(--twin-sp-radius, 4px);
  background: var(--twin-sp-surface, #ffffff);
  color: var(--twin-sp-text, #182230);
  border: 1px solid var(--twin-sp-border-interactive, #7b8798);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  font-weight: 500;
  letter-spacing: 0;
}

.twin-btn--sp-outline:hover:not(:disabled) {
  background: var(--twin-sp-surface-hover, #f0f3f7);
  border-color: var(--twin-sp-text-secondary, #465469);
  color: var(--twin-sp-text, #182230);
}

.twin-btn--sp-outline.twin-btn--selected {
  background: var(--twin-sp-selected, #e8f0fc);
  border-color: var(--twin-sp-accent, #245db5);
  color: var(--twin-sp-accent, #245db5);
  font-weight: 600;
}

.twin-btn--sp-ghost {
  clip-path: none;
  border-radius: var(--twin-sp-radius, 4px);
  background: transparent;
  color: var(--twin-sp-text-secondary, #465469);
  border: 1px solid transparent;
  font-weight: 500;
  letter-spacing: 0;
}

.twin-btn--sp-ghost:hover:not(:disabled) {
  background: var(--twin-sp-surface-hover, #f0f3f7);
  color: var(--twin-sp-text, #182230);
}

.twin-btn--sp-ghost.twin-btn--selected {
  background: var(--twin-sp-selected, #e8f0fc);
  color: var(--twin-sp-accent, #245db5);
  font-weight: 600;
}

/* Shared interactive states */
.twin-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.twin-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.twin-btn__spinner {
  animation: twinBtnSpin 0.85s linear infinite;
}

@keyframes twinBtnSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .twin-btn__spinner {
    animation: none;
  }
}

[data-twin-motion='reduced'] .twin-btn__spinner {
  animation: none;
}
</style>
