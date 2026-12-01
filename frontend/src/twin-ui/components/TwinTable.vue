<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { AlertCircle, ArrowDown, ArrowUp, ArrowUpDown, Inbox } from '@lucide/vue'
import { useReducedMotion } from '../animations/useReducedMotion'

export interface TwinTableColumn {
  key: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
  numeric?: boolean
}

export type TwinSortOrder = 'asc' | 'desc' | null
export type TwinTableVariant =
  | 'industrial'
  | 'dense-monitor'
  | 'segmented'
  | 'equipment'
  | 'ranking'
  | 'quality'

export interface TwinTableProps {
  columns: readonly TwinTableColumn[]
  rows: readonly Record<string, unknown>[]
  rowKey: string
  selectedKey?: string | number | null
  sortBy?: string | null
  sortOrder?: TwinSortOrder
  variant?: TwinTableVariant
  loading?: boolean
  errorText?: string
  emptyText?: string
  compact?: boolean
  maxHeight?: string
  /** Optional smooth vertical auto-scroll; automatically pauses on hover/focus/hidden/reduced-motion */
  autoScroll?: boolean
  autoScrollSpeed?: number
}

const props = withDefaults(defineProps<TwinTableProps>(), {
  selectedKey: null,
  sortBy: null,
  sortOrder: null,
  variant: 'industrial',
  loading: false,
  errorText: '',
  emptyText: '暂无可用数据',
  compact: false,
  maxHeight: '320px',
  autoScroll: false,
  autoScrollSpeed: 18,
})

const emit = defineEmits<{
  select: [key: string | number, row: Record<string, unknown>]
  'sort-change': [payload: { key: string; order: TwinSortOrder }]
}>()

const { isReducedMotion } = useReducedMotion()
const wrapRef = ref<HTMLElement | null>(null)
const userInteracting = ref(false)
let scrollRaf: number | null = null
let lastTs = 0

function stopAutoScroll() {
  if (scrollRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(scrollRaf)
  }
  scrollRaf = null
  lastTs = 0
}

function startAutoScroll() {
  stopAutoScroll()
  if (
    !props.autoScroll ||
    isReducedMotion.value ||
    typeof requestAnimationFrame === 'undefined' ||
    typeof performance === 'undefined'
  ) {
    return
  }
  lastTs = performance.now()
  const step = (now: number) => {
    const dt = Math.min(0.1, (now - lastTs) / 1000)
    lastTs = now
    const el = wrapRef.value
    const hidden = typeof document !== 'undefined' && document.hidden
    if (el && !userInteracting.value && !hidden && el.scrollHeight > el.clientHeight + 2) {
      const nextTop = el.scrollTop + props.autoScrollSpeed * dt
      el.scrollTop = nextTop >= el.scrollHeight - el.clientHeight ? 0 : nextTop
    }
    scrollRaf = requestAnimationFrame(step)
  }
  scrollRaf = requestAnimationFrame(step)
}

watch(
  [() => props.autoScroll, isReducedMotion],
  ([enabled, reduced]) => {
    if (enabled && !reduced) startAutoScroll()
    else stopAutoScroll()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopAutoScroll()
})

function getRowId(row: Record<string, unknown>, index: number): string | number {
  const val = row[props.rowKey]
  return typeof val === 'string' || typeof val === 'number' ? val : index
}

function handleSort(col: TwinTableColumn) {
  if (!col.sortable) return
  let nextOrder: TwinSortOrder = 'asc'
  if (props.sortBy === col.key) {
    if (props.sortOrder === 'asc') nextOrder = 'desc'
    else if (props.sortOrder === 'desc') nextOrder = null
  }
  emit('sort-change', { key: col.key, order: nextOrder })
}

function handleSelect(row: Record<string, unknown>, index: number) {
  emit('select', getRowId(row, index), row)
}

function handleRowKeydown(event: KeyboardEvent, index: number) {
  if (event.key === 'ArrowDown' && index < props.rows.length - 1) {
    event.preventDefault()
    handleSelect(props.rows[index + 1], index + 1)
  } else if (event.key === 'ArrowUp' && index > 0) {
    event.preventDefault()
    handleSelect(props.rows[index - 1], index - 1)
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    handleSelect(props.rows[index], index)
  }
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}

