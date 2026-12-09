import type { DamCamera } from '@/engines/three/virtualDam'
import type { DamPart } from '@/engines/three/virtualDamParts'
import type { RealCameraPoint, RealMonitorChannel } from '@/data/basinCatalog'
import { resolveAssetUrl } from '@/config/assetBase'

export interface SceneManifestEntry {
  readonly siteId: string
  readonly name: string
  readonly bundleLayout: 'self-contained'
  readonly version: number
  readonly contentVersion?: string
  readonly metaUrl: string
  readonly modelUrl: string
  readonly dracoCompressed?: boolean
  readonly gateCount: number
  readonly status: string
}

export interface ScenesManifestDocument {
  readonly schemaVersion: string
  readonly updatedAt: string
  readonly sharedAssets: {
    readonly terrainPbrRoot: string
    readonly basinDataRoot: string
    readonly dracoDecoderRoot?: string
  }
  readonly scenes: readonly SceneManifestEntry[]
}

export interface RealSceneSiteDescriptor {
  readonly siteId: string
  readonly displayName: string
  readonly shortBadge: string
  readonly metaUrl: string
  readonly loadingLabel: string
  readonly terrainNoticeSummary: string
  readonly gateCount: number
  readonly defaultSimLevelM: number
  readonly simLevelMinM: number
  readonly simLevelMaxM: number
  readonly fallbackParts: readonly DamPart[]
  readonly partCameraView: Readonly<Record<string, DamCamera>>
  readonly cameras: readonly RealCameraPoint[]
  readonly monitoringChannels: readonly RealMonitorChannel[]
}

export const jiudianxiaDemParts: readonly DamPart[] = [
  { id: 'dam-crest', name: '混凝土面板堆石坝顶', category: '挡水枢纽', description: '九甸峡主坝坝顶（有效长 232 m、宽 11 m，设计高程 2206.5 m），全断面嵌合两岸真实岩体并衔接左岸库边步道。' },
  { id: 'wave-wall', name: '上游防浪墙', category: '挡水结构', description: '沿全坝顶上游缘通长布置的 3.5 m 高 L 型白色混凝土防浪墙（墙顶高程 2210.0 m）。' },
  { id: 'upstream-face', name: '上游混凝土防渗面板', category: '防渗结构', description: '1:1.4 坡比钢筋混凝土分缝防渗面板，全断面跨谷下伸至趾板。' },
  { id: 'rockfill-slope', name: '下游堆石坝壳', category: '挡水结构', description: '1:1.5 综合坡比浅灰黄灰岩堆石坝体，与两岸真实陡峻岩壁自然嵌接。' },
  { id: 'z-berm-road', name: '下游之字形检修马道', category: '巡检交通', description: '四折之字形混凝土检修马道与坝脚环形平台，附设坝面水平排水监测条带与右坝肩格构梁护坡。' },
  { id: 'spillway-tunnels', name: '左岸泄洪与放空洞出口', category: '泄洪设施', description: '嵌入左岸陡峻灰岩山体的双孔拱形泄洪洞出口及底层放空排沙底孔（支持独立启闭与挑流泄水演示）。' },
  { id: 'stilling-basin', name: '下游消能海漫与尾水池', category: '消能结构', description: '承接左岸泄洪洞下泄挑流水舌与右岸发电尾水，平稳汇入洮河峡谷河道。' },
  { id: 'powerhouse', name: '右岸 300 MW 发电厂房', category: '发电设施', description: '右岸下游地面厂房：白色主厂房与蓝白竖条女儿墙、蓝色尾水门机、6 孔尾水墩、米黄副厂房及背坡格构梁护坡。' },
  { id: 'intake-yintao', name: '右岸引洮取水塔群', category: '取水设施', description: '库区右岸水中多墩式引洮总干渠取水塔与配套进水塔，配备蓝白竖条饰带、橙色门机与连接岸边公路的检修栈桥。' },
  { id: 'intake-tower', name: '右岸发电进水塔与库岸公路', category: '取水设施', description: '紧邻右坝肩的发电及泄洪进水塔与沿右岸岩壁蜿蜒的库区交通公路。' },
  { id: 'service-house', name: '右坝肩管理调度楼', category: '附属建筑', description: '位于右坝肩台地的枢纽值守与工程管理建筑。' },
  { id: 'river-gauge', name: '下游水文监测站', category: '监测设施', description: '布置于下游左岸河边的水文观测房与水位尺（演示构件）。' },
  { id: 'gate-1', name: '1 号泄洪洞出口闸门', category: '启闭设备', description: '左岸 1 号高孔泄洪洞出口钢闸门，支持独立启闭与挑流喷射演示。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号泄洪洞出口闸门', category: '启闭设备', description: '左岸 2 号高孔泄洪洞出口钢闸门，支持独立启闭与挑流喷射演示。', gateIndex: 1 },
  { id: 'gate-3', name: '放空排沙底孔闸门', category: '启闭设备', description: '左岸下层放空排沙底孔出口闸门，开启后沿底槽高速泄流汇入尾水。', gateIndex: 2 },
]

