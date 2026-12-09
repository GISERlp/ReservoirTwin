import { resolveAssetUrl } from '@/config/assetBase'
import {
  buildModuleUrl,
  Cartesian2,
  Cartesian3,
  Cartographic,
  ClassificationType,
  Color,
  ColorMaterialProperty,
  ConstantProperty,
  createWorldTerrainAsync,
  Credit,
  DistanceDisplayCondition,
  EllipsoidTerrainProvider,
  GeoJsonDataSource,
  HeightReference,
  ImageryLayer,
  Math as CesiumMath,
  PolylineDashMaterialProperty,
  Rectangle,
  sampleTerrainMostDetailed,
  SkyAtmosphere,
  TileMapServiceImageryProvider,
  UrlTemplateImageryProvider,
  Viewer,
  WebMercatorTilingScheme,
  type Entity,
  type TerrainProvider,
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import type { BasinMarker, ImageryStatus } from '@/engines/openlayers/upperYellowMap'
import { getBasemapSpec, type BasemapId } from '@/engines/basemaps'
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
  basemap?: BasemapId
  enableTerrain?: boolean
  onImageryStatus?: (status: ImageryStatus) => void
}

function addPolygonRingsAsGroundPolylines(
  viewer: Viewer,
  geojson: { features?: { geometry?: { type?: string; coordinates?: unknown } }[] },
  color: Color,
  width: number,
  targetBucket: Entity[],
) {
  const pushRing = (ring: unknown) => {
    if (!Array.isArray(ring) || ring.length < 2) return
    const degrees: number[] = []
    for (const pt of ring) {
      if (Array.isArray(pt) && typeof pt[0] === 'number' && typeof pt[1] === 'number') {
        degrees.push(pt[0], pt[1])
      }
    }
    if (degrees.length < 4) return
    targetBucket.push(
      viewer.entities.add({
        polyline: {
          positions: Cartesian3.fromDegreesArray(degrees),
          clampToGround: true,
          width,
          material: color,
        },
      }),
    )
  }

  for (const feat of geojson.features ?? []) {
    const geom = feat.geometry
    if (!geom) continue
    if (geom.type === 'Polygon' && Array.isArray(geom.coordinates)) {
      pushRing(geom.coordinates[0])
    } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
      for (const poly of geom.coordinates) {
        if (Array.isArray(poly)) pushRing(poly[0])
      }
    }
  }
}

