<script setup lang="ts">
import { computed, ref } from 'vue'
import { TwinMetric, TwinMetricGrid, TwinStatusTag } from '@twin-ui'
import { findComponentEntry, getCategoryComponents } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'
import DocsSwitch from '../../shared/DocsSwitch.vue'

export interface ScientificMetricsViewProps {
  componentSlug?: string
}

const props = defineProps<ScientificMetricsViewProps>()

const emit = defineEmits<{
  'navigate-overview': []
  'select-component': [slug: string]
}>()

const categoryItems = computed(() => getCategoryComponents('scientific-pro', 'metrics'))
const activeSlug = computed(() => {
  const valid = categoryItems.value.some((c) => c.slug === props.componentSlug)
  return valid && props.componentSlug ? props.componentSlug : 'twin-metric'
})
const entry = computed(() => findComponentEntry('scientific-pro', 'metrics', activeSlug.value)!)

const metricStyle = ref<'standard' | 'sparkline' | 'compact'>('standard')
const gridCols = ref<'2' | '3' | '4'>('4')
const compactTag = ref(false)
</script>

<template>
  <div class="sp-subcat-wrap">
    <div class="subcat-pills">
      <button
        v-for="item in categoryItems"
        :key="item.slug"
        type="button"
        class="subcat-pill"
        :class="{ 'subcat-pill--active': activeSlug === item.slug }"
        @click="emit('select-component', item.slug)"
      >
        {{ item.name }}
      </button>
    </div>

    <ComponentDetailLayout
      v-if="activeSlug === 'twin-metric'"
      :entry="entry"
      @navigate-overview="emit('navigate-overview')"
    >
      <template #controls>
        <div class="ctrl-field">
          <span>指标形态</span>
          <DocsSegmented
            :model-value="metricStyle"
            :options="[
              { value: 'standard', label: 'SP-M01 平面核心' },
              { value: 'sparkline', label: 'SP-M02 微折线' },
              { value: 'compact', label: '紧凑列表行' },
            ]"
            @update:model-value="(v) => (metricStyle = v as 'standard' | 'sparkline' | 'compact')"
          />
        </div>
      </template>

      <TwinMetricGrid :columns="4" :gap="10">
        <TwinMetric
          label="示例库水位 (SP-M01)"
          :value="2594.62"
          unit="m"
          :trend="0.34"
          observed-at="10:40"
          status="normal"
          status-label="正常"
          :display-style="metricStyle"
          :sparkline="metricStyle === 'sparkline' ? [2592.1, 2593.0, 2593.6, 2594.2, 2594.62] : undefined"
        />
        <TwinMetric
          label="过程趋势 (SP-M02 微折线)"
          :value="542.8"
          unit="m³/s"
          display-style="sparkline"
          :sparkline="[410, 465, 512, 548, 535, 542.8]"
          observed-at="10:40"
          demo
        />
        <TwinMetric
          label="过期数据示例"
          :value="18.4"
          unit="°C"
          quality="stale"
          observed-at="06:15"
        />
        <TwinMetric
          label="缺测站（严禁补零）"
          :value="null"
          unit="m³/s"
          quality="missing"
        />
      </TwinMetricGrid>
    </ComponentDetailLayout>

    <ComponentDetailLayout
      v-else-if="activeSlug === 'twin-metric-grid'"
      :entry="entry"
      @navigate-overview="emit('navigate-overview')"
    >
      <template #controls>
        <div class="ctrl-field">
          <span>栅格列数</span>
          <DocsSegmented
            :model-value="gridCols"
            :options="[
              { value: '2', label: '2 列' },
              { value: '3', label: '3 列' },
              { value: '4', label: '4 列' },
            ]"
            @update:model-value="(v) => (gridCols = v as '2' | '3' | '4')"
          />
        </div>
      </template>

      <TwinMetricGrid :columns="Number(gridCols) as 2 | 3 | 4" :gap="12">
        <TwinMetric label="上游断面水位" :value="2594.62" unit="m" :trend="0.34" demo />
        <TwinMetric label="入库总流量" :value="542.8" unit="m³/s" :trend="-1.2" demo />
        <TwinMetric label="湿地含水率" :value="68.4" unit="%" status="warning" status-label="关注" />
        <TwinMetric label="待接入支流" :value="null" unit="m³/s" quality="missing" />
      </TwinMetricGrid>
    </ComponentDetailLayout>

    <ComponentDetailLayout
      v-else
      :entry="entry"
      @navigate-overview="emit('navigate-overview')"
    >
      <template #controls>
        <DocsSwitch v-model="compactTag" label="紧凑模式 (compact)" />
      </template>

      <div class="tag-strip">
        <TwinStatusTag status="normal" label="正常（颜色+图标+文字）" :compact="compactTag" />
        <TwinStatusTag status="warning" label="关注阈值" :compact="compactTag" />
        <TwinStatusTag status="danger" label="超限异常" :compact="compactTag" />
        <TwinStatusTag status="unknown" label="未知 / 缺测" :compact="compactTag" />
        <TwinStatusTag status="demo" label="DEMO 样例" :compact="compactTag" />
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.sp-subcat-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.subcat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.subcat-pill {
  height: 30px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.subcat-pill--active {
  background: #e8f0fc;
  border-color: #245db5;
  color: #245db5;
  font-weight: 600;
}

.ctrl-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.tag-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
</style>
