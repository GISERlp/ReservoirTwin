import { computed, inject, provide, ref, type ComputedRef, type InjectionKey } from 'vue'
import {
  INDUSTRIAL_HUD_TOKENS,
  TWIN_GEOMETRY_PRESETS,
  TWIN_THEME_PRESETS,
  hexToRgbTriplet,
  tokensToCssVars,
  type TwinDensity,
  type TwinDesignTokens,
  type TwinGeometryPreset,
  type TwinStyleFamily,
  type TwinThemeName,
} from './tokens'
import {
  SCIENTIFIC_PRO_SCHEMA,
  evaluateAccentContrast,
  type AccentContrastEvaluation,
} from './scientific-pro.tokens'

export interface TwinThemeOverrides {
  accent?: string | null
  geometryPreset?: TwinGeometryPreset | null
  panelOpacity?: number | null
}

interface FamilyStateSnapshot {
  theme: TwinThemeName
  overrides: TwinThemeOverrides
}

const LEGACY_STORAGE_KEY = 'twin-ui-style-config-v1'
const STORAGE_KEY_V2 = 'twin-ui-style-config-v2'

const activeThemeName = ref<TwinThemeName>('industrial-hud')
const activeFamily = ref<TwinStyleFamily>('industrial-hud')
const activeDensity = ref<TwinDensity>('comfortable')
const activeOverrides = ref<TwinThemeOverrides>({
  accent: null,
  geometryPreset: null,
  panelOpacity: null,
})
const accentContrastWarning = ref<string | null>(null)
const themeVersion = ref(0)

interface SessionThemeSnapshot {
  theme: TwinThemeName
  family: TwinStyleFamily
  density: TwinDensity
  overrides: TwinThemeOverrides
  familySnapshots: Record<TwinStyleFamily, FamilyStateSnapshot>
}

let isolatedSessionSnapshot: SessionThemeSnapshot | null = null
let persistencePaused = false

const familySnapshots: Record<TwinStyleFamily, FamilyStateSnapshot> = {
  'industrial-hud': {
    theme: 'industrial-hud',
    overrides: { accent: null, geometryPreset: null, panelOpacity: null },
  },
  'scientific-pro': {
    theme: 'scientific-pro-blue',
    overrides: { accent: null, geometryPreset: null, panelOpacity: null },
  },
}

function isValidThemeName(value: unknown): value is TwinThemeName {
  return typeof value === 'string' && value in TWIN_THEME_PRESETS
}

function isValidFamily(value: unknown): value is TwinStyleFamily {
  return value === 'industrial-hud' || value === 'scientific-pro'
}

function isValidDensity(value: unknown): value is TwinDensity {
  return value === 'comfortable' || value === 'compact'
}

function sanitizeOverrides(
  raw: unknown,
  family: TwinStyleFamily,
): TwinThemeOverrides {
  if (!raw || typeof raw !== 'object') {
    return { accent: null, geometryPreset: null, panelOpacity: null }
  }
  const obj = raw as Record<string, unknown>
  let accent = typeof obj.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.accent) ? obj.accent : null
  if (accent && family === 'scientific-pro' && !evaluateAccentContrast(accent).valid) {
    accent = null
  }
  const geometryPreset =
    typeof obj.geometryPreset === 'string' && obj.geometryPreset in TWIN_GEOMETRY_PRESETS
      ? (obj.geometryPreset as TwinGeometryPreset)
      : null
  const minOpacity = family === 'scientific-pro' ? SCIENTIFIC_PRO_SCHEMA.geometry.mapFloatingOpacityMin : 0.55
  const panelOpacity =
    typeof obj.panelOpacity === 'number' && Number.isFinite(obj.panelOpacity)
      ? Math.max(minOpacity, Math.min(1, obj.panelOpacity))
      : null

  return {
    accent,
    geometryPreset: family === 'scientific-pro' ? null : geometryPreset,
    panelOpacity,
  }
}