export const haidianxiaDemParts: readonly DamPart[] = [
  { id: 'gravity-dam', name: '碾压混凝土非溢流坝段', category: '挡水枢纽', description: '海甸峡闸坝结合枢纽的右岸碾压混凝土（RCC）非溢流重力坝段与左岸挡水坝段（坝顶总长 316 m、最大坝高 46 m、坝顶高程 2004.0 m），右端衔接西南盘山进场路，下游坝脚茂林环绕。' },
  { id: 'dam-crest', name: '坝顶交通桥与防浪墙', category: '巡检交通', description: '贯通 316 m 坝顶的 2004.0 m 高程交通平台、上游防浪墙、照明路灯及门式启闭机轨道。' },
  { id: 'sluice-spillway', name: '3 孔泄洪冲沙闸与朱红门机', category: '泄洪设施', description: '紧邻左岸引水进水口布置的 3 孔低底孔泄洪冲沙闸（1–3 号闸门，正面引水、侧向排沙），配宽大平顶检修平台、胸墙窗带及标志性朱红橙色坝顶门式启闭机。' },
  { id: 'overflow-spillway', name: '2 孔溢流表孔坝段', category: '泄洪设施', description: '布置于中隔墙右侧（西南侧）的 2 孔表孔溢流坝（4–5 号闸门），顶设双联深灰启闭室，经光滑实用堰泄入西南短槽消力池。' },
  { id: 'stilling-basin', name: 'L 形错台双槽消力池与消力墩', category: '消能结构', description: '由长中隔墙分隔的非对称错台双槽消力池：东北冲沙池更长更深并设 4 座 T 形尾槛齿墩，西南溢流池短约 26 m；两池下游均布 3 排交错防冲消力墩及左岸斜向护岸路。' },
  { id: 'diversion-intake', name: '左岸发电引水进水口', category: '取水设施', description: '垂直坝轴沿上游左岸布置的引水隧洞进水口，设多墩拦污栅、金橙色进水口门式启闭机、3 层白色启闭机楼、方格树池庭院及值守控制小屋。' },
  { id: 'surge-shaft', name: '石家山引水调压井', category: '引水系统', description: '位于石家山山脊的直径 28 m 圆形钢筋混凝土调压井（红褐圆顶），用于平衡长引水隧洞水击压力波动。' },
  { id: 'powerhouse', name: '锁林 60 MW 发电厂房', category: '发电设施', description: '位于大坝东北约 1.19 km 锁林河湾的地面发电厂房（3×20 MW），含 72 m 钴蓝坡顶主厂房、西侧紧贴平顶副厂房、短阔 3 机喇叭尾水湾与 215 m 连续弯月形混凝土大护坡。' },
  { id: 'switchyard', name: '110 kV 室外升压站', category: '变电设施', description: '紧邻副厂房西南侧下台地的 110 kV 室外升压站，含 3 台主变压器、3 排门型出线构架与西坡高压输电铁塔。' },
  { id: 'service-house', name: '锁林厂区管理调度楼', category: '附属建筑', description: '矗立于厂后大护坡上台地的正东西向四层白色运行管理楼及北侧蓝色室外运动场。' },
  { id: 'gate-1', name: '1 号泄洪冲沙闸门', category: '启闭设备', description: '东北左孔 1 号泄洪冲沙钢闸门，紧邻左岸引水口侧向排沙，支持独立启闭演示。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号泄洪冲沙闸门', category: '启闭设备', description: '中左孔 2 号泄洪冲沙钢闸门，开启后经冲沙底孔泄入东北长槽消力池。', gateIndex: 1 },
  { id: 'gate-3', name: '3 号泄洪冲沙闸门', category: '启闭设备', description: '中孔 3 号泄洪冲沙钢闸门，开启后经冲沙底孔泄入东北长槽消力池。', gateIndex: 2 },
  { id: 'gate-4', name: '4 号溢流表孔闸门', category: '启闭设备', description: '中右孔 4 号溢流表孔钢闸门，开启后沿实用堰泄入西南短槽消力池。', gateIndex: 3 },
  { id: 'gate-5', name: '5 号溢流表孔闸门', category: '启闭设备', description: '右孔 5 号溢流表孔钢闸门，开启后沿实用堰泄入西南短槽消力池。', gateIndex: 4 },
]

