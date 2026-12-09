/**
 * TwinUI Scientific Pro Design Language Tokens (v0.1-design-candidate)
 * Provenance D: Original TwinUI neutral-first scientific light design proposal.
 * Strictly isolated from Industrial HUD — never re-skins dark mechanical chrome.
 */

import type { TwinDesignTokens } from './tokens'

export interface ScientificProSemanticColors {
  canvas: string
  surface: string
  surfaceSubtle: string
  surfaceHover: string
  selected: string
  border: string
  borderInteractive: string
  text: string
  textSecondary: string
  textMuted: string
  accent: string
  accentHover: string
  accentPressed: string
  onAccent: string
  focus: string
  success: string
  warning: string
  danger: string
  unknown: string
  successSurface: string
  warningSurface: string
  dangerSurface: string
  unknownSurface: string
}

export const SCIENTIFIC_PRO_SCHEMA = Object.freeze({
  meta: {
    id: 'scientific-pro-blue' as const,
    family: 'scientific-pro' as const,
    mode: 'light' as const,
    version: '0.1-design-candidate',
    status: 'Candidate' as const,
    provenance: 'D: original TwinUI proposal; not upstream measured tokens',
  },
  colors: Object.freeze<ScientificProSemanticColors>({
    canvas: '#F5F6F8',
    surface: '#FFFFFF',
    surfaceSubtle: '#F8F9FB',
    surfaceHover: '#F0F3F7',
    selected: '#E8F0FC',
    border: '#DDE2E8',
    borderInteractive: '#7B8798',
    text: '#182230',
    textSecondary: '#465469',
    textMuted: '#5E6B7B',
    accent: '#245DB5',
    accentHover: '#1E4D97',
    accentPressed: '#193E7C',
    onAccent: '#FFFFFF',
    focus: '#245DB5',
    success: '#16734A',
    warning: '#955B12',
    danger: '#B4232C',
    unknown: '#5E6B7B',
    successSurface: '#E8F5ED',
    warningSurface: '#FFF4DB',
    dangerSurface: '#FCEBED',
    unknownSurface: '#EFF2F5',
  }),
  chart: Object.freeze({
    palette: ['#245DB5', '#007F70', '#A35411', '#6953A0', '#536B85', '#B4232C'] as const,
    defaultVisualTheme: 'scientific-visualization' as const,
    alternateVisualTheme: 'professional-monitoring' as const,
    showDecorativePulse: false,
    connectNulls: false,
    lineWidthPx: 1.8,
  }),
  spacingPx: [4, 8, 12, 16, 20, 24, 32, 40, 48] as const,
  geometry: Object.freeze({
    cutCornerPx: 0,
    radiusPx: 4,
    floatingRadiusMaxPx: 6,
    borderPx: 1,
    panelOpacity: 1,
    mapFloatingOpacityDefault: 0.98,
    mapFloatingOpacityMin: 0.92,
    headerHeightPx: [56, 60, 64] as const,
    sidebarDesktopPx: [280, 320] as const,
    sidebarCompactPx: [248, 272] as const,
    toolbarSizePx: [32, 36] as const,
    timelineHeightPx: [44, 48] as const,
    gapPx: 12,
    paddingPx: [12, 16] as const,
    buttonHeightPx: [28, 32, 36] as const,
  }),
  typography: Object.freeze({
    fontSans: "system-ui, 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif",
    fontMono: "ui-monospace, Consolas, 'Cascadia Mono', monospace",
    numericFeatures: 'tabular-nums lining-nums',
  }),
  shadows: Object.freeze({
    panel: '0 1px 2px rgba(24, 34, 48, 0.06)',
    mapFloating: '0 2px 8px rgba(24, 34, 48, 0.12)',
    popover: '0 6px 20px rgba(24, 34, 48, 0.14)',
  }),
  motion: Object.freeze({
    hoverMs: 120,
    focusMs: 0,
    panelMs: 200,
    popoverMs: 180,
    modeMs: 200,
    numberMs: 240,
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
    decorativeLoops: false,
    respectReducedMotion: true,
    pauseWhenHidden: true,
  }),
})

export const SCIENTIFIC_PRO_CHART_PALETTE = SCIENTIFIC_PRO_SCHEMA.chart.palette

export const SCIENTIFIC_PRO_ACCENT_SWATCHES = [
  { id: 'sp-blue', label: '科研深蓝（默认）', hex: '#245DB5' },
  { id: 'sp-cobalt', label: '工程钴蓝', hex: '#1D4ED8' },
  { id: 'sp-teal', label: '水文深青', hex: '#0F6A68' },
  { id: 'sp-slate', label: '精密石墨', hex: '#334155' },
  { id: 'sp-indigo', label: '深海靛蓝', hex: '#3B48A8' },
] as const

