<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowLeft, Pause, Play, RefreshCw } from '@lucide/vue'
import {
  TWIN_CHART_PRESETS,
  TWIN_CHART_THEMES,
  TwinChart,
  TwinStyleScope,
  buildTwinChartOption,
  useReducedMotion,
  useTwinTheme,
  type TwinChartDataInput,
  type TwinChartPresetKind,
  type TwinChartVisualTheme,
  type TwinThemeName,
} from '@twin-ui'
import { generateChartCode } from '../catalog/codegen'
import { SCIENTIFIC_VERIFIED_CHART_IDS, findComponentEntry } from '../catalog/registry'
import type { StudioFamilyId } from '../catalog/types'
import CodeSnippetViewer from './CodeSnippetViewer.vue'
import ApiDocTable from './ApiDocTable.vue'

export interface ChartGalleryViewProps {
  family: StudioFamilyId
  selectedPresetSlug?: string
}

const props = defineProps<ChartGalleryViewProps>()

const emit = defineEmits<{
  'select-preset': [presetId: string | undefined]
}>()

const { isReducedMotion } = useReducedMotion()
const industrialTheme = useTwinTheme('industrial-hud')
const scientificTheme = useTwinTheme('scientific-pro')

const isScientific = computed(() => props.family === 'scientific-pro')
const familyStore = computed(() => (isScientific.value ? scientificTheme : industrialTheme))
const density = computed(() => familyStore.value.density.value)
const overrides = computed(() => familyStore.value.overrides.value)
const tokens = computed(() => familyStore.value.tokens.value)
const activeChartTheme = ref<TwinChartVisualTheme>(
  props.family === 'scientific-pro' ? 'scientific-visualization' : 'industrial-hud',
)
const categoryFilter = ref<'all' | 'timeseries' | 'comparison' | 'distribution' | 'telemetry'>('all')
const spVerifiedOnly = ref(false)
const datasetTick = ref(0)
const liveStreaming = ref(false)
const connectNulls = ref(false)
const simulateLoading = ref(false)
const simulateEmpty = ref(false)
const simulateError = ref(false)
const detailHeight = ref('320px')
const lastPointLog = ref('点击图表数据点或柱体，查看 point-select 事件回调')
const activeDocTab = ref<'code' | 'api'>('code')

watch(
  () => props.family,
  (fam) => {
    activeChartTheme.value = fam === 'scientific-pro' ? 'scientific-visualization' : 'industrial-hud'
  },
)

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
onBeforeUnmount(stopStream)

const validDetailPreset = computed<Exclude<TwinChartPresetKind, 'custom'> | null>(() => {
  if (!props.selectedPresetSlug) return null
  const match = TWIN_CHART_PRESETS.find((p) => p.id === props.selectedPresetSlug)
  return match ? match.id : null
})

const chartEntry = computed(
  () => findComponentEntry(props.family, 'charts', 'twin-chart')!,
)

const previewTheme = computed<TwinThemeName>(() => familyStore.value.themeName.value)

// Strictly isolate chart visual schemes per family:
// Industrial HUD NEVER shows Scientific Visualization; Scientific Pro NEVER shows Industrial HUD.
const availableThemes = computed(() =>
  isScientific.value
    ? TWIN_CHART_THEMES.filter((t) => t.id !== 'industrial-hud')
    : TWIN_CHART_THEMES.filter((t) => t.id !== 'scientific-visualization'),
)

const filteredPresets = computed(() => {
  return TWIN_CHART_PRESETS.filter((p) => {
    if (categoryFilter.value !== 'all' && p.category !== categoryFilter.value) return false
    if (isScientific.value && spVerifiedOnly.value && !SCIENTIFIC_VERIFIED_CHART_IDS.has(p.id)) return false
    return true
  })
})

