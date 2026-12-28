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
  readonly hasBasinExtension?: boolean
  readonly hasFieldVisualization?: boolean
  readonly hasWatershedChain?: boolean
  readonly bathymetryBadge?: string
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
  { id: 'river-gauge', name: '下游水文监测站', category: '监测设施', description: '布置于下游左岸河边的水文观测房与水位尺建筑。' },
  { id: 'gate-1', name: '1 号泄洪洞出口闸门', category: '启闭设备', description: '左岸 1 号高孔泄洪洞出口钢闸门，支持独立启闭与挑流喷射演示。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号泄洪洞出口闸门', category: '启闭设备', description: '左岸 2 号高孔泄洪洞出口钢闸门，支持独立启闭与挑流喷射演示。', gateIndex: 1 },
  { id: 'gate-3', name: '放空排沙底孔闸门', category: '启闭设备', description: '左岸下层放空排沙底孔出口闸门，开启后沿底槽高速泄流汇入尾水。', gateIndex: 2 },
]

export const haidianxiaDemParts: readonly DamPart[] = [
  { id: 'gravity-dam', name: '碾压混凝土非溢流坝段', category: '挡水枢纽', description: '海甸峡闸坝结合枢纽的右岸碾压混凝土（RCC）非溢流重力坝段与左岸挡水坝段（坝顶总长 316 m、最大坝高 46 m、坝顶高程 2004.0 m），右端衔接西南盘山进场路，下游坝脚茂林环绕。' },
  { id: 'access-road', name: '右岸西南盘山进场公路', category: '巡检交通', description: '衔接海甸峡右岸非溢流坝肩的 250 m 盘山混凝土进场交通路。' },
  { id: 'dam-crest', name: '坝顶交通桥与防浪墙', category: '巡检交通', description: '贯通 316 m 坝顶的 2004.0 m 高程交通平台、上游防浪墙、照明路灯及门式启闭机轨道。' },
  { id: 'sluice-spillway', name: '3 孔泄洪冲沙闸与朱红门机', category: '泄洪设施', description: '紧邻左岸引水进水口布置的 3 孔低底孔泄洪冲沙闸（1–3 号闸门，正面引水、侧向排沙），配宽大平顶检修平台、胸墙窗带及标志性朱红橙色坝顶门式启闭机。' },
  { id: 'overflow-spillway', name: '2 孔溢流表孔坝段', category: '泄洪设施', description: '布置于中隔墙右侧（西南侧）的 2 孔表孔溢流坝（4–5 号闸门），顶设双联深灰启闭室，经光滑实用堰泄入西南短槽消力池。' },
  { id: 'stilling-basin', name: 'L 形错台双槽消力池与消力墩', category: '消能结构', description: '由长中隔墙分隔的非对称错台双槽消力池：东北冲沙池更长更深并设 4 座 T 形尾槛齿墩，西南溢流池短约 26 m；两池下游均布 3 排交错防冲消力墩及左岸斜向护岸路。' },
  { id: 'diversion-intake', name: '左岸发电引水进水口', category: '取水设施', description: '垂直坝轴沿上游左岸布置的引水隧洞进水口，设多墩拦污栅、金橙色进水口门式启闭机、3 层白色启闭机楼、方格树池庭院及值守控制小屋。' },
  { id: 'surge-shaft', name: '石家山引水调压井', category: '引水系统', description: '位于石家山山脊的直径 28 m 圆形钢筋混凝土调压井（红褐圆顶），用于平衡长引水隧洞水击压力波动。' },
  { id: 'powerhouse', name: '锁林 60 MW 发电厂房', category: '发电设施', description: '位于大坝东北约 1.19 km 锁林河湾的地面发电厂房（3×20 MW），含 72 m 钴蓝坡顶主厂房、西侧紧贴平顶副厂房、短阔 3 机喇叭尾水湾与 215 m 连续弯月形混凝土大护坡。' },
  { id: 'switchyard', name: '110 kV 室外升压站', category: '变电设施', description: '紧邻副厂房西南侧下台地的 110 kV 室外升压站，含主变场地与 3 排门型出线构架。' },
  { id: 'hv-towers', name: '110 kV 西坡高压输电铁塔', category: '变电设施', description: '矗立于锁林升压站西侧山坡的两座 110 kV 镀锌钢高压出线铁塔。' },
  { id: 'service-house', name: '锁林厂区管理调度楼', category: '附属建筑', description: '矗立于厂后大护坡上台地的正东西向四层白色运行管理楼及北侧蓝色室外运动场。' },
  { id: 'gate-1', name: '1 号泄洪冲沙闸门', category: '启闭设备', description: '东北左孔 1 号泄洪冲沙钢闸门，紧邻左岸引水口侧向排沙，支持独立启闭演示。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号泄洪冲沙闸门', category: '启闭设备', description: '中左孔 2 号泄洪冲沙钢闸门，开启后经冲沙底孔泄入东北长槽消力池。', gateIndex: 1 },
  { id: 'gate-3', name: '3 号泄洪冲沙闸门', category: '启闭设备', description: '中孔 3 号泄洪冲沙钢闸门，开启后经冲沙底孔泄入东北长槽消力池。', gateIndex: 2 },
  { id: 'gate-4', name: '4 号溢流表孔闸门', category: '启闭设备', description: '中右孔 4 号溢流表孔钢闸门，开启后沿实用堰泄入西南短槽消力池。', gateIndex: 3 },
  { id: 'gate-5', name: '5 号溢流表孔闸门', category: '启闭设备', description: '右孔 5 号溢流表孔钢闸门，开启后沿实用堰泄入西南短槽消力池。', gateIndex: 4 },
]

