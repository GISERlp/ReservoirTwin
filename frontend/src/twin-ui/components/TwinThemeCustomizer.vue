<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle, Check, Copy, Palette, RotateCcw } from '@lucide/vue'
import {
  TWIN_ACCENT_SWATCHES,
  TWIN_GEOMETRY_PRESETS,
  TWIN_INDUSTRIAL_THEME_LIST,
  TWIN_SCIENTIFIC_THEME_LIST,
  type TwinDensity,
  type TwinGeometryPreset,
  type TwinStyleFamily,
  type TwinThemeName,
} from '../themes/tokens'
import { SCIENTIFIC_PRO_ACCENT_SWATCHES } from '../themes/scientific-pro.tokens'
import {
  resetFamilyTwinTheme,
  setFamilyTwinDensity,
  setFamilyTwinTheme,
  updateFamilyTwinThemeOverrides,
  useTwinTheme,
} from '../themes/useTwinTheme'

export interface TwinThemeCustomizerProps {
  compact?: boolean
  /**
   * When specified, strictly isolates the customizer to one design family:
   * - 'industrial-hud': shows ONLY Industrial HUD dark presets & mechanical controls (zero Scientific Pro elements, zero light-glass)
   * - 'scientific-pro': shows ONLY Scientific Pro light presets & WCAG AA controls (zero Industrial HUD elements)
   */
  family?: TwinStyleFamily
  /**
   * 'docs-light': pure clean website white style that NEVER changes colors when the preview theme switches.
   * 'themed': inherits active TwinUI CSS variables (for embedding inside standalone apps).
   */
  appearance?: 'themed' | 'docs-light'
}

const props = withDefaults(defineProps<TwinThemeCustomizerProps>(), {
  compact: false,
  family: undefined,
  appearance: 'themed',
})

const globalTheme = useTwinTheme()
const industrialTheme = useTwinTheme('industrial-hud')
const scientificTheme = useTwinTheme('scientific-pro')

const copied = ref(false)

const targetFamily = computed<TwinStyleFamily>(() => props.family ?? globalTheme.family.value)
const isScientific = computed(() => targetFamily.value === 'scientific-pro')

const activeStore = computed(() =>
  isScientific.value ? scientificTheme : industrialTheme,
)

const themeName = computed(() => activeStore.value.themeName.value)
const density = computed(() => activeStore.value.density.value)
const overrides = computed(() => activeStore.value.overrides.value)
const tokens = computed(() => activeStore.value.tokens.value)
const accentContrastWarning = computed(() => activeStore.value.accentContrastWarning.value)

const familyPresets = computed(() =>
  isScientific.value ? TWIN_SCIENTIFIC_THEME_LIST : TWIN_INDUSTRIAL_THEME_LIST,
)

const currentAccent = computed(() => overrides.value.accent ?? tokens.value.colors.accent)
const currentOpacity = computed(() => overrides.value.panelOpacity ?? tokens.value.geometry.panelOpacity)
const activeSwatches = computed(() =>
  isScientific.value ? SCIENTIFIC_PRO_ACCENT_SWATCHES : TWIN_ACCENT_SWATCHES,
)
const minOpacity = computed(() => (isScientific.value ? 0.92 : 0.6))

const currentGeo = computed<TwinGeometryPreset>(() => {
  if (overrides.value.geometryPreset) return overrides.value.geometryPreset
  if (tokens.value.geometry.radiusPx >= 4) return 'soft-glass'
  if (tokens.value.geometry.cutCornerPx >= 9) return 'chamfer-lg'
  if (tokens.value.geometry.cutCornerPx >= 4) return 'chamfer-sm'
  return 'sharp'
})

function onPickPreset(theme: TwinThemeName) {
  setFamilyTwinTheme(targetFamily.value, theme)
}

function onPickDensity(next: TwinDensity) {
  setFamilyTwinDensity(targetFamily.value, next)
}

function handleAccentPick(hex: string) {
  updateFamilyTwinThemeOverrides(targetFamily.value, { accent: hex })
}

