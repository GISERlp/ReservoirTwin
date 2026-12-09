/**
 * ReservoirTwin core domain & scene contracts (P0/P2 draft aligned with handoff schemas/contracts.example.ts).
 * Real production APIs and dual-engine adapters will expand these contracts in P4/P6.
 */

export type ReservoirId = string
export type BusinessMode = 'monitor' | 'video' | 'simulation'
export type SceneKind = 'basin' | 'reservoir' | 'engineering'
export type Quality = 'valid' | 'stale' | 'missing' | 'invalid' | 'unknown'
export type DataSource = 'demo' | 'observed' | 'simulated'
export type FeatureId = string

export interface MonitoringValue {
  reservoirId: ReservoirId
  metricId: string
  value: number | null
  unit: string
  observedAt: string | null
  receivedAt: string | null
  quality: Quality
  source: DataSource
}

export interface SelectionState {
  reservoirId: ReservoirId | null
  featureId: FeatureId | null
}

export interface SimulationState {
  source: 'simulated'
  reservoirId: ReservoirId
  initialSnapshotId: string | null
  snapshotCreatedAt: string | null
  virtualLevelM: number | null
  virtualGateOpeningsPct: Record<string, number>
  elapsedSeconds: number
  playing: boolean
  speed: number
}

export type SceneCommand =
  | { type: 'select'; featureId: FeatureId }
  | { type: 'focus'; featureId: FeatureId }
  | { type: 'set-layer-visible'; layerId: string; visible: boolean }
  | { type: 'reset-view' }
  | { type: 'zoom'; direction: 'in' | 'out' }

export interface SceneContext {
  kind: SceneKind
  reservoirId: ReservoirId | null
  mode: BusinessMode
}

export interface SceneAdapter {
  mount(container: HTMLElement, context: SceneContext, signal: AbortSignal): Promise<void>
  resize(width: number, height: number): void
  command(command: SceneCommand): void | Promise<void>
  pause(): void
  resume(): void
  dispose(): void | Promise<void>
}

export interface SceneViewportState {
  zoom: number
  panX: number
  panY: number
}

export interface SceneFeatureItem {
  id: FeatureId
  label: string
  kind: 'point' | 'equipment' | 'metric-bubble' | 'anomaly'
  layerKey: string
  xPct: number
  yPct: number
  status: 'normal' | 'warning' | 'danger' | 'offline' | 'unknown' | 'demo'
  value?: string | number | null
  unit?: string
  subtitle?: string
}

export interface DemoDeviceItem {
  id: string
  name: string
  group: string
  status: 'unknown' | 'offline' | 'demo'
  statusText: string
  updatedAt: string
}

export interface DemoStationItem {
  id: FeatureId
  name: string
  kind: 'water-level' | 'rain' | 'deformation' | 'seepage'
  layerKey: string
  xPct: number
  yPct: number
  readingLabel: string
  quality: Quality
  status: 'unknown' | 'offline' | 'demo'
}

export interface DemoCameraItem {
  id: FeatureId
  name: string
  group: 'dam' | 'reservoir' | 'spillway' | 'channel'
  groupLabel: string
  xPct: number
  yPct: number
  status: 'demo' | 'offline' | 'unknown'
  statusLabel: string
  resolutionLabel: string
}

export interface DemoReservoirDescriptor {
  id: ReservoirId
  name: string
  code: string
  status: 'unknown' | 'demo'
  note: string
  cascadeOrder: number
  regionTag: string
  hasData: boolean
  coordsPct: { x: number; y: number }
  engineeringMeta: {
    projectType: string
    damType: string
    normalLevelLabel: string
    capacityLabel: string
  }
  demoDevices: readonly DemoDeviceItem[]
  demoStations: readonly DemoStationItem[]
  demoCameras: readonly DemoCameraItem[]
}

