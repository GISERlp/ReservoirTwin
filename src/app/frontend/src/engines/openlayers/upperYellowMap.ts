import 'ol/ol.css'
import Map from 'ol/Map.js'
import TileState from 'ol/TileState.js'
import View from 'ol/View.js'
import { defaults as defaultControls, ScaleLine } from 'ol/control.js'
import Feature from 'ol/Feature.js'
import type { Coordinate } from 'ol/coordinate.js'
import LineString from 'ol/geom/LineString.js'
import MultiLineString from 'ol/geom/MultiLineString.js'
import MultiPolygon from 'ol/geom/MultiPolygon.js'
import Point from 'ol/geom/Point.js'
import Polygon from 'ol/geom/Polygon.js'
import GeoJSON from 'ol/format/GeoJSON.js'
import TileLayer from 'ol/layer/Tile.js'
import VectorLayer from 'ol/layer/Vector.js'
import VectorSource from 'ol/source/Vector.js'
import XYZ from 'ol/source/XYZ.js'
import { getVectorContext } from 'ol/render.js'
import { Circle, Fill, Stroke, Style, Text } from 'ol/style.js'
import { fromLonLat, transformExtent } from 'ol/proj.js'
import { resolveAssetUrl } from '@/config/assetBase'
import { getBasemapSpec, type BasemapId } from '@/engines/basemaps'

export interface BasinMarker {
  id: string
  name: string
  longitude: number
  latitude: number
  bounds?: [number, number, number, number]
  has3d?: boolean
}

export interface CascadeMapNodeBadge {
  siteId: string
  name: string
  branch: 'mainstem' | 'taohe'
  inflowM3s: number
  outflowM3s: number
  naturalM3s: number
  fillRatioPct: number
  peakOutflowM3s: number
  peakShavingPct: number
  riskLevel: 'normal' | 'watch' | 'warning'
}

export interface CascadeMapOverlay {
  active: boolean
  focusSiteId?: string
  scenarioKind?: 'normal' | 'flood' | 'drought'
  compareNatural?: boolean
  dayLabel?: string
  nodes: readonly CascadeMapNodeBadge[]
}

const fallback = transformExtent([94, 31.5, 112.2, 42], 'EPSG:4326', 'EPSG:3857')
// Regional outer ring (~60°E..145°E, 10°N..62°N) — avoids huge ±20,037 km world polygon rasterization lag while fully covering all viewports
const MASK_BOUNDS = transformExtent([55, 8, 150, 64], 'EPSG:4326', 'EPSG:3857')
const REGIONAL_OUTER_RING: Coordinate[] = [
  [MASK_BOUNDS[0], MASK_BOUNDS[1]],
  [MASK_BOUNDS[2], MASK_BOUNDS[1]],
  [MASK_BOUNDS[2], MASK_BOUNDS[3]],
  [MASK_BOUNDS[0], MASK_BOUNDS[3]],
  [MASK_BOUNDS[0], MASK_BOUNDS[1]],
]

const LABEL_OFFSET_BY_ID: Record<string, [number, number]> = {
  maerdang: [0, 22],
  longyangxia: [-22, -22],
  laxiwa: [-10, 24],
  lijiaxia: [8, -24],
  gongboxia: [14, 22],
  liujiaxia: [22, -24],
  jiudianxia: [18, 22],
  haidianxia: [36, 0],
  shitouxia: [-12, -20],
}

const KEY_DISPATCH_HUBS = new Set(['longyangxia', 'jiudianxia', 'liujiaxia'])

export type ImageryStatus = 'loading' | 'ready' | 'partial' | 'unavailable'

function shortName(name: string): string {
  return name.replace('水电站', '').replace('水库', '')
}

function signedArea(ring: Coordinate[]): number {
  let area = 0
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i]
    const [x2, y2] = ring[i + 1]
    area += x1 * y2 - x2 * y1
  }
  return area * 0.5
}

function buildReverseMaskFeature(boundarySource: VectorSource): Feature<Polygon> | null {
  const holeRings: Coordinate[][] = []
  for (const feature of boundarySource.getFeatures()) {
    const geom = feature.getGeometry()
    if (geom instanceof Polygon) {
      const outer = geom.getLinearRing(0)?.getCoordinates()
      if (outer && outer.length >= 4) {
        holeRings.push(signedArea(outer) > 0 ? [...outer].reverse() : outer)
      }
    } else if (geom instanceof MultiPolygon) {
      for (const poly of geom.getPolygons()) {
        const outer = poly.getLinearRing(0)?.getCoordinates()
        if (outer && outer.length >= 4) {
          holeRings.push(signedArea(outer) > 0 ? [...outer].reverse() : outer)
        }
      }
    }
  }
  if (!holeRings.length) return null
  return new Feature({ geometry: new Polygon([REGIONAL_OUTER_RING, ...holeRings]) })
}

interface GraphEdge {
  to: string
  coords: Coordinate[]
  mainstem: boolean
}

interface CascadeReachSpec {
  id: string
  branch: 'mainstem' | 'taohe'
  driverSiteId: string
  driverKind: 'inflow' | 'outflow'
  line: LineString
}

