<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  TwinPanel,
  TwinStatusTag,
  TwinTable,
  type TwinSortOrder,
  type TwinTableVariant,
} from '@twin-ui'
import { DEMO_TABLE_COLUMNS, DEMO_TABLE_ROWS } from '../catalogMeta'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import ComponentDetailLayout from '../shared/ComponentDetailLayout.vue'
import DocsSwitch from '../shared/DocsSwitch.vue'

defineProps<{
  entry: StudioComponentEntry
  backdrop?: StudioPreviewBackdrop
}>()

const emit = defineEmits<{
  'navigate-overview': []
}>()

const variant = ref<TwinTableVariant>('industrial')
const selectedRowId = ref<string | number>('row-1')
const sortBy = ref<string | null>(null)
const sortOrder = ref<TwinSortOrder>(null)
const loading = ref(false)
const empty = ref(false)
const showError = ref(false)
const autoScroll = ref(false)

const tableVariants: { id: TwinTableVariant; code: string; label: string }[] = [
  { id: 'industrial', code: 'TB01', label: '精密工业表格' },
  { id: 'dense-monitor', code: 'TB02', label: '高密度监测列表' },
  { id: 'segmented', code: 'TB03', label: '分段式状态列表' },
  { id: 'equipment', code: 'TB04', label: '设备运行列表' },
  { id: 'ranking', code: 'TB05', label: '排名统计列表' },
  { id: 'quality', code: 'TB06', label: '数据质量列表' },
]

const displayRows = computed(() => {
  if (empty.value) return []
  const base = autoScroll.value
    ? [
        ...DEMO_TABLE_ROWS,
        ...DEMO_TABLE_ROWS.map((r, i) => ({
          ...r,
          id: `${r.id}-dup-${i}`,
          code: `NODE-0${i + 6}`,
          name: `${r.name} · 扩展通道 #${i + 6}`,
        })),
      ]
    : [...DEMO_TABLE_ROWS]

  if (!sortBy.value || !sortOrder.value) return base
  const key = sortBy.value
  const dir = sortOrder.value === 'asc' ? 1 : -1
  return base.sort((a, b) => {
    const va = a[key as keyof typeof a]
    const vb = b[key as keyof typeof b]
    if (va === null || va === undefined) return 1
    if (vb === null || vb === undefined) return -1
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
    return String(va).localeCompare(String(vb), 'zh-CN') * dir
  })
})

function handleSort(payload: { key: string; order: TwinSortOrder }) {
  sortBy.value = payload.order ? payload.key : null
  sortOrder.value = payload.order
}

function handleVariantSelect(code: string) {
  const found = tableVariants.find((t) => t.code === code || t.id === code)
  if (found) variant.value = found.id
}
</script>

<template>
  <div data-testid="section-table">
    <ComponentDetailLayout
      :entry="entry"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
      @select-variant="handleVariantSelect"
    >
      <!-- Pure White Website-Level Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-stack">
          <div class="docs-ctrl-row">
            <span class="docs-ctrl-label">表格样式</span>
            <div class="docs-ctrl-chips">
              <button
                v-for="item in tableVariants"
                :key="item.id"
                type="button"
                class="docs-ctrl-btn"
                :class="{ 'docs-ctrl-btn--active': variant === item.id }"
                :data-testid="`table-variant-${item.id}`"
                @click="variant = item.id"
              >
                <b>{{ item.code }}</b>
                <span>{{ item.label }}</span>
              </button>
            </div>
          </div>

          <div class="docs-ctrl-row docs-ctrl-row--between">
            <div class="docs-ctrl-row" style="width: auto">
              <DocsSwitch v-model="autoScroll" label="自动滚动" />
              <DocsSwitch v-model="loading" label="Loading" />
              <DocsSwitch v-model="empty" label="Empty" />
              <DocsSwitch v-model="showError" label="Error" />
            </div>
            <span class="docs-ctrl-tag">当前选中行：{{ selectedRowId }}</span>
          </div>
        </div>
      </template>

      <!-- Pure Industrial HUD Table Preview ONLY -->
      <TwinPanel
        title="测点实时状态列表（DEMO）"
        :frame-style="variant === 'dense-monitor' ? 'P08' : 'P01'"
        :title-style="variant === 'dense-monitor' ? 'T08' : 'T01'"
        :badge="variant.toUpperCase()"
      >
        <TwinTable
          :columns="DEMO_TABLE_COLUMNS"
          :rows="displayRows"
          row-key="id"
          :variant="variant"
          :selected-key="selectedRowId"
          :sort-by="sortBy"
          :sort-order="sortOrder"
          :loading="loading"
          :error-text="showError ? '测点列表同步异常，请重试（DEMO 异常态）' : ''"
          :auto-scroll="autoScroll"
          max-height="280px"
          @select="(id) => (selectedRowId = id)"
          @sort-change="handleSort"
        >
          <template #cell-status="{ value }">
            <TwinStatusTag
              :status="(value as 'normal' | 'warning' | 'danger' | 'unknown')"
              :variant="variant === 'segmented' ? 'bevel' : 'default'"
              compact
            />
          </template>
        </TwinTable>
      </TwinPanel>
    </ComponentDetailLayout>
  </div>
</template>
