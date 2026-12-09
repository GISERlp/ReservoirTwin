/**
 * TwinUI Design Tokens & Reactive Multi-Theme Registry
 * Supports 5 curated presets (Industrial Cyan, Emerald Hydro, Tactical Amber, Dark Glass, Light Glass)
 * plus single-accent auto-derivation so ordinary users can restyle the entire HUD effortlessly.
 * Strict TwinUI boundary: zero business/domain/engine imports.
 */

import { SCIENTIFIC_PRO_BLUE_TOKENS, scientificProTokensToCssVars } from './scientific-pro.tokens'

export type TwinStyleFamily = 'industrial-hud' | 'scientific-pro'
export type TwinDensity = 'comfortable' | 'compact'

export type TwinThemeName =
  | 'industrial-hud'
  | 'emerald-hydro'
  | 'tactical-amber'
  | 'dark-glass'
  | 'light-glass'
  | 'scientific-pro-blue'

export type TwinPanelVariant = 'standard' | 'highlight' | 'structural' | 'overlay'
export type TwinStatusKind = 'normal' | 'warning' | 'danger' | 'offline' | 'unknown' | 'demo'
export type TwinGeometryPreset = 'chamfer-lg' | 'chamfer-sm' | 'sharp' | 'soft-glass'

export interface TwinDesignTokens {
  theme: TwinThemeName
  family: TwinStyleFamily
  label: string
  description: string
  mode: 'dark' | 'light'
  colors: {
    canvas: string
    background: string
    panel: string
    panelElevated: string
    structure: string
    borderSubtle: string
    borderStrong: string
    accent: string
    primary: string
    highlight: string
    text: string
    muted: string
    success: string
    warning: string
    danger: string
    offline: string
  }
  geometry: {
    radiusPx: number
    cutCornerPx: number
    borderPx: number
    panelOpacity: number
    headerPx: number
    sidebarMinPx: number
    sidebarMaxPx: number
    gapPx: number
  }
  spacingPx: readonly number[]
  typographyPx: {
    caption: number
    body: number
    panelTitle: number
    headerTitle: number
    metric: number
  }
  motionMs: {
    hover: number
    panel: number
    mode: number
    number: number
    entrance: number
    sceneOverlay: number
    camera: number
  }
  reducedMotion: {
    respectSystem: boolean
    disableDecorativeLoops: boolean
  }
}

const SHARED_SPACING = [4, 8, 12, 16, 24, 32] as const
const SHARED_TYPOGRAPHY = {
  caption: 12,
  body: 14,
  panelTitle: 17,
  headerTitle: 26,
  metric: 28,
} as const
const SHARED_MOTION = {
  hover: 150,
  panel: 240,
  mode: 200,
  number: 350,
  entrance: 400,
  sceneOverlay: 500,
  camera: 1500,
} as const
const SHARED_REDUCED = {
  respectSystem: true,
  disableDecorativeLoops: true,
} as const

export const INDUSTRIAL_HUD_TOKENS: Readonly<TwinDesignTokens> = Object.freeze({
  theme: 'industrial-hud',
  family: 'industrial-hud',
  label: '工业科技青（默认）',
  description: 'H01–H05 默认基准：深空蓝灰 + 科技青高亮 + 硬朗斜切角。',
  mode: 'dark',
  colors: {
    canvas: '#0B1220',
    background: '#0F1A2B',
    panel: '#1B2738',
    panelElevated: '#213147',
    structure: '#2A3A4F',
    borderSubtle: 'rgba(110, 200, 255, 0.24)',
    borderStrong: 'rgba(0, 216, 255, 0.68)',
    accent: '#00D8FF',
    primary: '#1BA7FF',
    highlight: '#6EC8FF',
    text: '#E7F2FA',
    muted: '#AABBC9',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
    offline: '#8492A6',
  },
  geometry: {
    radiusPx: 0,
    cutCornerPx: 10,
    borderPx: 1,
    panelOpacity: 0.9,
    headerPx: 68,
    sidebarMinPx: 320,
    sidebarMaxPx: 360,
    gapPx: 12,
  },
  spacingPx: SHARED_SPACING,
  typographyPx: SHARED_TYPOGRAPHY,
  motionMs: SHARED_MOTION,
  reducedMotion: SHARED_REDUCED,
})