function handleAccentInput(event: Event) {
  const val = (event.target as HTMLInputElement).value
  updateFamilyTwinThemeOverrides(targetFamily.value, { accent: val })
}

function handleGeometryPick(geo: TwinGeometryPreset) {
  updateFamilyTwinThemeOverrides(targetFamily.value, { geometryPreset: geo })
}

function handleOpacityInput(event: Event) {
  const val = Number((event.target as HTMLInputElement).value)
  updateFamilyTwinThemeOverrides(targetFamily.value, { panelOpacity: val })
}

function handleReset() {
  resetFamilyTwinTheme(targetFamily.value)
}

async function copyThemeJson() {
  try {
    await navigator.clipboard.writeText(activeStore.value.exportConfigJson())
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <div
    class="theme-customizer"
    :class="{
      'theme-customizer--compact': compact,
      'theme-customizer--docs-light': appearance === 'docs-light',
    }"
    :data-customizer-family="targetFamily"
    data-testid="twin-theme-customizer"
  >
    <!-- Header Bar: Single Family Title + Density / Export / Reset (NO cross-family mixing) -->
    <div class="tc-family-bar">
      <div class="tc-family-group">
        <span class="tc-title">
          <Palette :size="14" aria-hidden="true" />
          <span>
            {{ isScientific ? 'Scientific Pro · 科研浅色主题配置（独立作用域）' : 'Industrial HUD · 工业深色主题配置（独立作用域）' }}
          </span>
        </span>
      </div>

      <div class="tc-actions">
        <div class="density-pills" role="group" aria-label="界面密度">
          <button
            type="button"
            class="tc-mini-btn twin-focus-ring"
            :class="{ 'tc-mini-btn--active': density === 'comfortable' }"
            @click="onPickDensity('comfortable')"
          >
            标准密度
          </button>
          <button
            type="button"
            class="tc-mini-btn twin-focus-ring"
            :class="{ 'tc-mini-btn--active': density === 'compact' }"
            @click="onPickDensity('compact')"
          >
            紧凑密度
          </button>
        </div>
        <button type="button" class="tc-mini-btn twin-focus-ring" data-testid="theme-export-btn" @click="copyThemeJson">
          <Check v-if="copied" :size="12" />
          <Copy v-else :size="12" />
          <span>{{ copied ? '已复制 JSON' : '导出主题 JSON' }}</span>
        </button>
        <button type="button" class="tc-mini-btn twin-focus-ring" data-testid="theme-reset-btn" @click="handleReset">
          <RotateCcw :size="12" />
          <span>恢复默认</span>
        </button>
      </div>
    </div>

    <!-- Step 1: Family-Exclusive Theme Presets -->
    <div class="tc-block">
      <div class="tc-head">
        <span class="tc-label">
          {{ isScientific ? '1. 科研主题预设（中性浅灰画布 + 纯白纸面）' : '1. 工业深色主题预设（4 套专属深色控制台主题）' }}
        </span>
      </div>

      <div
        class="preset-grid"
        :class="isScientific ? 'preset-grid--sp' : 'preset-grid--hud'"
      >
        <button
          v-for="preset in familyPresets"
          :key="preset.theme"
          type="button"
          class="preset-card twin-focus-ring"
          :class="{ 'preset-card--active': themeName === preset.theme }"
          :data-testid="`theme-preset-${preset.theme}`"
          @click="onPickPreset(preset.theme as TwinThemeName)"
        >
          <span class="preset-card__top">
            <span class="preset-card__swatches" aria-hidden="true">
              <span class="sw" :style="{ background: preset.colors.canvas }" />
              <span class="sw" :style="{ background: preset.colors.panel }" />
              <span class="sw sw--accent" :style="{ background: preset.colors.accent }" />
            </span>
            <span class="preset-card__fam">
              {{ isScientific ? 'Scientific Pro' : 'Industrial HUD' }}
            </span>
          </span>
          <span class="preset-card__info">
            <strong>{{ preset.label }}</strong>
            <span>{{ preset.description }}</span>
          </span>
        </button>
      </div>
    </div>

    <!-- Step 2–4: Family-Exclusive Overrides -->
    <div class="tc-row" :class="{ 'tc-row--sp': isScientific }">
      <div class="tc-block">
        <div class="tc-label">
          {{ isScientific ? '2. 交互强调色（仅作用于关键交互，自动校验 WCAG AA ≥ 4.5:1）' : '2. 主高亮色（改 1 色自动派生全套边框与发光色）' }}
        </div>
        <div class="swatch-strip">
          <button
            v-for="sw in activeSwatches"
            :key="sw.id"
            type="button"
            class="accent-chip twin-focus-ring"
            :class="{ 'accent-chip--active': currentAccent.toLowerCase() === sw.hex.toLowerCase() }"
            :title="`${sw.label} ${sw.hex}`"
            :data-testid="`accent-swatch-${sw.id}`"
            @click="handleAccentPick(sw.hex)"
          >
            <span class="accent-chip__dot" :style="{ background: sw.hex }" />
            <span>{{ sw.label }}</span>
          </button>

          <label class="color-picker-wrap">
            <input
              type="color"
              class="color-picker"
              :value="currentAccent"
              aria-label="自定义高亮主色"
              @input="handleAccentInput"
            />
            <span class="twin-tabular">{{ currentAccent.toUpperCase() }}</span>
          </label>
        </div>
        <div v-if="accentContrastWarning" class="contrast-warn" role="alert" data-testid="accent-contrast-warning">
          <AlertTriangle :size="13" aria-hidden="true" />
          <span>{{ accentContrastWarning }}</span>
        </div>
      </div>

      <!-- Geometry style ONLY exists for Industrial HUD (zero chamfer concept in Scientific Pro) -->
      <div v-if="!isScientific" class="tc-block">
        <div class="tc-label">3. 几何边角风格</div>
        <div class="geo-strip">
          <button
            v-for="(geo, key) in TWIN_GEOMETRY_PRESETS"
            :key="key"
            type="button"
            class="geo-chip twin-focus-ring"
            :class="{ 'geo-chip--active': currentGeo === key }"
            @click="handleGeometryPick(key as TwinGeometryPreset)"
          >
            {{ geo.label }}
          </button>
        </div>
      </div>

      <div class="tc-block">
        <div class="tc-label">
          <span>{{ isScientific ? '3. 地图浮层不透明度：' : '4. 面板不透明度：' }}</span>
          <strong class="twin-tabular">{{ Math.round(currentOpacity * 100) }}%</strong>
          <span v-if="isScientific" class="tc-hint">（浅色浮层下限 92%）</span>
        </div>
        <input
          type="range"
          class="opacity-range"
          :min="minOpacity"
          max="1"
          step="0.02"
          :value="currentOpacity"
          aria-label="调整面板不透明度"
          @input="handleOpacityInput"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.theme-customizer {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tc-family-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--twin-color-border-subtle);
}