function buildDemoStations(prefix: string): readonly DemoStationItem[] {
  return [
    {
      id: `${prefix}-st-wl`,
      name: '坝前水位测站（DEMO 占位）',
      kind: 'water-level',
      layerKey: 'station',
      xPct: 38,
      yPct: 41,
      readingLabel: '— / 待接入',
      quality: 'missing',
      status: 'unknown',
    },
    {
      id: `${prefix}-st-rain`,
      name: '库首雨量测站（DEMO 占位）',
      kind: 'rain',
      layerKey: 'station',
      xPct: 28,
      yPct: 29,
      readingLabel: '— / 待接入',
      quality: 'missing',
      status: 'unknown',
    },
    {
      id: `${prefix}-st-def`,
      name: '左岸变形监测点（DEMO 占位）',
      kind: 'deformation',
      layerKey: 'facilities',
      xPct: 58,
      yPct: 48,
      readingLabel: '— / 待接入',
      quality: 'stale',
      status: 'offline',
    },
    {
      id: `${prefix}-st-seep`,
      name: '坝基渗流监测点（DEMO 占位）',
      kind: 'seepage',
      layerKey: 'facilities',
      xPct: 62,
      yPct: 62,
      readingLabel: '— / 待接入',
      quality: 'missing',
      status: 'unknown',
    },
  ]
}

function buildDemoDevices(prefix: string): readonly DemoDeviceItem[] {
  return [
    { id: `${prefix}-dev-gate`, name: '泄洪闸门通道（DEMO 骨架）', group: '泄水设施', status: 'unknown', statusText: '待接入', updatedAt: '未同步' },
    { id: `${prefix}-dev-unit`, name: '发电机组通道（DEMO 骨架）', group: '厂房机组', status: 'offline', statusText: '未连接', updatedAt: '未同步' },
    { id: `${prefix}-dev-power`, name: '主备供电监控（DEMO 骨架）', group: '公用系统', status: 'unknown', statusText: '待接入', updatedAt: '未同步' },
    { id: `${prefix}-dev-sensor`, name: '监测采集网关（DEMO 骨架）', group: '传感网络', status: 'demo', statusText: 'DEMO 占位', updatedAt: '仅结构示意' },
  ]
}

function buildDemoCameras(prefix: string): readonly DemoCameraItem[] {
  return [
    { id: `${prefix}-cam-01`, name: '坝前库区视角 #01（DEMO 占位）', group: 'reservoir', groupLabel: '坝前库区', xPct: 33, yPct: 35, status: 'demo', statusLabel: '只读占位', resolutionLabel: '待接口返回' },
    { id: `${prefix}-cam-02`, name: '闸门区视角 #02（DEMO 占位）', group: 'dam', groupLabel: '大坝闸门', xPct: 51, yPct: 50, status: 'offline', statusLabel: '未接入流', resolutionLabel: '待接口返回' },
    { id: `${prefix}-cam-03`, name: '泄洪通道视角 #03（DEMO 占位）', group: 'spillway', groupLabel: '泄洪通道', xPct: 64, yPct: 58, status: 'unknown', statusLabel: '状态未知', resolutionLabel: '待接口返回' },
    { id: `${prefix}-cam-04`, name: '下游河道视角 #04（DEMO 占位）', group: 'channel', groupLabel: '下游河道', xPct: 71, yPct: 67, status: 'offline', statusLabel: '未接入流', resolutionLabel: '待接口返回' },
  ]
}

/**
 * Explicitly marked DEMO labels for P0/P2 route, layout & selection skeleton verification.
 * These are placeholder identifiers only — NOT real hydro/engineering records.
 */
