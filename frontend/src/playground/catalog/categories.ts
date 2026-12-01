import type { StudioCategoryId, StudioCategoryMeta, StudioFamilyId, StudioFamilyMeta } from './types'

export const STUDIO_FAMILIES: Record<StudioFamilyId, StudioFamilyMeta> = {
  'industrial-hud': {
    id: 'industrial-hud',
    name: 'Industrial HUD',
    cnLabel: '工业科技系列',
    tagline: '硬核工业控制台与大屏指挥体系',
    description:
      '面向数字孪生大屏、指挥调度中心、工业实时监测与工程仿真。强调机械几何层次、1:1 非拉伸 SVG 边框、三档光效引擎与 5 套多色换肤（含 Light Glass 兼容主题）。',
    scenarios: ['数字孪生指挥大屏', '水利枢纽调度中心', '工业设备与过程监控', '多画面工程仿真控制台'],
    defaultTheme: 'industrial-hud',
    defaultBackdrop: 'deep-console',
  },
  'scientific-pro': {
    id: 'scientific-pro',
    name: 'Scientific Pro',
    cnLabel: '现代科研系列',
    tagline: '克制专业的科研 GIS 与数据分析工作台',
    description:
      '独立于工业换色的浅色科研设计体系。采用中性浅灰画布、纯白纸面、1px 精细边线与 WCAG AA 校核的科研蓝交互，专注长时间数据阅读、空间地图操作与科学图表表达。',
    scenarios: ['科研 GIS 空间分析工作台', '流域水文与生态监测平台', '实验数据对比与报表系统', '高可读性专业桌面工具'],
    defaultTheme: 'scientific-pro-blue',
    defaultBackdrop: 'workspace-gray',
  },
}

export const STUDIO_FAMILY_LIST: readonly StudioFamilyMeta[] = [
  STUDIO_FAMILIES['industrial-hud'],
  STUDIO_FAMILIES['scientific-pro'],
]