const presetsData = computed<Record<Exclude<TwinChartPresetKind, 'custom'>, TwinChartDataInput>>(() => {
  const t = datasetTick.value
  const w1 = Math.round(Math.sin(t * 0.9) * 7)
  const w2 = Math.round(Math.cos(t * 0.7) * 6)
  const gaugeVal = Math.max(12, Math.min(96, 74 + w1 * 2))

  return {
    C01: {
      categories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
      unit: 'm',
      connectNulls: connectNulls.value,
      threshold: { value: 17.5, label: '关注参考线（DEMO）' },
      series: [{ name: '示例断面水位', data: [12.4 + w1 * 0.1, 13.8, 15.6, null, 18.2 - w2 * 0.1, 16.7, 15.1] }],
    },
    C02: {
      categories: ['01日', '02日', '03日', '04日', '05日', '06日', '07日'],
      unit: '万m³',
      connectNulls: connectNulls.value,
      series: [{ name: '蓄量趋势', data: [215 + w1, 232 + w2, 248 + w1, 276 + w2, 261 - w1, 244 + w2, 258 + w1] }],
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
        { name: '观测组 A', data: [16 + Math.abs(w1), 28 + w2, 21 + Math.abs(w2), 36 - w1, 24, 18 + Math.abs(w1)] },
        { name: '观测组 B', data: [11, 19 + Math.abs(w1), 15, 25 + w2, 20, 14 + Math.abs(w2)] },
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
      gaugeLabel: '示例蓄容占比',
    },
    C07: {
      categories: ['断面 A', '断面 B', '断面 C', '断面 D', '断面 E'],
      unit: 'm³/s',
      series: [{ name: '实时流量', data: [82 + w1, 74 + w2, 66, 54 - w1, 41 + w2] }],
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
        [0, 0, Math.max(2, 14 + w1)], [1, 0, 24], [2, 0, 38 + w2], [3, 0, 52], [4, 0, 41 - w1], [5, 0, 22],
        [0, 1, 18], [1, 1, 32 + w1], [2, 1, 64 + w2], [3, 1, 78 + w1], [4, 1, 56], [5, 1, 30 - w2],
        [0, 2, 12], [1, 2, 28], [2, 2, 46 + w1], [3, 2, 68 - w2], [4, 2, 74 + w1], [5, 2, 44],
        [0, 3, 9], [1, 3, 15 + w2], [2, 3, 30], [3, 3, 42 + w1], [4, 3, 36], [5, 3, 19],
      ],
    },
    C10: {
      categories: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'],
      unit: 'm³/s',
      secondaryUnit: 'mm',
      series: [
        { name: '示例面雨量', data: [6, 18 + Math.abs(w1), 34, 24 + Math.abs(w2), 10, 4, 2, 1], yAxisIndex: 1 },
        { name: '示例径流过程', data: [310, 390, 520 + w1 * 6, 680 + w2 * 5, 590, 480, 410, 365], yAxisIndex: 0 },
      ],
    },
    C11: {
      categories: ['第1周', '第2周', '第3周', '第4周', '第5周'],
      unit: '万m³',
      series: [
        { name: '供水', data: [42, 46 + w1, 50, 48, 52] },
        { name: '生态', data: [24, 26, 28 + w2, 27, 29] },
        { name: '发电', data: [35, 38, 41, 44 - w1, 40] },
      ],
    },
    C12: {
      categories: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'],
      unit: 'm',
      connectNulls: connectNulls.value,
      series: [{ name: '监测曲线', data: [48, 55 + w1, 64, 72 + w2, 83 - Math.abs(w1), 69] }],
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
      series: [{ name: '闸门档位', data: [20, 20, 45 + (w1 > 0 ? 10 : 0), 75, 75, 50, 30] }],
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
          data: [41, 44, 47, 52 + w1, 55, 51, 48, 53 + w2, 60, 64 + w1, 62, 57, 54, 59 + w2, 66, 63, 58 + w1, 55],
        },
      ],
    },
  }
})

const detailMeta = computed(() =>
  validDetailPreset.value
    ? TWIN_CHART_PRESETS.find((p) => p.id === validDetailPreset.value) ?? TWIN_CHART_PRESETS[0]
    : null,
)

const detailCode = computed(() => {
  if (!validDetailPreset.value || !detailMeta.value) return { snippet: '', fullSfc: '' }
  return generateChartCode({
    family: props.family,
    theme: previewTheme.value,
    kind: validDetailPreset.value,
    chartTheme: activeChartTheme.value,
    height: detailHeight.value,
    connectNulls: connectNulls.value,
    title: detailMeta.value.name,
  })
})

const detailOptionJson = computed(() => {
  if (!validDetailPreset.value) return ''
  const opt = buildTwinChartOption(
    validDetailPreset.value,
    presetsData.value[validDetailPreset.value],
    isReducedMotion.value,
    tokens.value,
    activeChartTheme.value,
  )
  return JSON.stringify(opt, null, 2)
})

function onPointSelect(p: { seriesName?: string; name?: string; value?: unknown; dataIndex: number }) {
  lastPointLog.value = `point-select → 系列：${p.seriesName ?? '—'} | 类目：${p.name ?? '—'} | 数值：${String(p.value)}（#${p.dataIndex}）`
}

