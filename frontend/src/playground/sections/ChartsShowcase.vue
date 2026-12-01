<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Check, Code2, Copy, Pause, Play, RefreshCw } from '@lucide/vue'
import {
  TWIN_CHART_PRESETS,
  TWIN_CHART_THEMES,
  TwinChart,
  TwinPanel,
  buildTwinChartOption,
  useReducedMotion,
  useTwinTheme,
  type TwinChartDataInput,
  type TwinChartPresetKind,
  type TwinChartVisualTheme,
} from '@twin-ui'

const { isReducedMotion } = useReducedMotion()
const { tokens } = useTwinTheme()

const activePreset = ref<Exclude<TwinChartPresetKind, 'custom'>>('C01')
const activeChartTheme = ref<TwinChartVisualTheme>('industrial-hud')
const codeViewTab = ref<'vue' | 'option'>('vue')
const copiedChartCode = ref(false)
const categoryFilter = ref<'all' | 'timeseries' | 'comparison' | 'distribution' | 'telemetry'>('all')
const datasetTick = ref(0)
const liveStreaming = ref(false)
const connectNulls = ref(false)
const simulateLoading = ref(false)
const simulateEmpty = ref(false)
const simulateError = ref(false)
const compactWidth = ref(false)
const lastPointLog = ref('点击任意图表数据点或卡片，查看实时联动与交互回调')

let streamTimer: ReturnType<typeof setInterval> | null = null

function stopStream() {
  if (streamTimer !== null) {
    clearInterval(streamTimer)
    streamTimer = null
  }
}