export const REAL_SCENE_REGISTRY: Readonly<Record<string, RealSceneSiteDescriptor>> = {
  jiudianxia: {
    siteId: 'jiudianxia',
    displayName: '九甸峡水库',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/jiudianxia/scene.meta.json',
    loadingLabel: '正在加载九甸峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'FABDEM v1-2 + Sentinel-2 10 m · 面板堆石坝 · 左岸泄洪洞 · 引洮取水塔与 300 MW 厂房',
    gateCount: 3,
    defaultSimLevelM: 2202.0,
    simLevelMinM: 2145.0,
    simLevelMaxM: 2206.0,
    fallbackParts: jiudianxiaDemParts,
    partCameraView: {
      'spillway-tunnels': 'river',
      'stilling-basin': 'river',
      powerhouse: 'river',
      'river-gauge': 'river',
      'intake-yintao': 'reservoir',
      'intake-tower': 'reservoir',
      'upstream-face': 'reservoir',
    },
    cameras: [
      {
        id: 'jdx-cam-crest',
        name: '坝顶公路与下游坡 #01',
        group: 'dam',
        groupLabel: '大坝枢纽',
        status: 'unknown',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'dam',
        partId: 'dam-crest',
        note: '面板堆石坝 2206 m 坝顶及下游检修路',
      },
      {
        id: 'jdx-cam-tunnels',
        name: '左岸泄洪洞出口 #02',
        group: 'spillway',
        groupLabel: '泄洪洞群',
        status: 'offline',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'river',
        partId: 'spillway-tunnels',
        note: '左岸三孔泄洪与放空洞出口及消能河段',
      },
      {
        id: 'jdx-cam-intake',
        name: '右岸引洮取水塔 #03',
        group: 'intake',
        groupLabel: '引水库区',
        status: 'unknown',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'reservoir',
        partId: 'intake-yintao',
        note: '库区右岸引洮及发电取水塔群',
      },
      {
        id: 'jdx-cam-powerhouse',
        name: '300 MW 厂房尾水 #04',
        group: 'powerhouse',
        groupLabel: '发电厂房',
        status: 'offline',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'river',
        partId: 'powerhouse',
        note: '右岸地面发电厂房尾水及下游河道',
      },
    ],
    monitoringChannels: [
      { id: 'jiudianxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'dam-crest' },
      { id: 'jiudianxia-ch-inflow', name: '入库断面流量计', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'intake-yintao' },
      { id: 'jiudianxia-ch-outflow', name: '泄洪与尾水出流', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'spillway-tunnels' },
      { id: 'jiudianxia-ch-seepage', name: '坝体渗流与变形', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'rockfill-slope' },
      { id: 'jiudianxia-ch-power', name: '300 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse' },
    ],
  },
  haidianxia: {
    siteId: 'haidianxia',
    displayName: '海甸峡水电站',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/haidianxia/scene.meta.json',
    loadingLabel: '正在加载海甸峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'FABDEM v1-2 + Sentinel-2 10 m · 316 m 碾压混凝土闸坝 · 左3冲沙闸/右2溢流坝 · 错台消力池与锁林 60 MW 厂房',
    gateCount: 5,
    defaultSimLevelM: 2002.0,
    simLevelMinM: 1986.0,
    simLevelMaxM: 2004.0,
    fallbackParts: haidianxiaDemParts,
    partCameraView: {
      'stilling-basin': 'dam',
      'sluice-spillway': 'dam',
      'overflow-spillway': 'dam',
      'diversion-intake': 'reservoir',
      'surge-shaft': 'river',
      powerhouse: 'river',
      switchyard: 'river',
      'service-house': 'river',
    },
    cameras: [
      {
        id: 'hdx-cam-spillway',
        name: '五孔闸坝与错台消力池 #01',
        group: 'spillway',
        groupLabel: '泄洪闸坝',
        status: 'unknown',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'dam',
        partId: 'sluice-spillway',
        note: '316 m RCC 闸坝、左 3 孔冲沙闸 + 右 2 孔溢流坝与 L 形错台消力池',
      },
      {
        id: 'hdx-cam-intake',
        name: '左岸引水进水口门机 #02',
        group: 'intake',
        groupLabel: '引水进水口',
        status: 'offline',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'reservoir',
        partId: 'diversion-intake',
        note: '左坝肩上游发电引水进水口、金橙色门式启闭机与 3 层白色控制楼',
      },
      {
        id: 'hdx-cam-powerhouse',
        name: '锁林 60 MW 厂房尾水 #03',
        group: 'powerhouse',
        groupLabel: '锁林厂区',
        status: 'unknown',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'river',
        partId: 'powerhouse',
        note: '锁林河湾钴蓝顶主厂房、215 m 大护坡、尾水湾与洮河汇流段',
      },
      {
        id: 'hdx-cam-switchyard',
        name: '110 kV 升压站与管理区 #04',
        group: 'dam',
        groupLabel: '变电厂区',
        status: 'offline',
        statusLabel: '未接入',
        resolutionLabel: '待接入',
        cameraView: 'river',
        partId: 'switchyard',
        note: '锁林厂区 110 kV 室外升压站、高压出线塔及上台地管理调度楼',
      },
    ],
    monitoringChannels: [
      { id: 'haidianxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'dam-crest' },
      { id: 'haidianxia-ch-intake', name: '左岸引水隧洞流量', category: '引水调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'diversion-intake' },
      { id: 'haidianxia-ch-spillway', name: '五孔泄洪冲沙流量', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'sluice-spillway' },
      { id: 'haidianxia-ch-seepage', name: 'RCC 坝扬压力与位移', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'gravity-dam' },
      { id: 'haidianxia-ch-power', name: '60 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse' },
    ],
  },
}

export function getRealSceneDescriptor(siteId: string): RealSceneSiteDescriptor | undefined {
  return REAL_SCENE_REGISTRY[siteId]
}

export function getRealSceneSiteIds(): string[] {
  return Object.keys(REAL_SCENE_REGISTRY)
}

/**
 * Loads the runtime spatial scenes manifest (or a future backend catalog endpoint
 * returning the same schema) without coupling views or Three.js engines to storage.
 */
export async function loadScenesManifest(
  signal?: AbortSignal,
  endpointUrl?: string,
): Promise<ScenesManifestDocument | null> {
  try {
    const url = endpointUrl ?? resolveAssetUrl('scenes/manifest.json')
    const res = await fetch(url, { signal })
    if (!res.ok) return null
    return (await res.json()) as ScenesManifestDocument
  } catch {
    return null
  }
}
