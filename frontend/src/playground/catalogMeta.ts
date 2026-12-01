/**
 * Deterministic DEMO fixtures and Props/Events/Slots API docs for TwinUI Studio (dev-only).
 * Explicitly marked DEMO — not real hydrological or engineering records.
 */

export interface StudioApiSpec {
  component: string
  props: string
  events: string
  slots: string
  snippet: string
}

export const STUDIO_API_DOCS: Record<string, StudioApiSpec> = {
  layouts: {
    component: 'TwinLayout',
    props: 'template (L01-L06), leftCollapsed, rightCollapsed, collapsibleSidebars, showTimeline, singleSide, gridPreset, telemetryColumns, contained',
    events: 'update:leftCollapsed, update:rightCollapsed',
    slots: 'header, scene, scene-overlay, left, right, toolbar, scene-switcher, timeline, bottom, popover, video-float, grid, telemetry',
    snippet: `<TwinLayout
  template="L02"
  v-model:left-collapsed="leftCollapsed"
  v-model:right-collapsed="rightCollapsed"
  :show-timeline="showTimeline"
>
  <template #header><TwinHeader title="示例标题" variant="wing-armada" /></template>
  <template #scene><!-- 空间画布插槽 --></template>
  <template #left><!-- 左侧等高悬浮栏 --></template>
  <template #right><!-- 右侧等高悬浮栏 --></template>
  <template #timeline><TwinTimeController v-model="t" /></template>
</TwinLayout>`,
  },
  headers: {
    component: 'TwinHeader (13 Monolithic 1:1 SVG Styles: 4 Full-Span Wing-Tech + 6 Clean Centered + 3 Left-Split)',
    props: 'title, subtitle, variant (wing-armada|telemetry-circuit|radar-horizon|cyber-turbine|reactor-spine|crown-reactor|command-console|horizon-wings|matrix-beam|minimal-tactical|left-forge|chassis-bridge|beacon-deck), timestamp, status, statusLabel, showBrandMark, compact, animated',
    events: '— (单向展示 + 交互插槽，左右科技翼自动测量槽位避让，全量随主题动态换色)',
    slots: 'brand, left, center, actions, right',
    snippet: `<TwinHeader
  title="黄河上游智慧水库数字孪生平台"
  subtitle="RESERVOIR TWIN · UPPER YELLOW RIVER"
  variant="wing-armada"
  timestamp="2026.12.01 11:00:00"
  status="normal"
  status-label="系统运行正常"
/>`,
  },
  panels: {
    component: 'TwinPanel',
    props: 'title, subtitle, variant (highlight|standard|structural|overlay), cutCorner, collapsible, collapsed, opacity, loading, sweep',
    events: 'update:collapsed, toggle',
    slots: 'icon, header, extra, default, footer',
    snippet: `<TwinPanel
  title="工业 HUD 容器"
  variant="highlight"
  :collapsible="true"
  :sweep="true"
  v-model:collapsed="collapsed"
>
  <!-- 任意内容插槽；cutCorner / opacity 默认跟随全局主题 -->
</TwinPanel>`,
  },
  metrics: {
    component: 'TwinMetric / TwinMetricGrid / TwinStatusTag',
    props: 'label, value (number|null), unit, precision, quality (valid|stale|missing|invalid|unknown), trend, animate, demo',
    events: '— (单向数据流)',
    slots: 'icon, sparkline, extra',
    snippet: `<TwinMetricGrid :columns="2" :gap="10">
  <TwinMetric
    label="DEMO 指标 A"
    :value="128.45"
    unit="m"
    :trend="0.32"
    trend-label="较上周期"
    quality="valid"
    demo
  />
  <TwinMetric label="未接入测点" :value="null" unit="m³/s" quality="missing" />
</TwinMetricGrid>`,
  },
  table: {
    component: 'TwinTable',
    props: 'columns, rows, rowKey, selectedKey, sortBy, sortOrder, loading, emptyText, compact, maxHeight',
    events: 'select(key, row), sort-change({ key, order })',
    slots: 'cell-<key>, empty',
    snippet: `<TwinTable
  :columns="columns"
  :rows="rows"
  row-key="id"
  :selected-key="selectedId"
  :sort-by="sortBy"
  :sort-order="sortOrder"
  @select="(id) => (selectedId = id)"
  @sort-change="onSort"
/>`,
  },
  charts: {
    component: 'TwinChart (16 Dynamic ECharts 6 Presets)',
    props: 'kind (C01–C16 | custom), data, option, height, loading, empty, errorText, demo',
    events: 'point-select, error',
    slots: '— (主题响应式重绘 + ResizeObserver 自适应 + 自动销毁)',
    snippet: `<TwinChart
  kind="C10"
  height="220px"
  :data="{
    categories: ['02h', '06h', '10h', '14h', '18h', '22h'],
    unit: 'm³/s',
    secondaryUnit: 'mm',
    series: [
      { name: '降雨量(倒置)', data: [4, 18, 32, 14, 6, 2] },
      { name: '入库径流', data: [210, 260, 390, 480, 360, 290] }
    ]
  }"
  demo
/>`,
  },
  gis: {
    component: 'TwinLayerControl / TwinLegend / TwinMapToolbar',
    props: 'layers, checkedKeys | items, columns | actions, activeIds, disabledIds, orientation',
    events: 'update:checkedKeys, toggle | action(id)',
    slots: 'default (TwinLegend)',
    snippet: `<TwinLayerControl :layers="layers" v-model:checked-keys="checked" />
<TwinLegend :items="legendItems" :columns="2" />
<TwinMapToolbar :actions="mapActions" :active-ids="activeTools" @action="onMapCmd" />`,
  },
  controls: {
    component: 'TwinModuleSwitcher / TwinTimeController',
    props: 'options, modelValue, variant (tabs|cards|dock) | modelValue, min, max, step, playing, speed, mode (realtime|history|simulation)',
    events: 'update:modelValue, change | seek, play, pause, reset, update:playing, update:speed',
    slots: '— (原生键盘导航 + rAF 播放控制)',
    snippet: `<TwinModuleSwitcher :options="modeOptions" v-model="activeMode" variant="tabs" />
<TwinTimeController
  v-model="cursor"
  v-model:playing="playing"
  v-model:speed="speed"
  :min="0"
  :max="3600"
  :step="30"
  mode="simulation"
/>`,
  },
  tokens: {
    component: 'useTwinTheme / TwinThemeCustomizer',
    props: 'setTwinTheme(name), updateTwinThemeOverrides({ accent, geometryPreset, panelOpacity }), resetTwinTheme(), exportConfigJson()',
    events: '响应式更新 CSS Variables + Element Plus + SVG + ECharts 6',
    slots: '<TwinThemeCustomizer /> 可直接嵌入任意系统设置面板',
    snippet: `import { setTwinTheme, updateTwinThemeOverrides } from '@twin-ui'

// 1. 普通用户一键切预设风格
setTwinTheme('tactical-amber')

// 2. 或只改 1 个主高亮色，自动派生整站边框/发光/图表色板
updateTwinThemeOverrides({ accent: '#10E5B2', geometryPreset: 'chamfer-sm', panelOpacity: 0.88 })`,
  },
}

