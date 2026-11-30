/**
 * UI-01 Large-Screen Layout Presets Registry
 * Strictly distinguishes primary layouts (L01/L02 aligned with A01/A02)
 * from candidate templates (L03-L06 pending user selection/freeze in Studio).
 */

export type TwinLayoutId = 'L01' | 'L02' | 'L03' | 'L04' | 'L05' | 'L06'
export type TwinLayoutStatus = 'primary' | 'candidate'
export type TwinGridPreset = '1x1' | '2x2' | '3x2'

export interface TwinLayoutPresetMeta {
  id: TwinLayoutId
  name: string
  englishName: string
  status: TwinLayoutStatus
  references: readonly string[]
  summary: string
  slots: readonly string[]
}

export const TWIN_LAYOUT_PRESETS: readonly TwinLayoutPresetMeta[] = [
  {
    id: 'L01',
    name: '对称 GIS 悬浮',
    englishName: 'Symmetric GIS Overlay',
    status: 'primary',
    references: ['A01', 'H02'],
    summary: '全屏空间画布 + 等高可独立折叠左右悬浮栏 + 单一底部图层条 + 悬浮地图工具条。',
    slots: ['header', 'scene', 'scene-overlay', 'left', 'right', 'toolbar', 'bottom'],
  },
  {
    id: 'L02',
    name: '单库沉浸双栏',
    englishName: 'Single-Entity Dual Rail',
    status: 'primary',
    references: ['A02', 'H03'],
    summary: '在 L01 基础上增加空间场景切换条与可选历史/仿真时间轴插槽，业务切换不重建布局。',
    slots: ['header', 'scene', 'scene-overlay', 'left', 'right', 'toolbar', 'scene-switcher', 'timeline', 'bottom'],
  },
  {
    id: 'L03',
    name: '单侧轻量 GIS（候选）',
    englishName: 'Single-Rail Light GIS',
    status: 'candidate',
    references: ['R01', 'R04'],
    summary: '仅保留单侧悬浮栏（左/右可切换）与点位信息浮窗，最大化中央三维视野（≥75%）。',
    slots: ['header', 'scene', 'left | right', 'popover', 'toolbar'],
  },
  {
    id: 'L04',
    name: '沉浸场景 + 悬浮视频（候选）',
    englishName: 'Scene + Floating Media',
    status: 'candidate',
    references: ['V06', 'H04'],
    summary: '左侧分组列表 + 中央空间场景 + 可停靠悬浮视频画中画窗 + 右侧详情栏。',
    slots: ['header', 'scene', 'left', 'right', 'video-float', 'bottom'],
  },
  {
    id: 'L05',
    name: '多视频 / 内容网格（候选）',
    englishName: 'Multi-Feed Media Grid',
    status: 'candidate',
    references: ['H04', 'V04'],
    summary: '左侧分组 + 中央可平滑切换 1×1 / 2×2 / 3×2 宫格 + 右侧选中详情 + 可选底部时间轴。',
    slots: ['header', 'left', 'grid', 'right', 'timeline'],
  },
  {
    id: 'L06',
    name: '工业监测网格（候选）',
    englishName: 'Industrial Telemetry Grid',
    status: 'candidate',
    references: ['R05', 'R03'],
    summary: '面向非 GIS 监测分析与数据工作台的自适应工业网格布局（独立滚动、多列伸缩）。',
    slots: ['header', 'telemetry'],
  },
] as const
