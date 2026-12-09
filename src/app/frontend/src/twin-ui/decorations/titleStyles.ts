import { ALL_THEMES_LABEL, type TwinStyleRegistryItem, type TwinStyleReviewStatus } from '../registry/styleRegistry'

export type TwinTitleStyleId = 'T01' | 'T02' | 'T03' | 'T04' | 'T05' | 'T06' | 'T07' | 'T08'
export type TwinDividerStyleId = 'D01' | 'D02' | 'D03' | 'D04'

export interface TwinTitleStyleMeta extends TwinStyleRegistryItem {
  id: TwinTitleStyleId
  code: TwinTitleStyleId
  slug: string
}

export interface TwinDividerStyleMeta extends TwinStyleRegistryItem {
  id: TwinDividerStyleId
  code: TwinDividerStyleId
  slug: string
}

export const TWIN_TITLE_STYLES: readonly TwinTitleStyleMeta[] = [
  {
    code: 'T01',
    id: 'T01',
    slug: 'nameplate',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '机械铭牌标题',
    category: '结构标题',
    description: '斜切双杠前缀 + 金属铭牌底板 + 右侧工业斜纹散热格，还原 H01–H03 核心标题语言。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'T02',
    id: 'T02',
    slug: 'wing-bevel',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '斜切翼片标题',
    category: '机甲标题',
    description: '对称斜切梯形翼片托底 + 两侧翼尖光栅，适合作为面板核心高亮标题或居中分区头。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'T03',
    id: 'T03',
    slug: 'double-metal',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '双层金属标题',
    category: '重装标题',
    description: 'CNC 双棱明暗拉丝钢板标题栏 + 顶缘高光棱线 + 铆钉端头，厚重工业控制台质感。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'T04',
    id: 'T04',
    slug: 'energy-bar',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '纵向能量条标题',
    category: '科技标题',
    description: '左侧发光能量立柱 + 渐变能量底线，信息清晰利落、不挤占水平空间。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'T05',
    id: 'T05',
    slug: 'stepped-tech',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '阶梯科技标题',
    category: '机甲标题',
    description: '非对称阶梯折角铭牌 + 底部微斜纹阶台 + 右延引导线，参考硬核 HUD 标注视觉。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'T06',
    id: 'T06',
    slug: 'luminous-rail',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '局部发光底轨标题',
    category: '科技标题',
    description: '克制文字区叠加羽化高光底部能量轨与光核节点，动效开启时呈现温和流光。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'T07',
    id: 'T07',
    slug: 'clean-industrial',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '简约工业标题',
    category: '极简标题',
    description: '极简斜杠符号 + 清晰字体层级 + 细线底边，适合科研、浅色实景与高可读场景。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'T08',
    id: 'T08',
    slug: 'monitor-compact',
    component: 'TwinSectionTitle',
    batch: 'UI-04',
    name: '数据监测专用标题',
    category: '监测标题',
    description: '高密度单行紧凑结构 + 微点状态锚标，专为多图表网格与高频监测列表设计。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
] as const

export const TWIN_DIVIDER_STYLES: readonly TwinDividerStyleMeta[] = [
  {
    code: 'D01',
    id: 'D01',
    slug: 'tech-line',
    component: 'TwinDivider',
    batch: 'UI-04',
    name: '水平科技分割线',
    category: '分割装饰',
    description: '双端锚点节点 + 局部高亮能量段 + 精密细轨，支持居中或左对齐文案插槽。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'D02',
    id: 'D02',
    slug: 'scale-ruler',
    component: 'TwinDivider',
    batch: 'UI-04',
    name: '刻度尺装饰分割线',
    category: '分割装饰',
    description: '精密工程主副刻度标尺线，强化仪器测量与时空基准氛围。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'D03',
    id: 'D03',
    slug: 'chevron-track',
    component: 'TwinDivider',
    batch: 'UI-04',
    name: '斜纹机械导轨分割线',
    category: '分割装饰',
    description: '两侧 45° 斜切机械纹理与实线衔接，适合重装控制面板内部区块切分。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
  {
    code: 'D04',
    id: 'D04',
    slug: 'energy-beam',
    component: 'TwinDivider',
    batch: 'UI-04',
    name: '羽化光束分割线',
    category: '分割装饰',
    description: '中央柔亮、两端平滑渐隐的轻量光束分隔，适配透明叠加面板与浅色主题。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
  },
] as const
