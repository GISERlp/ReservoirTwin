/**
 * UI-02 Global Header Architectural Styles Registry (13 Monolithic 1:1 SVG Styles)
 * - 4 Full-Span Sci-Fi Wing Styles (H-10 to H-13): Rich left & right tech elements (armored chevrons,
 *   optical PCB circuits, radar horizon calibration, hydroelectric turbine trusses)
 * - 6 Clean Centered Styles (H-01 to H-06): Restrained focus on center sculpture
 * - 3 Left-Anchored / Modular Bridge Styles (H-07 to H-09)
 */

export type TwinHeaderFx = 'none' | 'subtle' | 'full'

export type TwinHeaderPulseMode = 'single' | 'symmetric' | 'off'

export type TwinHeaderVariant =
  | 'wing-armada'
  | 'telemetry-circuit'
  | 'radar-horizon'
  | 'cyber-turbine'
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
  category: 'wing-tech' | 'centered' | 'left-split'
  recommended?: boolean
  supportsCenterBay?: boolean
  references: readonly string[]
  description: string
}

export const TWIN_HEADER_VARIANTS: readonly TwinHeaderVariantMeta[] = [
  // --- 4 Full-Span Symmetrical Architectural Wing Styles (Faithful to UI-02 / H-C03 Mockups) ---
  {
    id: 'wing-armada',
    code: 'H-10',
    name: '冠冕双翼甲板',
    englishName: 'Crown Wing Deck',
    align: 'center',
    category: 'wing-tech',
    recommended: true,
    references: ['UI-02 #01 Crown Spine', 'H01'],
    description: '100% 左右镜像对称双翼甲板 + 顶部五点微标阶梯冠冕 + 发光斜切肩翼关节 + 底缘对称斜纹光栅与厚重底部能量辉光（主推）。',
  },
  {
    id: 'telemetry-circuit',
    code: 'H-11',
    name: '双翼协同光刃',
    englishName: 'Dual Wing Blades',
    align: 'center',
    category: 'wing-tech',
    recommended: true,
    references: ['UI-02 #02 Dual Wings', 'H02'],
    description: '100% 镜像 V 型梯形主盾 + 双层拉丝金属厚框翼刃 + 内嵌四道斜切推进光格 + 下沿分段式能量光带，层次张力十足（主推）。',
  },
  {
    id: 'radar-horizon',
    code: 'H-12',
    name: '重装指挥双翼台',
    englishName: 'Command Wing Console',
    align: 'center',
    category: 'wing-tech',
    recommended: true,
    references: ['UI-02 #03 Command Console', 'H01'],
    description: '100% 镜像厚重斜切铆钉钢柱装甲夹持中央微网主屏 + 双侧内凹微网格机舱翼槽 + 对称底缘百叶风口，装备感拉满（主推）。',
  },
  {
    id: 'cyber-turbine',
    code: 'H-13',
    name: '冠顶重甲棱镜',
    englishName: 'Crown Prism Reactor',
    align: 'center',
    category: 'wing-tech',
    recommended: true,
    references: ['H-C03 Crown Reactor', 'H-C05 Command Prism'],
    description: '100% 镜像双层阶梯冠顶主舱 + 双轨叠层翼展护甲 + 肘部漫射光晕与贯穿式双层光纤底梁，旗舰总览气势。',
  },

  // --- 6 Clean / Restrained Centered Styles (Preserved) ---
  {
    id: 'reactor-spine',
    code: 'H-01',
    name: '反应堆主脊（简约）',
    englishName: 'Reactor Spine',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['H-C01', 'H01'],
    description: '一体成型六边反应主舱 + 底部白热能量光脊，两侧留白克制，聚焦中央主标题。',
  },
  {
    id: 'crown-reactor',
    code: 'H-02',
    name: '冠顶反应舱（简约）',
    englishName: 'Crown Reactor',
    align: 'center',
    category: 'centered',
    references: ['H-C03', 'R03'],
    description: '顶部阶梯冠冕微标 + 双层翼展护颊 + 柔和底部能量辉光，庄重立体。',
  },
  {
    id: 'command-console',
    code: 'H-03',
    name: '重装指挥台（简约）',
    englishName: 'Command Console',
    align: 'center',
    category: 'centered',
    recommended: true,
    references: ['UI-02 #03', 'H01'],
    description: '紧贴主标题两侧的 1:1 真实立体铆钉斜角钢柱 + 微网内凹屏 + 锁紧底梁。',
  },
  {
    id: 'horizon-wings',
    code: 'H-04',
    name: '展翼流光轨（简约）',
    englishName: 'Horizon Wings',
    align: 'center',
    category: 'centered',
    references: ['H-C02', 'H-C04'],
    description: '去繁就简的开放式航天流光翼，渐细导光刃向两侧自然收尖，与三维实景高度融合。',
  },
  {
    id: 'matrix-beam',
    code: 'H-05',
    name: '矩阵光束（简约）',
    englishName: 'Matrix Beam',
    align: 'center',
    category: 'centered',
    references: ['H-C06', 'H01'],
    description: '轻透玻璃主舱外侧紧贴渐隐电平矩阵光柱与双层光纤底轨。',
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

  // --- 3 Left-Anchored / Split-Bay Bridge Styles (Preserved) ---
  {
    id: 'left-forge',
    code: 'H-07',
    name: '左锻造重甲',
    englishName: 'Left Forge',
    align: 'left',
    category: 'left-split',
    recommended: true,
    references: ['UI-03 #07', 'A01'],
    description: '左侧紧贴标题锻造金属舱 + 45° 真实斜切散热风口自然过渡至右侧操作甲板。',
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
    description: '机械桥接头无缝衔接左品牌舱、中内凹扩展槽（#center）与右状态舱。',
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
    description: '左舰桥主标题 + 嵌入式微光态势信标带（#center 槽承载实时指标胶囊）+ 右状态甲板。',
  },
] as const
