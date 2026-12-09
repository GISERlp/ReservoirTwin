export type BasemapId = 'esri-sat' | 's2' | 'topo' | 'dark'

export interface BasemapSpec {
  readonly id: BasemapId
  readonly label: string
  readonly url: string
  readonly maxNativeZoom: number
  readonly credit: string
}

export const BASEMAP_PRESETS: readonly BasemapSpec[] = [
  {
    id: 'esri-sat',
    label: '高清卫星',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 18,
    credit: 'Esri World Imagery',
  },
  {
    id: 's2',
    label: '哨兵影像',
    url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg',
    maxNativeZoom: 13,
    credit: 'EOxCloudless Sentinel-2 2025',
  },
  {
    id: 'topo',
    label: '地形晕渲',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 18,
    credit: 'Esri World Topo',
  },
  {
    id: 'dark',
    label: '暗色底图',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 16,
    credit: 'Esri Dark Gray Canvas',
  },
]

const basemapById = new Map<string, BasemapSpec>(BASEMAP_PRESETS.map((b) => [b.id, b]))

export function getBasemapSpec(id: string | undefined): BasemapSpec {
  return (id && basemapById.get(id)) || BASEMAP_PRESETS[0]
}
