/**
 * TwinUI Public Barrel Export (P1 Core Catalog + UI-01 Layouts + 10 Header Styles + 16 Dynamic Charts + Theme Engine)
 * Strict boundary: exports reusable UI primitives, layouts, chart presets, and tokens only.
 */

export {
  INDUSTRIAL_HUD_TOKENS,
  TWIN_ACCENT_SWATCHES,
  TWIN_GEOMETRY_PRESETS,
  TWIN_THEME_LIST,
  TWIN_THEME_PRESETS,
  hexToRgbTriplet,
  tokensToCssVars,
} from './themes/tokens'
export type {
  TwinDesignTokens,
  TwinGeometryPreset,
  TwinPanelVariant,
  TwinStatusKind,
  TwinThemeName,
} from './themes/tokens'

export {
  applyTwinThemeToDom,
  initTwinThemeFromStorage,
  resetTwinTheme,
  resolveThemeTokens,
  setTwinTheme,
  updateTwinThemeOverrides,
  useTwinTheme,
} from './themes/useTwinTheme'
export type { TwinThemeOverrides } from './themes/useTwinTheme'

export { useReducedMotion, setGlobalMotionMode, getGlobalMotionMode } from './animations/useReducedMotion'
export type { MotionPreferenceMode } from './animations/useReducedMotion'
export { useNumberTween } from './animations/useNumberTween'
export type { NumberTweenOptions } from './animations/useNumberTween'

export { TWIN_LAYOUT_PRESETS } from './layouts/layoutPresets'
export type { TwinGridPreset, TwinLayoutId, TwinLayoutPresetMeta, TwinLayoutStatus } from './layouts/layoutPresets'
export { default as TwinLayout } from './layouts/TwinLayout.vue'
export { default as TwinScreenLayout } from './layouts/TwinScreenLayout.vue'

export { TWIN_HEADER_VARIANTS } from './components/headerVariants'
export type {
  TwinHeaderFx,
  TwinHeaderPulseMode,
  TwinHeaderVariant,
  TwinHeaderVariantMeta,
} from './components/headerVariants'
export { default as TwinHeader } from './components/TwinHeader.vue'
export { default as TwinPanel } from './components/TwinPanel.vue'
export { default as TwinStatusTag } from './components/TwinStatusTag.vue'
export { default as TwinMetric } from './components/TwinMetric.vue'
export type { TwinDataQuality, TwinMetricProps } from './components/TwinMetric.vue'
export { default as TwinMetricGrid } from './components/TwinMetricGrid.vue'
export type { TwinMetricGridItem, TwinMetricGridProps } from './components/TwinMetricGrid.vue'
export { default as TwinTable } from './components/TwinTable.vue'
export type { TwinSortOrder, TwinTableColumn, TwinTableProps } from './components/TwinTable.vue'
export { default as TwinModuleSwitcher } from './components/TwinModuleSwitcher.vue'
export type { TwinModuleSwitcherProps, TwinSwitcherOption } from './components/TwinModuleSwitcher.vue'
export { default as TwinTimeController } from './components/TwinTimeController.vue'
export type { TwinTimeControllerProps, TwinTimeMode } from './components/TwinTimeController.vue'
export { default as TwinThemeCustomizer } from './components/TwinThemeCustomizer.vue'
export type { TwinThemeCustomizerProps } from './components/TwinThemeCustomizer.vue'

export { TWIN_CHART_PRESETS, buildTwinChartOption } from './charts/presets'
export type {
  TwinChartDataInput,
  TwinChartPresetKind,
  TwinChartPresetMeta,
  TwinSeriesInput,
  TwinThresholdBand,
} from './charts/presets'
export { default as TwinChart } from './charts/TwinChart.vue'

export { default as TwinLayerControl } from './gis/TwinLayerControl.vue'
export type { TwinLayerControlProps, TwinLayerItem } from './gis/TwinLayerControl.vue'
export { default as TwinLegend } from './gis/TwinLegend.vue'
export type { TwinLegendItem, TwinLegendProps, TwinLegendSymbol } from './gis/TwinLegend.vue'
export { default as TwinMapToolbar } from './gis/TwinMapToolbar.vue'
export type { TwinMapAction, TwinMapToolbarProps } from './gis/TwinMapToolbar.vue'