const categoryLabels: { id: 'all' | 'timeseries' | 'comparison' | 'distribution' | 'telemetry'; label: string }[] = [
  { id: 'all', label: '全部分类' },
  { id: 'timeseries', label: '时序过程' },
  { id: 'comparison', label: '对比排行' },
  { id: 'distribution', label: '分布热力' },
  { id: 'telemetry', label: '监测仪表' },
]
</script>

<template>
  <div class="chart-hub" :data-testid="validDetailPreset ? `chart-detail-${validDetailPreset}` : 'section-charts'">
    <!-- ================================================================
         MODE A: SINGLE CHART DETAIL VIEW (/dev/twin-ui/:family/charts/C10)
         ================================================================ -->
    <template v-if="validDetailPreset && detailMeta">
      <div class="chart-detail-head">
        <button
          type="button"
          class="back-btn"
          data-testid="chart-back-to-gallery"
          @click="emit('select-preset', undefined)"
        >
          <ArrowLeft :size="14" />
          <span>返回图表案例总览</span>
        </button>

        <div class="chart-detail-titles">
          <h1>{{ detailMeta.name }}</h1>
          <code class="chart-code-pill">{{ detailMeta.id }}</code>
          <span
            v-if="isScientific"
            class="chart-verify-pill"
            :class="SCIENTIFIC_VERIFIED_CHART_IDS.has(detailMeta.id) ? 'chart-verify-pill--verified' : 'chart-verify-pill--exp'"
          >
            {{ SCIENTIFIC_VERIFIED_CHART_IDS.has(detailMeta.id) ? '首批重点验证 · Candidate' : '实验性支持' }}
          </span>
        </div>
        <p>{{ detailMeta.subtitle }} · {{ detailMeta.dynamicFeature }}</p>
      </div>

      <!-- Controls -->
      <div class="chart-controls-bar">
        <div class="chart-ctrl-group">
          <span class="ctrl-label">视觉方案（独立于图表类型）</span>
          <button
            v-for="th in availableThemes"
            :key="th.id"
            type="button"
            class="ctrl-chip"
            :class="{ 'ctrl-chip--active': activeChartTheme === th.id }"
            :data-testid="`chart-theme-${th.id}`"
            @click="activeChartTheme = th.id"
          >
            {{ th.name }}
          </button>
        </div>

        <div class="chart-ctrl-group">
          <button type="button" class="ctrl-chip" data-testid="chart-animate-update-btn" @click="datasetTick += 1">
            <RefreshCw :size="13" />
            <span>增量刷新数据</span>
          </button>
          <button type="button" class="ctrl-chip" @click="liveStreaming = !liveStreaming">
            <Pause v-if="liveStreaming" :size="13" />
            <Play v-else :size="13" />
            <span>{{ liveStreaming ? '暂停实时流' : '实时流演示' }}</span>
          </button>
          <label class="ctrl-toggle">
            <input v-model="connectNulls" type="checkbox" />
            <span>连接缺测点</span>
          </label>
          <label class="ctrl-toggle">
            <input v-model="simulateLoading" type="checkbox" />
            <span>加载态</span>
          </label>
          <label class="ctrl-toggle">
            <input v-model="simulateEmpty" type="checkbox" />
            <span>空态</span>
          </label>
          <label class="ctrl-toggle">
            <input v-model="simulateError" type="checkbox" />
            <span>异常态</span>
          </label>
        </div>
      </div>

      <!-- Large Live ECharts Preview -->
      <div
        class="chart-detail-stage"
        :class="isScientific ? 'chart-detail-stage--light' : 'chart-detail-stage--dark'"
      >
        <TwinStyleScope
          :theme="previewTheme"
          :family="family"
          :density="density"
          :overrides="overrides"
          class="chart-detail-scope"
        >
          <TwinChart
            :kind="validDetailPreset"
            :chart-theme="activeChartTheme"
            :height="detailHeight"
            :data="presetsData[validDetailPreset]"
            :loading="simulateLoading"
            :empty="simulateEmpty"
            :error-text="simulateError ? '模拟 ECharts 数据源超时（可恢复）' : ''"
            demo
            @point-select="onPointSelect"
          />
        </TwinStyleScope>
        <div class="chart-event-log">{{ lastPointLog }}</div>
      </div>

      <!-- Code / Option / API Tabs -->
      <div class="chart-docs-card">
        <div class="doc-tabs">
          <button
            type="button"
            class="doc-tab"
            :class="{ 'doc-tab--active': activeDocTab === 'code' }"
            @click="activeDocTab = 'code'"
          >
            Vue 调用代码 / 完整 SFC / ECharts Option
          </button>
          <button
            type="button"
            class="doc-tab"
            :class="{ 'doc-tab--active': activeDocTab === 'api' }"
            @click="activeDocTab = 'api'"
          >
            TwinChart API 文档
          </button>
        </div>
        <div class="doc-pane">
          <CodeSnippetViewer
            v-if="activeDocTab === 'code'"
            :snippet="detailCode.snippet"
            :full-sfc="detailCode.fullSfc"
            extra-tab-label="ECharts Option JSON"
            :extra-tab-code="detailOptionJson"
          />
          <ApiDocTable v-else :entry="chartEntry" />
        </div>
      </div>
    </template>

    <!-- ================================================================
         MODE B: ECHARTS-STYLE THUMBNAIL GALLERY (/dev/twin-ui/:family/charts)
         ================================================================ -->
    <template v-else>
      <header class="gallery-head">
        <div>
          <h1>{{ isScientific ? '科研数据图表库' : 'ECharts 6 动态图表库' }}</h1>
          <p>
            清晰区分三个正交维度：<strong>图表类型</strong>（折线图 / 柱状图 / 水文组合图 / 仪表盘等，编号仅作样式标识）、<strong>设计系列</strong>（{{ isScientific ? 'Scientific Pro' : 'Industrial HUD' }}）与<strong>视觉方案</strong>。点击任意图表卡片进入单独详情与代码页。
          </p>
        </div>
      </header>

      <!-- Three-Dimension Control Bar -->
      <div class="chart-controls-bar">
        <div class="chart-ctrl-group">
          <span class="ctrl-label">1. 图表类型</span>
          <button
            v-for="cat in categoryLabels"
            :key="cat.id"
            type="button"
            class="ctrl-chip"
            :class="{ 'ctrl-chip--active': categoryFilter === cat.id }"
            @click="categoryFilter = cat.id"
          >
            {{ cat.label }}
          </button>
          <label v-if="isScientific" class="ctrl-toggle">
            <input v-model="spVerifiedOnly" type="checkbox" data-testid="chart-sp-verified-only" />
            <span>仅看首批重点验证（3 类）</span>
          </label>
        </div>

        <div class="chart-ctrl-group">
          <span class="ctrl-label">2. 视觉方案</span>
          <button
            v-for="th in availableThemes"
            :key="th.id"
            type="button"
            class="ctrl-chip"
            :class="{ 'ctrl-chip--active': activeChartTheme === th.id }"
            :data-testid="`chart-theme-${th.id}`"
            @click="activeChartTheme = th.id"
          >
            {{ th.name }}
          </button>
          <button type="button" class="ctrl-chip" data-testid="chart-animate-update-btn" @click="datasetTick += 1">
            <RefreshCw :size="13" />
            <span>刷新示例数据</span>
          </button>
        </div>
      </div>

      <!-- Live ECharts 6 Thumbnail Grid -->
      <TwinStyleScope
        :theme="previewTheme"
        :family="family"
        :density="density"
        :overrides="overrides"
        class="chart-matrix"
        :class="isScientific ? 'chart-matrix--light' : 'chart-matrix--dark'"
        data-testid="p1-chart-matrix"
      >
        <article
          v-for="preset in filteredPresets"
          :key="preset.id"
          class="chart-thumb-card"
          :class="isScientific ? 'chart-thumb-card--light' : 'chart-thumb-card--dark'"
          :data-testid="`chart-card-${preset.id}`"
        >
          <div class="chart-thumb-card__head">
            <div class="chart-thumb-card__title">
              <strong>{{ preset.name }}</strong>
              <code class="chart-thumb-code">{{ preset.id }}</code>
              <span
                v-if="isScientific"
                class="chart-verify-pill"
                :class="SCIENTIFIC_VERIFIED_CHART_IDS.has(preset.id) ? 'chart-verify-pill--verified' : 'chart-verify-pill--exp'"
              >
                {{ SCIENTIFIC_VERIFIED_CHART_IDS.has(preset.id) ? '重点验证' : '实验性' }}
              </span>
            </div>
            <button
              type="button"
              class="chart-open-btn"
              :data-testid="`chart-open-${preset.id}`"
              @click="emit('select-preset', preset.id)"
            >
              详情与代码 →
            </button>
          </div>
          <p class="chart-thumb-card__sub">{{ preset.subtitle }}</p>
          <div class="chart-thumb-card__canvas">
            <TwinChart
              :kind="preset.id"
              :chart-theme="activeChartTheme"
              height="196px"
              :data="presetsData[preset.id]"
              demo
              @point-select="onPointSelect"
            />
          </div>
        </article>
      </TwinStyleScope>

      <!-- TwinChart API Reference at bottom of gallery -->
      <section class="chart-docs-card">
        <div class="doc-pane">
          <ApiDocTable :entry="chartEntry" />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.chart-hub {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: #0f172a;
}

