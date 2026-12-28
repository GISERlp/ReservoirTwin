import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  getRealReservoirCameras,
  getRealReservoirMonitoringChannels,
  isRealFacilityId,
  REAL_FACILITY_IDS,
  type BasinFacility,
} from '@/data/basinCatalog'
import { resolveAssetUrl } from '@/config/assetBase'
import { getRealSceneDescriptor, REAL_SCENE_REGISTRY } from '@/data/realSceneRegistry'
import {
  hasRealDamModel,
  normalizeOverviewEngine,
  normalizeSingleMode,
  resolveHostEngine,
  resolveSingleScene,
  resolveSingleTerrain,
} from '@/engines/sceneTypes'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const twinUiRoot = path.resolve(__dirname, '../../node_modules/@reservoirtwin/twin-ui/dist')
const publicRoot = path.resolve(__dirname, '../../public')
const staticAssetsRoot = path.resolve(__dirname, '../../static-assets')
const catalogPath = path.resolve(staticAssetsRoot, 'basin-data/catalog.json')
const scenesManifestPath = path.resolve(staticAssetsRoot, 'scenes/manifest.json')

function walkFiles(dir: string): string[] {
  const result: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...walkFiles(full))
    else if (/\.(js|ts|tsx|vue|css)$/.test(entry.name)) result.push(full)
  }
  return result
}

