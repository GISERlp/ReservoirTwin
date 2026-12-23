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

export const longyangxiaDemParts: readonly DamPart[] = [
  { id: 'dam-arch', name: '178 m 混凝土重力拱坝', category: '挡水枢纽', description: '18 坝段定圆心定半径重力拱坝（上部深灰褐风化带 + 横向悬臂检修廊道 + 竖向分缝）。' },
  { id: 'dam-crest', name: '坝顶交通桥与双电梯竖井塔', category: '巡检交通', description: '2610.0 m 弧形交通桥面、防浪墙、水平廊道及两座对称尖顶电梯竖井塔楼。' },
  { id: 'dam-cranes', name: '坝顶与尾水门式启闭机', category: '启闭设备', description: '主坝中央大型镂空钢架门机、右岸溢洪道门机及坝后尾水平台黄色门式启闭机。' },
  { id: 'pylons-gis', name: '高压输电铁塔与厂顶 GIS 构架', category: '变电设施', description: '两岸与坝顶高压钢格构铁塔及坝后厂房顶部两排高压出线/主变构架。' },
  { id: 'gravity-blocks', name: '两岸重力墩与副坝', category: '挡水结构', description: '右岸 103.35 m 重力墩、左岸 57.18 m 重力墩及两岸贴山副坝。' },
  { id: 'right-spillway', name: '右岸 2 孔泄槽式溢洪道', category: '泄洪设施', description: '3 墩 2 孔亮白光滑混凝土泄槽、细长中隔墙与扩散斜扭挑流鼻坎。' },
  { id: 'left-spillway', name: '左岸挑流槽与贴崖锚固大护坡', category: '泄洪设施', description: '左岸高架中孔泄洪槽、末端挑流大墩及紧靠左岸岩壁的分块混凝土防冲大护坡。' },
  { id: 'mid-outlets', name: '11/12 号坝段深底孔闸室高塔', category: '泄洪设施', description: '主坝中左两座高低错落带窗闸室高塔与层叠挡水导墙。' },
  { id: 'powerhouse', name: '坝后 1,280 MW 混合式发电厂房', category: '发电设施', description: '平顶混凝土平台（含右侧白色副厂房与 GIS 构架）、8 孔尾水出口与 7 座尾水闸墩。' },
  { id: 'downstream-bridge', name: '龙羊峡水电站黄河吊桥（双塔悬索）', category: '下游设施', description: '横跨大坝下游深切碧绿黄河峡谷的跨河交通桥梁及两岸混凝土桥台。' },
  { id: 'downstream-gallery-road', name: '下游沿崖防落石明洞与护岸公路', category: '下游设施', description: '沿下游左岸陡峭花岗岩悬崖修筑的混凝土护岸高墙公路、防落石明洞及右岸盘山进场路。' },
  { id: 'switchyard', name: '下游左岸厂区与上游龙羊峡镇', category: '附属建筑', description: '下游左岸台地蓝顶配电楼、红白檐工业长厂房及上游左岸龙羊峡镇区建筑群。' },
  { id: 'stilling-basin', name: '下游消力池与尾水护岸', category: '消能结构', description: '翡翠绿深切峡谷消能池与两岸护岸。' },
  { id: 'gate-1', name: '1 号右岸泄槽表孔闸门', category: '启闭设备', description: '右岸 1 号表孔钢闸门，支持独立启闭与泄槽挑流演示。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号右岸泄槽表孔闸门', category: '启闭设备', description: '右岸 2 号表孔钢闸门，支持独立启闭与泄槽挑流演示。', gateIndex: 1 },
  { id: 'gate-3', name: '3 号左岸高孔挑流泄洪闸门', category: '启闭设备', description: '左岸高架泄洪槽出口闸门，开启后高速挑射入河。', gateIndex: 2 },
  { id: 'gate-4', name: '4 号主坝深孔泄水闸门', category: '启闭设备', description: '12 号坝段深孔泄水弧门，支持独立启闭喷射演示。', gateIndex: 3 },
  { id: 'gate-5', name: '5 号主坝底孔排沙闸门', category: '启闭设备', description: '11 号坝段底孔排沙弧门，支持独立启闭排沙演示。', gateIndex: 4 },
]

