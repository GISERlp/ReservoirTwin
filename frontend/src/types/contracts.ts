/**
 * ReservoirTwin core domain & scene contracts (P0 draft aligned with handoff schemas/contracts.example.ts).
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
  virtualLevelM: number | null
  virtualGateOpeningsPct: Record<string, number>
  elapsedSeconds: number
  playing: boolean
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

export interface DemoReservoirDescriptor {
  id: ReservoirId
  name: string
  code: string
  status: 'unknown' | 'demo'
  note: string
}

/**
 * Explicitly marked DEMO labels for P0 route & navigation skeleton verification.
 * These are placeholder identifiers only — NOT real hydro/engineering records.
 */
export const DEMO_RESERVOIR_CATALOG: readonly DemoReservoirDescriptor[] = [
  {
    id: 'demo-longyangxia',
    name: '龙羊峡（DEMO 占位）',
    code: 'DEMO-01',
    status: 'demo',
    note: 'P0 路由与壳层验证占位，非实测工程数据',
  },
  {
    id: 'demo-laxiwa',
    name: '拉西瓦（DEMO 占位）',
    code: 'DEMO-02',
    status: 'demo',
    note: 'P0 路由与壳层验证占位，非实测工程数据',
  },
  {
    id: 'demo-lijiaxia',
    name: '李家峡（DEMO 占位）',
    code: 'DEMO-03',
    status: 'demo',
    note: 'P0 路由与壳层验证占位，非实测工程数据',
  },
  {
    id: 'demo-liujiaxia',
    name: '刘家峡（DEMO 占位）',
    code: 'DEMO-04',
    status: 'demo',
    note: 'P0 路由与壳层验证占位，非实测工程数据',
  },
] as const

export const VALID_BUSINESS_MODES: readonly BusinessMode[] = ['monitor', 'video', 'simulation']
export const VALID_SINGLE_SCENES: readonly Exclude<SceneKind, 'basin'>[] = ['reservoir', 'engineering']
