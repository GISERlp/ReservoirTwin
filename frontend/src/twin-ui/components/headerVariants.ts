/**
 * UI-02 Global Header Architectural Styles Registry (10 Styles)
 * Redesigned with multi-layered HUD armor depth based on user-confirmed design sheets:
 * 7 Centered Symmetric / Minimal styles + 3 Left-Anchored / Split-Bay Command styles.
 */

export type TwinHeaderVariant =
  | 'reactor-spine'
  | 'crown-reactor'
  | 'command-console'
  | 'twin-rail-axis'
  | 'tactical-banner'
  | 'matrix-beam'
  | 'minimal-tactical'
  | 'left-forge'
  | 'chassis-bridge'
  | 'beacon-deck'

export interface TwinHeaderVariantMeta {
  id: TwinHeaderVariant
  code: string
  name: string
  englishName: string
  align: 'center' | 'left'
  category: 'centered' | 'left-split'
  recommended?: boolean
  supportsCenterBay?: boolean
  references: readonly string[]
  description: string
}

export const TWIN_HEADER_VARIANTS: readonly TwinHeaderVariantMeta[] = [
  {
    id: 'reactor-spine',
    code: 'H-C01',
    name: '反应堆主脊',
    englishName: 'Reactor Spine',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['H-C01', 'H01'],
    description: '中央多边形反应主脊 + 层叠金属肩甲 + 底部能量导流梁，居中聚焦且结构厚重稳定（推荐主推）。',
  },
  {
    id: 'crown-reactor',
    code: 'H-C03',
    name: '冠顶反应舱',
    englishName: 'Crown Reactor',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['H-C03', 'R03'],
    description: '阶梯式冠顶舱体 + 双层斜切内嵌光框 + 翼展肩部导流，立体层级强、具备旗舰总览气势（推荐主推）。',
  },
  {
    id: 'command-console',
    code: 'H-03',
    name: '重装指挥台',
    englishName: 'Command Console',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['UI-02 #03', 'H01'],
    description: '左右重型斜角铆钉装甲立柱夹持中央内凹主屏，装备感与工业机械质感极强。',
  },
  {
    id: 'twin-rail-axis',
    code: 'H-C02',
    name: '双轨中轴',
    englishName: 'Twin Rail Axis',
    align: 'center',
    category: 'centered',
    references: ['H-C02', 'H02'],
    description: '上下贯穿双发光结构轨 + 两侧镜像斜纹机械翼，强调多源数据流动与协同联动。',
  },
  {
    id: 'tactical-banner',
    code: 'H-C04',
    name: '战术横幅',
    englishName: 'Tactical Banner',
    align: 'center',
    category: 'centered',
    references: ['H-C04', 'H03'],
    description: '高对比斜切战术横幅装甲 + 两侧双动势斜切翼条，干练锐利、辨识度高。',
  },
  {
    id: 'matrix-beam',
    code: 'H-C06',
    name: '矩阵光束',
    englishName: 'Matrix Beam',
    align: 'center',
    category: 'centered',
    references: ['H-C06', 'H01'],
    description: '中央透视标题舱 + 两侧渐隐电平矩阵光柱阵列 + 激光底束，突出实时感知与数据驱动氛围。',
  },
  {
    id: 'minimal-tactical',
    code: 'H-04',
    name: '极简战术细轨',
    englishName: 'Minimal Tactical',
    align: 'center',
    category: 'centered',
    references: ['UI-02 #04', 'R04'],
    description: '克制轻量的 1px 战术细轨与中央微切口，最大限度释放三维空间画布视野。',
  },
  {
    id: 'left-forge',
    code: 'H-07',
    name: '左锻造重甲框',
    englishName: 'Left Forge',
    align: 'left',
    category: 'left-split',
    recommended: true,
    references: ['UI-03 #07', 'A01'],
    description: '左侧重型锻造六边主甲块强锚定品牌标题，斜纹散热切口自然衔接右侧操作与状态舱。',
  },
  {
    id: 'chassis-bridge',
    code: 'H-08',
    name: '底盘桥分栏',
    englishName: 'Chassis Bridge',
    align: 'left',
    category: 'left-split',
    recommended: true,
    supportsCenterBay: true,
    references: ['UI-03 #08', 'A02'],
    description: '三段式“底盘桥”结构：左品牌锚定 + 中部独立内凹扩展槽（#center）+ 右时间状态舱。',
  },
  {
    id: 'beacon-deck',
    code: 'H-12',
    name: '信标甲板',
    englishName: 'Beacon Deck',
    align: 'left',
    category: 'left-split',
    supportsCenterBay: true,
    references: ['UI-03 #12', 'UI-02 #06'],
    description: '左侧舰桥主标题 + 中部内嵌态势信标带（#center 槽承载指标胶囊）+ 右侧运行状态甲板。',
  },
] as const