.tc-family-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.density-pills {
  display: inline-flex;
  gap: 4px;
}

.tc-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tc-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tc-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--twin-color-text);
}

.tc-actions {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tc-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: var(--twin-radius, 0px);
  cursor: pointer;
}

.tc-mini-btn:hover,
.tc-mini-btn--active {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  color: var(--twin-color-text);
}

.preset-grid {
  display: grid;
  gap: 10px;
}

.preset-grid--hud {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.preset-grid--sp {
  grid-template-columns: repeat(auto-fill, minmax(280px, 380px));
}

.preset-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  text-align: left;
  background: rgba(var(--twin-color-canvas-rgb), 0.65);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: var(--twin-radius, 0px);
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}

.preset-card:hover {
  border-color: var(--twin-color-accent);
}

.preset-card--active {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  box-shadow: inset 0 -2px 0 var(--twin-color-accent);
}

.preset-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.preset-card__fam {
  font-size: 10.5px;
  color: var(--twin-color-muted);
  white-space: nowrap;
}

.preset-card__swatches {
  display: inline-flex;
  gap: 3px;
}

.sw {
  width: 14px;
  height: 11px;
  border-radius: 2px;
  border: 1px solid rgba(148, 163, 184, 0.45);
}

.sw--accent {
  width: 22px;
}

