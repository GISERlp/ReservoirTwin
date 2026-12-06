import { taoheFacilities, type TaoheFacility } from '@/data/taoheFacilities'
import type { BasinMarker } from '@/engines/openlayers/upperYellowMap'
import type { DamCamera } from '@/engines/three/virtualDam'

export interface BasinFacility extends BasinMarker {
  kind?: string
  river?: string
  sourceUrl?: string
  sourceId?: string
  note?: string
  region?: string
  gdwId?: number
  taoheDetail?: TaoheFacility
}

export interface BasinCatalogInfo {
  name?: string
  scope?: string
  source?: string
  subbasinCount: number
  displayReachCount: number
  gdwBarrierCount: number
  note: string
}

export interface BasinSourceLink {
  id: string
  name: string
  url: string
  license?: string
}

export interface BasinCatalogData {
  facilities: BasinFacility[]
  basin?: BasinCatalogInfo
  sources: BasinSourceLink[]
}

export interface RealCameraPoint {
  id: string
  name: string
  group: 'dam' | 'spillway' | 'intake' | 'powerhouse' | 'reservoir'
  groupLabel: string
  status: 'unknown' | 'offline' | 'demo'
  statusLabel: string
  resolutionLabel: string
  cameraView: DamCamera
  partId?: string
  note: string
}

export interface RealMonitorChannel {
  id: string
  name: string
  category: string
  readingLabel: string
  unit: string
  status: 'unknown' | 'offline'
  statusLabel: string
  partId?: string
}

/**
 * Known real engineering facility IDs bundled in public/basin-data/catalog.json.
 * Used synchronously by ReservoirEntry to route real catalog IDs to the unified
 * Route A workspace while preserving P2 demo-* and invalid-ID guardrails.
 */
export const REAL_FACILITY_IDS = new Set<string>([
  'jiudianxia',
  'haidianxia',
  'longyangxia',
  'laxiwa',
  'lijiaxia',
  'gongboxia',
  'jishixia',
  'liujiaxia',
  'yanguoxia',
  'bapanxia',
  'daxia',
  'qingtongxia',
  'sanshenggong',
  'nina',
  'maerdang',
  'nazixia',
  'shitouxia',
  'heiquan',
  'changshantou',
  'shixiakou',
  'sikousi',
  'shenjiahe',
  'dananchuan',
])

const taoheById = new Map(taoheFacilities.map((item) => [item.id, item]))

export function isRealFacilityId(id: string): boolean {
  return REAL_FACILITY_IDS.has(id)
}

export async function fetchBasinCatalog(signal?: AbortSignal): Promise<BasinCatalogData> {
  const response = await fetch(import.meta.env.BASE_URL + 'basin-data/catalog.json', { signal })
  if (!response.ok) throw new Error('Catalog unavailable')
  const raw = (await response.json()) as {
    facilities?: BasinFacility[]
    basin?: BasinCatalogInfo
    sources?: BasinSourceLink[]
  }
  if (!raw.facilities?.length) throw new Error('Empty catalog')
  const facilities = raw.facilities
    .filter(
      (s) =>
        typeof s.id === 'string' &&
        typeof s.name === 'string' &&
        Number.isFinite(s.longitude) &&
        Number.isFinite(s.latitude),
    )
    .map((site) => ({
      ...site,
      taoheDetail: taoheById.get(site.id),
    }))
  if (!facilities.length) throw new Error('No mapped facilities')
  const sources = (raw.sources ?? []).filter((s) => typeof s.url === 'string' && s.url.startsWith('https://'))
  return {
    facilities,
    basin: raw.basin,
    sources,
  }
}

/**
 * Honest read-only camera placeholder directory per real reservoir.
 * Strictly zero AI recognition, zero PTZ controls, and zero fabricated live video streams.
 */
