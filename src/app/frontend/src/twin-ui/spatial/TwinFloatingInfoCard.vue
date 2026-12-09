<script setup lang="ts">
import { X } from '@lucide/vue'
import type { TwinStatusKind } from '../themes/tokens'
import TwinStatusTag from '../components/TwinStatusTag.vue'

export interface TwinInfoRow {
  label: string
  value: string | number | null
  unit?: string
}

export interface TwinFloatingInfoCardProps {
  title: string
  subtitle?: string
  status?: TwinStatusKind
  statusLabel?: string
  rows?: readonly TwinInfoRow[]
  closable?: boolean
  width?: string
}

withDefaults(defineProps<TwinFloatingInfoCardProps>(), {
  subtitle: '',
  status: 'demo',
  statusLabel: '',
  rows: () => [],
  closable: true,
  width: '276px',
})

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <aside class="twin-float-card" :style="{ width }" role="dialog" :aria-label="title">
    <span class="twin-float-card__corner twin-float-card__corner--tl" aria-hidden="true" />
    <span class="twin-float-card__corner twin-float-card__corner--br" aria-hidden="true" />

    <header class="twin-float-card__head">
      <div class="twin-float-card__titles">
        <strong>{{ title }}</strong>
        <small v-if="subtitle">{{ subtitle }}</small>
      </div>
      <div class="twin-float-card__head-r">
        <TwinStatusTag v-if="statusLabel || status" :status="status" :label="statusLabel" compact />
        <button
          v-if="closable"
          type="button"
          class="twin-float-card__close twin-focus-ring"
          aria-label="关闭信息浮窗"
          @click="emit('close')"
        >
          <X :size="13" aria-hidden="true" />
        </button>
      </div>
    </header>

    <div class="twin-float-card__body">
      <dl v-if="rows.length > 0" class="twin-float-card__dl">
        <div v-for="(r, idx) in rows" :key="idx" class="twin-float-card__row">
          <dt>{{ r.label }}</dt>
          <dd class="twin-tabular">
            {{ r.value === null || r.value === undefined || r.value === '' ? '—' : r.value }}
            <span v-if="r.unit && r.value !== null && r.value !== undefined">{{ r.unit }}</span>
          </dd>
        </div>
      </dl>
      <slot />
    </div>

    <footer v-if="$slots.actions" class="twin-float-card__actions">
      <slot name="actions" />
    </footer>
  </aside>
</template>

<style scoped>
.twin-float-card {
  position: relative;
  display: flex;
  flex-direction: column;
  background: rgba(var(--twin-color-bg-rgb), 0.92);
  border: 1px solid var(--twin-color-border-strong);
  backdrop-filter: blur(12px);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.42);
  color: var(--twin-color-text);
}

.twin-float-card__corner {
  position: absolute;
  width: 9px;
  height: 9px;
  pointer-events: none;
}

.twin-float-card__corner--tl {
  top: -1px;
  left: -1px;
  border-top: 2px solid var(--twin-color-accent);
  border-left: 2px solid var(--twin-color-accent);
}

.twin-float-card__corner--br {
  right: -1px;
  bottom: -1px;
  border-right: 2px solid var(--twin-color-accent);
  border-bottom: 2px solid var(--twin-color-accent);
}

.twin-float-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.16), transparent 72%);
  border-bottom: 1px solid var(--twin-color-border-subtle);
}

.twin-float-card__titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.twin-float-card__titles strong {
  font-size: 13.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-float-card__titles small {
  font-size: 10.5px;
  color: var(--twin-color-muted);
}

.twin-float-card__head-r {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.twin-float-card__close {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-border-subtle);
  color: var(--twin-color-muted);
  cursor: pointer;
}

.twin-float-card__close:hover {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-text);
}

.twin-float-card__body {
  padding: 10px;
}

.twin-float-card__dl {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.twin-float-card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 7px;
  font-size: 12px;
  background: rgba(var(--twin-color-canvas-rgb), 0.52);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
}

.twin-float-card__row dt {
  color: var(--twin-color-muted);
}

.twin-float-card__row dd {
  margin: 0;
  font-weight: 600;
  color: var(--twin-color-text);
}

.twin-float-card__row dd span {
  margin-left: 3px;
  font-size: 11px;
  font-weight: 400;
  color: var(--twin-color-highlight);
}

.twin-float-card__actions {
  display: flex;
  gap: 6px;
  padding: 8px 10px;
  border-top: 1px solid var(--twin-color-border-subtle);
}
</style>
