import { ALL_THEMES_LABEL, type TwinStyleRegistryItem, type TwinStyleReviewStatus } from '../registry/styleRegistry'

export type TwinPanelFrameId =
  | 'P01'
  | 'P02'
  | 'P03'
  | 'P04'
  | 'P05'
  | 'P06'
  | 'P07'
  | 'P08'
  | 'P09'
  | 'P10'

export interface TwinPanelFrameMeta extends TwinStyleRegistryItem {
  id: TwinPanelFrameId
  code: TwinPanelFrameId
  slug: string
  recommendedCut: number
  defaultAlpha: number
  supportsPulse: boolean
}

export const TWIN_PANEL_FRAMES: readonly TwinPanelFrameMeta[] = [
  {
    code: 'P01',
    id: 'P01',
    slug: 'standard-industrial',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '标准工业面板',
    category: '核心容器',
    description: '精密 1px 直角斜切框 + 对角高光护角 + 顶缘微刻度，适合绝大多数常规大屏模块。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 10,
    defaultAlpha: 0.9,
    supportsPulse: true,
  },
  {
    code: 'P02',
    id: 'P02',
    slug: 'corner-armor',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '四角装甲',
    category: '重装机甲',
    description: '四角 CNC 加厚 L 型机械护角 + 侧翼铆钉校准点 + 底部聚焦能量条，装备厚重感强。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 8,
    defaultAlpha: 0.92,
    supportsPulse: true,
  },
  {
    code: 'P03',
    id: 'P03',
    slug: 'chamfer-armor',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '斜切重甲',
    category: '重装机甲',
    description: '非对称左上阶梯装甲翼片 + 双层斜切轮廓 + 顶/底机械斜切通气格，强视觉重心。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 12,
    defaultAlpha: 0.92,
    supportsPulse: true,
  },
  {
    code: 'P04',
    id: 'P04',
    slug: 'energy-rail',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '能量导轨',
    category: '科技光效',
    description: '上下分段式高亮能量光轨 + 边角光导卡扣 + 可开关的羽化边缘能量扫光。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 10,
    defaultAlpha: 0.9,
    supportsPulse: true,
  },
  {
    code: 'P05',
    id: 'P05',
    slug: 'tactical-reticle',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '战术控制框',
    category: '战术指挥',
    description: '外置 L 型校准框 + 两侧精密毫米刻度尺 + 顶部中央锁扣 + 底部三联信标微点。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 0,
    defaultAlpha: 0.88,
    supportsPulse: false,
  },
  {
    code: 'P06',
    id: 'P06',
    slug: 'double-chassis',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '双层机械框',
    category: '重装机甲',
    description: '内外双层金属描边 + 顶/底对称内凹腰槽 + 四角铆钉孔 + 侧缘散热齿格，立体金属厚度。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 10,
    defaultAlpha: 0.93,
    supportsPulse: true,
  },
  {
    code: 'P07',
    id: 'P07',
    slug: 'gis-translucent',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '半透明实景框',
    category: '空间叠加',
    description: '专为 GIS/三维实景底图设计的低遮挡通透框，清晰柔雾托底 + 细线微角标，确保地图主体通透。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 6,
    defaultAlpha: 0.76,
    supportsPulse: false,
  },
  {
    code: 'P08',
    id: 'P08',
    slug: 'monitor-dense',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '数据监测框',
    category: '高密监测',
    description: '对标 Grafana 专业工业监测风：锐利 1px 结构线 + 顶部极细高亮指示条，最大化内容视口。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 0,
    defaultAlpha: 0.94,
    supportsPulse: false,
  },
  {
    code: 'P09',
    id: 'P09',
    slug: 'segmented-glow',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '局部高光框',
    category: '科技光效',
    description: '分段式金属折角 + 右下阶梯斜纹托梁 + 两侧精密锚点，克制呈现局部高亮层次。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 8,
    defaultAlpha: 0.9,
    supportsPulse: true,
  },
  {
    code: 'P10',
    id: 'P10',
    slug: 'minimal-hud',
    component: 'TwinPanel',
    batch: 'UI-03',
    name: '极简工业框',
    category: '科研极简',
    description: '弱边框、低视觉干扰的精炼工业骨架，仅保留微弱轮廓线与四角十字准星。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    recommendedCut: 0,
    defaultAlpha: 0.84,
    supportsPulse: false,
  },
] as const

export function resolveDefaultFrameForVariant(
  variant: 'standard' | 'highlight' | 'structural' | 'overlay',
): TwinPanelFrameId {
  if (variant === 'highlight') return 'P04'
  if (variant === 'structural') return 'P06'
  if (variant === 'overlay') return 'P07'
  return 'P01'
}