export const laxiwaDemParts: readonly DamPart[] = [
  { id: 'dam-arch', name: '250 m 抛物线双曲薄拱坝', category: '挡水枢纽', description: '拉西瓦 250 m 级混凝土双曲拱坝（坝顶高程 2460 m、正常蓄水位 2452 m），坝身布置 3 个表孔与 2 个深孔分层挑流泄洪。' },
  { id: 'spillway-chute', name: '坝顶闸墩与水垫塘二道坝', category: '泄洪消能', description: '主坝表孔泄洪闸墩、右岸地下厂房引水进水口构筑物及下游 240 m 水垫塘与混凝土二道坝。' },
  { id: 'dam-crest', name: '坝顶交通与护坡格构工程', category: '巡检交通', description: '坝顶交通防浪墙、两岸边坡防冲混凝土护坡及附属检修通道。' },
  { id: 'dam-cranes', name: '坝顶与进水口门式启闭机', category: '启闭设备', description: '拱坝坝顶及右岸引水进水口平台橙黄色大型门式启闭机。' },
  { id: 'gis-station', name: '右岸 750 kV GIS 开关站', category: '变电设施', description: '位于右岸高台地的 4,200 MW（6×700 MW）配套 750 kV GIS 开关站厂房与玻璃幕墙建筑群。' },
  { id: 'transmission', name: '750 kV 高压出线铁塔', category: '变电设施', description: '右岸山脊与河谷上空的 750 kV 镀锌钢格构高压出线架构与输电铁塔。' },
  { id: 'sign-wall', name: '左坝肩枢纽标识牌', category: '附属设施', description: '左岸花岗岩陡崖坝肩处的“拉西瓦水电站”工程铭牌墙。' },
  { id: 'intake-gates', name: '泄洪及尾水钢结构设施', category: '启闭设备', description: '表深孔钢闸门、进水口拦污栅轨道与尾水出口检修钢构件。' },
]

export const liujiaxiaDemParts: readonly DamPart[] = [
  { id: 'dam-gravity', name: '147 m 混凝土重力坝（10 坝段）', category: '挡水枢纽', description: '主坝长 204 m、坝顶 1739 m、底宽 117.5 m 的 1958–1974 年整体式混凝土重力坝。' },
  { id: 'dam-aux-crest', name: '两岸混凝土副坝与坝顶交通', category: '挡水枢纽', description: '左岸 52 m 混凝土副坝、右岸 300 m（21 坝段）混凝土副坝、连接坝及两级下游悬臂廊道。' },
  { id: 'loess-rockfill-aux', name: '右岸 395.25 m 黄土心墙堆石副坝', category: '挡水枢纽', description: '右岸溢洪道外侧黄土宽心墙堆石副坝，全枢纽总挡水前沿 840 m。' },
  { id: 'spillway-3bay', name: '右岸 3 孔溢洪道与 8 坝段泄水道', category: '泄洪设施', description: '右岸台地鞍部 3 孔岸边溢洪道长泄槽挑流鼻坎与主坝 8 号坝段泄水道。' },
  { id: 'powerhouse-hybrid', name: '1,660 MW 坝后混合厂房与左岸岸边厂房', category: '发电设施', description: '169.8 m 坝后/地下混合主厂房（5 台主电机组）及 2018 年左岸洮河口排沙洞配套岸边厂房（7/8 号机组）。' },
  { id: 'gis-halls', name: '330 kV & 220 kV GIS 开关站与高压出线', category: '变电设施', description: '甘肃首座 330 kV GIS 开关站、220 kV GIS、银灰 SF6 母线筒与高压铁塔弧垂导线。' },
  { id: 's105-bridge-road', name: 'S105 刘兰公路与下游跨河大桥', category: '下游设施', description: '下游沿崖 S105 刘兰公路挡墙与横跨红柳沟峡谷的跨河交通桥。' },
  { id: 'dam-cranes', name: '坝顶与尾水门式启闭机', category: '启闭设备', description: '主坝坝顶、溢洪道闸室及坝后尾水平台黄色门式启闭机。' },
  { id: 'tailrace-structure', name: '5 机尾水出口与护坦', category: '消能结构', description: '坝后厂房 5 台主电机组尾水出口闸墩与下游消能护坦。' },
  { id: 'gate-1', name: '1 号右岸溢洪道表孔闸门', category: '启闭设备', description: '右岸 3 孔岸边溢洪道 1 号钢闸门。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号右岸溢洪道表孔闸门', category: '启闭设备', description: '右岸 3 孔岸边溢洪道 2 号钢闸门。', gateIndex: 1 },
  { id: 'gate-3', name: '3 号右岸溢洪道表孔闸门', category: '启闭设备', description: '右岸 3 孔岸边溢洪道 3 号钢闸门。', gateIndex: 2 },
  { id: 'gate-4', name: '4 号主坝 8 坝段泄水道闸门', category: '启闭设备', description: '主坝 8 号坝段高水头泄水道控制闸门。', gateIndex: 3 },
  { id: 'gate-5', name: '5 号右岸泄洪洞出口闸门', category: '启闭设备', description: '右岸泄洪隧洞出口挑流弧门。', gateIndex: 4 },
]