export const STUDIO_CATEGORIES: readonly StudioCategoryMeta[] = [
  {
    id: 'overview',
    group: 'start',
    groupLabel: '起步',
    label: '系列总览',
    shortDesc: {
      'industrial-hud': '浏览工业科技系列全量组件与快速起步',
      'scientific-pro': '浏览现代科研系列组件能力与工作台样板',
    },
    legacyTestId: 'studio-nav-overview',
  },
  {
    id: 'guides',
    group: 'start',
    groupLabel: '起步',
    label: '开发指南',
    shortDesc: {
      'industrial-hud': '安装、按需导入、主题系统与架构边界',
      'scientific-pro': 'TwinStyleScope 隔离、浅色规范与快速接入',
    },
    legacyTestId: 'studio-nav-guides',
  },
  {
    id: 'layouts',
    group: 'structure',
    groupLabel: '页面骨架',
    label: '布局模板',
    shortDesc: {
      'industrial-hud': '6 种大屏空间与监控网格布局模板',
      'scientific-pro': '双侧悬浮 GIS 与单侧科研分析工作台',
    },
    legacyTestId: 'studio-nav-layouts',
  },
  {
    id: 'headers',
    group: 'structure',
    groupLabel: '页面骨架',
    label: '顶部标题栏',
    shortDesc: {
      'industrial-hud': '13 款一体式 SVG 工业顶栏与三档光效引擎',
      'scientific-pro': '3 款纯 DOM/CSS 科研平直顶栏候选',
    },
    legacyTestId: 'studio-nav-headers',
  },
  {
    id: 'panels',
    group: 'structure',
    groupLabel: '页面骨架',
    label: '面板容器',
    shortDesc: {
      'industrial-hud': '10 款机械护角与斜切重甲边框容器',
      'scientific-pro': '纯白卡片、无框分节、地图浮层与属性检视面板',
    },
    legacyTestId: 'studio-nav-panels',
  },
  {
    id: 'decorations',
    group: 'structure',
    groupLabel: '页面骨架',
    label: '标题与装饰',
    shortDesc: {
      'industrial-hud': '8 款解耦标题装饰与 4 款刻度科技分隔线',
      'scientific-pro': '3 款排版层级标题与中性 1px 分隔线',
    },
    legacyTestId: 'studio-nav-decorations',
  },
  {
    id: 'controls',
    group: 'data',
    groupLabel: '交互与数据',
    label: '基础交互控件',
    shortDesc: {
      'industrial-hud': '5 类工业按钮、分段器、开关、滑块、复选框与下拉',
      'scientific-pro': '主/次/文本按钮与 32px 科研表单控件族',
    },
    legacyTestId: 'studio-nav-buttons',
  },
  {
    id: 'metrics',
    group: 'data',
    groupLabel: '交互与数据',
    label: '指标与状态',
    shortDesc: {
      'industrial-hud': '10 类工业数据指标卡与三重冗余状态徽标',
      'scientific-pro': '平面核心指标、微折线卡与柔和语义徽标',
    },
    legacyTestId: 'studio-nav-metrics',
  },
  {
    id: 'charts',
    group: 'data',
    groupLabel: '交互与数据',
    label: '数据图表',
    shortDesc: {
      'industrial-hud': '16 类 ECharts 6 动态图表 × 3 套视觉方案',
      'scientific-pro': '首批重点验证 3 类 + 其余 13 类实验性支持',
    },
    legacyTestId: 'studio-nav-charts',
  },
  {
    id: 'tables',
    group: 'data',
    groupLabel: '交互与数据',
    label: '数据表格',
    shortDesc: {
      'industrial-hud': '6 类高密度工业表格与状态排行列表',
      'scientific-pro': '轻灰吸顶表头与等宽数值右对齐科研数据表',
    },
    legacyTestId: 'studio-nav-table',
  },
  {
    id: 'gis',
    group: 'spatial',
    groupLabel: '空间与时间',
    label: 'GIS 空间控件',
    shortDesc: {
      'industrial-hud': '引擎无关图层树、连续色带图例、工具条与底图视角',
      'scientific-pro': '高对比图层树（勾选/选中解耦）与平面地图工具族',
    },
    legacyTestId: 'studio-nav-gis',
  },
  {
    id: 'timeline',
    group: 'spatial',
    groupLabel: '空间与时间',
    label: '时间轴与播放',
    shortDesc: {
      'industrial-hud': '4 种时间轴形态与模块平级切换器',
      'scientific-pro': '平面轨道时间轴与清晰倍速回溯控件',
    },
    legacyTestId: 'studio-nav-controls',
  },
  {
    id: 'spatial',
    group: 'spatial',
    groupLabel: '空间与时间',
    label: '空间标注与浮窗',
    shortDesc: {
      'industrial-hud': '工业点位标牌、45° 引线标注与信息浮窗',
      'scientific-pro': '制图定位点、纯白引线卡与无框细线属性浮窗',
    },
    legacyTestId: 'studio-nav-spatial',
  },
  {
    id: 'motion',
    group: 'system',
    groupLabel: '动效与主题',
    label: '动画效果',
    shortDesc: {
      'industrial-hud': '9 种 GPU 工业过渡动效与数字缓动工具',
      'scientific-pro': '2 种无循环轻量实用过渡动效',
    },
    legacyTestId: 'studio-nav-motion',
  },
  {
    id: 'themes',
    group: 'system',
    groupLabel: '动效与主题',
    label: '主题工坊',
    shortDesc: {
      'industrial-hud': '5 套工业与实景兼容预设（含 Light Glass）',
      'scientific-pro': '科研蓝主题、WCAG AA 强调色校核与配置导出',
    },
    legacyTestId: 'studio-nav-tokens',
  },
] as const

export const STUDIO_CATEGORY_MAP: Record<StudioCategoryId, StudioCategoryMeta> = Object.fromEntries(
  STUDIO_CATEGORIES.map((c) => [c.id, c]),
) as Record<StudioCategoryId, StudioCategoryMeta>

export function isValidStudioFamily(value: unknown): value is StudioFamilyId {
  return value === 'industrial-hud' || value === 'scientific-pro'
}

export function isValidStudioCategory(value: unknown): value is StudioCategoryId {
  return typeof value === 'string' && value in STUDIO_CATEGORY_MAP
}

export function buildStudioRoute(
  family: StudioFamilyId,
  category: StudioCategoryId = 'overview',
  componentSlug?: string,
): string {
  if (componentSlug) {
    return `/dev/twin-ui/${family}/${category}/${encodeURIComponent(componentSlug)}`
  }
  return `/dev/twin-ui/${family}/${category}`
}
