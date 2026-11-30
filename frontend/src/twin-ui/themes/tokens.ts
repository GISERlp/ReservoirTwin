/**
 * TwinUI Design Tokens — Industrial HUD Default Theme
 * Derived from handoff docs/03_VISUAL_SYSTEM.md, schemas/design-tokens.example.json, and H01–H05.
 * Strict TwinUI boundary: no business/domain/engine imports.
 */

export type TwinThemeName = 'industrial-hud'
export type TwinPanelVariant = 'standard' | 'highlight' | 'structural' | 'overlay'
export type TwinStatusKind = 'normal' | 'warning' | 'danger' | 'offline' | 'unknown' | 'demo'

export interface TwinDesignTokens {
  theme: TwinThemeName
  colors: {
    canvas: string
    background: string
    panel: string
    panelElevated: string
    structure: string
    borderSubtle: string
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

export const INDUSTRIAL_HUD_TOKENS: Readonly<TwinDesignTokens> = Object.freeze({
  theme: 'industrial-hud',
  colors: {
    canvas: '#0B1220',
    background: '#0F1A2B',
    panel: '#1B2738',
    panelElevated: '#213147',
    structure: '#2A3A4F',
    borderSubtle: 'rgba(110, 200, 255, 0.24)',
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
    headerPx: 66,
    sidebarMinPx: 320,
    sidebarMaxPx: 360,
    gapPx: 12,
  },
  spacingPx: [4, 8, 12, 16, 24, 32] as const,
  typographyPx: {
    caption: 12,
    body: 14,
    panelTitle: 17,
    headerTitle: 28,
    metric: 28,
  },
  motionMs: {
    hover: 150,
    panel: 240,
    mode: 200,
    number: 350,
    entrance: 400,
    sceneOverlay: 500,
    camera: 1500,
  },
  reducedMotion: {
    respectSystem: true,
    disableDecorativeLoops: true,
  },
})

export function tokensToCssVars(tokens: TwinDesignTokens = INDUSTRIAL_HUD_TOKENS): Record<string, string> {
  return {
    '--twin-color-canvas': tokens.colors.canvas,
    '--twin-color-bg': tokens.colors.background,
    '--twin-color-panel': tokens.colors.panel,
    '--twin-color-panel-elevated': tokens.colors.panelElevated,
    '--twin-color-structure': tokens.colors.structure,
    '--twin-color-border-subtle': tokens.colors.borderSubtle,
    '--twin-color-accent': tokens.colors.accent,
    '--twin-color-primary': tokens.colors.primary,
    '--twin-color-highlight': tokens.colors.highlight,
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
  }
}