describe('Route A Unified SceneHost Contracts', () => {
  it('normalizes overview 2D/3D engine query parameters safely', () => {
    expect(normalizeOverviewEngine(undefined)).toBe('2d')
    expect(normalizeOverviewEngine('2d')).toBe('2d')
    expect(normalizeOverviewEngine('3d')).toBe('3d')
    expect(normalizeOverviewEngine('invalid')).toBe('2d')
  })

  it('defaults every real facility straight into its 3D engineering digital-twin scene', () => {
    expect(normalizeSingleMode(undefined)).toBe('monitor')
    expect(normalizeSingleMode('monitor')).toBe('monitor')
    expect(normalizeSingleMode('video')).toBe('video')
    expect(normalizeSingleMode('simulation')).toBe('simulation')
    expect(normalizeSingleMode('unknown-mode')).toBe('monitor')

    expect(resolveSingleScene('jiudianxia', undefined)).toBe('engineering')
    expect(resolveSingleScene('haidianxia', undefined)).toBe('engineering')
    expect(resolveSingleScene('longyangxia', undefined)).toBe('engineering')
    expect(resolveSingleScene('jiudianxia', 'reservoir')).toBe('reservoir')
  })

  it('automatically maps facilities with real models to 1:1 real-dem and all others to procedural virtual scenes', () => {
    const expectedRealSites: ReadonlyArray<readonly [string, number]> = [
      ['jiudianxia', 3],
      ['haidianxia', 5],
      ['longyangxia', 5],
      ['laxiwa', 5],
      ['liujiaxia', 5],
      ['gongboxia', 2],
      ['lijiaxia', 4],
      ['shitouxia', 3],
      ['maerdang', 3],
    ]
    for (const [siteId, gates] of expectedRealSites) {
      expect(hasRealDamModel(siteId), `${siteId} should have real model`).toBe(true)
      expect(resolveSingleTerrain(siteId), `${siteId} should use real-dem`).toBe('real-dem')
      expect(getRealSceneDescriptor(siteId)?.gateCount, `${siteId} gateCount`).toBe(gates)
    }

    expect(hasRealDamModel('jishixia')).toBe(false)
    expect(resolveSingleTerrain('jishixia')).toBe('procedural')
  })

  it('keeps REAL_SCENE_REGISTRY synchronized with static-assets/scenes/manifest.json and enforces Phase 2 spatial asset separation', () => {
    const manifest = JSON.parse(fs.readFileSync(scenesManifestPath, 'utf8')) as {
      schemaVersion: string
      scenes: { siteId: string; bundleLayout: string; metaUrl: string; gateCount: number; dracoCompressed?: boolean; contentVersion?: string }[]
    }
    expect(manifest.schemaVersion).toBe('reservoir-scenes-manifest/v2')
    const manifestIds = new Set(manifest.scenes.map((s) => s.siteId))
    expect(manifestIds).toEqual(new Set(Object.keys(REAL_SCENE_REGISTRY)))
    for (const entry of manifest.scenes) {
      const reg = getRealSceneDescriptor(entry.siteId)
      expect(entry.bundleLayout).toBe('self-contained')
      expect(entry.dracoCompressed).toBe(true)
      expect(entry.contentVersion).toMatch(/^[a-f0-9]{8}$/)
      expect(reg?.metaUrl).toBe(entry.metaUrl)
      expect(reg?.gateCount).toBe(entry.gateCount)
    }
    expect(resolveAssetUrl('scenes/haidianxia/scene.meta.json')).toMatch(/\/spatial-assets\/scenes\/haidianxia\/scene\.meta\.json$/)
    expect(resolveAssetUrl('scenes/haidianxia/model.glb', 'a1b2c3d4')).toMatch(/\/spatial-assets\/scenes\/haidianxia\/model\.glb\?v=a1b2c3d4$/)
    expect(resolveAssetUrl('/basin-data/catalog.json')).toMatch(/\/spatial-assets\/basin-data\/catalog\.json$/)
    expect(resolveAssetUrl('https://cdn.example.com/model.glb')).toBe('https://cdn.example.com/model.glb')

    // Offline Draco decoder must exist in static-assets/draco/, and public/ must stay clean of heavy spatial dirs
    expect(fs.existsSync(path.join(staticAssetsRoot, 'draco/draco_decoder.wasm'))).toBe(true)
    for (const forbiddenDir of ['models', 'scenes', 'reservoir-terrain', 'basin-data', 'textures']) {
      expect(fs.existsSync(path.join(publicRoot, forbiddenDir)), `public/${forbiddenDir} must remain decoupled`).toBe(false)
    }
  })

  it('maps overview and single-reservoir states to the exact UnifiedSceneHost engine', () => {
    expect(resolveHostEngine('overview', { overviewEngine: '2d' })).toBe('ol-2d')
    expect(resolveHostEngine('overview', { overviewEngine: '3d' })).toBe('cesium-3d')
    expect(resolveHostEngine('reservoir', { singleScene: 'reservoir' })).toBe('cesium-3d')
    expect(resolveHostEngine('reservoir', { singleScene: 'engineering' })).toBe('three-dam')
  })

  it('keeps REAL_FACILITY_IDS in exact sync with public/basin-data/catalog.json', () => {
    const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as { facilities: { id: string }[] }
    const idsFromJson = new Set(raw.facilities.map((f) => f.id))
    expect(REAL_FACILITY_IDS.size).toBe(idsFromJson.size)
    for (const id of idsFromJson) {
      expect(isRealFacilityId(id), `Missing real facility id: ${id}`).toBe(true)
    }
    expect(isRealFacilityId('demo-longyangxia')).toBe(false)
    expect(isRealFacilityId('invalid-p2-id')).toBe(false)
  })

  it('enforces honest read-only video placeholders and missing-data monitoring channels (zero fake values or AI/PTZ)', () => {
    for (const siteId of Object.keys(REAL_SCENE_REGISTRY)) {
      const desc = REAL_SCENE_REGISTRY[siteId]
      const site: BasinFacility = {
        id: siteId,
        name: desc.displayName,
        longitude: 102.0,
        latitude: 36.0,
      }
      const cams = getRealReservoirCameras(site)
      expect(cams.length, `${siteId} cameras`).toBeGreaterThanOrEqual(4)
      for (const cam of cams) {
        expect(`${cam.name} ${cam.note} ${cam.statusLabel}`).not.toMatch(/PTZ控制|云台操作|智能识别算法/)
        expect(cam.resolutionLabel).toContain('待接入')
      }

      const channels = getRealReservoirMonitoringChannels(site)
      expect(channels.length, `${siteId} channels`).toBeGreaterThanOrEqual(4)
      for (const ch of channels) {
        expect(ch.readingLabel).toBe('—')
        expect(['待接入', '未连接']).toContain(ch.statusLabel)
        expect(['unknown', 'offline']).toContain(ch.status)
      }

      // Ensure every damPart ID in scene.meta.json is backed by fallbackParts for popover display
      const meta = JSON.parse(
        fs.readFileSync(path.join(staticAssetsRoot, desc.metaUrl), 'utf8'),
      ) as { damParts: { id: string }[]; gates: unknown[] }
      expect(meta.gates.length, `${siteId} meta gates`).toBe(desc.gateCount)
      const fallbackIds = new Set(desc.fallbackParts.map((p) => p.id))
      for (const part of meta.damParts) {
        expect(fallbackIds.has(part.id), `${siteId} fallbackParts missing ${part.id}`).toBe(true)
      }
    }
  })

  it('guarantees TwinUI remains 100% decoupled from OpenLayers, Cesium, Three.js, and UnifiedSceneHost', () => {
    const files = walkFiles(twinUiRoot)
    const forbidden = [
      /from\s+['"]ol(\/|['"])/,
      /from\s+['"]cesium['"]/,
      /from\s+['"]three['"]/,
      /UnifiedSceneHost/,
      /from\s+['"]@\/engines\//,
    ]
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8')
      for (const pattern of forbidden) {
        expect(text, `Forbidden import in ${file}`).not.toMatch(pattern)
      }
    }
  })
})
