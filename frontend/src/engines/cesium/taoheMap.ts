import {
  buildModuleUrl, Cartesian2, Cartesian3, Color, ColorMaterialProperty, ConstantProperty, Credit, ImageryLayer, Rectangle,
  PolylineDashMaterialProperty, TileMapServiceImageryProvider, Viewer, type Entity,
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import type { TaoheFacility } from '@/data/taoheFacilities'

const pointColor = Color.fromCssColorString('#54e2ff')
const extentColor = Color.fromCssColorString('#ffc46b')
const overview = Rectangle.fromDegrees(103.64, 34.86, 103.96, 35.19)

export async function createTaoheMap(
  container: HTMLElement,
  facilities: readonly TaoheFacility[],
  onSelect: (id: string) => void,
  signal: AbortSignal,
) {
  const provider = await TileMapServiceImageryProvider.fromUrl(
    buildModuleUrl('Assets/Textures/NaturalEarthII'),
    { credit: new Credit('Natural Earth II', true) },
  )
  signal.throwIfAborted()
  const viewer = new Viewer(container, {
    baseLayer: new ImageryLayer(provider, { brightness: 0.66, saturation: 0.8 }),
    baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false,
    navigationHelpButton: false, animation: false, timeline: false, fullscreenButton: false,
    infoBox: false, selectionIndicator: false, shouldAnimate: false,
    requestRenderMode: true, maximumRenderTimeChange: Infinity,
    skyBox: false, skyAtmosphere: false,
  })
  const entries = new Map<string, { entity: Entity; label: Entity; facility: TaoheFacility }>()

  function reset() {
    viewer.camera.setView({ destination: overview })
    viewer.scene.requestRender()
  }

  try {
    for (const facility of facilities) {
      const { geometry } = facility
      const tint = geometry.kind === 'point' ? pointColor : extentColor
      const rectangle = geometry.kind === 'extent' ? Rectangle.fromDegrees(...geometry.bounds) : undefined
      const center = geometry.kind === 'point' ? Cartesian3.fromDegrees(...geometry.position) :
        Cartesian3.fromDegrees(
          (geometry.bounds[0] + geometry.bounds[2]) / 2,
          (geometry.bounds[1] + geometry.bounds[3]) / 2,
        )
      const entity = viewer.entities.add({
        id: facility.id,
        position: center,
        point: geometry.kind === 'point' ? { pixelSize: 12, color: tint, outlineColor: Color.BLACK, outlineWidth: 2 } : undefined,
        rectangle: rectangle ? {
          coordinates: rectangle, material: tint.withAlpha(0.19), outline: true, outlineColor: tint, height: 0,
        } : undefined,
      })
      const label = viewer.entities.add({
        id: `${facility.id}:label`,
        position: center,
        label: {
          text: geometry.kind === 'extent' ? `${facility.name} · 坐标范围` : facility.name,
          font: '600 15px "Microsoft YaHei", sans-serif',
          fillColor: tint,
          showBackground: true,
          backgroundColor: Color.fromCssColorString('#0b1829').withAlpha(0.94),
          backgroundPadding: new Cartesian2(10, 7),
          pixelOffset: new Cartesian2(0, geometry.kind === 'extent' ? 0 : -26),
          disableDepthTestDistance: Infinity,
        },
      })
      entries.set(facility.id, { entity, label, facility })
    }
    const upstream = entries.get('jiudianxia')?.entity.position?.getValue(viewer.clock.currentTime)
    const downstreamRange = entries.get('haidianxia')?.entity.position?.getValue(viewer.clock.currentTime)
    if (upstream && downstreamRange) {
      viewer.entities.add({
        id: 'taohe-reference-relation',
        polyline: {
          positions: [upstream, downstreamRange],
          clampToGround: true,
          width: 3,
          material: new PolylineDashMaterialProperty({ color: pointColor.withAlpha(0.85), dashLength: 14 }),
        },
      })
    }
    reset()
    viewer.resize()
    viewer.render()
  } catch (error) {
    viewer.destroy()
    throw error
  }

  const removeSelectionListener = viewer.selectedEntityChanged.addEventListener((selected) => {
    if (!selected) return
    const id = selected.id.replace(/:label$/, '')
    if (entries.has(id)) onSelect(id)
  })

  return {
    reset,
    select(id: string) {
      for (const [key, { entity, label, facility }] of entries) {
        const active = key === id
        if (entity.point) entity.point.pixelSize = new ConstantProperty(active ? 17 : 12)
        if (entity.rectangle) entity.rectangle.material = new ColorMaterialProperty(extentColor.withAlpha(active ? 0.35 : 0.19))
        if (label.label) {
          label.label.fillColor = new ConstantProperty(active ? Color.WHITE : facility.geometry.kind === 'point' ? pointColor : extentColor)
        }
      }
      viewer.scene.requestRender()
    },
    focus(id: string) {
      const geometry = entries.get(id)?.facility.geometry
      if (!geometry) return
      const destination = geometry.kind === 'point'
        ? Cartesian3.fromDegrees(...geometry.position, 15_000)
        : Rectangle.fromDegrees(...geometry.bounds)
      viewer.camera.setView({ destination })
      viewer.scene.requestRender()
    },
    zoom(direction: 'in' | 'out') {
      const distance = viewer.camera.positionCartographic.height * 0.24
      if (direction === 'in') viewer.camera.zoomIn(distance)
      else viewer.camera.zoomOut(distance)
      viewer.scene.requestRender()
    },
    setVisible(visible: boolean) {
      viewer.useDefaultRenderLoop = visible
      if (visible) viewer.scene.requestRender()
    },
    dispose() {
      removeSelectionListener()
      viewer.destroy()
    },
  }
}