watch(
  [liveStreaming, isReducedMotion],
  ([playing, reduced]) => {
    stopStream()
    if (playing && !reduced) {
      streamTimer = setInterval(() => {
        datasetTick.value += 1
      }, 1400)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopStream()
})

const filteredPresets = computed(() => {
  if (categoryFilter.value === 'all') return TWIN_CHART_PRESETS
  return TWIN_CHART_PRESETS.filter((p) => p.category === categoryFilter.value)
})

const activeMeta = computed(
  () => TWIN_CHART_PRESETS.find((p) => p.id === activePreset.value) ?? TWIN_CHART_PRESETS[0],
)

const presetsData = computed<Record<Exclude<TwinChartPresetKind, 'custom'>, TwinChartDataInput>>(() => {
  const t = datasetTick.value
  const w1 = Math.round(Math.sin(t * 0.9) * 7)
  const w2 = Math.round(Math.cos(t * 0.7) * 6)
  const gaugeVal = Math.max(12, Math.min(96, 68 + w1 * 2))

  return {
    C01: {
      categories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
      unit: 'DEMO',
      connectNulls: connectNulls.value,
      threshold: { value: 62, label: '示例阈值 62' },
      series: [
        {
          name: '示例时序',
          data: [44 + w1, 49 + w2, 53 + w1, null, 64 - w2, 58 + w1, 55 + w2],
        },
      ],
    },
    C02: {
      categories: ['01日', '02日', '03日', '04日', '05日', '06日', '07日'],
      unit: '万m³',
      connectNulls: connectNulls.value,
      series: [
        {
          name: '蓄量趋势',
          data: [215 + w1, 232 + w2, 248 + w1, 276 + w2, 261 - w1, 244 + w2, 258 + w1],
        },
      ],
    },
    C03: {
      categories: ['11-01', '11-02', '11-03', '11-04', '11-05', '11-06'],
      unit: 'm³/s',
      secondaryUnit: 'm',
      connectNulls: connectNulls.value,
      series: [
        { name: '入流(主)', data: [320 + w1 * 6, 355 + w2 * 5, 340, null, 410 - w1 * 5, 390 + w2 * 4], yAxisIndex: 0 },
        { name: '出流(主)', data: [295 + w2 * 4, 310, 326 + w1 * 4, 332, 360, 345 - w2 * 3], yAxisIndex: 0 },
        { name: '水位(副)', data: [52.1, 52.4, 52.2, 52.6, 53.0 - w1 * 0.03, 52.8], yAxisIndex: 1 },
      ],
    },
    C04: {
      categories: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
      unit: 'mm',
      series: [
        { name: '统计 A', data: [16 + Math.abs(w1), 28 + w2, 21 + Math.abs(w2), 36 - w1, 24, 18 + Math.abs(w1)] },
        { name: '统计 B', data: [11, 19 + Math.abs(w1), 15, 25 + w2, 20, 14 + Math.abs(w2)] },
      ],
    },
    C05: {
      centerValue: `${(95.2 + w1 * 0.3).toFixed(1)}%`,
      centerLabel: 'DEMO 在线率',
      slices: [
        { name: '正常', value: Math.max(30, 48 + w1), color: '#22C55E' },
        { name: '关注', value: Math.max(1, 3 - Math.floor(w1 / 3)), color: '#F59E0B' },
        { name: '离线/未知', value: 2, color: '#8492A6' },
      ],
    },
    C06: {
      gaugeValue: gaugeVal,
      gaugeMin: 0,
      gaugeMax: 100,
      unit: '%',
      gaugeLabel: 'DEMO 开度 / 蓄水率',
    },
    C07: {
      categories: ['通道 #01', '通道 #02', '通道 #03', '通道 #04', '通道 #05'],
      unit: '%',
      series: [
        {
          name: '负载占比',
          data: [
            Math.min(98, 86 + w1),
            Math.min(98, 74 + w2),
            Math.min(98, 63 - w1),
            Math.min(98, 52 + w2),
            Math.min(98, 39 + Math.abs(w1)),
          ],
        },
      ],
    },
    C08: {
      connectNulls: connectNulls.value,
      sparklineValues: [18, 22 + w1, 20, 27 + w2, 24 + w1, 31 - w2, 29 + w1, 34 + w2],
    },
    C09: {
      categories: ['00h', '04h', '08h', '12h', '16h', '20h'],
      yCategories: ['测区 A', '测区 B', '测区 C', '测区 D'],
      unit: '级',
      heatmapData: [
        [0, 0, Math.max(2, 14 + w1)],
        [1, 0, 24],
        [2, 0, 38 + w2],
        [3, 0, 52],
        [4, 0, 41 - w1],
        [5, 0, 22],
        [0, 1, 18],
        [1, 1, 32 + w1],
        [2, 1, 64 + w2],
        [3, 1, 78 + w1],
        [4, 1, 56],
        [5, 1, 30 - w2],
        [0, 2, 12],
        [1, 2, 28],
        [2, 2, 46 + w1],
        [3, 2, 68 - w2],
        [4, 2, 74 + w1],
        [5, 2, 44],
        [0, 3, 9],
        [1, 3, 15 + w2],
        [2, 3, 30],
        [3, 3, 42 + w1],
        [4, 3, 36],
        [5, 3, 19],
      ],
    },
    C10: {
      categories: ['02h', '06h', '10h', '14h', '18h', '22h'],
      unit: 'm³/s',
      secondaryUnit: 'mm',
      series: [
        { name: '降雨量(倒置)', data: [4, 16 + Math.abs(w1), 30 + Math.abs(w2), 14, 7 + Math.abs(w1), 3] },
        { name: '入库径流', data: [210, 265 + w1 * 6, 395 + w2 * 8, 470 + w1 * 5, 360 - w2 * 5, 285] },
      ],
    },
    C11: {
      categories: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'],
      unit: '座',
      series: [
        { name: 'I 类监测', data: [12, 15 + Math.abs(w1 % 3), 14, 18, 16] },
        { name: 'II 类监测', data: [9, 11, 13 + Math.abs(w2 % 3), 10, 12] },
        { name: '辅助站点', data: [6, 7, 5, 8, 7] },
      ],
    },
    C12: {
      categories: ['00h', '04h', '08h', '12h', '16h', '20h', '24h'],
      unit: 'm',
      connectNulls: connectNulls.value,
      series: [
        { name: '测点实时曲线', data: [46 + w1, 54 + w2, 63 + w1, 74 + w2, 83 - w1, 69 + w2, 58 + w1] },
      ],
    },
    C13: {
      xUnit: 'm',
      unit: 'm³/s',
      scatterData: [
        [12, 180, '样本 #01'],
        [18, 240 + w1 * 3, '样本 #02'],
        [24, 290, '样本 #03'],
        [30, 340 + w2 * 4, '样本 #04'],
        [36, 410, '样本 #05'],
        [41, 445 - w1 * 4, '样本 #06'],
        [48, 520, '样本 #07'],
      ],
      scatterHighlights: [
        [34, 468 + w1 * 4, '重点样本 A'],
        [46, 565 + w2 * 3, '重点样本 B'],
      ],
    },
    C14: {
      categories: ['00h', '04h', '08h', '12h', '16h', '20h', '24h'],
      unit: '%',
      series: [
        {
          name: '闸门档位',
          data: [20, 20, 45 + (w1 > 0 ? 10 : 0), 75, 75, 50, 30],
        },
      ],
    },
    C15: {
      categories: ['A组', 'B组', 'C组', 'D组', 'E组', 'F组'],
      unit: '%',
      series: [
        {
          name: '电平负载',
          data: [
            Math.max(20, Math.min(96, 72 + w1 * 2)),
            Math.max(20, Math.min(96, 58 + w2 * 2)),
            Math.max(20, Math.min(96, 86 - w1)),
            Math.max(20, Math.min(96, 44 + Math.abs(w2) * 2)),
            Math.max(20, Math.min(96, 66 + w1)),
            Math.max(20, Math.min(96, 78 + w2)),
          ],
        },
      ],
    },
    C16: {
      categories: Array.from({ length: 18 }, (_, i) => `D${String(i + 1).padStart(2, '0')}`),
      unit: 'm',
      connectNulls: connectNulls.value,
      series: [
        {
          name: '长窗口监测',
          data: [
            41, 44, 47, 52 + w1, 55, 51, 48, 53 + w2, 60, 64 + w1, 62, 57, 54, 59 + w2, 66, 63, 58 + w1, 55,
          ],
        },
      ],
    },
  }
})

const currentData = computed(() => presetsData.value[activePreset.value])

const liveVueCode = computed(() => `<TwinChart
  kind="${activePreset.value}"
  chart-theme="${activeChartTheme.value}"
  height="${activePreset.value === 'C08' ? '110px' : '240px'}"
  :data="chartData"
  demo
  @point-select="onPointSelect"
/>`)

const liveOptionJson = computed(() => {
  const opt = buildTwinChartOption(
    activePreset.value,
    currentData.value,
    isReducedMotion.value,
    tokens.value,
    activeChartTheme.value,
  )
  return JSON.stringify(opt, null, 2)
})

async function copyChartSnippet() {
  try {
    await navigator.clipboard.writeText(codeViewTab.value === 'vue' ? liveVueCode.value : liveOptionJson.value)
    copiedChartCode.value = true
    setTimeout(() => {
      copiedChartCode.value = false
    }, 1500)
  } catch {
    copiedChartCode.value = false
  }
}

function onPointSelect(payload: { seriesName?: string; name?: string; value?: unknown; dataIndex: number }) {
  lastPointLog.value = `点击回调 → series=${payload.seriesName ?? '—'}, x=${payload.name ?? payload.dataIndex}, value=${JSON.stringify(payload.value)}`
}
</script>

<template>
  <div class="charts-showcase">
    <TwinPanel
      title="TwinChart ECharts 6 工业动态图表实验台（C01–C16 完整 16 类）"
      subtitle="全量接入主题色联动 + 实时流动画演示 + C06 仪表盘刻度零遮挡修复 + 缺测断线规范"
      variant="highlight"
      badge="16 PRESETS"
    >
      <div class="chart-toolbar">
        <div class="scheme-switcher" role="group" aria-label="图表三套视觉方案切换">
          <span class="scheme-switcher__label">视觉方案（与图表类型解耦）：</span>
          <button
            v-for="scheme in TWIN_CHART_THEMES"
            :key="scheme.id"
            type="button"
            class="ctrl-btn twin-focus-ring"
            :class="{ 'ctrl-btn--accent': activeChartTheme === scheme.id }"
            :data-testid="`chart-theme-${scheme.id}`"
            @click="activeChartTheme = scheme.id"
          >
            <strong class="twin-tabular">{{ scheme.code }}</strong>
            <span>{{ scheme.name }}</span>
          </button>
        </div>

        <div class="preset-pills" role="tablist" aria-label="选择 16 类 ECharts 工业图表">
          <button
            v-for="item in TWIN_CHART_PRESETS"
            :key="item.id"
            type="button"
            role="tab"
            class="preset-pill twin-focus-ring"
            :class="{ 'preset-pill--active': activePreset === item.id }"
            :aria-selected="activePreset === item.id"
            :data-testid="`chart-select-${item.id}`"
            @click="activePreset = item.id"
          >
            <span class="twin-tabular">{{ item.id }}</span>
            <span>{{ item.name }}</span>
          </button>
        </div>

        <div class="chart-actions">
          <button
            type="button"
            class="ctrl-btn ctrl-btn--accent twin-focus-ring"
            data-testid="chart-live-stream-btn"
            @click="liveStreaming = !liveStreaming"
          >
            <Pause v-if="liveStreaming" :size="13" aria-hidden="true" />
            <Play v-else :size="13" aria-hidden="true" />
            <span>{{ liveStreaming ? '停止实时流动画' : '开启实时流动态演示' }}</span>
          </button>
          <button
            type="button"
            class="ctrl-btn twin-focus-ring"
            data-testid="chart-animate-update-btn"
            @click="datasetTick += 1"
          >
            <RefreshCw :size="13" aria-hidden="true" />
            <span>触发单次更新动画</span>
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

      <div class="active-chart-banner">
        <strong>{{ activeMeta.id }} · {{ activeMeta.name }}</strong>
        <span>{{ activeMeta.subtitle }}</span>
        <em>动态特性：{{ activeMeta.dynamicFeature }}</em>
      </div>

      <div class="chart-stage-wrap" :class="{ 'chart-stage-wrap--narrow': compactWidth }">
        <TwinChart
          :kind="activePreset"
          :chart-theme="activeChartTheme"
          :data="currentData"
          :height="activePreset === 'C08' ? '110px' : '260px'"
          :loading="simulateLoading"
          :empty="simulateEmpty"
          :error-text="simulateError ? '模拟数据源连接超时（可恢复错误态）' : ''"
          demo
          @point-select="onPointSelect"
        />
      </div>

      <div class="chart-code-drawer">
        <div class="chart-code-drawer__bar">
          <div class="chart-code-drawer__tabs">
            <button
              type="button"
              class="ctrl-btn twin-focus-ring"
              :class="{ 'ctrl-btn--accent': codeViewTab === 'vue' }"
              @click="codeViewTab = 'vue'"
            >
              <Code2 :size="12" aria-hidden="true" />
              <span>Vue 调用代码</span>
            </button>
            <button
              type="button"
              class="ctrl-btn twin-focus-ring"
              :class="{ 'ctrl-btn--accent': codeViewTab === 'option' }"
              @click="codeViewTab = 'option'"
            >
              <span>ECharts Option 实时预览</span>
            </button>
          </div>
          <button type="button" class="ctrl-btn ctrl-btn--accent twin-focus-ring" @click="copyChartSnippet">
            <Check v-if="copiedChartCode" :size="12" />
            <Copy v-else :size="12" />
            <span>{{ copiedChartCode ? '已复制' : '复制代码' }}</span>
          </button>
        </div>
        <pre class="chart-code-pre twin-scroll"><code>{{ codeViewTab === 'vue' ? liveVueCode : liveOptionJson }}</code></pre>
      </div>

      <template #footer>
        <span class="twin-tabular">{{ lastPointLog }}</span>
      </template>
    </TwinPanel>

    <!-- Category filter for the full 16-chart live matrix -->
    <div class="matrix-filter-bar">
      <span class="matrix-filter-bar__title">全量动态图表展墙（点击卡片可在上方实验台精调）：</span>
      <div class="matrix-filter-bar__pills">
        <button
          type="button"
          class="ctrl-btn twin-focus-ring"
          :class="{ 'ctrl-btn--accent': categoryFilter === 'all' }"
          @click="categoryFilter = 'all'"
        >
          全部 16 类
        </button>
        <button
          type="button"
          class="ctrl-btn twin-focus-ring"
          :class="{ 'ctrl-btn--accent': categoryFilter === 'timeseries' }"
          @click="categoryFilter = 'timeseries'"
        >
          时序与水文 (C01/C02/C03/C10/C16)
        </button>
        <button
          type="button"
          class="ctrl-btn twin-focus-ring"
          :class="{ 'ctrl-btn--accent': categoryFilter === 'comparison' }"
          @click="categoryFilter = 'comparison'"
        >
          柱图与排行 (C04/C07/C11/C15)
        </button>
        <button
          type="button"
          class="ctrl-btn twin-focus-ring"
          :class="{ 'ctrl-btn--accent': categoryFilter === 'distribution' }"
          @click="categoryFilter = 'distribution'"
        >
          占比与热力散点 (C05/C09/C13)
        </button>
        <button
          type="button"
          class="ctrl-btn twin-focus-ring"
          :class="{ 'ctrl-btn--accent': categoryFilter === 'telemetry' }"
          @click="categoryFilter = 'telemetry'"
        >
          仪表与工况监测 (C06/C08/C12/C14)
        </button>
      </div>
    </div>

    <!-- All 16 dynamic presets live matrix -->
    <div class="chart-matrix" data-testid="p1-chart-matrix">
      <div
        v-for="item in filteredPresets"
        :key="item.id"
        class="chart-matrix__cell"
        :class="{ 'chart-matrix__cell--active': activePreset === item.id }"
        :data-testid="`chart-card-${item.id}`"
        @click="activePreset = item.id"
      >
        <TwinPanel
          :title="`${item.id} ${item.name}`"
          :subtitle="item.subtitle"
          :variant="activePreset === item.id ? 'highlight' : 'standard'"
          :frame-style="activeChartTheme === 'professional-monitoring' ? 'P08' : activeChartTheme === 'scientific-visualization' ? 'P10' : activePreset === item.id ? 'P04' : 'P01'"
          interactive
        >
          <TwinChart :kind="item.id" :chart-theme="activeChartTheme" :data="presetsData[item.id]" height="196px" demo />
        </TwinPanel>
      </div>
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
  margin-bottom: 10px;
}

