<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { init as initECharts, use as echartsUse, type ECharts, type EChartsCoreOption } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import {
  BarChart,
  EffectScatterChart,
  GaugeChart,
  HeatmapChart,
  LineChart,
  PictorialBarChart,
  PieChart,
  ScatterChart,
} from 'echarts/charts'
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  MarkPointComponent,
  TitleComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components'
import { AlertCircle, BarChart3 } from '@lucide/vue'
import { useReducedMotion } from '../animations/useReducedMotion'
import { useTwinScope, useTwinTheme } from '../themes/useTwinTheme'
import { buildTwinChartOption, type TwinChartDataInput, type TwinChartPresetKind } from './presets'
import type { TwinChartVisualTheme } from './chartThemes'

echartsUse([
  CanvasRenderer,
  LineChart,
  BarChart,
  PieChart,
  GaugeChart,
  HeatmapChart,
  ScatterChart,
  EffectScatterChart,
  PictorialBarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  MarkLineComponent,
  MarkAreaComponent,
  MarkPointComponent,
  VisualMapComponent,
  DataZoomComponent,
])

export interface TwinChartProps {
  kind?: TwinChartPresetKind
  /** Decoupled UI-07 visual scheme: industrial-hud | professional-monitoring | scientific-visualization */
  chartTheme?: TwinChartVisualTheme
  data?: TwinChartDataInput
  option?: EChartsCoreOption | null
  height?: string
  loading?: boolean
  empty?: boolean
  emptyText?: string
  errorText?: string
  demo?: boolean
  animate?: boolean
}

const props = withDefaults(defineProps<TwinChartProps>(), {
  kind: 'C01',
  chartTheme: undefined,
  data: () => ({}),
  option: null,
  height: '220px',
  loading: false,
  empty: false,
  emptyText: '暂无监测曲线数据',
  errorText: '',
  demo: false,
  animate: true,
})

const emit = defineEmits<{
  'point-select': [payload: { seriesName?: string; name?: string; value?: unknown; dataIndex: number }]
  error: [err: unknown]
}>()

const { isReducedMotion } = useReducedMotion()
const animationDisabled = computed(() => isReducedMotion.value || !props.animate)
const { themeVersion } = useTwinTheme()
const scope = useTwinScope()
const tokens = scope.tokens
const containerRef = ref<HTMLElement | null>(null)
const internalError = ref('')

let chartInstance: ECharts | null = null
let resizeObserver: ResizeObserver | null = null
let resizeRafId: number | null = null
let lastStructureKey = ''

const effectiveChartTheme = computed<TwinChartVisualTheme>(() => {
  if (props.chartTheme) return props.chartTheme
  return scope.family.value === 'scientific-pro' ? 'scientific-visualization' : 'industrial-hud'
})

const resolvedOption = computed<EChartsCoreOption>(() => {
  // Explicitly track themeVersion & scoped tokens so runtime theme/accent switches smoothly repaint every chart
  void themeVersion.value
  if (props.option) return animationDisabled.value ? { ...props.option, animation: false } : props.option
  return buildTwinChartOption(props.kind, props.data, animationDisabled.value, tokens.value, effectiveChartTheme.value)
})

defineExpose({
  getResolvedOption: () => resolvedOption.value,
})

const isEffectivelyEmpty = computed(() => {
  if (props.empty) return true
  if (props.option) return false
  if (props.kind === 'C05') return (props.data?.slices?.length ?? 0) === 0
  if (props.kind === 'C06') return props.data?.gaugeValue === null || props.data?.gaugeValue === undefined
  if (props.kind === 'C08') return (props.data?.sparklineValues?.length ?? 0) === 0
  if (props.kind === 'C09') return (props.data?.heatmapData?.length ?? 0) === 0
  if (props.kind === 'C13') {
    return (props.data?.scatterData?.length ?? 0) === 0 && (props.data?.scatterHighlights?.length ?? 0) === 0
  }
  const list = props.data?.series ?? []
  return list.length === 0 || list.every((s) => s.data.every((v) => v === null || v === undefined))
})

function buildOptionStructureKey(option: EChartsCoreOption): string {
  const rawSeries = option.series
  const seriesList = Array.isArray(rawSeries) ? rawSeries : rawSeries ? [rawSeries] : []
  const seriesSig = seriesList
    .map((item: unknown) => {
      if (!item || typeof item !== 'object') return '?'
      const rec = item as Record<string, unknown>
      return `${String(rec.type ?? '')}:${String(rec.name ?? '')}:${String(rec.yAxisIndex ?? 0)}`
    })
    .join(',')
  const rawYAxis = option.yAxis
  const yAxisList = Array.isArray(rawYAxis) ? rawYAxis : rawYAxis ? [rawYAxis] : []
  const yAxisSig = yAxisList
    .map((ax: unknown) => {
      if (!ax || typeof ax !== 'object') return '?'
      const rec = ax as Record<string, unknown>
      return `${rec.show === false ? '0' : '1'}:${String(rec.name ?? '')}`
    })
    .join(',')
  return `${seriesSig}|y(${yAxisSig})`
}

