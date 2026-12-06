import {
  buildModuleUrl,
  Cartesian2,
  Cartesian3,
  Color,
  ColorMaterialProperty,
  ConstantProperty,
  Credit,
  DistanceDisplayCondition,
  GeoJsonDataSource,
  ImageryLayer,
  Math as CesiumMath,
  PolylineDashMaterialProperty,
  Rectangle,
  TileMapServiceImageryProvider,
  UrlTemplateImageryProvider,
  Viewer,
  WebMercatorTilingScheme,
  type Entity,
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import type { BasinMarker, ImageryStatus } from '@/engines/openlayers/upperYellowMap'
import type { UnifiedSpatialAdapter } from '@/engines/sceneTypes'

const BASIN_EXTENT = Rectangle.fromDegrees(94.6, 31.8, 111.8, 41.4)
const POINT_COLOR = Color.fromCssColorString('#66e8ff')
const ACTIVE_COLOR = Color.fromCssColorString('#ffd394')
const EXTENT_COLOR = Color.fromCssColorString('#eec56c')

export interface BasinGlobeOptions {
  viewMode: 'basin' | 'reservoir'
  initialSite?: BasinMarker
  showNetwork?: boolean
  showEnclosed?: boolean
  showSatellite?: boolean
  onImageryStatus?: (status: ImageryStatus) => void
}

export async function mountBasinGlobe(
  container: HTMLElement,
  sites: readonly BasinMarker[],
  onSelect: (id: string) => void,
  signal: AbortSignal,
  options: BasinGlobeOptions,
): Promise<UnifiedSpatialAdapter> {
  const provider = await TileMapServiceImageryProvider.fromUrl(
    buildModuleUrl('Assets/Textures/NaturalEarthII'),
    { credit: new Credit('Natural Earth II', true) },
  )
  signal.throwIfAborted()

  const viewer = new Viewer(container, {
    baseLayer: new ImageryLayer(provider, { brightness: 0.72, saturation: 0.86 }),
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    animation: false,
    timeline: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,
    shouldAnimate: false,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    skyBox: false,
    skyAtmosphere: false,
  })
  viewer.scene.backgroundColor = Color.fromCssColorString('#06111e')
  viewer.scene.globe.baseColor = Color.fromCssColorString('#0a1b2e')

  const entries = new Map<string, { entity: Entity; label: Entity; site: BasinMarker }>()
  let activeId = options.initialSite?.id ?? ''
  let satelliteLayer: ImageryLayer | undefined
  let boundaryDs: GeoJsonDataSource | undefined
  let riversDs: GeoJsonDataSource | undefined
  let endorheicDs: GeoJsonDataSource | undefined
  let disposed = false

  function requestRender() {
    if (!disposed && !viewer.isDestroyed()) viewer.scene.requestRender()
  }

  function frameSite(site: BasinMarker, closeUp: boolean) {
    if (site.bounds) {
      const [w, s, e, n] = site.bounds
      const pad = closeUp ? 0.03 : 0.09
      viewer.camera.setView({
        destination: Rectangle.fromDegrees(w - pad, s - pad, e + pad, n + pad),
      })
      requestRender()
      return
    }
    const altitude = closeUp ? 16_000 : 88_000
    const pitchDeg = closeUp ? -48 : -58
    const pitchRad = CesiumMath.toRadians(pitchDeg)
    // Shift camera south so an oblique north-looking pitch centers directly on (lon, lat).
    const southOffsetDeg = (altitude / Math.tan(-pitchRad)) / 111_320
    viewer.camera.setView({
      destination: Cartesian3.fromDegrees(site.longitude, site.latitude - southOffsetDeg, altitude),
      orientation: {
        heading: 0,
        pitch: pitchRad,
        roll: 0,
      },
    })
    requestRender()
  }

  function fit() {
    if (options.viewMode === 'reservoir' && options.initialSite) {
      frameSite(options.initialSite, true)
      return
    }
    viewer.camera.setView({
      destination: BASIN_EXTENT,
    })
    requestRender()
  }

  function setSatelliteLayer(show: boolean) {
    if (disposed || viewer.isDestroyed()) return
    if (show) {
      if (!satelliteLayer) {
        options.onImageryStatus?.('loading')
        const s2Provider = new UrlTemplateImageryProvider({
          url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg',
          tilingScheme: new WebMercatorTilingScheme(),
          maximumLevel: 13,
          credit: new Credit('EOxCloudless Sentinel-2 2025', true),
        })
        s2Provider.errorEvent.addEventListener(() => {
          if (!disposed) options.onImageryStatus?.('unavailable')
        })
        satelliteLayer = viewer.imageryLayers.addImageryProvider(s2Provider)
        satelliteLayer.alpha = 0.92
        options.onImageryStatus?.('ready')
      } else {
        satelliteLayer.show = true
        options.onImageryStatus?.('ready')
      }
    } else if (satelliteLayer) {
      satelliteLayer.show = false
      options.onImageryStatus?.('ready')
    } else {
      options.onImageryStatus?.('ready')
    }
    requestRender()
  }

  try {
    const base = import.meta.env.BASE_URL + 'basin-data/'
    const [bRes, rRes, eRes] = await Promise.allSettled([
      fetch(base + 'basin.geojson', { signal }).then((r) => (r.ok ? r.json() : null)),
      fetch(base + 'rivers.geojson', { signal }).then((r) => (r.ok ? r.json() : null)),
      fetch(base + 'endorheic.geojson', { signal }).then((r) => (r.ok ? r.json() : null)),
    ])
    signal.throwIfAborted()

    if (bRes.status === 'fulfilled' && bRes.value) {
      boundaryDs = await GeoJsonDataSource.load(bRes.value, {
        stroke: Color.fromCssColorString('#7fe8ff'),
        fill: Color.fromCssColorString('#23b4e5').withAlpha(0.11),
        strokeWidth: 2,
      })
      signal.throwIfAborted()
      await viewer.dataSources.add(boundaryDs)
    }

    if (rRes.status === 'fulfilled' && rRes.value) {
      riversDs = await GeoJsonDataSource.load(rRes.value, {
        stroke: Color.fromCssColorString('#66d1f7').withAlpha(0.75),
        strokeWidth: 1.6,
      })
      signal.throwIfAborted()
      riversDs.show = Boolean(options.showNetwork)
      await viewer.dataSources.add(riversDs)
    }

    if (eRes.status === 'fulfilled' && eRes.value) {
      endorheicDs = await GeoJsonDataSource.load(eRes.value, {
        stroke: Color.fromCssColorString('#b899e8'),
        fill: Color.fromCssColorString('#ab8bf1').withAlpha(0.22),
        strokeWidth: 1.4,
      })
      signal.throwIfAborted()
      endorheicDs.show = Boolean(options.showEnclosed)
      await viewer.dataSources.add(endorheicDs)
    }

    const featuredIds = new Set(['jiudianxia', 'haidianxia', 'longyangxia', 'liujiaxia', 'qingtongxia', 'sanshenggong'])
    for (const site of sites) {
      const hasBounds = Boolean(site.bounds)
      const tint = hasBounds ? EXTENT_COLOR : POINT_COLOR
      const rectangle = site.bounds ? Rectangle.fromDegrees(...site.bounds) : undefined
      const center = Cartesian3.fromDegrees(site.longitude, site.latitude, 0)
      const entity = viewer.entities.add({
        id: site.id,
        position: center,
        point: {
          pixelSize: site.id === activeId ? 15 : 10,
          color: site.id === activeId ? ACTIVE_COLOR : tint,
          outlineColor: Color.fromCssColorString('#061526'),
          outlineWidth: 2,
          disableDepthTestDistance: Infinity,
        },
        rectangle: rectangle
          ? {
              coordinates: rectangle,
              material: EXTENT_COLOR.withAlpha(0.24),
              outline: true,
              outlineColor: EXTENT_COLOR,
              height: 0,
            }
          : undefined,
      })
      const showAlways = featuredIds.has(site.id) || site.id === activeId || options.viewMode === 'reservoir'
      const label = viewer.entities.add({
        id: `${site.id}:label`,
        position: center,
        label: {
          text: site.name,
          font: '600 13px "Microsoft YaHei", sans-serif',
          fillColor: site.id === activeId ? Color.fromCssColorString('#fff0c7') : Color.fromCssColorString('#d4f2ff'),
          showBackground: true,
          backgroundColor: Color.fromCssColorString('#071728').withAlpha(0.88),
          backgroundPadding: new Cartesian2(7, 4),
          pixelOffset: new Cartesian2(0, -20),
          disableDepthTestDistance: Infinity,
          distanceDisplayCondition: showAlways ? undefined : new DistanceDisplayCondition(0, 720_000),
        },
      })
      entries.set(site.id, { entity, label, site })
    }

    const jdxPos = entries.get('jiudianxia')?.entity.position?.getValue(viewer.clock.currentTime)
    const hdxPos = entries.get('haidianxia')?.entity.position?.getValue(viewer.clock.currentTime)
    if (jdxPos && hdxPos) {
      viewer.entities.add({
        id: 'taohe-cascade-link',
        polyline: {
          positions: [jdxPos, hdxPos],
          width: 2.5,
          material: new PolylineDashMaterialProperty({ color: POINT_COLOR.withAlpha(0.85), dashLength: 12 }),
        },
      })
    }

    setSatelliteLayer(Boolean(options.showSatellite))
    fit()
    viewer.resize()
    viewer.render()
  } catch (error) {
    disposed = true
    if (!viewer.isDestroyed()) viewer.destroy()
    throw error
  }

  const removeSelectionListener = viewer.selectedEntityChanged.addEventListener((selected) => {
    if (!selected || disposed) return
    const id = selected.id.replace(/:label$/, '')
    if (entries.has(id)) onSelect(id)
  })

  return {
    select(id: string) {
      activeId = id
      for (const [key, { entity, label, site }] of entries) {
        const active = key === id
        const baseColor = site.bounds ? EXTENT_COLOR : POINT_COLOR
        if (entity.point) {
          entity.point.pixelSize = new ConstantProperty(active ? 15 : 10)
          entity.point.color = new ConstantProperty(active ? ACTIVE_COLOR : baseColor)
        }
        if (entity.rectangle) {
          entity.rectangle.material = new ColorMaterialProperty(EXTENT_COLOR.withAlpha(active ? 0.42 : 0.24))
        }
        if (label.label) {
          label.label.fillColor = new ConstantProperty(
            active ? Color.fromCssColorString('#fff0c7') : Color.fromCssColorString('#d4f2ff'),
          )
        }
      }
      requestRender()
    },
    focus(site: BasinMarker) {
      frameSite(site, options.viewMode === 'reservoir')
    },
    fit,
    zoom(delta: 1 | -1) {
      const height = Math.max(800, viewer.camera.positionCartographic.height)
      const step = height * 0.28
      if (delta > 0) viewer.camera.zoomIn(step)
      else viewer.camera.zoomOut(step)
      requestRender()
    },
    showNetwork(show: boolean) {
      if (riversDs) riversDs.show = show
      requestRender()
    },
    showEnclosed(show: boolean) {
      if (endorheicDs) endorheicDs.show = show
      requestRender()
    },
    setSatelliteLayer,
    retryImagery() {
      if (satelliteLayer) {
        viewer.imageryLayers.remove(satelliteLayer, true)
        satelliteLayer = undefined
        setSatelliteLayer(true)
      }
    },
    setVisible(visible: boolean) {
      if (disposed || viewer.isDestroyed()) return
      viewer.useDefaultRenderLoop = visible
      if (visible) requestRender()
    },
    dispose() {
      if (disposed) return
      disposed = true
      removeSelectionListener()
      if (!viewer.isDestroyed()) viewer.destroy()
    },
  }
}
