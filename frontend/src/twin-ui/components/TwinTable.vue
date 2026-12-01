<script setup lang="ts">
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from '@lucide/vue'

export interface TwinTableColumn {
  key: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
  numeric?: boolean
}

export type TwinSortOrder = 'asc' | 'desc' | null

export interface TwinTableProps {
  columns: readonly TwinTableColumn[]
  rows: readonly Record<string, unknown>[]
  rowKey: string
  selectedKey?: string | number | null
  sortBy?: string | null
  sortOrder?: TwinSortOrder
  loading?: boolean
  emptyText?: string
  compact?: boolean
  maxHeight?: string
}

const props = withDefaults(defineProps<TwinTableProps>(), {
  selectedKey: null,
  sortBy: null,
  sortOrder: null,
  loading: false,
  emptyText: '暂无可用数据',
  compact: false,
  maxHeight: '320px',
})

const emit = defineEmits<{
  select: [key: string | number, row: Record<string, unknown>]
  'sort-change': [payload: { key: string; order: TwinSortOrder }]
}>()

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
</script>

<template>
  <div
    class="twin-table-wrap twin-scroll"
    :class="{ 'twin-table-wrap--compact': compact }"
    :style="{ maxHeight }"
  >
    <table class="twin-table" role="grid">
      <thead>
        <tr>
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
          <td v-for="col in columns" :key="col.key">
            <div class="twin-table__skeleton twin-skeleton-bar" />
          </td>
        </tr>
      </tbody>

      <tbody v-else-if="rows.length === 0">
        <tr>
          <td :colspan="Math.max(1, columns.length)" class="twin-table__empty">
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
          :class="{ 'twin-table__row--selected': getRowId(row, idx) === selectedKey }"
          :aria-selected="getRowId(row, idx) === selectedKey"
          tabindex="0"
          @click="handleSelect(row, idx)"
          @keydown="handleRowKeydown($event, idx)"
        >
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
  background: rgba(var(--twin-color-canvas-rgb), 0.54);
}

.twin-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 12.5px;
}

.twin-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 8px 10px;
  font-weight: 600;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-panel-rgb), 0.96);
  border-bottom: 1px solid rgba(var(--twin-color-accent-rgb), 0.36);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-table-wrap--compact thead th {
  padding: 6px 8px;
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

.twin-table__row:nth-child(even) {
  background: rgba(var(--twin-color-panel-rgb), 0.24);
}

.twin-table__row:hover {
  background: rgba(var(--twin-color-accent-rgb), 0.09);
}

.twin-table__row--selected {
  background: linear-gradient(
    90deg,
    rgba(var(--twin-color-accent-rgb), 0.18) 0%,
    rgba(var(--twin-color-accent-rgb), 0.05) 75%,
    transparent 100%
  );
  box-shadow: inset 3px 0 0 var(--twin-color-accent);
}

.twin-table tbody td {
  padding: 8px 10px;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-table-wrap--compact tbody td {
  padding: 6px 8px;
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

.twin-table__empty-inner {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>