export const longyangxiaDemParts: readonly DamPart[] = [
  { id: 'dam-arch', name: '178 m 混凝土重力拱坝', category: '挡水枢纽', description: '18 坝段定圆心定半径重力拱坝（上部深灰褐风化带、横向悬臂检修廊道与竖向分缝）。' },
  { id: 'dam-crest', name: '坝顶交通桥与双电梯竖井塔', category: '巡检交通', description: '2610.0 m 弧形坝顶交通桥面、防浪墙及两座对称尖顶电梯竖井塔楼。' },
  { id: 'gravity-blocks', name: '右岸重力墩与副坝', category: '挡水枢纽', description: '右岸重力墩及衔接溢洪道的混凝土重力副坝段。' },
  { id: 'left-gravity-block', name: '左岸重力墩与副坝', category: '挡水枢纽', description: '左岸重力墩与连接左坝肩山体的混凝土重力副坝段。' },
  { id: 'right-spillway', name: '右岸 2 孔泄槽式溢洪道', category: '泄洪设施', description: '右岸高陡泄槽与挑流鼻坎，布置 1–2 号表孔溢洪闸门。' },
  { id: 'left-spillway', name: '左岸挑流槽与贴崖锚固大护坡', category: '泄洪设施', description: '左岸高孔挑流溢洪槽（3 号闸门）及紧贴左岸陡崖的锚固护坡工程。' },
  { id: 'mid-outlets', name: '11/12 号坝段深底孔闸室与泄槽', category: '泄洪设施', description: '拱坝中部深孔泄水与底孔排沙闸室高塔及坝后陡坡泄槽（4–5 号闸门）。' },
  { id: 'powerhouse', name: '坝后 1,280 MW 混合式发电厂房', category: '发电设施', description: '紧靠拱坝下游趾部布置的 4×320 MW 坝后地面主厂房、中控副厂房与尾水孔槽。' },
  { id: 'dam-cranes', name: '主坝坝顶门式启闭机', category: '启闭设备', description: '布置于拱坝坝顶轨道上的大型镂空门式启闭机。' },
  { id: 'spillway-crane', name: '右岸溢洪道门式启闭机', category: '启闭设备', description: '专用于启闭右岸 2 孔表孔泄槽溢洪道检修与工作闸门的门式启闭机。' },
  { id: 'tailrace-crane', name: '厂后尾水门式启闭机', category: '启闭设备', description: '布置于主厂房下游尾水平台、用于启闭 4 台机组尾水闸门的门式启闭机。' },
  { id: 'pylons-gis', name: '厂顶 330 kV 出线构架与母线', category: '变电设施', description: '主厂房顶部 330 kV 钢结构出线门型构架、GIS 铝母线筒与主变防火墙。' },
  { id: 'hv-pylons', name: '两岸 330 kV 高压输电铁塔', category: '变电设施', description: '矗立于左右两岸坝肩山脊的 330 kV 高压跨谷输电终端铁塔。' },
  { id: 'switchyard', name: '下游左岸 330 kV 升压开关站', category: '变电设施', description: '位于下游左岸台地的 330 kV 升压开关站厂房、场地与配套屋面设施。' },
  { id: 'stilling-basin', name: '下游消力池与尾水护岸', category: '消能结构', description: '承接深底孔下泄水流与机组发电尾水的下游左右岸混凝土导墙与护岸。' },
  { id: 'downstream-bridge-near', name: '近坝下游跨河交通桥', category: '下游设施', description: '位于消力池下游侧的厂区内部跨河交通桥梁。' },
  { id: 'downstream-bridge', name: '龙羊峡黄河双塔悬索吊桥', category: '下游设施', description: '跨越黄河峡谷的双塔悬索钢缆公路吊桥。' },
  { id: 'downstream-gallery-road', name: '下游沿崖防落石明洞与护岸公路', category: '巡检交通', description: '沿下游峡谷两岸峭壁修建的防落石明洞与对外交通公路。' },
  { id: 'longyangxia-town', name: '上游龙羊峡镇建筑群', category: '附属建筑', description: '坐落于大坝上游左岸高台地的龙羊峡镇区建筑（与下游开关站独立）。' },
  { id: 'gate-1', name: '1 号右岸泄槽表孔闸门', category: '启闭设备', description: '右岸 1 号表孔钢闸门。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号右岸泄槽表孔闸门', category: '启闭设备', description: '右岸 2 号表孔钢闸门。', gateIndex: 1 },
  { id: 'gate-3', name: '3 号左岸高孔挑流泄洪闸门', category: '启闭设备', description: '左岸高架泄洪槽出口闸门。', gateIndex: 2 },
  { id: 'gate-4', name: '4 号主坝深孔泄水闸门', category: '启闭设备', description: '12 号坝段深孔泄水弧门。', gateIndex: 3 },
  { id: 'gate-5', name: '5 号主坝底孔排沙闸门', category: '启闭设备', description: '11 号坝段底孔排沙弧门。', gateIndex: 4 },
]

