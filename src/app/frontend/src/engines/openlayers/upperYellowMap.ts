import 'ol/ol.css'
import Map from 'ol/Map.js'
import TileState from 'ol/TileState.js'
import View from 'ol/View.js'
import { defaults as defaultControls, ScaleLine } from 'ol/control.js'
import Feature from 'ol/Feature.js'
import Point from 'ol/geom/Point.js'
import { fromExtent } from 'ol/geom/Polygon.js'
import GeoJSON from 'ol/format/GeoJSON.js'
import TileLayer from 'ol/layer/Tile.js'
import VectorLayer from 'ol/layer/Vector.js'
import VectorSource from 'ol/source/Vector.js'
import XYZ from 'ol/source/XYZ.js'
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
}

const fallback = transformExtent([94, 31.5, 112.2, 42], 'EPSG:4326', 'EPSG:3857')
export type ImageryStatus = 'loading' | 'ready' | 'partial' | 'unavailable'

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
      transition: 0,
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

  const basemapLayer = new TileLayer({ source: createBasemapSource(initialBasemap) })

  const features = sites.map((site) => new Feature({
    geometry: site.bounds
      ? fromExtent(transformExtent(site.bounds, 'EPSG:4326', 'EPSG:3857'))
      : new Point(fromLonLat([site.longitude, site.latitude])),
    id: site.id,
    name: site.name,
    approximate: Boolean(site.bounds),
  }))
  const pins = new VectorSource({ features, wrapX: false })
  let activeId = ''
  const regional = new VectorLayer({
    source: boundary,
    style: [
      new Style({ stroke: new Stroke({ color: '#0a233dd9', width: 5 }), zIndex: 0 }),
      new Style({ fill: new Fill({ color: 'rgba(35, 180, 225, .10)' }), stroke: new Stroke({ color: '#95ebff', width: 2 }), zIndex: 1 }),
    ],
  })
  const tributaryStyle = new Style({ stroke: new Stroke({ color: '#61c8f38c', width: 1 }) })
  const trunkStyle = new Style({ stroke: new Stroke({ color: '#99e7ff', width: 2.4 }) })
  const network = new VectorLayer({ source: rivers, style: (f) => (f.get('mainstem') ? trunkStyle : tributaryStyle) })
  const enclosed = new VectorLayer({
    source: endorheic,
    visible: false,
    style: new Style({ fill: new Fill({ color: '#ab8bf157' }), stroke: new Stroke({ color: '#b899e8', lineDash: [4, 4], width: 1.5 }) }),
  })
  const markerStyles = new globalThis.Map<string, Style>()
  const markers = new VectorLayer({
    source: pins,
    declutter: true,
    style(feature) {
      const selected = activeId === feature.get('id')
      const approximate = feature.get('approximate')
      const key = feature.get('id') + ':' + selected
      const stored = markerStyles.get(key)
      if (stored) return stored
      const style = new Style({
        zIndex: selected ? 10 : 2,
        fill: approximate ? new Fill({ color: '#eec56c61' }) : undefined,
        stroke: approximate ? new Stroke({ color: '#efce88', width: selected ? 3 : 2 }) : undefined,
        image: new Circle({
          radius: selected ? 8 : 5,
          fill: new Fill({ color: selected ? '#ffd394' : '#71e6f3' }),
          stroke: new Stroke({ color: '#08203a', width: 2 }),
          declutterMode: 'none',
        }),
        text: new Text({
          text: feature.get('name'),
          offsetY: -18,
          font: '600 13px "Microsoft YaHei", sans-serif',
          fill: new Fill({ color: selected ? '#fff0c7' : '#cceefe' }),
          stroke: new Stroke({ color: '#071425', width: 4 }),
        }),
      })
      markerStyles.set(key, style)
      return style
    },
  })

  // Unrestricted zoom range (world-scale 0 -> building-scale 21 with smooth overzoom)
  const view = new View({
    center: fromLonLat([103, 36]),
    zoom: 5,
    minZoom: 0,
    maxZoom: 21,
    constrainResolution: false,
  })
  const map = new Map({
    target,
    layers: [basemapLayer, regional, enclosed, network, markers],
    view,
    controls: defaultControls({ zoom: false, rotate: false }).extend([new ScaleLine({ units: 'metric' })]),
  })

  function fit() {
    map.updateSize()
    view.cancelAnimations()
    const wide = target.clientWidth > 1100
    view.fit(boundary.getExtent() ?? fallback, { padding: wide ? [128, 346, 112, 346] : [105, 28, 112, 28], maxZoom: 8 })
  }
  fit()

  map.on('singleclick', (event) => {
    map.forEachFeatureAtPixel(event.pixel, (f) => {
      const id = f.get('id')
      if (typeof id === 'string') onSelect(id)
      return true
    }, { layerFilter: (l) => l === markers, hitTolerance: 9 })
  })
  map.on('pointermove', (event) => {
    target.style.cursor = !event.dragging && map.hasFeatureAtPixel(event.pixel, { layerFilter: (l) => l === markers }) ? 'pointer' : ''
  })

  return {
    select(id: string) { activeId = id; markers.changed() },
    fit,
    focus(site: BasinMarker) {
      view.cancelAnimations()
      if (site.bounds) {
        view.fit(transformExtent(site.bounds, 'EPSG:4326', 'EPSG:3857'), { padding: [85, 40, 80, 40], duration: 450, maxZoom: 12 })
        return
      }
      view.animate({ center: fromLonLat([site.longitude, site.latitude]), zoom: 10.5, duration: 450 })
    },
    zoom(delta: number) { view.animate({ zoom: (view.getZoom() ?? 5) + delta, duration: 220 }) },
    showNetwork(show: boolean) { network.setVisible(show) },
    showEnclosed(show: boolean) { enclosed.setVisible(show) },
    setBasemap(id: BasemapId) {
      basemapLayer.setSource(createBasemapSource(id))
    },
    retryImagery() {
      hasImagery = false
      onImageryStatus?.('loading')
      currentSource?.refresh()
    },
    dispose() { map.setTarget(undefined); map.dispose() },
  }
}