function traceRealRiverSegments(
  riverSource: VectorSource,
  sites: readonly BasinMarker[],
): { taoheSpine: LineString | null; reaches: CascadeReachSpec[] } {
  const siteById = new globalThis.Map(sites.map((s) => [s.id, s]))
  const adj = new globalThis.Map<string, GraphEdge[]>()
  const nodeCoord = new globalThis.Map<string, Coordinate>()
  const keyOf = (pt: Coordinate) => `${Math.round(pt[0] / 50)},${Math.round(pt[1] / 50)}`

  const addSegment = (coords: Coordinate[], mainstem: boolean) => {
    if (coords.length < 2) return
    const a = keyOf(coords[0])
    const b = keyOf(coords[coords.length - 1])
    if (a === b) return
    nodeCoord.set(a, coords[0])
    nodeCoord.set(b, coords[coords.length - 1])
    let listA = adj.get(a)
    if (!listA) {
      listA = []
      adj.set(a, listA)
    }
    listA.push({ to: b, coords, mainstem })
    let listB = adj.get(b)
    if (!listB) {
      listB = []
      adj.set(b, listB)
    }
    listB.push({ to: a, coords: [...coords].reverse(), mainstem })
  }

  for (const feature of riverSource.getFeatures()) {
    const isMain = Boolean(feature.get('mainstem'))
    const order = Number(feature.get('order') ?? 0)
    if (!isMain && order < 5) continue
    const geom = feature.getGeometry()
    if (geom instanceof LineString) {
      addSegment(geom.getCoordinates(), isMain)
    } else if (geom instanceof MultiLineString) {
      for (const line of geom.getLineStrings()) {
        addSegment(line.getCoordinates(), isMain)
      }
    }
  }

  const nearestCoord = (lon: number, lat: number, onlyMain: boolean): string | null => {
    const [tx, ty] = fromLonLat([lon, lat])
    let best: string | null = null
    let bestDist = Infinity
    for (const [k, pt] of nodeCoord.entries()) {
      if (onlyMain && !(adj.get(k)?.some((e) => e.mainstem))) continue
      const dx = pt[0] - tx
      const dy = pt[1] - ty
      const d = dx * dx + dy * dy
      if (d < bestDist) {
        bestDist = d
        best = k
      }
    }
    return best
  }

  const nearestSite = (siteId: string, onlyMain: boolean): string | null => {
    const site = siteById.get(siteId)
    if (!site) return null
    return nearestCoord(site.longitude, site.latitude, onlyMain)
  }

  const bfsPath = (src: string | null, dst: string | null, onlyMain: boolean): Coordinate[] | null => {
    if (!src || !dst || src === dst) return null
    const queue: string[] = [src]
    let head = 0
    const prev = new globalThis.Map<string, { from: string; coords: Coordinate[] } | null>()
    prev.set(src, null)
    while (head < queue.length) {
      const u = queue[head++]
      if (u === dst) break
      const edges = adj.get(u)
      if (!edges) continue
      for (const edge of edges) {
        if (onlyMain && !edge.mainstem) continue
        if (!prev.has(edge.to)) {
          prev.set(edge.to, { from: u, coords: edge.coords })
          queue.push(edge.to)
        }
      }
    }
    if (!prev.has(dst)) return null
    const segments: Coordinate[][] = []
    let cur: string | null = dst
    while (cur) {
      const step = prev.get(cur)
      if (!step) break
      segments.push(step.coords)
      cur = step.from
    }
    segments.reverse()
    const merged: Coordinate[] = []
    for (const seg of segments) {
      if (!merged.length) merged.push(...seg)
      else merged.push(...seg.slice(1))
    }
    return merged.length >= 2 ? merged : null
  }

  const nMdUp = nearestCoord(99.4, 34.85, true)
  const nMd = nearestSite('maerdang', true)
  const nLyx = nearestSite('longyangxia', true)
  const nLxw = nearestSite('laxiwa', true)
  const nLjx = nearestSite('lijiaxia', true)
  const nGbx = nearestSite('gongboxia', true)
  const nLiujx = nearestSite('liujiaxia', true)
  const nDaxia = nearestSite('daxia', true) ?? nearestCoord(104.02, 36.19, true)
  const nJdxUp = nearestCoord(103.55, 34.55, false)
  const nJdx = nearestSite('jiudianxia', false)
  const nHdx = nearestSite('haidianxia', false)

  const reachDefs: Array<{
    id: string
    branch: 'mainstem' | 'taohe'
    driverSiteId: string
    driverKind: 'inflow' | 'outflow'
    src: string | null
    dst: string | null
    onlyMain: boolean
  }> = [
    { id: 'md_up', branch: 'mainstem', driverSiteId: 'maerdang', driverKind: 'inflow', src: nMdUp, dst: nMd, onlyMain: true },
    { id: 'md_lyx', branch: 'mainstem', driverSiteId: 'longyangxia', driverKind: 'inflow', src: nMd, dst: nLyx, onlyMain: true },
    { id: 'lyx_lxw', branch: 'mainstem', driverSiteId: 'longyangxia', driverKind: 'outflow', src: nLyx, dst: nLxw, onlyMain: true },
    { id: 'lxw_ljx', branch: 'mainstem', driverSiteId: 'laxiwa', driverKind: 'outflow', src: nLxw, dst: nLjx, onlyMain: true },
    { id: 'ljx_gbx', branch: 'mainstem', driverSiteId: 'lijiaxia', driverKind: 'outflow', src: nLjx, dst: nGbx, onlyMain: true },
    { id: 'gbx_liujx', branch: 'mainstem', driverSiteId: 'gongboxia', driverKind: 'outflow', src: nGbx, dst: nLiujx, onlyMain: true },
    { id: 'liujx_out', branch: 'mainstem', driverSiteId: 'liujiaxia', driverKind: 'outflow', src: nLiujx, dst: nDaxia, onlyMain: true },
    { id: 'jdx_up', branch: 'taohe', driverSiteId: 'jiudianxia', driverKind: 'inflow', src: nJdxUp, dst: nJdx, onlyMain: false },
    { id: 'jdx_hdx', branch: 'taohe', driverSiteId: 'jiudianxia', driverKind: 'outflow', src: nJdx, dst: nHdx, onlyMain: false },
    { id: 'hdx_liujx', branch: 'taohe', driverSiteId: 'haidianxia', driverKind: 'outflow', src: nHdx, dst: nLiujx, onlyMain: false },
  ]

  const reaches: CascadeReachSpec[] = []
  let tao1: Coordinate[] | null = null
  let tao2: Coordinate[] | null = null
  for (const def of reachDefs) {
    const coords = bfsPath(def.src, def.dst, def.onlyMain)
    if (!coords) continue
    if (def.id === 'jdx_hdx') tao1 = coords
    if (def.id === 'hdx_liujx') tao2 = coords
    reaches.push({
      id: def.id,
      branch: def.branch,
      driverSiteId: def.driverSiteId,
      driverKind: def.driverKind,
      line: new LineString(coords),
    })
  }
  const taoSpineCoords = tao1 && tao2 ? [...tao1, ...tao2.slice(1)] : (tao1 ?? tao2)
  return {
    taoheSpine: taoSpineCoords ? new LineString(taoSpineCoords) : null,
    reaches,
  }
}

