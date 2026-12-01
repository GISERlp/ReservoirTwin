import {
  INDUSTRIAL_HUD_THEMES_LABEL,
  SCIENTIFIC_PRO_THEMES_LABEL,
  TWIN_CHART_PRESETS,
  TWIN_DIVIDER_STYLES,
  TWIN_HEADER_VARIANTS,
  TWIN_INDUSTRIAL_THEME_LIST,
  TWIN_LAYOUT_PRESETS,
  TWIN_MOTION_PRESETS,
  TWIN_PANEL_FRAMES,
  TWIN_SCIENTIFIC_THEME_LIST,
  TWIN_TITLE_STYLES,
} from '@twin-ui'
import { COMPONENT_API_FACTORIES } from './apiDocs'
import { STUDIO_CATEGORIES, buildStudioRoute } from './categories'
import type {
  StudioCategoryId,
  StudioComponentCategoryId,
  StudioComponentEntry,
  StudioFamilyId,
  StudioSearchHit,
  StudioVariantSpec,
} from './types'

/**
 * First-batch deeply verified chart presets under Scientific Pro.
 * Remaining 13 presets are transparently marked experimental until P1.2B verification.
 */
export const SCIENTIFIC_VERIFIED_CHART_IDS = new Set<string>(['C01', 'C10', 'C06'])

function makeEntry(
  params: Omit<StudioComponentEntry, 'api'> & { apiKey?: string },
): StudioComponentEntry {
  const key = params.apiKey ?? params.slug
  const factory = COMPONENT_API_FACTORIES[key]
  if (!factory) {
    throw new Error(`Missing granular API doc factory for studio component "${key}"`)
  }
  return {
    ...params,
    api: factory(params.family),
  }
}

const INDUSTRIAL_CHART_VARIANTS: StudioVariantSpec[] = TWIN_CHART_PRESETS.map((c) => ({
  code: c.id,
  name: c.name,
  description: c.subtitle,
}))

const SCIENTIFIC_CHART_VARIANTS: StudioVariantSpec[] = TWIN_CHART_PRESETS.map((c) => ({
  code: c.id,
  name: c.name,
  description: SCIENTIFIC_VERIFIED_CHART_IDS.has(c.id)
    ? `${c.subtitle}（首批重点验证）`
    : `${c.subtitle}（实验性支持 · 自动继承科研色板）`,
  experimental: !SCIENTIFIC_VERIFIED_CHART_IDS.has(c.id),
}))

/**
 * Single source of truth for BOTH design families in TwinUI Studio.
 * Navigation, category counts, search index, component detail pages, and API coverage
 * are all derived from this registry so docs never drift from real twin-ui exports.
 */
