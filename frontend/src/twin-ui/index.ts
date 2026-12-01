/**
 * TwinUI Public Barrel Export (P1 Core Catalog + UI-01 Layouts + 10 Header Styles + 16 Dynamic Charts + Theme Engine)
 * Strict boundary: exports reusable UI primitives, layouts, chart presets, and tokens only.
 */

export {
  INDUSTRIAL_HUD_TOKENS,
  TWIN_ACCENT_SWATCHES,
  TWIN_ALL_THEME_LIST,
  TWIN_GEOMETRY_PRESETS,
  TWIN_INDUSTRIAL_THEME_LIST,
  TWIN_SCIENTIFIC_THEME_LIST,
  TWIN_THEME_LIST,
  TWIN_THEME_PRESETS,
  hexToRgbTriplet,
  tokensToCssVars,
} from './themes/tokens'
export type {
  TwinDensity,
  TwinDesignTokens,
  TwinGeometryPreset,
  TwinPanelVariant,
  TwinStatusKind,
  TwinStyleFamily,
  TwinThemeName,
} from './themes/tokens'

export {
  SCIENTIFIC_PRO_ACCENT_SWATCHES,
  SCIENTIFIC_PRO_BLUE_TOKENS,
  SCIENTIFIC_PRO_CHART_PALETTE,
  SCIENTIFIC_PRO_SCHEMA,
  computeContrastRatio,
  evaluateAccentContrast,
  relativeLuminance,
  scientificProTokensToCssVars,
} from './themes/scientific-pro.tokens'
export type {
  AccentContrastEvaluation,
  ScientificProSemanticColors,
} from './themes/scientific-pro.tokens'

export {
  TWIN_STYLE_SCOPE_KEY,
  applyTwinThemeToDom,
  enterIsolatedThemeSession,
  exitIsolatedThemeSession,
  initTwinThemeFromStorage,
  provideTwinStyleScope,
  resetFamilyTwinTheme,
  resetTwinTheme,
  resolveThemeTokens,
  setFamilyTwinDensity,
  setFamilyTwinTheme,
  setTwinDensity,
  setTwinFamily,
  setTwinTheme,
  updateFamilyTwinThemeOverrides,
  updateTwinThemeOverrides,
  useTwinScope,
  useTwinTheme,
} from './themes/useTwinTheme'
export type { TwinStyleScopeContext, TwinThemeOverrides } from './themes/useTwinTheme'
export { default as TwinStyleScope } from './themes/TwinStyleScope.vue'
export type { TwinStyleScopeProps } from './themes/TwinStyleScope.vue'

export { useReducedMotion, setGlobalMotionMode, getGlobalMotionMode } from './animations/useReducedMotion'
export type { MotionPreferenceMode } from './animations/useReducedMotion'
export { useNumberTween } from './animations/useNumberTween'
export type { NumberTweenOptions } from './animations/useNumberTween'
export { useVisibilityPause } from './animations/useVisibilityPause'
export { TWIN_MOTION_PRESETS } from './animations/motionPresets'
export type { TwinMotionCatalogItem, TwinMotionPresetId } from './animations/motionPresets'
export { default as TwinMotion } from './animations/TwinMotion.vue'
export type { TwinMotionProps } from './animations/TwinMotion.vue'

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
export {
  ALL_THEMES_LABEL,
  INDUSTRIAL_HUD_THEMES_LABEL,
  REVIEW_STATUS_META,
  SCIENTIFIC_PRO_THEMES_LABEL,
} from './registry/styleRegistry'
export type { TwinStyleRegistryItem, TwinStyleReviewStatus } from './registry/styleRegistry'
export { SCIENTIFIC_PRO_VARIANTS } from './registry/scientificProVariants'
export type {
  ScientificButtonVariant,
  ScientificDividerVariant,
  ScientificHeaderVariant,
  ScientificPanelVariant,
  ScientificTitleVariant,
} from './registry/scientificProVariants'
export { default as ScientificHeader } from './components/header/ScientificHeader.vue'
export type { ScientificHeaderProps } from './components/header/ScientificHeader.vue'

export {
  TWIN_PANEL_FRAMES,
  resolveDefaultFrameForVariant,
} from './decorations/panelFrames'
export type { TwinPanelFrameId, TwinPanelFrameMeta } from './decorations/panelFrames'
export { default as TwinPanelFrame } from './decorations/TwinPanelFrame.vue'
export type { TwinPanelFrameProps } from './decorations/TwinPanelFrame.vue'

