<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { init as initECharts, use as echartsUse, type ECharts, type EChartsCoreOption } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart, GaugeChart, LineChart, PieChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components'
import { AlertCircle, BarChart3 } from '@lucide/vue'
import { useReducedMotion } from '../animations/useReducedMotion'
import { buildTwinChartOption, type TwinChartDataInput, type TwinChartPresetKind } from './presets'

echartsUse([
  CanvasRenderer,
  LineChart,
  BarChart,
  PieChart,
  GaugeChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  MarkLineComponent,
  MarkAreaComponent,
])

export interface TwinChartProps {
  kind?: TwinChartPresetKind
  data?: TwinChartDataInput
  option?: EChartsCoreOption | null
  height?: string
  loading?: boolean
  empty?: boolean
  emptyText?: string
  errorText?: string
  demo?: boolean
}

const props = withDefaults(defineProps<TwinChartProps>(), {
  kind: 'C01',
  data: () => ({}),
  option: null,
  height: '220px',
  loading: false,
  empty: false,
  emptyText: '暂无监测曲线数据',
  errorText: '',
  demo: false,
})

const emit = defineEmits<{
  'point-select': [payload: { seriesName?: string; name?: string; value?: unknown; dataIndex: number }]
  error: [err: unknown]
}>()

const { isReducedMotion } = useReducedMotion()
const containerRef = ref<HTMLElement | null>(null)
const internalError = ref('')

let chartInstance: ECharts | null = null
let resizeObserver: ResizeObserver | null = null
let resizeRafId: number | null = null

const resolvedOption = computed<EChartsCoreOption>(() => {
  if (props.option) return props.option
  return buildTwinChartOption(props.kind, props.data, isReducedMotion.value)
})

const isEffectivelyEmpty = computed(() => {
  if (props.empty) return true
  if (props.option) return false
  if (props.kind === 'C05') return (props.data?.slices?.length ?? 0) === 0
  if (props.kind === 'C06') return props.data?.gaugeValue === null || props.data?.gaugeValue === undefined
  if (props.kind === 'C08') return (props.data?.sparklineValues?.length ?? 0) === 0
  const list = props.data?.series ?? []
  return list.length === 0 || list.every((s) => s.data.every((v) => v === null || v === undefined))
})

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
    chartInstance.setOption(resolvedOption.value, { notMerge: true })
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
  <div class="twin-chart" :style="{ height }" :data-chart-kind="kind">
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

.twin-chart__demo-tag {
  position: absolute;
  bottom: 3px;
  right: 6px;
  z-index: 3;
  padding: 0 5px;
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--twin-color-accent);
  background: rgba(11, 18, 32, 0.82);
  border: 1px solid rgba(0, 216, 255, 0.38);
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
  background: rgba(11, 18, 32, 0.42);
  border: 1px dashed rgba(110, 200, 255, 0.24);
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
  background: rgba(11, 18, 32, 0.72);
}

.twin-chart__loading-bar {
  width: 120px;
  height: 6px;
}
</style>
