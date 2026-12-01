<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Copy, Palette, RotateCcw } from '@lucide/vue'
import {
  TWIN_ACCENT_SWATCHES,
  TWIN_GEOMETRY_PRESETS,
  TWIN_THEME_LIST,
  type TwinGeometryPreset,
  type TwinThemeName,
} from '../themes/tokens'
import { useTwinTheme } from '../themes/useTwinTheme'

export interface TwinThemeCustomizerProps {
  compact?: boolean
}

withDefaults(defineProps<TwinThemeCustomizerProps>(), {
  compact: false,
})

const {
  themeName,
  overrides,
  tokens,
  setTwinTheme,
  updateTwinThemeOverrides,
  resetTwinTheme,
  exportConfigJson,
} = useTwinTheme()

const copied = ref(false)

const currentAccent = computed(() => overrides.value.accent ?? tokens.value.colors.accent)
const currentOpacity = computed(() => overrides.value.panelOpacity ?? tokens.value.geometry.panelOpacity)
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
    <div class="tc-block">
      <div class="tc-head">
        <span class="tc-title">
          <Palette :size="14" aria-hidden="true" />
          <span>1. 一键预设风格（整站顶栏 / 面板 / 按钮 / 图表同步联动）</span>
        </span>
        <div class="tc-actions">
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

      <div class="preset-grid">
        <button
          v-for="preset in TWIN_THEME_LIST"
          :key="preset.theme"
          type="button"
          class="preset-card twin-focus-ring"
          :class="{ 'preset-card--active': themeName === preset.theme }"
          :data-testid="`theme-preset-${preset.theme}`"
          @click="setTwinTheme(preset.theme as TwinThemeName)"
        >
          <span class="preset-card__swatches" aria-hidden="true">
            <span class="sw" :style="{ background: preset.colors.canvas }" />
            <span class="sw" :style="{ background: preset.colors.panel }" />
            <span class="sw sw--accent" :style="{ background: preset.colors.accent }" />
          </span>
          <span class="preset-card__info">
            <strong>{{ preset.label }}</strong>
            <span>{{ preset.description }}</span>
          </span>
        </button>
      </div>
    </div>

    <div class="tc-row">
      <div class="tc-block">
        <div class="tc-label">2. 主高亮色（改 1 色自动派生全套边框与发光色）</div>
        <div class="swatch-strip">
          <button
            v-for="sw in TWIN_ACCENT_SWATCHES"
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
      </div>

      <div class="tc-block">
        <div class="tc-label">3. 几何边角风格</div>
        <div class="geo-strip">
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
        </div>
        <input
          type="range"
          class="opacity-range"
          min="0.6"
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
  cursor: pointer;
}

.tc-mini-btn:hover {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-text);
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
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
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    transform var(--twin-motion-hover) var(--twin-ease-hud);
}

.preset-card:hover {
  border-color: var(--twin-color-accent);
  transform: translateY(-1px);
}

.preset-card--active {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  box-shadow: inset 0 -2px 0 var(--twin-color-accent);
}

.preset-card__swatches {
  display: inline-flex;
  gap: 4px;
}

.sw {
  width: 18px;
  height: 12px;
  border: 1px solid rgba(148, 163, 184, 0.45);
}

.sw--accent {
  width: 28px;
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

.opacity-range {
  width: 100%;
  accent-color: var(--twin-color-accent);
}

@media (max-width: 1360px) {
  .preset-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tc-row {
    grid-template-columns: 1fr;
  }
}
</style>
