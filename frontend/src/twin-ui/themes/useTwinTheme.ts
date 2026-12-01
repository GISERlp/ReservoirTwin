import { computed, inject, provide, reactive, ref, type ComputedRef, type InjectionKey } from 'vue'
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

interface FamilyThemeState {
  theme: TwinThemeName
  density: TwinDensity
  overrides: TwinThemeOverrides
  accentContrastWarning: string | null
}

const LEGACY_STORAGE_KEY = 'twin-ui-style-config-v1'
const STORAGE_KEY_V2 = 'twin-ui-style-config-v2'

/**
 * Strictly decoupled theme stores for each design family:
 * Industrial HUD and Scientific Pro maintain completely independent theme preset,
 * density, accent/geometry/opacity overrides, and contrast warning states.
 */
const familyStates = reactive<Record<TwinStyleFamily, FamilyThemeState>>({
  'industrial-hud': {
    theme: 'industrial-hud',
    density: 'comfortable',
    overrides: { accent: null, geometryPreset: null, panelOpacity: null },
    accentContrastWarning: null,
  },
  'scientific-pro': {
    theme: 'scientific-pro-blue',
    density: 'comfortable',
    overrides: { accent: null, geometryPreset: null, panelOpacity: null },
    accentContrastWarning: null,
  },
})

const activeFamily = ref<TwinStyleFamily>('industrial-hud')
const themeVersion = ref(0)

interface SessionThemeSnapshot {
  family: TwinStyleFamily
  states: Record<TwinStyleFamily, FamilyThemeState>
}

let isolatedSessionSnapshot: SessionThemeSnapshot | null = null
let persistencePaused = false

function cloneFamilyState(src: FamilyThemeState): FamilyThemeState {
  return {
    theme: src.theme,
    density: src.density,
    overrides: { ...src.overrides },
    accentContrastWarning: src.accentContrastWarning,
  }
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
  themeName: TwinThemeName = familyStates[activeFamily.value].theme,
  overrides: TwinThemeOverrides = familyStates[activeFamily.value].overrides,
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

  // Industrial HUD derivation (100% preserved)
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

export function applyTwinThemeToDom(
  tokens: TwinDesignTokens,
  density: TwinDensity = familyStates[activeFamily.value].density,
) {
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

function syncActiveFamilyToDom() {
  const cur = familyStates[activeFamily.value]
  applyTwinThemeToDom(resolveThemeTokens(cur.theme, cur.overrides), cur.density)
}

function persistState() {
  if (persistencePaused) return
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const cur = familyStates[activeFamily.value]
      window.localStorage.setItem(
        STORAGE_KEY_V2,
        JSON.stringify({
          version: 2,
          family: activeFamily.value,
          density: cur.density,
          theme: cur.theme,
          overrides: cur.overrides,
          familySnapshots: {
            'industrial-hud': {
              theme: familyStates['industrial-hud'].theme,
              density: familyStates['industrial-hud'].density,
              overrides: { ...familyStates['industrial-hud'].overrides },
            },
            'scientific-pro': {
              theme: familyStates['scientific-pro'].theme,
              density: familyStates['scientific-pro'].density,
              overrides: { ...familyStates['scientific-pro'].overrides },
            },
          },
        }),
      )
      if (activeFamily.value === 'industrial-hud') {
        window.localStorage.setItem(
          LEGACY_STORAGE_KEY,
          JSON.stringify({
            theme: familyStates['industrial-hud'].theme,
            overrides: familyStates['industrial-hud'].overrides,
          }),
        )
      }
    }
  } catch {
    // ignore storage restrictions
  }
}

