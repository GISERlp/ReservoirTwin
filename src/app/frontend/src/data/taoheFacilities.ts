type Position = readonly [longitude: number, latitude: number]
type Bounds = readonly [west: number, south: number, east: number, north: number]

export interface TaoheFacility {
  id: string
  name: string
  location: string
  geometry: { kind: 'point'; position: Position } | { kind: 'extent'; bounds: Bounds }
  coordinateLabel: string
  specifications: readonly { label: string; value: string }[]
  relations: readonly string[]
}

function degrees(degree: number, minute: number, second = 0) {
  return degree + minute / 60 + second / 3600
}

// User-provided project brief dated 2026-12-02. Coordinate and height datums are pending confirmation.
export const taoheFacilities: readonly TaoheFacility[] = [
  {
    id: 'jiudianxia',
    name: '九甸峡水库',
    location: '甘肃省甘南藏族自治州卓尼县、临潭县交界处，洮河中游九甸峡峡口',
    geometry: { kind: 'point', position: [degrees(103, 50, 2), degrees(34, 55, 28)] },
    coordinateLabel: '103°50′02″ E，34°55′28″ N',
    specifications: [
      { label: '总库容', value: '9.43 亿 m³' },
      { label: '正常蓄水位', value: '2202.0 m' },
      { label: '正常蓄水位对应库容', value: '8.647 亿 m³' },
    ],
    relations: ['上游古城水电站 58 km', '下游莲麓水电站 5.5 km', '下游临洮县城 87 km', '距兰州市 190 km'],
  },
  {
    id: 'haidianxia',
    name: '海甸峡水电站',
    location: '甘肃省定西市临洮县南屏镇锁林村',
    geometry: {
      kind: 'extent',
      bounds: [degrees(103, 45), degrees(35, 5), degrees(103, 52), degrees(35, 6, 50)],
    },
    coordinateLabel: '103°45′–103°52′ E，35°05′00″–35°06′50″ N',
    specifications: [
      { label: '总装机容量', value: '60 MW（3×20 MW）' },
      { label: '坝顶长 / 最大坝高', value: '316 m / 46 m' },
      { label: '正常蓄水位', value: '2002.0 m' },
      { label: '水库总库容', value: '1741 万 m³' },
      { label: '控制流域面积', value: '18,828 km²' },
      { label: '调节方式', value: '日调节' },
      { label: '工程规模', value: '中型水库' },
    ],
    relations: ['上游九甸峡水电站约 26 km', '距吉利水电站 15.3 km', '下游三甲水电站约 8 km'],
  },
]
