import type { EChartsCoreOption } from 'echarts/core'
import { INDUSTRIAL_HUD_TOKENS } from '../themes/tokens'

export type TwinChartPresetKind = 'C01' | 'C03' | 'C04' | 'C05' | 'C06' | 'C08' | 'custom'

export interface TwinSeriesInput {
  name: string
  data: readonly (number | null)[]
  color?: string
  unit?: string
  yAxisIndex?: number
  smooth?: boolean
}

export interface TwinChartDataInput {
  categories?: readonly string[]
  series?: readonly TwinSeriesInput[]
  unit?: string
  secondaryUnit?: string
  threshold?: { value: number; label?: string; color?: string }
  connectNulls?: boolean
  slices?: readonly { name: string; value: number; color?: string }[]
  centerLabel?: string
  centerValue?: string
  gaugeValue?: number | null
  gaugeMin?: number
  gaugeMax?: number
  gaugeLabel?: string
  sparklineValues?: readonly (number | null)[]
  sparklineColor?: string
}

const C = INDUSTRIAL_HUD_TOKENS.colors
const PALETTE = [C.accent, C.warning, C.success, C.highlight, C.primary, '#A855F7']

function baseTooltip(trigger: 'axis' | 'item' = 'axis') {
  return {
    trigger,
    backgroundColor: 'rgba(11, 18, 32, 0.94)',
    borderColor: C.accent,
    borderWidth: 1,
    padding: [8, 10],
    textStyle: {
      color: C.text,
      fontSize: 12,
      fontFamily: 'Bahnschrift, Inter, Microsoft YaHei, sans-serif',
    },
  }
}

