import type { EChartsCoreOption } from 'echarts/core'
import { INDUSTRIAL_HUD_TOKENS, hexToRgbTriplet, type TwinDesignTokens } from '../themes/tokens'
import {
  resolveChartStyleProfile,
  type ResolvedChartStyleProfile,
  type TwinChartVisualTheme,
} from './chartThemes'

export type TwinChartPresetKind =
  | 'C01'
  | 'C02'
  | 'C03'
  | 'C04'
  | 'C05'
  | 'C06'
  | 'C07'
  | 'C08'
  | 'C09'
  | 'C10'
  | 'C11'
  | 'C12'
  | 'C13'
  | 'C14'
  | 'C15'
  | 'C16'
  | 'custom'

export interface TwinChartPresetMeta {
  id: Exclude<TwinChartPresetKind, 'custom'>
  name: string
  category: 'timeseries' | 'comparison' | 'distribution' | 'telemetry'
  subtitle: string
  dynamicFeature: string
}

export const TWIN_CHART_PRESETS: readonly TwinChartPresetMeta[] = [
  {
    id: 'C01',
    name: '单系列时序线',
    category: 'timeseries',
    subtitle: '阈值警戒线 + 缺测断线 + 末端脉冲',
    dynamicFeature: '末端雷达脉冲光点 + 实时平滑重绘',
  },
  {
    id: 'C02',
    name: '渐变面积趋势图',
    category: 'timeseries',
    subtitle: '面积渐变填充 + 极值 MarkPoint 标点',
    dynamicFeature: '峰谷动态气泡标注 + 十字准星联动',
  },
  {
    id: 'C03',
    name: '多系列双轴对比线',
    category: 'timeseries',
    subtitle: '主副双 Y 轴多量纲同屏对比',
    dynamicFeature: '多曲线图例隔离高亮 + 缺测断线',
  },
  {
    id: 'C04',
    name: '工业直角柱状图',
    category: 'comparison',
    subtitle: '0px 硬朗渐变柱体 + 背景滑槽',
    dynamicFeature: '逐柱错峰升起动画 + 数据更新补间',
  },
  {
    id: 'C05',
    name: '工业分段环形图',
    category: 'distribution',
    subtitle: '切缝分段环 + 中心等宽汇总读数',
    dynamicFeature: '悬停扇区外扩 + 比例动态过渡',
  },
  {
    id: 'C06',
    name: '工业分色仪表盘',
    category: 'telemetry',
    subtitle: '外置无遮挡刻度 + 三段预警弧',
    dynamicFeature: '指针与进度弧同步补间 + 数值滚动',
  },
  {
    id: 'C07',
    name: '水平排行进度条',
    category: 'comparison',
    subtitle: '多指标横向排行 + 背景槽 + 右置读数',
    dynamicFeature: '横向伸缩动态排行过渡',
  },
  {
    id: 'C08',
    name: 'Sparkline 微趋势',
    category: 'telemetry',
    subtitle: '无坐标轴极简曲线（可嵌入指标卡）',
    dynamicFeature: '实时流滚动微曲线 + 末端亮点',
  },
  {
    id: 'C09',
    name: '时段强度热力矩阵',
    category: 'distribution',
    subtitle: '二维网格强度分布 + 底部色带图例',
    dynamicFeature: '单元格矩阵热力渐变 + 悬停聚焦',
  },
  {
    id: 'C10',
    name: '降雨-径流倒置双轴',
    category: 'timeseries',
    subtitle: '顶部倒置降雨柱 + 底部径流过程线',
    dynamicFeature: '水利双轴倒置联动 + 动态水文响应',
  },
  {
    id: 'C11',
    name: '分类堆叠柱状图',
    category: 'comparison',
    subtitle: '多分类同柱堆叠构成分析',
    dynamicFeature: '堆叠层联动过渡 + 悬停列聚焦',
  },
  {
    id: 'C12',
    name: '阈值区间带监测图',
    category: 'telemetry',
    subtitle: '安全/关注/警戒三色背景带 + 过程线',
    dynamicFeature: '越界区段直观凸显 + 动态曲线追踪',
  },
  {
    id: 'C13',
    name: '动态涟漪散点分布',
    category: 'distribution',
    subtitle: '双变量相关分布 + 重点异常涟漪',
    dynamicFeature: 'EffectScatter 重点样本涟漪扩散',
  },
  {
    id: 'C14',
    name: '阶跃工况状态线',
    category: 'telemetry',
    subtitle: '离散闸门/设备阶梯工况轨迹',
    dynamicFeature: '阶跃方波轨迹 + 工况档位填充',
  },
  {
    id: 'C15',
    name: 'LED 分段柱状图',
    category: 'comparison',
    subtitle: 'PictorialBar 工业电平分段光栅柱',
    dynamicFeature: '发光分段 LED 电平栅格动画',
  },
  {
    id: 'C16',
    name: '长时序缩放分析窗',
    category: 'timeseries',
    subtitle: '底部工业缩略滑块 + 滚轮缩放平移',
    dynamicFeature: 'DataZoom 交互窗口实时拖拽缩放',
  },
] as const