export const DEMO_TABLE_COLUMNS = [
  { key: 'code', label: '编码', width: '92px', sortable: true },
  { key: 'name', label: 'DEMO 对象名称', sortable: true },
  { key: 'value', label: '示例值', width: '96px', align: 'right' as const, sortable: true, numeric: true },
  { key: 'status', label: '状态', width: '96px', align: 'center' as const },
]

export const DEMO_TABLE_ROWS = [
  { id: 'row-1', code: 'NODE-01', name: '示例监测节点 Alpha（长名称截断校验样本）', value: 84.2, status: 'normal' },
  { id: 'row-2', code: 'NODE-02', name: '示例监测节点 Beta', value: 62.5, status: 'warning' },
  { id: 'row-3', code: 'NODE-03', name: '示例监测节点 Gamma', value: null, status: 'unknown' },
  { id: 'row-4', code: 'NODE-04', name: '示例监测节点 Delta', value: 91.8, status: 'normal' },
  { id: 'row-5', code: 'NODE-05', name: '示例监测节点 Epsilon', value: 18.4, status: 'danger' },
]

export const DEMO_GIS_LAYERS = [
  { key: 'terrain', label: '基础地形底板（DEMO）', group: '空间底图', color: '#1BA7FF', badge: 'BASE' },
  { key: 'waterway', label: '水系矢量化骨架', group: '空间底图', color: '#00D8FF' },
  { key: 'stations', label: '感知测点分布图层', group: '专题叠加', color: '#22C55E', badge: '24' },
  { key: 'cameras', label: '视频点位标注', group: '专题叠加', color: '#F59E0B', badge: '只读' },
  { key: 'locked', label: '未授权高精模型（禁用示例）', group: '专题叠加', color: '#8492A6', disabled: true },
]

export const DEMO_LEGEND_ITEMS = [
  { id: 'l1', label: '干流骨架线', symbol: 'line' as const, color: '#00D8FF', unit: '矢量' },
  { id: 'l2', label: '范围边界线', symbol: 'dashed' as const, color: '#6EC8FF' },
  { id: 'l3', label: '水体覆盖区', symbol: 'fill' as const, color: 'rgba(27,167,255,0.45)', secondaryColor: '#00D8FF' },
  { id: 'l4', label: '核心节点', symbol: 'point' as const, color: '#22C55E' },
  { id: 'l5', label: '关注区域', symbol: 'ring' as const, color: '#F59E0B', range: '阈值区' },
  { id: 'l6', label: '强度色带（DEMO）', symbol: 'gradient' as const, color: '#1BA7FF', secondaryColor: '#EF4444', unit: '示例单位' },
]

export const DEMO_MAP_ACTIONS = [
  { id: 'zoom-in', label: '放大视图', icon: 'zoom-in' as const },
  { id: 'zoom-out', label: '缩小视图', icon: 'zoom-out' as const },
  { id: 'reset-view', label: '复位视角', icon: 'reset-view' as const },
  { id: 'layers', label: '图层快捷开关', icon: 'layers' as const },
  { id: 'measure', label: '空间量测（命令占位）', icon: 'measure' as const },
  { id: 'fullscreen', label: '全屏切换', icon: 'fullscreen' as const },
]