export function resolveThemeTokens(
  themeName: TwinThemeName = activeThemeName.value,
  overrides: TwinThemeOverrides = activeOverrides.value,
): TwinDesignTokens {
  const base = TWIN_THEME_PRESETS[themeName] ?? INDUSTRIAL_HUD_TOKENS
  const isScientific = base.family === 'scientific-pro'

  let accent =
    overrides.accent && /^#[0-9a-fA-F]{6}$/.test(overrides.accent)
      ? overrides.accent
      : base.colors.accent

  // Scientific Pro enforces WCAG AA contrast before applying any accent override
  if (isScientific && accent.toLowerCase() !== base.colors.accent.toLowerCase()) {
    const check = evaluateAccentContrast(accent, base.colors.panel)
    if (!check.valid) {
      accent = base.colors.accent
    }
  }

  const accentCustomized = accent.toLowerCase() !== base.colors.accent.toLowerCase()

  if (isScientific) {
    const minOpacity = SCIENTIFIC_PRO_SCHEMA.geometry.mapFloatingOpacityMin
    const panelOpacity =
      typeof overrides.panelOpacity === 'number' && Number.isFinite(overrides.panelOpacity)
        ? Math.max(minOpacity, Math.min(1, overrides.panelOpacity))
        : base.geometry.panelOpacity

    // Neutral-first: accent override NEVER turns neutral borders/tables blue
    return {
      ...base,
      colors: {
        ...base.colors,
        accent,
        highlight: accent,
      },
      geometry: {
        ...base.geometry,
        cutCornerPx: 0,
        panelOpacity,
      },
    }
  }

  // Industrial HUD legacy derivation (100% preserved)
  const accentRgb = hexToRgbTriplet(accent) ?? '0, 216, 255'
  const geoPreset = overrides.geometryPreset ? TWIN_GEOMETRY_PRESETS[overrides.geometryPreset] : null
  const panelOpacity =
    typeof overrides.panelOpacity === 'number' && Number.isFinite(overrides.panelOpacity)
      ? Math.max(0.55, Math.min(1, overrides.panelOpacity))
      : base.geometry.panelOpacity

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

export function applyTwinThemeToDom(tokens: TwinDesignTokens, density: TwinDensity = activeDensity.value) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-twin-theme', tokens.theme)
  root.setAttribute('data-twin-mode', tokens.mode)
  root.setAttribute('data-twin-family', tokens.family)
  root.setAttribute('data-twin-density', density)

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
  if (persistencePaused) return
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      familySnapshots[activeFamily.value] = {
        theme: activeThemeName.value,
        overrides: { ...activeOverrides.value },
      }
      window.localStorage.setItem(
        STORAGE_KEY_V2,
        JSON.stringify({
          version: 2,
          family: activeFamily.value,
          density: activeDensity.value,
          theme: activeThemeName.value,
          overrides: activeOverrides.value,
          familySnapshots,
        }),
      )
      // Maintain legacy v1 key when in industrial-hud so older readers keep working seamlessly
      if (activeFamily.value === 'industrial-hud') {
        window.localStorage.setItem(
          LEGACY_STORAGE_KEY,
          JSON.stringify({
            theme: activeThemeName.value,
            overrides: activeOverrides.value,
          }),
        )
      }
    }
  } catch {
    // ignore storage restrictions
  }
}