.gallery-head h1,
.chart-detail-titles h1 {
  margin: 0;
  font-size: 22px;
  line-height: 30px;
  font-weight: 700;
  color: #0f172a;
}

.gallery-head p,
.chart-detail-head p {
  margin: 4px 0 0;
  font-size: 13.5px;
  line-height: 21px;
  color: #475569;
}

.chart-detail-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid #e2e8f0;
}

.back-btn {
  align-self: flex-start;
  height: 30px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #334155;
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.back-btn:hover {
  border-color: #245db5;
  color: #245db5;
}

.chart-detail-titles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.chart-code-pill,
.chart-thumb-code {
  padding: 1px 6px;
  border-radius: 4px;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  font-family: var(--twin-font-mono);
  font-size: 11px;
  font-weight: 600;
  color: #475569;
}

.chart-verify-pill {
  padding: 1px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}

.chart-verify-pill--verified {
  background: #e8f0fc;
  color: #245db5;
}

.chart-verify-pill--exp {
  background: #fff4db;
  color: #955b12;
}

.chart-controls-bar {
  padding: 12px 14px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}

.chart-ctrl-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ctrl-label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin-right: 2px;
}

.ctrl-chip {
  height: 28px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.ctrl-chip:hover {
  border-color: #245db5;
  color: #245db5;
}

.ctrl-chip--active {
  background: #245db5;
  border-color: #245db5;
  color: #ffffff;
}

.ctrl-chip--active:hover {
  color: #ffffff;
}

.ctrl-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #334155;
  cursor: pointer;
  margin-left: 4px;
}

