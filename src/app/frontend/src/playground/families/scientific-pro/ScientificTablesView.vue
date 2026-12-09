<script setup lang="ts">
import { computed, ref } from 'vue'
import { TwinStatusTag, TwinTable, type TwinSortOrder } from '@twin-ui'
import { findComponentEntry } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSwitch from '../../shared/DocsSwitch.vue'
import { SP_DEMO_TABLE_COLUMNS, SP_DEMO_TABLE_ROWS } from './scientificFixtures'

const emit = defineEmits<{
  'navigate-overview': []
}>()

const entry = computed(() => findComponentEntry('scientific-pro', 'tables', 'twin-table')!)

const selectedKey = ref<string | number>('r1')
const sortBy = ref<string | null>(null)
const sortOrder = ref<TwinSortOrder>(null)
const loading = ref(false)
const emptyDemo = ref(false)

const sortedRows = computed(() => {
  if (emptyDemo.value) return []
  if (!sortBy.value || !sortOrder.value) return SP_DEMO_TABLE_ROWS
  const key = sortBy.value as keyof (typeof SP_DEMO_TABLE_ROWS)[number]
  const dir = sortOrder.value === 'asc' ? 1 : -1
  return [...SP_DEMO_TABLE_ROWS].sort((a, b) => {
    const va = a[key]
    const vb = b[key]
    if (va === null) return 1
    if (vb === null) return -1
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
    return String(va).localeCompare(String(vb)) * dir
  })
})
</script>

<template>
  <ComponentDetailLayout :entry="entry" @navigate-overview="emit('navigate-overview')">
    <template #controls>
      <DocsSwitch v-model="loading" label="模拟加载态" />
      <DocsSwitch v-model="emptyDemo" label="模拟空表" />
      <span class="table-sel-note">当前选中行：<code>{{ selectedKey }}</code></span>
    </template>

    <div data-testid="sp-table-preview">
      <TwinTable
        :columns="SP_DEMO_TABLE_COLUMNS"
        :rows="sortedRows"
        row-key="id"
        variant="industrial"
        :loading="loading"
        :selected-key="selectedKey"
        :sort-by="sortBy"
        :sort-order="sortOrder"
        @select="(k) => (selectedKey = k)"
        @sort-change="({ key, order }) => { sortBy = key; sortOrder = order }"
      >
        <template #cell-status="{ value }">
          <TwinStatusTag
            :status="(value as 'normal' | 'warning' | 'danger' | 'unknown')"
            :label="value === 'normal' ? '正常' : value === 'warning' ? '关注' : value === 'danger' ? '异常' : '未知'"
            compact
          />
        </template>
      </TwinTable>
    </div>
  </ComponentDetailLayout>
</template>

<style scoped>
.table-sel-note {
  font-size: 12px;
  color: #475569;
}

.table-sel-note code {
  font-family: var(--twin-font-mono);
  color: #245db5;
}
</style>
