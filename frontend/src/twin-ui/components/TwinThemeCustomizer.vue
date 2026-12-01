<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle, Check, Copy, Palette, RotateCcw } from '@lucide/vue'
import {
  TWIN_ACCENT_SWATCHES,
  TWIN_GEOMETRY_PRESETS,
  TWIN_SCIENTIFIC_THEME_LIST,
  TWIN_THEME_LIST,
  type TwinDensity,
  type TwinGeometryPreset,
  type TwinStyleFamily,
  type TwinThemeName,
} from '../themes/tokens'
import { SCIENTIFIC_PRO_ACCENT_SWATCHES } from '../themes/scientific-pro.tokens'
import { useTwinTheme } from '../themes/useTwinTheme'

export interface TwinThemeCustomizerProps {
  compact?: boolean
}

withDefaults(defineProps<TwinThemeCustomizerProps>(), {
  compact: false,
})

const {
  family,
  density,
  themeName,
  overrides,
  tokens,
  accentContrastWarning,
  setTwinFamily,
  setTwinDensity,
  setTwinTheme,
  updateTwinThemeOverrides,
  resetTwinTheme,
  exportConfigJson,
} = useTwinTheme()

const copied = ref(false)

const isScientific = computed(() => family.value === 'scientific-pro')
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

function handleAccentInput(event: Event) {
  const val = (event.target as HTMLInputElement).value
  updateTwinThemeOverrides({ accent: val })
}

function handleOpacityInput(event: Event) {
  const val = Number((event.target as HTMLInputElement).value)
  updateTwinThemeOverrides({ panelOpacity: val })
}

async function copyThemeJson() {
  try {
    await navigator.clipboard.writeText(exportConfigJson())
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
  <div class="theme-customizer" :class="{ 'theme-customizer--compact': compact }" data-testid="twin-theme-customizer">
    <!-- Step 0: Independent Design Language Family & Density Switcher -->
    <div class="tc-family-bar">
      <div class="tc-family-group">
        <span class="tc-title">
          <Palette :size="14" aria-hidden="true" />
          <span>设计语言系列（平行独立，互不污染）</span>
        </span>
        <div class="family-pills" role="radiogroup" aria-label="选择设计语言家族">
          <button
            type="button"
            role="radio"
            class="family-pill twin-focus-ring"
            :class="{ 'family-pill--active': family === 'industrial-hud' }"
            :aria-checked="family === 'industrial-hud'"
            data-testid="family-switch-industrial-hud"
            @click="setTwinFamily('industrial-hud' as TwinStyleFamily)"
          >
            <strong>Industrial HUD</strong>
            <span>深色工业控制台系列（5 预设含旧 light-glass）</span>
          </button>
          <button
            type="button"
            role="radio"
            class="family-pill twin-focus-ring"
            :class="{ 'family-pill--active': family === 'scientific-pro' }"
            :aria-checked="family === 'scientific-pro'"
            data-testid="family-switch-scientific-pro"
            @click="setTwinFamily('scientific-pro' as TwinStyleFamily)"
          >
            <strong>Scientific Pro · 候选</strong>
            <span>独立浅色科研与 GIS 工作台设计语言</span>
          </button>
        </div>
      </div>

      <div class="tc-actions">
        <div class="density-pills" role="group" aria-label="界面密度">
          <button
            type="button"
            class="tc-mini-btn twin-focus-ring"
            :class="{ 'tc-mini-btn--active': density === 'comfortable' }"
            @click="setTwinDensity('comfortable' as TwinDensity)"
          >
            标准密度
          </button>
          <button
            type="button"
            class="tc-mini-btn twin-focus-ring"
            :class="{ 'tc-mini-btn--active': density === 'compact' }"
            @click="setTwinDensity('compact' as TwinDensity)"
          >
            紧凑密度
          </button>
        </div>
        <button type="button" class="tc-mini-btn twin-focus-ring" data-testid="theme-export-btn" @click="copyThemeJson">
          <Check v-if="copied" :size="12" />
          <Copy v-else :size="12" />
          <span>{{ copied ? '已复制 JSON' : '导出主题 JSON' }}</span>
        </button>
        <button type="button" class="tc-mini-btn twin-focus-ring" data-testid="theme-reset-btn" @click="resetTwinTheme">
          <RotateCcw :size="12" />
          <span>恢复默认</span>
        </button>
      </div>
    </div>

    <!-- Step 1: Presets -->
    <div class="tc-block">
      <div class="tc-head">
        <span class="tc-label">1. 一键预设风格（Industrial HUD 5 套兼容保留 + Scientific Pro 蓝白候选）</span>
      </div>

      <div class="preset-grid">
        <button
          v-for="preset in [...TWIN_THEME_LIST, ...TWIN_SCIENTIFIC_THEME_LIST]"
          :key="preset.theme"
          type="button"
          class="preset-card twin-focus-ring"
          :class="{
            'preset-card--active': themeName === preset.theme,
            'preset-card--sp': preset.family === 'scientific-pro',
          }"
          :data-testid="`theme-preset-${preset.theme}`"
          @click="setTwinTheme(preset.theme as TwinThemeName)"
        >
          <span class="preset-card__top">
            <span class="preset-card__swatches" aria-hidden="true">
              <span class="sw" :style="{ background: preset.colors.canvas }" />
              <span class="sw" :style="{ background: preset.colors.panel }" />
              <span class="sw sw--accent" :style="{ background: preset.colors.accent }" />
            </span>
            <span class="preset-card__fam">
              {{ preset.family === 'scientific-pro' ? 'Scientific Pro' : 'Industrial HUD' }}
            </span>
          </span>
          <span class="preset-card__info">
            <strong>{{ preset.label }}</strong>
            <span>{{ preset.description }}</span>
          </span>
        </button>
      </div>
    </div>

    <!-- Step 2–4: Overrides -->
    <div class="tc-row">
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
            @click="updateTwinThemeOverrides({ accent: sw.hex })"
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

      <div class="tc-block">
        <div class="tc-label">3. 几何边角风格</div>
        <div v-if="isScientific" class="sp-geo-note">
          Scientific Pro 固定采用 0px 切角 + 4px 轻圆角（浮窗上限 6px），不继承工业斜切角。
        </div>
        <div v-else class="geo-strip">
          <button
            v-for="(geo, key) in TWIN_GEOMETRY_PRESETS"
            :key="key"
            type="button"
            class="geo-chip twin-focus-ring"
            :class="{ 'geo-chip--active': currentGeo === key }"
            @click="updateTwinThemeOverrides({ geometryPreset: key as TwinGeometryPreset })"
          >
            {{ geo.label }}
          </button>
        </div>
      </div>

      <div class="tc-block">
        <div class="tc-label">
          <span>4. 面板不透明度：</span>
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

.family-pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}

