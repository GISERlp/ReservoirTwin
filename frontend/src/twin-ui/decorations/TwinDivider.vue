<script setup lang="ts">
import type { TwinDividerStyleId } from './titleStyles'

export interface TwinDividerProps {
  dividerStyle?: TwinDividerStyleId
  label?: string
  align?: 'left' | 'center' | 'right'
  spacing?: 'sm' | 'md' | 'lg'
}

withDefaults(defineProps<TwinDividerProps>(), {
  dividerStyle: 'D01',
  label: '',
  align: 'center',
  spacing: 'md',
})
</script>

<template>
  <div
    class="twin-divider"
    :class="[
      `twin-divider--${dividerStyle}`,
      `twin-divider--align-${align}`,
      `twin-divider--space-${spacing}`,
    ]"
    :data-divider-style="dividerStyle"
    role="separator"
    :aria-label="label || undefined"
  >
    <span class="twin-divider__track twin-divider__track--l" aria-hidden="true">
      <i v-if="dividerStyle === 'D01'" class="twin-divider__node" />
      <i v-if="dividerStyle === 'D03'" class="twin-divider__chevrons" />
    </span>

    <span v-if="label || $slots.default" class="twin-divider__label twin-tabular">
      <slot>{{ label }}</slot>
    </span>

    <span class="twin-divider__track twin-divider__track--r" aria-hidden="true">
      <i v-if="dividerStyle === 'D03'" class="twin-divider__chevrons" />
      <i v-if="dividerStyle === 'D01'" class="twin-divider__node" />
    </span>
  </div>
</template>

<style scoped>
.twin-divider {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  user-select: none;
}

.twin-divider--space-sm {
  margin: 6px 0;
}

.twin-divider--space-md {
  margin: 12px 0;
}

.twin-divider--space-lg {
  margin: 18px 0;
}

.twin-divider__track {
  position: relative;
  flex: 1 1 auto;
  height: 1px;
  display: flex;
  align-items: center;
}

.twin-divider--align-left .twin-divider__track--l {
  flex: 0 0 22px;
}

.twin-divider--align-right .twin-divider__track--r {
  flex: 0 0 22px;
}

.twin-divider__label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--twin-color-highlight);
  white-space: nowrap;
  flex-shrink: 0;
}

/* D01: Horizontal Tech Line with anchor nodes */
.twin-divider--D01 .twin-divider__track {
  background: linear-gradient(
    90deg,
    rgba(var(--twin-color-accent-rgb), 0.72),
    var(--twin-color-border-subtle)
  );
}

.twin-divider--D01 .twin-divider__track--r {
  background: linear-gradient(
    90deg,
    var(--twin-color-border-subtle),
    rgba(var(--twin-color-accent-rgb), 0.72)
  );
}

.twin-divider__node {
  display: block;
  width: 5px;
  height: 5px;
  background: var(--twin-color-accent);
  flex-shrink: 0;
}

.twin-divider__track--r .twin-divider__node {
  margin-left: auto;
}

/* D02: Graduated Industrial Scale Ruler */
.twin-divider--D02 .twin-divider__track {
  height: 7px;
  border-bottom: 1px solid var(--twin-color-border-subtle);
  background-image:
    repeating-linear-gradient(
      90deg,
      rgba(var(--twin-color-accent-rgb), 0.72) 0px,
      rgba(var(--twin-color-accent-rgb), 0.72) 1px,
      transparent 1px,
      transparent 24px
    ),
    repeating-linear-gradient(
      90deg,
      rgba(var(--twin-color-highlight-rgb), 0.35) 0px,
      rgba(var(--twin-color-highlight-rgb), 0.35) 1px,
      transparent 1px,
      transparent 6px
    );
  background-size: 100% 7px, 100% 4px;
  background-position: bottom left;
  background-repeat: no-repeat;
}

/* D03: Diagonal Mechanical Chevron Track */
.twin-divider--D03 .twin-divider__track {
  height: 6px;
  border-bottom: 1px solid var(--twin-color-border-subtle);
}

.twin-divider__chevrons {
  display: block;
  width: 34px;
  height: 6px;
  background: repeating-linear-gradient(
    -58deg,
    rgba(var(--twin-color-accent-rgb), 0.65) 0px,
    rgba(var(--twin-color-accent-rgb), 0.65) 2px,
    transparent 2px,
    transparent 5px
  );
}

.twin-divider__track--r .twin-divider__chevrons {
  margin-left: auto;
}

/* D04: Feathered Luminous Energy Beam */
.twin-divider--D04 .twin-divider__track--l {
  height: 2px;
  background: linear-gradient(90deg, transparent 0%, rgba(var(--twin-color-accent-rgb), 0.85) 100%);
}

.twin-divider--D04 .twin-divider__track--r {
  height: 2px;
  background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.85) 0%, transparent 100%);
}
</style>