export const STUDIO_COMPONENT_REGISTRY: readonly StudioComponentEntry[] = [
  // ==========================================================================
  // FAMILY 1: INDUSTRIAL HUD
  // ==========================================================================
  makeEntry({
    slug: 'twin-layout',
    family: 'industrial-hud',
    category: 'layouts',
    name: 'Layout 布局模板',
    component: 'TwinLayout',
    summary: '6 种数字孪生大屏空间布局模板（L01–L06），支持等高侧栏折叠与中央三维画布直通。',
    useCases: ['流域态势双侧悬浮大屏', '单体水库全功能控制台', '视频网格与遥测看板'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: TWIN_LAYOUT_PRESETS.map((l) => ({ code: l.id, name: l.name, description: l.summary })),
    counterpartSlug: 'twin-layout',
    searchKeywords: ['布局', '模板', '大屏', 'TwinLayout', 'L01', 'L02', 'L03', 'L04', 'L05', 'L06'],
  }),
  makeEntry({
    slug: 'twin-header',
    family: 'industrial-hud',
    category: 'headers',
    name: 'Header 工业顶部标题栏',
    component: 'TwinHeader',
    summary: '13 款一体式 1:1 SVG 工业顶栏（4 全幅科技翼 + 6 简约居中 + 3 左锚定分栏）与三档光效/脉冲引擎。',
    useCases: ['数字孪生主大屏标题栏', '指挥中心工业顶栏'],
    reviewStatus: 'Approved',
    compatibleFamilies: ['industrial-hud'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: TWIN_HEADER_VARIANTS.map((h) => ({ code: h.code, name: h.name, description: h.description })),
    counterpartSlug: 'scientific-header',
    searchKeywords: [
      '顶栏',
      '标题栏',
      '导航栏',
      'TwinHeader',
      'H01',
      'H10',
      'H13',
      ...TWIN_HEADER_VARIANTS.map((h) => h.id),
      ...TWIN_HEADER_VARIANTS.map((h) => h.code),
      ...TWIN_HEADER_VARIANTS.map((h) => h.name),
    ],
  }),
  makeEntry({
    slug: 'twin-panel',
    family: 'industrial-hud',
    category: 'panels',
    name: 'Panel 工业面板容器',
    component: 'TwinPanel',
    summary: '10 款 1:1 非拉伸工业 SVG 边框容器（P01–P10），边框与标题完全解耦，内置折叠/加载/空态。',
    useCases: ['侧栏数据容器', '半透明 GIS 地图叠层面板', '高密度监测框'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: TWIN_PANEL_FRAMES.map((p) => ({ code: p.id, name: p.name, description: p.description })),
    counterpartSlug: 'twin-panel',
    searchKeywords: ['面板', '边框', '容器', 'TwinPanel', ...TWIN_PANEL_FRAMES.map((p) => p.id), ...TWIN_PANEL_FRAMES.map((p) => p.name)],
  }),
  makeEntry({
    slug: 'twin-section-title',
    family: 'industrial-hud',
    category: 'decorations',
    name: 'SectionTitle 工业标题装饰',
    component: 'TwinSectionTitle',
    summary: '8 款可独立复用的工业面板标题装饰（T01–T08），与边框样式完全解耦。',
    useCases: ['面板头部标题', '分区工业铭牌标题'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: TWIN_TITLE_STYLES.map((t) => ({ code: t.id, name: t.name, description: t.description })),
    counterpartSlug: 'twin-section-title',
    searchKeywords: ['标题', '装饰', '铭牌', 'TwinSectionTitle', ...TWIN_TITLE_STYLES.map((t) => t.id), ...TWIN_TITLE_STYLES.map((t) => t.name)],
  }),
  makeEntry({
    slug: 'twin-divider',
    family: 'industrial-hud',
    category: 'decorations',
    name: 'Divider 科技分隔线',
    component: 'TwinDivider',
    summary: '4 款工业科技分隔线（D01 光轨 / D02 标尺刻度 / D03 节点连线 / D04 极简微线）。',
    useCases: ['面板内容区隔', '指标分组标尺线'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: TWIN_DIVIDER_STYLES.map((d) => ({ code: d.id, name: d.name, description: d.description })),
    counterpartSlug: 'twin-divider',
    searchKeywords: ['分隔线', '分割线', '标尺', 'TwinDivider', 'D01', 'D02', 'D03', 'D04'],
  }),
  makeEntry({
    slug: 'twin-button',
    family: 'industrial-hud',
    category: 'controls',
    name: 'Button 工业按钮',
    component: 'TwinButton',
    summary: '5 类工业按钮（斜切 / 装甲护角 / 能量导轨 / 线框 / 圆形分段环），支持 6 语义色与全交互态。',
    useCases: ['控制台核心指令按钮', '工具栏图标与次级动作'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'B01', name: '斜切工业按钮 (chamfer)' },
      { code: 'B02', name: '机械装甲按钮 (armor)' },
      { code: 'B03', name: '能量导轨按钮 (energy-rail)' },
      { code: 'B04', name: '简约线框按钮 (wireframe)' },
      { code: 'B05', name: '分段圆环图标按钮 (icon-ring)' },
    ],
    counterpartSlug: 'twin-button',
    searchKeywords: ['按钮', 'TwinButton', 'chamfer', 'armor', 'energy-rail', 'wireframe', 'icon-ring', 'B01', 'B02', 'B03', 'B04', 'B05'],
  }),
  makeEntry({
    slug: 'twin-segmented',
    family: 'industrial-hud',
    category: 'controls',
    name: 'Segmented 分段选择器',
    component: 'TwinSegmented',
    summary: '平滑滑块分段选择器，用于 2–5 项平级视图或筛选切换。',
    useCases: ['工况切换', '图表维度切换'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'SEG', name: '工业滑动分段器' }],
    counterpartSlug: 'twin-segmented',
    searchKeywords: ['分段', '选择器', 'TwinSegmented'],
  }),
  makeEntry({
    slug: 'twin-switch',
    family: 'industrial-hud',
    category: 'controls',
    name: 'Switch 状态开关',
    component: 'TwinSwitch',
    summary: '工业机械拨片式布尔开关，带 ON/OFF 标识与抓纹滑块。',
    useCases: ['边缘流光/监测图层开关'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'SW', name: '机械拨片开关' }],
    counterpartSlug: 'twin-switch',
    searchKeywords: ['开关', 'TwinSwitch'],
  }),
  makeEntry({
    slug: 'twin-slider',
    family: 'industrial-hud',
    category: 'controls',
    name: 'Slider 工业滑块',
    component: 'TwinSlider',
    summary: '带等宽读数与可选刻度的连续数值调节滑块。',
    useCases: ['透明度/闸门开度/阈值调节'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'SLD', name: '刻度精密滑块' }],
    counterpartSlug: 'twin-slider',
    searchKeywords: ['滑块', '调节', 'TwinSlider'],
  }),
  makeEntry({
    slug: 'twin-checkbox',
    family: 'industrial-hud',
    category: 'controls',
    name: 'Checkbox 复选框',
    component: 'TwinCheckbox',
    summary: '支持选中、半选（indeterminate）与禁用态的斜切工业复选框。',
    useCases: ['多选过滤与图层勾选'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'CHK', name: '斜切工业复选框' }],
    counterpartSlug: 'twin-checkbox',
    searchKeywords: ['复选框', '勾选', 'TwinCheckbox'],
  }),
  makeEntry({
    slug: 'twin-select',
    family: 'industrial-hud',
    category: 'controls',
    name: 'Select 下拉选择器',
    component: 'TwinSelect',
    summary: '基于 Element Plus 封装的工业主题下拉选择器，统一换肤与焦点态。',
    useCases: ['站点与工况下拉选择'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'SEL', name: 'Element Plus 工业适配下拉' }],
    counterpartSlug: 'twin-select',
    searchKeywords: ['下拉', '选择器', 'Select', 'TwinSelect', 'Element Plus'],
  }),
  makeEntry({
    slug: 'twin-metric',
    family: 'industrial-hud',
    category: 'metrics',
    name: 'Metric 数据指标卡',
    component: 'TwinMetric',
    summary: '10 类工业数据指标卡（M01–M10），含 rAF 平滑数字补间、SVG 微折线、环形/进度/刻度与诚实缺测 “—”。',
    useCases: ['水位/流量/蓄容等关键 KPI 展示'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'M01', name: '标准指标卡 (standard)' },
      { code: 'M02', name: '主控大数卡 (hero)' },
      { code: 'M03', name: '装甲图标卡 (icon-kpi)' },
      { code: 'M04', name: '单位分栏卡 (unit-split)' },
      { code: 'M05', name: '趋势对比卡 (trend-delta)' },
      { code: 'M06', name: '微折线指标卡 (sparkline)' },
      { code: 'M07', name: '进度条指标卡 (progress)' },
      { code: 'M08', name: '环形仪表指标卡 (ring)' },
      { code: 'M09', name: 'LED 分段刻度卡 (scale)' },
      { code: 'M10', name: '高密紧凑指标行 (compact)' },
    ],
    counterpartSlug: 'twin-metric',
    searchKeywords: ['指标', '卡片', 'KPI', '数字', 'TwinMetric', 'M01', 'M06', 'M08', 'M10'],
  }),
  makeEntry({
    slug: 'twin-metric-grid',
    family: 'industrial-hud',
    category: 'metrics',
    name: 'MetricGrid 指标网格',
    component: 'TwinMetricGrid',
    summary: '多指标等宽栅格容器，保持多张指标卡对齐与响应式折行。',
    useCases: ['2–4 列核心态势指标网格'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'GRID', name: '1–4 列指标栅格' }],
    counterpartSlug: 'twin-metric-grid',
    searchKeywords: ['指标网格', '栅格', 'TwinMetricGrid'],
  }),
  makeEntry({
    slug: 'twin-status-tag',
    family: 'industrial-hud',
    category: 'metrics',
    name: 'StatusTag 状态徽标',
    component: 'TwinStatusTag',
    summary: '颜色 + 图标 + 文字三重冗余的语义状态徽标，覆盖 normal / warning / danger / offline / unknown / demo。',
    useCases: ['运行态与数据质量状态标识'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'normal', name: '正常' },
      { code: 'warning', name: '关注/预警' },
      { code: 'danger', name: '异常/超限' },
      { code: 'unknown', name: '未知/待接入' },
      { code: 'demo', name: '示例标识' },
    ],
    counterpartSlug: 'twin-status-tag',
    searchKeywords: ['状态', '标签', '徽标', 'TwinStatusTag'],
  }),
  makeEntry({
    slug: 'twin-chart',
    family: 'industrial-hud',
    category: 'charts',
    name: 'Chart 动态图表库',
    component: 'TwinChart',
    summary: '16 类 ECharts 6 动态图表预设（C01–C16）× 3 套解耦视觉方案（工业 HUD / 专业监测 / 科研分析）。',
    useCases: ['水文过程线', '降雨-径流倒置双轴图', '分色仪表盘与热力矩阵'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: INDUSTRIAL_CHART_VARIANTS,
    counterpartSlug: 'twin-chart',
    searchKeywords: [
      '图表',
      'ECharts',
      '可视化',
      '折线图',
      '柱状图',
      '仪表盘',
      '水文',
      'TwinChart',
      ...TWIN_CHART_PRESETS.map((c) => c.id),
      ...TWIN_CHART_PRESETS.map((c) => c.name),
    ],
  }),
  makeEntry({
    slug: 'twin-table',
    family: 'industrial-hud',
    category: 'tables',
    name: 'Table 工业数据表格',
    component: 'TwinTable',
    summary: '6 种工业表格与状态列表变体（TB01–TB06），支持吸顶表头、排序、行选与安全自动滚动。',
    useCases: ['测站监测台账', '设备状态与排行列表'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'TB01', name: '标准工业数据表 (industrial)' },
      { code: 'TB02', name: '高密度遥测表 (dense-monitor)' },
      { code: 'TB03', name: '分段卡片列表 (segmented)' },
      { code: 'TB04', name: '设备状态列表 (equipment)' },
      { code: 'TB05', name: '排行进度表 (ranking)' },
      { code: 'TB06', name: '质量审计表 (quality)' },
    ],
    counterpartSlug: 'twin-table',
    searchKeywords: ['表格', '列表', '数据表', 'TwinTable', 'TB01', 'TB02', 'TB03', 'TB04', 'TB05', 'TB06'],
  }),
  makeEntry({
    slug: 'twin-layer-control',
    family: 'industrial-hud',
    category: 'gis',
    name: 'LayerControl 图层目录',
    component: 'TwinLayerControl',
    summary: '引擎无关分组图层树（tree / compact / pills），可见性勾选与当前选中高亮独立。',
    useCases: ['三维/GIS 图层控制面板'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'tree', name: '分组折叠树' },
      { code: 'compact', name: '紧凑列表' },
      { code: 'pills', name: '胶囊显隐条' },
    ],
    counterpartSlug: 'twin-layer-control',
    searchKeywords: ['图层', '目录', 'GIS', 'TwinLayerControl'],
  }),
  makeEntry({
    slug: 'twin-legend',
    family: 'industrial-hud',
    category: 'gis',
    name: 'Legend 地图图例',
    component: 'TwinLegend',
    summary: '离散点线面符号 + 连续渐变色带图例。',
    useCases: ['水深场/流速场图例'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'colorbar', name: '连续色带图例' },
      { code: 'symbols', name: '多要素离散图例' },
    ],
    counterpartSlug: 'twin-legend',
    searchKeywords: ['图例', '色带', 'GIS', 'TwinLegend'],
  }),
  makeEntry({
    slug: 'twin-map-toolbar',
    family: 'industrial-hud',
    category: 'gis',
    name: 'MapToolbar 地图工具条',
    component: 'TwinMapToolbar',
    summary: '缩放、复位、图层、量测、全屏语义命令工具条。',
    useCases: ['地图右下角浮动控制栏'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'vertical', name: '竖向悬浮条' },
      { code: 'horizontal', name: '横向工具条' },
    ],
    counterpartSlug: 'twin-map-toolbar',
    searchKeywords: ['工具条', '地图', '缩放', 'GIS', 'TwinMapToolbar'],
  }),
  makeEntry({
    slug: 'twin-basemap-picker',
    family: 'industrial-hud',
    category: 'gis',
    name: 'BasemapPicker 底图选择器',
    component: 'TwinBasemapPicker',
    summary: '多底图缩略预览与状态切换卡片。',
    useCases: ['矢量/暗底/卫星底图切换'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'cards', name: '缩略预览底图卡' }],
    counterpartSlug: 'twin-basemap-picker',
    searchKeywords: ['底图', '切换', 'GIS', 'TwinBasemapPicker'],
  }),
  makeEntry({
    slug: 'twin-view-preset-bar',
    family: 'industrial-hud',
    category: 'gis',
    name: 'ViewPresetBar 视角预设栏',
    component: 'TwinViewPresetBar',
    summary: '带快捷键角标的空间视角书签定位栏。',
    useCases: ['流域全图与重点断面一键定位'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'bar', name: '快捷键视角书签条' }],
    counterpartSlug: 'twin-view-preset-bar',
    searchKeywords: ['视角', '书签', 'GIS', 'TwinViewPresetBar'],
  }),
  makeEntry({
    slug: 'twin-time-controller',
    family: 'industrial-hud',
    category: 'timeline',
    name: 'TimeController 时间轴控制器',
    component: 'TwinTimeController',
    summary: '4 种形态时间轴（底栏 / 紧凑 / 标尺 / 悬浮），统一 rAF 播放引擎与实时/历史/仿真隔离语义。',
    useCases: ['过程回溯', '洪水演进仿真控制'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'bottom-bar', name: '标准底栏' },
      { code: 'compact', name: '紧凑时间条' },
      { code: 'scale-ruler', name: '精密标尺轨道' },
      { code: 'floating', name: '悬浮控制台' },
    ],
    counterpartSlug: 'twin-time-controller',
    searchKeywords: ['时间轴', '播放', '回溯', '仿真', 'TwinTimeController'],
  }),
  makeEntry({
    slug: 'twin-module-switcher',
    family: 'industrial-hud',
    category: 'timeline',
    name: 'ModuleSwitcher 模块切换器',
    component: 'TwinModuleSwitcher',
    summary: '平级业务模式切换器（如监测 / 视频 / 仿真），带滑动指示块。',
    useCases: ['单体水库三大业务模式平级切换'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'switcher', name: '平级业务模式条' }],
    searchKeywords: ['模式切换', '导航', 'TwinModuleSwitcher'],
  }),
  makeEntry({
    slug: 'twin-spatial-marker',
    family: 'industrial-hud',
    category: 'spatial',
    name: 'SpatialMarker 空间点位标注',
    component: 'TwinSpatialMarker',
    summary: '4 种空间点位标牌（普通点位 / 设备 / 指标气泡 / 异常告警）。',
    useCases: ['三维与 GIS 点位屏幕投影标签'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'point', name: '测站点位' },
      { code: 'equipment', name: '设备标注' },
      { code: 'metric-bubble', name: '指标气泡' },
      { code: 'anomaly', name: '异常脉冲点位' },
    ],
    counterpartSlug: 'twin-spatial-marker',
    searchKeywords: ['点位', '标注', '空间', 'TwinSpatialMarker'],
  }),
  makeEntry({
    slug: 'twin-callout-label',
    family: 'industrial-hud',
    category: 'spatial',
    name: 'CalloutLabel 引线标注卡',
    component: 'TwinCalloutLabel',
    summary: '45° 折线引导空间标注卡片，支持左右展开方向与状态徽标。',
    useCases: ['重点设施与断面引出式读数卡'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [
      { code: 'top-right', name: '右上折线标注' },
      { code: 'top-left', name: '左上折线标注' },
    ],
    counterpartSlug: 'twin-callout-label',
    searchKeywords: ['引线', '标注', 'Callout', 'TwinCalloutLabel'],
  }),
  makeEntry({
    slug: 'twin-floating-info-card',
    family: 'industrial-hud',
    category: 'spatial',
    name: 'FloatingInfoCard 悬浮信息窗',
    component: 'TwinFloatingInfoCard',
    summary: '工业切角空间检视浮窗，支持键值列表、状态徽标与操作插槽。',
    useCases: ['点击点位弹出多维属性详情'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: [{ code: 'info-card', name: '工业悬浮详情卡' }],
    counterpartSlug: 'twin-floating-info-card',
    searchKeywords: ['浮窗', '弹窗', '详情卡', 'TwinFloatingInfoCard'],
  }),
  makeEntry({
    slug: 'twin-motion',
    family: 'industrial-hud',
    category: 'motion',
    name: 'Motion 公共动效库',
    component: 'TwinMotion',
    summary: '9 种纯 CSS/SVG/rAF 工业动效预设（FX01–FX09），完整遵守 reduced-motion 与后台降级。',
    useCases: ['面板渐入/机械展开/侧栏滑入/状态交接'],
    reviewStatus: 'Reviewing',
    compatibleFamilies: ['industrial-hud', 'scientific-pro'],
    compatibleThemes: INDUSTRIAL_HUD_THEMES_LABEL,
    variants: TWIN_MOTION_PRESETS.filter((m) => m.code.startsWith('FX')).map((m) => ({
      code: m.code,
      name: m.name,
      description: m.description,
    })),
    counterpartSlug: 'twin-motion',
    searchKeywords: ['动效', '动画', '过渡', 'TwinMotion', 'FX01', 'FX02', 'FX03', 'FX08', 'FX09'],
  }),
  makeEntry({
    slug: 'twin-theme-customizer',
    family: 'industrial-hud',
    category: 'themes',
    name: 'ThemeCustomizer 工业主题工坊',
    component: 'TwinThemeCustomizer',
    summary: '4 套深色工业控制台专属主题、主高亮色自动派生、几何斜切角、面板不透明度与 JSON 导出（与科研系列完全隔离）。',
    useCases: ['工业大屏实时换肤', '导出项目工业主题 JSON'],
    reviewStatus: 'Approved',
    compatibleFamilies: ['industrial-hud'],
    compatibleThemes: '工业科技青 / 生态碧青 / 战术琥珀 / 深色沉浸',
    variants: TWIN_INDUSTRIAL_THEME_LIST.map((t) => ({ code: t.theme, name: t.label, description: t.description })),
    counterpartSlug: 'twin-theme-customizer',
    searchKeywords: ['主题', '换肤', 'Tokens', 'TwinThemeCustomizer', ...TWIN_INDUSTRIAL_THEME_LIST.map((t) => t.theme)],
  }),

  // ==========================================================================
  // FAMILY 2: SCIENTIFIC PRO (EQUAL FIRST-CLASS CITIZEN)
  // ==========================================================================
  makeEntry({
    slug: 'twin-layout',
    family: 'scientific-pro',
    category: 'layouts',
    name: 'Layout 科研组合工作台',
    component: 'TwinLayout',
    summary: '双侧悬浮 GIS 工作台（SP-L01）与单侧科研分析工作台（SP-L03），内置本地交互矢量测试地图与四分辨率验证。',
    useCases: ['双侧悬浮 GIS 综合分析工作台', '单侧检视栏 + 最大化地图视图'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'SP-L01', name: '双侧悬浮科研 GIS 工作台', description: '左图层与指标 + 中央 ≥55% 地图区 + 右检视与图表 + 底部时间轴' },
      { code: 'SP-L03', name: '单侧科研分析工作台', description: '单侧灵活停靠栏 + 悬浮空间检视浮窗 + 最大化地图视野' },
    ],
    counterpartSlug: 'twin-layout',
    searchKeywords: ['布局', '工作台', '样板', 'GIS', 'TwinLayout', 'SP-L01', 'SP-L03'],
  }),
  makeEntry({
    slug: 'scientific-header',
    family: 'scientific-pro',
    category: 'headers',
    name: 'ScientificHeader 科研顶部标题栏',
    component: 'ScientificHeader',
    summary: '3 款纯 DOM/CSS 浅色科研顶栏（SP-H01 左品牌 / SP-H02 几何居中 / SP-H03 对象上下文与工具带），零机械装甲 SVG。',
    useCases: ['科研 GIS 桌面软件顶栏', '居中标题专题分析平台', '带监测对象面包屑与独立工具带的工作台'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'SP-H01', name: 'Research Bar 左品牌科研顶栏', description: '56px 纯白平直横条 + 1px 底线' },
      { code: 'SP-H02', name: 'Centered Research 几何居中顶栏', description: '60px 严格居中标题 + 左右平衡槽' },
      { code: 'SP-H03', name: 'Context Bar 对象上下文顶栏', description: '60px 对象上下文 + 可开关独立工具带' },
    ],
    counterpartSlug: 'twin-header',
    searchKeywords: ['顶栏', '标题栏', 'ScientificHeader', 'SP-H01', 'SP-H02', 'SP-H03', 'Research Bar', 'Context Bar'],
  }),
  makeEntry({
    slug: 'twin-panel',
    family: 'scientific-pro',
    category: 'panels',
    name: 'Panel 科研面板容器',
    component: 'TwinPanel',
    summary: '4 款纯白纸面与地图浮层容器（SP-P01 标准白卡 / SP-P02 无框分节 / SP-P03 地图浮层 / SP-P04 对象检视），零工业 SVG。',
    useCases: ['侧栏与数据工作区白卡', '无框呼吸感数据分节', '覆盖深/浅地图的高不透明浮层', 'GIS 属性检视面板'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'SP-P01', name: 'Surface 标准纯白卡片', description: '#FFFFFF + 1px #DDE2E8 + 4px 轻圆角' },
      { code: 'SP-P02', name: 'Section 分节无框数据区', description: '去除冗余外框，1px 水平细线组织分节' },
      { code: 'SP-P03', name: 'Map Float 地图不透明浮层', description: '≥98% 不透明白底 + 6px 圆角 + 轻柔浮层阴影' },
      { code: 'SP-P04', name: 'Inspector 属性对象检视面板', description: '独立标题栏 + 滚动主体 + 轻灰操作底栏' },
    ],
    counterpartSlug: 'twin-panel',
    searchKeywords: ['面板', '卡片', '浮层', '检视', 'TwinPanel', 'SP-P01', 'SP-P02', 'SP-P03', 'SP-P04'],
  }),
  makeEntry({
    slug: 'twin-section-title',
    family: 'scientific-pro',
    category: 'decorations',
    name: 'SectionTitle 科研标题',
    component: 'TwinSectionTitle',
    summary: '3 款排版优先的浅色标题（SP-T01 克制文本 / SP-T02 短蓝细线 / SP-T03 带单位时间元信息），窄容器 240–360px 安全换行。',
    useCases: ['科研面板标题', '带物理单位与更新时间的数据标题'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'SP-T01', name: 'Text 克制文本标题' },
      { code: 'SP-T02', name: 'Underline 细线短蓝强调标题' },
      { code: 'SP-T03', name: 'Labeled 元信息数据标题' },
    ],
    counterpartSlug: 'twin-section-title',
    searchKeywords: ['标题', 'TwinSectionTitle', 'SP-T01', 'SP-T02', 'SP-T03'],
  }),
  makeEntry({
    slug: 'twin-divider',
    family: 'scientific-pro',
    category: 'decorations',
    name: 'Divider 中性分隔线',
    component: 'TwinDivider',
    summary: '中性 1px 实线分隔（SP-D01），支持可选居中/左对齐小标签，零扫光。',
    useCases: ['无框数据区分节', '检视器信息分组'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-D01', name: 'Divider 中性 1px 分隔线' }],
    counterpartSlug: 'twin-divider',
    searchKeywords: ['分隔线', '分割线', 'TwinDivider', 'SP-D01'],
  }),
  makeEntry({
    slug: 'twin-button',
    family: 'scientific-pro',
    category: 'controls',
    name: 'Button 科研按钮',
    component: 'TwinButton',
    summary: '实心主按钮（SP-B01，白字深蓝 6.35:1）、白底描边次按钮（SP-B02）与文本/图标按钮（SP-B03），覆盖 28/32/36px 三档尺寸。',
    useCases: ['数据导出与主操作', '筛选与次级动作', '危险操作确认'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'SP-B01', name: '实心主按钮 (sp-solid)', description: '#245DB5 白字主操作（对比度 6.35:1）' },
      { code: 'SP-B02', name: '描边次按钮 (sp-outline)', description: '纯白表面 + #7B8798 可见边线' },
      { code: 'SP-B03', name: '文本与图标按钮 (sp-ghost)', description: '低干扰幽灵操作按钮' },
    ],
    counterpartSlug: 'twin-button',
    searchKeywords: ['按钮', 'TwinButton', 'sp-solid', 'sp-outline', 'sp-ghost', 'SP-B01', 'SP-B02', 'SP-B03'],
  }),
  makeEntry({
    slug: 'twin-select',
    family: 'scientific-pro',
    category: 'controls',
    name: 'Select 科研下拉框',
    component: 'TwinSelect',
    summary: '32px 科研下拉选择器（SP-F01），基于 Element Plus 并通过 .twin-sp-popper 实现弹层完全隔离。',
    useCases: ['流域子区/监测断面选择'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-F01', name: '32px 科研下拉框' }],
    counterpartSlug: 'twin-select',
    searchKeywords: ['下拉', '表单', 'TwinSelect', 'SP-F01'],
  }),
  makeEntry({
    slug: 'twin-segmented',
    family: 'scientific-pro',
    category: 'controls',
    name: 'Segmented 科研分段器',
    component: 'TwinSegmented',
    summary: '轻灰胶囊底座 + 纯白浮起激活滑块（SP-F01），适合时间粒度与图表方案切换。',
    useCases: ['小时/逐日/月均切换', '图表视觉方案切换'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-F01', name: '平面圆角分段器' }],
    counterpartSlug: 'twin-segmented',
    searchKeywords: ['分段', 'TwinSegmented', 'SP-F01'],
  }),
  makeEntry({
    slug: 'twin-switch',
    family: 'scientific-pro',
    category: 'controls',
    name: 'Switch 胶囊开关',
    component: 'TwinSwitch',
    summary: '36×20px 圆润胶囊轨道 + 16px 纯白圆滑块（SP-F01），清爽无工业文字拥挤。',
    useCases: ['缺测断线、工具带展开等布尔选项'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-F01', name: '胶囊拨钮开关' }],
    counterpartSlug: 'twin-switch',
    searchKeywords: ['开关', 'TwinSwitch', 'SP-F01'],
  }),
  makeEntry({
    slug: 'twin-checkbox',
    family: 'scientific-pro',
    category: 'controls',
    name: 'Checkbox 行内复选框',
    component: 'TwinCheckbox',
    summary: '无外框 16×16px 4px 圆角复选框（SP-F01），支持勾选与半选态。',
    useCases: ['要素显隐与筛选项多选'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-F01', name: '无外框行内复选框' }],
    counterpartSlug: 'twin-checkbox',
    searchKeywords: ['复选框', 'TwinCheckbox', 'SP-F01'],
  }),
  makeEntry({
    slug: 'twin-slider',
    family: 'scientific-pro',
    category: 'controls',
    name: 'Slider 圆形科研滑块',
    component: 'TwinSlider',
    summary: '4px 细圆轨 + 16px 纯白蓝边圆形滑块与等宽数值读数（SP-F01）。',
    useCases: ['采样阈值与色带范围调节'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-F01', name: '圆形滑块控件' }],
    counterpartSlug: 'twin-slider',
    searchKeywords: ['滑块', 'TwinSlider', 'SP-F01'],
  }),
  makeEntry({
    slug: 'twin-metric',
    family: 'scientific-pro',
    category: 'metrics',
    name: 'Metric 科研指标卡',
    component: 'TwinMetric',
    summary: '平面核心指标（SP-M01）与紧凑微折线指标（SP-M02），等宽衬线数字、时间戳与缺测 “—”。',
    useCases: ['水文核心指标展示', '过期与缺测状态透明呈现'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'SP-M01', name: '平面核心指标卡 (standard)' },
      { code: 'SP-M02', name: '紧凑微折线指标卡 (sparkline / compact)' },
    ],
    counterpartSlug: 'twin-metric',
    searchKeywords: ['指标', '卡片', 'TwinMetric', 'SP-M01', 'SP-M02'],
  }),
  makeEntry({
    slug: 'twin-metric-grid',
    family: 'scientific-pro',
    category: 'metrics',
    name: 'MetricGrid 科研指标栅格',
    component: 'TwinMetricGrid',
    summary: '2–4 列科研指标均匀栅格布局。',
    useCases: ['多指标对比概览区'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-M01', name: '平面指标栅格' }],
    counterpartSlug: 'twin-metric-grid',
    searchKeywords: ['指标网格', 'TwinMetricGrid'],
  }),
  makeEntry({
    slug: 'twin-status-tag',
    family: 'scientific-pro',
    category: 'metrics',
    name: 'StatusTag 科研语义徽标',
    component: 'TwinStatusTag',
    summary: '柔和语义浅底色 + 单一清晰语义图标 + 文本标签，无重复方块小点。',
    useCases: ['数据质量与阈值状态标识'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'normal', name: '正常 (#E8F5ED / #16734A)' },
      { code: 'warning', name: '关注 (#FFF4DB / #955B12)' },
      { code: 'danger', name: '超限 (#FCEBED / #B4232C)' },
      { code: 'unknown', name: '待接入 (#EFF2F5 / #5E6B7B)' },
      { code: 'demo', name: 'DEMO (#E8F0FC / #245DB5)' },
    ],
    counterpartSlug: 'twin-status-tag',
    searchKeywords: ['状态', '标签', '徽标', 'TwinStatusTag'],
  }),
  makeEntry({
    slug: 'twin-chart',
    family: 'scientific-pro',
    category: 'charts',
    name: 'Chart 科研数据图表',
    component: 'TwinChart',
    summary: '区分「图表类型（C01–C16）× 科研视觉方案（科研分析 SP-C01 / 浅色监测 SP-C02）」，首批重点验证 C01 / C10 / C06，其余 13 类实验性支持。',
    useCases: ['断面水位缺测断线过程图（C01）', '降雨-径流倒置双轴水文图（C10）', '蓄容比例清爽仪表盘（C06）'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: SCIENTIFIC_CHART_VARIANTS,
    counterpartSlug: 'twin-chart',
    searchKeywords: [
      '图表',
      'ECharts',
      '科研图表',
      'TwinChart',
      'SP-C01',
      'SP-C02',
      ...TWIN_CHART_PRESETS.map((c) => c.id),
      ...TWIN_CHART_PRESETS.map((c) => c.name),
    ],
  }),
  makeEntry({
    slug: 'twin-table',
    family: 'scientific-pro',
    category: 'tables',
    name: 'Table 科研数据表格',
    component: 'TwinTable',
    summary: '科研数据表格（SP-TB01）：#F8F9FB 吸顶表头、等宽数值右对齐、细水平分割线、空值 “—” 与浅蓝选中行。',
    useCases: ['测站水文观测台账', '多断面对比明细表'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-TB01', name: '科研数据表格' }],
    counterpartSlug: 'twin-table',
    searchKeywords: ['表格', '数据表', 'TwinTable', 'SP-TB01'],
  }),
  makeEntry({
    slug: 'twin-layer-control',
    family: 'scientific-pro',
    category: 'gis',
    name: 'LayerControl 科研图层树',
    component: 'TwinLayerControl',
    summary: '紧凑科研图层目录（SP-G01）：勾选显隐与点击行选中高亮独立，适配白底侧栏与地图浮层。',
    useCases: ['GIS 专题图层管理'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-G01', name: '科研分组图层树' }],
    counterpartSlug: 'twin-layer-control',
    searchKeywords: ['图层', 'GIS', 'TwinLayerControl', 'SP-G01'],
  }),
  makeEntry({
    slug: 'twin-legend',
    family: 'scientific-pro',
    category: 'gis',
    name: 'Legend 制图图例',
    component: 'TwinLegend',
    summary: '连续色带与多要素离散图例（SP-G02），柔和边界与清晰刻度。',
    useCases: ['水深场/高程场制图图例'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-G02', name: '连续色带与分类图例' }],
    counterpartSlug: 'twin-legend',
    searchKeywords: ['图例', '色带', 'GIS', 'TwinLegend', 'SP-G02'],
  }),
  makeEntry({
    slug: 'twin-map-toolbar',
    family: 'scientific-pro',
    category: 'gis',
    name: 'MapToolbar 平面地图工具条',
    component: 'TwinMapToolbar',
    summary: '32px 纯白成组地图控制条（SP-G03），支持竖向/横向语义操作。',
    useCases: ['地图缩放/复位/图层/量测控制'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-G03', name: '成组平面地图工具条' }],
    counterpartSlug: 'twin-map-toolbar',
    searchKeywords: ['地图工具条', '缩放', 'GIS', 'TwinMapToolbar', 'SP-G03'],
  }),
  makeEntry({
    slug: 'twin-basemap-picker',
    family: 'scientific-pro',
    category: 'gis',
    name: 'BasemapPicker 底图卡片',
    component: 'TwinBasemapPicker',
    summary: '6px 圆角纯白缩略卡 + 清晰 1px 蓝色激活环（SP-G04），支持未授权底图禁用说明。',
    useCases: ['浅色矢量/暗底对照/工作区背景切换'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-G04', name: '平面底图缩略卡' }],
    counterpartSlug: 'twin-basemap-picker',
    searchKeywords: ['底图', 'GIS', 'TwinBasemapPicker', 'SP-G04'],
  }),
  makeEntry({
    slug: 'twin-view-preset-bar',
    family: 'scientific-pro',
    category: 'gis',
    name: 'ViewPresetBar 视角书签栏',
    component: 'TwinViewPresetBar',
    summary: '白底细边视角定位按钮组 + #F1F5F9 快捷键角标（SP-G05）。',
    useCases: ['流域全图与关键监测断面快捷定位'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-G05', name: '快捷键视角定位条' }],
    counterpartSlug: 'twin-view-preset-bar',
    searchKeywords: ['视角', '书签', 'GIS', 'TwinViewPresetBar', 'SP-G05'],
  }),
  makeEntry({
    slug: 'twin-time-controller',
    family: 'scientific-pro',
    category: 'timeline',
    name: 'TimeController 科研平面时间轴',
    component: 'TwinTimeController',
    summary: '平面时间轴（SP-TL01）：4px 圆轨、14px 圆形白底拖拽点与高对比主播放按钮，默认不自动循环。',
    useCases: ['科研历史过程回溯与仿真推演'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-TL01', name: '科研平面时间轴' }],
    counterpartSlug: 'twin-time-controller',
    searchKeywords: ['时间轴', '播放', '回溯', 'TwinTimeController', 'SP-TL01'],
  }),
  makeEntry({
    slug: 'twin-spatial-marker',
    family: 'scientific-pro',
    category: 'spatial',
    name: 'SpatialMarker 制图点位标注',
    component: 'TwinSpatialMarker',
    summary: '透明无外框 + 6px 纯白浮标卡 + 10px 带白环圆形定位点（SP-S01），明/暗底图均清晰。',
    useCases: ['浅色与深色矢量地图测站标注'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-S01', name: '制图圆点与白底标牌' }],
    counterpartSlug: 'twin-spatial-marker',
    searchKeywords: ['点位', '标注', '地图标牌', 'TwinSpatialMarker', 'SP-S01'],
  }),
  makeEntry({
    slug: 'twin-callout-label',
    family: 'scientific-pro',
    category: 'spatial',
    name: 'CalloutLabel 纯白引线标注',
    component: 'TwinCalloutLabel',
    summary: '纯白 6px 圆角卡片 + 石板灰引导折线（SP-S01），去蓝渐变去斜纹。',
    useCases: ['关键测站引出式读数卡'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-S01', name: '纯白制图引线卡' }],
    counterpartSlug: 'twin-callout-label',
    searchKeywords: ['引线', '标注', 'TwinCalloutLabel', 'SP-S01'],
  }),
  makeEntry({
    slug: 'twin-floating-info-card',
    family: 'scientific-pro',
    category: 'spatial',
    name: 'FloatingInfoCard 平面属性浮窗',
    component: 'TwinFloatingInfoCard',
    summary: '纯白头部 + 幽灵关闭按钮 + 无边框水平细线键值行（SP-S01），适配明/暗底图。',
    useCases: ['点击空间点位展开对象属性检视浮窗'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [{ code: 'SP-S01', name: '纯白平面属性浮窗' }],
    counterpartSlug: 'twin-floating-info-card',
    searchKeywords: ['浮窗', '详情卡', '检视', 'TwinFloatingInfoCard', 'SP-S01'],
  }),
  makeEntry({
    slug: 'twin-motion',
    family: 'scientific-pro',
    category: 'motion',
    name: 'Motion 轻量实用过渡',
    component: 'TwinMotion',
    summary: '2 种无循环科研过渡动效（SP-FX01 淡入 180ms / SP-FX02 短距滑动 200ms），零常驻扫光。',
    useCases: ['浮窗/抽屉/面板温和显隐'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: [
      { code: 'SP-FX01', name: '实用淡入 (sp-fade · 180ms)' },
      { code: 'SP-FX02', name: '短距滑动 (sp-slide · 200ms)' },
    ],
    counterpartSlug: 'twin-motion',
    searchKeywords: ['动效', '动画', '过渡', 'TwinMotion', 'SP-FX01', 'SP-FX02'],
  }),
  makeEntry({
    slug: 'twin-theme-customizer',
    family: 'scientific-pro',
    category: 'themes',
    name: 'ThemeCustomizer 科研主题工坊',
    component: 'TwinThemeCustomizer',
    summary: 'Scientific Pro 科研蓝预设、WCAG AA ≥4.5:1 强调色实时校核、密度切换与实时 JSON 配置导出。',
    useCases: ['定制科研强调色并导出主题 JSON'],
    reviewStatus: 'Candidate',
    compatibleFamilies: ['scientific-pro', 'industrial-hud'],
    compatibleThemes: SCIENTIFIC_PRO_THEMES_LABEL,
    variants: TWIN_SCIENTIFIC_THEME_LIST.map((t) => ({ code: t.theme, name: t.label, description: t.description })),
    counterpartSlug: 'twin-theme-customizer',
    searchKeywords: ['主题', '科研蓝', 'Tokens', 'WCAG', 'TwinThemeCustomizer', 'scientific-pro-blue'],
  }),
] as const

export function getFamilyComponents(family: StudioFamilyId): StudioComponentEntry[] {
  return STUDIO_COMPONENT_REGISTRY.filter((item) => item.family === family)
}

export function getCategoryComponents(
  family: StudioFamilyId,
  category: StudioComponentCategoryId,
): StudioComponentEntry[] {
  return STUDIO_COMPONENT_REGISTRY.filter((item) => item.family === family && item.category === category)
}

export function findComponentEntry(
  family: StudioFamilyId,
  category: StudioCategoryId,
  slug?: string,
): StudioComponentEntry | null {
  if (category === 'overview' || category === 'guides') return null
  const list = getCategoryComponents(family, category)
  if (!list.length) return null
  if (!slug) return list[0]
  return list.find((item) => item.slug === slug) ?? null
}

export function getCategoryCountBadge(family: StudioFamilyId, category: StudioCategoryId): string {
  if (category === 'overview' || category === 'guides') return ''
  const comps = getCategoryComponents(family, category)
  if (!comps.length) return ''
  if (category === 'charts') {
    return family === 'scientific-pro' ? '3+13' : String(TWIN_CHART_PRESETS.length)
  }
  if (comps.length === 1) {
    const vCount = comps[0].variants.length
    return vCount > 1 ? String(vCount) : ''
  }
  return String(comps.length)
}

export interface FamilySwitchResolution {
  routePath: string
  category: StudioCategoryId
  componentSlug?: string
  fallbackNotice: string | null
}

/**
 * When switching between Industrial HUD and Scientific Pro, preserves the equivalent
 * category/component whenever supported; otherwise gracefully falls back to the
 * target family overview (or matching category) with an explicit user-facing notice.
 */
export function resolveFamilySwitchTarget(
  targetFamily: StudioFamilyId,
  currentCategory: StudioCategoryId,
  currentComponentSlug?: string,
): FamilySwitchResolution {
  if (currentCategory === 'overview' || currentCategory === 'guides') {
    return {
      routePath: buildStudioRoute(targetFamily, currentCategory),
      category: currentCategory,
      fallbackNotice: null,
    }
  }

  // Charts keep the exact preset slug (C01..C16) across both families!
  if (currentCategory === 'charts' && currentComponentSlug) {
    const isChartId = TWIN_CHART_PRESETS.some((p) => p.id === currentComponentSlug)
    if (isChartId) {
      const experimentalNote =
        targetFamily === 'scientific-pro' && !SCIENTIFIC_VERIFIED_CHART_IDS.has(currentComponentSlug)
          ? `已切换至 Scientific Pro 的 ${currentComponentSlug} 图表预览（当前标注为实验性支持）。`
          : null
      return {
        routePath: buildStudioRoute(targetFamily, 'charts', currentComponentSlug),
        category: 'charts',
        componentSlug: currentComponentSlug,
        fallbackNotice: experimentalNote,
      }
    }
  }

  const sourceFamily: StudioFamilyId = targetFamily === 'scientific-pro' ? 'industrial-hud' : 'scientific-pro'
  const sourceEntry = currentComponentSlug
    ? findComponentEntry(sourceFamily, currentCategory, currentComponentSlug)
    : null

  if (currentComponentSlug && sourceEntry) {
    const targetSlug = sourceEntry.counterpartSlug
    if (targetSlug) {
      const targetEntry = findComponentEntry(targetFamily, currentCategory, targetSlug)
      if (targetEntry) {
        return {
          routePath: buildStudioRoute(targetFamily, currentCategory, targetEntry.slug),
          category: currentCategory,
          componentSlug: targetEntry.slug,
          fallbackNotice: null,
        }
      }
    }
    // Unsupported individual component in target family -> fall back to target overview with clear notice
    return {
      routePath: buildStudioRoute(targetFamily, 'overview'),
      category: 'overview',
      fallbackNotice: `当前组件「${sourceEntry.name}」仅在 ${sourceFamily === 'industrial-hud' ? 'Industrial HUD' : 'Scientific Pro'} 中提供，已自动跳转至目标系列总览。`,
    }
  }

  const targetCatComps = getCategoryComponents(targetFamily, currentCategory)
  if (targetCatComps.length > 0) {
    return {
      routePath: buildStudioRoute(targetFamily, currentCategory),
      category: currentCategory,
      fallbackNotice: null,
    }
  }

  return {
    routePath: buildStudioRoute(targetFamily, 'overview'),
    category: 'overview',
    fallbackNotice: `目标系列暂未提供该分类，已返回系列总览。`,
  }
}

/**
 * Ranked instant global search across Chinese names, component symbols, style names,
 * variant codes (e.g. SP-P03, wing-armada, C10, FX02), and chart presets.
 */
export function searchStudioCatalog(
  rawQuery: string,
  preferredFamily?: StudioFamilyId,
): StudioSearchHit[] {
  const q = rawQuery.trim().toLowerCase()
  const hits: StudioSearchHit[] = []

  if (!q) {
    // Empty query shows quick popular jump targets for the preferred family
    const fam = preferredFamily ?? 'industrial-hud'
    for (const entry of getFamilyComponents(fam).slice(0, 8)) {
      hits.push({
        id: `${entry.family}:${entry.slug}`,
        kind: 'component',
        family: entry.family,
        category: entry.category,
        componentSlug: entry.slug,
        title: entry.name,
        subtitle: `${entry.component} · ${entry.summary}`,
        badge: entry.family === 'scientific-pro' ? 'Scientific Pro' : 'Industrial HUD',
        routePath: buildStudioRoute(entry.family, entry.category, entry.slug),
        score: 10,
      })
    }
    return hits
  }

  // 1. Search all component entries in both families
  for (const entry of STUDIO_COMPONENT_REGISTRY) {
    const nameL = entry.name.toLowerCase()
    const compL = entry.component.toLowerCase()
    const summaryL = entry.summary.toLowerCase()
    const exactCode = entry.variants.some((v) => v.code.toLowerCase() === q)
    const variantMatch = entry.variants.find(
      (v) => v.code.toLowerCase().includes(q) || v.name.toLowerCase().includes(q),
    )
    const kwMatch = entry.searchKeywords.some((k) => k.toLowerCase().includes(q))

    let score = 0
    if (exactCode || compL === q || entry.slug === q) score += 100
    else if (nameL.includes(q) || compL.includes(q)) score += 70
    else if (variantMatch) score += 60
    else if (kwMatch || summaryL.includes(q)) score += 40

    if (score > 0) {
      if (preferredFamily && entry.family === preferredFamily) score += 12
      const matchedHint = variantMatch ? `命中样式 ${variantMatch.code} ${variantMatch.name}` : entry.summary
      hits.push({
        id: `comp:${entry.family}:${entry.category}:${entry.slug}`,
        kind: 'component',
        family: entry.family,
        category: entry.category,
        componentSlug: entry.slug,
        title: entry.name,
        subtitle: `${entry.component} · ${matchedHint}`,
        badge: entry.family === 'scientific-pro' ? 'Scientific Pro' : 'Industrial HUD',
        routePath: buildStudioRoute(entry.family, entry.category, entry.slug),
        score,
      })
    }
  }

  // 2. Search individual ECharts chart presets (C01..C16) for direct single-chart jumps
  for (const preset of TWIN_CHART_PRESETS) {
    const hay = `${preset.id} ${preset.name} ${preset.subtitle} ${preset.category}`.toLowerCase()
    if (hay.includes(q)) {
      const targetFam: StudioFamilyId = preferredFamily ?? 'industrial-hud'
      const exact = preset.id.toLowerCase() === q
      hits.push({
        id: `chart:${targetFam}:${preset.id}`,
        kind: 'chart',
        family: targetFam,
        category: 'charts',
        componentSlug: preset.id,
        title: `${preset.name}（${preset.id}）`,
        subtitle: `图表案例 · ${preset.subtitle}`,
        badge: targetFam === 'scientific-pro' ? 'Scientific Pro 图表' : 'Industrial HUD 图表',
        routePath: buildStudioRoute(targetFam, 'charts', preset.id),
        score: exact ? 115 : 76,
      })
    }
  }

  // 3. Search categories
  for (const cat of STUDIO_CATEGORIES) {
    if (cat.label.toLowerCase().includes(q) || cat.id.toLowerCase().includes(q)) {
      const targetFam: StudioFamilyId = preferredFamily ?? 'industrial-hud'
      hits.push({
        id: `cat:${targetFam}:${cat.id}`,
        kind: 'category',
        family: targetFam,
        category: cat.id,
        title: cat.label,
        subtitle: cat.shortDesc[targetFam],
        badge: targetFam === 'scientific-pro' ? 'Scientific Pro 分类' : 'Industrial HUD 分类',
        routePath: buildStudioRoute(targetFam, cat.id),
        score: 48,
      })
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, 18)
}
