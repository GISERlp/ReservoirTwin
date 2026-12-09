/**
 * Deterministic DEMO fixtures and Element Plus-grade structured Props/Events/Slots API docs
 * for TwinUI Studio (dev-only). Explicitly marked DEMO — not real hydrological records.
 */

export interface StudioPropRow {
  name: string
  type: string
  defaultVal: string
  desc: string
}

export interface StudioEventRow {
  name: string
  payload: string
  desc: string
}

export interface StudioSlotRow {
  name: string
  desc: string
}

export interface StudioApiSpec {
  component: string
  batch: string
  reviewStatus: 'Candidate' | 'Reviewing' | 'Approved' | 'Deprecated'
  props: string
  events: string
  slots: string
  propsTable: readonly StudioPropRow[]
  eventsTable: readonly StudioEventRow[]
  slotsTable: readonly StudioSlotRow[]
  notes: readonly string[]
  snippet: string
}

export const STUDIO_API_DOCS: Record<string, StudioApiSpec> = {
  scientific: {
    component: 'ScientificHeader / TwinStyleScope / Scientific Pro SP-* Variants',
    batch: 'P1.2A · SP',
    reviewStatus: 'Candidate',
    props: 'ScientificHeader(variant: SP-H01|SP-H02|SP-H03, contextLabel, showUtilityBand); TwinPanel(frameStyle: SP-P01..04, titleStyle: SP-T01..03, unit, updatedAt); TwinStyleScope(theme, family, density)',
    events: 'TwinLayerControl: toggle / select; TwinMapToolbar: action; TwinTimeController: play/pause/seek',
    slots: 'ScientificHeader: left, brand, center, actions, right, utility; TwinPanel: header, icon, extra, default, empty, footer',
    propsTable: [
      { name: 'variant (ScientificHeader)', type: "'SP-H01' | 'SP-H02' | 'SP-H03'", defaultVal: "'SP-H01'", desc: '左品牌科研顶栏 / 几何居中科研顶栏 / 对象上下文顶栏（零工业 SVG）' },
      { name: 'frameStyle (TwinPanel)', type: "'SP-P01' | 'SP-P02' | 'SP-P03' | 'SP-P04'", defaultVal: "'SP-P01'", desc: '纯白卡片 / 无框分节 / 高不透明地图浮层 / 属性检视面板' },
      { name: 'titleStyle (TwinPanel)', type: "'SP-T01' | 'SP-T02' | 'SP-T03'", defaultVal: "'SP-T01'", desc: '克制文本标题 / 短蓝强调底线 / 带单位时间戳元信息标题' },
      { name: 'TwinStyleScope', type: 'theme, family, density', defaultVal: '—', desc: '容器级作用域隔离，支持同屏渲染不同设计体系且不泄漏 CSS/ECharts/Element Plus 弹层' },
    ],
    eventsTable: [
      { name: 'select (TwinLayerControl)', payload: 'TwinLayerItem', desc: '图层行高亮选中，与 checkbox 可见性勾选解耦' },
    ],
    slotsTable: [
      { name: 'utility (SP-H03)', desc: '独立可开关上下文工具带，仅渲染传入内容，绝不生成虚假菜单' },
    ],
    notes: [
      'Scientific Pro 是平行于 Industrial HUD 的独立浅色科研设计语言，不采用机械装甲 SVG 变白方案。',
      '默认中性灰画布 #F5F6F8 + 纯白表面 #FFFFFF + 1px #DDE2E8 边线 + #245DB5 克制深蓝交互（对比度 6.35:1），强调色修改经 WCAG AA ≥4.5:1 实时校验。',
    ],
    snippet: `<TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
  <ScientificHeader
    title="流域水文与生态数字孪生工作台"
    variant="SP-H01"
    timestamp="2026-12-01 10:40"
    status="demo"
    status-label="DEMO"
  />
  <TwinPanel title="断面水文指标" frame-style="SP-P01" title-style="SP-T03" unit="m" updated-at="10:40">
    <TwinMetric label="示例断面水位" :value="2594.62" unit="m" demo />
    <TwinDivider divider-style="SP-D01" label="过程趋势" />
    <TwinChart kind="C01" height="200px" :data="hydroData" demo />
  </TwinPanel>
</TwinStyleScope>`,
  },
  layouts: {
    component: 'TwinLayout',
    batch: 'UI-01',
    reviewStatus: 'Reviewing',
    props: 'template (L01-L06), leftCollapsed, rightCollapsed, collapsibleSidebars, showTimeline, singleSide, gridPreset, telemetryColumns, contained',
    events: 'update:leftCollapsed, update:rightCollapsed',
    slots: 'header, scene, scene-overlay, left, right, toolbar, scene-switcher, timeline, bottom, popover, video-float, grid, telemetry',
    propsTable: [
      { name: 'template', type: "'L01' | 'L02' | 'L03' | 'L04' | 'L05' | 'L06'", defaultVal: "'L01'", desc: '大屏布局模板类型' },
      { name: 'leftCollapsed / rightCollapsed', type: 'boolean', defaultVal: 'false', desc: '左右侧栏独立折叠状态（支持 v-model）' },
      { name: 'showTimeline', type: 'boolean', defaultVal: 'false', desc: 'L02/L05 按需显示底部时间轴槽位' },
      { name: 'gridPreset', type: "'1x1' | '2x2' | '3x2'", defaultVal: "'2x2'", desc: 'L05 多画面/内容网格预设' },
    ],
    eventsTable: [
      { name: 'update:leftCollapsed', payload: 'boolean', desc: '左侧栏折叠态变化' },
      { name: 'update:rightCollapsed', payload: 'boolean', desc: '右侧栏折叠态变化' },
    ],
    slotsTable: [
      { name: 'header / scene / left / right', desc: '顶部栏、全屏空间画布与左右等高悬浮栏' },
      { name: 'toolbar / scene-switcher / timeline / bottom', desc: '地图语义工具条、场景切换与底部时间轴插槽' },
    ],
    notes: [
      '中央场景槽位保持 pointer-events 畅通，侧栏与工具条独立隔离交互事件。',
      '1366×768 小屏下自动降级侧栏宽度并允许独立滚动与折叠，杜绝横向溢出。',
    ],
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
    component: 'TwinHeader (13 Monolithic 1:1 SVG Styles + 3-Tier FX Engine)',
    batch: 'UI-02',
    reviewStatus: 'Approved',
    props: 'title, subtitle, variant (H01–H13), fx (none|subtle|full), pulseMode (single|symmetric|off), timestamp, status, statusLabel, showBrandMark, compact, animated',
    events: '— (单向展示 + 交互插槽)',
    slots: 'brand, left, center, actions, right',
    propsTable: [
      { name: 'variant', type: 'TwinHeaderVariant (13 styles)', defaultVal: "'reactor-spine'", desc: '4 全幅科技翼 + 6 简约居中 + 3 左锚定分栏' },
      { name: 'fx', type: "'none' | 'subtle' | 'full'", defaultVal: "'full'", desc: '素雅平面 / 立体悬垂 / 满配流动光效三档切换' },
      { name: 'pulseMode', type: "'single' | 'symmetric' | 'off'", defaultVal: "'single'", desc: 'DataV 风格 5 阶羽化渐变脉冲方向控制' },
    ],
    eventsTable: [],
    slotsTable: [
      { name: 'left / actions / right', desc: '左翼返回按钮、顶部快捷动作及右侧状态扩展槽位' },
      { name: 'brand / center', desc: '自定义品牌图标与分栏桥居中插槽' },
    ],
    notes: [
      '全部 4 款全幅科技双翼严格满足 xLeft + xRight === W 镜像对称，不受左右槽位内容宽窄破坏。',
      '向下悬垂画布设置 pointer-events: none，不拦截下方三维画布点击与拖拽。',
    ],
    snippet: `<TwinHeader
  title="黄河上游智慧水库数字孪生平台"
  variant="wing-armada"
  fx="full"
  pulse-mode="single"
  timestamp="2026.12.01 11:00:00"
  status="normal"
  status-label="系统运行正常"
/>`,
  },
  panels: {
    component: 'TwinPanel / TwinPanelFrame / TwinSectionTitle / TwinDivider',
    batch: 'UI-03 / UI-04',
    reviewStatus: 'Reviewing',
    props: 'title, subtitle, variant, frameStyle (P01–P10), titleStyle (T01–T08), titleAlign, cutCorner, opacity, collapsible, collapsed, loading, empty, animated',
    events: 'update:collapsed, toggle',
    slots: 'header, icon, extra, default, empty, footer',
    propsTable: [
      { name: 'frameStyle', type: "'P01'..'P10'", defaultVal: 'auto(variant)', desc: '解耦的 UI-03 非拉伸 1:1 工业 SVG 边框样式' },
      { name: 'titleStyle', type: "'T01'..'T08'", defaultVal: "'T01'", desc: '解耦的 UI-04 面板标题装饰样式' },
      { name: 'cutCorner / opacity', type: 'number', defaultVal: '随主题', desc: '斜切角尺寸 (0–16px) 与背景不透明度 (0.45–1)' },
      { name: 'loading / empty', type: 'boolean', defaultVal: 'false', desc: '内置加载骨架遮罩与可定制空状态' },
      { name: 'animated', type: 'boolean', defaultVal: 'false', desc: '开启低频边缘与标题底轨能量流光（遵守降级动效）' },
    ],
    eventsTable: [
      { name: 'update:collapsed', payload: 'boolean', desc: '面板折叠状态双向绑定' },
      { name: 'toggle', payload: 'boolean', desc: '用户点击折叠按钮时触发' },
    ],
    slotsTable: [
      { name: 'header / icon / extra', desc: '自定义整行标题、左侧图标与右侧操作区' },
      { name: 'default / empty / footer', desc: '正文内容、空状态自定义与底栏说明' },
    ],
    notes: [
      'UI-03 边框与 UI-04 标题完全解耦，任意 P01–P10 边框均可自由组合任意 T01–T08 标题。',
      '所有装饰 SVG 均采用 ResizeObserver 1:1 像素 viewBox 与 pointer-events: none，缩放不拉伸变形。',
    ],
    snippet: `<TwinPanel
  title="工业监测核心面板"
  frame-style="P03"
  title-style="T05"
  :collapsible="true"
  :animated="true"
  v-model:collapsed="collapsed"
>
  <TwinDivider divider-style="D02" label="PRECISION SCALE" />
  <!-- 内容插槽 -->
</TwinPanel>`,
  },
  buttons: {
    component: 'TwinButton / TwinSegmented / TwinSwitch / TwinSlider / TwinCheckbox / TwinSelect',
    batch: 'UI-05',
    reviewStatus: 'Reviewing',
    props: 'TwinButton(variant: chamfer|armor|energy-rail|wireframe|icon-ring, tone, size, selected, loading, disabled); TwinSwitch; TwinSlider; TwinCheckbox; TwinSelect',
    events: 'click, update:modelValue, change',
    slots: 'default, icon',
    propsTable: [
      { name: 'variant (TwinButton)', type: "'chamfer' | 'armor' | 'energy-rail' | 'wireframe' | 'icon-ring'", defaultVal: "'chamfer'", desc: '5 类工业风按钮造型' },
      { name: 'tone (TwinButton)', type: "'accent' | 'primary' | 'neutral' | 'success' | 'warning' | 'danger'", defaultVal: "'accent'", desc: '多主题语义色映射' },
      { name: 'selected / loading / disabled', type: 'boolean', defaultVal: 'false', desc: '完整可交互状态与机械旋转加载图标' },
      { name: 'TwinSelect', type: 'Element Plus Wrapper', defaultVal: '—', desc: '复用 Element Plus 下拉交互，统一工业 HUD 外观与换肤' },
    ],
    eventsTable: [
      { name: 'click', payload: 'MouseEvent', desc: '按钮点击（disabled/loading 自动拦截）' },
      { name: 'update:modelValue / change', payload: 'value', desc: '开关、滑块、分段器、复选框与下拉选择变更' },
    ],
    slotsTable: [
      { name: 'icon', desc: '按钮图标插槽（icon-ring 建议仅放图标并设 aria-label）' },
      { name: 'default', desc: '按钮与复选框文本插槽' },
    ],
    notes: [
      '全部交互控件支持键盘 Tab 焦点环、Space/Enter 触发与标准 ARIA 角色属性。',
      '下拉选择器直接基于 Element Plus ElSelect 封装，避免重复造轮子。',
    ],
    snippet: `<TwinButton variant="armor" tone="accent" :loading="submitting" @click="onSubmit">
  执行同步指令
</TwinButton>
<TwinSwitch v-model="enabled" label="边缘流光" />
<TwinSlider v-model="ratio" label="开度参数" unit="%" :min="0" :max="100" />`,
  },
  metrics: {
    component: 'TwinMetric / TwinMetricGrid / TwinStatusTag',
    batch: 'UI-06',
    reviewStatus: 'Reviewing',
    props: 'label, value (number|null), unit, precision, quality, trend, displayStyle (10 styles), progress, max, sparkline, animate, demo',
    events: '— (单向数据流)',
    slots: 'icon, sparkline, extra',
    propsTable: [
      { name: 'displayStyle', type: "'standard'|'hero'|'icon-kpi'|'unit-split'|'trend-delta'|'sparkline'|'progress'|'ring'|'scale'|'compact'", defaultVal: "'standard'", desc: '10 类工业数据指标呈现形态' },
      { name: 'value / quality', type: 'number | null / TwinDataQuality', defaultVal: "null / 'valid'", desc: '缺测(missing)/异常(invalid)自动显示 “—”，绝不补零' },
      { name: 'progress / sparkline', type: 'number / number[]', defaultVal: 'null / undefined', desc: '进度条/环形/LED刻度百分比与内置轻量 SVG 微折线数据' },
    ],
    eventsTable: [],
    slotsTable: [
      { name: 'icon', desc: '图标插槽（icon-kpi 模式下自动渲染左侧装甲图标框）' },
      { name: 'sparkline / extra', desc: '自定义微趋势或右上角状态标签覆盖' },
    ],
    notes: [
      '全量采用 tabular-nums 等宽数字，高频刷新零横向抖动。',
      'TwinStatusTag 强制使用「颜色 + 图标 + 文字」三重冗余表达语义。',
    ],
    snippet: `<TwinMetricGrid :columns="3" :gap="12">
  <TwinMetric
    label="示例蓄水率"
    :value="78.4"
    unit="%"
    :progress="78.4"
    display-style="ring"
    demo
  />
  <TwinMetric label="未接入测点" :value="null" unit="m³/s" quality="missing" />
</TwinMetricGrid>`,
  },
  charts: {
    component: 'TwinChart (16 Presets C01–C16 × 3 Visual Schemes)',
    batch: 'UI-07',
    reviewStatus: 'Reviewing',
    props: 'kind (C01–C16|custom), chartTheme (industrial-hud|professional-monitoring|scientific-visualization), data, option, height, loading, empty, errorText, demo',
    events: 'point-select, error',
    slots: '— (增量更新 + ResizeObserver + 自动 dispose)',
    propsTable: [
      { name: 'kind', type: "'C01'..'C16' | 'custom'", defaultVal: "'C01'", desc: '16 类水文/工业动态 ECharts 6 预设' },
      { name: 'chartTheme', type: "'industrial-hud' | 'professional-monitoring' | 'scientific-visualization'", defaultVal: "'industrial-hud'", desc: '与图表类型解耦的三套视觉方案' },
      { name: 'data.connectNulls', type: 'boolean', defaultVal: 'false', desc: '默认缺测断线，禁止伪造连续曲线' },
    ],
    eventsTable: [
      { name: 'point-select', payload: '{ seriesName, name, value, dataIndex }', desc: '点击数据点/柱体回调' },
      { name: 'error', payload: 'unknown', desc: '图表配置渲染异常捕获' },
    ],
    slotsTable: [],
    notes: [
      '数据实时更新自动走 setOption(notMerge: false, lazyUpdate: true) 增量刷新；仅在切换图表类型或视觉方案时全量替换。',
      '卸载自动 disconnect ResizeObserver 并调用 echarts.dispose()，杜绝画布内存泄漏。',
    ],
    snippet: `<TwinChart
  kind="C10"
  chart-theme="professional-monitoring"
  height="240px"
  :data="hydrologyData"
  demo
/>`,
  },
  table: {
    component: 'TwinTable / TwinStatusTag',
    batch: 'UI-08',
    reviewStatus: 'Reviewing',
    props: 'columns, rows, rowKey, variant (industrial|dense-monitor|segmented|equipment|ranking|quality), selectedKey, sortBy, sortOrder, loading, errorText, autoScroll',
    events: 'select(key, row), sort-change({ key, order })',
    slots: 'cell-<key>, empty',
    propsTable: [
      { name: 'variant', type: "'industrial'|'dense-monitor'|'segmented'|'equipment'|'ranking'|'quality'", defaultVal: "'industrial'", desc: '6 类工业数据表格与状态列表样式' },
      { name: 'autoScroll', type: 'boolean', defaultVal: 'false', desc: '安全平滑滚动（悬停/聚焦/滚轮/降级动效/隐藏标签自动暂停）' },
      { name: 'loading / errorText / emptyText', type: 'boolean / string', defaultVal: 'false / ""', desc: '完整状态闭环处理' },
    ],
    eventsTable: [
      { name: 'select', payload: '(key, row)', desc: '点击或方向键选中行' },
      { name: 'sort-change', payload: '{ key, order }', desc: '升序 / 降序 / 清除排序三态切换' },
    ],
    slotsTable: [
      { name: 'cell-<key>', desc: '自定义列渲染（例如嵌入 TwinStatusTag）' },
      { name: 'empty', desc: '自定义空状态视图' },
    ],
    notes: [
      '空值自动渲染 “—”，支持长文本省略号与原生 title 悬浮提示，固定吸顶表头。',
    ],
    snippet: `<TwinTable
  :columns="columns"
  :rows="rows"
  row-key="id"
  variant="ranking"
  :selected-key="selectedId"
  @select="(id) => (selectedId = id)"
/>`,
  },
  gis: {
    component: 'TwinLayerControl / TwinLegend / TwinMapToolbar / TwinBasemapPicker / TwinViewPresetBar',
    batch: 'UI-09',
    reviewStatus: 'Reviewing',
    props: 'layers, checkedKeys, layout (tree|compact|pills) | items, colorbar | actions, activeIds | basemapOptions | viewPresets',
    events: 'update:checkedKeys, toggle | action(id) | change(basemapId) | select(presetId)',
    slots: 'default (TwinLegend)',
    propsTable: [
      { name: 'layout (TwinLayerControl)', type: "'tree' | 'compact' | 'pills'", defaultVal: "'tree'", desc: '可折叠分组树、紧凑列表或独立显隐胶囊按钮' },
      { name: 'colorbar (TwinLegend)', type: 'TwinLegendColorbar', defaultVal: 'null', desc: '连续渐变色带图例（含单位与最小/中/最大刻度）' },
      { name: 'TwinBasemapPicker / TwinViewPresetBar', type: 'options / presets', defaultVal: '—', desc: '引擎无关底图切换与视角预设语义栏' },
    ],
    eventsTable: [
      { name: 'toggle / action / select', payload: 'semantic payload', desc: '只输出语义命令，由上层引擎适配器消费' },
    ],
    slotsTable: [
      { name: 'default (TwinLegend)', desc: '自定义图例内容覆盖' },
    ],
    notes: [
      '100% 引擎无关：严禁导入 Cesium、Three.js 或任何业务 Store。',
    ],
    snippet: `<TwinLayerControl :layers="layers" layout="tree" v-model:checked-keys="checked" />
<TwinLegend :colorbar="depthRamp" :items="legendItems" :columns="1" />
<TwinBasemapPicker v-model="basemap" :options="basemapOptions" />`,
  },
  controls: {
    component: 'TwinTimeController / TwinModuleSwitcher',
    batch: 'UI-10',
    reviewStatus: 'Reviewing',
    props: 'modelValue, min, max, step, playing, speed, mode (realtime|history|simulation), layout (bottom-bar|compact|scale-ruler|floating)',
    events: 'update:modelValue, update:playing, update:speed, seek, play, pause, reset',
    slots: '— (统一 rAF 播放引擎，隐藏页面自动暂停)',
    propsTable: [
      { name: 'layout', type: "'bottom-bar' | 'compact' | 'scale-ruler' | 'floating'", defaultVal: "'bottom-bar'", desc: '4 种时间轴外观形态，共享同一播放引擎' },
      { name: 'mode', type: "'realtime' | 'history' | 'simulation'", defaultVal: "'history'", desc: '实时/历史/相对仿真时间语义隔离标识' },
      { name: 'speed / speeds', type: 'number / number[]', defaultVal: '1 / [0.5,1,2,4]', desc: '倍速循环切换' },
    ],
    eventsTable: [
      { name: 'play / pause / reset / seek', payload: 'value | void', desc: '时间控制语义事件' },
    ],
    slotsTable: [],
    notes: [
      '后台标签页自动暂停时间推进，组件卸载自动 cancelAnimationFrame。',
    ],
    snippet: `<TwinTimeController
  v-model="cursor"
  v-model:playing="playing"
  v-model:speed="speed"
  mode="simulation"
  layout="scale-ruler"
  :min="0"
  :max="3600"
  :step="30"
/>`,
  },
  spatial: {
    component: 'TwinSpatialMarker / TwinCalloutLabel / TwinFloatingInfoCard',
    batch: 'UI-11',
    reviewStatus: 'Reviewing',
    props: 'TwinSpatialMarker(kind, status, value, selected, pulse); TwinCalloutLabel(direction, value, unit); TwinFloatingInfoCard(title, rows, closable)',
    events: 'select, close',
    slots: 'default, actions (TwinFloatingInfoCard)',
    propsTable: [
      { name: 'kind (TwinSpatialMarker)', type: "'point' | 'equipment' | 'metric-bubble' | 'anomaly'", defaultVal: "'point'", desc: '点位/设备/指标气泡/异常标识' },
      { name: 'direction (TwinCalloutLabel)', type: "'top-right' | 'top-left'", defaultVal: "'top-right'", desc: '45° 折线引导标注展开方向' },
      { name: 'rows (TwinFloatingInfoCard)', type: 'TwinInfoRow[]', defaultVal: '[]', desc: '悬浮详情卡键值指标列表（空值渲染 “—”）' },
    ],
    eventsTable: [
      { name: 'select', payload: 'void', desc: '点击空间标注或引导卡片' },
      { name: 'close', payload: 'void', desc: '关闭悬浮信息窗' },
    ],
    slotsTable: [
      { name: 'default / actions', desc: '信息浮窗自定义扩展内容与底部操作按钮' },
    ],
    notes: [
      '纯 Vue/CSS 引擎无关视觉层，三维世界坐标到屏幕像素的投影留待 P4 双引擎适配器绑定。',
    ],
    snippet: `<TwinCalloutLabel
  title="示例水位站"
  :value="2598.42"
  unit="m"
  status="normal"
  status-label="正常"
  direction="top-right"
/>`,
  },
  motion: {
    component: 'TwinMotion / useNumberTween / useReducedMotion / useVisibilityPause',
    batch: 'UI-12',
    reviewStatus: 'Reviewing',
    props: 'TwinMotion(preset: panel-fade|mechanical-unfold|sidebar-slide-left|sidebar-slide-right|module-switch|state-fade, disabled)',
    events: '— (原生 CSS/SVG/Vue Transition/rAF)',
    slots: 'default',
    propsTable: [
      { name: 'preset', type: 'TwinMotionPresetId', defaultVal: "'panel-fade'", desc: '统一 duration/easing 的 GPU 过渡预设' },
      { name: 'disabled', type: 'boolean', defaultVal: 'false', desc: '单独关闭动效（系统降级时自动短路为无动画）' },
    ],
    eventsTable: [],
    slotsTable: [
      { name: 'default', desc: '单个过渡根元素' },
    ],
    notes: [
      '优先使用 transform / opacity，避免大面积高频滤镜重绘；隐藏与卸载时自动停止 rAF 与监听。',
    ],
    snippet: `<TwinMotion preset="mechanical-unfold">
  <TwinPanel v-if="visible" title="动态展开面板" frame-style="P03" />
</TwinMotion>`,
  },
  tokens: {
    component: 'useTwinTheme / TwinThemeCustomizer',
    batch: 'THEME',
    reviewStatus: 'Approved',
    props: 'setTwinTheme(name), updateTwinThemeOverrides({ accent, geometryPreset, panelOpacity }), resetTwinTheme(), exportConfigJson()',
    events: '响应式更新 CSS Variables + Element Plus + SVG + ECharts 6',
    slots: '<TwinThemeCustomizer /> 可直接嵌入任意系统设置面板',
    propsTable: [
      { name: 'theme', type: "'industrial-hud'|'emerald-hydro'|'tactical-amber'|'dark-glass'|'light-glass'", defaultVal: "'industrial-hud'", desc: '5 套内置工业与实景主题预设' },
      { name: 'overrides.accent', type: 'string (#RRGGBB)', defaultVal: '—', desc: '修改单一高亮色自动派生全站边框/柔光/图表配色' },
    ],
    eventsTable: [],
    slotsTable: [],
    notes: [
      '所有新增组件（UI-03 至 UI-12）全部基于 CSS Variables 构建，确保 5 套主题零残留实时切换。',
    ],
    snippet: `import { setTwinTheme, updateTwinThemeOverrides } from '@twin-ui'

setTwinTheme('tactical-amber')
updateTwinThemeOverrides({ accent: '#10E5B2', geometryPreset: 'chamfer-sm', panelOpacity: 0.88 })`,
  },
}

export const DEMO_TABLE_COLUMNS = [
  { key: 'code', label: '编码', width: '92px', sortable: true },
  { key: 'name', label: 'DEMO 对象名称', sortable: true },
  { key: 'value', label: '示例值', width: '96px', align: 'right' as const, sortable: true, numeric: true },
  { key: 'status', label: '状态', width: '104px', align: 'center' as const },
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