.preset-card__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.preset-card__info strong {
  font-size: 12.5px;
  color: var(--twin-color-text);
}

.preset-card__info span {
  font-size: 11.5px;
  color: var(--twin-color-muted);
  line-height: 1.45;
}

.tc-row {
  display: grid;
  grid-template-columns: 1.45fr 1.2fr 0.75fr;
  gap: 14px;
  align-items: start;
}

.tc-row--sp {
  grid-template-columns: 1.6fr 0.9fr;
}

.tc-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--twin-color-muted);
}

.tc-hint {
  font-size: 11px;
  color: var(--twin-color-muted);
}

.swatch-strip,
.geo-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.accent-chip,
.geo-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-structure);
  border-radius: var(--twin-radius, 0px);
  cursor: pointer;
}

.accent-chip--active,
.geo-chip--active {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.accent-chip__dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  flex-shrink: 0;
}

.color-picker-wrap {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  font-size: 11.5px;
  color: var(--twin-color-text);
  border: 1px solid var(--twin-color-structure);
  border-radius: var(--twin-radius, 0px);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  cursor: pointer;
}

.color-picker {
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.contrast-warn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  font-size: 11.5px;
  color: #b4232c;
  background: #fcebed;
  border: 1px solid rgba(180, 35, 44, 0.35);
  border-radius: 4px;
}

.opacity-range {
  width: 100%;
  accent-color: var(--twin-color-accent);
}

/* =====================================================================
   PURE WEBSITE DOCS-LIGHT APPEARANCE
   100% decoupled from TwinUI CSS variables — NEVER switches with theme!
   ===================================================================== */
.theme-customizer--docs-light {
  color: #0f172a;
}

.theme-customizer--docs-light .tc-family-bar {
  border-bottom-color: #e2e8f0;
}

.theme-customizer--docs-light .tc-title {
  color: #0f172a;
}

.theme-customizer--docs-light .tc-label,
.theme-customizer--docs-light .tc-hint,
.theme-customizer--docs-light .preset-card__fam {
  color: #475569;
}

.theme-customizer--docs-light .tc-mini-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  border-radius: 6px;
  color: #334155;
  font-weight: 500;
}

.theme-customizer--docs-light .tc-mini-btn:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #0f172a;
}

.theme-customizer--docs-light .tc-mini-btn--active {
  background: #eff6ff;
  border-color: #245db5;
  color: #245db5;
  font-weight: 600;
}

.theme-customizer--docs-light .preset-card {
  background: #ffffff;
  border-color: #e2e8f0;
  border-radius: 8px;
}

.theme-customizer--docs-light .preset-card:hover {
  background: #f8fafc;
  border-color: #94a3b8;
}

.theme-customizer--docs-light .preset-card--active {
  background: #eff6ff;
  border-color: #245db5;
  box-shadow: 0 0 0 1px #245db5;
}

.theme-customizer--docs-light .preset-card__info strong {
  color: #0f172a;
}

.theme-customizer--docs-light .preset-card__info span {
  color: #64748b;
}

.theme-customizer--docs-light .accent-chip,
.theme-customizer--docs-light .geo-chip {
  background: #ffffff;
  border-color: #cbd5e1;
  border-radius: 6px;
  color: #334155;
}

.theme-customizer--docs-light .accent-chip:hover,
.theme-customizer--docs-light .geo-chip:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #0f172a;
}

.theme-customizer--docs-light .accent-chip--active,
.theme-customizer--docs-light .geo-chip--active {
  background: #eff6ff;
  border-color: #245db5;
  color: #245db5;
  font-weight: 600;
}

.theme-customizer--docs-light .color-picker-wrap {
  background: #ffffff;
  border-color: #cbd5e1;
  border-radius: 6px;
  color: #0f172a;
}

.theme-customizer--docs-light .opacity-range {
  accent-color: #245db5;
}

@media (max-width: 1280px) {
  .preset-grid--hud {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .tc-row,
  .tc-row--sp {
    grid-template-columns: 1fr;
  }
}
</style>
