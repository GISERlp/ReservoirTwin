<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  TwinButton,
  TwinPanel,
  TwinStatusTag,
  TwinSwitch,
  TwinTable,
  type TwinSortOrder,
  type TwinTableVariant,
} from '@twin-ui'
import { DEMO_TABLE_COLUMNS, DEMO_TABLE_ROWS } from '../catalogMeta'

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

// Expanded rows when auto-scroll is toggled so scrolling is demonstrably testable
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
</script>

<template>
  <div class="tables-showcase" data-testid="section-table">
    <TwinPanel
      title="UI-08 · TwinTable 六类工业表格与状态列表（排序、选中、质量高亮、安全自动滚动）"
      subtitle="支持 TB01–TB06 六种工业呈现；自动滚动在悬停、聚焦、滚轮操作或降级动效时自动暂停，绝不抢夺用户操作"
      :frame-style="variant === 'dense-monitor' ? 'P08' : 'P01'"
      :title-style="variant === 'dense-monitor' ? 'T08' : 'T01'"
      badge="TB01–TB06"
    >
      <div class="table-toolbar">
        <div class="variant-pills">
          <TwinButton
            v-for="item in tableVariants"
            :key="item.id"
            variant="wireframe"
            size="sm"
            :selected="variant === item.id"
            :data-testid="`table-variant-${item.id}`"
            @click="variant = item.id"
          >
            {{ item.code }} {{ item.label }}
          </TwinButton>
        </div>

        <div class="state-switches">
          <TwinSwitch v-model="autoScroll" label="自动滚动" size="sm" />
          <TwinSwitch v-model="loading" label="Loading" size="sm" />
          <TwinSwitch v-model="empty" label="Empty" size="sm" />
          <TwinSwitch v-model="showError" label="Error" size="sm" />
        </div>
      </div>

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
        max-height="250px"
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

      <template #footer>
        <span class="twin-tabular">
          当前样式：{{ variant }} · 选中行 ID：{{ selectedRowId }}（支持方向键 ↑/↓ 与 Enter 切换，缺失值标示 “—” 绝不补零）
        </span>
      </template>
    </TwinPanel>
  </div>
</template>

<style scoped>
.tables-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.table-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.variant-pills,
.state-switches {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
