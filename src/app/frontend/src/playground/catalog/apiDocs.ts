import { buildFullSfc } from './codegen'
import type { StudioComponentApiDoc, StudioFamilyId } from './types'

type DocFactory = (family: StudioFamilyId) => StudioComponentApiDoc

function isSp(family: StudioFamilyId): boolean {
  return family === 'scientific-pro'
}

export const COMPONENT_API_FACTORIES: Record<string, DocFactory> = {
  'twin-layout': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const headerTag = sp
      ? `<ScientificHeader title="流域水文与生态数字孪生工作台" variant="SP-H01" status="demo" status-label="DEMO" />`
      : `<TwinHeader title="黄河上游智慧水库数字孪生平台" variant="wing-armada" fx="full" status="normal" />`
    const panelFrame = sp ? 'SP-P03' : 'P03'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinLayout
    template="${sp ? 'L01' : 'L02'}"
    v-model:left-collapsed="leftCollapsed"
    v-model:right-collapsed="rightCollapsed"
    :show-timeline="true"
  >
    <template #header>${headerTag}</template>
    <template #scene><!-- 空间画布 / GIS 引擎视图插槽 --></template>
    <template #left>
      <TwinPanel title="空间图层树" frame-style="${panelFrame}" />
    </template>
    <template #right>
      <TwinPanel title="断面指标监测" frame-style="${panelFrame}" />
    </template>
    <template #timeline>
      <TwinTimeController v-model="cursor" v-model:playing="playing" />
    </template>
  </TwinLayout>
</TwinStyleScope>`
    return {
      component: 'TwinLayout',
      summary: sp
        ? '科研 GIS 与空间分析大屏布局骨架，提供双侧悬浮（SP-L01）与单侧分析工作台（SP-L03），保证中央地图区域清晰可交互。'
        : '大屏数字孪生通用布局骨架，内置 L01–L06 六种经典空间监测与多画面网格模板，侧栏支持独立折叠与事件隔离。',
      useCases: sp
        ? ['双侧悬浮科研 GIS 工作台（SP-L01）', '单侧分析栏 + 大画幅地图检视（SP-L03）', '多视口自适应科研监测界面']
        : ['流域综合态势双侧悬浮大屏（L01）', '单体水库全功能控制台（L02）', '多画面视频监控与全网格遥测看板（L05 / L06）'],
      propsTable: [
        { name: 'template', type: "'L01' | 'L02' | 'L03' | 'L04' | 'L05' | 'L06'", defaultVal: "'L01'", desc: '布局模板类型（Scientific Pro 首批重点验证 L01 / L03）' },
        { name: 'leftCollapsed / rightCollapsed', type: 'boolean', defaultVal: 'false', desc: '左右侧栏独立折叠状态，支持 v-model 双向绑定' },
        { name: 'showLeft / showRight', type: 'boolean', defaultVal: 'true', desc: '按需显隐左侧栏/右侧栏插槽（如异常恢复页或聚焦单侧视图）' },
        { name: 'collapsibleSidebars', type: 'boolean', defaultVal: 'true', desc: '是否渲染侧栏折叠切换按钮' },
        { name: 'showTimeline', type: 'boolean', defaultVal: 'false', desc: '按需开启底部时间轴悬浮槽位' },
        { name: 'singleSide', type: "'left' | 'right'", defaultVal: "'left'", desc: 'L03 单侧工作台时指定侧栏停靠方向' },
        { name: 'gridPreset', type: "'1x1' | '2x2' | '3x2'", defaultVal: "'2x2'", desc: 'L05 多画面内容网格预设' },
        { name: 'contained', type: 'boolean', defaultVal: 'false', desc: '内嵌容器模式（相对父容器定位，而非 100vw/100vh 视口定位）' },
      ],
      eventsTable: [
        { name: 'update:leftCollapsed', payload: 'boolean', desc: '左侧栏展开/折叠切换时触发' },
        { name: 'update:rightCollapsed', payload: 'boolean', desc: '右侧栏展开/折叠切换时触发' },
      ],
      slotsTable: [
        { name: 'header', desc: '顶部栏插槽（工业系列使用 TwinHeader，科研系列使用 ScientificHeader）' },
        { name: 'scene / scene-overlay', desc: '底层全屏 GIS/3D 空间画布与空间叠加层（指针事件默认直通）' },
        { name: 'left / right', desc: '左右等高悬浮面板栏，支持内部独立滚动' },
        { name: 'toolbar / popover / timeline / bottom', desc: '地图工具条、空间详情浮窗、时间轴与底栏快捷条' },
      ],
      typeDecls: [
        "export type TwinLayoutId = 'L01' | 'L02' | 'L03' | 'L04' | 'L05' | 'L06'",
        "export type TwinGridPreset = '1x1' | '2x2' | '3x2'",
      ],
      restrictions: [
        '中央 #scene 区域严禁被全屏透明遮罩阻塞 pointer-events；侧栏与浮窗各自维护局部交互层。',
        '1366×768 窄屏下自动收缩侧栏宽度，建议重要地图视图保持 ≥ 55% 中央无遮挡比例。',
      ],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinLayout', sp ? 'ScientificHeader' : 'TwinHeader', 'TwinPanel', 'TwinTimeController'],
        scriptBody: `const leftCollapsed = ref(false)\nconst rightCollapsed = ref(false)\nconst cursor = ref(720)\nconst playing = ref(false)`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-header': () => {
    const snippet = `<TwinStyleScope theme="industrial-hud" family="industrial-hud">
  <TwinHeader
    title="黄河上游智慧水库数字孪生平台"
    variant="wing-armada"
    fx="full"
    pulse-mode="single"
    timestamp="2026.12.01 11:00:00"
    status="normal"
    status-label="系统运行正常"
  />
</TwinStyleScope>`
    return {
      component: 'TwinHeader',
      summary: '工业科技系列一体式 1:1 SVG 顶部标题栏，内置 13 款造型（4 全幅对称双翼 + 6 简约居中 + 3 左锚定分栏）、三档光效引擎与 DataV 风格可调方向脉冲。',
      useCases: ['数字孪生大屏顶部主标题栏', '指挥中心多主题工业控制台顶栏', '左锚定返回/业务切换分栏式顶栏'],
      propsTable: [
        { name: 'title', type: 'string', defaultVal: "''", desc: '主标题文本（超长自动省略，不破坏几何居中）' },
        { name: 'subtitle', type: 'string', defaultVal: "''", desc: '可选英文/辅助副标题' },
        { name: 'variant', type: 'TwinHeaderVariant (13 styles)', defaultVal: "'reactor-spine'", desc: '13 款一体式顶栏造型预设' },
        { name: 'fx', type: "'none' | 'subtle' | 'full'", defaultVal: "'full'", desc: '素雅平面 / 立体悬垂 / 满配流动光效三档切换' },
        { name: 'pulseMode', type: "'single' | 'symmetric' | 'off'", defaultVal: "'single'", desc: '5 阶羽化渐变脉冲：单向 / 镜像对称 / 关闭' },
        { name: 'timestamp', type: 'string', defaultVal: "''", desc: '右侧等宽实时时间字符串' },
        { name: 'status / statusLabel', type: 'TwinStatusKind / string', defaultVal: 'undefined', desc: '系统运行状态徽标与文案' },
        { name: 'showBrandMark / compact / animated', type: 'boolean', defaultVal: 'true / false / true', desc: '品牌几何标识、紧凑高度与动画总开关' },
      ],
      eventsTable: [],
      slotsTable: [
        { name: 'brand', desc: '自定义左侧品牌图标' },
        { name: 'left', desc: '左翼返回按钮或导航插槽' },
        { name: 'center', desc: '分栏型顶栏居中业务/态势插槽' },
        { name: 'actions / right', desc: '右侧操作按钮与自定义状态扩展插槽' },
      ],
      typeDecls: [
        "export type TwinHeaderFx = 'none' | 'subtle' | 'full'",
        "export type TwinHeaderPulseMode = 'single' | 'symmetric' | 'off'",
        "export type TwinHeaderVariant = 'wing-armada' | 'telemetry-circuit' | 'radar-horizon' | 'cyber-turbine' | 'reactor-spine' | 'command-console' | 'truss-visor' | 'horizon-ribbon' | 'minimal-tactical' | 'crystal-arch' | 'left-forge' | 'left-split' | 'split-bay'",
      ],
      restrictions: [
        '仅适用于 Industrial HUD 工业系列（4 套深色工业主题）；科研浅色项目请使用平级的 ScientificHeader。',
        '向下悬垂画布设置 pointer-events: none，不拦截下方三维画布点击。',
      ],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinHeader', 'TwinButton'],
        typeImports: ['TwinHeaderVariant', 'TwinHeaderFx', 'TwinHeaderPulseMode'],
        scriptBody: `const variant = ref<TwinHeaderVariant>('wing-armada')
const fx = ref<TwinHeaderFx>('full')
const pulseMode = ref<TwinHeaderPulseMode>('single')`,
        template: `  <TwinStyleScope theme="industrial-hud" family="industrial-hud">
    <TwinHeader
      title="黄河上游智慧水库数字孪生平台"
      :variant="variant"
      :fx="fx"
      :pulse-mode="pulseMode"
      timestamp="2026.12.01 11:00:00"
      status="normal"
      status-label="系统运行正常"
    >
      <template #actions>
        <TwinButton variant="wireframe" size="sm" @click="fx = fx === 'full' ? 'subtle' : 'full'">
          切换光效档位
        </TwinButton>
      </template>
    </TwinHeader>
  </TwinStyleScope>`,
      }),
    }
  },

  'scientific-header': () => {
    const snippet = `<TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
  <ScientificHeader
    title="流域水文与生态数字孪生工作台"
    variant="SP-H01"
    timestamp="2026-12-01 10:40"
    status="normal"
    status-label="连接正常"
  >
    <template #actions>
      <TwinButton variant="sp-outline" size="sm">数据导出</TwinButton>
      <TwinButton variant="sp-solid" size="sm">新建对比</TwinButton>
    </template>
  </ScientificHeader>
</TwinStyleScope>`
    return {
      component: 'ScientificHeader',
      summary: '现代科研系列纯 DOM/CSS 顶部标题栏，提供左品牌（SP-H01）、几何居中（SP-H02）与对象上下文+可开关工具带（SP-H03）三种候选造型，零机械装甲 SVG。',
      useCases: ['科研 GIS 与水文分析桌面工作台顶栏', '需要精确居中标题的学术/监测专题平台', '带当前监测对象上下文与独立快捷工具带的子视图'],
      propsTable: [
        { name: 'title', type: 'string', defaultVal: '必填', desc: '主标题文本（超长自动单行截断并附带原生 title 提示）' },
        { name: 'variant', type: "'SP-H01' | 'SP-H02' | 'SP-H03'", defaultVal: "'SP-H01'", desc: '左品牌科研栏 / 几何居中栏 / 对象上下文栏' },
        { name: 'subtitle', type: 'string', defaultVal: "''", desc: '可选次级说明文案（主要配合 SP-H02）' },
        { name: 'contextLabel', type: 'string', defaultVal: "''", desc: 'SP-H03 对象上下文面包屑标签（如断面/工况名称）' },
        { name: 'showUtilityBand', type: 'boolean', defaultVal: 'false', desc: '是否展开 SP-H03 次级独立工具带（仅渲染 #utility 插槽内容）' },
        { name: 'timestamp', type: 'string', defaultVal: "''", desc: '右侧等宽时间戳' },
        { name: 'status / statusLabel', type: 'TwinStatusKind / string', defaultVal: 'undefined', desc: '柔和语义状态徽标' },
      ],
      eventsTable: [],
      slotsTable: [
        { name: 'brand / left', desc: '自定义左侧轻品牌图标与左侧返回/目录控件' },
        { name: 'center', desc: '自定义居中区域覆盖' },
        { name: 'actions / right', desc: '右侧快捷操作按钮与元信息扩展槽位' },
        { name: 'utility', desc: 'SP-H03 独立次级工具带内容（默认关闭，不虚构假菜单）' },
      ],
      typeDecls: [
        "export type ScientificHeaderVariant = 'SP-H01' | 'SP-H02' | 'SP-H03'",
        'export interface ScientificHeaderProps { title: string; variant?: ScientificHeaderVariant; subtitle?: string; contextLabel?: string; showUtilityBand?: boolean; timestamp?: string; status?: TwinStatusKind; statusLabel?: string }',
      ],
      restrictions: [
        '当前处于 Candidate 候选状态，需配合 TwinStyleScope(family="scientific-pro") 或全局 scientific-pro 家族使用。',
        '当 SP-H03 展开 #utility 工具带并嵌入 TwinLayout 时，请将布局的 --twin-header-height 同步为 102px 以避免侧栏重叠。',
      ],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'ScientificHeader', 'TwinButton'],
        typeImports: ['ScientificHeaderVariant'],
        scriptBody: `const variant = ref<ScientificHeaderVariant>('SP-H01')
const showUtility = ref(false)

function handleExport() {
  console.info('export requested')
}`,
        template: `  <TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
    <ScientificHeader
      title="流域水文与生态数字孪生工作台"
      :variant="variant"
      context-label="示例断面 HYD-01 · 汛期工况"
      :show-utility-band="showUtility"
      timestamp="2026-12-01 10:40"
      status="normal"
      status-label="连接正常"
    >
      <template #actions>
        <TwinButton variant="sp-outline" size="sm" @click="handleExport">数据导出</TwinButton>
        <TwinButton variant="sp-solid" size="sm" @click="showUtility = !showUtility">切换工具带</TwinButton>
      </template>
      <template #utility>
        <span>SP-H03 独立上下文工具带内容</span>
      </template>
    </ScientificHeader>
  </TwinStyleScope>`,
      }),
    }
  },

  'twin-panel': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const frame = sp ? 'SP-P03' : 'P03'
    const titleStyle = sp ? 'SP-T03' : 'T05'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinPanel
    title="水文监测信息"
    frame-style="${frame}"
    title-style="${titleStyle}"
    ${sp ? 'unit="m" updated-at="10:40"' : ':animated="true"'}
    collapsible
    v-model:collapsed="collapsed"
  >
    <TwinMetric label="示例断面水位" :value="2594.62" unit="m" :trend="0.34" demo />
  </TwinPanel>
</TwinStyleScope>`
    return {
      component: 'TwinPanel',
      summary: sp
        ? '科研浅色面板容器，自动跳过工业 SVG 渲染，提供纯白卡片（SP-P01）、无框分节（SP-P02）、高不透明地图浮层（SP-P03）与对象检视面板（SP-P04）。'
        : '工业控制台面板容器，边框（P01–P10）与标题（T01–T08）完全解耦，采用 ResizeObserver 1:1 非拉伸 SVG 边框，内置折叠、加载骨架与空状态。',
      useCases: sp
        ? ['侧栏与非地图工作区标准纯白卡片（SP-P01）', '避免卡片套卡片的无框分节数据区（SP-P02）', '覆盖明/暗地图底图的高不透明浮层（SP-P03）', 'GIS 点位与设施属性检视器（SP-P04）']
        : ['大屏左右侧栏主容器（P01–P06）', '半透明 GIS 地图叠层面板（P07）', '高密度实时遥测监测框（P08）'],
      propsTable: [
        { name: 'title / subtitle', type: 'string', defaultVal: "''", desc: '主标题与可选副标题' },
        { name: 'frameStyle', type: sp ? "'SP-P01' | 'SP-P02' | 'SP-P03' | 'SP-P04'" : "'P01'..'P10'", defaultVal: sp ? "'SP-P01'" : 'auto', desc: '面板容器边框与表面形态' },
        { name: 'titleStyle', type: sp ? "'SP-T01' | 'SP-T02' | 'SP-T03'" : "'T01'..'T08'", defaultVal: sp ? "'SP-T01'" : "'T01'", desc: '解耦的标题样式（可自由组合）' },
        { name: 'unit / updatedAt', type: 'string', defaultVal: "''", desc: '元信息单位标签与更新时间（配合 SP-T03）' },
        { name: 'opacity', type: 'number', defaultVal: '随主题', desc: '面板背景不透明度（Scientific Pro 下限锁定 0.92 保障可读性）' },
        { name: 'collapsible / collapsed', type: 'boolean', defaultVal: 'false', desc: '平滑折叠/展开与 v-model:collapsed 双向绑定' },
        { name: 'loading / empty / emptyText', type: 'boolean / string', defaultVal: 'false / 暂无数据', desc: '内置加载骨架遮罩与空数据占位态' },
        { name: 'animated', type: 'boolean', defaultVal: 'false', desc: '工业系列流光动效开关（科研系列自动静默无循环光效）' },
      ],
      eventsTable: [
        { name: 'update:collapsed', payload: 'boolean', desc: '折叠态变更（v-model）' },
        { name: 'toggle', payload: 'boolean', desc: '点击折叠按钮后触发' },
      ],
      slotsTable: [
        { name: 'header / icon / extra', desc: '自定义整行标题、左侧图标与右侧操作区' },
        { name: 'default / empty / footer', desc: '主体内容、自定义空状态与底部动作栏' },
      ],
      typeDecls: [
        "export type TwinPanelFrameId = 'P01' | 'P02' | 'P03' | 'P04' | 'P05' | 'P06' | 'P07' | 'P08' | 'P09' | 'P10'",
        "export type ScientificPanelVariant = 'SP-P01' | 'SP-P02' | 'SP-P03' | 'SP-P04'",
      ],
      restrictions: sp
        ? ['SP-P03 浮层不透明度下限为 0.92，确保在深色高对比底图上仍保持 16:1 正文可读性。', '所有 SP-P* 样式不加载工业 SVG 边框或切角遮罩。']
        : ['所有工业装饰层均为 pointer-events: none，不得在边框 SVG 上绑定鼠标事件。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinPanel', 'TwinMetric'],
        scriptBody: 'const collapsed = ref(false)',
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-section-title': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const styleId = sp ? 'SP-T03' : 'T01'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinSectionTitle
    title="断面水文观测过程"
    title-style="${styleId}"
    ${sp ? 'unit="m / m³/s" updated-at="10:40"' : 'subtitle="HYDROLOGY TELEMETRY"'}
    status="normal"
    status-label="正常"
  />
</TwinStyleScope>`
    return {
      component: 'TwinSectionTitle',
      summary: sp
        ? '科研系列独立分节标题组件，提供克制文本（SP-T01）、细线短蓝强调（SP-T02）与带单位/时间元信息（SP-T03），240px 窄容器安全换行不遮挡折叠按钮。'
        : '与面板边框完全解耦的 8 款工业风标题装饰（T01 铭牌至 T08 紧凑监测），支持左/居中对齐、图标、状态徽标与右侧操作区。',
      useCases: ['面板头部标题或页面内部分节标题', '带单位、时间戳与状态标签的科研监测栏头'],
      propsTable: [
        { name: 'title / subtitle', type: 'string', defaultVal: "''", desc: '主标题与可选副标题' },
        { name: 'titleStyle', type: sp ? "'SP-T01' | 'SP-T02' | 'SP-T03'" : "'T01'..'T08'", defaultVal: sp ? "'SP-T01'" : "'T01'", desc: '标题视觉风格编号' },
        { name: 'unit / updatedAt / badge', type: 'string', defaultVal: "''", desc: '元信息单位标签、更新时间与辅助徽章' },
        { name: 'status / statusLabel', type: 'TwinStatusKind / string', defaultVal: 'undefined', desc: '内联状态标签' },
        { name: 'align', type: "'left' | 'center'", defaultVal: "'left'", desc: '标题对齐方式' },
      ],
      eventsTable: [],
      slotsTable: [
        { name: 'default / icon / extra', desc: '自定义标题节点、前置图标与右侧操作区' },
      ],
      typeDecls: [
        "export type TwinTitleStyleId = 'T01' | 'T02' | 'T03' | 'T04' | 'T05' | 'T06' | 'T07' | 'T08'",
        "export type ScientificTitleVariant = 'SP-T01' | 'SP-T02' | 'SP-T03'",
      ],
      restrictions: ['标题样式与面板边框完全解耦，可独立在页面任意分区使用。'],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinSectionTitle'],
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-divider': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const styleId = sp ? 'SP-D01' : 'D02'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinDivider divider-style="${styleId}" label="${sp ? '基础观测分区' : 'TELEMETRY SECTION'}" />
</TwinStyleScope>`
    return {
      component: 'TwinDivider',
      summary: sp
        ? '中性 1px 精细分隔线（SP-D01），支持居中/左对齐分节标签，无发光无扫光。'
        : '4 款工业科技装饰分隔线（D01 水平光轨 / D02 标尺刻度 / D03 节点连线 / D04 极简微线）。',
      useCases: ['面板内部分节与指标分组', '无框分节面板（SP-P02）的数据块区隔'],
      propsTable: [
        { name: 'dividerStyle', type: sp ? "'SP-D01'" : "'D01' | 'D02' | 'D03' | 'D04'", defaultVal: sp ? "'SP-D01'" : "'D01'", desc: '分隔线视觉样式' },
        { name: 'label', type: 'string', defaultVal: "''", desc: '可选分节文字标签' },
        { name: 'align', type: "'left' | 'center' | 'right'", defaultVal: "'center'", desc: '标签位置' },
      ],
      eventsTable: [],
      slotsTable: [{ name: 'default', desc: '自定义标签插槽' }],
      typeDecls: [
        "export type TwinDividerStyleId = 'D01' | 'D02' | 'D03' | 'D04'",
        "export type ScientificDividerVariant = 'SP-D01'",
      ],
      restrictions: ['纯装饰性分隔组件，默认设置 role="separator"。'],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinDivider'],
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-button': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const variant = sp ? 'sp-solid' : 'armor'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinButton variant="${variant}" size="md" :loading="loading" @click="onSubmit">
    ${sp ? '导出断面数据' : '执行同步指令'}
  </TwinButton>
</TwinStyleScope>`
    return {
      component: 'TwinButton',
      summary: sp
        ? '科研软件按钮体系：实心主按钮（SP-B01，#245DB5 对比度 6.35:1）、白底描边次按钮（SP-B02）与文本/图标按钮（SP-B03），覆盖 28/32/36px 三档尺寸与全状态。'
        : '5 类工业风交互按钮（斜切 chamfer / 装甲护角 armor / 能量导轨 energy-rail / 简约线框 wireframe / 分段圆环 icon-ring），支持 6 种语义色与加载态。',
      useCases: ['页面主操作（保存/导出/新建对比）', '次级筛选与工具栏图标动作', '危险确认操作（tone="danger"）'],
      propsTable: [
        { name: 'variant', type: sp ? "'sp-solid' | 'sp-outline' | 'sp-ghost'" : "'chamfer' | 'armor' | 'energy-rail' | 'wireframe' | 'icon-ring'", defaultVal: "'chamfer'", desc: '按钮视觉造型' },
        { name: 'tone', type: "'accent' | 'primary' | 'neutral' | 'success' | 'warning' | 'danger'", defaultVal: "'accent'", desc: '按钮语义色' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", defaultVal: "'md'", desc: '尺寸：28px / 32–34px / 36–40px' },
        { name: 'selected / loading / disabled / block', type: 'boolean', defaultVal: 'false', desc: '选中态、旋转加载态、禁用态与通栏宽度' },
      ],
      eventsTable: [{ name: 'click', payload: 'MouseEvent', desc: '点击按钮触发（disabled/loading 时自动阻断）' }],
      slotsTable: [
        { name: 'default', desc: '按钮主文本' },
        { name: 'icon', desc: '左侧图标插槽（加载中自动替换为旋转器）' },
      ],
      typeDecls: [
        "export type TwinButtonVariant = 'chamfer' | 'armor' | 'energy-rail' | 'wireframe' | 'icon-ring' | 'sp-solid' | 'sp-outline' | 'sp-ghost'",
        "export type TwinButtonTone = 'accent' | 'primary' | 'neutral' | 'success' | 'warning' | 'danger'",
      ],
      restrictions: ['纯图标按钮（无文本插槽）必须传入 ariaLabel 以满足键盘和读屏无障碍要求。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinButton'],
        scriptBody: `const loading = ref(false)
function onSubmit() {
  loading.value = true
  setTimeout(() => { loading.value = false }, 600)
}`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-select': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinSelect v-model="selectedZone" :options="options" placeholder="请选择流域子区" />
</TwinStyleScope>`
    return {
      component: 'TwinSelect',
      summary: '基于 Element Plus ElSelect 封装的下拉选择器，自动识别所处 TwinStyleScope 并对下拉弹层（.twin-sp-popper）实施跨系列隔离，不污染其他风格。',
      useCases: ['流域子区/测站下拉筛选', '工况与时间粒度选择'],
      propsTable: [
        { name: 'modelValue', type: 'string | number | undefined', defaultVal: 'undefined', desc: '当前选中值（v-model）' },
        { name: 'options', type: 'TwinSelectOption[]', defaultVal: '[]', desc: '选项列表 { label, value, disabled? }' },
        { name: 'placeholder / clearable / disabled', type: 'string / boolean', defaultVal: "'请选择' / false / false", desc: '占位文本、清除按钮与禁用状态' },
        { name: 'size', type: "'small' | 'default' | 'large'", defaultVal: "'default'", desc: 'Element Plus 控件尺寸' },
      ],
      eventsTable: [
        { name: 'update:modelValue / change', payload: 'string | number | undefined', desc: '选项变化时触发' },
      ],
      slotsTable: [],
      typeDecls: ['export interface TwinSelectOption { label: string; value: string | number; disabled?: boolean }'],
      restrictions: ['内部复用 Element Plus 下拉键盘导航与虚拟定位，Scientific Pro 作用域下自动附加 .twin-sp-popper 防止深色弹层样式泄漏。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinSelect'],
        scriptBody: `const selectedZone = ref('zone-a')
const options = [
  { label: '示例流域子区 A（DEMO）', value: 'zone-a' },
  { label: '示例流域子区 B（DEMO）', value: 'zone-b' },
]`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-segmented': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinSegmented v-model="granularity" :options="options" size="sm" />
</TwinStyleScope>`
    return {
      component: 'TwinSegmented',
      summary: '带平滑滑动指示块的分段选择器，用于 2–5 个互斥选项的平级切换（如时间粒度、统计维度、底图模式）。',
      useCases: ['小时/逐日/月均聚合粒度切换', '图表面板模式切换'],
      propsTable: [
        { name: 'modelValue', type: 'string', defaultVal: '必填', desc: '当前选中项值（v-model）' },
        { name: 'options', type: 'TwinSegmentedOption[]', defaultVal: '[]', desc: '分段选项数组 { value, label, disabled? }' },
        { name: 'size', type: "'sm' | 'md'", defaultVal: "'md'", desc: '控件高度尺寸' },
      ],
      eventsTable: [{ name: 'update:modelValue / change', payload: 'string', desc: '切换分段选项时触发' }],
      slotsTable: [],
      typeDecls: ['export interface TwinSegmentedOption { value: string; label: string; disabled?: boolean }'],
      restrictions: ['建议分段数不超过 5 项，超多选项请改用 TwinSelect。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinSegmented'],
        scriptBody: `const granularity = ref('hour')
const options = [
  { value: 'hour', label: '小时' },
  { value: 'day', label: '逐日' },
  { value: 'month', label: '月均' },
]`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-switch': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinSwitch v-model="enabled" label="${sp ? '缺测断线' : '边缘流光'}" />
</TwinStyleScope>`
    return {
      component: 'TwinSwitch',
      summary: sp
        ? '圆润胶囊式科研布尔开关（36×20px 轨道 + 16px 纯白圆滑块），清晰区分开/关与禁用态。'
        : '机械拨片式工业开关（内置 ON/OFF 刻度与金属抓纹），支持 sm/md 尺寸与键盘 Space/Enter 切换。',
      useCases: ['图表缺测断线开关', '动效/图层辅助选项启停'],
      propsTable: [
        { name: 'modelValue', type: 'boolean', defaultVal: 'false', desc: '开关状态（v-model）' },
        { name: 'label', type: 'string', defaultVal: "''", desc: '右侧描述文字' },
        { name: 'activeText / inactiveText', type: 'string', defaultVal: "'ON' / 'OFF'", desc: '工业轨道内部文字（科研胶囊态自动隐藏）' },
        { name: 'size / disabled', type: "'sm' | 'md' / boolean", defaultVal: "'md' / false", desc: '尺寸与禁用状态' },
      ],
      eventsTable: [{ name: 'update:modelValue / change', payload: 'boolean', desc: '切换布尔值时触发' }],
      slotsTable: [],
      typeDecls: ['export interface TwinSwitchProps { modelValue: boolean; label?: string; size?: "sm" | "md"; disabled?: boolean }'],
      restrictions: ['组件使用原生 button role="switch" 与 aria-checked，完整支持键盘访问。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinSwitch'],
        scriptBody: 'const enabled = ref(true)',
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-checkbox': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinCheckbox v-model="checked" :indeterminate="indeterminate" label="显示高程等值线" />
</TwinStyleScope>`
    return {
      component: 'TwinCheckbox',
      summary: sp
        ? '无冗余外框的科研行内复选框（16×16px 4px 圆角），支持勾选、半选（indeterminate）与禁用态。'
        : '斜切工业复选框，支持完整勾选、半选态与禁用态。',
      useCases: ['多条件筛选勾选', '图层分组全选/半选状态'],
      propsTable: [
        { name: 'modelValue', type: 'boolean', defaultVal: 'false', desc: '是否选中（v-model）' },
        { name: 'indeterminate', type: 'boolean', defaultVal: 'false', desc: '半选状态（用于父级分组）' },
        { name: 'label / disabled', type: 'string / boolean', defaultVal: "'' / false", desc: '标签文案与禁用态' },
      ],
      eventsTable: [{ name: 'update:modelValue / change', payload: 'boolean', desc: '状态变化时触发' }],
      slotsTable: [{ name: 'default', desc: '自定义右侧标签内容' }],
      typeDecls: ['export interface TwinCheckboxProps { modelValue: boolean; indeterminate?: boolean; label?: string; disabled?: boolean }'],
      restrictions: ['半选态通过 aria-checked="mixed" 表达语义。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinCheckbox'],
        scriptBody: 'const checked = ref(true)\nconst indeterminate = ref(false)',
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-slider': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinSlider v-model="threshold" label="断面采样阈值" unit="%" :min="0" :max="100" :step="1" show-ticks />
</TwinStyleScope>`
    return {
      component: 'TwinSlider',
      summary: sp
        ? '4px 细圆轨 + 16px 纯白蓝边圆形滑块，配合顶部等宽实时读数与可选刻度。'
        : '工业精密滑块控件，支持步进、单位读数、刻度标尺与键盘方向键调节。',
      useCases: ['采样阈值/透明度/等值距连续调节', '工程参数与闸门开度模拟输入'],
      propsTable: [
        { name: 'modelValue', type: 'number', defaultVal: '0', desc: '当前数值（v-model）' },
        { name: 'min / max / step', type: 'number', defaultVal: '0 / 100 / 1', desc: '量程与步进精度' },
        { name: 'label / unit / showTicks', type: 'string / string / boolean', defaultVal: "'' / '' / false", desc: '参数名、单位与最小/中/最大刻度' },
        { name: 'disabled', type: 'boolean', defaultVal: 'false', desc: '禁用交互' },
      ],
      eventsTable: [{ name: 'update:modelValue / change', payload: 'number', desc: '拖拽或键盘调节时触发' }],
      slotsTable: [],
      typeDecls: ['export interface TwinSliderProps { modelValue: number; min?: number; max?: number; step?: number; label?: string; unit?: string; showTicks?: boolean; disabled?: boolean }'],
      restrictions: ['滑块读数自动使用 tabular-nums 防止数字跳动。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinSlider'],
        scriptBody: 'const threshold = ref(64)',
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-metric': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinMetric
    label="示例断面水位"
    :value="2594.62"
    unit="m"
    :precision="2"
    :trend="0.34"
    observed-at="10:40"
    ${sp ? 'display-style="standard"' : 'display-style="ring" :progress="78.4"'}
    demo
  />
</TwinStyleScope>`
    return {
      component: 'TwinMetric',
      summary: sp
        ? '科研平面核心指标卡（SP-M01）与紧凑微折线卡（SP-M02），强制等宽数字（tabular-nums）、时间戳与缺测 “—” 语义，绝不伪造补零。'
        : '10 类工业数据指标卡（M01 标准至 M10 紧凑），内置 rAF 平滑数字补间、SVG 微折线、环形/进度/LED 刻度与完整数据质量态。',
      useCases: ['核心水文指标卡与趋势对比', '缺测/过期/异常数据状态诚实呈现'],
      propsTable: [
        { name: 'label / value / unit', type: 'string / number | null / string', defaultVal: "'' / null / ''", desc: '指标名称、观测值与物理单位' },
        { name: 'displayStyle', type: 'TwinMetricDisplayStyle (10 styles)', defaultVal: "'standard'", desc: '指标展示形态（科研系列主推 standard / sparkline / compact）' },
        { name: 'quality', type: "'valid' | 'missing' | 'stale' | 'invalid'", defaultVal: "'valid'", desc: '数据质量状态；missing/invalid 自动渲染 “—”' },
        { name: 'trend / observedAt / sparkline', type: 'number / string / number[]', defaultVal: 'undefined', desc: '环比变化量、观测时间戳与内联微折线序列' },
        { name: 'progress / max / animate / demo', type: 'number / number / boolean', defaultVal: 'null / 100 / true / false', desc: '进度/环占比、数字补间与示例标识' },
      ],
      eventsTable: [],
      slotsTable: [{ name: 'icon / sparkline / extra', desc: '图标、自定义微图与右上角状态覆写插槽' }],
      typeDecls: [
        "export type TwinDataQuality = 'valid' | 'missing' | 'stale' | 'invalid'",
        "export type TwinMetricDisplayStyle = 'standard' | 'hero' | 'icon-kpi' | 'unit-split' | 'trend-delta' | 'sparkline' | 'progress' | 'ring' | 'scale' | 'compact'",
      ],
      restrictions: ['当 value 为 null 或 quality 为 missing/invalid 时强制渲染 “—”，禁止将其转换为 0。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinMetric'],
        scriptBody: 'const level = ref<number | null>(2594.62)',
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-metric-grid': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinMetricGrid :columns="3" :gap="12">
    <TwinMetric label="示例水位" :value="2594.62" unit="m" demo />
    <TwinMetric label="示例入流" :value="542.8" unit="m³/s" demo />
    <TwinMetric label="未接入测点" :value="null" unit="m³/s" quality="missing" />
  </TwinMetricGrid>
</TwinStyleScope>`
    return {
      component: 'TwinMetricGrid',
      summary: '多指标等宽栅格排布容器，支持响应式列数与统一间距，保持多张指标卡基线对齐。',
      useCases: ['监测概览 2–4 列核心指标矩阵', '侧栏紧凑多指标组'],
      propsTable: [
        { name: 'columns', type: '1 | 2 | 3 | 4', defaultVal: '2', desc: '桌面端网格列数' },
        { name: 'gap', type: 'number', defaultVal: '10', desc: '卡片行列间距（px）' },
        { name: 'items', type: 'TwinMetricGridItem[]', defaultVal: 'undefined', desc: '可选数据驱动模式，也可直接使用默认插槽放置 TwinMetric' },
      ],
      eventsTable: [],
      slotsTable: [{ name: 'default', desc: '直接放置一组 TwinMetric 组件' }],
      typeDecls: ['export interface TwinMetricGridProps { columns?: 1 | 2 | 3 | 4; gap?: number; items?: TwinMetricGridItem[] }'],
      restrictions: ['窄屏下自动收缩列数以防指标读数换行拥挤。'],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinMetricGrid', 'TwinMetric'],
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-status-tag': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinStatusTag status="normal" label="正常" />
  <TwinStatusTag status="warning" label="关注阈值" />
  <TwinStatusTag status="danger" label="超限异常" />
  <TwinStatusTag status="unknown" label="待接入" />
</TwinStyleScope>`
    return {
      component: 'TwinStatusTag',
      summary: '强制采用「颜色 + 语义图标 + 文字」三重冗余的状态徽标；在 Scientific Pro 中采用柔和语义浅底色与单一清晰图标，确保色弱用户同样可准确辨识。',
      useCases: ['测站质量状态（正常/关注/异常/未知）', '系统连接与数据示例（DEMO）标注'],
      propsTable: [
        { name: 'status', type: "'normal' | 'warning' | 'danger' | 'offline' | 'unknown' | 'demo'", defaultVal: "'unknown'", desc: '语义状态枚举' },
        { name: 'label', type: 'string', defaultVal: '默认中文状态名', desc: '展示文案' },
        { name: 'compact', type: 'boolean', defaultVal: 'false', desc: '紧凑内边距模式（适合表头与表格单元格）' },
      ],
      eventsTable: [],
      slotsTable: [],
      typeDecls: ["export type TwinStatusKind = 'normal' | 'warning' | 'danger' | 'offline' | 'unknown' | 'demo'"],
      restrictions: ['严禁仅靠单一色点表达告警或状态，必须保留图标与文字。'],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinStatusTag'],
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-chart': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const chartTheme = sp ? 'scientific-visualization' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinChart
    kind="C10"
    chart-theme="${chartTheme}"
    height="240px"
    :data="hydroData"
    demo
    @point-select="onPointSelect"
  />
</TwinStyleScope>`
    return {
      component: 'TwinChart',
      summary: sp
        ? '基于 ECharts 6 的科研分析与监测图表引擎，严格区分「图表类型（C01–C16）× 设计系列 × 视觉方案（科研分析 / 专业监测）」。首批重点验证 C01/C10/C06，其余 13 类提供实验性支持。'
        : '基于 ECharts 6 的 16 类工业与水文动态图表库（C01–C16），与 3 套视觉方案解耦，内置增量刷新、缺测断线、ResizeObserver 自适应与卸载自动 dispose。',
      useCases: ['断面水位过程线与警戒阈值（C01）', '水文降雨-径流倒置双轴组合图（C10）', '蓄容比例仪表盘与多维度统计分析（C06 / C02–C16）'],
      propsTable: [
        { name: 'kind', type: "'C01'..'C16' | 'custom'", defaultVal: "'C01'", desc: '图表类型预设（语义维度 1：图表结构）' },
        { name: 'chartTheme', type: "'industrial-hud' | 'professional-monitoring' | 'scientific-visualization'", defaultVal: '随所属系列自动匹配', desc: '图表视觉方案（语义维度 3，与图表类型解耦）' },
        { name: 'data', type: 'TwinChartDataInput', defaultVal: 'undefined', desc: '标准化业务数据输入，默认 connectNulls=false 诚实断线' },
        { name: 'option', type: 'EChartsCoreOption', defaultVal: 'undefined', desc: 'kind="custom" 时传入原生 ECharts 6 配置' },
        { name: 'height', type: 'string', defaultVal: "'220px'", desc: '容器 CSS 高度' },
        { name: 'loading / empty / errorText / demo', type: 'boolean / string', defaultVal: 'false', desc: '完整加载、空数据、错误与 DEMO 标识状态' },
      ],
      eventsTable: [
        { name: 'point-select', payload: '{ seriesName, name, value, dataIndex }', desc: '点击图表数据点或柱体触发' },
        { name: 'error', payload: 'unknown', desc: 'ECharts 渲染异常回调' },
      ],
      slotsTable: [],
      typeDecls: [
        "export type TwinChartPresetKind = 'C01' | 'C02' | 'C03' | 'C04' | 'C05' | 'C06' | 'C07' | 'C08' | 'C09' | 'C10' | 'C11' | 'C12' | 'C13' | 'C14' | 'C15' | 'C16' | 'custom'",
        "export type TwinChartVisualTheme = 'industrial-hud' | 'professional-monitoring' | 'scientific-visualization'",
      ],
      restrictions: sp
        ? ['Scientific Pro 首批重点视觉验收覆盖 C01、C10、C06（Candidate）；其余 13 类图表已继承科研浅色色板与无发光配置，标注为实验性支持，将于后续阶段逐项精细验收。']
        : ['高频刷新自动采用 setOption(notMerge: false, lazyUpdate: true) 增量更新；组件卸载自动 dispose 释放 Canvas。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinChart'],
        typeImports: ['TwinChartDataInput'],
        scriptBody: `const hydroData = ref<TwinChartDataInput>({
  categories: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
  unit: 'm³/s',
  secondaryUnit: 'mm',
  series: [
    { name: '示例面雨量', data: [6, 18, 34, 24, 10, 4], yAxisIndex: 1 },
    { name: '示例径流过程', data: [310, 390, 520, 680, 590, 480], yAxisIndex: 0 },
  ],
})

function onPointSelect(payload: { seriesName: string; name: string; value: unknown; dataIndex: number }) {
  console.info('point selected:', payload)
}`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-table': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinTable
    :columns="columns"
    :rows="rows"
    row-key="id"
    variant="${sp ? 'industrial' : 'ranking'}"
    :selected-key="selectedId"
    @select="(id) => (selectedId = id)"
  />
</TwinStyleScope>`
    return {
      component: 'TwinTable',
      summary: sp
        ? '科研数据表格（SP-TB01）：#F8F9FB 吸顶轻灰表头、等宽数值右对齐、缺测 “—”、三态排序与浅蓝左侧强调条行选中。'
        : '6 类工业数据表格与状态列表（标准工业 / 高密监控 / 分段卡片 / 设备状态 / 排行进度 / 质量审计），内置安全悬停暂停自动滚动。',
      useCases: ['多测站实时观测值与质量台账', '可排序/单选的科研数据明细表'],
      propsTable: [
        { name: 'columns / rows / rowKey', type: 'TwinTableColumn[] / Record[] / string', defaultVal: "[] / [] / 'id'", desc: '列定义、行数据与唯一主键字段名' },
        { name: 'variant', type: "'industrial' | 'dense-monitor' | 'segmented' | 'equipment' | 'ranking' | 'quality'", defaultVal: "'industrial'", desc: '表格视觉形态（Scientific Pro 自动应用 SP-TB01 规范）' },
        { name: 'selectedKey / sortBy / sortOrder', type: 'string | number / string | null / TwinSortOrder', defaultVal: 'undefined / null', desc: '选中行主键与受控排序状态' },
        { name: 'loading / errorText / emptyText / autoScroll', type: 'boolean / string', defaultVal: 'false', desc: '加载、错误、空数据与安全平滑滚动' },
      ],
      eventsTable: [
        { name: 'select', payload: '(key: string | number, row: Record<string, unknown>)', desc: '点击或键盘选择某行时触发' },
        { name: 'sort-change', payload: '{ key: string; order: TwinSortOrder }', desc: '表头三态排序（asc / desc / null）变更时触发' },
      ],
      slotsTable: [
        { name: 'cell-<key>', desc: '按列键自定义单元格内容（如嵌入 TwinStatusTag）' },
        { name: 'empty', desc: '自定义空数据视图' },
      ],
      typeDecls: [
        "export type TwinSortOrder = 'asc' | 'desc' | null",
        "export type TwinTableVariant = 'industrial' | 'dense-monitor' | 'segmented' | 'equipment' | 'ranking' | 'quality'",
      ],
      restrictions: ['null/undefined 单元格默认显示 “—”，numeric 列自动右对齐并启用 tabular-nums。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinTable', 'TwinStatusTag'],
        typeImports: ['TwinTableColumn'],
        scriptBody: `const selectedId = ref<string | number>('r1')
const columns: TwinTableColumn[] = [
  { key: 'code', label: '测站编号', width: '104px', sortable: true },
  { key: 'name', label: '观测断面（DEMO）', sortable: true },
  { key: 'level', label: '水位 (m)', width: '108px', align: 'right', numeric: true, sortable: true },
  { key: 'status', label: '状态', width: '100px', align: 'center' },
]
const rows = [
  { id: 'r1', code: 'HYD-01', name: '示例上游水文断面 A', level: 2594.62, status: 'normal' },
  { id: 'r2', code: 'WET-02', name: '示例湿地监测点 B', level: 2488.14, status: 'warning' },
  { id: 'r3', code: 'TRB-03', name: '示例待接入支流站 C', level: null, status: 'unknown' },
]`,
        template: `  <TwinStyleScope theme="${theme}" family="${family}">
    <TwinTable
      :columns="columns"
      :rows="rows"
      row-key="id"
      :selected-key="selectedId"
      @select="(id) => (selectedId = id)"
    >
      <template #cell-status="{ value }">
        <TwinStatusTag :status="(value as 'normal' | 'warning' | 'unknown')" compact />
      </template>
    </TwinTable>
  </TwinStyleScope>`,
      }),
    }
  },

  'twin-layer-control': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinLayerControl
    :layers="layers"
    v-model:checked-keys="checkedKeys"
    v-model:selected-key="selectedKey"
    layout="tree"
  />
</TwinStyleScope>`
    return {
      component: 'TwinLayerControl',
      summary: '100% 引擎无关的空间图层目录组件，支持分组折叠树/紧凑列表/胶囊按钮三种形态；勾选（可见性）与行高亮（当前检视图层）完全独立解耦。',
      useCases: ['GIS 矢量/栅格/专题测点图层可见性管理', '点击图层行联动属性检视面板'],
      propsTable: [
        { name: 'layers', type: 'TwinLayerItem[]', defaultVal: '[]', desc: '图层元数据列表（含 group 分组、color 色标、badge 数量徽章、disabled 禁用）' },
        { name: 'checkedKeys', type: 'string[]', defaultVal: '[]', desc: '当前勾选可见的图层 key 数组（v-model:checked-keys）' },
        { name: 'selectedKey', type: 'string', defaultVal: "''", desc: '当前选中检视的图层 key（v-model:selected-key，与勾选解耦）' },
        { name: 'layout', type: "'tree' | 'compact' | 'pills'", defaultVal: "'tree'", desc: '图层树 / 紧凑列表 / 胶囊切换条' },
      ],
      eventsTable: [
        { name: 'update:checkedKeys / toggle', payload: 'string[] / { key, checked }', desc: '图层可见性变化时触发语义命令' },
        { name: 'update:selectedKey / select', payload: 'string / TwinLayerItem', desc: '点击图层行选中对象时触发' },
      ],
      slotsTable: [],
      typeDecls: [
        "export type TwinLayerLayout = 'tree' | 'compact' | 'pills'",
        'export interface TwinLayerItem { key: string; label: string; group?: string; color?: string; badge?: string; disabled?: boolean }',
      ],
      restrictions: ['严禁在组件内直接调用 Cesium / Mapbox / Three.js；应由外层引擎适配器监听事件执行图层显隐。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinLayerControl'],
        scriptBody: `const checkedKeys = ref(['basin', 'river', 'stations'])
const selectedKey = ref('stations')
const layers = [
  { key: 'basin', label: '流域边界骨架（DEMO）', group: '基础地理', color: '#465469', badge: '矢量' },
  { key: 'river', label: '主干水系网络', group: '基础地理', color: '#245DB5' },
  { key: 'stations', label: '水文监测站', group: '科研专题', color: '#0E7C6B', badge: '3 站' },
]`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-legend': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinLegend :colorbar="colorbar" :items="items" :columns="1" />
</TwinStyleScope>`
    return {
      component: 'TwinLegend',
      summary: '支持离散符号（点、实线、虚线、面、圆环）与连续渐变色带（含单位与最小/中/最大刻度）的制图图例组件。',
      useCases: ['水深场/高程场连续色带图例', '水系、湿地、边界等多要素制图图例'],
      propsTable: [
        { name: 'colorbar', type: 'TwinLegendColorbar | null', defaultVal: 'null', desc: '连续渐变色带定义（title, unit, gradient, min, mid, max）' },
        { name: 'items', type: 'TwinLegendItem[]', defaultVal: '[]', desc: '离散符号图例条目' },
        { name: 'columns', type: '1 | 2', defaultVal: '2', desc: '图例排列列数' },
      ],
      eventsTable: [],
      slotsTable: [{ name: 'default', desc: '可选自定义图例内容覆盖' }],
      typeDecls: [
        "export type TwinLegendSymbol = 'line' | 'dashed' | 'fill' | 'point' | 'ring' | 'gradient'",
        'export interface TwinLegendColorbar { title: string; unit?: string; gradient: string; min: string; mid?: string; max: string }',
      ],
      restrictions: ['连续色带建议采用感知均匀且色弱友好的非彩虹梯度（如蓝-青-绿-赭色带）。'],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinLegend'],
        scriptBody: `const colorbar = {
  title: '水深场连续色带（DEMO）',
  unit: 'm',
  gradient: 'linear-gradient(90deg, #E8F0FC 0%, #245DB5 45%, #0E7C6B 78%, #A65A16 100%)',
  min: '0.0',
  mid: '4.0',
  max: '8.0+',
}
const items = [
  { id: 'river', label: '主干河道', symbol: 'line' as const, color: '#245DB5', unit: '矢量' },
  { id: 'basin', label: '流域界线', symbol: 'dashed' as const, color: '#5E6B7B' },
]`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-map-toolbar': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinMapToolbar :actions="actions" :active-ids="activeIds" orientation="vertical" @action="onAction" />
</TwinStyleScope>`
    return {
      component: 'TwinMapToolbar',
      summary: '引擎无关地图语义操作工具条（放大、缩小、复位视角、图层开关、量测、全屏），支持竖向/横向紧凑分组与激活态高亮。',
      useCases: ['GIS 地图右下角缩放与复位工具条', '顶部或悬浮量测工具栏'],
      propsTable: [
        { name: 'actions', type: 'TwinMapAction[]', defaultVal: '[]', desc: '动作按钮列表 { id, label, icon, disabled? }' },
        { name: 'activeIds', type: 'string[]', defaultVal: '[]', desc: '当前处于激活状态的动作 ID 集合' },
        { name: 'orientation', type: "'vertical' | 'horizontal'", defaultVal: "'vertical'", desc: '竖向或横向排列方向' },
      ],
      eventsTable: [{ name: 'action', payload: 'string (actionId)', desc: '点击某工具按钮时发出语义命令 ID' }],
      slotsTable: [],
      typeDecls: ["export interface TwinMapAction { id: string; label: string; icon: 'zoom-in' | 'zoom-out' | 'reset-view' | 'layers' | 'measure' | 'fullscreen'; disabled?: boolean }"],
      restrictions: ['只触发语义事件，具体相机缩放/飞行由外层地图引擎实现。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinMapToolbar'],
        scriptBody: `const activeIds = ref<string[]>(['layers'])
const actions = [
  { id: 'zoom-in', label: '放大视图', icon: 'zoom-in' as const },
  { id: 'zoom-out', label: '缩小视图', icon: 'zoom-out' as const },
  { id: 'reset-view', label: '复位视角', icon: 'reset-view' as const },
  { id: 'layers', label: '图层显隐', icon: 'layers' as const },
]
function onAction(id: string) {
  console.info('map action:', id)
}`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-basemap-picker': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinBasemapPicker v-model="basemap" :options="options" />
</TwinStyleScope>`
    return {
      component: 'TwinBasemapPicker',
      summary: '底图样式缩略卡选择器，支持纯 CSS 渐变/网格缩略色块、说明标签与未授权数据源禁用提示。',
      useCases: ['浅色矢量 / 深色高对比 / 卫星影像底图切换', '地图视图与纯灰工作区背景切换'],
      propsTable: [
        { name: 'modelValue', type: 'string', defaultVal: '必填', desc: '当前选中底图 ID（v-model）' },
        { name: 'options', type: 'TwinBasemapOption[]', defaultVal: '[]', desc: '底图选项列表 { id, label, caption?, preview, disabled? }' },
      ],
      eventsTable: [{ name: 'update:modelValue / change', payload: 'string', desc: '切换底图时触发' }],
      slotsTable: [],
      typeDecls: ['export interface TwinBasemapOption { id: string; label: string; caption?: string; preview: string; disabled?: boolean }'],
      restrictions: ['未授权的实景卫星影像选项必须标记 disabled 并明确提示授权状态，严禁外链未授权第三方瓦片。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinBasemapPicker'],
        scriptBody: `const basemap = ref('light-vector')
const options = [
  { id: 'light-vector', label: '浅色矢量底图', caption: 'DEMO 科研制图', preview: 'linear-gradient(135deg,#EEF2F6,#D8E4F2)' },
  { id: 'dark-contrast', label: '深色高对比底图', caption: 'DEMO 暗底对照', preview: 'linear-gradient(135deg,#16202E,#24354B)' },
]`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-view-preset-bar': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinViewPresetBar :presets="presets" :active-id="activePreset" @select="(id) => (activePreset = id)" />
</TwinStyleScope>`
    return {
      component: 'TwinViewPresetBar',
      summary: '空间视角书签快捷栏，支持快捷键角标（1–4）与一键定位到流域全图、关键断面或重点监测区。',
      useCases: ['GIS 视角书签一键飞跃', 'SP-H03 次级工具带快捷定位'],
      propsTable: [
        { name: 'presets', type: 'TwinViewPresetItem[]', defaultVal: '[]', desc: '视角预设数组 { id, label, shortcut? }' },
        { name: 'activeId', type: 'string', defaultVal: "''", desc: '当前激活视角 ID' },
      ],
      eventsTable: [{ name: 'select', payload: 'string (presetId)', desc: '点击预设按钮时触发' }],
      slotsTable: [],
      typeDecls: ['export interface TwinViewPresetItem { id: string; label: string; shortcut?: string }'],
      restrictions: ['仅管理书签选择状态，实际相机位姿动画由地图/三维引擎适配器执行。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinViewPresetBar'],
        scriptBody: `const activePreset = ref('basin-all')
const presets = [
  { id: 'basin-all', label: '流域全图', shortcut: '1' },
  { id: 'upper-reach', label: '上游断面', shortcut: '2' },
  { id: 'wetland-core', label: '湿地核心区', shortcut: '3' },
]`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-time-controller': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinTimeController
    v-model="cursor"
    v-model:playing="playing"
    v-model:speed="speed"
    mode="history"
    layout="${sp ? 'bottom-bar' : 'scale-ruler'}"
    :min="0"
    :max="3600"
    :step="60"
  />
</TwinStyleScope>`
    return {
      component: 'TwinTimeController',
      summary: sp
        ? '科研平面时间轴（SP-TL01）：4px 圆润轨道、14px 圆形白底拖拽点、清晰播放/倍速/回溯语义，后台标签页自动暂停 rAF。'
        : '4 种工业时间轴形态（底栏 / 紧凑 / 精密标尺 / 悬浮条），共享统一 rAF 播放引擎与实时/历史/仿真三态隔离标识。',
      useCases: ['历史水文过程时序回溯', '洪水演进/水动力仿真时间轴控制'],
      propsTable: [
        { name: 'modelValue / min / max / step', type: 'number', defaultVal: '0 / 0 / 100 / 1', desc: '当前时间游标与步进区间（v-model）' },
        { name: 'playing / speed / speeds', type: 'boolean / number / number[]', defaultVal: 'false / 1 / [0.5,1,2,4]', desc: '播放状态与倍速选项' },
        { name: 'mode', type: "'realtime' | 'history' | 'simulation'", defaultVal: "'history'", desc: '实时/历史/仿真时间语义隔离标识' },
        { name: 'layout', type: "'bottom-bar' | 'compact' | 'scale-ruler' | 'floating'", defaultVal: "'bottom-bar'", desc: '时间轴布局形态' },
        { name: 'rangeLabel', type: 'string', defaultVal: "''", desc: '可选当前时间段描述标签' },
      ],
      eventsTable: [
        { name: 'update:modelValue / seek', payload: 'number', desc: '拖拽或步进更新游标' },
        { name: 'update:playing / play / pause / reset', payload: 'boolean | void', desc: '播放、暂停与复位控制事件' },
      ],
      slotsTable: [],
      typeDecls: [
        "export type TwinTimeMode = 'realtime' | 'history' | 'simulation'",
        "export type TwinTimeLayout = 'bottom-bar' | 'compact' | 'scale-ruler' | 'floating'",
      ],
      restrictions: ['默认不自动播放，页面切入后台时自动暂停 rAF，组件卸载自动释放动画帧。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinTimeController'],
        scriptBody: 'const cursor = ref(720)\nconst playing = ref(false)\nconst speed = ref(1)',
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-module-switcher': () => {
    const snippet = `<TwinStyleScope theme="industrial-hud" family="industrial-hud">
  <TwinModuleSwitcher v-model="mode" :options="options" />
</TwinStyleScope>`
    return {
      component: 'TwinModuleSwitcher',
      summary: '工业系列平级业务模式切换条（如实景监测 / 视频监控 / 仿真模拟），内置平滑滑块指示器与键盘左右切换。',
      useCases: ['单体水库三大平级业务模式切换', '顶部/底部主功能模块导航'],
      propsTable: [
        { name: 'modelValue', type: 'string', defaultVal: '必填', desc: '当前激活模块 ID（v-model）' },
        { name: 'options', type: 'TwinSwitcherOption[]', defaultVal: '[]', desc: '模块选项数组 { value, label, badge?, disabled?, testId? }' },
      ],
      eventsTable: [{ name: 'update:modelValue / change', payload: 'string', desc: '模块切换时触发' }],
      slotsTable: [],
      typeDecls: ['export interface TwinSwitcherOption { value: string; label: string; badge?: string; disabled?: boolean; testId?: string }'],
      restrictions: ['工业系列专属导航控件；Scientific Pro 建议使用 TwinSegmented 或顶栏按钮组。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinModuleSwitcher'],
        scriptBody: `const mode = ref('monitor')
const options = [
  { value: 'monitor', label: '实景监测' },
  { value: 'video', label: '视频监控' },
  { value: 'simulation', label: '仿真模拟' },
]`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-spatial-marker': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinSpatialMarker label="HYD-01" :value="2594.6" unit="m" status="normal" :pulse="${!sp}" selected @select="onPick" />
</TwinStyleScope>`
    return {
      component: 'TwinSpatialMarker',
      summary: sp
        ? '制图级空间点位标牌（SP-S01）：透明无冗余外框 + 6px 纯白浮标卡 + 1.5px 细引针 + 10px 带白色光环的圆形定位点，明/暗底图均清晰。'
        : '工业 2D/3D 投影点位标牌，支持普通点位、设备、指标气泡与异常脉冲 4 种形态。',
      useCases: ['地图/三维场景水文测站与设施点位标注', '选中测站高亮联动右侧检视卡'],
      propsTable: [
        { name: 'label / value / unit', type: 'string / number | null / string', defaultVal: "'' / null / ''", desc: '点位编号、实时观测值与单位' },
        { name: 'kind', type: "'point' | 'equipment' | 'metric-bubble' | 'anomaly'", defaultVal: "'point'", desc: '点位视觉类型' },
        { name: 'status / selected / pulse', type: 'TwinStatusKind / boolean / boolean', defaultVal: "'normal' / false / false", desc: '状态色、选中态与扩散脉冲（科研系列推荐 pulse=false）' },
      ],
      eventsTable: [{ name: 'select', payload: 'void', desc: '点击空间点位时触发' }],
      slotsTable: [],
      typeDecls: ["export type TwinSpatialMarkerKind = 'point' | 'equipment' | 'metric-bubble' | 'anomaly'"],
      restrictions: ['纯 2D 屏幕坐标视觉层，世界坐标投影由外层 GIS/3D 引擎负责。'],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinSpatialMarker'],
        scriptBody: `function onPick() {\n  console.info('marker selected')\n}`,
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-callout-label': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinCalloutLabel title="上游水文站" :value="2594.6" unit="m" status="normal" status-label="正常" />
</TwinStyleScope>`
    return {
      component: 'TwinCalloutLabel',
      summary: sp
        ? '纯白制图引线标注卡（SP-S01），去除工业蓝渐变与斜纹，使用柔和阴影、深墨读数与石板灰引导折线。'
        : '45° 折线引导工业标注卡，支持向右上/左上展开与选中态边框强化。',
      useCases: ['地图重点断面引出式关键指标标注', '大屏关键设施空间呼叫卡片'],
      propsTable: [
        { name: 'title / value / unit', type: 'string / number | null / string', defaultVal: "'' / null / ''", desc: '标注标题、数值与单位' },
        { name: 'status / statusLabel', type: 'TwinStatusKind / string', defaultVal: "'normal' / ''", desc: '右上角语义状态徽标' },
        { name: 'direction / selected', type: "'top-right' | 'top-left' / boolean", defaultVal: "'top-right' / false", desc: '引导折线展开方向与选中态' },
      ],
      eventsTable: [{ name: 'select', payload: 'void', desc: '点击引线标注卡片触发' }],
      slotsTable: [],
      typeDecls: ["export interface TwinCalloutLabelProps { title: string; value?: number | null; unit?: string; status?: TwinStatusKind; statusLabel?: string; direction?: 'top-right' | 'top-left'; selected?: boolean }"],
      restrictions: ['建议同屏引线标注不超过 3–5 个以防视觉拥挤。'],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinCalloutLabel'],
        template: `  ${snippet.replace(/\n/g, '\n  ')}`,
      }),
    }
  },

  'twin-floating-info-card': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinFloatingInfoCard
    title="示例湿地站 WET-02"
    subtitle="空间检视浮窗 (SP-S01)"
    status="warning"
    status-label="关注"
    :rows="rows"
    width="296px"
    @close="visible = false"
  />
</TwinStyleScope>`
    return {
      component: 'TwinFloatingInfoCard',
      summary: sp
        ? '纯白平面空间属性浮窗（SP-S01）：无蓝渐变头部、幽灵关闭按钮、无套娃边框的水平细线键值行，在明/暗底图上均清晰可读。'
        : '工业切角悬浮详情卡，支持键值指标列表（空值诚实渲染 “—”）、状态徽标与底部操作插槽。',
      useCases: ['点击地图点位弹出对象属性检视浮窗', '多属性实时读数与快捷跳转动作卡'],
      propsTable: [
        { name: 'title / subtitle', type: 'string', defaultVal: "''", desc: '对象名称与副标题（超长自动单行省略）' },
        { name: 'status / statusLabel', type: 'TwinStatusKind / string', defaultVal: 'undefined', desc: '右上角语义状态标签' },
        { name: 'rows', type: 'TwinInfoRow[]', defaultVal: '[]', desc: '属性键值行 { label, value, unit? }（null 显示 “—”）' },
        { name: 'width / closable', type: 'string / boolean', defaultVal: "'280px' / true", desc: '卡片宽度（推荐 288–320px）与关闭按钮开关' },
      ],
      eventsTable: [{ name: 'close', payload: 'void', desc: '点击右上角关闭按钮时触发' }],
      slotsTable: [
        { name: 'default', desc: '键值行下方自定义补充内容' },
        { name: 'actions', desc: '底部操作按钮区' },
      ],
      typeDecls: ['export interface TwinInfoRow { label: string; value: string | number | null; unit?: string }'],
      restrictions: ['若标题或副标题较长，请将 width 设为 288px–320px 以避免不必要换行。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinFloatingInfoCard'],
        scriptBody: `const visible = ref(true)
const rows = [
  { label: '含水率', value: 68.4, unit: '%' },
  { label: '电导率', value: null, unit: 'μS/cm' },
]`,
        template: `  <TwinStyleScope theme="${theme}" family="${family}">
    <TwinFloatingInfoCard
      v-if="visible"
      title="示例湿地站 WET-02"
      subtitle="空间检视浮窗"
      status="warning"
      status-label="关注"
      :rows="rows"
      width="296px"
      @close="visible = false"
    />
  </TwinStyleScope>`,
      }),
    }
  },

  'twin-motion': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const preset = sp ? 'sp-fade' : 'mechanical-unfold'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinMotion preset="${preset}" mode="out-in">
    <TwinPanel v-if="visible" title="${sp ? '轻量过渡面板' : '机械展开面板'}" frame-style="${sp ? 'SP-P01' : 'P03'}" />
  </TwinMotion>
</TwinStyleScope>`
    return {
      component: 'TwinMotion',
      summary: sp
        ? '现代科研系列实用过渡动效（SP-FX01 淡入 180ms / SP-FX02 短距滑动 200ms），采用 cubic-bezier(0.2,0,0,1)，零常驻循环动画，严格遵守 prefers-reduced-motion。'
        : '纯 CSS/SVG/Vue Transition/rAF 工业公共动效包装器（零 GSAP 依赖），内置 FX01–FX09 9 种可辨识物理/机械轨迹预设。',
      useCases: ['面板显隐、侧栏滑入与模块切换过渡', '自动响应系统减少动态效果与全局动效开关'],
      propsTable: [
        { name: 'preset', type: 'TwinMotionPresetId', defaultVal: "'panel-fade'", desc: sp ? "科研预设：'sp-fade' | 'sp-slide'" : "工业预设：'panel-fade' | 'mechanical-unfold' | 'sidebar-slide-left' | 'sidebar-slide-right' | 'module-switch' | 'state-fade'" },
        { name: 'mode', type: "'out-in' | 'in-out' | 'default'", defaultVal: "'out-in'", desc: 'Vue Transition 过渡模式' },
        { name: 'disabled', type: 'boolean', defaultVal: 'false', desc: '强制禁用动效' },
      ],
      eventsTable: [],
      slotsTable: [{ name: 'default', desc: '需要应用过渡的单个根节点元素' }],
      typeDecls: ["export type TwinMotionPresetId = 'panel-fade' | 'mechanical-unfold' | 'sidebar-slide-left' | 'sidebar-slide-right' | 'module-switch' | 'state-fade' | 'sp-fade' | 'sp-slide'"],
      restrictions: ['禁止在 Scientific Pro 中使用持续循环闪烁、雷达扩散或霓虹扫光。'],
      snippet,
      fullSfc: buildFullSfc({
        vueImports: ['ref'],
        imports: ['TwinStyleScope', 'TwinMotion', 'TwinPanel', 'TwinButton'],
        scriptBody: 'const visible = ref(true)',
        template: `  <TwinStyleScope theme="${theme}" family="${family}">
    <TwinButton variant="${sp ? 'sp-outline' : 'wireframe'}" size="sm" @click="visible = !visible">切换显隐</TwinButton>
    <TwinMotion preset="${preset}" mode="out-in">
      <TwinPanel v-if="visible" title="${sp ? '轻量过渡面板' : '机械展开面板'}" frame-style="${sp ? 'SP-P01' : 'P03'}" />
    </TwinMotion>
  </TwinStyleScope>`,
      }),
    }
  },

  'twin-theme-customizer': (family) => {
    const sp = isSp(family)
    const theme = sp ? 'scientific-pro-blue' : 'industrial-hud'
    const snippet = `<TwinStyleScope theme="${theme}" family="${family}">
  <TwinThemeCustomizer family="${family}" appearance="docs-light" />
</TwinStyleScope>`
    return {
      component: 'TwinThemeCustomizer',
      summary: sp
        ? 'Scientific Pro 科研浅色主题工坊：管理独立的科研蓝白主题、WCAG AA ≥ 4.5:1 强调色实时拦截校验、标准/紧凑密度切换与 JSON 导出，与工业系列完全隔离。'
        : 'Industrial HUD 工业深色主题工坊：管理 4 套专属工业深色预设、主高亮色自动派生、几何切角风格、面板透明度与配置 JSON 导出，与科研系列完全隔离。',
      useCases: ['应用设置页独立主题配置与定制', '导出标准化 JSON 主题配置写入业务项目'],
      propsTable: [
        { name: 'family', type: "'industrial-hud' | 'scientific-pro'", defaultVal: '当前激活系列', desc: '锁定单一设计系列，完全隔离工业与科研主题选项' },
        { name: 'appearance', type: "'themed' | 'docs-light'", defaultVal: "'themed'", desc: 'docs-light 保持白色文档风不随预览主题变色' },
        { name: 'compact', type: 'boolean', defaultVal: 'false', desc: '紧凑抽屉布局模式' },
      ],
      eventsTable: [],
      slotsTable: [],
      typeDecls: [
        "export type TwinStyleFamily = 'industrial-hud' | 'scientific-pro'",
        sp
          ? "export type ScientificThemeName = 'scientific-pro-blue'"
          : "export type IndustrialThemeName = 'industrial-hud' | 'emerald-hydro' | 'tactical-amber' | 'dark-glass'",
        'export interface TwinThemeOverrides { accent?: string | null; geometryPreset?: TwinGeometryPreset | null; panelOpacity?: number | null }',
      ],
      restrictions: [
        'Industrial HUD 与 Scientific Pro 各自拥有独立的主题状态、密度与 Token 派生规则，互不耦合、互不污染。',
        sp
          ? '在 Scientific Pro 下修改强调色若对比度低于 4.5:1（相对白底）将被拦截并提示警告。'
          : 'Industrial HUD 专注深色工业控制台（工业科技青 / 生态碧青 / 战术琥珀 / 深色沉浸），不包含浅色实景主题。',
      ],
      snippet,
      fullSfc: buildFullSfc({
        imports: ['TwinStyleScope', 'TwinThemeCustomizer', 'useTwinTheme'],
        scriptBody: `const { exportConfigJson } = useTwinTheme()
function logConfig() {
  console.info(exportConfigJson())
}`,
        template: `  <TwinStyleScope theme="${theme}" family="${family}">
    <TwinThemeCustomizer />
  </TwinStyleScope>`,
      }),
    }
  },
}