export function initTwinThemeFromStorage() {
  familyStates['industrial-hud'].accentContrastWarning = null
  familyStates['scientific-pro'].accentContrastWarning = null
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2)
      if (rawV2) {
        const parsed = JSON.parse(rawV2) as Record<string, unknown>
        const parsedSnapshots = parsed.familySnapshots as
          | Record<string, { theme?: unknown; density?: unknown; overrides?: unknown }>
          | undefined
        const globalDensity = isValidDensity(parsed.density) ? parsed.density : 'comfortable'
        if (parsedSnapshots && typeof parsedSnapshots === 'object') {
          for (const fam of ['industrial-hud', 'scientific-pro'] as const) {
            const snap = parsedSnapshots[fam]
            if (snap && isValidThemeName(snap.theme) && TWIN_THEME_PRESETS[snap.theme].family === fam) {
              familyStates[fam].theme = snap.theme
              familyStates[fam].density = isValidDensity(snap.density) ? snap.density : globalDensity
              familyStates[fam].overrides = sanitizeOverrides(snap.overrides, fam)
            }
          }
        }
        if (isValidThemeName(parsed.theme)) {
          const preset = TWIN_THEME_PRESETS[parsed.theme]
          activeFamily.value = preset.family
          familyStates[preset.family].theme = preset.theme
          familyStates[preset.family].density = globalDensity
          familyStates[preset.family].overrides = sanitizeOverrides(parsed.overrides, preset.family)
        } else if (isValidFamily(parsed.family)) {
          activeFamily.value = parsed.family
        }
        syncActiveFamilyToDom()
        return
      }

      // Backward-compatible read of v1 storage — NEVER auto-migrates light-glass users!
      const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY)
      if (rawV1) {
        const parsed = JSON.parse(rawV1) as { theme?: unknown; overrides?: unknown }
        if (isValidThemeName(parsed.theme)) {
          const preset = TWIN_THEME_PRESETS[parsed.theme]
          activeFamily.value = preset.family
          familyStates[preset.family].theme = preset.theme
          familyStates[preset.family].overrides = sanitizeOverrides(parsed.overrides, preset.family)
        }
      }
    }
  } catch {
    activeFamily.value = 'industrial-hud'
    familyStates['industrial-hud'].theme = 'industrial-hud'
    familyStates['industrial-hud'].density = 'comfortable'
    familyStates['industrial-hud'].overrides = { accent: null, geometryPreset: null, panelOpacity: null }
  }
  syncActiveFamilyToDom()
}

export function setFamilyTwinTheme(
  targetFamily: TwinStyleFamily,
  theme: TwinThemeName,
  clearAccent = true,
) {
  if (!isValidThemeName(theme)) return
  const preset = TWIN_THEME_PRESETS[theme]
  if (preset.family !== targetFamily) return

  const st = familyStates[targetFamily]
  st.theme = preset.theme
  st.accentContrastWarning = null

  if (clearAccent) {
    st.overrides = { accent: null, geometryPreset: null, panelOpacity: null }
  } else {
    st.overrides = sanitizeOverrides(st.overrides, targetFamily)
  }

  if (activeFamily.value === targetFamily) {
    syncActiveFamilyToDom()
  }
  themeVersion.value += 1
  persistState()
}

export function setTwinTheme(theme: TwinThemeName, clearAccent = true) {
  if (!isValidThemeName(theme)) return
  const preset = TWIN_THEME_PRESETS[theme]
  activeFamily.value = preset.family
  setFamilyTwinTheme(preset.family, theme, clearAccent)
}

export function setTwinFamily(family: TwinStyleFamily) {
  if (!isValidFamily(family) || family === activeFamily.value) return
  activeFamily.value = family
  familyStates[family].accentContrastWarning = null
  syncActiveFamilyToDom()
  themeVersion.value += 1
  persistState()
}

export function setFamilyTwinDensity(targetFamily: TwinStyleFamily, density: TwinDensity) {
  if (!isValidDensity(density)) return
  familyStates[targetFamily].density = density
  if (activeFamily.value === targetFamily) {
    syncActiveFamilyToDom()
  }
  themeVersion.value += 1
  persistState()
}

export function setTwinDensity(density: TwinDensity) {
  setFamilyTwinDensity(activeFamily.value, density)
}

export function updateFamilyTwinThemeOverrides(
  targetFamily: TwinStyleFamily,
  patch: Partial<TwinThemeOverrides>,
): AccentContrastEvaluation | null {
  let evalResult: AccentContrastEvaluation | null = null
  const st = familyStates[targetFamily]
  const next: TwinThemeOverrides = { ...st.overrides, ...patch }

  if (targetFamily === 'scientific-pro' && patch.accent !== undefined) {
    if (patch.accent === null) {
      st.accentContrastWarning = null
      next.accent = null
    } else {
      evalResult = evaluateAccentContrast(patch.accent, SCIENTIFIC_PRO_SCHEMA.colors.surface)
      if (!evalResult.valid) {
        st.accentContrastWarning = evalResult.warning
        return evalResult
      }
      st.accentContrastWarning = null
      next.accent = patch.accent
    }
  }

  st.overrides = sanitizeOverrides(next, targetFamily)
  if (activeFamily.value === targetFamily) {
    syncActiveFamilyToDom()
  }
  themeVersion.value += 1
  persistState()
  return evalResult
}