export const laxiwaDemParts: readonly DamPart[] = [
  { id: 'dam-arch', name: '250 m 抛物线双曲薄拱坝', category: '挡水枢纽', description: '拉西瓦 250 m 级混凝土双曲拱坝（坝顶高程 2460 m、正常蓄水位 2452 m），含坝身下游面 3 道水平检修马道。' },
  { id: 'spillway-chute', name: '坝顶 3 表孔与 2 深孔挑流闸墩', category: '泄洪设施', description: '拱坝坝顶对称布置的 3 个泄洪表孔闸墩、2 个深孔挑流鼻坎与溢流堰混凝土结构。' },
  { id: 'intake-gates', name: '表深孔 5 孔泄洪弧形闸门', category: '启闭设备', description: '拱坝 3 个表孔与 2 个深孔分层挑流泄洪工作弧形钢闸门。' },
  { id: 'stilling-basin', name: '下游水垫塘与二道坝', category: '消能结构', description: '承接拱坝高水头表深孔挑流空中碰撞消能的水垫塘混凝土护坦、边墙与下游二道坝。' },
  { id: 'dam-crest', name: '坝顶交通桥与钢护栏', category: '巡检交通', description: '贯通 460 m 拱坝坝顶的 2460 m 高程交通桥面、两岸防浪墙与安全钢护栏。' },
  { id: 'dam-cranes', name: '坝顶门式启闭机', category: '启闭设备', description: '沿拱坝坝顶轨道运行的琥珀色门式启闭机（负责坝身表深孔检修门启闭）。' },
  { id: 'intake-tower', name: '右岸引水进水口与控制楼', category: '取水设施', description: '位于右岸库区山体的 4,200 MW 地下厂房引水隧洞进水口混凝土塔体、拦污栅钢构与控制楼。' },
  { id: 'intake-crane', name: '右岸进水口门式启闭机', category: '启闭设备', description: '布置于右岸引水进水口平台上的专用门式启闭机。' },
  { id: 'gis-station', name: '右岸 750 kV 气体绝缘开关站', category: '变电设施', description: '右岸高台地两栋平行布置的 750 kV 室内 GIS 开关站主楼、幕墙玻璃与出线构架。' },
  { id: 'transmission', name: '750 kV 高压出线铁塔', category: '变电设施', description: '矗立于右岸山脊的两座 750 kV 镀锌钢高压输电出线铁塔。' },
  { id: 'sign-wall', name: '左坝肩枢纽标识牌', category: '附属设施', description: '矗立于左坝肩山坡的拉西瓦水电站巨幅标识标语。' },
]

export const liujiaxiaDemParts: readonly DamPart[] = [
  { id: 'dam-gravity', name: '147 m 混凝土重力坝（10 坝段）', category: '挡水枢纽', description: '刘家峡 147 m 高混凝土重力主坝与下游面水平检修廊道。' },
  { id: 'dam-aux-crest', name: '主坝坝顶交通与两岸混凝土副坝', category: '巡检交通', description: '贯通主坝与两岸坝肩的坝顶交通道路及混凝土副坝段。' },
  { id: 'aux-dam-right', name: '右岸远端混凝土副坝', category: '挡水枢纽', description: '衔接右岸黄土心墙堆石副坝的混凝土挡水副坝段。' },
  { id: 'loess-rockfill-aux', name: '右岸 395.25 m 黄土心墙堆石副坝', category: '挡水枢纽', description: '位于右岸垭口的黄土心墙堆石副坝。' },
  { id: 'spillway-3bay', name: '右岸 3 孔溢洪道与泄槽', category: '泄洪设施', description: '右岸 3 孔开敞式溢洪道（1–3 号闸门）、长陡槽与末端挑流鼻坎。' },
  { id: 'left-outlet', name: '左岸泄洪洞出口构筑物', category: '泄洪设施', description: '位于左岸下游河岸的泄洪隧洞出口挑流与消能构筑物。' },
  { id: 'powerhouse-hybrid', name: '坝后主发电厂房', category: '发电设施', description: '紧靠重力坝下游趾部的地面主发电厂房与坝后压力管道（原模型中埋于山体内部的左岸暗盒已剥离，不随主厂房误高亮）。' },
  { id: 'tailrace-structure', name: '5 机尾水出口与护坦', category: '发电设施', description: '坝后 5 台机组尾水出口导墙、栏杆与下游护坦。' },
  { id: 'gis-halls', name: '厂顶 330/220 kV 气体绝缘母线出线', category: '变电设施', description: '布置于主发电厂房屋顶的 330/220 kV 气体绝缘铝母线筒及高压出线引接段。' },
  { id: 'hv-pylons', name: '330 kV 高压出线铁塔群', category: '变电设施', description: '跨越黄河峡谷的两岸 330 kV 高压输电终端铁塔。' },
  { id: 'dam-cranes', name: '主坝坝顶门式启闭机', category: '启闭设备', description: '布置于重力坝坝顶轨道的门式启闭机。' },
  { id: 'spillway-crane', name: '右岸溢洪道门式启闭机', category: '启闭设备', description: '布置于右岸 3 孔溢洪道闸室顶部的门式启闭机。' },
  { id: 'tailrace-crane', name: '坝后尾水门式启闭机', category: '启闭设备', description: '布置于坝后厂房尾水平台的门式启闭机。' },
  { id: 's105-bridge-road', name: 'S105 刘兰公路与下游跨河大桥', category: '下游设施', description: '穿越枢纽下游的 S105 省道及跨黄河公路大桥。' },
  { id: 'gate-1', name: '1 号右岸溢洪道表孔闸门', category: '启闭设备', description: '右岸 3 孔岸边溢洪道 1 号钢闸门。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号右岸溢洪道表孔闸门', category: '启闭设备', description: '右岸 3 孔岸边溢洪道 2 号钢闸门。', gateIndex: 1 },
  { id: 'gate-3', name: '3 号右岸溢洪道表孔闸门', category: '启闭设备', description: '右岸 3 孔岸边溢洪道 3 号钢闸门。', gateIndex: 2 },
  { id: 'gate-4', name: '4 号主坝 8 坝段泄水道闸门', category: '启闭设备', description: '主坝 8 号坝段高水头泄水道控制闸门。', gateIndex: 3 },
  { id: 'gate-5', name: '5 号右岸泄洪洞出口闸门', category: '启闭设备', description: '右岸泄洪隧洞出口挑流弧门。', gateIndex: 4 },
]