export function getRealReservoirCameras(facility: BasinFacility): readonly RealCameraPoint[] {
  if (facility.id === 'jiudianxia') {
    return [
      {
        id: 'jdx-cam-crest',
        name: '坝顶公路与下游坡视角 #01',
        group: 'dam',
        groupLabel: '大坝枢纽',
        status: 'demo',
        statusLabel: '只读占位',
        resolutionLabel: '流地址待接入',
        cameraView: 'dam',
        partId: 'dam-crest',
        note: '对应九甸峡面板堆石坝 2206 m 坝顶及之字形下游检修路（占位点位，未接入实时流）',
      },
      {
        id: 'jdx-cam-tunnels',
        name: '左岸泄洪与放空洞出口 #02',
        group: 'spillway',
        groupLabel: '泄洪洞群',
        status: 'offline',
        statusLabel: '未接入流',
        resolutionLabel: '流地址待接入',
        cameraView: 'river',
        partId: 'spillway-tunnels',
        note: '对应左岸悬崖三孔泄洪/放空洞出口与下游消能河段（占位点位，无云台控制）',
      },
      {
        id: 'jdx-cam-intake',
        name: '右岸引洮与发电取水塔 #03',
        group: 'intake',
        groupLabel: '引水库区',
        status: 'unknown',
        statusLabel: '通道未知',
        resolutionLabel: '流地址待接入',
        cameraView: 'reservoir',
        partId: 'intake-yintao',
        note: '对应库区右岸三塔群引洮/发电进水口与门机平台（占位点位，仅只读框）',
      },
      {
        id: 'jdx-cam-powerhouse',
        name: '右岸 300 MW 发电厂房尾水 #04',
        group: 'powerhouse',
        groupLabel: '发电厂房',
        status: 'offline',
        statusLabel: '未接入流',
        resolutionLabel: '流地址待接入',
        cameraView: 'river',
        partId: 'powerhouse',
        note: '对应右岸地面厂房尾水闸墩与河道出口（占位点位，未接入实时流）',
      },
    ]
  }
  const prefix = facility.id
  return [
    {
      id: `${prefix}-cam-01`,
      name: `${facility.name} · 坝顶枢纽视角 #01`,
      group: 'dam',
      groupLabel: '大坝枢纽',
      status: 'demo',
      statusLabel: '只读占位',
      resolutionLabel: '流地址待接入',
      cameraView: 'dam',
      note: '工程枢纽总览只读占位点位（未接入实时视频流）',
    },
    {
      id: `${prefix}-cam-02`,
      name: `${facility.name} · 泄洪通道视角 #02`,
      group: 'spillway',
      groupLabel: '泄洪设施',
      status: 'offline',
      statusLabel: '未接入流',
      resolutionLabel: '流地址待接入',
      cameraView: 'river',
      note: '泄洪闸与下游消能段只读占位点位（无云台/AI）',
    },
    {
      id: `${prefix}-cam-03`,
      name: `${facility.name} · 坝前库区视角 #03`,
      group: 'reservoir',
      groupLabel: '坝前库区',
      status: 'unknown',
      statusLabel: '通道未知',
      resolutionLabel: '流地址待接入',
      cameraView: 'reservoir',
      note: '坝前水域与岸坡只读占位点位（流地址待接入）',
    },
    {
      id: `${prefix}-cam-04`,
      name: `${facility.name} · 下游河道视角 #04`,
      group: 'powerhouse',
      groupLabel: '下游河道',
      status: 'offline',
      statusLabel: '未接入流',
      resolutionLabel: '流地址待接入',
      cameraView: 'river',
      note: '下游尾水与河道断面只读占位点位（未接入实时流）',
    },
  ]
}

/**
 * Honest monitoring channel skeletons (strictly missing / pending integration, zero fake telemetry).
 */
export function getRealReservoirMonitoringChannels(facility: BasinFacility): readonly RealMonitorChannel[] {
  const isJdx = facility.id === 'jiudianxia'
  return [
    {
      id: `${facility.id}-ch-level`,
      name: '坝前库水位站',
      category: '水情测报',
      readingLabel: '— / 待接入',
      unit: 'm',
      status: 'unknown',
      statusLabel: '待接入',
      partId: isJdx ? 'dam-crest' : 'intake-tower',
    },
    {
      id: `${facility.id}-ch-inflow`,
      name: '入库断面流量计',
      category: '水情测报',
      readingLabel: '— / 待接入',
      unit: 'm³/s',
      status: 'unknown',
      statusLabel: '待接入',
      partId: isJdx ? 'intake-yintao' : 'intake-tower',
    },
    {
      id: `${facility.id}-ch-outflow`,
      name: isJdx ? '左岸泄洪与尾水出流' : '出库断面流量计',
      category: '泄洪调度',
      readingLabel: '— / 待接入',
      unit: 'm³/s',
      status: 'unknown',
      statusLabel: '待接入',
      partId: isJdx ? 'spillway-tunnels' : 'river-gauge',
    },
    {
      id: `${facility.id}-ch-seepage`,
      name: isJdx ? '面板堆石坝渗流与变形' : '大坝安全监测通道',
      category: '大坝安全',
      readingLabel: '— / 待接入',
      unit: 'mm',
      status: 'offline',
      statusLabel: '未连接',
      partId: isJdx ? 'rockfill-slope' : 'dam-crest',
    },
    {
      id: `${facility.id}-ch-power`,
      name: isJdx ? '300 MW 发电厂房工况' : '电站机组遥测通道',
      category: '机电工况',
      readingLabel: '— / 待接入',
      unit: 'MW',
      status: 'offline',
      statusLabel: '未连接',
      partId: isJdx ? 'powerhouse' : 'service-house',
    },
  ]
}
