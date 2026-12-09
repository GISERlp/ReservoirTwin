import type { DamPartAnchor } from './damPartPicking'
import type { DamPart } from './virtualDamParts'
import { jiudianxiaDemParts } from '@/data/realSceneRegistry'
import {
  mountRealDemScene,
  type RealDemGateSpec,
  type RealDemMeta,
  type RealDemSceneInstance,
} from './realDemDamScene'

export type JiudianxiaDemGateSpec = RealDemGateSpec
export type JiudianxiaDemMeta = RealDemMeta
export type JiudianxiaDemInstance = RealDemSceneInstance

export { jiudianxiaDemParts }
export const jiudianxiaDemGateCount = 3

/**
 * Backward-compatible entry point for Jiudianxia 1:1 real-DEM scene.
 * Delegates to the generic metadata-driven `mountRealDemScene('jiudianxia', ...)`.
 */
export function mountJiudianxiaDemScene(
  host: HTMLElement,
  onLost: () => void,
  onPartSelect?: (part: DamPart | null) => void,
  onPartAnchor?: (anchor: DamPartAnchor | null) => void,
): JiudianxiaDemInstance {
  return mountRealDemScene('jiudianxia', host, onLost, onPartSelect, onPartAnchor)
}