export interface TwinSeriesInput {
  name: string
  data: readonly (number | null)[]
  color?: string
  unit?: string
  yAxisIndex?: number
  smooth?: boolean
}

export interface TwinThresholdBand {
  from: number
  to: number
  label: string
  color: string
}

export interface TwinChartDataInput {
  categories?: readonly string[]
  yCategories?: readonly string[]
  series?: readonly TwinSeriesInput[]
  unit?: string
  secondaryUnit?: string
  threshold?: { value: number; label?: string; color?: string }
  bands?: readonly TwinThresholdBand[]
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
  heatmapData?: readonly [number, number, number][]
  scatterData?: readonly [number, number, string?][]
  scatterHighlights?: readonly [number, number, string?][]
  xUnit?: string
}

function rgba(hex: string, alpha: number, fallback = '0, 216, 255'): string {
  const rgb = hexToRgbTriplet(hex) ?? fallback
  return `rgba(${rgb}, ${alpha})`
}

function createBaseTooltip(
  tokens: TwinDesignTokens,
  trigger: 'axis' | 'item' = 'axis',
  profile: ResolvedChartStyleProfile = resolveChartStyleProfile('industrial-hud', tokens),
) {
  const C = tokens.colors
  return {
    trigger,
    confine: true,
    backgroundColor: profile.tooltipBg,
    borderColor: profile.tooltipBorder,
    borderWidth: 1,
    padding: [8, 10],
    textStyle: {
      color: C.text,
      fontSize: 12,
      fontFamily: profile.axisFontFamily,
    },
    axisPointer:
      trigger === 'axis'
        ? {
            type: profile.theme === 'scientific-visualization' ? 'cross' : 'line',
            lineStyle: { color: rgba(profile.palette[0], 0.55), width: 1, type: 'dashed' },
            crossStyle: { color: rgba(profile.palette[0], 0.45), width: 1 },
          }
        : undefined,
  }
}