.chart-matrix {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  padding: 16px;
  border-radius: 10px;
}

.chart-matrix--light {
  background: #f5f6f8;
  border: 1px solid #dde2e8;
}

.chart-matrix--dark {
  background: #0b1220;
  border: 1px solid #1e293b;
}

.chart-thumb-card {
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chart-thumb-card--light {
  background: #ffffff;
  border: 1px solid #dde2e8;
  color: #182230;
}

.chart-thumb-card--dark {
  background: #101d31;
  border: 1px solid rgba(56, 189, 248, 0.24);
  color: #e7f2fa;
}

.chart-thumb-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.chart-thumb-card__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.chart-thumb-card__title strong {
  font-size: 14px;
}

.chart-thumb-card--dark .chart-thumb-code {
  background: rgba(56, 189, 248, 0.12);
  border-color: rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
}

.chart-open-btn {
  border: 0;
  background: transparent;
  color: #245db5;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.chart-thumb-card--dark .chart-open-btn {
  color: #38bdf8;
}

.chart-thumb-card__sub {
  margin: 0;
  font-size: 12px;
  opacity: 0.78;
}

.chart-detail-stage {
  border-radius: 10px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chart-detail-stage--light {
  background: #ffffff;
  border: 1px solid #dde2e8;
}

.chart-detail-stage--dark {
  background: #0b1220;
  border: 1px solid #1e293b;
}

.chart-detail-scope {
  width: 100%;
}

.chart-event-log {
  padding: 8px 12px;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.14);
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  color: #475569;
}

.chart-detail-stage--dark .chart-event-log {
  color: #cbd5e1;
}

.chart-docs-card {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  overflow: hidden;
}

.doc-tabs {
  display: flex;
  gap: 4px;
  padding: 8px 12px 0;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.doc-tab {
  padding: 8px 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #64748b;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.doc-tab--active {
  color: #245db5;
  border-bottom-color: #245db5;
  background: #ffffff;
}

.doc-pane {
  padding: 16px;
}

@media (max-width: 1180px) {
  .chart-matrix {
    grid-template-columns: 1fr;
  }
}
</style>
