import type { TwinChartDataInput } from '@twin-ui'

export const SP_DEMO_LAYERS = [
  { key: 'basin-boundary', label: '流域边界骨架（DEMO）', group: '基础地理', color: '#465469', badge: '矢量' },
  { key: 'river-network', label: '主干水系网络', group: '基础地理', color: '#245DB5' },
  { key: 'contours', label: '高程等值线（100m）', group: '基础地理', color: '#7B8798' },
  { key: 'stations', label: '水文/生态测点', group: '科研专题', color: '#16734A', badge: '3 站' },
  { key: 'wetland', label: '湿地覆盖评估区', group: '科研专题', color: '#007F70' },
  { key: 'locked-dem', label: '涉密高精 DEM（禁用示例）', group: '科研专题', color: '#5E6B7B', disabled: true },
] as const

export const SP_DEMO_LEGEND_COLORBAR = {
  title: '水深场连续色带（DEMO）',
  unit: 'm',
  minLabel: '0.0',
  midLabel: '4.0',
  maxLabel: '8.0+',
  stops: ['#E8F0FC', '#7FB3E6', '#245DB5', '#007F70', '#A35411'],
} as const

export const SP_DEMO_LEGEND_ITEMS = [
  { id: 'lg-1', label: '主干河道', symbol: 'line' as const, color: '#245DB5', unit: '矢量' },
  { id: 'lg-2', label: '流域界线', symbol: 'dashed' as const, color: '#465469' },
  { id: 'lg-3', label: '湿地覆盖区', symbol: 'fill' as const, color: 'rgba(0,127,112,0.22)', secondaryColor: '#007F70' },
  { id: 'lg-4', label: '正常测点', symbol: 'point' as const, color: '#16734A' },
  { id: 'lg-5', label: '关注测点', symbol: 'ring' as const, color: '#955B12' },
  { id: 'lg-6', label: '缺测站点（不补零）', symbol: 'point' as const, color: '#5E6B7B' },
]

export const SP_DEMO_MAP_ACTIONS = [
  { id: 'zoom-in', label: '放大地图', icon: 'zoom-in' as const },
  { id: 'zoom-out', label: '缩小地图', icon: 'zoom-out' as const },
  { id: 'reset-view', label: '复位全图', icon: 'reset-view' as const },
  { id: 'layers', label: '切换左侧图层栏', icon: 'layers' as const },
  { id: 'measure', label: '距离量测（语义占位）', icon: 'measure' as const },
]

export const SP_DEMO_BASEMAPS = [
  {
    id: 'light-vector',
    label: '浅色矢量底图',
    subtitle: 'DEMO 科研制图',
    previewBackground: 'linear-gradient(135deg, #EDF1F5 0%, #D9E4F0 100%)',
  },
  {
    id: 'dark-contrast',
    label: '深色高对比底图',
    subtitle: 'DEMO 暗底对照',
    previewBackground: 'linear-gradient(135deg, #16202E 0%, #24364E 100%)',
  },
  {
    id: 'workspace-gray',
    label: '中性浅灰工作区',
    subtitle: '#F5F6F8 非地图',
    previewBackground: '#F5F6F8',
  },
  {
    id: 'satellite-not-run',
    label: '实景卫星影像',
    subtitle: 'NOT_RUN 需授权',
    previewBackground: 'repeating-linear-gradient(45deg, #E2E8F0 0 6px, #F1F5F9 6px 12px)',
  },
] as const

export const SP_DEMO_VIEW_PRESETS = [
  { id: 'basin-full', label: '流域全图', shortcut: '1' },
  { id: 'upper-reach', label: '上游断面', shortcut: '2' },
  { id: 'wetland-core', label: '湿地核心区', shortcut: '3' },
  { id: 'tributary-out', label: '支流出口', shortcut: '4' },
] as const

export const SP_DEMO_TABLE_COLUMNS = [
  { key: 'code', label: '测站编号', width: '100px', sortable: true },
  { key: 'name', label: 'DEMO 观测对象名称', sortable: true },
  { key: 'level', label: '水位 (m)', width: '108px', align: 'right' as const, sortable: true, numeric: true },
  { key: 'flow', label: '流量 (m³/s)', width: '112px', align: 'right' as const, sortable: true, numeric: true },
  { key: 'status', label: '质量状态', width: '112px', align: 'center' as const },
]

export const SP_DEMO_TABLE_ROWS = [
  { id: 'r1', code: 'HYD-01', name: '示例上游水文控制断面 A', level: 2594.62, flow: 542.8, status: 'normal' },
  { id: 'r2', code: 'WET-02', name: '示例浅水湿地生态监测点 B（长名称自适应省略校验）', level: 2488.14, flow: 196.4, status: 'warning' },
  { id: 'r3', code: 'TRB-03', name: '示例支流入口测站 C', level: null, flow: null, status: 'unknown' },
  { id: 'r4', code: 'GLC-04', name: '示例融雪径流对照站 D', level: 3112.05, flow: 84.2, status: 'normal' },
  { id: 'r5', code: 'OUT-05', name: '示例下游出口断面 E', level: 2340.78, flow: 688.5, status: 'danger' },
]

export function makeSpC01Data(offset = 0): TwinChartDataInput {
  return {
    categories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
    unit: 'm',
    connectNulls: false,
    threshold: { value: 17.5, label: '关注参考线（DEMO）', color: '#955B12' },
    series: [
      {
        name: '示例断面水深',
        data: [12.4, 13.8 + offset * 0.3, 15.6, null, 18.2 + offset * 0.25, 16.9, 15.1],
      },
      {
        name: '多年均值基线',
        data: [11.8, 12.1, 12.6, 13.0, 13.2, 12.8, 12.4],
      },
    ],
  }
}

export function makeSpC10Data(offset = 0): TwinChartDataInput {
  return {
    categories: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'],
    unit: 'm³/s',
    secondaryUnit: 'mm',
    connectNulls: false,
    series: [
      { name: '示例面雨量', data: [4.2, 12.6, 26.8, 19.4, 8.5, 3.2, 1.4, 0.6], yAxisIndex: 1 },
      { name: '示例径流过程', data: [310, 385, 520 + offset * 12, 680, 590, 480, 410, 365], yAxisIndex: 0 },
    ],
  }
}