export const DEMO_RESERVOIR_CATALOG: readonly DemoReservoirDescriptor[] = [
  {
    id: 'demo-longyangxia',
    name: '龙羊峡（DEMO 占位）',
    code: 'DEMO-01',
    status: 'demo',
    note: 'P2 布局与路由联动验证占位（第 1 梯级示例），非实测工程数据',
    cascadeOrder: 1,
    regionTag: '上游段',
    hasData: true,
    coordsPct: { x: 29, y: 40 },
    engineeringMeta: {
      projectType: '骨干控制性工程（DEMO）',
      damType: '混凝土拱坝（DEMO 占位）',
      normalLevelLabel: '— / 待接入',
      capacityLabel: '— / 待接入',
    },
    demoDevices: buildDemoDevices('lyx'),
    demoStations: buildDemoStations('lyx'),
    demoCameras: buildDemoCameras('lyx'),
  },
  {
    id: 'demo-laxiwa',
    name: '拉西瓦（DEMO 占位）',
    code: 'DEMO-02',
    status: 'demo',
    note: 'P2 布局与路由联动验证占位（第 2 梯级示例），非实测工程数据',
    cascadeOrder: 2,
    regionTag: '上游段',
    hasData: true,
    coordsPct: { x: 43, y: 46 },
    engineeringMeta: {
      projectType: '梯级电站工程（DEMO）',
      damType: '双曲拱坝（DEMO 占位）',
      normalLevelLabel: '— / 待接入',
      capacityLabel: '— / 待接入',
    },
    demoDevices: buildDemoDevices('lxw'),
    demoStations: buildDemoStations('lxw'),
    demoCameras: buildDemoCameras('lxw'),
  },
  {
    id: 'demo-lijiaxia',
    name: '李家峡（DEMO 占位）',
    code: 'DEMO-03',
    status: 'demo',
    note: 'P2 布局与路由联动验证占位（第 3 梯级示例），非实测工程数据',
    cascadeOrder: 3,
    regionTag: '中游段',
    hasData: true,
    coordsPct: { x: 57, y: 52 },
    engineeringMeta: {
      projectType: '梯级电站工程（DEMO）',
      damType: '拱坝结构（DEMO 占位）',
      normalLevelLabel: '— / 待接入',
      capacityLabel: '— / 待接入',
    },
    demoDevices: buildDemoDevices('ljx'),
    demoStations: buildDemoStations('ljx'),
    demoCameras: buildDemoCameras('ljx'),
  },
  {
    id: 'demo-liujiaxia',
    name: '刘家峡（DEMO 占位）',
    code: 'DEMO-04',
    status: 'demo',
    note: 'P2 布局与路由联动验证占位（第 4 梯级示例），非实测工程数据',
    cascadeOrder: 4,
    regionTag: '中游段',
    hasData: true,
    coordsPct: { x: 70, y: 57 },
    engineeringMeta: {
      projectType: '梯级调控工程（DEMO）',
      damType: '重力坝/土石副坝（DEMO 占位）',
      normalLevelLabel: '— / 待接入',
      capacityLabel: '— / 待接入',
    },
    demoDevices: buildDemoDevices('ljia'),
    demoStations: buildDemoStations('ljia'),
    demoCameras: buildDemoCameras('ljia'),
  },
  {
    id: 'demo-empty-node',
    name: '待接入空白站点（DEMO 空态验证）',
    code: 'DEMO-EMPTY',
    status: 'unknown',
    note: '用于验证选择无可用数据站点时的显式空状态提示（无模拟测点与视频）',
    cascadeOrder: 99,
    regionTag: '空态样例',
    hasData: false,
    coordsPct: { x: 63, y: 31 },
    engineeringMeta: {
      projectType: '待接入',
      damType: '待接入',
      normalLevelLabel: '— / 待接入',
      capacityLabel: '— / 待接入',
    },
    demoDevices: [],
    demoStations: [],
    demoCameras: [],
  },
] as const

export const VALID_BUSINESS_MODES: readonly BusinessMode[] = ['monitor', 'video', 'simulation']
export const VALID_SINGLE_SCENES: readonly Exclude<SceneKind, 'basin'>[] = ['reservoir', 'engineering']