.scheme-switcher {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid var(--twin-color-border-subtle);
}

.scheme-switcher__label {
  font-size: 12px;
  color: var(--twin-color-highlight);
  font-weight: 600;
}

.chart-code-drawer {
  margin-top: 12px;
  border: 1px solid var(--twin-color-structure);
  background: rgba(var(--twin-color-canvas-rgb), 0.78);
}

.chart-code-drawer__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--twin-color-structure);
}

.chart-code-drawer__tabs {
  display: inline-flex;
  gap: 6px;
}

.chart-code-pre {
  margin: 0;
  padding: 10px 12px;
  max-height: 180px;
  overflow: auto;
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  color: var(--twin-color-highlight);
}

.preset-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.preset-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.7);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.preset-pill:hover {
  border-color: var(--twin-color-border-strong);
  color: var(--twin-color-text);
}

.preset-pill--active {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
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
  background: rgba(var(--twin-color-canvas-rgb), 0.74);
  border: 1px solid var(--twin-color-border-subtle);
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
  border-color: var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
}

.active-chart-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  margin-bottom: 8px;
  font-size: 12px;
  background: rgba(var(--twin-color-canvas-rgb), 0.62);
  border-left: 3px solid var(--twin-color-accent);
}

.active-chart-banner strong {
  color: var(--twin-color-text);
}

.active-chart-banner span {
  color: var(--twin-color-muted);
}

.active-chart-banner em {
  margin-left: auto;
  font-style: normal;
  color: var(--twin-color-highlight);
}

.chart-stage-wrap {
  width: 100%;
  transition: max-width var(--twin-motion-panel) var(--twin-ease-hud);
  max-width: 100%;
}

.chart-stage-wrap--narrow {
  max-width: 340px;
}

.matrix-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(var(--twin-color-bg-rgb), 0.78);
  border: 1px solid var(--twin-color-border-subtle);
}

.matrix-filter-bar__title {
  font-size: 12px;
  color: var(--twin-color-highlight);
  font-weight: 600;
}

.matrix-filter-bar__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chart-matrix {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.chart-matrix__cell {
  cursor: pointer;
}

@media (max-width: 1620px) {
  .chart-matrix {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1220px) {
  .chart-matrix {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
