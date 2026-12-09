<script setup lang="ts">
import { computed, ref } from 'vue'
import { Activity, Droplets, Gauge, RefreshCw, Waves, Zap } from '@lucide/vue'
import {
  TwinDivider,
  TwinMetric,
  TwinMetricGrid,
  TwinPanel,
  TwinStatusTag,
} from '@twin-ui'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import ComponentDetailLayout from '../shared/ComponentDetailLayout.vue'

defineProps<{
  entry: StudioComponentEntry
  backdrop?: StudioPreviewBackdrop
}>()

const emit = defineEmits<{
  'navigate-overview': []
}>()

const wave = ref(0)
const levelVal = computed(() => (wave.value % 2 === 0 ? 1284.62 : 1368.15))
const storagePct = computed(() => (wave.value % 2 === 0 ? 78.4 : 86.9))
const inflowVal = computed(() => (wave.value % 2 === 0 ? 412.5 : 368.0))
const gateVal = computed(() => (wave.value % 2 === 0 ? 64 : 82))
const sparkData = computed(() =>
  wave.value % 2 === 0 ? [32, 36, 35, 42, 40, 48, 46, 51] : [35, 40, 44, 41, 49, 54, 58, 55],
)
</script>

<template>
  <div data-testid="section-metrics">
    <ComponentDetailLayout
      :entry="entry"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
    >
      <!-- Pure White Website-Level Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-row docs-ctrl-row--between">
          <div class="docs-ctrl-row" style="width: auto">
            <button
              type="button"
              class="docs-ctrl-btn docs-ctrl-btn--primary"
              data-testid="metric-tween-btn"
              @click="wave += 1"
            >
              <RefreshCw :size="13" aria-hidden="true" />
              <span>触发平滑数字跳变（第 {{ wave }} 次）</span>
            </button>
          </div>
          <span class="docs-ctrl-label">M01–M10 全套工业指标卡 · 等宽数字防抖动 · 缺测绝不补零</span>
        </div>
      </template>

      <!-- Pure Industrial HUD Metrics & Status Tags Preview ONLY -->
      <div class="metrics-showcase">
        <TwinMetricGrid :columns="3" :gap="12">
          <TwinMetric
            label="M01 基础数字指标（DEMO）"
            :value="levelVal"
            unit="m"
            :trend="wave % 2 === 0 ? 0.42 : -0.18"
            trend-label="较上周期"
            observed-at="12:00 DEMO"
            display-style="standard"
            demo
          />

          <TwinMetric
            label="M02 大数字核心指标（Hero）"
            :value="inflowVal"
            unit="m³/s"
            :precision="1"
            :trend="wave % 2 === 0 ? 14.5 : -8.2"
            trend-label="瞬时变化"
            display-style="hero"
            demo
          />

          <TwinMetric
            label="M03 图标与数字组合"
            :value="storagePct"
            unit="%"
            :precision="1"
            display-style="icon-kpi"
            observed-at="实时同步 DEMO"
            demo
          >
            <template #icon><Droplets :size="20" /></template>
          </TwinMetric>

          <TwinMetric
            label="M04 独立单位徽标组合"
            :value="levelVal"
            unit="m · 黄海基准"
            :precision="2"
            display-style="unit-split"
            demo
          />

          <TwinMetric
            label="M05 变化趋势强化指标"
            :value="inflowVal"
            unit="m³/s"
            :precision="1"
            :trend="wave % 2 === 0 ? 6.4 : -3.2"
            trend-label="环比"
            display-style="trend-delta"
            demo
          />

          <TwinMetric
            label="M06 内嵌微型折线图（内置 SVG）"
            :value="levelVal"
            unit="m"
            :sparkline="sparkData"
            :trend="0.85"
            display-style="sparkline"
            demo
          >
            <template #icon><Activity :size="13" color="var(--twin-color-accent)" /></template>
          </TwinMetric>

          <TwinMetric
            label="M07 横向工业进度条指标"
            :value="storagePct"
            unit="%"
            :precision="1"
            :progress="storagePct"
            display-style="progress"
            observed-at="量程 0–100%"
            demo
          />

          <TwinMetric
            label="M08 环形进度指标"
            :value="gateVal"
            unit="%"
            :precision="0"
            :progress="gateVal"
            display-style="ring"
            observed-at="示例开度 DEMO"
            demo
          >
            <template #icon><Gauge :size="13" color="var(--twin-color-accent)" /></template>
          </TwinMetric>

          <TwinMetric
            label="M09 工业 12 段 LED 刻度指标"
            :value="gateVal"
            unit="%"
            :precision="0"
            :progress="gateVal"
            display-style="scale"
            observed-at="8–10 关注 / 11–12 警戒"
            demo
          >
            <template #icon><Zap :size="13" color="var(--twin-color-accent)" /></template>
          </TwinMetric>
        </TwinMetricGrid>

        <TwinDivider divider-style="D02" label="M10 · 多指标高密度紧凑组合 + 数据质量边界（缺测绝不补零）" spacing="md" />

        <TwinMetricGrid :columns="4" :gap="10">
          <TwinMetric label="紧凑正常指标" :value="24.8" unit="mm" :precision="1" display-style="compact" demo>
            <template #icon><Waves :size="13" color="var(--twin-color-accent)" /></template>
          </TwinMetric>
          <TwinMetric label="缺测 / 待接入（不补零）" :value="null" unit="m" quality="missing" display-style="compact" observed-at="待接入" />
          <TwinMetric label="数据已过期（保留最后时刻）" :value="41.8" unit="mm" quality="stale" display-style="compact" observed-at="最后更新 08:15" />
          <TwinMetric label="异常越界值（立即拦截）" :value="9999" unit="m" quality="invalid" display-style="compact" observed-at="质量校验拦截" />
        </TwinMetricGrid>

        <TwinPanel title="TwinStatusTag 语义状态标签（色 + 图标 + 文字三重冗余 × 四类造型）" frame-style="P01" title-style="T07" badge="STATUS">
          <div class="status-rows">
            <div class="status-row">
              <span class="row-tag">默认 default</span>
              <TwinStatusTag status="normal" label="正常运行" pulse />
              <TwinStatusTag status="warning" label="关注阈值" pulse />
              <TwinStatusTag status="danger" label="异常告警" pulse />
              <TwinStatusTag status="offline" label="设备离线" />
              <TwinStatusTag status="unknown" label="未知状态" />
              <TwinStatusTag status="demo" label="DEMO 占位" />
            </div>
            <div class="status-row">
              <span class="row-tag">实心 solid</span>
              <TwinStatusTag status="normal" variant="solid" label="在线" />
              <TwinStatusTag status="warning" variant="solid" label="关注" />
              <TwinStatusTag status="danger" variant="solid" label="告警" />
              <TwinStatusTag status="demo" variant="solid" label="DEMO" />
            </div>
            <div class="status-row">
              <span class="row-tag">斜切 bevel</span>
              <TwinStatusTag status="normal" variant="bevel" label="运行中" />
              <TwinStatusTag status="warning" variant="bevel" label="待复核" />
              <TwinStatusTag status="danger" variant="bevel" label="超限" />
              <TwinStatusTag status="unknown" variant="bevel" label="待接入" />
            </div>
          </div>
        </TwinPanel>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.metrics-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.status-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.status-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-tag {
  min-width: 78px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
}
</style>
