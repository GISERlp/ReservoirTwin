import { computed, ref } from 'vue'
import {
  INDUSTRIAL_HUD_TOKENS,
  TWIN_GEOMETRY_PRESETS,
  TWIN_THEME_PRESETS,
  hexToRgbTriplet,
  tokensToCssVars,
  type TwinDesignTokens,
  type TwinGeometryPreset,
  type TwinThemeName,
} from './tokens'

export interface TwinThemeOverrides {
  accent?: string | null
  geometryPreset?: TwinGeometryPreset | null
  panelOpacity?: number | null
}

const STORAGE_KEY = 'twin-ui-style-config-v1'

const activeThemeName = ref<TwinThemeName>('industrial-hud')
const activeOverrides = ref<TwinThemeOverrides>({
  accent: null,
  geometryPreset: null,
  panelOpacity: null,
})
const themeVersion = ref(0)

export function resolveThemeTokens(
  themeName: TwinThemeName = activeThemeName.value,
  overrides: TwinThemeOverrides = activeOverrides.value,
): TwinDesignTokens {
  const base = TWIN_THEME_PRESETS[themeName] ?? INDUSTRIAL_HUD_TOKENS
  const accent = overrides.accent && /^#[0-9a-fA-F]{6}$/.test(overrides.accent)
    ? overrides.accent
    : base.colors.accent
  const accentRgb = hexToRgbTriplet(accent) ?? '0, 216, 255'
  const geoPreset = overrides.geometryPreset ? TWIN_GEOMETRY_PRESETS[overrides.geometryPreset] : null
  const panelOpacity =
    typeof overrides.panelOpacity === 'number' && Number.isFinite(overrides.panelOpacity)
      ? Math.max(0.55, Math.min(1, overrides.panelOpacity))
      : base.geometry.panelOpacity

  const accentCustomized = accent.toLowerCase() !== base.colors.accent.toLowerCase()

  return {
    ...base,
    colors: {
      ...base.colors,
      accent,
      primary: accentCustomized ? accent : base.colors.primary,
      highlight: accentCustomized ? accent : base.colors.highlight,
      borderStrong: `rgba(${accentRgb}, 0.68)`,
      borderSubtle: accentCustomized
        ? `rgba(${accentRgb}, ${base.mode === 'light' ? 0.28 : 0.26})`
        : base.colors.borderSubtle,
    },
    geometry: {
      ...base.geometry,
      cutCornerPx: geoPreset ? geoPreset.cutCornerPx : base.geometry.cutCornerPx,
      radiusPx: geoPreset ? geoPreset.radiusPx : base.geometry.radiusPx,
      panelOpacity,
    },
  }
}

export function applyTwinThemeToDom(tokens: TwinDesignTokens) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-twin-theme', tokens.theme)
  root.setAttribute('data-twin-mode', tokens.mode)
  if (tokens.mode === 'light') {
    root.classList.remove('dark')
  } else {
    root.classList.add('dark')
  }
  const vars = tokensToCssVars(tokens)
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v)
  }
}

function persistState() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme: activeThemeName.value,
          overrides: activeOverrides.value,
        }),
      )
    }
  } catch {
    // ignore storage restrictions
  }
}

export function initTwinThemeFromStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { theme?: TwinThemeName; overrides?: TwinThemeOverrides }
        if (parsed.theme && parsed.theme in TWIN_THEME_PRESETS) {
          activeThemeName.value = parsed.theme
        }
        if (parsed.overrides && typeof parsed.overrides === 'object') {
          activeOverrides.value = {
            accent: parsed.overrides.accent ?? null,
            geometryPreset: parsed.overrides.geometryPreset ?? null,
            panelOpacity: parsed.overrides.panelOpacity ?? null,
          }
        }
      }
    }
  } catch {
    // ignore malformed storage
  }
  applyTwinThemeToDom(resolveThemeTokens())
}

export function setTwinTheme(theme: TwinThemeName, clearAccent = true) {
  activeThemeName.value = theme
  if (clearAccent) {
    activeOverrides.value = {
      ...activeOverrides.value,
      accent: null,
      geometryPreset: null,
      panelOpacity: null,
    }
  }
  applyTwinThemeToDom(resolveThemeTokens())
  themeVersion.value += 1
  persistState()
}

export function updateTwinThemeOverrides(patch: Partial<TwinThemeOverrides>) {
  activeOverrides.value = {
    ...activeOverrides.value,
    ...patch,
  }
  applyTwinThemeToDom(resolveThemeTokens())
  themeVersion.value += 1
  persistState()
}

export function resetTwinTheme() {
  activeThemeName.value = 'industrial-hud'
  activeOverrides.value = { accent: null, geometryPreset: null, panelOpacity: null }
  applyTwinThemeToDom(resolveThemeTokens())
  themeVersion.value += 1
  persistState()
}

export function useTwinTheme() {
  const tokens = computed(() => resolveThemeTokens(activeThemeName.value, activeOverrides.value))

  function exportConfigJson(): string {
    return JSON.stringify(
      {
        theme: activeThemeName.value,
        overrides: activeOverrides.value,
        resolvedTokens: tokens.value,
      },
      null,
      2,
    )
  }

  return {
    themeName: activeThemeName,
    overrides: activeOverrides,
    tokens,
    themeVersion,
    setTwinTheme,
    updateTwinThemeOverrides,
    resetTwinTheme,
    exportConfigJson,
  }
}