function rowStatusTone(row: Record<string, unknown>): string {
  const s = String(row.status ?? row.quality ?? '').toLowerCase()
  if (s === 'danger' || s === 'invalid' || s === 'error') return 'danger'
  if (s === 'warning' || s === 'stale') return 'warning'
  if (s === 'normal' || s === 'valid') return 'normal'
  return ''
}
</script>

<template>
  <div
    ref="wrapRef"
    class="twin-table-wrap twin-scroll"
    :class="[
      `twin-table-wrap--${variant}`,
      { 'twin-table-wrap--compact': compact || variant === 'dense-monitor' },
    ]"
    :style="{ maxHeight }"
    :data-table-variant="variant"
    @mouseenter="userInteracting = true"
    @mouseleave="userInteracting = false"
    @focusin="userInteracting = true"
    @focusout="userInteracting = false"
    @wheel.passive="userInteracting = true"
  >
    <table class="twin-table" role="grid">
      <thead>
        <tr>
          <th v-if="variant === 'ranking'" style="width: 48px; text-align: center">排名</th>
          <th
            v-for="col in columns"
            :key="col.key"
            :style="{ width: col.width, textAlign: col.align ?? 'left' }"
            :aria-sort="
              sortBy === col.key
                ? sortOrder === 'asc'
                  ? 'ascending'
                  : sortOrder === 'desc'
                    ? 'descending'
                    : 'none'
                : undefined
            "
          >
            <button
              v-if="col.sortable"
              type="button"
              class="twin-table__sort-btn twin-focus-ring"
              :class="{ 'twin-table__sort-btn--active': sortBy === col.key && sortOrder }"
              @click="handleSort(col)"
            >
              <span>{{ col.label }}</span>
              <ArrowUp v-if="sortBy === col.key && sortOrder === 'asc'" :size="12" aria-hidden="true" />
              <ArrowDown v-else-if="sortBy === col.key && sortOrder === 'desc'" :size="12" aria-hidden="true" />
              <ArrowUpDown v-else :size="12" class="twin-table__sort-idle" aria-hidden="true" />
            </button>
            <span v-else>{{ col.label }}</span>
          </th>
        </tr>
      </thead>

      <tbody v-if="loading">
        <tr v-for="n in 4" :key="n" class="twin-table__skeleton-row">
          <td v-if="variant === 'ranking'"><div class="twin-table__skeleton twin-skeleton-bar" /></td>
          <td v-for="col in columns" :key="col.key">
            <div class="twin-table__skeleton twin-skeleton-bar" />
          </td>
        </tr>
      </tbody>

      <tbody v-else-if="errorText">
        <tr>
          <td :colspan="Math.max(1, columns.length + (variant === 'ranking' ? 1 : 0))" class="twin-table__empty twin-table__empty--error">
            <div class="twin-table__empty-inner" role="alert">
              <AlertCircle :size="17" aria-hidden="true" />
              <span>{{ errorText }}</span>
            </div>
          </td>
        </tr>
      </tbody>

      <tbody v-else-if="rows.length === 0">
        <tr>
          <td :colspan="Math.max(1, columns.length + (variant === 'ranking' ? 1 : 0))" class="twin-table__empty">
            <slot name="empty">
              <div class="twin-table__empty-inner">
                <Inbox :size="18" aria-hidden="true" />
                <span>{{ emptyText }}</span>
              </div>
            </slot>
          </td>
        </tr>
      </tbody>

      <tbody v-else>
        <tr
          v-for="(row, idx) in rows"
          :key="getRowId(row, idx)"
          class="twin-table__row twin-focus-ring"
          :class="[
            { 'twin-table__row--selected': getRowId(row, idx) === selectedKey },
            variant === 'quality' && rowStatusTone(row) ? `twin-table__row--tone-${rowStatusTone(row)}` : '',
          ]"
          :aria-selected="getRowId(row, idx) === selectedKey"
          tabindex="0"
          @click="handleSelect(row, idx)"
          @keydown="handleRowKeydown($event, idx)"
        >
          <td v-if="variant === 'ranking'" style="text-align: center">
            <span
              class="twin-table__rank twin-tabular"
              :class="{ 'twin-table__rank--top': idx < 3 }"
            >
              {{ String(idx + 1).padStart(2, '0') }}
            </span>
          </td>
          <td
            v-for="col in columns"
            :key="col.key"
            :style="{ textAlign: col.align ?? 'left' }"
            :class="{ 'twin-tabular': col.numeric }"
            :title="formatCell(row[col.key])"
          >
            <slot :name="`cell-${col.key}`" :row="row" :value="row[col.key]" :index="idx">
              <span class="twin-table__cell-text">{{ formatCell(row[col.key]) }}</span>
            </slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.twin-table-wrap {
  width: 100%;
  overflow: auto;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
}