export function buildTwinChartOption(
  kind: TwinChartPresetKind,
  input: TwinChartDataInput = {},
  reducedMotion = false,
): EChartsCoreOption {
  const animDuration = reducedMotion ? 0 : 420
  const animUpdate = reducedMotion ? 0 : 280
  const connectNulls = Boolean(input.connectNulls)

  if (kind === 'C01') {
    const primary = input.series?.[0] ?? { name: '序列', data: [] }
    const color = primary.color ?? C.accent
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: baseTooltip('axis'),
      grid: { left: 48, right: 16, top: 26, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: C.structure } },
        axisTick: { show: false },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? primary.unit ?? '',
        nameTextStyle: { color: C.muted, fontSize: 11, padding: [0, 0, 4, 0] },
        splitLine: { lineStyle: { color: 'rgba(110, 200, 255, 0.12)', type: 'dashed' } },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      series: [
        {
          name: primary.name,
          type: 'line',
          connectNulls,
          smooth: Boolean(primary.smooth),
          symbol: 'rect',
          symbolSize: 5,
          lineStyle: { color, width: 2 },
          itemStyle: { color },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(0, 216, 255, 0.24)' },
                { offset: 1, color: 'rgba(0, 216, 255, 0.01)' },
              ],
            },
          },
          markLine: input.threshold
            ? {
                symbol: 'none',
                silent: true,
                lineStyle: { color: input.threshold.color ?? C.warning, type: 'dashed', width: 1.5 },
                label: {
                  position: 'insideEndTop',
                  formatter: input.threshold.label ?? `阈值 ${input.threshold.value}`,
                  color: input.threshold.color ?? C.warning,
                  fontSize: 11,
                },
                data: [{ yAxis: input.threshold.value }],
              }
            : undefined,
          data: [...primary.data],
        },
      ],
    }
  }

  if (kind === 'C03') {
    const seriesList = input.series ?? []
    const hasSecondary = Boolean(input.secondaryUnit) || seriesList.some((s) => s.yAxisIndex === 1)
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      color: PALETTE,
      tooltip: baseTooltip('axis'),
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 12,
        itemHeight: 3,
        textStyle: { color: C.muted, fontSize: 11 },
      },
      grid: { left: 48, right: hasSecondary ? 48 : 16, top: 36, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: C.structure } },
        axisTick: { show: false },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: hasSecondary
        ? [
            {
              type: 'value',
              name: input.unit ?? '',
              nameTextStyle: { color: C.muted, fontSize: 11 },
              splitLine: { lineStyle: { color: 'rgba(110, 200, 255, 0.12)', type: 'dashed' } },
              axisLabel: { color: C.muted, fontSize: 11 },
            },
            {
              type: 'value',
              name: input.secondaryUnit ?? '',
              nameTextStyle: { color: C.muted, fontSize: 11 },
              splitLine: { show: false },
              axisLabel: { color: C.muted, fontSize: 11 },
            },
          ]
        : {
            type: 'value',
            name: input.unit ?? '',
            nameTextStyle: { color: C.muted, fontSize: 11 },
            splitLine: { lineStyle: { color: 'rgba(110, 200, 255, 0.12)', type: 'dashed' } },
            axisLabel: { color: C.muted, fontSize: 11 },
          },
      series: seriesList.map((s, idx) => ({
        name: s.name,
        type: 'line',
        yAxisIndex: hasSecondary ? s.yAxisIndex ?? 0 : 0,
        connectNulls,
        smooth: Boolean(s.smooth),
        symbol: 'rect',
        symbolSize: 4,
        lineStyle: { color: s.color ?? PALETTE[idx % PALETTE.length], width: 2 },
        itemStyle: { color: s.color ?? PALETTE[idx % PALETTE.length] },
        data: [...s.data],
      })),
    }
  }

  if (kind === 'C04') {
    const seriesList = input.series ?? []
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      color: PALETTE,
      tooltip: baseTooltip('axis'),
      legend:
        seriesList.length > 1
          ? { top: 0, right: 8, itemWidth: 10, itemHeight: 10, textStyle: { color: C.muted, fontSize: 11 } }
          : undefined,
      grid: { left: 46, right: 16, top: seriesList.length > 1 ? 30 : 24, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: C.structure } },
        axisTick: { show: false },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '',
        nameTextStyle: { color: C.muted, fontSize: 11 },
        splitLine: { lineStyle: { color: 'rgba(110, 200, 255, 0.12)', type: 'dashed' } },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      series: seriesList.map((s, idx) => ({
        name: s.name,
        type: 'bar',
        barMaxWidth: 20,
        itemStyle: {
          borderRadius: 0,
          color: s.color ?? PALETTE[idx % PALETTE.length],
        },
        data: [...s.data],
      })),
    }
  }

  if (kind === 'C05') {
    const slices = input.slices ?? []
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      color: slices.map((s, i) => s.color ?? PALETTE[i % PALETTE.length]),
      tooltip: baseTooltip('item'),
      legend: {
        orient: 'vertical',
        right: 8,
        top: 'middle',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: C.muted, fontSize: 11.5 },
      },
      title:
        input.centerValue || input.centerLabel
          ? {
              text: input.centerValue ?? '',
              subtext: input.centerLabel ?? '',
              left: '34%',
              top: '39%',
              textAlign: 'center',
              textStyle: { color: C.text, fontSize: 20, fontWeight: 700 },
              subtextStyle: { color: C.muted, fontSize: 11 },
            }
          : undefined,
      series: [
        {
          type: 'pie',
          radius: ['58%', '78%'],
          center: ['35%', '50%'],
          avoidLabelOverlap: true,
          label: { show: false },
          itemStyle: {
            borderColor: C.canvas,
            borderWidth: 2,
          },
          data: slices.map((s) => ({ name: s.name, value: s.value })),
        },
      ],
    }
  }

  if (kind === 'C06') {
    const min = input.gaugeMin ?? 0
    const max = input.gaugeMax ?? 100
    const val = typeof input.gaugeValue === 'number' && Number.isFinite(input.gaugeValue) ? input.gaugeValue : 0
    const unit = input.unit ?? '%'
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      series: [
        {
          type: 'gauge',
          startAngle: 205,
          endAngle: -25,
          min,
          max,
          radius: '92%',
          center: ['50%', '62%'],
          progress: {
            show: true,
            width: 10,
            itemStyle: { color: C.accent },
          },
          axisLine: {
            lineStyle: {
              width: 10,
              color: [
                [0.65, 'rgba(34, 197, 94, 0.25)'],
                [0.85, 'rgba(245, 158, 11, 0.28)'],
                [1, 'rgba(239, 68, 68, 0.32)'],
              ],
            },
          },
          pointer: {
            show: true,
            length: '55%',
            width: 3,
            itemStyle: { color: C.highlight },
          },
          axisTick: {
            distance: -16,
            length: 4,
            lineStyle: { color: C.structure, width: 1 },
          },
          splitLine: {
            distance: -18,
            length: 8,
            lineStyle: { color: C.muted, width: 1.2 },
          },
          axisLabel: {
            distance: 14,
            color: C.muted,
            fontSize: 10,
          },
          title: {
            offsetCenter: [0, '30%'],
            color: C.muted,
            fontSize: 11.5,
          },
          detail: {
            valueAnimation: !reducedMotion,
            offsetCenter: [0, '8%'],
            fontSize: 20,
            fontWeight: 700,
            color: C.text,
            formatter: `{value} ${unit}`,
          },
          data: [{ value: val, name: input.gaugeLabel ?? '' }],
        },
      ],
    }
  }

  if (kind === 'C08') {
    const vals = input.sparklineValues ?? []
    const color = input.sparklineColor ?? C.accent
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      grid: { left: 2, right: 2, top: 3, bottom: 2 },
      xAxis: {
        type: 'category',
        show: false,
        data: vals.map((_, i) => String(i)),
      },
      yAxis: {
        type: 'value',
        show: false,
        scale: true,
      },
      series: [
        {
          type: 'line',
          connectNulls,
          smooth: false,
          showSymbol: false,
          lineStyle: { color, width: 1.8 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(0, 216, 255, 0.3)' },
                { offset: 1, color: 'rgba(0, 216, 255, 0)' },
              ],
            },
          },
          data: [...vals],
        },
      ],
    }
  }

  return {}
}