export async function mountBasinGlobe(
  container: HTMLElement,
  sites: readonly BasinMarker[],
  onSelect: (id: string) => void,
  signal: AbortSignal,
  options: BasinGlobeOptions,
): Promise<UnifiedSpatialAdapter> {
  const offlineBaseProvider = await TileMapServiceImageryProvider.fromUrl(
    buildModuleUrl('Assets/Textures/NaturalEarthII'),
    { credit: new Credit('Natural Earth II', true) },
  )
  signal.throwIfAborted()

  let wantTerrain = options.enableTerrain !== false
  const creditContainer = document.createElement('div')

  // Start immediately on ellipsoid so offline NaturalEarthII + online imagery render in <300 ms
  // with zero blank screen, then progressively upgrade to Cesium's built-in World Terrain.
  const viewer = new Viewer(container, {
    baseLayer: new ImageryLayer(offlineBaseProvider, { brightness: 0.78, saturation: 0.9 }),
    creditContainer,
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
    requestRenderMode: false,
    skyBox: false,
    skyAtmosphere: new SkyAtmosphere(),
  })

  viewer.scene.backgroundColor = Color.fromCssColorString('#06111e')
  viewer.scene.globe.baseColor = Color.fromCssColorString('#0a1b2e')
  viewer.scene.globe.enableLighting = false
  viewer.scene.globe.depthTestAgainstTerrain = true
  viewer.scene.globe.maximumScreenSpaceError = 2.0
  viewer.scene.globe.tileCacheSize = 200
  viewer.scene.globe.preloadSiblings = true

  // Unrestricted zoom range from 40 m above terrain to global space orbit
  const camCtrl = viewer.scene.screenSpaceCameraController
  camCtrl.minimumZoomDistance = 40
  camCtrl.maximumZoomDistance = 45_000_000
  camCtrl.enableCollisionDetection = true

  const entries = new Map<string, { entity: Entity; label: Entity; site: BasinMarker }>()
  const boundaryOutlineEntities: Entity[] = []
  let activeId = options.initialSite?.id ?? ''
  let focusedSite: BasinMarker | undefined = options.initialSite
  let userInteracted = false
  let activeBasemapLayer: ImageryLayer | undefined
  let currentBasemapId: BasemapId = options.basemap ?? 'esri-sat'
  let boundaryDs: GeoJsonDataSource | undefined
  let riversDs: GeoJsonDataSource | undefined
  let endorheicDs: GeoJsonDataSource | undefined
  let riversLoading: Promise<void> | undefined
  let endorheicLoading: Promise<void> | undefined
  let cachedWorldTerrain: TerrainProvider | undefined
  let worldTerrainLoading: Promise<TerrainProvider> | undefined
  let wantRivers = Boolean(options.showNetwork)
  let wantEndorheic = Boolean(options.showEnclosed)
  let terrainReady = false
  let disposed = false

  const markUserInteracted = () => {
    userInteracted = true
  }
  viewer.canvas.addEventListener('pointerdown', markUserInteracted, { passive: true })
  viewer.canvas.addEventListener('wheel', markUserInteracted, { passive: true })

  async function attachWorldTerrain() {
    if (disposed || viewer.isDestroyed()) return
    try {
      if (!cachedWorldTerrain) {
        worldTerrainLoading ??= createWorldTerrainAsync({
          requestVertexNormals: true,
          requestWaterMask: true,
        })
        cachedWorldTerrain = await worldTerrainLoading
      }
      if (disposed || viewer.isDestroyed() || !wantTerrain) return
      viewer.terrainProvider = cachedWorldTerrain
      terrainReady = true
      if (!userInteracted && focusedSite) {
        void frameSite(focusedSite, options.viewMode === 'reservoir')
      }
    } catch {
      worldTerrainLoading = undefined
      if (!disposed && !viewer.isDestroyed()) {
        viewer.terrainProvider = new EllipsoidTerrainProvider()
        terrainReady = false
      }
    }
  }

  function applyBasemap(id: BasemapId) {
    if (disposed || viewer.isDestroyed()) return
    currentBasemapId = id
    if (activeBasemapLayer) {
      viewer.imageryLayers.remove(activeBasemapLayer, true)
      activeBasemapLayer = undefined
    }
    const spec = getBasemapSpec(id)
    options.onImageryStatus?.('loading')
    const provider = new UrlTemplateImageryProvider({
      url: spec.url,
      tilingScheme: new WebMercatorTilingScheme(),
      maximumLevel: spec.maxNativeZoom,
      credit: new Credit(spec.credit, true),
    })
    provider.errorEvent.addEventListener(() => {
      if (!disposed) options.onImageryStatus?.('partial')
    })
    activeBasemapLayer = viewer.imageryLayers.addImageryProvider(provider)
    options.onImageryStatus?.('ready')
  }

  function setTerrainEnabled(enabled: boolean) {
    wantTerrain = enabled
    if (disposed || viewer.isDestroyed()) return
    if (enabled) {
      void attachWorldTerrain()
    } else {
      terrainReady = false
      viewer.terrainProvider = new EllipsoidTerrainProvider()
    }
  }

  async function ensureRiversLoaded() {
    if (riversDs || riversLoading || disposed) return
    riversLoading = (async () => {
      try {
        const res = await fetch(resolveAssetUrl('basin-data/rivers.geojson'), { signal })
        if (!res.ok || disposed) return
        const raw = (await res.json()) as { features?: { properties?: { mainstem?: boolean; ORD_STRA?: number } }[] }
        if (disposed) return
        // Keep mainstem + higher-order tributaries on 3D globe so GroundPolyline workers stay snappy
        const filtered = {
          ...raw,
          features: (raw.features ?? []).filter((f) => f.properties?.mainstem || (f.properties?.ORD_STRA ?? 0) >= 4),
        }
        const ds = await GeoJsonDataSource.load(filtered.features.length ? filtered : raw, {
          clampToGround: true,
          stroke: Color.fromCssColorString('#66d1f7').withAlpha(0.82),
          strokeWidth: 2.0,
        })
        if (disposed || viewer.isDestroyed()) return
        ds.show = wantRivers
        riversDs = ds
        await viewer.dataSources.add(ds)
      } catch {
        // Ignore abort / offline fetch errors
      }
    })()
    await riversLoading
  }

  async function ensureEndorheicLoaded() {
    if (endorheicDs || endorheicLoading || disposed) return
    endorheicLoading = (async () => {
      try {
        const res = await fetch(resolveAssetUrl('basin-data/endorheic.geojson'), { signal })
        if (!res.ok || disposed) return
        const raw = await res.json()
        if (disposed) return
        const ds = await GeoJsonDataSource.load(raw, {
          clampToGround: true,
          fill: Color.fromCssColorString('#ab8bf1').withAlpha(0.22),
          strokeWidth: 0,
        })
        if (disposed || viewer.isDestroyed()) return
        for (const e of ds.entities.values) {
          if (e.polygon) e.polygon.outline = new ConstantProperty(false)
        }
        ds.show = wantEndorheic
        endorheicDs = ds
        await viewer.dataSources.add(ds)
      } catch {
        // Ignore abort / offline fetch errors
      }
    })()
    await endorheicLoading
  }

  async function frameSite(site: BasinMarker, closeUp: boolean) {
    focusedSite = site
    if (site.bounds) {
      const [w, s, e, n] = site.bounds
      const pad = closeUp ? 0.03 : 0.09
      viewer.camera.setView({
        destination: Rectangle.fromDegrees(w - pad, s - pad, e + pad, n + pad),
      })
      return
    }
    let groundElevation = terrainReady ? 2250 : 0
    if (terrainReady && !(viewer.terrainProvider instanceof EllipsoidTerrainProvider)) {
      try {
        const sampled = await sampleTerrainMostDetailed(viewer.terrainProvider, [
          Cartographic.fromDegrees(site.longitude, site.latitude),
        ])
        if (!disposed && Number.isFinite(sampled[0]?.height)) {
          groundElevation = Math.max(0, sampled[0].height)
        }
      } catch {
        // Keep conservative plateau default if sampling is unavailable
      }
    }
    if (disposed || viewer.isDestroyed()) return
    const aglAltitude = closeUp ? 9_500 : 22_000
    const headingRad = CesiumMath.toRadians(18)
    const pitchRad = CesiumMath.toRadians(closeUp ? -32 : -36)
    const horizDist = aglAltitude / Math.tan(-pitchRad)
    const latRad = CesiumMath.toRadians(site.latitude)
    const dLatDeg = -(horizDist * Math.cos(headingRad)) / 111_320
    const dLonDeg = -(horizDist * Math.sin(headingRad)) / (111_320 * Math.max(0.2, Math.cos(latRad)))
    viewer.camera.setView({
      destination: Cartesian3.fromDegrees(site.longitude + dLonDeg, site.latitude + dLatDeg, groundElevation + aglAltitude),
      orientation: {
        heading: headingRad,
        pitch: pitchRad,
        roll: 0,
      },
    })
  }

  function fit() {
    userInteracted = false
    if (options.viewMode === 'reservoir' && options.initialSite) {
      void frameSite(options.initialSite, true)
      return
    }
    focusedSite = undefined
    viewer.camera.setView({
      destination: BASIN_EXTENT,
    })
  }

  try {
    // Load only the compact basin boundary upfront; lazy-load heavy river/endorheic layers on toggle.
    const bRes = await fetch(resolveAssetUrl('basin-data/basin.geojson'), { signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    signal.throwIfAborted()

    if (bRes) {
      boundaryDs = await GeoJsonDataSource.load(bRes, {
        clampToGround: true,
        fill: Color.fromCssColorString('#23b4e5').withAlpha(0.08),
        strokeWidth: 0,
      })
      signal.throwIfAborted()
      for (const e of boundaryDs.entities.values) {
        if (e.polygon) e.polygon.outline = new ConstantProperty(false)
      }
      await viewer.dataSources.add(boundaryDs)
      addPolygonRingsAsGroundPolylines(viewer, bRes, Color.fromCssColorString('#7fe8ff'), 2.2, boundaryOutlineEntities)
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
          heightReference: HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Infinity,
        },
        rectangle: rectangle
          ? {
              coordinates: rectangle,
              material: EXTENT_COLOR.withAlpha(0.26),
              classificationType: ClassificationType.TERRAIN,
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
          pixelOffset: new Cartesian2(0, -22),
          heightReference: HeightReference.CLAMP_TO_GROUND,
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
          clampToGround: true,
          width: 2.5,
          material: new PolylineDashMaterialProperty({ color: POINT_COLOR.withAlpha(0.85), dashLength: 12 }),
        },
      })
    }

    applyBasemap(currentBasemapId)
    fit()
    viewer.resize()
    if (wantTerrain) void attachWorldTerrain()
    if (wantRivers) void ensureRiversLoaded()
    if (wantEndorheic) void ensureEndorheicLoaded()
  } catch (error) {
    disposed = true
    viewer.canvas.removeEventListener('pointerdown', markUserInteracted)
    viewer.canvas.removeEventListener('wheel', markUserInteracted)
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
          entity.rectangle.material = new ColorMaterialProperty(EXTENT_COLOR.withAlpha(active ? 0.42 : 0.26))
        }
        if (label.label) {
          label.label.fillColor = new ConstantProperty(
            active ? Color.fromCssColorString('#fff0c7') : Color.fromCssColorString('#d4f2ff'),
          )
        }
      }
    },
    focus(site: BasinMarker) {
      userInteracted = false
      void frameSite(site, options.viewMode === 'reservoir')
    },
    fit,
    zoom(delta: 1 | -1) {
      const height = Math.max(50, viewer.camera.positionCartographic.height)
      const step = height * 0.34
      if (delta > 0) viewer.camera.zoomIn(step)
      else viewer.camera.zoomOut(step)
    },
    showNetwork(show: boolean) {
      wantRivers = show
      if (show && !riversDs) {
        void ensureRiversLoaded()
      } else if (riversDs) {
        riversDs.show = show
      }
    },
    showEnclosed(show: boolean) {
      wantEndorheic = show
      if (show && !endorheicDs) {
        void ensureEndorheicLoaded()
      } else if (endorheicDs) {
        endorheicDs.show = show
      }
    },
    setBasemap: applyBasemap,
    setTerrainEnabled,
    retryImagery() {
      applyBasemap(currentBasemapId)
    },
    setVisible(visible: boolean) {
      if (disposed || viewer.isDestroyed()) return
      viewer.useDefaultRenderLoop = visible
    },
    dispose() {
      if (disposed) return
      disposed = true
      viewer.canvas.removeEventListener('pointerdown', markUserInteracted)
      viewer.canvas.removeEventListener('wheel', markUserInteracted)
      removeSelectionListener()
      if (!viewer.isDestroyed()) viewer.destroy()
    },
  }
}