export const gongboxiaDemParts: readonly DamPart[] = [
  { id: 'rockfill-slope', name: '132.2 m 混凝土面板堆石坝体', category: '挡水枢纽', description: '公伯峡 132.2 m 高混凝土面板堆石坝下游堆石坝体与心墙结构。' },
  { id: 'upstream-face', name: '上游混凝土防渗面板', category: '防渗结构', description: '铺设于大坝上游坡面的混凝土防渗面板。' },
  { id: 'dam-crest', name: '2010 m 坝顶沥青公路与防浪墙', category: '巡检交通', description: '长 468 m、高程 2010 m 的坝顶沥青道路及上游防浪墙护栏。' },
  { id: 'spillway-chute', name: '左岸两孔开敞式溢洪道', category: '泄洪设施', description: '左岸 2 孔开敞式溢洪道闸室、417 m 混凝土陡槽与末端挑流鼻坎。' },
  { id: 'spillway-crane', name: '左岸溢洪道门式启闭机', category: '启闭设备', description: '布置于左岸两孔溢洪道闸室顶部的橙色门式启闭机。' },
  { id: 'spillway-tunnels', name: '泄洪洞马蹄形出口', category: '泄洪设施', description: '左岸泄洪洞马蹄形混凝土洞口、暗洞段与下游防冲护渠。' },
  { id: 'intake-tower', name: '右岸发电引水进水口', category: '取水设施', description: '右岸 5 台机组联合进水口排架与塔柱结构。' },
  { id: 'intake-crane', name: '右岸进水口门式启闭机', category: '启闭设备', description: '布置于右岸发电引水进水口顶部的橙色门式启闭机。' },
  { id: 'penstocks', name: '5 条坝后明管压力钢管', category: '引水系统', description: '沿右岸坡面平行敷设的 5 条八边形引水压力明管与混凝土管床。' },
  { id: 'powerhouse', name: '右岸 1,500 MW 地面厂房', category: '发电设施', description: '右岸下游 5×300 MW 红色饰面地面发电厂房、混凝土框架、主变防火墙与采光窗带。' },
  { id: 'tailrace-crane', name: '右岸尾水门式启闭机', category: '启闭设备', description: '布置于地面厂房下游尾水平台的橙色门式启闭机。' },
  { id: 'switchyard', name: '330 kV 气体绝缘开关站', category: '变电设施', description: '厂房下游侧 330 kV 室内 GIS 开关站主楼、平台地基与 SF6 组合电器。' },
  { id: 'transmission', name: '330 kV 高压出线铁塔与绝缘子', category: '变电设施', description: '开关站对外送电的 330 kV 高压钢结构铁塔群与瓷瓶绝缘子串。' },
  { id: 'downstream-bridge', name: '下游跨河交通大桥', category: '下游设施', description: '跨越黄河下游河道的沥青桥面交通大桥。' },
  { id: 'gate-1', name: '左岸 1 号溢洪道表孔闸门', category: '启闭设备', description: '左岸 1 号表孔弧形钢闸门，开启后沿泄槽急流挑射入河。', gateIndex: 0 },
  { id: 'gate-2', name: '左岸 2 号溢洪道表孔闸门', category: '启闭设备', description: '左岸 2 号表孔弧形钢闸门，开启后沿泄槽急流挑射入河。', gateIndex: 1 },
]

export const lijiaxiaDemParts: readonly DamPart[] = [
  { id: 'dam-arch', name: '155 m 三心圆双曲拱坝', category: '挡水枢纽', description: '李家峡 155 m 高三心圆混凝土双曲拱坝主坝体（正常蓄水位 2180 m）。' },
  { id: 'spillway-chute', name: '左右两岸 4 孔溢洪表孔与泄槽', category: '泄洪设施', description: '拱坝左右两侧对称布置的 4 孔溢洪表孔、启闭闸室与挑流泄槽。' },
  { id: 'intake-gates', name: '4 孔溢洪表孔弧形闸门', category: '启闭设备', description: '左右两岸 4 个溢洪表孔的工作弧形钢闸门。' },
  { id: 'penstocks', name: '5 条坝后背管引水压力钢管', category: '引水系统', description: '紧贴拱坝下游面敷设的 5 条坝后背管式发电引水压力钢管。' },
  { id: 'powerhouse', name: '坝后双排机 2,000 MW 发电主厂房', category: '发电设施', description: '国内外首创的坝后双排机布置地面主厂房（5×400 MW）、采光窗带与下游尾水挡墙（已剥离原埋于右岸山体内的副楼暗盒）。' },
  { id: 'hv-pylons', name: '330 kV 高压出线铁塔', category: '变电设施', description: '矗立于下游两岸山脊的 330 kV 高压输电铁塔及混凝土塔基。' },
  { id: 'dam-cranes', name: '坝顶门式启闭机', category: '启闭设备', description: '布置于拱坝坝顶左岸轨道上的橙黄色门式启闭机。' },
  { id: 'tailrace-crane', name: '坝后尾水门式启闭机', category: '启闭设备', description: '布置于双排机主厂房尾水平台上的门式启闭机。' },
  { id: 'sign-wall', name: '枢纽标识铭牌', category: '附属设施', description: '矗立于大坝醒目位置的李家峡水电站枢纽标识铭牌。' },
]

