<script setup lang="ts">
import { computed, ref } from 'vue'
import { RefreshCw } from '@lucide/vue'
import {
  TwinChart,
  TwinModuleSwitcher,
  TwinPanel,
  type TwinChartDataInput,
  type TwinChartPresetKind,
} from '@twin-ui'

const activePreset = ref<TwinChartPresetKind>('C01')
const datasetVariant = ref(0)
const connectNulls = ref(false)
const simulateLoading = ref(false)
const simulateEmpty = ref(false)
const simulateError = ref(false)
const compactWidth = ref(false)
const lastPointLog = ref('点击图表数据点查看交互事件回调')

const presetOptions = [
  { value: 'C01', label: 'C01 单系列时序线' },
  { value: 'C03', label: 'C03 多系列对比线' },
  { value: 'C04', label: 'C04 柱状图' },
  { value: 'C05', label: 'C05 环形占比' },
  { value: 'C06', label: 'C06 仪表盘' },
  { value: 'C08', label: 'C08 微趋势 Sparkline' },
]

const presetsData = computed<Record<Exclude<TwinChartPresetKind, 'custom'>, TwinChartDataInput>>(() => {
  const shift = datasetVariant.value % 2 === 0 ? 0 : 8
  return {
    C01: {
      categories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
      unit: 'DEMO',
      connectNulls: connectNulls.value,
      threshold: { value: 62, label: '示例警戒线 62' },
      series: [{ name: '示例序列', data: [42 + shift, 48 + shift, 51 + shift, null, 65 - shift / 2, 59 + shift, 54 + shift] }],
    },
    C03: {
      categories: ['11-01', '11-02', '11-03', '11-04', '11-05', '11-06'],
      unit: 'm³/s',
      secondaryUnit: 'm',
      connectNulls: connectNulls.value,
      series: [
        { name: '序列 A（主轴）', data: [320 + shift * 8, 355 + shift * 5, 340, null, 410 - shift * 6, 390], yAxisIndex: 0 },
        { name: '序列 B（主轴）', data: [295 + shift * 4, 310, 322 + shift * 5, 330, 360, 345], yAxisIndex: 0 },
        { name: '水位参考（副轴）', data: [52.1, 52.4, 52.2, 52.6, 53.0 - shift * 0.04, 52.8], yAxisIndex: 1 },
      ],
    },
    C04: {
      categories: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
      unit: 'mm',
      series: [
        { name: '阶段统计 A', data: [14 + shift, 28, 19 + shift, 36 - shift, 22, 16 + shift] },
        { name: '阶段统计 B', data: [10, 18 + shift, 14, 24, 20 - shift / 2, 12] },
      ],
    },
    C05: {
      centerValue: shift === 0 ? '96.0%' : '91.5%',
      centerLabel: 'DEMO 在线率',
      slices: [
        { name: '正常', value: shift === 0 ? 48 : 44, color: '#22C55E' },
        { name: '关注', value: shift === 0 ? 1 : 3, color: '#F59E0B' },
        { name: '离线/未知', value: 1, color: '#8492A6' },
      ],
    },
    C06: {
      gaugeValue: shift === 0 ? 64 : 82,
      gaugeMin: 0,
      gaugeMax: 100,
      unit: '%',
      gaugeLabel: 'DEMO 开度 / 比例',
    },
    C08: {
      connectNulls: connectNulls.value,
      sparklineValues: [18, 22 + shift, 20, 27, 24 + shift, 31, 29],
    },
  }
})

const currentData = computed(() => {
  const key = activePreset.value === 'custom' ? 'C01' : activePreset.value
  return presetsData.value[key]
})

function onPointSelect(payload: { seriesName?: string; name?: string; value?: unknown; dataIndex: number }) {
  lastPointLog.value = `点击回调 → series=${payload.seriesName ?? '—'}, x=${payload.name ?? payload.dataIndex}, value=${JSON.stringify(payload.value)}`
}
</script>