export const SCIENTIFIC_PRO_BLUE_TOKENS: Readonly<TwinDesignTokens> = Object.freeze({
  theme: 'scientific-pro-blue',
  family: 'scientific-pro',
  label: 'Scientific Pro · 蓝白科研（候选）',
  description: '中性浅灰画布 + 纯白表面 + 1px 精细边界 + 克制深蓝交互，面向科研仪器与 GIS 工作台。',
  mode: 'light',
  colors: {
    canvas: SCIENTIFIC_PRO_SCHEMA.colors.canvas,
    background: SCIENTIFIC_PRO_SCHEMA.colors.surfaceSubtle,
    panel: SCIENTIFIC_PRO_SCHEMA.colors.surface,
    panelElevated: SCIENTIFIC_PRO_SCHEMA.colors.surfaceHover,
    structure: SCIENTIFIC_PRO_SCHEMA.colors.border,
    borderSubtle: SCIENTIFIC_PRO_SCHEMA.colors.border,
    borderStrong: SCIENTIFIC_PRO_SCHEMA.colors.borderInteractive,
    accent: SCIENTIFIC_PRO_SCHEMA.colors.accent,
    primary: SCIENTIFIC_PRO_SCHEMA.colors.accentHover,
    highlight: SCIENTIFIC_PRO_SCHEMA.colors.accent,
    text: SCIENTIFIC_PRO_SCHEMA.colors.text,
    muted: SCIENTIFIC_PRO_SCHEMA.colors.textMuted,
    success: SCIENTIFIC_PRO_SCHEMA.colors.success,
    warning: SCIENTIFIC_PRO_SCHEMA.colors.warning,
    danger: SCIENTIFIC_PRO_SCHEMA.colors.danger,
    offline: SCIENTIFIC_PRO_SCHEMA.colors.unknown,
  },
  geometry: {
    radiusPx: 4,
    cutCornerPx: 0,
    borderPx: 1,
    panelOpacity: 1,
    headerPx: 56,
    sidebarMinPx: 280,
    sidebarMaxPx: 320,
    gapPx: 12,
  },
  spacingPx: SCIENTIFIC_PRO_SCHEMA.spacingPx,
  typographyPx: {
    caption: 12,
    body: 14,
    panelTitle: 16,
    headerTitle: 22,
    metric: 30,
  },
  motionMs: {
    hover: 120,
    panel: 200,
    mode: 200,
    number: 240,
    entrance: 200,
    sceneOverlay: 180,
    camera: 900,
  },
  reducedMotion: {
    respectSystem: true,
    disableDecorativeLoops: true,
  },
})

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ]
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex)
  if (!rgb) return 0
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA)
  const l2 = relativeLuminance(hexB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

export function shadeHex(hex: string, factor: number): string {
  const rgb = parseHexRgb(hex)
  if (!rgb) return hex
  const clamped = rgb.map((c) => Math.max(0, Math.min(255, Math.round(c * factor))))
  return `#${clamped.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

export function tintHexOnWhite(hex: string, weight: number): string {
  const rgb = parseHexRgb(hex)
  if (!rgb) return '#E8F0FC'
  const mixed = rgb.map((c) => Math.max(0, Math.min(255, Math.round(255 * (1 - weight) + c * weight))))
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

export interface AccentContrastEvaluation {
  valid: boolean
  accent: string
  onSurfaceRatio: number
  onAccentRatio: number
  recommendedOnAccent: '#FFFFFF' | '#182230'
  warning: string | null
}

/**
 * Validates single-accent overrides in Scientific Pro against WCAG AA (4.5:1):
 * - Accent text/links on pure white surface must meet >= 4.5:1
 * - Button foreground (white or ink) on solid accent must meet >= 4.5:1
 */
export function evaluateAccentContrast(
  accentHex: string,
  surfaceHex = SCIENTIFIC_PRO_SCHEMA.colors.surface,
): AccentContrastEvaluation {
  if (!parseHexRgb(accentHex)) {
    return {
      valid: false,
      accent: accentHex,
      onSurfaceRatio: 0,
      onAccentRatio: 0,
      recommendedOnAccent: '#FFFFFF',
      warning: '无效十六进制颜色值，已保留原强调色。',
    }
  }
  const onSurfaceRatio = computeContrastRatio(accentHex, surfaceHex)
  const whiteOnAccent = computeContrastRatio('#FFFFFF', accentHex)
  const inkOnAccent = computeContrastRatio('#182230', accentHex)
  const recommendedOnAccent: '#FFFFFF' | '#182230' = whiteOnAccent >= inkOnAccent ? '#FFFFFF' : '#182230'
  const onAccentRatio = Math.max(whiteOnAccent, inkOnAccent)

  if (onSurfaceRatio < 4.5) {
    return {
      valid: false,
      accent: accentHex,
      onSurfaceRatio,
      onAccentRatio,
      recommendedOnAccent,
      warning: `强调色 ${accentHex.toUpperCase()} 在白底上的对比度仅 ${onSurfaceRatio}:1（低于 4.5:1 要求），未静默应用。请选择更深色值。`,
    }
  }
  if (onAccentRatio < 4.5) {
    return {
      valid: false,
      accent: accentHex,
      onSurfaceRatio,
      onAccentRatio,
      recommendedOnAccent,
      warning: `强调色 ${accentHex.toUpperCase()} 的实心按钮文字对比度仅 ${onAccentRatio}:1（低于 4.5:1），未静默应用。`,
    }
  }
  return {
    valid: true,
    accent: accentHex,
    onSurfaceRatio,
    onAccentRatio,
    recommendedOnAccent,
    warning: null,
  }
}

export function scientificProTokensToCssVars(tokens: TwinDesignTokens): Record<string, string> {
  const S = SCIENTIFIC_PRO_SCHEMA.colors
  const accent = tokens.colors.accent
  const accentCustomized = accent.toLowerCase() !== S.accent.toLowerCase()
  const accentHover = accentCustomized ? shadeHex(accent, 0.84) : S.accentHover
  const accentPressed = accentCustomized ? shadeHex(accent, 0.7) : S.accentPressed
  const selectedBg = accentCustomized ? tintHexOnWhite(accent, 0.11) : S.selected
  const contrastEval = evaluateAccentContrast(accent, S.surface)
  const onAccent = contrastEval.valid ? contrastEval.recommendedOnAccent : S.onAccent

  const rgbOf = (hex: string, fallback: string) => {
    const rgb = parseHexRgb(hex)
    return rgb ? `${rgb[0]}, ${rgb[1]}, ${rgb[2]}` : fallback
  }

  const accentRgb = rgbOf(accent, '36, 93, 181')
  const panelRgb = rgbOf(tokens.colors.panel, '255, 255, 255')
  const bgRgb = rgbOf(tokens.colors.background, '248, 249, 251')
  const canvasRgb = rgbOf(tokens.colors.canvas, '245, 246, 248')
  const borderRgb = rgbOf(S.border, '221, 226, 232')
  const borderInteractiveRgb = rgbOf(S.borderInteractive, '123, 135, 152')

  return {
    // Shared TwinUI CSS vars (neutral-first, zero blue wash, zero glow)
    '--twin-color-canvas': tokens.colors.canvas,
    '--twin-color-canvas-rgb': canvasRgb,
    '--twin-color-bg': tokens.colors.background,
    '--twin-color-bg-rgb': bgRgb,
    '--twin-color-panel': tokens.colors.panel,
    '--twin-color-panel-rgb': panelRgb,
    '--twin-color-panel-elevated': tokens.colors.panelElevated,
    '--twin-color-structure': S.border,
    '--twin-color-structure-rgb': borderRgb,
    '--twin-color-border-subtle': S.border,
    '--twin-color-border-strong': S.borderInteractive,
    '--twin-color-border-interactive': S.borderInteractive,
    '--twin-color-border-interactive-rgb': borderInteractiveRgb,
    '--twin-color-accent': accent,
    '--twin-color-accent-rgb': accentRgb,
    '--twin-color-primary': accentHover,
    '--twin-color-highlight': accent,
    '--twin-color-highlight-rgb': accentRgb,
    '--twin-color-accent-soft': selectedBg,
    '--twin-color-accent-glow': 'transparent',
    '--twin-color-on-accent': onAccent,
    '--twin-color-text': S.text,
    '--twin-color-text-secondary': S.textSecondary,
    '--twin-color-muted': S.textMuted,
    '--twin-color-success': S.success,
    '--twin-color-warning': S.warning,
    '--twin-color-danger': S.danger,
    '--twin-color-offline': S.unknown,

    // Scientific Pro dedicated semantic tokens
    '--twin-sp-canvas': S.canvas,
    '--twin-sp-surface': S.surface,
    '--twin-sp-surface-subtle': S.surfaceSubtle,
    '--twin-sp-surface-hover': S.surfaceHover,
    '--twin-sp-selected': selectedBg,
    '--twin-sp-border': S.border,
    '--twin-sp-border-interactive': S.borderInteractive,
    '--twin-sp-text': S.text,
    '--twin-sp-text-secondary': S.textSecondary,
    '--twin-sp-text-muted': S.textMuted,
    '--twin-sp-accent': accent,
    '--twin-sp-accent-hover': accentHover,
    '--twin-sp-accent-pressed': accentPressed,
    '--twin-sp-on-accent': onAccent,
    '--twin-sp-focus': accent,
    '--twin-sp-success': S.success,
    '--twin-sp-warning': S.warning,
    '--twin-sp-danger': S.danger,
    '--twin-sp-unknown': S.unknown,
    '--twin-sp-success-surface': S.successSurface,
    '--twin-sp-warning-surface': S.warningSurface,
    '--twin-sp-danger-surface': S.dangerSurface,
    '--twin-sp-unknown-surface': S.unknownSurface,
    '--twin-sp-shadow-panel': SCIENTIFIC_PRO_SCHEMA.shadows.panel,
    '--twin-sp-shadow-float': SCIENTIFIC_PRO_SCHEMA.shadows.mapFloating,
    '--twin-sp-shadow-popover': SCIENTIFIC_PRO_SCHEMA.shadows.popover,
    '--twin-sp-radius': `${tokens.geometry.radiusPx}px`,
    '--twin-sp-radius-float': `${Math.min(6, Math.max(4, tokens.geometry.radiusPx + 2))}px`,
    '--twin-sp-ease': SCIENTIFIC_PRO_SCHEMA.motion.easing,

    // Typography & geometry
    '--twin-font-sans': SCIENTIFIC_PRO_SCHEMA.typography.fontSans,
    '--twin-font-numeric': SCIENTIFIC_PRO_SCHEMA.typography.fontSans,
    '--twin-font-mono': SCIENTIFIC_PRO_SCHEMA.typography.fontMono,
    '--twin-radius': `${tokens.geometry.radiusPx}px`,
    '--twin-cut-corner': '0px',
    '--twin-border-width': '1px',
    '--twin-panel-opacity': String(tokens.geometry.panelOpacity),
    '--twin-header-height': `${tokens.geometry.headerPx}px`,
    '--twin-sidebar-min': `${tokens.geometry.sidebarMinPx}px`,
    '--twin-sidebar-max': `${tokens.geometry.sidebarMaxPx}px`,
    '--twin-sidebar-width': '300px',
    '--twin-gap': `${tokens.geometry.gapPx}px`,
    '--twin-font-size-caption': '12px',
    '--twin-font-size-body': '14px',
    '--twin-font-size-panel-title': '16px',
    '--twin-font-size-header-title': '22px',
    '--twin-font-size-metric': '30px',

    // Motion
    '--twin-ease-hud': SCIENTIFIC_PRO_SCHEMA.motion.easing,
    '--twin-motion-hover': `${tokens.motionMs.hover}ms`,
    '--twin-motion-panel': `${tokens.motionMs.panel}ms`,
    '--twin-motion-mode': `${tokens.motionMs.mode}ms`,
    '--twin-motion-number': `${tokens.motionMs.number}ms`,
    '--twin-motion-entrance': `${tokens.motionMs.entrance}ms`,

    // Element Plus scoped alignment
    '--el-color-primary': accent,
    '--el-color-primary-light-3': tintHexOnWhite(accent, 0.7),
    '--el-color-primary-dark-2': accentHover,
    '--el-color-success': S.success,
    '--el-color-warning': S.warning,
    '--el-color-danger': S.danger,
    '--el-color-info': S.unknown,
    '--el-bg-color': S.surface,
    '--el-bg-color-overlay': S.surface,
    '--el-fill-color-blank': S.surface,
    '--el-fill-color-light': S.surfaceHover,
    '--el-text-color-primary': S.text,
    '--el-text-color-regular': S.textSecondary,
    '--el-text-color-secondary': S.textMuted,
    '--el-border-color': S.borderInteractive,
    '--el-border-color-light': S.border,
    '--el-border-radius-base': `${tokens.geometry.radiusPx}px`,
    '--el-border-radius-small': `${Math.max(2, tokens.geometry.radiusPx - 1)}px`,
  }
}
