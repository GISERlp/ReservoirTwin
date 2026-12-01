/**
 * UI-02 Global Header Variants Metadata Registry
 * Covers both centered symmetric HUD command headers and left-aligned industrial headers.
 */

export type TwinHeaderVariant =
  | 'center-crown'
  | 'center-wings'
  | 'center-console'
  | 'minimal-hud'
  | 'left-bevel'
  | 'left-chassis'

export interface TwinHeaderVariantMeta {
  id: TwinHeaderVariant
  name: string
  align: 'center' | 'left'
  references: readonly string[]
  description: string
}

export const TWIN_HEADER_VARIANTS: readonly TwinHeaderVariantMeta[] = [
  {
    id: 'center-crown',
    name: '中央指挥冠（居中对称）',
    align: 'center',
    references: ['R03', 'H01'],
    description: '经典居中梯形主冠 + 两侧镜像机械斜纹翼 + 底部发光切角主轴，适合大屏主视觉中心聚焦。',
  },
  {
    id: 'center-wings',
    name: '双翼流光轨（居中硬核）',
    align: 'center',
    references: ['H01', 'R03'],
    description: '居中六边斜切标题铭牌 + 左右双轨细结构翼线与微扫光，层次轻快、硬朗利落。',
  },
  {
    id: 'center-console',
    name: '居中仪表台（双行精排）',
    align: 'center',
    references: ['H01', 'H03'],
    description: '中英双行居中堆叠 + 几何卡尺括号框 + 左右对称状态舱，呈现精密工业控制台质感。',
  },
  {
    id: 'minimal-hud',
    name: '极简悬浮细线（居中沉浸）',
    align: 'center',
    references: ['R04'],
    description: '弱装饰 1px 细边框与四角青色微标，最大化释放中央三维场景视野。',
  },
  {
    id: 'left-bevel',
    name: '左侧工业切角（靠左基准）',
    align: 'left',
    references: ['A01', 'A02'],
    description: 'P0 原基准：左置品牌与主标题、右侧时间状态，适合需要释放顶栏中右侧空间的视图。',
  },
  {
    id: 'left-chassis',
    name: '左侧装甲铭牌（靠左+中槽）',
    align: 'left',
    references: ['H01', 'H02'],
    description: '左置斜切装甲主标题块 + 居中独立扩展槽位 + 右侧状态舱，工业机械结构感强。',
  },
] as const