<template>
  <div class="charts-showcase">
    <TwinPanel
      title="TwinChart 工业 ECharts 6 交互实验台"
      subtitle="默认 connectNulls: false（缺测断线不补零），支持 ResizeObserver 自适应重绘"
      variant="highlight"
      badge="6 PRESETS"
    >
      <div class="chart-toolbar">
        <TwinModuleSwitcher
          :options="presetOptions"
          v-model="activePreset"
          variant="tabs"
          size="sm"
          aria-label="选择 ECharts 工业预设"
        />

        <div class="chart-actions">
          <button
            type="button"
            class="ctrl-btn ctrl-btn--accent twin-focus-ring"
            data-testid="chart-animate-update-btn"
            @click="datasetVariant += 1"
          >
            <RefreshCw :size="13" aria-hidden="true" />
            <span>模拟数据更新动画</span>
          </button>
          <button type="button" class="ctrl-btn twin-focus-ring" @click="connectNulls = !connectNulls">
            缺测断线：{{ connectNulls ? '已连接(覆盖)' : '断开(默认)' }}
          </button>
          <button type="button" class="ctrl-btn twin-focus-ring" @click="compactWidth = !compactWidth">
            容器宽度：{{ compactWidth ? '窄栏 340px' : '宽栏 100%' }}
          </button>
          <button type="button" class="ctrl-btn twin-focus-ring" @click="simulateLoading = !simulateLoading">
            Loading: {{ simulateLoading ? 'ON' : 'OFF' }}
          </button>
          <button type="button" class="ctrl-btn twin-focus-ring" @click="simulateEmpty = !simulateEmpty">
            Empty: {{ simulateEmpty ? 'ON' : 'OFF' }}
          </button>
          <button type="button" class="ctrl-btn twin-focus-ring" @click="simulateError = !simulateError">
            Error: {{ simulateError ? 'ON' : 'OFF' }}
          </button>
        </div>
      </div>

      <div class="chart-stage-wrap" :class="{ 'chart-stage-wrap--narrow': compactWidth }">
        <TwinChart
          :kind="activePreset"
          :data="currentData"
          :height="activePreset === 'C08' ? '110px' : '250px'"
          :loading="simulateLoading"
          :empty="simulateEmpty"
          :error-text="simulateError ? '模拟数据源连接超时（可恢复错误态）' : ''"
          demo
          @point-select="onPointSelect"
        />
      </div>

      <template #footer>
        <span class="twin-tabular">{{ lastPointLog }}</span>
      </template>
    </TwinPanel>

    <!-- All 6 presets side-by-side matrix -->
    <div class="chart-matrix" data-testid="p1-chart-matrix">
      <TwinPanel title="C01 单系列时序线" subtitle="含阈值线与缺测断线" variant="standard">
        <TwinChart kind="C01" :data="presetsData.C01" height="190px" demo />
      </TwinPanel>
      <TwinPanel title="C03 多系列对比线" subtitle="双 Y 轴多量纲标识" variant="standard">
        <TwinChart kind="C03" :data="presetsData.C03" height="190px" demo />
      </TwinPanel>
      <TwinPanel title="C04 工业柱状图" subtitle="0px 硬朗直角柱体" variant="standard">
        <TwinChart kind="C04" :data="presetsData.C04" height="190px" demo />
      </TwinPanel>
      <TwinPanel title="C05 环形占比图" subtitle="合法组成与中心读数" variant="standard">
        <TwinChart kind="C05" :data="presetsData.C05" height="190px" demo />
      </TwinPanel>
      <TwinPanel title="C06 工业仪表盘" subtitle="明确量程与色段" variant="standard">
        <TwinChart kind="C06" :data="presetsData.C06" height="190px" demo />
      </TwinPanel>
      <TwinPanel title="C08 Sparkline 微趋势" subtitle="可嵌入 TwinMetric 指标卡" variant="standard">
        <TwinChart kind="C08" :data="presetsData.C08" height="190px" demo />
      </TwinPanel>
    </div>
  </div>
</template>

<style scoped>
.charts-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.chart-toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
}

.chart-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ctrl-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(11, 18, 32, 0.72);
  border: 1px solid rgba(110, 200, 255, 0.3);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.ctrl-btn:hover {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-text);
}

.ctrl-btn--accent {
  color: var(--twin-color-accent);
  border-color: rgba(0, 216, 255, 0.58);
  background: rgba(0, 216, 255, 0.12);
}

.chart-stage-wrap {
  width: 100%;
  transition: max-width var(--twin-motion-panel) var(--twin-ease-hud);
  max-width: 100%;
}

.chart-stage-wrap--narrow {
  max-width: 340px;
}

.chart-matrix {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1360px) {
  .chart-matrix {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
