import { VALID_BUSINESS_MODES, VALID_SINGLE_SCENES, type BusinessMode, type SceneKind } from '@/types/contracts'
import type { BasinMarker, ImageryStatus } from '@/engines/openlayers/upperYellowMap'

export type OverviewSpatialEngine = '2d' | '3d'
export type UnifiedEngineKind = 'ol-2d' | 'cesium-3d' | 'three-dam'
export type UnifiedSceneState = 'loading' | 'ready' | 'error'
export type DamTerrainVariant = 'procedural' | 'dsm' | 'real-dem'
export type SingleSceneKind = Exclude<SceneKind, 'basin'>

export interface UnifiedSpatialAdapter {
  select(id: string): void
  focus(site: BasinMarker): void
  fit(): void
  zoom(delta: 1 | -1): void
  showNetwork(show: boolean): void
  showEnclosed(show: boolean): void
  setSatelliteLayer?(show: boolean): void
  retryImagery?(): void
  setVisible?(visible: boolean): void
  dispose(): void
}

export interface UnifiedSceneHostCallbacks {
  onSelectSite: (id: string) => void
  onImageryStatus?: (status: ImageryStatus) => void
}

export function normalizeOverviewEngine(raw: unknown): OverviewSpatialEngine {
  return raw === '3d' ? '3d' : '2d'
}

export function normalizeSingleMode(raw: unknown): BusinessMode {
  const value = typeof raw === 'string' ? raw : ''
  return VALID_BUSINESS_MODES.includes(value as BusinessMode) ? (value as BusinessMode) : 'monitor'
}

/**
 * Resolves the active single-reservoir spatial scene ('reservoir' Cesium 3D vs 'engineering' Three.js).
 * Jiudianxia defaults to 'engineering' so users land directly on the approved v3 1:1 real-DEM dam,
 * while other catalog reservoirs default to 'reservoir' (Cesium 3D globe focused on their real coordinates).
 */
export function resolveSingleScene(siteId: string, rawScene: unknown): SingleSceneKind {
  const value = typeof rawScene === 'string' ? rawScene : ''
  if (VALID_SINGLE_SCENES.includes(value as SingleSceneKind)) {
    return value as SingleSceneKind
  }
  return siteId === 'jiudianxia' ? 'engineering' : 'reservoir'
}

/**
 * Resolves the Three.js engineering terrain variant inside the unified Route A single-reservoir workspace.
 * For Jiudianxia, defaults cleanly to the approved v3 1:1 real-DEM dam ('real-dem') unless overridden.
 */
export function resolveSingleTerrain(siteId: string, rawTerrain: unknown): DamTerrainVariant {
  if (siteId !== 'jiudianxia') return 'procedural'
  if (rawTerrain === 'dsm') return 'dsm'
  if (rawTerrain === 'procedural') return 'procedural'
  return 'real-dem'
}

export function resolveHostEngine(
  viewKind: 'overview' | 'reservoir',
  options: { overviewEngine?: OverviewSpatialEngine; singleScene?: SingleSceneKind },
): UnifiedEngineKind {
  if (viewKind === 'overview') {
    return options.overviewEngine === '3d' ? 'cesium-3d' : 'ol-2d'
  }
  return options.singleScene === 'reservoir' ? 'cesium-3d' : 'three-dam'
}
