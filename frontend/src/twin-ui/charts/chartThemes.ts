import { INDUSTRIAL_HUD_TOKENS, hexToRgbTriplet, type TwinDesignTokens } from '../themes/tokens'
import { SCIENTIFIC_PRO_CHART_PALETTE } from '../themes/scientific-pro.tokens'
import { ALL_THEMES_LABEL, type TwinStyleRegistryItem, type TwinStyleReviewStatus } from '../registry/styleRegistry'

export type TwinChartVisualTheme =
  | 'industrial-hud'
  | 'professional-monitoring'
  | 'scientific-visualization'

export interface TwinChartThemeMeta extends TwinStyleRegistryItem {
  id: TwinChartVisualTheme
  code: 'CT01' | 'CT02' | 'CT03'
}

export const TWIN_CHART_THEMES: readonly TwinChartThemeMeta[] = [
  {
    code: 'CT01',
    id: 'industrial-hud',
    component: 'TwinChart',
    batch: 'UI-07',
    name: 'Industrial HUD（工业科技风）',
    category: '图表视觉方案',
    description: '青蓝主题联动 + 精密虚线网格 + 克制面积渐变 + 末端微脉冲，与工业控制台视觉统一。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'CT02',
    id: 'professional-monitoring',
    component: 'TwinChart',
    batch: 'UI-07',
    name: 'Professional Monitoring（Grafana 监测风）',
    category: '图表视觉方案',
    description: '高辨识实时监测配色 + 清晰细密实线网格 + 等宽读数与明显阈值线，适合长时间值守。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'CT03',
    id: 'scientific-visualization',
    component: 'TwinChart',
    batch: 'UI-07',
    name: 'Scientific Visualization（科研分析风）',
    category: '图表视觉方案',
    description: '色盲友好 Okabe-Ito 科研色板 + 规范闭合坐标轴与内向刻度 + 极低装饰，适合学术与模型分析。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
] as const

export interface ResolvedChartStyleProfile {
  theme: TwinChartVisualTheme
  palette: readonly string[]
  lineWidth: number
  areaAlphaTop: number
  areaAlphaBottom: number
  splitLineColor: string
  splitLineType: 'dashed' | 'solid'
  axisLineColor: string
  axisTickShow: boolean
  axisTickInside: boolean
  axisLabelColor: string
  axisFontFamily: string
  trackBg: string
  tooltipBg: string
  tooltipBorder: string
  showLivePulse: boolean
  barRadius: number
  symbolShape: 'rect' | 'circle' | 'none'
  symbolSize: number
}

function rgba(hex: string, alpha: number, fallback = '0, 216, 255'): string {
  const rgb = hexToRgbTriplet(hex) ?? fallback
  return `rgba(${rgb}, ${alpha})`
}

export function resolveChartStyleProfile(
  chartTheme: TwinChartVisualTheme = 'industrial-hud',
  tokens: TwinDesignTokens = INDUSTRIAL_HUD_TOKENS,
): ResolvedChartStyleProfile {
  const C = tokens.colors
  const isLight = tokens.mode === 'light'
  const isScientificFamily = tokens.family === 'scientific-pro'

  if (isScientificFamily) {
    if (chartTheme === 'professional-monitoring') {
      return {
        theme: 'professional-monitoring',
        palette: SCIENTIFIC_PRO_CHART_PALETTE,
        lineWidth: 1.8,
        areaAlphaTop: 0.1,
        areaAlphaBottom: 0.01,
        splitLineColor: '#E6EBF1',
        splitLineType: 'solid',
        axisLineColor: '#CBD5E1',
        axisTickShow: true,
        axisTickInside: false,
        axisLabelColor: '#5E6B7B',
        axisFontFamily: "system-ui, 'Noto Sans SC', 'Microsoft YaHei', sans-serif",
        trackBg: '#EDF1F6',
        tooltipBg: '#FFFFFF',
        tooltipBorder: '#DDE2E8',
        showLivePulse: false,
        barRadius: 2,
        symbolShape: 'circle',
        symbolSize: 4,
      }
    }
    // Scientific Pro default (SP-C01): calm scientific clarity, zero glow, zero live pulse
    return {
      theme: 'scientific-visualization',
      palette: SCIENTIFIC_PRO_CHART_PALETTE,
      lineWidth: 1.8,
      areaAlphaTop: 0.08,
      areaAlphaBottom: 0,
      splitLineColor: '#EAEEF3',
      splitLineType: 'dashed',
      axisLineColor: '#94A3B8',
      axisTickShow: true,
      axisTickInside: true,
      axisLabelColor: '#465469',
      axisFontFamily: "system-ui, 'Noto Sans SC', 'Microsoft YaHei', sans-serif",
      trackBg: '#EDF1F6',
      tooltipBg: '#FFFFFF',
      tooltipBorder: '#CBD5E1',
      showLivePulse: false,
      barRadius: 2,
      symbolShape: 'circle',
      symbolSize: 5,
    }
  }

  if (chartTheme === 'professional-monitoring') {
    return {
      theme: 'professional-monitoring',
      palette: isLight
        ? ['#0284C7', '#16A34A', '#D97706', '#DC2626', '#7C3AED', '#0891B2']
        : ['#38BDF8', '#4ADE80', '#FBBF24', '#FB7185', '#C084FC', '#2DD4BF'],
      lineWidth: 1.85,
      areaAlphaTop: isLight ? 0.14 : 0.18,
      areaAlphaBottom: 0.01,
      splitLineColor: isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(148, 163, 184, 0.14)',
      splitLineType: 'solid',
      axisLineColor: isLight ? 'rgba(15, 23, 42, 0.24)' : 'rgba(148, 163, 184, 0.28)',
      axisTickShow: true,
      axisTickInside: false,
      axisLabelColor: C.muted,
      axisFontFamily: 'JetBrains Mono, Consolas, Bahnschrift, monospace',
      trackBg: isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(148, 163, 184, 0.14)',
      tooltipBg: isLight ? 'rgba(255, 255, 255, 0.98)' : 'rgba(15, 23, 35, 0.96)',
      tooltipBorder: isLight ? '#94A3B8' : '#3B4A62',
      showLivePulse: false,
      barRadius: 0,
      symbolShape: 'circle',
      symbolSize: 4,
    }
  }

  if (chartTheme === 'scientific-visualization') {
    // Colorblind-safe Okabe-Ito publication palette
    return {
      theme: 'scientific-visualization',
      palette: isLight
        ? ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9']
        : ['#56B4E9', '#E69F00', '#009E73', '#CC79A7', '#F0E442', '#D55E00'],
      lineWidth: 1.65,
      areaAlphaTop: isLight ? 0.08 : 0.1,
      areaAlphaBottom: 0,
      splitLineColor: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(226, 232, 240, 0.11)',
      splitLineType: 'dashed',
      axisLineColor: isLight ? '#334155' : '#94A3B8',
      axisTickShow: true,
      axisTickInside: true,
      axisLabelColor: isLight ? '#1E293B' : '#CBD5E1',
      axisFontFamily: 'Inter, Segoe UI, Microsoft YaHei, sans-serif',
      trackBg: isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(148, 163, 184, 0.1)',
      tooltipBg: isLight ? 'rgba(255, 255, 255, 0.98)' : 'rgba(15, 23, 42, 0.96)',
      tooltipBorder: isLight ? '#475569' : '#64748B',
      showLivePulse: false,
      barRadius: 0,
      symbolShape: 'circle',
      symbolSize: 5,
    }
  }

  // Default: Industrial HUD
  return {
    theme: 'industrial-hud',
    palette: [C.accent, C.warning, C.success, C.primary, C.highlight, '#A855F7'],
    lineWidth: 2.1,
    areaAlphaTop: isLight ? 0.22 : 0.28,
    areaAlphaBottom: 0.02,
    splitLineColor: isLight ? 'rgba(15, 23, 42, 0.11)' : rgba(C.highlight, 0.13, '110, 200, 255'),
    splitLineType: 'dashed',
    axisLineColor: C.structure,
    axisTickShow: false,
    axisTickInside: false,
    axisLabelColor: C.muted,
    axisFontFamily: 'Bahnschrift, Inter, Microsoft YaHei, sans-serif',
    trackBg: isLight ? 'rgba(15, 23, 42, 0.06)' : rgba(C.structure, 0.42, '42, 58, 79'),
    tooltipBg: isLight ? 'rgba(255, 255, 255, 0.96)' : rgba(C.canvas, 0.94, '11, 18, 32'),
    tooltipBorder: C.accent,
    showLivePulse: true,
    barRadius: 0,
    symbolShape: 'rect',
    symbolSize: 5,
  }
}