.twin-table-wrap--segmented {
  background: transparent;
  border-color: transparent;
}

.twin-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 12.5px;
}

.twin-table-wrap--segmented .twin-table {
  border-collapse: separate;
  border-spacing: 0 5px;
}

.twin-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 8px 10px;
  font-weight: 600;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-panel-rgb), 0.96);
  border-bottom: 1px solid rgba(var(--twin-color-accent-rgb), 0.42);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-table-wrap--dense-monitor thead th {
  border-right: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
  font-size: 11.5px;
}

.twin-table-wrap--dense-monitor tbody td {
  border-right: 1px solid rgba(var(--twin-color-structure-rgb), 0.48);
  font-size: 12px;
}

.twin-table-wrap--compact thead th {
  padding: 5px 8px;
}

.twin-table__sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  background: transparent;
  border: 0;
  color: inherit;
  cursor: pointer;
}

.twin-table__sort-btn--active {
  color: var(--twin-color-accent);
}

.twin-table__sort-idle {
  opacity: 0.45;
}

.twin-table__row {
  position: relative;
  border-bottom: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
  cursor: pointer;
  transition:
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    box-shadow var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-table-wrap--segmented .twin-table__row td {
  background: rgba(var(--twin-color-panel-rgb), 0.68);
  border-top: 1px solid var(--twin-color-border-subtle);
  border-bottom: 1px solid var(--twin-color-border-subtle);
}

.twin-table-wrap--segmented .twin-table__row td:first-child {
  border-left: 2px solid var(--twin-color-accent);
}

.twin-table-wrap--segmented .twin-table__row td:last-child {
  border-right: 1px solid var(--twin-color-border-subtle);
}

.twin-table-wrap--equipment .twin-table__row {
  border-bottom-style: dashed;
}

.twin-table__row:nth-child(even) {
  background: rgba(var(--twin-color-panel-rgb), 0.24);
}

.twin-table__row:hover {
  background: rgba(var(--twin-color-accent-rgb), 0.1);
}

.twin-table__row--selected {
  background: linear-gradient(
    90deg,
    rgba(var(--twin-color-accent-rgb), 0.2) 0%,
    rgba(var(--twin-color-accent-rgb), 0.05) 75%,
    transparent 100%
  );
  box-shadow: inset 3px 0 0 var(--twin-color-accent);
}

.twin-table__row--tone-warning {
  box-shadow: inset 3px 0 0 var(--twin-color-warning);
  background: rgba(245, 158, 11, 0.07);
}

.twin-table__row--tone-danger {
  box-shadow: inset 3px 0 0 var(--twin-color-danger);
  background: rgba(239, 68, 68, 0.08);
}

.twin-table__row--tone-normal {
  box-shadow: inset 3px 0 0 var(--twin-color-success);
}

.twin-table tbody td {
  padding: 8px 10px;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-table-wrap--compact tbody td {
  padding: 5px 8px;
}

.twin-table__rank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  padding: 1px 5px;
  font-size: 11px;
  font-weight: 700;
  color: var(--twin-color-muted);
  border: 1px solid var(--twin-color-structure);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
}

.twin-table__rank--top {
  color: var(--twin-color-on-accent);
  background: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
}

.twin-table__cell-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-table__skeleton {
  height: 12px;
  width: 78%;
}

.twin-table__empty {
  padding: 24px 12px !important;
  text-align: center;
  color: var(--twin-color-muted);
}

.twin-table__empty--error {
  color: var(--twin-color-danger);
}

.twin-table__empty-inner {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>