export function initTwinThemeFromStorage() {
  accentContrastWarning.value = null
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2)
      if (rawV2) {
        const parsed = JSON.parse(rawV2) as Record<string, unknown>
        const parsedSnapshots = parsed.familySnapshots as Record<string, { theme?: unknown; overrides?: unknown }> | undefined
        if (parsedSnapshots && typeof parsedSnapshots === 'object') {
          for (const fam of ['industrial-hud', 'scientific-pro'] as const) {
            const snap = parsedSnapshots[fam]
            if (snap && isValidThemeName(snap.theme) && TWIN_THEME_PRESETS[snap.theme].family === fam) {
              familySnapshots[fam] = {
                theme: snap.theme,
                overrides: sanitizeOverrides(snap.overrides, fam),
              }
            }
          }
        }
        if (isValidDensity(parsed.density)) {
          activeDensity.value = parsed.density
        }
        if (isValidThemeName(parsed.theme)) {
          const preset = TWIN_THEME_PRESETS[parsed.theme]
          activeThemeName.value = preset.theme
          activeFamily.value = preset.family
          activeOverrides.value = sanitizeOverrides(parsed.overrides, preset.family)
        } else if (isValidFamily(parsed.family)) {
          activeFamily.value = parsed.family
          activeThemeName.value = familySnapshots[parsed.family].theme
          activeOverrides.value = { ...familySnapshots[parsed.family].overrides }
        }
        applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
        return
      }

      // Backward-compatible read of v1 storage — NEVER auto-migrates light-glass users!
      const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY)
      if (rawV1) {
        const parsed = JSON.parse(rawV1) as { theme?: unknown; overrides?: unknown }
        if (isValidThemeName(parsed.theme)) {
          const preset = TWIN_THEME_PRESETS[parsed.theme]
          activeThemeName.value = preset.theme
          activeFamily.value = preset.family
          activeOverrides.value = sanitizeOverrides(parsed.overrides, preset.family)
          familySnapshots[preset.family] = {
            theme: preset.theme,
            overrides: { ...activeOverrides.value },
          }
        }
      }
    }
  } catch {
    // ignore malformed storage and keep safe Industrial HUD defaults
    activeThemeName.value = 'industrial-hud'
    activeFamily.value = 'industrial-hud'
    activeOverrides.value = { accent: null, geometryPreset: null, panelOpacity: null }
  }
  applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
}

export function setTwinTheme(theme: TwinThemeName, clearAccent = true) {
  if (!isValidThemeName(theme)) return
  const preset = TWIN_THEME_PRESETS[theme]
  // Save current family snapshot before switching away
  familySnapshots[activeFamily.value] = {
    theme: activeThemeName.value,
    overrides: { ...activeOverrides.value },
  }

  activeThemeName.value = preset.theme
  activeFamily.value = preset.family
  accentContrastWarning.value = null

  if (clearAccent) {
    activeOverrides.value = {
      accent: null,
      geometryPreset: null,
      panelOpacity: null,
    }
  } else {
    activeOverrides.value = sanitizeOverrides(activeOverrides.value, preset.family)
  }

  applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
  themeVersion.value += 1
  persistState()
}

export function setTwinFamily(family: TwinStyleFamily) {
  if (!isValidFamily(family) || family === activeFamily.value) return
  // Remember current family settings so returning restores prior HUD/SP choices cleanly
  familySnapshots[activeFamily.value] = {
    theme: activeThemeName.value,
    overrides: { ...activeOverrides.value },
  }
  const target = familySnapshots[family]
  activeFamily.value = family
  activeThemeName.value = target.theme
  activeOverrides.value = { ...target.overrides }
  accentContrastWarning.value = null

  applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
  themeVersion.value += 1
  persistState()
}

export function setTwinDensity(density: TwinDensity) {
  if (!isValidDensity(density)) return
  activeDensity.value = density
  applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
  themeVersion.value += 1
  persistState()
}

export function updateTwinThemeOverrides(patch: Partial<TwinThemeOverrides>): AccentContrastEvaluation | null {
  let evalResult: AccentContrastEvaluation | null = null
  const next: TwinThemeOverrides = { ...activeOverrides.value, ...patch }

  if (activeFamily.value === 'scientific-pro' && patch.accent !== undefined) {
    if (patch.accent === null) {
      accentContrastWarning.value = null
      next.accent = null
    } else {
      evalResult = evaluateAccentContrast(patch.accent, SCIENTIFIC_PRO_SCHEMA.colors.surface)
      if (!evalResult.valid) {
        accentContrastWarning.value = evalResult.warning
        return evalResult
      }
      accentContrastWarning.value = null
      next.accent = patch.accent
    }
  }

  activeOverrides.value = sanitizeOverrides(next, activeFamily.value)
  applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
  themeVersion.value += 1
  persistState()
  return evalResult
}

export function resetTwinTheme() {
  accentContrastWarning.value = null
  if (activeFamily.value === 'scientific-pro') {
    activeThemeName.value = 'scientific-pro-blue'
  } else {
    activeThemeName.value = 'industrial-hud'
  }
  activeDensity.value = 'comfortable'
  activeOverrides.value = { accent: null, geometryPreset: null, panelOpacity: null }
  applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
  themeVersion.value += 1
  persistState()
}