export const TWIN_THEME_PRESETS: Record<TwinThemeName, Readonly<TwinDesignTokens>> = Object.freeze({
  'industrial-hud': INDUSTRIAL_HUD_TOKENS,
  'emerald-hydro': Object.freeze({
    ...INDUSTRIAL_HUD_TOKENS,
    theme: 'emerald-hydro',
    label: '生态碧青（水文/湿地）',
    description: '深松青底色 + 翡翠青主高亮，适合流域生态与水资源孪生场景。',
    mode: 'dark',
    colors: {
      canvas: '#071416',
      background: '#0B1E21',
      panel: '#122B30',
      panelElevated: '#18373D',
      structure: '#244A52',
      borderSubtle: 'rgba(94, 234, 212, 0.24)',
      borderStrong: 'rgba(16, 229, 178, 0.68)',
      accent: '#10E5B2',
      primary: '#06B6D4',
      highlight: '#5EEAD4',
      text: '#E6F7F5',
      muted: '#9EC2BE',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      offline: '#7D9694',
    },
  }),
  'tactical-amber': Object.freeze({
    ...INDUSTRIAL_HUD_TOKENS,
    theme: 'tactical-amber',
    label: '战术琥珀（重装指挥）',
    description: '深曜石钢灰 + 装备琥珀金高亮，适合防汛值守与高辨识调度控制台。',
    mode: 'dark',
    colors: {
      canvas: '#0E1117',
      background: '#151A22',
      panel: '#1E2530',
      panelElevated: '#262F3D',
      structure: '#364152',
      borderSubtle: 'rgba(251, 191, 36, 0.24)',
      borderStrong: 'rgba(245, 158, 11, 0.72)',
      accent: '#F59E0B',
      primary: '#EA8C00',
      highlight: '#FCD34D',
      text: '#F5F3EE',
      muted: '#B5BAC4',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      offline: '#8A93A2',
    },
  }),
  'dark-glass': Object.freeze({
    ...INDUSTRIAL_HUD_TOKENS,
    theme: 'dark-glass',
    label: '深色沉浸（R04 弱边框）',
    description: '低干扰石墨深灰 + 冰蓝克制高亮，减少装饰干扰以突出三维实景。',
    mode: 'dark',
    colors: {
      canvas: '#090D14',
      background: '#111824',
      panel: '#161F2E',
      panelElevated: '#1D293B',
      structure: '#2B394F',
      borderSubtle: 'rgba(148, 163, 184, 0.24)',
      borderStrong: 'rgba(96, 165, 250, 0.62)',
      accent: '#60A5FA',
      primary: '#3B82F6',
      highlight: '#93C5FD',
      text: '#F1F5F9',
      muted: '#94A3B8',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      offline: '#64748B',
    },
    geometry: {
      ...INDUSTRIAL_HUD_TOKENS.geometry,
      radiusPx: 2,
      cutCornerPx: 6,
      panelOpacity: 0.82,
    },
  }),
  'light-glass': Object.freeze({
    ...INDUSTRIAL_HUD_TOKENS,
    theme: 'light-glass',
    label: '浅色实景（R01 科研白）',
    description: '高对比浅雾白卡片 + 工程深蓝主色，适合强光展厅或日间实景地图。',
    mode: 'light',
    colors: {
      canvas: '#E2E8F0',
      background: '#F1F5F9',
      panel: '#FFFFFF',
      panelElevated: '#F8FAFC',
      structure: '#CBD5E1',
      borderSubtle: 'rgba(15, 23, 42, 0.14)',
      borderStrong: 'rgba(2, 132, 199, 0.68)',
      accent: '#0284C7',
      primary: '#0369A1',
      highlight: '#0284C7',
      text: '#0F172A',
      muted: '#475569',
      success: '#15803D',
      warning: '#B45309',
      danger: '#DC2626',
      offline: '#64748B',
    },
    geometry: {
      ...INDUSTRIAL_HUD_TOKENS.geometry,
      radiusPx: 4,
      cutCornerPx: 6,
      panelOpacity: 0.94,
    },
  }),
  'scientific-pro-blue': SCIENTIFIC_PRO_BLUE_TOKENS,
})

/** Pure Industrial HUD dark presets (excludes legacy light-glass). */
export const TWIN_INDUSTRIAL_THEME_LIST: readonly Readonly<TwinDesignTokens>[] = [
  TWIN_THEME_PRESETS['industrial-hud'],
  TWIN_THEME_PRESETS['emerald-hydro'],
  TWIN_THEME_PRESETS['tactical-amber'],
  TWIN_THEME_PRESETS['dark-glass'],
]

/** Legacy 5 Industrial HUD family presets (preserved intact for backward compatibility). */
export const TWIN_THEME_LIST: readonly Readonly<TwinDesignTokens>[] = [
  ...TWIN_INDUSTRIAL_THEME_LIST,
  TWIN_THEME_PRESETS['light-glass'],
]

/** Scientific Pro light design family presets (P1.2A candidate). */
export const TWIN_SCIENTIFIC_THEME_LIST: readonly Readonly<TwinDesignTokens>[] = [
  TWIN_THEME_PRESETS['scientific-pro-blue'],
]

/** All registered presets across both families. */
export const TWIN_ALL_THEME_LIST: readonly Readonly<TwinDesignTokens>[] = [
  ...TWIN_THEME_LIST,
  ...TWIN_SCIENTIFIC_THEME_LIST,
]

export const TWIN_ACCENT_SWATCHES = [
  { id: 'cyan', label: '科技青', hex: '#00D8FF' },
  { id: 'blue', label: '工程蓝', hex: '#38BDF8' },
  { id: 'emerald', label: '生态青', hex: '#10E5B2' },
  { id: 'amber', label: '战术琥珀', hex: '#F59E0B' },
  { id: 'indigo', label: '深空靛', hex: '#818CF8' },
  { id: 'coral', label: '警戒红橙', hex: '#FB7185' },
] as const

