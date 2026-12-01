import { ALL_THEMES_LABEL, type TwinStyleRegistryItem, type TwinStyleReviewStatus } from '../registry/styleRegistry'

export type TwinMotionPresetId =
  | 'panel-fade'
  | 'mechanical-unfold'
  | 'sidebar-slide-left'
  | 'sidebar-slide-right'
  | 'module-switch'
  | 'state-fade'

export interface TwinMotionCatalogItem extends TwinStyleRegistryItem {
  code: string
  durationMs: number
  mechanism: 'CSS/Vue Transition' | 'rAF' | 'SVG SMIL'
}

export const TWIN_MOTION_PRESETS: readonly TwinMotionCatalogItem[] = [
  {
    code: 'FX01',
    id: 'panel-fade',
    component: 'TwinMotion',
    batch: 'UI-12',
    name: '面板渐入 (Panel Fade)',
    category: '入场过渡',
    description: '基于 GPU opacity + translateY 的平滑面板渐入，支持错峰索引且不阻断交互。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 260,
    mechanism: 'CSS/Vue Transition',
  },
  {
    code: 'FX02',
    id: 'mechanical-unfold',
    component: 'TwinMotion',
    batch: 'UI-12',
    name: '面板机械展开 (Mechanical Unfold)',
    category: '入场过渡',
    description: '工业风水平轴心微展开动效（scaleX + opacity），契合装甲舱体气质。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 320,
    mechanism: 'CSS/Vue Transition',
  },
  {
    code: 'FX03',
    id: 'sidebar-slide-left',
    component: 'TwinMotion',
    batch: 'UI-12',
    name: '侧边栏滑入/收起 (Sidebar Slide)',
    category: '布局折叠',
    description: '左右悬浮侧栏滑入滑出，释放中央三维画布空间并联动内部图表 resize。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 240,
    mechanism: 'CSS/Vue Transition',
  },
  {
    code: 'FX04',
    id: 'panel-collapse',
    component: 'TwinPanel',
    batch: 'UI-12',
    name: '面板网格零跳动折叠 (Panel Collapse)',
    category: '布局折叠',
    description: 'CSS Grid grid-template-rows 0fr ↔ 1fr 零布局跳动平滑展开与收起。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 240,
    mechanism: 'CSS/Vue Transition',
  },
  {
    code: 'FX05',
    id: 'number-tween',
    component: 'useNumberTween',
    batch: 'UI-12',
    name: '数字平滑过渡 (rAF Number Tween)',
    category: '数据动效',
    description: '360ms easeOutCubic 数值补间；快速连续触发立即取消前序 rAF，缺测/异常立即切换。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 360,
    mechanism: 'rAF',
  },
  {
    code: 'FX06',
    id: 'border-flow',
    component: 'TwinPanelFrame',
    batch: 'UI-12',
    name: '边框能量流光 (Border Energy Flow)',
    category: '科技光效',
    description: '低频羽化边缘光束沿工业边框滑行，降级动效与隐藏态自动停用。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 7600,
    mechanism: 'SVG SMIL',
  },
  {
    code: 'FX07',
    id: 'title-scan',
    component: 'TwinSectionTitle',
    batch: 'UI-12',
    name: '标题底轨扫描 (Title Rail Scan)',
    category: '科技光效',
    description: '克制的微扫描光束沿标题能量底轨轻扫，可随面板 animated 属性一键关闭。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 5200,
    mechanism: 'CSS/Vue Transition',
  },
  {
    code: 'FX08',
    id: 'module-switch',
    component: 'TwinMotion',
    batch: 'UI-12',
    name: '模块平级切换 (Module Switch)',
    category: '交互切换',
    description: '200ms out-in 无闪白内容切换，适配业务模式与工作区 Tab 切换。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 200,
    mechanism: 'CSS/Vue Transition',
  },
  {
    code: 'FX09',
    id: 'state-fade',
    component: 'TwinMotion',
    batch: 'UI-12',
    name: '加载与异常态过渡 (State Transition)',
    category: '状态反馈',
    description: '180ms 轻量骨架屏 ↔ 就绪态 ↔ 可恢复异常态平滑交接，避免界面硬切闪烁。',
    themes: ALL_THEMES_LABEL,
    status: 'Reviewing' as TwinStyleReviewStatus,
    durationMs: 180,
    mechanism: 'CSS/Vue Transition',
  },
] as const