export const gongboxiaDemParts: readonly DamPart[] = [
  { id: 'rockfill-slope', name: '132.2 m 混凝土面板堆石坝体', category: '挡水枢纽', description: '公伯峡混凝土面板堆石坝下游堆石坝壳（最大坝高 132.2 m、坝顶长 429 m，菱形混凝土格构护坡）。' },
  { id: 'upstream-face', name: '上游混凝土防渗面板', category: '防渗结构', description: '面向 2005 m 正常蓄水位库区的钢筋混凝土分缝防渗面板。' },
  { id: 'dam-crest', name: '2010 m 坝顶沥青公路与防浪墙', category: '巡检交通', description: '贯通两岸坝肩的 2010.0 m 高程坝顶交通公路及防浪墙。' },
  { id: 'spillway-chute', name: '左岸两孔开敞式溢洪道', category: '泄洪设施', description: '沿左岸岩坡斜切布置的两孔开敞式混凝土溢洪道泄槽与末端挑流鼻坎。' },
  { id: 'spillway-tunnels', name: '泄洪洞马蹄形出口', category: '泄洪设施', description: '左岸/右岸岸边泄洪隧洞马蹄形混凝土洞脸及消能渠道。' },
  { id: 'intake-tower', name: '右岸发电引水进水口', category: '取水设施', description: '右岸 5 机联合发电引水进水口排架、闸墩与橙色门式启闭机。' },
  { id: 'penstocks', name: '5 条坝后明管压力钢管', category: '引水系统', description: '顺右岸岩坡铺设至厂房的 5 条大直径发电引水压力钢管。' },
  { id: 'powerhouse', name: '右岸 1,500 MW 地面厂房', category: '发电设施', description: '5×300 MW 地面主厂房（标志性砖红外立面与采光窗带）、尾水平台及橙色尾水门机。' },
  { id: 'switchyard', name: '330 kV GIS 开关站与出线构架', category: '变电设施', description: '厂区配套 330 kV GIS 开关站建筑、主变防火墙与钢结构出线构架。' },
  { id: 'downstream-bridge', name: '下游跨河交通大桥', category: '下游设施', description: '横跨公伯峡下游黄河河道的厂区对外交通桥梁及沿崖进场公路。' },
  { id: 'gate-1', name: '左岸 1 号溢洪道表孔闸门', category: '启闭设备', description: '左岸 1 号表孔弧形钢闸门，开启后沿泄槽急流挑射入河。', gateIndex: 0 },
  { id: 'gate-2', name: '左岸 2 号溢洪道表孔闸门', category: '启闭设备', description: '左岸 2 号表孔弧形钢闸门，开启后沿泄槽急流挑射入河。', gateIndex: 1 },
]