export {
  TWIN_TITLE_STYLES,
  TWIN_DIVIDER_STYLES,
} from './decorations/titleStyles'
export type {
  TwinDividerStyleId,
  TwinDividerStyleMeta,
  TwinTitleStyleId,
  TwinTitleStyleMeta,
} from './decorations/titleStyles'
export { default as TwinSectionTitle } from './decorations/TwinSectionTitle.vue'
export type { TwinSectionTitleProps } from './decorations/TwinSectionTitle.vue'
export { default as TwinDivider } from './decorations/TwinDivider.vue'
export type { TwinDividerProps } from './decorations/TwinDivider.vue'

export { default as TwinHeader } from './components/TwinHeader.vue'
export { default as TwinPanel } from './components/TwinPanel.vue'
export type { TwinPanelProps } from './components/TwinPanel.vue'
export { default as TwinButton } from './components/TwinButton.vue'
export type { TwinButtonProps, TwinButtonSize, TwinButtonTone, TwinButtonVariant } from './components/TwinButton.vue'
export { default as TwinSegmented } from './components/TwinSegmented.vue'
export type { TwinSegmentedOption, TwinSegmentedProps } from './components/TwinSegmented.vue'
export { default as TwinSwitch } from './components/TwinSwitch.vue'
export type { TwinSwitchProps } from './components/TwinSwitch.vue'
export { default as TwinSlider } from './components/TwinSlider.vue'
export type { TwinSliderProps } from './components/TwinSlider.vue'
export { default as TwinCheckbox } from './components/TwinCheckbox.vue'
export type { TwinCheckboxProps } from './components/TwinCheckbox.vue'
export { default as TwinSelect } from './components/TwinSelect.vue'
export type { TwinSelectOption, TwinSelectProps } from './components/TwinSelect.vue'
export { default as TwinStatusTag } from './components/TwinStatusTag.vue'
export { default as TwinMetric } from './components/TwinMetric.vue'
export type { TwinDataQuality, TwinMetricDisplayStyle, TwinMetricProps } from './components/TwinMetric.vue'
export { default as TwinMetricGrid } from './components/TwinMetricGrid.vue'
export type { TwinMetricGridItem, TwinMetricGridProps } from './components/TwinMetricGrid.vue'
export { default as TwinTable } from './components/TwinTable.vue'
export type { TwinSortOrder, TwinTableColumn, TwinTableProps, TwinTableVariant } from './components/TwinTable.vue'
export { default as TwinModuleSwitcher } from './components/TwinModuleSwitcher.vue'
export type { TwinModuleSwitcherProps, TwinSwitcherOption } from './components/TwinModuleSwitcher.vue'
export { default as TwinTimeController } from './components/TwinTimeController.vue'
export type { TwinTimeControllerProps, TwinTimeLayout, TwinTimeMode } from './components/TwinTimeController.vue'
export { default as TwinThemeCustomizer } from './components/TwinThemeCustomizer.vue'
export type { TwinThemeCustomizerProps } from './components/TwinThemeCustomizer.vue'

export { TWIN_CHART_THEMES, resolveChartStyleProfile } from './charts/chartThemes'
export type { ResolvedChartStyleProfile, TwinChartThemeMeta, TwinChartVisualTheme } from './charts/chartThemes'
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
export type { TwinLayerControlProps, TwinLayerItem, TwinLayerLayout } from './gis/TwinLayerControl.vue'
export { default as TwinLegend } from './gis/TwinLegend.vue'
export type { TwinLegendColorbar, TwinLegendItem, TwinLegendProps, TwinLegendSymbol } from './gis/TwinLegend.vue'
export { default as TwinMapToolbar } from './gis/TwinMapToolbar.vue'
export type { TwinMapAction, TwinMapToolbarProps } from './gis/TwinMapToolbar.vue'
export { default as TwinBasemapPicker } from './gis/TwinBasemapPicker.vue'
export type { TwinBasemapOption, TwinBasemapPickerProps } from './gis/TwinBasemapPicker.vue'
export { default as TwinViewPresetBar } from './gis/TwinViewPresetBar.vue'
export type { TwinViewPresetBarProps, TwinViewPresetItem } from './gis/TwinViewPresetBar.vue'

export { default as TwinSpatialMarker } from './spatial/TwinSpatialMarker.vue'
export type { TwinSpatialMarkerKind, TwinSpatialMarkerProps } from './spatial/TwinSpatialMarker.vue'
export { default as TwinCalloutLabel } from './spatial/TwinCalloutLabel.vue'
export type { TwinCalloutLabelProps } from './spatial/TwinCalloutLabel.vue'
export { default as TwinFloatingInfoCard } from './spatial/TwinFloatingInfoCard.vue'
export type { TwinFloatingInfoCardProps, TwinInfoRow } from './spatial/TwinFloatingInfoCard.vue'
