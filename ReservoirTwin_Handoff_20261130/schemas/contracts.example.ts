/** Handoff draft only. Implement and validate in project; not existing production API. */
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
  observedAt: string | null // ISO 8601, timezone explicit
  receivedAt: string | null
  quality: Quality
  source: DataSource
}
export interface SelectionState { reservoirId: ReservoirId | null; featureId: FeatureId | null }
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
export interface SceneContext { kind: SceneKind; reservoirId: ReservoirId | null; mode: BusinessMode }
export interface SceneAdapter {
  mount(container: HTMLElement, context: SceneContext, signal: AbortSignal): Promise<void>
  resize(width: number, height: number): void
  command(command: SceneCommand): void | Promise<void>
  pause(): void
  resume(): void
  dispose(): void | Promise<void>
}
// Separate real and virtual state in service/store; visual consumer selects source explicitly.
// Add camera snapshot, event contract, coordinate frame, error and capability definitions in P4.