interface ReachVisualSpec {
  haloColor: string
  haloWidth: number
  coreColor: string
  coreWidth: number
  dashColor: string
  dashWidth: number
  dashPattern: [number, number]
  speedMult: number
}

function resolveReachVisual(
  flowM3s: number,
  branch: 'mainstem' | 'taohe',
  scenarioKind: 'normal' | 'flood' | 'drought',
): ReachVisualSpec {
  const refFlood = branch === 'taohe' ? 320 : 2150
  const ratio = Math.max(0, flowM3s / refFlood)

  if (scenarioKind === 'drought' || ratio < 0.34) {
    // Low/drought flow: visibly slim, calm ice-blue, gentle slow pulse
    return {
      haloColor: 'rgba(92, 168, 214, 0.22)',
      haloWidth: 7,
      coreColor: '#67b4df',
      coreWidth: 2.3,
      dashColor: 'rgba(202, 236, 255, 0.65)',
      dashWidth: 1.2,
      dashPattern: [6, 20],
      speedMult: 0.45,
    }
  }
  if (ratio >= 0.90) {
    // Flood peak alert: thick fiery crimson-orange wave, dramatic wide halo, rapid pulse
    return {
      haloColor: 'rgba(255, 68, 51, 0.42)',
      haloWidth: 18,
      coreColor: '#ff4d3d',
      coreWidth: 7.4,
      dashColor: 'rgba(255, 240, 214, 0.96)',
      dashWidth: 2.5,
      dashPattern: [14, 14],
      speedMult: 1.65,
    }
  }
  if (ratio >= 0.66) {
    // High flow / watch: thick vivid amber-orange
    return {
      haloColor: 'rgba(255, 158, 44, 0.34)',
      haloWidth: 14,
      coreColor: '#ff9e2c',
      coreWidth: 5.5,
      dashColor: 'rgba(255, 246, 220, 0.94)',
      dashWidth: 2.1,
      dashPattern: [12, 16],
      speedMult: 1.25,
    }
  }
  // Normal healthy flow: crisp electric cyan (mainstem) or warm amber (Taohe)
  if (branch === 'taohe') {
    return {
      haloColor: 'rgba(245, 176, 65, 0.26)',
      haloWidth: 10,
      coreColor: '#f5b041',
      coreWidth: 3.5,
      dashColor: 'rgba(255, 244, 210, 0.88)',
      dashWidth: 1.6,
      dashPattern: [10, 18],
      speedMult: 0.9,
    }
  }
  return {
    haloColor: 'rgba(0, 216, 255, 0.26)',
    haloWidth: 11,
    coreColor: '#12dbff',
    coreWidth: 3.8,
    dashColor: 'rgba(226, 252, 255, 0.9)',
    dashWidth: 1.7,
    dashPattern: [11, 18],
    speedMult: 0.95,
  }
}