function ensureAndRender() {
  if (!containerRef.value || props.errorText || isEffectivelyEmpty.value) {
    return
  }

  const rect = containerRef.value.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) {
    return
  }

  try {
    if (!chartInstance) {
      chartInstance = initECharts(containerRef.value, undefined, { renderer: 'canvas' })
      chartInstance.on('click', (params: Record<string, unknown>) => {
        emit('point-select', {
          seriesName: typeof params.seriesName === 'string' ? params.seriesName : undefined,
          name: typeof params.name === 'string' ? params.name : undefined,
          value: params.value,
          dataIndex: typeof params.dataIndex === 'number' ? params.dataIndex : -1,
        })
      })
    }
    const opt = resolvedOption.value
    const structureKey = `${props.kind}|${effectiveChartTheme.value}|${scope.family.value}|${scope.themeName.value}|${themeVersion.value}|${animationDisabled.value ? '1' : '0'}|${props.option ? 'custom' : 'preset'}|${buildOptionStructureKey(opt)}`
    const fullReplace = structureKey !== lastStructureKey
    lastStructureKey = structureKey
    chartInstance.setOption(opt, { notMerge: fullReplace, lazyUpdate: !fullReplace })
    internalError.value = ''
  } catch (err) {
    internalError.value = err instanceof Error ? err.message : '图表渲染失败'
    emit('error', err)
  }
}

function scheduleResize() {
  if (resizeRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(resizeRafId)
  }
  if (typeof requestAnimationFrame === 'undefined') {
    chartInstance?.resize()
    return
  }
  resizeRafId = requestAnimationFrame(() => {
    resizeRafId = null
    if (!containerRef.value) return
    const rect = containerRef.value.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      if (!chartInstance) {
        ensureAndRender()
      } else {
        chartInstance.resize()
      }
    }
  })
}

watch(
  [resolvedOption, isEffectivelyEmpty, () => props.errorText],
  () => {
    if (isEffectivelyEmpty.value || props.errorText) {
      if (chartInstance) {
        chartInstance.dispose()
        chartInstance = null
        lastStructureKey = ''
      }
      return
    }
    ensureAndRender()
  },
  { deep: true },
)

onMounted(() => {
  ensureAndRender()
  if (containerRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      scheduleResize()
    })
    resizeObserver.observe(containerRef.value)
  }
})

onBeforeUnmount(() => {
  if (resizeRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(resizeRafId)
  }
  resizeObserver?.disconnect()
  resizeObserver = null
  if (chartInstance) {
    chartInstance.dispose()
    chartInstance = null
  }
})
</script>

<template>
  <div class="twin-chart" :style="{ height }" :data-chart-kind="kind" :data-chart-theme="chartTheme">
    <span v-if="demo" class="twin-chart__demo-tag">DEMO</span>

    <div
      v-show="!errorText && !internalError && !isEffectivelyEmpty"
      ref="containerRef"
      class="twin-chart__canvas"
      data-testid="twin-chart-canvas-host"
    />

    <div v-if="errorText || internalError" class="twin-chart__state twin-chart__state--error" role="alert">
      <AlertCircle :size="18" aria-hidden="true" />
      <span>{{ errorText || internalError }}</span>
    </div>

    <div v-else-if="isEffectivelyEmpty" class="twin-chart__state">
      <BarChart3 :size="18" aria-hidden="true" />
      <span>{{ emptyText }}</span>
    </div>

    <div v-if="loading" class="twin-chart__loading" role="status" aria-label="图表加载中">
      <div class="twin-chart__loading-bar twin-skeleton-bar" />
      <span>数据同步中…</span>
    </div>
  </div>
</template>

<style scoped>
.twin-chart {
  position: relative;
  width: 100%;
  min-width: 0;
  overflow: hidden;
}

.twin-chart__canvas {
  width: 100%;
  height: 100%;
}

/* Positioned at top-right so it never overlaps X-axis labels or bottom legends */
.twin-chart__demo-tag {
  position: absolute;
  top: 4px;
  right: 6px;
  z-index: 3;
  padding: 0 5px;
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--twin-color-accent);
  background: rgba(var(--twin-color-canvas-rgb), 0.84);
  border: 1px solid var(--twin-color-border-strong);
  pointer-events: none;
}

.twin-chart__state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.45);
  border: 1px dashed var(--twin-color-border-subtle);
}

.twin-chart__state--error {
  color: var(--twin-color-danger);
  border-color: rgba(239, 68, 68, 0.45);
}

.twin-chart__loading {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 12px;
  color: var(--twin-color-accent);
  background: rgba(var(--twin-color-canvas-rgb), 0.74);
}

.twin-chart__loading-bar {
  width: 120px;
  height: 6px;
}
</style>
