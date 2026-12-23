export interface DamPart {
  readonly id: string
  readonly name: string
  readonly category: string
  readonly description: string
  readonly gateIndex?: number
  readonly anchorThree?: readonly [number, number, number]
}

export const virtualGateCount = 4

export const damParts: readonly DamPart[] = [
  { id: 'service-house', name: '坝顶管理房', category: '附属建筑', description: '虚拟枢纽的坝顶管理房，用于展示巡检、值守和检修建筑的位置。' },
  { id: 'crest-deck', name: '坝顶交通平台', category: '巡检通行', description: '连接两岸，演示人员巡检、设备运输以及闸门检修的通行路径。' },
  { id: 'dam-left', name: '左岸坝段', category: '挡水结构', description: '连接左岸山体的实体挡水坝段。' },
  { id: 'dam-right', name: '右岸坝段', category: '挡水结构', description: '连接右岸山体的实体挡水坝段。' },
  { id: 'stilling-basin', name: '下游消能区', category: '消能结构', description: '泄槽来水进入下游前的过渡区域。开闸时可在此观察模型水流和泡沫汇入河道。' },
  { id: 'intake-tower', name: '库侧取水塔与检修栈桥', category: '取水设施', description: '虚拟取水塔布置在库侧，栈桥连接岸坡与塔顶。用于说明取水设施的位置与检修路径。' },
  { id: 'river-gauge-station', name: '下游水文监测站', category: '监测设施', description: '岸边站房与水尺用于示意下游水位观测，均为虚拟演示构件。' },
  { id: 'environmental-outlet', name: '生态补水出口', category: '补水设施', description: '岸边出水口与导墙示意独立补水入河的位置。' },
  ...Array.from({ length: virtualGateCount }, (_, index): DamPart => ({
    id: `gate-${index + 1}`,
    name: `${index + 1} 号泄洪闸`,
    category: '启闭设备',
    description: '闸叶在门槽内升降，控制本孔放水动画。可在左侧闸门面板单独启闭本孔。',
    gateIndex: index,
  })),
  ...Array.from({ length: virtualGateCount }, (_, index): DamPart => ({
    id: `chute-${index + 1}`,
    name: `${index + 1} 号泄槽`,
    category: '泄水结构',
    description: `承接 ${index + 1} 号闸的出流，将水流引向下游消能区。`,
  })),
]