export const lijiaxiaDemParts: readonly DamPart[] = [
  { id: 'dam-arch', name: '155 m 三心圆双曲拱坝', category: '挡水枢纽', description: '李家峡三心圆混凝土双曲拱坝（最大坝高 155 m、坝顶高程 2185 m、正常蓄水位 2180 m），横跨坎布拉红岩峡谷。' },
  { id: 'spillway-chute', name: '左右两岸 4 孔溢洪表孔与泄槽', category: '泄洪设施', description: '分列拱坝主厂房左右两翼的 4 孔溢洪表孔、导墙及双侧对称挑流泄槽。' },
  { id: 'powerhouse', name: '坝后双排机 2,000 MW 发电厂房', category: '发电设施', description: '世界首创双排机布置的 5×400 MW 坝后地面厂房、尾水平台及副厂房群。' },
  { id: 'penstocks', name: '5 条坝后背管引水压力钢管', category: '引水系统', description: '紧贴双曲拱坝下游面敷设的 5 条大直径钢衬钢筋混凝土背管。' },
  { id: 'dam-cranes', name: '坝顶与尾水门式启闭机', category: '启闭设备', description: '拱坝坝顶及双排机厂房尾水平台的橙黄色门式启闭机。' },
  { id: 'sign-wall', name: '枢纽标识铭牌', category: '附属设施', description: '坝后厂房及坝肩位置的“李家峡水电站”工程标识牌。' },
  { id: 'intake-gates', name: '闸门与机电钢构件', category: '启闭设备', description: '表孔泄洪钢闸门、进水口拦污栅及厂区高压出线钢构架。' },
]

export const shitouxiaDemParts: readonly DamPart[] = [
  { id: 'upstream-face', name: '上游混凝土防渗面板', category: '防渗结构', description: '大通河石头峡 114.5 m 高混凝土面板堆石坝上游分缝防渗面板（坝顶长 424 m）。' },
  { id: 'rockfill-slope', name: '下游堆石坝体与之字形马道', category: '挡水枢纽', description: '级配开采堆石下游坝壳，配多层之字形检修马道与排水护坡。' },
  { id: 'dam-crest', name: '坝顶公路与两岸上坝道路', category: '巡检交通', description: '贯通 424 m 坝顶的沥青道路及连接左岸溢洪道与右岸厂区的盘山进场公路。' },
  { id: 'spillway-chute', name: '左岸 3 孔溢洪道与泄槽', category: '泄洪设施', description: '左岸三孔开敞式溢洪道控制段、218 m 混凝土陡槽及末端斜向挑流鼻坎。' },
  { id: 'powerhouse', name: '右岸 90 MW 地面发电厂房与进水塔', category: '发电设施', description: '右岸赭黄外立面地面主厂房（3 台水轮发电机组）、引水进水塔及交通栈桥。' },
  { id: 'dam-cranes', name: '厂房与溢洪道黄色门机', category: '启闭设备', description: '厂房尾水平台及溢洪道闸室顶部的黄色门式启闭机。' },
  { id: 'service-house', name: '厂区红顶管理调度站', category: '附属建筑', description: '枢纽附属值守管理站与升压配套设施。' },
  { id: 'sign-powerhouse', name: '厂房“石头峡水电站”标识', category: '附属设施', description: '地面主厂房下游立面顶部工程名称标识牌。' },
  { id: 'gate-1', name: '左岸 1 号溢洪孔闸门', category: '启闭设备', description: '左岸溢洪道 1 号钢闸门，开启后经陡槽挑流泄入大通河。', gateIndex: 0 },
  { id: 'gate-2', name: '左岸 2 号溢洪孔闸门', category: '启闭设备', description: '左岸溢洪道 2 号钢闸门，开启后经陡槽挑流泄入大通河。', gateIndex: 1 },
  { id: 'gate-3', name: '左岸 3 号溢洪孔闸门', category: '启闭设备', description: '左岸溢洪道 3 号钢闸门，开启后经陡槽挑流泄入大通河。', gateIndex: 2 },
]