export async function mountUpperYellowMap(
  target: HTMLElement,
  sites: readonly BasinMarker[],
  onSelect: (id: string) => void,
  signal: AbortSignal,
  onImageryStatus?: (status: ImageryStatus) => void,
  initialBasemap: BasemapId = 'esri-sat',
) {
  const base = resolveAssetUrl('basin-data/')
  const format = new GeoJSON()
  async function layer(file: string) {
    const response = await fetch(base + file, { signal })
    if (!response.ok) throw new Error(file)
    const features = format.readFeatures(await response.json(), { featureProjection: 'EPSG:3857' })
    if (!features.length) throw new Error('Empty ' + file)
    return new VectorSource({ features, wrapX: false })
  }
  const [boundary, rivers, endorheic] = await Promise.all([
    layer('basin.geojson'),
    layer('rivers.geojson'),
    layer('endorheic.geojson'),
  ])
  signal.throwIfAborted()

  let pendingTiles = 0
  let failedTiles = 0
  let hasImagery = false
  let currentSource: XYZ | undefined
  let currentBasemap: BasemapId = initialBasemap
  target.dataset.basemapTone = currentBasemap === 'dark' ? 'dark' : 'sat'

  function settleTile(failed: boolean) {
    pendingTiles = Math.max(0, pendingTiles - 1)
    if (failed) failedTiles++
    if (pendingTiles || signal.aborted) return
    onImageryStatus?.(failedTiles ? (hasImagery ? 'partial' : 'unavailable') : (hasImagery ? 'ready' : 'loading'))
  }

  function createBasemapSource(basemapId: BasemapId) {
    const spec = getBasemapSpec(basemapId)
    pendingTiles = 0
    failedTiles = 0
    hasImagery = false
    onImageryStatus?.('loading')
    const source = new XYZ({
      url: spec.url,
      maxZoom: spec.maxNativeZoom,
      wrapX: true,
      crossOrigin: 'anonymous',
      transition: 120,
    })
    source.on('tileloadstart', () => {
      if (source !== currentSource) return
      if (!pendingTiles) failedTiles = 0
      pendingTiles++
    })
    source.on('tileloadend', ({ tile }) => {
      if (source !== currentSource) return
      if (tile.getState() === TileState.LOADED) hasImagery = true
      settleTile(false)
    })
    source.on('tileloaderror', () => {
      if (source !== currentSource) return
      settleTile(true)
    })
    currentSource = source
    return source
  }

  // preload: 2 keeps lower-zoom parent tiles painted underneath during zoom -> ZERO black background flashes or stalls!
  const basemapLayer = new TileLayer({
    source: createBasemapSource(initialBasemap),
    preload: 2,
    className: 'uy-basemap-layer',
    zIndex: 0,
  })

  // 1) Regional-bounded Reverse Basin Mask (zero full-world rasterization lag + zero CSS filter GPU penalty)
  const maskFeature = buildReverseMaskFeature(boundary)
  const maskSource = new VectorSource({ features: maskFeature ? [maskFeature] : [], wrapX: false })
  const maskStyleSat = new Style({ fill: new Fill({ color: 'rgba(4, 12, 24, 0.76)' }) })
  const maskStyleDark = new Style({ fill: new Fill({ color: 'rgba(4, 10, 20, 0.46)' }) })
  const reverseMaskLayer = new VectorLayer({
    source: maskSource,
    style: () => (currentBasemap === 'dark' ? maskStyleDark : maskStyleSat),
    zIndex: 1,
  })

  // 2) Luminous cyan perimeter rim + cool slate interior wash (replaces heavy per-frame CSS canvas filter)
  const regionalSatStyles = [
    new Style({ stroke: new Stroke({ color: 'rgba(0, 216, 255, 0.12)', width: 11 }), zIndex: 0 }),
    new Style({ stroke: new Stroke({ color: 'rgba(0, 216, 255, 0.28)', width: 5 }), zIndex: 1 }),
    new Style({ stroke: new Stroke({ color: 'rgba(4, 18, 34, 0.88)', width: 3.1 }), zIndex: 2 }),
    new Style({
      fill: new Fill({ color: 'rgba(6, 26, 46, 0.24)' }),
      stroke: new Stroke({ color: '#7cf4ff', width: 1.8 }),
      zIndex: 3,
    }),
  ]
  const regionalDarkStyles = [
    new Style({ stroke: new Stroke({ color: 'rgba(0, 216, 255, 0.14)', width: 11 }), zIndex: 0 }),
    new Style({ stroke: new Stroke({ color: 'rgba(0, 216, 255, 0.30)', width: 5 }), zIndex: 1 }),
    new Style({
      fill: new Fill({ color: 'rgba(18, 140, 198, 0.06)' }),
      stroke: new Stroke({ color: '#7cf4ff', width: 1.8 }),
      zIndex: 2,
    }),
  ]
  const regional = new VectorLayer({
    source: boundary,
    zIndex: 2,
    style: () => (currentBasemap === 'dark' ? regionalDarkStyles : regionalSatStyles),
  })

  // 3) Endorheic sub-basins
  const enclosed = new VectorLayer({
    source: endorheic,
    visible: false,
    zIndex: 2,
    style: new Style({
      fill: new Fill({ color: 'rgba(167, 139, 250, 0.22)' }),
      stroke: new Stroke({ color: 'rgba(196, 181, 253, 0.78)', lineDash: [4, 4], width: 1.4 }),
    }),
  })

  // 4) Detailed tributary network (toggleable)
  const tribMajorStyle = new Style({ stroke: new Stroke({ color: 'rgba(94, 212, 248, 0.52)', width: 1.2 }) })
  const tribMinorStyle = new Style({ stroke: new Stroke({ color: 'rgba(72, 182, 228, 0.25)', width: 0.75 }) })
  const network = new VectorLayer({
    source: rivers,
    zIndex: 3,
    style: (f) => {
      if (f.get('mainstem')) return undefined
      return Number(f.get('order') ?? 0) >= 5 ? tribMajorStyle : tribMinorStyle
    },
  })

  // 5) Always-on luminous hydrological spine (full Yellow River mainstem + Taohe trunk)
  const { taoheSpine, reaches } = traceRealRiverSegments(rivers, sites)
  const spineFeatures: Feature[] = rivers
    .getFeatures()
    .filter((f) => Boolean(f.get('mainstem')))
    .map((f) => {
      const clone = f.clone()
      clone.set('spineKind', 'mainstem')
      return clone
    })
  if (taoheSpine) {
    spineFeatures.push(new Feature({ geometry: taoheSpine.clone(), spineKind: 'taohe' }))
  }
  const mainstemSpineStyles = [
    new Style({ stroke: new Stroke({ color: 'rgba(0, 216, 255, 0.15)', width: 7, lineCap: 'round' }) }),
    new Style({ stroke: new Stroke({ color: 'rgba(34, 224, 255, 0.32)', width: 3.4, lineCap: 'round' }) }),
    new Style({ stroke: new Stroke({ color: '#6ef2ff', width: 1.7, lineCap: 'round' }) }),
  ]
  const taoheSpineStyles = [
    new Style({ stroke: new Stroke({ color: 'rgba(245, 176, 65, 0.16)', width: 6.5, lineCap: 'round' }) }),
    new Style({ stroke: new Stroke({ color: 'rgba(245, 176, 65, 0.38)', width: 3.2, lineCap: 'round' }) }),
    new Style({ stroke: new Stroke({ color: '#ffd178', width: 1.65, lineCap: 'round' }) }),
  ]
  const spineLayer = new VectorLayer({
    source: new VectorSource({ features: spineFeatures, wrapX: false }),
    zIndex: 4,
    style: (f) => (f.get('spineKind') === 'taohe' ? taoheSpineStyles : mainstemSpineStyles),
  })

  // 6) 10-Reach dynamic flow corridors (width, color & pulse speed react to each reach's live daily flow!)
  let cascadeOverlay: CascadeMapOverlay | null = null
  let cascadeNodeMap = new globalThis.Map<string, CascadeMapNodeBadge>()
  let dashPhase = 0
  const reachFeatures = reaches.map(
    (r) =>
      new Feature({
        geometry: r.line,
        reachId: r.id,
        branch: r.branch,
        driverSiteId: r.driverSiteId,
        driverKind: r.driverKind,
      }),
  )
  // Pre-allocated style triplets per reach (updated in-place when overlay or phase changes -> zero GC churn!)
  const reachVisualCache = new globalThis.Map<string, { spec: ReachVisualSpec; styles: [Style, Style, Style] }>()

  function rebuildReachStyles() {
    const scenarioKind = cascadeOverlay?.scenarioKind ?? 'normal'
    const compareNatural = Boolean(cascadeOverlay?.compareNatural)
    for (const r of reaches) {
      const node = cascadeNodeMap.get(r.driverSiteId)
      const flow = !node
        ? r.branch === 'taohe'
          ? 120
          : 700
        : compareNatural
          ? node.naturalM3s
          : r.driverKind === 'inflow'
            ? node.inflowM3s
            : node.outflowM3s
      const spec = resolveReachVisual(flow, r.branch, scenarioKind)
      const dashStroke = new Stroke({
        color: spec.dashColor,
        width: spec.dashWidth,
        lineDash: spec.dashPattern,
        lineDashOffset: -dashPhase * spec.speedMult,
        lineCap: 'round',
      })
      reachVisualCache.set(r.id, {
        spec,
        styles: [
          new Style({ stroke: new Stroke({ color: spec.haloColor, width: spec.haloWidth, lineCap: 'round' }) }),
          new Style({ stroke: new Stroke({ color: spec.coreColor, width: spec.coreWidth, lineCap: 'round' }) }),
          new Style({ stroke: dashStroke }),
        ],
      })
    }
  }
  rebuildReachStyles()

  const cascadeLayer = new VectorLayer({
    source: new VectorSource({ features: reachFeatures, wrapX: false }),
    visible: false,
    zIndex: 5,
    style: (f) => {
      const entry = reachVisualCache.get(String(f.get('reachId') ?? ''))
      if (!entry) return undefined
      const dashStroke = entry.styles[2].getStroke()
      dashStroke?.setLineDashOffset(-(dashPhase * entry.spec.speedMult) % 28)
      return entry.styles
    },
  })

  // 7) Two-tier station beacons + live storage rings + scenario-aware pills
  const features = sites.map(
    (site) =>
      new Feature({
        geometry: new Point(fromLonLat([site.longitude, site.latitude])),
        id: site.id,
        name: site.name,
        shortName: shortName(site.name),
        has3d: Boolean(site.has3d),
        approximate: Boolean(site.bounds),
      }),
  )
  const pins = new VectorSource({ features, wrapX: false })
  let activeId = ''
  let hoveredId = ''

  const markers = new VectorLayer({
    source: pins,
    declutter: true,
    zIndex: 6,
    style(feature, resolution) {
      const id = String(feature.get('id') ?? '')
      const has3d = Boolean(feature.get('has3d'))
      const inCascade = Boolean(cascadeOverlay?.active)
      const cNode = inCascade ? cascadeNodeMap.get(id) : undefined
      const selected = activeId === id || (inCascade && cascadeOverlay?.focusSiteId === id)
      const hovered = hoveredId === id
      const zoomedIn = resolution < 620

      const isProminent = inCascade ? Boolean(cNode) : has3d
      const isTaoheNode = cNode?.branch === 'taohe' || id === 'jiudianxia' || id === 'haidianxia'

      if (!isProminent && !selected && !hovered) {
        return new Style({
          zIndex: 1,
          image: new Circle({
            radius: zoomedIn ? 4 : 3,
            fill: new Fill({ color: inCascade ? 'rgba(130, 198, 232, 0.48)' : 'rgba(125, 232, 255, 0.78)' }),
            stroke: new Stroke({ color: 'rgba(6, 22, 40, 0.9)', width: 1.4 }),
            declutterMode: 'none',
          }),
          text: zoomedIn
            ? new Text({
                text: String(feature.get('shortName') ?? feature.get('name') ?? ''),
                offsetY: -14,
                font: '500 11px "Microsoft YaHei", sans-serif',
                fill: new Fill({ color: 'rgba(202, 234, 248, 0.88)' }),
                backgroundFill: new Fill({ color: 'rgba(6, 18, 32, 0.74)' }),
                padding: [1, 5, 1, 5],
              })
            : undefined,
        })
      }

      const compareNatural = Boolean(cascadeOverlay?.compareNatural)
      const scenarioKind = cascadeOverlay?.scenarioKind ?? 'normal'
      const refFlood = isTaoheNode ? 320 : 2150
      const activeFlow = cNode ? (compareNatural ? cNode.naturalM3s : cNode.outflowM3s) : 0
      const isWarningNode =
        inCascade &&
        Boolean(cNode) &&
        scenarioKind !== 'drought' &&
        (compareNatural ? activeFlow / refFlood >= 0.78 : activeFlow / refFlood >= 0.92)

      const accentColor = isWarningNode
        ? '#ff5c4d'
        : selected
          ? '#ffd36b'
          : isTaoheNode
            ? '#f5b041'
            : scenarioKind === 'drought' && inCascade
              ? '#67b4df'
              : '#38e8ff'
      const borderColor = isWarningNode
        ? 'rgba(255, 92, 77, 0.9)'
        : selected
          ? 'rgba(255, 211, 107, 0.9)'
          : isTaoheNode
            ? 'rgba(245, 176, 65, 0.75)'
            : 'rgba(56, 232, 255, 0.65)'
      const glowFill = isWarningNode
        ? 'rgba(255, 77, 61, 0.28)'
        : selected
          ? 'rgba(255, 211, 107, 0.26)'
          : isTaoheNode
            ? 'rgba(245, 176, 65, 0.20)'
            : 'rgba(56, 232, 255, 0.20)'

      const baseOffset = LABEL_OFFSET_BY_ID[id] ?? [0, -18]
      const baseLabel = zoomedIn || hovered ? String(feature.get('name') ?? '') : String(feature.get('shortName') ?? '')
      let pillText = baseLabel
      let [ox, oy] = baseOffset
      if (inCascade && cNode) {
        const sName = String(feature.get('shortName') ?? baseLabel)
        if (KEY_DISPATCH_HUBS.has(id) || selected) {
          if (compareNatural) {
            pillText = `${sName} · 天然 ${Math.round(cNode.naturalM3s)} m³/s`
          } else if (scenarioKind === 'drought') {
            pillText = `${sName} · 保供 ${Math.round(cNode.outflowM3s)} m³/s`
          } else {
            const diff = Math.round(cNode.naturalM3s - cNode.outflowM3s)
            pillText =
              diff >= 35
                ? `${sName} · 拦洪 -${diff} m³/s`
                : `${sName} · 出库 ${Math.round(cNode.outflowM3s)} m³/s`
          }
          if (id === 'longyangxia') [ox, oy] = [-54, -24]
          else if (id === 'liujiaxia') [ox, oy] = [44, -24]
          else if (id === 'jiudianxia') [ox, oy] = [36, 22]
        } else {
          const val = Math.round(compareNatural ? cNode.naturalM3s : cNode.outflowM3s)
          pillText = `${sName} ${val}`
        }
      }

      const outerRing = new Style({
        zIndex: selected ? 14 : hovered ? 12 : 6,
        image: new Circle({
          radius: selected ? 12 : 9,
          fill: new Fill({ color: glowFill }),
          stroke: new Stroke({ color: borderColor, width: selected ? 1.8 : 1.2 }),
          declutterMode: 'none',
        }),
      })
      const coreBeacon = new Style({
        zIndex: selected ? 15 : hovered ? 13 : 7,
        image: new Circle({
          radius: selected ? 5.2 : 4.2,
          fill: new Fill({ color: accentColor }),
          stroke: new Stroke({ color: '#061526', width: 2 }),
          declutterMode: 'none',
        }),
        text: new Text({
          text: pillText,
          offsetX: ox,
          offsetY: oy,
          font: `${selected ? 700 : 600} ${selected ? 12.5 : 11.5}px "Microsoft YaHei", sans-serif`,
          fill: new Fill({ color: isWarningNode ? '#ffe4e0' : selected ? '#fff4d4' : '#e6f7ff' }),
          backgroundFill: new Fill({ color: isWarningNode ? 'rgba(46, 12, 16, 0.92)' : selected ? 'rgba(9, 24, 42, 0.94)' : 'rgba(6, 18, 34, 0.86)' }),
          backgroundStroke: new Stroke({ color: borderColor, width: selected || isWarningNode ? 1.3 : 1 }),
          padding: [2, 6, 2, 6],
        }),
      })
      return [outerRing, coreBeacon]
    },
  })

  const view = new View({
    center: fromLonLat([103, 36]),
    zoom: 5,
    minZoom: 0,
    maxZoom: 21,
    constrainResolution: false,
  })
  const map = new Map({
    target,
    layers: [basemapLayer, reverseMaskLayer, regional, enclosed, network, spineLayer, cascadeLayer, markers],
    view,
    controls: defaultControls({ zoom: false, rotate: false }).extend([new ScaleLine({ units: 'metric', minWidth: 72 })]),
  })

  // Draw live storage fill arc on every cascade node + smooth pulsing halo on focused node (skipped during zoom for 60fps!)
  let pulsePhase = 0
  let animRaf: number | null = null
  let lastFrameMs = 0
  let mapVisible = true
  let disposed = false

  markers.on('postrender', (event) => {
    const ctx = event.context as CanvasRenderingContext2D | null
    const inCascade = Boolean(cascadeOverlay?.active)
    const pixelRatio = event.frameState?.pixelRatio ?? 1

    // 1) Crisp live storage progress arc on each cascade reservoir
    if (ctx && inCascade && cascadeNodeMap.size > 0) {
      ctx.save()
      for (const feat of features) {
        const id = String(feat.get('id') ?? '')
        const node = cascadeNodeMap.get(id)
        if (!node) continue
        const geom = feat.getGeometry()
        if (!(geom instanceof Point)) continue
        const px = map.getPixelFromCoordinate(geom.getCoordinates())
        if (!px) continue
        const cx = px[0] * pixelRatio
        const cy = px[1] * pixelRatio
        const r = (id === cascadeOverlay?.focusSiteId ? 15.5 : 12) * pixelRatio
        const frac = Math.max(0.05, Math.min(1, node.fillRatioPct / 100))
        const refFlood = node.branch === 'taohe' ? 320 : 2150
        const natHigh =
          Boolean(cascadeOverlay?.compareNatural) &&
          cascadeOverlay?.scenarioKind !== 'drought' &&
          node.naturalM3s / refFlood >= 0.78
        const arcColor = natHigh
          ? '#ff5c4d'
          : node.fillRatioPct >= 95
            ? '#ff6b57'
            : node.fillRatioPct >= 82
              ? '#f5b041'
              : '#38f2d2'
        ctx.beginPath()
        ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac)
        ctx.strokeStyle = arcColor
        ctx.lineWidth = 2.4 * pixelRatio
        ctx.lineCap = 'round'
        ctx.stroke()
      }
      ctx.restore()
    }

    // 2) Pulsing radial halo on selected/focused node
    const focusId = activeId || (inCascade ? cascadeOverlay?.focusSiteId ?? '' : '')
    if (!focusId) return
    const targetFeature = features.find((f) => f.get('id') === focusId)
    const geom = targetFeature?.getGeometry()
    if (!(geom instanceof Point)) return
    const vc = getVectorContext(event)
    const t = pulsePhase % 1
    const radius = 11 + t * 18
    const opacity = (1 - t) * 0.72
    const focusNode = inCascade ? cascadeNodeMap.get(focusId) : undefined
    const focusRef = focusNode?.branch === 'taohe' ? 320 : 2150
    const focusNatAlert =
      inCascade &&
      Boolean(cascadeOverlay?.compareNatural) &&
      cascadeOverlay?.scenarioKind !== 'drought' &&
      (focusNode ? focusNode.naturalM3s / focusRef >= 0.78 : false)
    const rgb = focusNatAlert
      ? '255, 77, 61'
      : focusId === 'jiudianxia' || focusId === 'haidianxia'
        ? '245, 176, 65'
        : '255, 211, 107'
    vc.setStyle(
      new Style({
        image: new Circle({
          radius,
          stroke: new Stroke({ color: `rgba(${rgb}, ${opacity.toFixed(3)})`, width: 1.8 * (1 - t * 0.5) }),
        }),
      }),
    )
    vc.drawGeometry(geom)
  })

  function tickAnimation(now: number) {
    if (disposed) return
    animRaf = window.requestAnimationFrame(tickAnimation)
    // CRITICAL 60fps fix: NEVER redraw pulse/dashes while user is zooming, panning, or during camera flight!
    if (!mapVisible || document.hidden || view.getInteracting() || view.getAnimating()) return
    if (now - lastFrameMs < 65) return
    const dt = Math.min(0.12, (now - (lastFrameMs || now)) / 1000)
    lastFrameMs = now
    const hasPulse = Boolean(activeId || (cascadeOverlay?.active && cascadeOverlay.focusSiteId))
    const hasFlow = Boolean(cascadeOverlay?.active)
    if (!hasPulse && !hasFlow) return
    if (hasPulse) pulsePhase = (pulsePhase + dt * 0.52) % 1
    if (hasFlow) {
      dashPhase = (dashPhase + dt * 26) % 280
      cascadeLayer.changed()
    }
    map.render()
  }
  animRaf = window.requestAnimationFrame(tickAnimation)

  function fit() {
    map.updateSize()
    view.cancelAnimations()
    const wide = target.clientWidth > 1100
    view.fit(boundary.getExtent() ?? fallback, {
      padding: wide ? [126, 354, 108, 354] : [104, 28, 108, 28],
      maxZoom: 8,
    })
  }
  fit()

  map.on('singleclick', (event) => {
    map.forEachFeatureAtPixel(
      event.pixel,
      (f) => {
        const id = f.get('id')
        if (typeof id === 'string') onSelect(id)
        return true
      },
      { layerFilter: (l) => l === markers, hitTolerance: 10 },
    )
  })
  map.on('pointermove', (event) => {
    if (event.dragging || view.getInteracting()) return
    let found = ''
    map.forEachFeatureAtPixel(
      event.pixel,
      (f) => {
        const id = f.get('id')
        if (typeof id === 'string') found = id
        return true
      },
      { layerFilter: (l) => l === markers, hitTolerance: 9 },
    )
    target.style.cursor = found ? 'pointer' : ''
    if (found !== hoveredId) {
      hoveredId = found
      markers.changed()
    }
  })

  return {
    select(id: string) {
      activeId = id
      markers.changed()
    },
    fit,
    focus(site: BasinMarker) {
      view.cancelAnimations()
      if (site.bounds) {
        view.fit(transformExtent(site.bounds, 'EPSG:4326', 'EPSG:3857'), {
          padding: [90, 48, 86, 48],
          duration: 450,
          maxZoom: 12,
        })
        return
      }
      view.animate({ center: fromLonLat([site.longitude, site.latitude]), zoom: 10.2, duration: 450 })
    },
    focusExtent(bounds4326: [number, number, number, number], maxZoom = 10) {
      map.updateSize()
      view.cancelAnimations()
      const wide = target.clientWidth > 1100
      view.fit(transformExtent(bounds4326, 'EPSG:4326', 'EPSG:3857'), {
        padding: wide ? [132, 360, 146, 360] : [108, 32, 136, 32],
        duration: 580,
        maxZoom,
      })
    },
    zoom(delta: number) {
      view.animate({ zoom: (view.getZoom() ?? 5) + delta, duration: 220 })
    },
    showNetwork(show: boolean) {
      network.setVisible(show)
    },
    showEnclosed(show: boolean) {
      enclosed.setVisible(show)
    },
    setBasemap(id: BasemapId) {
      currentBasemap = id
      target.dataset.basemapTone = id === 'dark' ? 'dark' : 'sat'
      basemapLayer.setSource(createBasemapSource(id))
      reverseMaskLayer.changed()
      regional.changed()
    },
    setCascadeOverlay(overlay: CascadeMapOverlay | null) {
      cascadeOverlay = overlay
      cascadeNodeMap = new globalThis.Map((overlay?.nodes ?? []).map((n) => [n.siteId, n]))
      const active = Boolean(overlay?.active)
      cascadeLayer.setVisible(active)
      // Slightly soften background spine when dynamic 10-reach corridors take center stage
      spineLayer.setOpacity(active ? 0.38 : 1)
      rebuildReachStyles()
      cascadeLayer.changed()
      markers.changed()
    },
    setVisible(visible: boolean) {
      mapVisible = visible
    },
    retryImagery() {
      hasImagery = false
      onImageryStatus?.('loading')
      currentSource?.refresh()
    },
    dispose() {
      disposed = true
      if (animRaf !== null) window.cancelAnimationFrame(animRaf)
      map.setTarget(undefined)
      map.dispose()
    },
  }
}