export function buildTwinChartOption(
  kind: TwinChartPresetKind,
  input: TwinChartDataInput = {},
  reducedMotion = false,
  tokens: TwinDesignTokens = INDUSTRIAL_HUD_TOKENS,
  chartTheme: TwinChartVisualTheme = 'industrial-hud',
): EChartsCoreOption {
  const C = tokens.colors
  const isLight = tokens.mode === 'light'
  const profile = resolveChartStyleProfile(chartTheme, tokens)
  const PALETTE = [...profile.palette]
  const splitLineColor = profile.splitLineColor
  const splitLineType = profile.splitLineType
  const trackBg = profile.trackBg
  const axisTickCfg = {
    show: profile.axisTickShow,
    inside: profile.axisTickInside,
    lineStyle: { color: profile.axisLineColor },
  }
  const showSciAxisLine = profile.theme === 'scientific-visualization'

  const animDuration = reducedMotion ? 0 : 520
  const animUpdate = reducedMotion ? 0 : 340
  const connectNulls = Boolean(input.connectNulls)

  // C01: Single Time-Series with Threshold & Live Pulsing End Beacon
  if (kind === 'C01') {
    const primary = input.series?.[0] ?? { name: '序列', data: [] }
    const color = primary.color ?? PALETTE[0]
    const cats = [...(input.categories ?? [])]
    let lastValidIdx = -1
    for (let i = primary.data.length - 1; i >= 0; i -= 1) {
      const v = primary.data[i]
      if (typeof v === 'number' && Number.isFinite(v)) {
        lastValidIdx = i
        break
      }
    }

    const extraSeries: Record<string, unknown>[] = []
    if (!reducedMotion && profile.showLivePulse && lastValidIdx >= 0 && cats[lastValidIdx] !== undefined) {
      extraSeries.push({
        name: `${primary.name}-最新`,
        type: 'effectScatter',
        coordinateSystem: 'cartesian2d',
        silent: true,
        z: 5,
        rippleEffect: { brushType: 'stroke', scale: 3.4, period: 3.2 },
        symbolSize: 7,
        itemStyle: { color },
        data: [[cats[lastValidIdx], primary.data[lastValidIdx]]],
      })
    }

    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationEasing: 'cubicOut',
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      grid: { left: 48, right: 16, top: 32, bottom: 26 },
      xAxis: {
        type: 'category',
        data: cats,
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: profile.axisLabelColor, fontSize: 11, fontFamily: profile.axisFontFamily },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? primary.unit ?? '',
        nameTextStyle: { color: profile.axisLabelColor, fontSize: 11, padding: [0, 0, 4, 0] },
        axisLine: { show: showSciAxisLine, lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: profile.axisLabelColor, fontSize: 11, fontFamily: profile.axisFontFamily },
      },
      series: [
        {
          name: primary.name,
          type: 'line',
          connectNulls,
          smooth: Boolean(primary.smooth),
          symbol: profile.symbolShape,
          symbolSize: profile.symbolSize,
          lineStyle: { color, width: profile.lineWidth },
          itemStyle: { color },
          areaStyle:
            profile.areaAlphaTop > 0
              ? {
                  color: {
                    type: 'linear',
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: rgba(color, profile.areaAlphaTop) },
                      { offset: 1, color: rgba(color, profile.areaAlphaBottom) },
                    ],
                  },
                }
              : undefined,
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
        ...extraSeries,
      ],
    }
  }

  // C02: Gradient Area Trend + Dynamic Peak/Min MarkPoint Badges
  if (kind === 'C02') {
    const primary = input.series?.[0] ?? { name: '蓄量趋势', data: [] }
    const color = primary.color ?? PALETTE[0]
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationEasing: 'cubicOut',
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      grid: { left: 48, right: 18, top: 44, bottom: 26 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: profile.axisLabelColor, fontSize: 11, fontFamily: profile.axisFontFamily },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? primary.unit ?? '',
        nameGap: 8,
        nameTextStyle: { color: profile.axisLabelColor, fontSize: 11 },
        axisLine: { show: showSciAxisLine, lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: profile.axisLabelColor, fontSize: 11, fontFamily: profile.axisFontFamily },
      },
      series: [
        {
          name: primary.name,
          type: 'line',
          connectNulls,
          smooth: primary.smooth ?? (profile.theme === 'industrial-hud'),
          symbol: profile.symbolShape,
          symbolSize: profile.symbolSize,
          lineStyle: {
            color,
            width: profile.lineWidth,
            shadowColor: profile.showLivePulse ? rgba(color, 0.35) : 'transparent',
            shadowBlur: profile.showLivePulse ? 8 : 0,
          },
          itemStyle: { color },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: rgba(color, Math.min(0.42, profile.areaAlphaTop + 0.1)) },
                { offset: 0.65, color: rgba(PALETTE[3] ?? C.primary, profile.areaAlphaTop * 0.45) },
                { offset: 1, color: rgba(color, profile.areaAlphaBottom) },
              ],
            },
          },
          markPoint: {
            symbol: 'pin',
            symbolSize: 34,
            label: { color: tokens.mode === 'light' ? '#FFFFFF' : '#061322', fontSize: 10, fontWeight: 700 },
            data: [
              { type: 'max', name: '峰值', itemStyle: { color: PALETTE[0] } },
              { type: 'min', name: '谷值', itemStyle: { color: PALETTE[1] ?? C.warning } },
            ],
          },
          data: [...primary.data],
        },
      ],
    }
  }

  // C03: Multi-Series Dual-Axis Comparison Line
  if (kind === 'C03') {
    const seriesList = input.series ?? []
    const hasSecondary = Boolean(input.secondaryUnit) || seriesList.some((s) => s.yAxisIndex === 1)
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      color: PALETTE,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      legend: {
        top: 2,
        left: 8,
        itemWidth: 12,
        itemHeight: 3,
        textStyle: { color: C.muted, fontSize: 11 },
      },
      grid: { left: 48, right: hasSecondary ? 48 : 16, top: 50, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: hasSecondary
        ? [
            {
              type: 'value',
              name: input.unit ?? '',
              nameGap: 8,
              nameTextStyle: { color: C.muted, fontSize: 10.5 },
              splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
              axisLabel: { color: C.muted, fontSize: 11 },
            },
            {
              type: 'value',
              name: input.secondaryUnit ?? '',
              nameGap: 8,
              nameTextStyle: { color: C.muted, fontSize: 10.5 },
              splitLine: { show: false },
              axisLabel: { color: C.muted, fontSize: 11 },
            },
          ]
        : {
            type: 'value',
            name: input.unit ?? '',
            nameGap: 8,
            nameTextStyle: { color: C.muted, fontSize: 10.5 },
            splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
            axisLabel: { color: C.muted, fontSize: 11 },
          },
      series: seriesList.map((s, idx) => ({
        name: s.name,
        type: 'line',
        yAxisIndex: hasSecondary ? (s.yAxisIndex ?? 0) : 0,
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

  // C04: Grouped Rectilinear Industrial Gradient Bars with Staggered Entry
  if (kind === 'C04') {
    const seriesList = input.series ?? []
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      color: PALETTE,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      legend:
        seriesList.length > 1
          ? { top: 2, left: 8, itemWidth: 10, itemHeight: 10, textStyle: { color: C.muted, fontSize: 11 } }
          : undefined,
      grid: { left: 46, right: 16, top: seriesList.length > 1 ? 50 : 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '',
        nameGap: 8,
        nameTextStyle: { color: C.muted, fontSize: 10.5 },
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      series: seriesList.map((s, idx) => {
        const baseColor = s.color ?? PALETTE[idx % PALETTE.length]
        return {
          name: s.name,
          type: 'bar',
          barMaxWidth: 20,
          showBackground: seriesList.length === 1,
          backgroundStyle: { color: trackBg },
          animationDelay: reducedMotion ? 0 : (dataIdx: number) => dataIdx * 45 + idx * 80,
          itemStyle: {
            borderRadius: 0,
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: baseColor },
                { offset: 1, color: rgba(baseColor, 0.28) },
              ],
            },
          },
          data: [...s.data],
        }
      }),
    }
  }

  // C05: Segmented Industrial Donut with Centered Readout
  if (kind === 'C05') {
    const slices = input.slices ?? []
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      color: slices.map((s, i) => s.color ?? PALETTE[i % PALETTE.length]),
      tooltip: createBaseTooltip(tokens, 'item', profile),
      legend: {
        orient: 'vertical',
        right: 10,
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
              textStyle: { color: C.text, fontSize: 19, fontWeight: 700 },
              subtextStyle: { color: C.muted, fontSize: 11 },
            }
          : undefined,
      series: [
        {
          type: 'pie',
          radius: ['56%', '76%'],
          center: ['35%', '52%'],
          padAngle: 2,
          avoidLabelOverlap: true,
          label: { show: false },
          emphasis: { scale: true, scaleSize: 5 },
          itemStyle: {
            borderColor: C.panel,
            borderWidth: 1.5,
          },
          data: slices.map((s) => ({ name: s.name, value: s.value })),
        },
      ],
    }
  }

  // C06: Industrial Segmented Gauge — FIXED outer tick/label clearance (zero arc overlap)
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
          splitNumber: 5,
          radius: '66%',
          center: ['50%', '58%'],
          progress: {
            show: true,
            width: 8,
            itemStyle: {
              color: PALETTE[0],
              shadowColor: profile.showLivePulse ? rgba(PALETTE[0], 0.45) : 'transparent',
              shadowBlur: profile.showLivePulse ? 6 : 0,
            },
          },
          axisLine: {
            lineStyle: {
              width: 8,
              color: [
                [0.65, isLight ? 'rgba(21, 128, 61, 0.2)' : 'rgba(34, 197, 94, 0.24)'],
                [0.85, isLight ? 'rgba(180, 83, 9, 0.22)' : 'rgba(245, 158, 11, 0.26)'],
                [1, isLight ? 'rgba(220, 38, 38, 0.24)' : 'rgba(239, 68, 68, 0.3)'],
              ],
            },
          },
          pointer: {
            show: true,
            length: '54%',
            width: 3,
            itemStyle: { color: C.highlight },
          },
          anchor: {
            show: true,
            showAbove: true,
            size: 6,
            itemStyle: {
              color: C.panel,
              borderColor: C.accent,
              borderWidth: 2,
            },
          },
          axisTick: {
            distance: -11,
            length: 4,
            splitNumber: 4,
            lineStyle: { color: C.structure, width: 1 },
          },
          splitLine: {
            distance: -13,
            length: 7,
            lineStyle: { color: C.muted, width: 1.2 },
          },
          axisLabel: {
            distance: -24,
            color: C.muted,
            fontSize: 10,
          },
          title: {
            offsetCenter: [0, '66%'],
            color: C.muted,
            fontSize: 10.5,
          },
          detail: {
            valueAnimation: !reducedMotion,
            offsetCenter: [0, '40%'],
            fontSize: 18,
            fontWeight: 700,
            color: C.text,
            formatter: `{value} ${unit}`,
          },
          data: [{ value: val, name: input.gaugeLabel ?? '' }],
        },
      ],
    }
  }

  // C07: Horizontal Ranking / Progress Bar with Background Track
  if (kind === 'C07') {
    const primary = input.series?.[0] ?? { name: '排名指标', data: [] }
    const color = primary.color ?? C.accent
    const unit = input.unit ?? ''
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      grid: { left: 78, right: 48, top: 24, bottom: 16 },
      xAxis: {
        type: 'value',
        show: false,
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: [...(input.categories ?? [])],
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: C.text, fontSize: 11.5 },
      },
      series: [
        {
          name: primary.name,
          type: 'bar',
          barWidth: 10,
          showBackground: true,
          backgroundStyle: { color: trackBg },
          animationDelay: reducedMotion ? 0 : (idx: number) => idx * 55,
          itemStyle: {
            borderRadius: 0,
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: C.primary },
                { offset: 1, color },
              ],
            },
          },
          label: {
            show: true,
            position: 'right',
            color: C.highlight,
            fontSize: 11,
            formatter: unit ? `{c}${unit}` : '{c}',
          },
          data: [...primary.data],
        },
      ],
    }
  }

  // C08: Chrome-Free Sparkline
  if (kind === 'C08') {
    const vals = input.sparklineValues ?? []
    const color = input.sparklineColor ?? C.accent
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      grid: { left: 3, right: 3, top: 6, bottom: 3 },
      xAxis: {
        type: 'category',
        show: false,
        data: vals.map((_, i) => String(i)),
      },
      yAxis: {
        type: 'value',
        show: false,
        scale: true,
        boundaryGap: ['8%', '24%'],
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
                { offset: 0, color: rgba(color, 0.34) },
                { offset: 1, color: rgba(color, 0) },
              ],
            },
          },
          data: [...vals],
        },
      ],
    }
  }

  // C09: Time-Slot Intensity Heatmap Matrix
  if (kind === 'C09') {
    const xCats = [...(input.categories ?? ['00h', '04h', '08h', '12h', '16h', '20h'])]
    const yCats = [...(input.yCategories ?? ['测点 A', '测点 B', '测点 C', '测点 D'])]
    const cells = input.heatmapData ?? []
    const maxVal = Math.max(10, ...cells.map((c) => c[2]))
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: {
        ...createBaseTooltip(tokens, 'item', profile),
        formatter: (p: { value?: [number, number, number] }) => {
          const [xi, yi, v] = p.value ?? [0, 0, 0]
          return `${yCats[yi] ?? ''} · ${xCats[xi] ?? ''}<br/>强度值：<b>${v}</b> ${input.unit ?? ''}`
        },
      },
      grid: { left: 54, right: 14, top: 28, bottom: 56 },
      xAxis: {
        type: 'category',
        data: xCats,
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 10.5 },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category',
        data: yCats,
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 10.5 },
      },
      visualMap: {
        min: 0,
        max: maxVal,
        orient: 'horizontal',
        left: 'center',
        bottom: 2,
        itemWidth: 8,
        itemHeight: 76,
        text: ['高', '低'],
        textStyle: { color: C.muted, fontSize: 10 },
        inRange: {
          color: isLight
            ? ['#E0F2FE', '#38BDF8', '#0284C7', '#F59E0B']
            : [rgba(C.panel, 0.9), rgba(C.primary, 0.55), C.accent, C.warning],
        },
      },
      series: [
        {
          name: '时段强度',
          type: 'heatmap',
          data: cells.map((c) => [...c]),
          itemStyle: {
            borderColor: C.canvas,
            borderWidth: 2,
          },
          emphasis: {
            itemStyle: {
              borderColor: C.text,
              borderWidth: 1.5,
            },
          },
        },
      ],
    }
  }

  // C10: Inverted Rainfall Bars + Runoff Process Curve (Classic Hydrology Combo)
  if (kind === 'C10') {
    const rainSeries = input.series?.[0] ?? { name: '降雨量', data: [] }
    const flowSeries = input.series?.[1] ?? { name: '入库径流', data: [] }
    const rainVals = rainSeries.data.filter((v): v is number => typeof v === 'number')
    const flowVals = flowSeries.data.filter((v): v is number => typeof v === 'number')
    const rainMax = Math.ceil((Math.max(10, ...rainVals) * 2.4) / 10) * 10
    const flowMax = Math.ceil((Math.max(100, ...flowVals) * 1.45) / 50) * 50

    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      legend: {
        top: 2,
        left: 8,
        itemWidth: 11,
        itemHeight: 8,
        textStyle: { color: C.muted, fontSize: 11 },
      },
      grid: { left: 48, right: 46, top: 50, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: profile.axisLabelColor, fontSize: 11, fontFamily: profile.axisFontFamily },
      },
      yAxis: [
        {
          type: 'value',
          name: input.unit ?? 'm³/s',
          nameGap: 8,
          min: 0,
          max: flowMax,
          axisLine: { show: true, lineStyle: { color: profile.axisLineColor } },
          axisTick: axisTickCfg,
          nameTextStyle: { color: profile.axisLabelColor, fontSize: 10.5 },
          splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
          axisLabel: { color: profile.axisLabelColor, fontSize: 10.5, fontFamily: profile.axisFontFamily },
        },
        {
          type: 'value',
          name: input.secondaryUnit ?? 'mm',
          nameGap: 8,
          inverse: true,
          min: 0,
          max: rainMax,
          nameLocation: 'start',
          axisLine: { show: true, lineStyle: { color: profile.axisLineColor } },
          axisTick: axisTickCfg,
          nameTextStyle: { color: profile.axisLabelColor, fontSize: 10.5 },
          splitLine: { show: false },
          axisLabel: { color: profile.axisLabelColor, fontSize: 10.5, fontFamily: profile.axisFontFamily },
        },
      ],
      series: [
        {
          name: rainSeries.name,
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 16,
          itemStyle: {
            color: rainSeries.color ?? rgba(PALETTE[3] ?? C.primary, 0.85),
            borderRadius: 0,
          },
          data: [...rainSeries.data],
        },
        {
          name: flowSeries.name,
          type: 'line',
          yAxisIndex: 0,
          connectNulls,
          smooth: profile.theme === 'industrial-hud',
          symbol: profile.symbolShape,
          symbolSize: profile.symbolSize,
          lineStyle: { color: flowSeries.color ?? PALETTE[0], width: profile.lineWidth },
          itemStyle: { color: flowSeries.color ?? PALETTE[0] },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: rgba(flowSeries.color ?? PALETTE[0], profile.areaAlphaTop) },
                { offset: 1, color: rgba(flowSeries.color ?? PALETTE[0], profile.areaAlphaBottom) },
              ],
            },
          },
          data: [...flowSeries.data],
        },
      ],
    }
  }

  // C11: Stacked Category Bars
  if (kind === 'C11') {
    const seriesList = input.series ?? []
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      color: PALETTE,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      legend: {
        top: 2,
        left: 8,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: C.muted, fontSize: 11 },
      },
      grid: { left: 46, right: 16, top: 50, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '',
        nameGap: 8,
        nameTextStyle: { color: C.muted, fontSize: 10.5 },
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      series: seriesList.map((s, idx) => ({
        name: s.name,
        type: 'bar',
        stack: 'total',
        barMaxWidth: 24,
        emphasis: { focus: 'series' },
        itemStyle: {
          color: s.color ?? PALETTE[idx % PALETTE.length],
          borderColor: C.panel,
          borderWidth: 1,
        },
        data: [...s.data],
      })),
    }
  }

  // C12: Threshold Zone Band Monitoring (markArea safe/watch/alert bands)
  if (kind === 'C12') {
    const primary = input.series?.[0] ?? { name: '监测值', data: [] }
    const color = primary.color ?? C.accent
    const bands = input.bands ?? [
      { from: 0, to: 60, label: '正常区', color: 'rgba(34, 197, 94, 0.10)' },
      { from: 60, to: 80, label: '关注区', color: 'rgba(245, 158, 11, 0.12)' },
      { from: 80, to: 100, label: '警戒区', color: 'rgba(239, 68, 68, 0.14)' },
    ]
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      grid: { left: 46, right: 16, top: 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '',
        min: bands[0]?.from ?? 0,
        max: bands[bands.length - 1]?.to ?? 100,
        nameTextStyle: { color: C.muted, fontSize: 11 },
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      series: [
        {
          name: primary.name,
          type: 'line',
          connectNulls,
          symbol: 'diamond',
          symbolSize: 6,
          lineStyle: { color, width: 2.2 },
          itemStyle: { color },
          markArea: {
            silent: true,
            label: {
              position: 'insideRight',
              color: C.muted,
              fontSize: 10,
            },
            data: bands.map((b) => [
              { yAxis: b.from, name: b.label, itemStyle: { color: b.color } },
              { yAxis: b.to },
            ]),
          },
          data: [...primary.data],
        },
      ],
    }
  }

  // C13: Bivariate Scatter + Dynamic Ripple EffectScatter
  if (kind === 'C13') {
    const points = input.scatterData ?? []
    const highlights = input.scatterHighlights ?? []
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: {
        ...createBaseTooltip(tokens, 'item', profile),
        formatter: (p: { value?: [number, number, string?] }) => {
          const [x, y, tag] = p.value ?? [0, 0]
          return `${tag ? `<b>${tag}</b><br/>` : ''}X: ${x} ${input.xUnit ?? ''}<br/>Y: ${y} ${input.unit ?? ''}`
        },
      },
      grid: { left: 46, right: 20, top: 30, bottom: 26 },
      xAxis: {
        type: 'value',
        name: input.xUnit ?? '',
        nameGap: 4,
        nameTextStyle: { color: C.muted, fontSize: 10.5 },
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLine: { lineStyle: { color: C.structure } },
        axisLabel: { color: C.muted, fontSize: 10.5 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '',
        nameTextStyle: { color: C.muted, fontSize: 10.5 },
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: C.muted, fontSize: 10.5 },
      },
      series: [
        {
          name: '常规样本',
          type: 'scatter',
          symbolSize: 8,
          itemStyle: {
            color: rgba(C.accent, 0.8),
            borderColor: C.text,
            borderWidth: 1,
          },
          data: points.map((p) => [...p]),
        },
        {
          name: '重点监测',
          type: reducedMotion || !profile.showLivePulse ? 'scatter' : 'effectScatter',
          symbolSize: 10,
          rippleEffect:
            reducedMotion || !profile.showLivePulse
              ? undefined
              : { brushType: 'stroke', scale: 3.2, period: 3.6 },
          itemStyle: { color: PALETTE[1] ?? C.warning },
          data: highlights.map((p) => [...p]),
        },
      ],
    }
  }

  // C14: Step-Line Discrete Equipment / Gate State Timeline
  if (kind === 'C14') {
    const primary = input.series?.[0] ?? { name: '工况档位', data: [] }
    const color = primary.color ?? C.accent
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      grid: { left: 46, right: 16, top: 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '%',
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      series: [
        {
          name: primary.name,
          type: 'line',
          step: 'end',
          connectNulls: false,
          symbol: 'rect',
          symbolSize: 5,
          lineStyle: { color, width: 2.2 },
          itemStyle: { color },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: rgba(color, 0.28) },
                { offset: 1, color: rgba(color, 0.02) },
              ],
            },
          },
          data: [...primary.data],
        },
      ],
    }
  }

  // C15: Industrial Segmented LED Equalizer PictorialBar
  if (kind === 'C15') {
    const primary = input.series?.[0] ?? { name: '通道负载', data: [] }
    const color = primary.color ?? C.accent
    const numericMax = Math.max(100, ...primary.data.filter((v): v is number => typeof v === 'number'))
    const bgArray = (input.categories ?? []).map(() => numericMax)
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      grid: { left: 46, right: 16, top: 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '%',
        max: numericMax,
        nameTextStyle: { color: C.muted, fontSize: 11 },
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: C.muted, fontSize: 11 },
      },
      series: [
        {
          name: '背景光栅',
          type: 'pictorialBar',
          silent: true,
          z: 1,
          symbol: 'rect',
          symbolRepeat: true,
          symbolSize: [20, 4],
          symbolMargin: 2,
          symbolClip: true,
          itemStyle: { color: trackBg },
          data: bgArray,
        },
        {
          name: primary.name,
          type: 'pictorialBar',
          z: 2,
          symbol: 'rect',
          symbolRepeat: true,
          symbolSize: [20, 4],
          symbolMargin: 2,
          symbolClip: true,
          animationDelay: reducedMotion ? 0 : (idx: number) => idx * 50,
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 1,
              x2: 0,
              y2: 0,
              colorStops: [
                { offset: 0, color: C.primary },
                { offset: 0.72, color },
                { offset: 1, color: C.warning },
              ],
            },
          },
          data: [...primary.data],
        },
      ],
    }
  }

  // C16: Long Time-Series Interactive DataZoom Window
  if (kind === 'C16') {
    const primary = input.series?.[0] ?? { name: '长序列监测', data: [] }
    const color = primary.color ?? C.accent
    return {
      backgroundColor: 'transparent',
      animationDuration: animDuration,
      animationDurationUpdate: animUpdate,
      tooltip: createBaseTooltip(tokens, 'axis', profile),
      grid: { left: 46, right: 16, top: 32, bottom: 52 },
      xAxis: {
        type: 'category',
        data: [...(input.categories ?? [])],
        axisLine: { lineStyle: { color: profile.axisLineColor } },
        axisTick: axisTickCfg,
        axisLabel: { color: C.muted, fontSize: 10.5 },
      },
      yAxis: {
        type: 'value',
        name: input.unit ?? '',
        nameGap: 8,
        nameTextStyle: { color: C.muted, fontSize: 11 },
        splitLine: { lineStyle: { color: splitLineColor, type: splitLineType } },
        axisLabel: { color: C.muted, fontSize: 10.5 },
      },
      dataZoom: [
        { type: 'inside', start: 15, end: 85 },
        {
          type: 'slider',
          height: 16,
          bottom: 8,
          start: 15,
          end: 85,
          borderColor: C.structure,
          backgroundColor: rgba(C.canvas, 0.55),
          fillerColor: rgba(color, 0.18),
          handleStyle: { color, borderColor: color },
          dataBackground: {
            lineStyle: { color: rgba(color, 0.55) },
            areaStyle: { color: rgba(color, 0.14) },
          },
          textStyle: { color: C.muted, fontSize: 10 },
        },
      ],
      series: [
        {
          name: primary.name,
          type: 'line',
          connectNulls,
          smooth: false,
          showSymbol: false,
          lineStyle: { color, width: 1.8 },
          itemStyle: { color },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: rgba(color, 0.24) },
                { offset: 1, color: rgba(color, 0.01) },
              ],
            },
          },
          data: [...primary.data],
        },
      ],
    }
  }

  return {}
}