export const TWIN_GEOMETRY_PRESETS: Record<
  TwinGeometryPreset,
  { label: string; cutCornerPx: number; radiusPx: number }
> = {
  'chamfer-lg': { label: '硬朗斜切 (10px)', cutCornerPx: 10, radiusPx: 0 },
  'chamfer-sm': { label: '微斜切 (6px)', cutCornerPx: 6, radiusPx: 0 },
  sharp: { label: '极简直角 (0px)', cutCornerPx: 0, radiusPx: 0 },
  'soft-glass': { label: '轻圆角玻璃 (4px)', cutCornerPx: 0, radiusPx: 4 },
}

export function hexToRgbTriplet(hex: string): string | null {
  const clean = hex.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return `${r}, ${g}, ${b}`
}

export function tokensToCssVars(tokens: TwinDesignTokens = INDUSTRIAL_HUD_TOKENS): Record<string, string> {
  if (tokens.family === 'scientific-pro') {
    return scientificProTokensToCssVars(tokens)
  }

  const panelRgb = hexToRgbTriplet(tokens.colors.panel) ?? '27, 39, 56'
  const bgRgb = hexToRgbTriplet(tokens.colors.background) ?? '15, 26, 43'
  const canvasRgb = hexToRgbTriplet(tokens.colors.canvas) ?? '11, 18, 32'
  const accentRgb = hexToRgbTriplet(tokens.colors.accent) ?? '0, 216, 255'
  const highlightRgb = hexToRgbTriplet(tokens.colors.highlight) ?? '110, 200, 255'
  const structureRgb = hexToRgbTriplet(tokens.colors.structure) ?? '42, 58, 79'

  return {
    '--twin-color-canvas': tokens.colors.canvas,
    '--twin-color-canvas-rgb': canvasRgb,
    '--twin-color-bg': tokens.colors.background,
    '--twin-color-bg-rgb': bgRgb,
    '--twin-color-panel': tokens.colors.panel,
    '--twin-color-panel-rgb': panelRgb,
    '--twin-color-panel-elevated': tokens.colors.panelElevated,
    '--twin-color-structure': tokens.colors.structure,
    '--twin-color-structure-rgb': structureRgb,
    '--twin-color-border-subtle': tokens.colors.borderSubtle,
    '--twin-color-border-strong': tokens.colors.borderStrong,
    '--twin-color-accent': tokens.colors.accent,
    '--twin-color-accent-rgb': accentRgb,
    '--twin-color-primary': tokens.colors.primary,
    '--twin-color-highlight': tokens.colors.highlight,
    '--twin-color-highlight-rgb': highlightRgb,
    '--twin-color-accent-soft': `rgba(${accentRgb}, 0.13)`,
    '--twin-color-accent-glow': `rgba(${accentRgb}, 0.34)`,
    '--twin-color-on-accent': tokens.mode === 'light' ? '#FFFFFF' : '#061322',
    '--twin-color-text': tokens.colors.text,
    '--twin-color-muted': tokens.colors.muted,
    '--twin-color-success': tokens.colors.success,
    '--twin-color-warning': tokens.colors.warning,
    '--twin-color-danger': tokens.colors.danger,
    '--twin-color-offline': tokens.colors.offline,
    '--twin-radius': `${tokens.geometry.radiusPx}px`,
    '--twin-cut-corner': `${tokens.geometry.cutCornerPx}px`,
    '--twin-border-width': `${tokens.geometry.borderPx}px`,
    '--twin-panel-opacity': String(tokens.geometry.panelOpacity),
    '--twin-header-height': `${tokens.geometry.headerPx}px`,
    '--twin-sidebar-min': `${tokens.geometry.sidebarMinPx}px`,
    '--twin-sidebar-max': `${tokens.geometry.sidebarMaxPx}px`,
    '--twin-gap': `${tokens.geometry.gapPx}px`,
    '--twin-font-size-caption': `${tokens.typographyPx.caption}px`,
    '--twin-font-size-body': `${tokens.typographyPx.body}px`,
    '--twin-font-size-panel-title': `${tokens.typographyPx.panelTitle}px`,
    '--twin-font-size-header-title': `${tokens.typographyPx.headerTitle}px`,
    '--twin-font-size-metric': `${tokens.typographyPx.metric}px`,
    '--twin-motion-hover': `${tokens.motionMs.hover}ms`,
    '--twin-motion-panel': `${tokens.motionMs.panel}ms`,
    '--twin-motion-mode': `${tokens.motionMs.mode}ms`,
    '--twin-motion-number': `${tokens.motionMs.number}ms`,
    '--twin-motion-entrance': `${tokens.motionMs.entrance}ms`,
    '--twin-motion-scene': `${tokens.motionMs.sceneOverlay}ms`,
    '--el-color-primary': tokens.colors.accent,
    '--el-bg-color': tokens.colors.background,
    '--el-bg-color-overlay': tokens.colors.panel,
    '--el-text-color-primary': tokens.colors.text,
    '--el-text-color-secondary': tokens.colors.muted,
    '--el-border-color': tokens.colors.structure,
  }
}