export function updateTwinThemeOverrides(patch: Partial<TwinThemeOverrides>): AccentContrastEvaluation | null {
  return updateFamilyTwinThemeOverrides(activeFamily.value, patch)
}

export function resetFamilyTwinTheme(targetFamily: TwinStyleFamily) {
  const st = familyStates[targetFamily]
  st.accentContrastWarning = null
  st.theme = targetFamily === 'scientific-pro' ? 'scientific-pro-blue' : 'industrial-hud'
  st.density = 'comfortable'
  st.overrides = { accent: null, geometryPreset: null, panelOpacity: null }
  if (activeFamily.value === targetFamily) {
    syncActiveFamilyToDom()
  }
  themeVersion.value += 1
  persistState()
}

export function resetTwinTheme() {
  resetFamilyTwinTheme(activeFamily.value)
}

/**
 * Enters an isolated theme session (used by dev-only TwinUI Studio) so experimenting
 * with design families, themes, or custom tokens never mutates ReservoirTwin's saved
 * formal business theme state in localStorage or across route navigation.
 */
export function enterIsolatedThemeSession() {
  if (isolatedSessionSnapshot) return
  isolatedSessionSnapshot = {
    family: activeFamily.value,
    states: {
      'industrial-hud': cloneFamilyState(familyStates['industrial-hud']),
      'scientific-pro': cloneFamilyState(familyStates['scientific-pro']),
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
  familyStates['industrial-hud'] = cloneFamilyState(snap.states['industrial-hud'])
  familyStates['scientific-pro'] = cloneFamilyState(snap.states['scientific-pro'])
  activeFamily.value = snap.family
  syncActiveFamilyToDom()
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
 * prefers an enclosing <TwinStyleScope> provider,
 * falling back transparently to the global useTwinTheme() state.
 */
export function useTwinScope(): TwinStyleScopeContext {
  const injected = inject(TWIN_STYLE_SCOPE_KEY, null)
  if (injected) return injected
  const globalTokens = computed(() => {
    const st = familyStates[activeFamily.value]
    return resolveThemeTokens(st.theme, st.overrides)
  })
  return {
    family: computed(() => activeFamily.value),
    themeName: computed(() => familyStates[activeFamily.value].theme),
    density: computed(() => familyStates[activeFamily.value].density),
    tokens: globalTokens,
    isScoped: false,
  }
}

export function useTwinTheme(scopeFamily?: TwinStyleFamily) {
  const resolvedFamily = computed<TwinStyleFamily>(() => scopeFamily ?? activeFamily.value)
  const themeName = computed<TwinThemeName>(() => familyStates[resolvedFamily.value].theme)
  const density = computed<TwinDensity>(() => familyStates[resolvedFamily.value].density)
  const overrides = computed<TwinThemeOverrides>(() => familyStates[resolvedFamily.value].overrides)
  const accentContrastWarning = computed<string | null>(
    () => familyStates[resolvedFamily.value].accentContrastWarning,
  )
  const tokens = computed(() => resolveThemeTokens(themeName.value, overrides.value))

  function scopedSetTheme(theme: TwinThemeName, clearAccent = true) {
    if (scopeFamily) {
      setFamilyTwinTheme(scopeFamily, theme, clearAccent)
    } else {
      setTwinTheme(theme, clearAccent)
    }
  }

  function scopedSetDensity(nextDensity: TwinDensity) {
    setFamilyTwinDensity(resolvedFamily.value, nextDensity)
  }

  function scopedUpdateOverrides(patch: Partial<TwinThemeOverrides>) {
    return updateFamilyTwinThemeOverrides(resolvedFamily.value, patch)
  }

  function scopedResetTheme() {
    resetFamilyTwinTheme(resolvedFamily.value)
  }

  function exportConfigJson(): string {
    return JSON.stringify(
      {
        version: 2,
        family: resolvedFamily.value,
        density: density.value,
        theme: themeName.value,
        overrides: overrides.value,
        resolvedTokens: tokens.value,
      },
      null,
      2,
    )
  }

  return {
    family: resolvedFamily,
    density,
    themeName,
    overrides,
    tokens,
    themeVersion,
    accentContrastWarning,
    setTwinTheme: scopedSetTheme,
    setTwinFamily,
    setTwinDensity: scopedSetDensity,
    updateTwinThemeOverrides: scopedUpdateOverrides,
    resetTwinTheme: scopedResetTheme,
    exportConfigJson,
  }
}