/**
 * Enters an isolated theme session (used by dev-only TwinUI Studio) so experimenting
 * with design families, themes, or custom tokens never mutates ReservoirTwin's saved
 * formal business theme state in localStorage or across route navigation.
 */
export function enterIsolatedThemeSession() {
  if (isolatedSessionSnapshot) return
  isolatedSessionSnapshot = {
    theme: activeThemeName.value,
    family: activeFamily.value,
    density: activeDensity.value,
    overrides: { ...activeOverrides.value },
    familySnapshots: {
      'industrial-hud': {
        theme: familySnapshots['industrial-hud'].theme,
        overrides: { ...familySnapshots['industrial-hud'].overrides },
      },
      'scientific-pro': {
        theme: familySnapshots['scientific-pro'].theme,
        overrides: { ...familySnapshots['scientific-pro'].overrides },
      },
    },
  }
  persistencePaused = true
}

/**
 * Restores the pre-session formal business theme state and re-enables storage persistence.
 */
export function exitIsolatedThemeSession() {
  if (!isolatedSessionSnapshot) return
  const snap = isolatedSessionSnapshot
  isolatedSessionSnapshot = null
  persistencePaused = false
  familySnapshots['industrial-hud'] = {
    theme: snap.familySnapshots['industrial-hud'].theme,
    overrides: { ...snap.familySnapshots['industrial-hud'].overrides },
  }
  familySnapshots['scientific-pro'] = {
    theme: snap.familySnapshots['scientific-pro'].theme,
    overrides: { ...snap.familySnapshots['scientific-pro'].overrides },
  }
  activeFamily.value = snap.family
  activeThemeName.value = snap.theme
  activeDensity.value = snap.density
  activeOverrides.value = { ...snap.overrides }
  accentContrastWarning.value = null
  applyTwinThemeToDom(resolveThemeTokens(), activeDensity.value)
  themeVersion.value += 1
}

export interface TwinStyleScopeContext {
  family: ComputedRef<TwinStyleFamily>
  themeName: ComputedRef<TwinThemeName>
  density: ComputedRef<TwinDensity>
  tokens: ComputedRef<TwinDesignTokens>
  isScoped: boolean
}

export const TWIN_STYLE_SCOPE_KEY: InjectionKey<TwinStyleScopeContext> = Symbol('TwinStyleScope')

export function provideTwinStyleScope(ctx: TwinStyleScopeContext) {
  provide(TWIN_STYLE_SCOPE_KEY, ctx)
}

/**
 * Resolves the effective style scope for any TwinUI component:
 * prefers an enclosing <TwinStyleScope> provider (enabling side-by-side A/B comparisons),
 * falling back transparently to the global useTwinTheme() state.
 */
export function useTwinScope(): TwinStyleScopeContext {
  const injected = inject(TWIN_STYLE_SCOPE_KEY, null)
  if (injected) return injected
  const globalTokens = computed(() => resolveThemeTokens(activeThemeName.value, activeOverrides.value))
  return {
    family: computed(() => activeFamily.value),
    themeName: computed(() => activeThemeName.value),
    density: computed(() => activeDensity.value),
    tokens: globalTokens,
    isScoped: false,
  }
}

export function useTwinTheme() {
  const tokens = computed(() => resolveThemeTokens(activeThemeName.value, activeOverrides.value))

  function exportConfigJson(): string {
    return JSON.stringify(
      {
        version: 2,
        family: activeFamily.value,
        density: activeDensity.value,
        theme: activeThemeName.value,
        overrides: activeOverrides.value,
        resolvedTokens: tokens.value,
      },
      null,
      2,
    )
  }

  return {
    family: activeFamily,
    density: activeDensity,
    themeName: activeThemeName,
    overrides: activeOverrides,
    tokens,
    themeVersion,
    accentContrastWarning,
    setTwinTheme,
    setTwinFamily,
    setTwinDensity,
    updateTwinThemeOverrides,
    resetTwinTheme,
    exportConfigJson,
  }
}