.family-pill {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  padding: 5px 10px;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.7);
  color: var(--twin-color-text);
  border-radius: var(--twin-radius, 0px);
  cursor: pointer;
  text-align: left;
}

.family-pill strong {
  font-size: 12px;
  line-height: 16px;
}

.family-pill span {
  font-size: 10.5px;
  color: var(--twin-color-muted);
}

.family-pill--active {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.family-pill--active strong {
  color: var(--twin-color-accent);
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
  font-size: 12.5px;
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
  padding: 4px 9px;
  font-size: 11.5px;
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
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.preset-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px 10px;
  text-align: left;
  background: rgba(var(--twin-color-canvas-rgb), 0.65);
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: var(--twin-radius, 0px);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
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
  font-size: 10px;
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
  font-size: 12px;
  color: var(--twin-color-text);
}

.preset-card__info span {
  font-size: 11px;
  color: var(--twin-color-muted);
  line-height: 1.4;
}

.tc-row {
  display: grid;
  grid-template-columns: 1.45fr 1.2fr 0.75fr;
  gap: 14px;
  align-items: start;
}

.tc-label {
  font-size: 12px;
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
  padding: 4px 8px;
  font-size: 11.5px;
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
  padding: 2px 7px;
  font-size: 11px;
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

.sp-geo-note {
  padding: 7px 10px;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--twin-color-muted);
  background: var(--twin-sp-surface-subtle, rgba(var(--twin-color-canvas-rgb), 0.6));
  border: 1px solid var(--twin-color-border-subtle);
  border-radius: 4px;
}

.opacity-range {
  width: 100%;
  accent-color: var(--twin-color-accent);
}

@media (max-width: 1440px) {
  .preset-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tc-row {
    grid-template-columns: 1fr;
  }
}
</style>