export const maerdangDemParts: readonly DamPart[] = [
  { id: 'upstream-face', name: '211 m 高混凝土防渗面板', category: '防渗结构', description: '黄河干流海拔最高、坝高 211 m 的玛尔挡混凝土面板堆石坝（CFRD）上游钢筋混凝土防渗面板。' },
  { id: 'rockfill-slope', name: '下游高原堆石坝体', category: '挡水枢纽', description: '211 m 高级配堆石下游坝壳，配多级检修马道与排水护坡。' },
  { id: 'dam-crest', name: '3282 m 坝顶公路与防浪墙', category: '巡检交通', description: '海拔 3282.0 m 坝顶交通道路、上游防浪墙及两岸上坝衔接道路。' },
  { id: 'spillway-headworks', name: '右岸三孔溢洪道控制闸室', category: '泄洪设施', description: '布置于右岸山体的三孔开敞式溢洪道首部控制闸室与启闭平台。' },
  { id: 'spillway-chute', name: '430 m 陡槽泄洪道与挑流鼻坎', category: '泄洪设施', description: '三孔联合高速泄洪陡槽及末端高水头挑流鼻坎，直泄下游黄河消力塘。' },
  { id: 'intake-tower', name: '右岸 5 机地下厂房引水塔', category: '取水设施', description: '2,320 MW 地下主厂房 5 台机组联合岸塔式进水口、拦污栅槽与检修栈桥。' },
  { id: 'dam-cranes', name: '进水塔与溢洪道门式启闭机', category: '启闭设备', description: '右岸引水塔与溢洪道闸室顶部的红白/青色大型门式启闭机。' },
  { id: 'switchyard', name: '750 kV GIS 开关站与高压出线', category: '变电设施', description: '高原 750 kV 室内 GIS 开关站主厂房、SF6 母线筒及 750 kV 高压输电铁塔群。' },
  { id: 'powerhouse', name: '地下厂房尾水出口', category: '发电设施', description: '2,320 MW 地下式水电站尾水隧洞出口闸门与下游尾水渠。' },
  { id: 'downstream-bridge', name: '下游黄河跨河大桥', category: '下游设施', description: '横跨大坝下游黄河峡谷的枢纽对外交通桥梁。' },
  { id: 'hillside-banner', name: '山坡枢纽标识标语', category: '附属设施', description: '玛尔挡高原峡谷山坡红色工程主题标识标牌。' },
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
      { id: 'longyangxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'dam-crest' },
      { id: 'longyangxia-ch-inflow', name: '入库断面流量计', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'dam-arch' },
      { id: 'longyangxia-ch-spillway', name: '五孔泄洪总出流', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'right-spillway' },
      { id: 'longyangxia-ch-seepage', name: '拱坝坝基变形监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'dam-arch' },
      { id: 'longyangxia-ch-power', name: '1,280 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse' },
    ],
  },
  laxiwa: {
    siteId: 'laxiwa',
    displayName: '拉西瓦水电站',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/laxiwa/scene.meta.json',
    loadingLabel: '正在加载拉西瓦 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'GLO-30 DEM 4.4 km + Sentinel-2 10 m · 250 m 双曲薄拱坝 · 3表2深孔分层泄洪 · 4,200 MW 枢纽与 750 kV GIS',
    gateCount: 5,
    defaultSimLevelM: 2452.0,
    simLevelMinM: 2440.0,
    simLevelMaxM: 2458.0,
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
      { id: 'lxw-cam-gis', name: '右岸 750 kV GIS 平台 #03', group: 'powerhouse', groupLabel: '变电设施', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'gis-station', note: '右岸 750 kV GIS 开关站与高压出线构架' },
      { id: 'lxw-cam-reservoir', name: '坝前库区与进水口 #04', group: 'intake', groupLabel: '坝前库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'dam-cranes', note: '2452 m 上游峡谷库面及右岸地下厂房进水口' },
    ],
    monitoringChannels: [
      { id: 'laxiwa-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'dam-arch' },
      { id: 'laxiwa-ch-inflow', name: '黄河入库流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'dam-crest' },
      { id: 'laxiwa-ch-spillway', name: '五孔表深孔泄流量', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'spillway-chute' },
      { id: 'laxiwa-ch-deform', name: '高拱坝拱冠梁位移', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'dam-arch' },
      { id: 'laxiwa-ch-power', name: '4,200 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'gis-station' },
    ],
  },
  liujiaxia: {
    siteId: 'liujiaxia',
    displayName: '刘家峡水库',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/liujiaxia/scene.meta.json',
    loadingLabel: '正在加载刘家峡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'FABDEM v1-2 + Sentinel-2 10 m · 147 m 混凝土重力坝 · 右岸3孔溢洪道/泄洪洞 · 1,660 MW 混合厂房与 330 kV GIS',
    gateCount: 5,
    defaultSimLevelM: 1735.0,
    simLevelMinM: 1694.0,
    simLevelMaxM: 1738.0,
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
      { id: 'ljx-gansu-cam-ph', name: '1,660 MW 混合厂房尾水 #03', group: 'powerhouse', groupLabel: '发电厂房', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'powerhouse-hybrid', note: '坝后/地下混合主厂房 5 机尾水出口与 330 kV GIS' },
      { id: 'ljx-gansu-cam-res', name: '坝前水库与丹霞库岸 #04', group: 'reservoir', groupLabel: '坝前库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'dam-aux-crest', note: '1735 m 正常蓄水位库区及下游 S105 跨河桥' },
    ],
    monitoringChannels: [
      { id: 'liujiaxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'dam-gravity' },
      { id: 'liujiaxia-ch-inflow', name: '黄河/洮河入库流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'dam-aux-crest' },
      { id: 'liujiaxia-ch-spillway', name: '五孔联合泄洪流量', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'spillway-3bay' },
      { id: 'liujiaxia-ch-seepage', name: '重力坝扬压力监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'dam-gravity' },
      { id: 'liujiaxia-ch-power', name: '1,660 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse-hybrid' },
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
      { id: 'gbx-cam-powerhouse', name: '右岸 1,500 MW 厂房与明管 #03', group: 'powerhouse', groupLabel: '发电厂房', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'powerhouse', note: '5 条压力钢管、砖红地面厂房与 330 kV GIS 开关站' },
      { id: 'gbx-cam-intake', name: '右岸进水口与库区 #04', group: 'intake', groupLabel: '引水库区', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'intake-tower', note: '2005 m 正常蓄水位库面与右岸 5 机联合进水口' },
    ],
    monitoringChannels: [
      { id: 'gongboxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'dam-crest' },
      { id: 'gongboxia-ch-inflow', name: '入库断面流量计', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'intake-tower' },
      { id: 'gongboxia-ch-spillway', name: '左岸溢洪道出流', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'spillway-chute' },
      { id: 'gongboxia-ch-seepage', name: '堆石坝沉降与渗流', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'rockfill-slope' },
      { id: 'gongboxia-ch-power', name: '1,500 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse' },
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
    simLevelMinM: 2170.0,
    simLevelMaxM: 2184.0,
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
      { id: 'lijiaxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'dam-arch' },
      { id: 'lijiaxia-ch-inflow', name: '黄河入库流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'dam-cranes' },
      { id: 'lijiaxia-ch-spillway', name: '四孔溢洪总泄流量', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'spillway-chute' },
      { id: 'lijiaxia-ch-deform', name: '双曲拱坝应力变形', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'dam-arch' },
      { id: 'lijiaxia-ch-power', name: '2,000 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse' },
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
    defaultSimLevelM: 3320.0,
    simLevelMinM: 3275.0,
    simLevelMaxM: 3328.0,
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
      { id: 'shitouxia-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'upstream-face' },
      { id: 'shitouxia-ch-inflow', name: '大通河入库流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'dam-crest' },
      { id: 'shitouxia-ch-spillway', name: '三孔溢洪道泄流量', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'spillway-chute' },
      { id: 'shitouxia-ch-seepage', name: '面板堆石坝渗流位移', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'rockfill-slope' },
      { id: 'shitouxia-ch-power', name: '90 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse' },
    ],
  },
  maerdang: {
    siteId: 'maerdang',
    displayName: '玛尔挡水电站',
    shortBadge: '1:1 实景',
    metaUrl: 'scenes/maerdang/scene.meta.json',
    loadingLabel: '正在加载玛尔挡 1:1 实景 DEM 枢纽',
    terrainNoticeSummary: 'GLO-30 DEM 3.2 km + Sentinel-2 10 m · 211 m 高原面板堆石坝 · 右岸3孔430 m 陡槽溢洪 · 2,320 MW 地下厂房与 750 kV GIS',
    gateCount: 3,
    defaultSimLevelM: 3275.0,
    simLevelMinM: 3240.0,
    simLevelMaxM: 3280.0,
    fallbackParts: maerdangDemParts,
    partCameraView: {
      'spillway-chute': 'river',
      'intake-tower': 'reservoir',
      'upstream-face': 'reservoir',
      powerhouse: 'river',
      'downstream-bridge': 'river',
    },
    cameras: [
      { id: 'med-cam-dam', name: '211 m 高原面板堆石坝 #01', group: 'dam', groupLabel: '大坝枢纽', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'dam', partId: 'rockfill-slope', note: '黄河海拔最高 211 m CFRD 堆石坝下游坡与 3282 m 坝顶' },
      { id: 'med-cam-spillway', name: '右岸三孔 430 m 溢洪道 #02', group: 'spillway', groupLabel: '泄洪设施', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'spillway-chute', note: '三孔溢洪道控制闸室、长陡槽与末端高水头挑流区' },
      { id: 'med-cam-intake', name: '五机进水塔与高原库区 #03', group: 'intake', groupLabel: '引水库区', status: 'unknown', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'reservoir', partId: 'intake-tower', note: '3275 m 高原翡翠库区、5 机联合引水塔与上游面板' },
      { id: 'med-cam-tailrace', name: '地下厂房尾水与 750 kV GIS #04', group: 'powerhouse', groupLabel: '发电变电', status: 'offline', statusLabel: '未接入', resolutionLabel: '待接入', cameraView: 'river', partId: 'powerhouse', note: '2,320 MW 地下厂房尾水出口、跨河大桥及 750 kV GIS 站' },
    ],
    monitoringChannels: [
      { id: 'maerdang-ch-level', name: '坝前库水位站', category: '水情测报', readingLabel: '—', unit: 'm', status: 'unknown', statusLabel: '待接入', partId: 'upstream-face' },
      { id: 'maerdang-ch-inflow', name: '黄河上游入库流量', category: '水情测报', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'intake-tower' },
      { id: 'maerdang-ch-spillway', name: '三孔溢洪道总出流', category: '泄洪调度', readingLabel: '—', unit: 'm³/s', status: 'unknown', statusLabel: '待接入', partId: 'spillway-chute' },
      { id: 'maerdang-ch-seepage', name: '211 m 堆石坝沉降监测', category: '大坝安全', readingLabel: '—', unit: 'mm', status: 'offline', statusLabel: '未连接', partId: 'rockfill-slope' },
      { id: 'maerdang-ch-power', name: '2,320 MW 机组工况', category: '机电工况', readingLabel: '—', unit: 'MW', status: 'offline', statusLabel: '未连接', partId: 'powerhouse' },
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