export const shitouxiaDemParts: readonly DamPart[] = [
  { id: 'upstream-face', name: '上游混凝土防渗面板', category: '防渗结构', description: '铺设于石头峡 114.5 m 高堆石坝上游坡面的混凝土防渗面板。' },
  { id: 'rockfill-slope', name: '下游堆石坝体', category: '挡水枢纽', description: '石头峡混凝土面板堆石坝下游堆石坝壳主体。' },
  { id: 'dam-crest', name: '坝顶沥青公路与防浪墙', category: '巡检交通', description: '贯通 434 m 坝顶的沥青交通道路与上游混凝土防浪护栏。' },
  { id: 'z-berm-road', name: '下游之字形检修马道', category: '巡检交通', description: '沿下游堆石坝坡盘旋而下的之字形巡检道路与挡土混凝土墙。' },
  { id: 'spillway-chute', name: '左岸 3 孔溢洪道与控制闸室', category: '泄洪设施', description: '左岸 3 孔溢洪道控制闸室（赭黄墙体与红顶启闭房）、218 m 陡槽与斜向挑流鼻坎。' },
  { id: 'stilling-basin', name: '左岸下游消力池与护坦', category: '消能结构', description: '承接左岸 3 孔溢洪道下泄水流的消力池混凝土边墙与护坦。' },
  { id: 'intake-tower', name: '上游右岸引水进水塔与栈桥', category: '取水设施', description: '位于库区右岸水中的发电引水进水塔（红顶启闭室）及 230 m 跨水交通栈桥。' },
  { id: 'powerhouse', name: '右岸 90 MW 地面发电厂房', category: '发电设施', description: '右岸下游赭黄色地面主厂房（3×30 MW）、窗带与尾水基础结构。' },
  { id: 'dam-cranes', name: '右岸厂房尾水黄色门机', category: '启闭设备', description: '布置于右岸地面厂房尾水平台上的黄色门式启闭机。' },
  { id: 'service-house', name: '右岸厂区升压开关站与辅房', category: '变电设施', description: '紧邻右岸发电厂房东侧台地的开关站构筑物与生产辅房。' },
  { id: 'downstream-bridge', name: '下游大通河跨河大桥', category: '下游设施', description: '位于厂房下游约 180 m 处的 218 m 跨大通河混凝土柱墩公路大桥。' },
  { id: 'sign-powerhouse', name: '厂房“石头峡水电站”标识', category: '附属设施', description: '悬挂于右岸地面发电厂房外立面的电站名称标识。' },
  { id: 'gate-1', name: '左岸 1 号溢洪孔闸门', category: '启闭设备', description: '左岸溢洪道 1 号钢闸门，开启后经陡槽挑流泄入大通河。', gateIndex: 0 },
  { id: 'gate-2', name: '左岸 2 号溢洪孔闸门', category: '启闭设备', description: '左岸溢洪道 2 号钢闸门，开启后经陡槽挑流泄入大通河。', gateIndex: 1 },
  { id: 'gate-3', name: '左岸 3 号溢洪孔闸门', category: '启闭设备', description: '左岸溢洪道 3 号钢闸门，开启后经陡槽挑流泄入大通河。', gateIndex: 2 },
]

