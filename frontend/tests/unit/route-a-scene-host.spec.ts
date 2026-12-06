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
import {
  normalizeOverviewEngine,
  normalizeSingleMode,
  resolveHostEngine,
  resolveSingleScene,
  resolveSingleTerrain,
} from '@/engines/sceneTypes'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const twinUiRoot = path.resolve(__dirname, '../../src/twin-ui')
const catalogPath = path.resolve(__dirname, '../../public/basin-data/catalog.json')

function walkFiles(dir: string): string[] {
  const result: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...walkFiles(full))
    else if (/\.(ts|tsx|vue|css)$/.test(entry.name)) result.push(full)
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

  it('normalizes single-reservoir business modes and spatial scenes cleanly', () => {
    expect(normalizeSingleMode(undefined)).toBe('monitor')
    expect(normalizeSingleMode('monitor')).toBe('monitor')
    expect(normalizeSingleMode('video')).toBe('video')
    expect(normalizeSingleMode('simulation')).toBe('simulation')
    expect(normalizeSingleMode('unknown-mode')).toBe('monitor')

    // Jiudianxia defaults directly to 1:1 real-DEM engineering scene; others default to Cesium reservoir scene
    expect(resolveSingleScene('jiudianxia', undefined)).toBe('engineering')
    expect(resolveSingleScene('jiudianxia', 'reservoir')).toBe('reservoir')
    expect(resolveSingleScene('jiudianxia', 'engineering')).toBe('engineering')
    expect(resolveSingleScene('haidianxia', undefined)).toBe('reservoir')
    expect(resolveSingleScene('haidianxia', 'engineering')).toBe('engineering')
  })

  it('resolves Jiudianxia default terrain to v3 real-dem and keeps procedural for other reservoirs', () => {
    expect(resolveSingleTerrain('jiudianxia', undefined)).toBe('real-dem')
    expect(resolveSingleTerrain('jiudianxia', 'real-dem')).toBe('real-dem')
    expect(resolveSingleTerrain('jiudianxia', 'dsm')).toBe('dsm')
    expect(resolveSingleTerrain('jiudianxia', 'procedural')).toBe('procedural')
    expect(resolveSingleTerrain('longyangxia', 'real-dem')).toBe('procedural')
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
    const jiudianxia: BasinFacility = {
      id: 'jiudianxia',
      name: '九甸峡水库',
      longitude: 103.83389,
      latitude: 34.92444,
    }
    const cams = getRealReservoirCameras(jiudianxia)
    expect(cams.length).toBeGreaterThanOrEqual(4)
    for (const cam of cams) {
      expect(`${cam.name} ${cam.note} ${cam.statusLabel}`).not.toMatch(/PTZ控制|云台操作|智能识别算法/)
      expect(cam.resolutionLabel).toContain('待接入')
    }

    const channels = getRealReservoirMonitoringChannels(jiudianxia)
    expect(channels.length).toBeGreaterThanOrEqual(4)
    for (const ch of channels) {
      expect(ch.readingLabel).toBe('— / 待接入')
      expect(['unknown', 'offline']).toContain(ch.status)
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
