/**
 * UI-02 Global Header Architectural Styles Registry (9 Hand-Crafted Machined Styles)
 * Built with non-stretched 1:1 fixed-aspect machined SVG end-caps, brushed metallic lighting,
 * volumetric core glow, and seamless wing rail docking (6 Centered + 3 Left-Anchored/Split).
 */

export type TwinHeaderVariant =
  | 'reactor-spine'
  | 'crown-reactor'
  | 'command-console'
  | 'horizon-wings'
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
    code: 'H-01',
    name: '反应堆主脊',
    englishName: 'Reactor Spine',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['H-C01', 'H01'],
    description: '一体成型六边反应主舱 + 非拉伸精密斜切护肩 + 底部白热能量光脊与漫反射光晕，厚重协调（旗舰主推）。',
  },
  {
    id: 'crown-reactor',
    code: 'H-02',
    name: '冠顶反应舱',
    englishName: 'Crown Reactor',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['H-C03', 'R03'],
    description: '顶部阶梯冠冕微标 + 双层翼展护颊 + 柔和底部能量辉光，主体随标题自然延展，庄重立体（总览主推）。',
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
    description: '紧贴主标题两侧的 1:1 真实立体铆钉斜角钢柱 + 碳纤微网内凹屏 + 锁紧底梁，机械装配质感自然。',
  },
  {
    id: 'horizon-wings',
    code: 'H-04',
    name: '展翼流光轨',
    englishName: 'Horizon Wings',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['H-C02', 'H-C04'],
    description: '去繁就简的开放式航天流光翼，渐细导光刃向两侧自然收尖，叠加轻透标题光晕，与三维实景高度融合。',
  },
  {
    id: 'matrix-beam',
    code: 'H-05',
    name: '矩阵光束',
    englishName: 'Matrix Beam',
    align: 'center',
    category: 'centered',
    references: ['H-C06', 'H01'],
    description: '轻透玻璃主舱外侧紧贴渐隐电平矩阵光柱与双层光纤底轨，呼吸微光凸显实时感知张力。',
  },
  {
    id: 'minimal-tactical',
    code: 'H-06',
    name: '极简战术细轨',
    englishName: 'Minimal Tactical',
    align: 'center',
    category: 'centered',
    references: ['UI-02 #04', 'R04'],
    description: '磨砂微透玻璃横栏 + 1px 金属高光边缘 + 精密微角标，最大化释放三维实景视野。',
  },
  {
    id: 'left-forge',
    code: 'H-07',
    name: '左锻造重甲',
    englishName: 'Left Forge',
    align: 'left',
    category: 'left-split',
    recommended: true,
    references: ['UI-03 #07', 'A01'],
    description: '左侧紧贴标题锻造金属舱 + 45° 真实斜切散热风口自然过渡至右侧操作甲板，硬朗利落。',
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
    description: '机械桥接头无缝衔接左品牌舱、中内凹扩展槽（#center）与右状态舱，分区清晰紧凑无空洞。',
  },
  {
    id: 'beacon-deck',
    code: 'H-09',
    name: '信标甲板',
    englishName: 'Beacon Deck',
    align: 'left',
    category: 'left-split',
    supportsCenterBay: true,
    references: ['UI-03 #12', 'UI-02 #06'],
    description: '左舰桥主标题 + 嵌入式微光态势信标带（#center 槽承载实时指标胶囊）+ 右运行状态甲板。',
  },
] as const
