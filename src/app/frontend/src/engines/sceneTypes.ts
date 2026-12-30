import { VALID_BUSINESS_MODES, VALID_SINGLE_SCENES, type BusinessMode, type SceneKind } from '@/types/contracts'
import type { BasinMarker, CascadeMapOverlay, ImageryStatus } from '@/engines/openlayers/upperYellowMap'
import type { BasemapId } from '@/engines/basemaps'
import { getRealSceneSiteIds } from '@/data/realSceneRegistry'

export type { CascadeMapNodeBadge, CascadeMapOverlay } from '@/engines/openlayers/upperYellowMap'

export type OverviewSpatialEngine = '2d' | '3d'
export type UnifiedEngineKind = 'ol-2d' | 'cesium-3d' | 'three-dam'
export type UnifiedSceneState = 'loading' | 'ready' | 'error'
export type DamTerrainVariant = 'procedural' | 'dsm' | 'real-dem'
export type SingleSceneKind = Exclude<SceneKind, 'basin'>

/**
 * Registry of engineering facilities that currently have a 1:1 real-DEM 3D model,
 * derived directly from `src/data/realSceneRegistry.ts`.
 * Facilities listed here automatically open their 1:1 real scene; all others default
 * to the generic procedural virtual 3D scene without manual terrain switching.
 */
export const REAL_3D_MODEL_SITES = new Set<string>(getRealSceneSiteIds())

export function hasRealDamModel(siteId: string): boolean {
  return REAL_3D_MODEL_SITES.has(siteId)
}

export interface UnifiedSpatialAdapter {
  select(id: string): void
  focus(site: BasinMarker): void
  focusExtent?(bounds: [number, number, number, number], maxZoom?: number): void
  fit(): void
  zoom(delta: 1 | -1): void
  showNetwork(show: boolean): void
  showEnclosed(show: boolean): void
  setBasemap?(id: BasemapId): void
  setCascadeOverlay?(overlay: CascadeMapOverlay | null): void
  setTerrainEnabled?(enabled: boolean): void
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
 * Resolves the active single-reservoir spatial scene.
 * All real facilities enter their Three.js 3D digital-twin scene directly ('engineering') by default;
 * explicit ?scene=reservoir still routes cleanly to Cesium if requested programmatically.
 */
export function resolveSingleScene(_siteId: string, rawScene: unknown): SingleSceneKind {
  const value = typeof rawScene === 'string' ? rawScene : ''
  if (VALID_SINGLE_SCENES.includes(value as SingleSceneKind)) {
    return value as SingleSceneKind
  }
  return 'engineering'
}

/**
 * Automatically selects the 3D scene model for a facility:
 * - Facilities registered in REAL_3D_MODEL_SITES -> 1:1 real-DEM model ('real-dem')
 * - All other facilities -> generic procedural virtual dam ('procedural')
 */
export function resolveSingleTerrain(siteId: string): DamTerrainVariant {
  return hasRealDamModel(siteId) ? 'real-dem' : 'procedural'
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