export const maerdangDemParts: readonly DamPart[] = [
  { id: 'upstream-face', name: '211 m 高混凝土防渗面板', category: '防渗结构', description: '黄河海拔最高 211 m 高面板堆石坝上游混凝土防渗面板。' },
  { id: 'rockfill-slope', name: '下游高原堆石坝体', category: '挡水枢纽', description: '211 m 级混凝土面板堆石坝下游高原堆石坝体。' },
  { id: 'dam-crest', name: '3283 m 坝顶公路与防浪墙', category: '巡检交通', description: '全长 371 m、海拔 3283 m 的坝顶交通道路。' },
  { id: 'spillway-headworks', name: '右岸三孔溢洪道控制闸室', category: '泄洪设施', description: '右岸三孔开敞式溢洪道进口控制闸室与工作弧形闸门墩。' },
  { id: 'spillway-chute', name: '430 m 陡槽泄洪道与挑流鼻坎', category: '泄洪设施', description: '全长 430 m 的高水头混凝土陡槽泄洪道与末端挑流鼻坎。' },
  { id: 'spillway-crane', name: '右岸溢洪道双台门式启闭机', category: '启闭设备', description: '布置于右岸三孔溢洪道控制闸室顶部的两台红色门式启闭机。' },
  { id: 'intake-tower', name: '右岸 5 机地下厂房引水塔', category: '取水设施', description: '为 5 台地下发电机组（总装机 2,320 MW）供水的岸塔式联合进水塔。' },
  { id: 'dam-cranes', name: '5 机引水塔门式启闭机', category: '启闭设备', description: '布置于右岸 5 机联合引水塔顶部的红色门式启闭机。' },
  { id: 'switchyard', name: '750 kV 气体绝缘开关站主厂房', category: '变电设施', description: '高原 750 kV 室内 GIS 开关站主厂房、SF6 母线构架与主变防火墙。' },
  { id: 'gis-aux-buildings', name: '开关站继保与副厂房建筑群', category: '附属建筑', description: '位于 750 kV GIS 主厂房南侧的两栋继电保护与运行值班副楼。' },
  { id: 'transmission', name: '750 kV 高压出线铁塔群', category: '变电设施', description: '由 750 kV 开关站跨谷送出的 6 座高原超高压镀锌钢输电铁塔。' },
  { id: 'powerhouse', name: '地下厂房尾水出口', category: '发电设施', description: '2,320 MW 地下厂房 5 机尾水隧洞出口混凝土挡墙与孔口结构。' },
  { id: 'tailrace-shaft', name: '尾水下游通气与观测塔楼', category: '附属建筑', description: '位于尾水出口下游约 108 m 岸坡上的独立通气/监测塔楼。' },
  { id: 'downstream-bridge', name: '下游黄河跨河大桥', category: '下游设施', description: '横跨下游黄河峡谷的 313 m 混凝土交通大桥。' },
  { id: 'hillside-banner', name: '山坡枢纽标识标语', category: '附属设施', description: '玛尔挡水电站山坡醒目红色标识标语。' },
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
    simLevelMinM: 2166.0,
    simLevelMaxM: 2206.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '蓄水前 SRTM 2000 实测河谷',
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
      { id: 'jiudianxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'jiudianxia-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'jiudianxia-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接', partId: 'river-gauge' },
      { id: 'jiudianxia-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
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
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '蓄水前 SRTM 2000 实测河谷',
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
      { id: 'haidianxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'haidianxia-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'haidianxia-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'haidianxia-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
    ],
  },
  longyangxia: {
    siteId: 'longyangxia',
    displayName: '龙羊峡水库',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/longyangxia/scene.meta.json',
    loadingLabel: '正在加载龙羊峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'FABDEM v1-2 + Sentinel-2 10 m · 178 m 重力拱坝 · 五孔表深底孔泄洪 · 1,280 MW 坝后厂房与黄河吊桥',
    gateCount: 5,
    defaultSimLevelM: 2592.0,
    simLevelMinM: 2530.0,
    simLevelMaxM: 2608.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '3D-LAKES (ICESat-2) 反演',
    fallbackParts: longyangxiaDemParts,
    partCameraView: {
      powerhouse: 'dam',
      'right-spillway': 'dam',
      'left-spillway': 'dam',
      'downstream-bridge': 'river',
      switchyard: 'river',
    },
    cameras: [
      { id: 'lyx-cam-dam', name: '178 m 重力拱坝全景 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'dam-arch', note: '重力拱坝坝顶、双电梯塔与两岸重力墩' },
      { id: 'lyx-cam-spillway', name: '右岸双孔泄槽溢洪道 #02', group: 'spillway', groupLabel: '泄洪设施', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'right-spillway', note: '右岸 2 孔泄槽溢洪道及左岸挑流槽' },
      { id: 'lyx-cam-reservoir', name: '坝前龙羊峡库区 #03', group: 'reservoir', groupLabel: '坝前库区', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'dam-crest', note: '2592 m 高原翡翠库区与左岸镇区' },
      { id: 'lyx-cam-powerhouse', name: '1,280 MW 厂房与吊桥 #04', group: 'powerhouse', groupLabel: '发电厂房', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'powerhouse', note: '坝后 8 孔尾水出口及下游 S 型峡谷吊桥' },
    ],
    monitoringChannels: [
      { id: 'longyangxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'longyangxia-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'longyangxia-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'longyangxia-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
    ],
  },
  laxiwa: {
    siteId: 'laxiwa',
    displayName: '拉西瓦水电站',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/laxiwa/scene.meta.json',
    loadingLabel: '正在加载拉西瓦 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'GLO-30 DEM 4.4 km + Sentinel-2 10 m · 250 m 双曲薄拱坝 · 3表2深孔分层泄洪 · 4,200 MW 枢纽与 750 kV 气体绝缘开关站',
    gateCount: 5,
    defaultSimLevelM: 2452.0,
    simLevelMinM: 2440.0,
    simLevelMaxM: 2458.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '蓄水前 SRTM 2000 实测峡谷',
    fallbackParts: laxiwaDemParts,
    partCameraView: {
      'dam-arch': 'dam',
      'spillway-chute': 'dam',
      'gis-station': 'dam',
      'dam-cranes': 'reservoir',
    },
    cameras: [
      { id: 'lxw-cam-arch', name: '250 m 双曲拱坝下游面 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'dam-arch', note: '拉西瓦双曲薄拱坝坝体及花岗岩陡壁坝肩' },
      { id: 'lxw-cam-plunge', name: '表深孔挑流与水垫塘 #02', group: 'spillway', groupLabel: '泄洪消能', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'spillway-chute', note: '3 表孔 + 2 深孔挑流区及下游二道坝' },
      { id: 'lxw-cam-gis', name: '右岸 750 kV 开关站平台 #03', group: 'powerhouse', groupLabel: '变电设施', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'gis-station', note: '右岸 750 kV 气体绝缘开关站与高压出线构架' },
      { id: 'lxw-cam-reservoir', name: '坝前库区与进水口 #04', group: 'intake', groupLabel: '坝前库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'dam-cranes', note: '2452 m 上游峡谷库面及右岸地下厂房进水口' },
    ],
    monitoringChannels: [
      { id: 'laxiwa-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'laxiwa-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'laxiwa-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'laxiwa-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
    ],
  },
  liujiaxia: {
    siteId: 'liujiaxia',
    displayName: '刘家峡水库',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/liujiaxia/scene.meta.json',
    loadingLabel: '正在加载刘家峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'FABDEM v1-2 + Sentinel-2 10 m · 147 m 混凝土重力坝 · 右岸3孔溢洪道/泄洪洞 · 1,660 MW 混合厂房与 330 kV 开关站',
    gateCount: 5,
    defaultSimLevelM: 1735.0,
    simLevelMinM: 1694.0,
    simLevelMaxM: 1738.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '3D-LAKES (ICESat-2) 反演',
    fallbackParts: liujiaxiaDemParts,
    partCameraView: {
      'powerhouse-hybrid': 'dam',
      'spillway-3bay': 'river',
      'gis-halls': 'dam',
      's105-bridge-road': 'river',
    },
    cameras: [
      { id: 'ljx-gansu-cam-dam', name: '147 m 重力坝与副坝 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'dam-gravity', note: '主重力坝、两岸混凝土副坝及黄土心墙副坝' },
      { id: 'ljx-gansu-cam-spillway', name: '右岸三孔溢洪道挑坎 #02', group: 'spillway', groupLabel: '泄洪设施', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'spillway-3bay', note: '右岸 3 孔溢洪道长泄槽、8 坝段泄水道与泄洪洞出口' },
      { id: 'ljx-gansu-cam-ph', name: '1,660 MW 混合厂房尾水 #03', group: 'powerhouse', groupLabel: '发电厂房', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'powerhouse-hybrid', note: '坝后/地下混合主厂房 5 机尾水出口与 330 kV 气体绝缘开关站' },
      { id: 'ljx-gansu-cam-res', name: '坝前水库与丹霞库岸 #04', group: 'reservoir', groupLabel: '坝前库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'dam-aux-crest', note: '1735 m 正常蓄水位库区及下游 S105 跨河桥' },
    ],
    monitoringChannels: [
      { id: 'liujiaxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'liujiaxia-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'liujiaxia-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'liujiaxia-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
    ],
  },
  gongboxia: {
    siteId: 'gongboxia',
    displayName: '公伯峡水电站',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/gongboxia/scene.meta.json',
    loadingLabel: '正在加载公伯峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'GLO-30 DEM 4.4 km + Sentinel-2 10 m · 132.2 m 面板堆石坝 · 左岸2孔开敞式溢洪道 · 右岸 1,500 MW 厂房与 5 管明管',
    gateCount: 2,
    defaultSimLevelM: 2005.0,
    simLevelMinM: 1998.0,
    simLevelMaxM: 2009.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '蓄水前 SRTM 2000 实测峡谷',
    fallbackParts: gongboxiaDemParts,
    partCameraView: {
      powerhouse: 'river',
      'spillway-chute': 'river',
      'intake-tower': 'reservoir',
      'upstream-face': 'reservoir',
    },
    cameras: [
      { id: 'gbx-cam-dam', name: '132.2 m 面板堆石坝正面 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'rockfill-slope', note: '堆石坝下游格构坡面、2010 m 坝顶公路与胡杨河谷' },
      { id: 'gbx-cam-spillway', name: '左岸两孔溢洪道挑流 #02', group: 'spillway', groupLabel: '泄洪设施', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'spillway-chute', note: '左岸 2 孔表孔闸门、斜槽陡坡与下游挑流消能区' },
      { id: 'gbx-cam-powerhouse', name: '右岸 1,500 MW 厂房与明管 #03', group: 'powerhouse', groupLabel: '发电厂房', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'powerhouse', note: '5 条压力钢管、砖红地面厂房与 330 kV 气体绝缘开关站' },
      { id: 'gbx-cam-intake', name: '右岸进水口与库区 #04', group: 'intake', groupLabel: '引水库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'intake-tower', note: '2005 m 正常蓄水位库面与右岸 5 机联合进水口' },
    ],
    monitoringChannels: [
      { id: 'gongboxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'gongboxia-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'gongboxia-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'gongboxia-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
    ],
  },
  lijiaxia: {
    siteId: 'lijiaxia',
    displayName: '李家峡水库',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/lijiaxia/scene.meta.json',
    loadingLabel: '正在加载李家峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'GLO-30 DEM 4.4 km + Sentinel-2 10 m · 155 m 三心圆双曲拱坝 · 双侧4孔溢洪 · 2,000 MW 双排机厂房与坎布拉丹霞',
    gateCount: 4,
    defaultSimLevelM: 2180.0,
    simLevelMinM: 2163.0,
    simLevelMaxM: 2184.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '3D-LAKES (ICESat-2) 反演',
    fallbackParts: lijiaxiaDemParts,
    partCameraView: {
      powerhouse: 'dam',
      penstocks: 'dam',
      'spillway-chute': 'river',
      'dam-arch': 'dam',
    },
    cameras: [
      { id: 'ljx-qh-cam-dam', name: '155 m 双曲拱坝全景 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'dam-arch', note: '三心圆双曲拱坝与坎布拉红岩峡谷两岸坝肩' },
      { id: 'ljx-qh-cam-spillway', name: '左右翼四孔对称溢洪槽 #02', group: 'spillway', groupLabel: '泄洪设施', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'spillway-chute', note: '左 2 右 2 表孔溢洪泄槽及双侧下游挑流落水区' },
      { id: 'ljx-qh-cam-ph', name: '双排机厂房与五背管 #03', group: 'powerhouse', groupLabel: '发电厂房', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'powerhouse', note: '坝后双排机 2,000 MW 主厂房与 5 条坝面背管' },
      { id: 'ljx-qh-cam-res', name: '坎布拉库区水面 #04', group: 'reservoir', groupLabel: '坝前库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'dam-cranes', note: '2180 m 正常蓄水位翡翠绿上游水库及坝顶门机' },
    ],
    monitoringChannels: [
      { id: 'lijiaxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'lijiaxia-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'lijiaxia-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'lijiaxia-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
    ],
  },
  shitouxia: {
    siteId: 'shitouxia',
    displayName: '石头峡水电站',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/shitouxia/scene.meta.json',
    loadingLabel: '正在加载石头峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'GLO-30 DSM 4.4 km + Sentinel-2 10 m · 114.5 m 面板堆石坝 · 左岸3孔挑流溢洪道 · 右岸 90 MW 厂房与大通河',
    gateCount: 3,
    defaultSimLevelM: 3086.0,
    simLevelMinM: 3066.0,
    simLevelMaxM: 3090.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    bathymetryBadge: '蓄水前 GLO-30 实测河谷',
    fallbackParts: shitouxiaDemParts,
    partCameraView: {
      'spillway-chute': 'dam',
      powerhouse: 'river',
      'upstream-face': 'reservoir',
    },
    cameras: [
      { id: 'stx-cam-dam', name: '114.5 m 面板堆石坝 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'rockfill-slope', note: '堆石坝下游之字形马道与 424 m 坝顶公路' },
      { id: 'stx-cam-spillway', name: '左岸三孔溢洪陡槽 #02', group: 'spillway', groupLabel: '泄洪设施', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'spillway-chute', note: '左岸 3 孔溢洪闸门、218 m 陡槽与斜向挑流鼻坎' },
      { id: 'stx-cam-ph', name: '右岸 90 MW 地面厂房 #03', group: 'powerhouse', groupLabel: '发电厂房', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'powerhouse', note: '右岸赭黄主厂房、尾水门机与大通河汇流段' },
      { id: 'stx-cam-res', name: '祁连高山库区水面 #04', group: 'reservoir', groupLabel: '坝前库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'upstream-face', note: '上游面板水域、引水进水塔与祁连山地草甸' },
    ],
    monitoringChannels: [
      { id: 'shitouxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'shitouxia-ch-inflow', name: '入库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'shitouxia-ch-outflow', name: '出库断面流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'shitouxia-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
    ],
  },
  maerdang: {
    siteId: 'maerdang',
    displayName: '玛尔挡水电站',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/maerdang/scene.meta.json',
    loadingLabel: '正在加载玛尔挡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'GLO-30 DEM 3.2 km + Sentinel-2 10 m · 211 m 高原面板堆石坝 · 右岸3孔430 m 陡槽溢洪 · 2,320 MW 地下厂房与 750 kV 气体绝缘开关站',
    gateCount: 3,
    defaultSimLevelM: 3275.0,
    simLevelMinM: 3240.0,
    simLevelMaxM: 3280.0,
    hasBasinExtension: true,
    hasFieldVisualization: true,
    hasWatershedChain: true,
    bathymetryBadge: '蓄水前 GLO-30 + 实测 H-A-V',
    fallbackParts: maerdangDemParts,
    partCameraView: {
      'spillway-chute': 'river',
      'intake-tower': 'reservoir',
      'upstream-face': 'reservoir',
      powerhouse: 'river',
      'downstream-bridge': 'river',
    },
    cameras: [
      { id: 'med-cam-dam', name: '211 m 高原面板堆石坝 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'rockfill-slope', note: '黄河海拔最高 211 m 面板堆石坝下游坡与 3283 m 坝顶' },
      { id: 'med-cam-spillway', name: '右岸三孔 430 m 溢洪道 #02', group: 'spillway', groupLabel: '泄洪设施', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'spillway-chute', note: '三孔溢洪道控制闸室、长陡槽与末端高水头挑流区' },
      { id: 'med-cam-intake', name: '五机进水塔与高原库区 #03', group: 'intake', groupLabel: '引水库区', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'intake-tower', note: '3275 m 高原翡翠库区、5 机联合引水塔与上游面板' },
      { id: 'med-cam-tailrace', name: '地下厂房尾水与 750 kV 开关站 #04', group: 'powerhouse', groupLabel: '发电变电', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'powerhouse', note: '2,320 MW 地下厂房尾水出口、跨河大桥及 750 kV 气体绝缘开关站' },
    ],
    monitoringChannels: [
      { id: 'maerdang-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'offline', statusLabel: '未连接' },
      { id: 'maerdang-ch-inflow', name: '上游玛曲水文站', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'maerdang-ch-outflow', name: '下游军功水文站', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'offline', statusLabel: '未连接' },
      { id: 'maerdang-ch-safety', name: '大坝安全监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接' },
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
