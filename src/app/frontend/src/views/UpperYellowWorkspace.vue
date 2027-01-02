<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  Activity, ArrowLeft, Box, Building2, ChevronDown, ChevronRight, ChevronsRight, Crosshair, Droplets, Gauge, GitBranch, Globe2, Landmark, Layers,
  LocateFixed, Map as MapIcon, MapPin, Maximize2, PanelTopClose, Pause, Play, RotateCcw, Search, SlidersHorizontal, Waves, X,
} from '@lucide/vue'
import { TwinButton, TwinHeader, TwinLayout, TwinMapToolbar, TwinPanel, TwinSegmented, TwinStyleScope, type TwinMapAction } from '@reservoirtwin/twin-ui'
import BasinWeather from '@/components/BasinWeather.vue'
import UnifiedSceneHost from '@/components/UnifiedSceneHost.vue'
import {
  fetchCascadeTopology,
  simulateCascade,
  type CascadeNodeOverride,
  type CascadeNodeResult,
  type CascadePresetMeta,
  type CascadeSimulateResponse,
  type CascadeTopologyResponse,
} from '@/api/reservoirApi'
import { fetchBasinCatalog, type BasinCatalogInfo, type BasinFacility } from '@/data/basinCatalog'
import { BASEMAP_PRESETS, type BasemapId } from '@/engines/basemaps'
import { hasRealDamModel, normalizeOverviewEngine, resolveHostEngine, type CascadeMapOverlay, type OverviewSpatialEngine, type UnifiedSceneState } from '@/engines/sceneTypes'
import type { ImageryStatus } from '@/engines/openlayers/upperYellowMap'
import type { DamCamera, DamWeather } from '@/engines/three/virtualDam'
import { damParts, virtualGateCount, type DamPart } from '@/engines/three/virtualDamParts'
import { getRealSceneDescriptor } from '@/data/realSceneRegistry'

const props = withDefaults(defineProps<{ model?: boolean }>(), { model: false })
const TwinChart = defineAsyncComponent(() => import('@reservoirtwin/twin-ui').then((m) => m.TwinChart))
const route = useRoute()
const router = useRouter()

const sites = ref<BasinFacility[]>([])
const basinInfo = ref<BasinCatalogInfo>()
const sceneHostRef = ref<InstanceType<typeof UnifiedSceneHost> | null>(null)
const catalogState = ref<'loading' | 'ready' | 'error'>('loading')
const mapState = ref<UnifiedSceneState>('loading')
const imageryState = ref<ImageryStatus>('loading')
const catalogRetry = ref(0)
const basemap = ref<BasemapId>('esri-sat')
const cesiumTerrain = ref(true)
const showNetwork = ref(false)
const showEnclosed = ref(false)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const compact = ref(false)
const filter = ref('')
const facilityFilter = ref('')
const gateStates = ref(new Array<boolean>(virtualGateCount).fill(false))
const damReady = ref(false)
const selectedPartId = ref<string | null>(null)
const cameraRequest = ref<{ view: DamCamera; partId?: string }>({ view: 'dam' })

const overviewEngine = computed<OverviewSpatialEngine>(() => normalizeOverviewEngine(route.query.engine))
const isCascadeMode = computed(() => !props.model && route.query.mode === 'cascade')
const realSceneCount = computed(() => sites.value.filter((s) => hasRealDamModel(s.id)).length)
const basinAreaText = computed(() =>
  basinInfo.value?.areaKm2 ? `${(basinInfo.value.areaKm2 / 10000).toFixed(1)} 万km²` : '41.5 万km²',
)
const basinRiverStats = computed(() => {
  const counts = new Map<string, { label: string; filterKey: string; count: number; accent: 'mainstem' | 'taohe' | 'other' }>([
    ['黄河干流', { label: '黄河干流', filterKey: '黄河干流', count: 0, accent: 'mainstem' }],
    ['清水河', { label: '清水河水系', filterKey: '清水河', count: 0, accent: 'other' }],
    ['洮河', { label: '洮河支流', filterKey: '洮河', count: 0, accent: 'taohe' }],
    ['大通河', { label: '大通河', filterKey: '大通河', count: 0, accent: 'other' }],
    ['其他支流', { label: '其他支流', filterKey: '', count: 0, accent: 'other' }],
  ])
  for (const s of sites.value) {
    const r = s.river ?? ''
    if (r.includes('黄河干流')) counts.get('黄河干流')!.count += 1
    else if (r.includes('清水河')) counts.get('清水河')!.count += 1
    else if (r.includes('洮河')) counts.get('洮河')!.count += 1
    else if (r.includes('大通河')) counts.get('大通河')!.count += 1
    else counts.get('其他支流')!.count += 1
  }
  const rows = [...counts.values()].filter((row) => row.count > 0)
  const max = Math.max(1, ...rows.map((r) => r.count))
  return rows.map((r) => ({ ...r, pct: Math.round((r.count / max) * 100) }))
})
function toggleRiverFilter(filterKey: string) {
  if (!filterKey) {
    filter.value = ''
    return
  }
  filter.value = filter.value === filterKey ? '' : filterKey
}
const activeHostEngine = computed(() =>
  props.model ? 'three-dam' : resolveHostEngine('overview', { overviewEngine: overviewEngine.value }),
)
const engineOptions = [
  { value: '2d', label: '2D 地图', icon: MapIcon },
  { value: '3d', label: '3D 地球', icon: Globe2 },
]

// 梯级联调情景配置（大白话说明 + 对应地图特点区自动缩放边界）
interface CascadeScenarioProfile {
  title: string
  sub: string
  kind: 'normal' | 'flood' | 'drought'
  focusSite: string
  regionLabel: string
  bounds: [number, number, number, number]
  maxZoom: number
}

const CASCADE_SCENARIO_PROFILES: Record<string, CascadeScenarioProfile> = {
  baseline: {
    title: '正常来水',
    sub: '2024实况基准演进',
    kind: 'normal',
    focusSite: 'liujiaxia',
    regionLabel: '全流域全景',
    bounds: [99.6, 34.15, 104.6, 36.75],
    maxZoom: 7.7,
  },
  mainstem_flood: {
    title: '上游大洪水',
    sub: '龙羊峡主力拦洪护下游',
    kind: 'flood',
    focusSite: 'longyangxia',
    regionLabel: '龙羊峡拦洪段',
    bounds: [100.12, 35.42, 102.58, 36.52],
    maxZoom: 9.2,
  },
  confluence_stagger: {
    title: '干支洪峰碰头',
    sub: '九甸峡错峰保刘家峡总闸',
    kind: 'flood',
    focusSite: 'liujiaxia',
    regionLabel: '刘家峡汇口区',
    bounds: [101.72, 34.68, 104.35, 36.26],
    maxZoom: 8.8,
  },
  dry_supplement: {
    title: '枯水保供',
    sub: '群库蓄水保下游不断流',
    kind: 'drought',
    focusSite: 'liujiaxia',
    regionLabel: '龙刘蓄水廊道',
    bounds: [100.2, 34.72, 104.25, 36.48],
    maxZoom: 8.2,
  },
}

function getScenarioProfile(presetId: string): CascadeScenarioProfile {
  return CASCADE_SCENARIO_PROFILES[presetId] ?? CASCADE_SCENARIO_PROFILES.confluence_stagger
}

// 梯级联调状态（统一 GloFAS v4.0 口径驱动 + H-A-V 质量守恒求解）
const cascadeTopology = ref<CascadeTopologyResponse | null>(null)
const cascadeResult = ref<CascadeSimulateResponse | null>(null)
const cascadeLoading = ref(false)
const cascadeError = ref('')
const cascadePresetId = ref<string>('confluence_stagger')
const cascadeStartDate = ref<string>('2024-05-01')
const cascadeEndDate = ref<string>('2024-11-30')
const cascadeInflowScale = ref<number>(1.25)
const cascadeTaoheScale = ref<number>(1.6)
const cascadeFocusSiteId = ref<string>('liujiaxia')
const cascadeNodeChartTab = ref<'flow' | 'level'>('flow')
const cascadeCompareNatural = ref<boolean>(false)
const cascadeShowAdvanced = ref<boolean>(false)
const cascadeDayIndex = ref<number>(0)
const cascadePlaying = ref<boolean>(false)
let cascadePlayTimer: number | undefined
const cascadeHubOverrides = ref<Record<string, { offset: number; cap: number | null }>>({
  longyangxia: { offset: -7, cap: 1300 },
  liujiaxia: { offset: -6, cap: 1800 },
  jiudianxia: { offset: -6, cap: 260 },
})
let cascadeAbort: AbortController | null = null

const activeScenarioProfile = computed(() => getScenarioProfile(cascadePresetId.value))
const activeScenarioKind = computed<'normal' | 'flood' | 'drought'>(() => {
  if (cascadePresetId.value && cascadePresetId.value in CASCADE_SCENARIO_PROFILES) {
    return CASCADE_SCENARIO_PROFILES[cascadePresetId.value].kind
  }
  if (cascadeInflowScale.value <= 0.85 && cascadeTaoheScale.value <= 0.85) return 'drought'
  if (cascadeInflowScale.value >= 1.15 || cascadeTaoheScale.value >= 1.25) return 'flood'
  return 'normal'
})

const cascadeInflowOptions = [0.75, 1.0, 1.15, 1.2, 1.25, 1.35, 1.5, 1.6]
const cascadeOffsetOptions = [-10, -8, -7, -6, -4, 0, 2, 4]
const cascadeCapOptionsBySite: Record<string, { value: number | null; label: string }[]> = {
  longyangxia: [
    { value: null, label: '不限' },
    { value: 1600, label: '≤1600' },
    { value: 1350, label: '≤1350' },
    { value: 1300, label: '≤1300' },
    { value: 1100, label: '≤1100' },
  ],
  liujiaxia: [
    { value: null, label: '不限' },
    { value: 2100, label: '≤2100' },
    { value: 1850, label: '≤1850' },
    { value: 1800, label: '≤1800' },
    { value: 1550, label: '≤1550' },
  ],
  jiudianxia: [
    { value: null, label: '不限' },
    { value: 350, label: '≤350' },
    { value: 260, label: '≤260' },
    { value: 220, label: '≤220' },
  ],
}
const cascadeNodeChartTabOptions = [
  { value: 'flow', label: '流量' },
  { value: 'level', label: '水位' },
] as const

const focusedCascadeNode = computed<CascadeNodeResult | null>(() => {
  const list = cascadeResult.value?.nodes ?? []
  if (!list.length) return null
  return list.find((n) => n.site_id === cascadeFocusSiteId.value) ?? list[list.length - 1]
})
const cascadeOutletNode = computed<CascadeNodeResult | null>(() => {
  const list = cascadeResult.value?.nodes ?? []
  return list.find((n) => n.site_id === 'liujiaxia') ?? list[list.length - 1] ?? null
})
const cascadeTotalDays = computed(() => cascadeOutletNode.value?.points.length ?? cascadeResult.value?.total_days ?? 0)
const cascadeSafeDayIndex = computed(() => {
  const maxIdx = Math.max(0, cascadeTotalDays.value - 1)
  return Math.max(0, Math.min(maxIdx, cascadeDayIndex.value))
})
const cascadeCurrentDate = computed(() => {
  const pts = cascadeOutletNode.value?.points
  if (!pts?.length) return cascadeStartDate.value
  return pts[cascadeSafeDayIndex.value]?.obs_date ?? cascadeStartDate.value
})

function computeCascadeKeyDayIndex(res: CascadeSimulateResponse, presetId: string): number {
  const profile = getScenarioProfile(presetId)
  const refSiteId = presetId === 'mainstem_flood' ? 'longyangxia' : 'liujiaxia'
  const refNode = res.nodes.find((n) => n.site_id === refSiteId) ?? res.nodes[res.nodes.length - 1]
  const pts = refNode?.points ?? []
  if (!pts.length) return 0
  let bestIdx = 0
  if (profile.kind === 'drought') {
    let bestVal = Infinity
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].natural_inflow_m3s < bestVal) {
        bestVal = pts[i].natural_inflow_m3s
        bestIdx = i
      }
    }
    return bestIdx
  }
  let bestVal = -Infinity
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].natural_inflow_m3s > bestVal) {
      bestVal = pts[i].natural_inflow_m3s
      bestIdx = i
    }
  }
  return bestIdx
}

const cascadeKeyDayIndex = computed(() =>
  cascadeResult.value ? computeCascadeKeyDayIndex(cascadeResult.value, cascadePresetId.value) : 0,
)
const cascadeKeyDayTag = computed(() => {
  if (cascadeSafeDayIndex.value === cascadeKeyDayIndex.value) {
    if (activeScenarioKind.value === 'drought') return '最枯保供日'
    if (cascadePresetId.value === 'mainstem_flood') return '龙羊峡洪峰日'
    return '汇口洪峰日'
  }
  return `第 ${cascadeSafeDayIndex.value + 1}/${Math.max(1, cascadeTotalDays.value)} 天`
})

function getNodeDayPoint(node: CascadeNodeResult) {
  const pts = node.points
  if (!pts.length) return null
  return pts[Math.min(cascadeSafeDayIndex.value, pts.length - 1)] ?? null
}

function getNodeDisplayRisk(node: CascadeNodeResult): 'normal' | 'watch' | 'warning' {
  const pt = getNodeDayPoint(node)
  const refFlood = node.branch === 'taohe' ? 320 : 2150
  if (cascadeCompareNatural.value) {
    if (activeScenarioKind.value === 'drought') return 'normal'
    const q = pt?.natural_inflow_m3s ?? node.peak_natural_m3s
    if (q / refFlood >= 0.88) return 'warning'
    if (q / refFlood >= 0.66) return 'watch'
    return 'normal'
  }
  const fill = pt?.fill_ratio_pct ?? node.max_fill_ratio_pct
  const outQ = pt?.outflow_m3s ?? node.peak_outflow_m3s
  const inQ = pt?.inflow_m3s ?? node.peak_inflow_m3s
  const shavingThresh = node.branch === 'taohe' ? 25 : 80
  if (activeScenarioKind.value !== 'drought' && (fill >= 98.0 || outQ / refFlood >= 0.95)) return 'warning'
  if (fill >= 86.0 || (activeScenarioKind.value !== 'drought' && (inQ - outQ >= shavingThresh || outQ / refFlood >= 0.72))) {
    return 'watch'
  }
  return 'normal'
}

const cascadeRuleCardOpen = ref(false)

const focusedCascadeRuleInfo = computed(() => {
  const node = focusedCascadeNode.value
  if (!node) return null
  const meta = cascadeTopology.value?.nodes.find((m) => m.site_id === node.site_id) ?? null
  const pt = getNodeDayPoint(node)
  const ov = node.applied_override
  const risk = getNodeDisplayRisk(node)
  const riskLabel = risk === 'warning' ? '超警承压' : risk === 'watch' ? '高蓄/控泄' : '正常运行'
  const roleLabel = meta?.is_key_regulator ? '核心调控枢纽' : '梯级衔接电站'

  const parentNames = (meta?.parents ?? []).map((pid) => {
    const pm = cascadeTopology.value?.nodes.find((m) => m.site_id === pid)
    return pm ? shortReservoirLabel(pm.name) : pid
  })
  const routingText = parentNames.length
    ? `承接 ${parentNames.join(' + ')} 来水（演进滞时 ${meta?.lag_days ?? 0} 天，坦化系数 α=${(meta?.alpha_route ?? 0).toFixed(2)}）`
    : '流域干/支流龙头入库节点（直接承接 GloFAS 天然径流）'

  const ruleBullets: string[] = []
  if (cascadeCompareNatural.value) {
    ruleBullets.push('当前处于【天然无调度对照】：关闭水库拦蓄与控泄约束，来水按原过程直泄下游。')
  } else {
    if (ov && Math.abs(ov.target_level_offset_m) >= 0.1) {
      ruleBullets.push(
        ov.target_level_offset_m < 0
          ? `控蓄目标：较常规库容线提前腾库 ${Math.abs(ov.target_level_offset_m)} m，预留防洪拦蓄库容。`
          : `控蓄目标：较常规库容线抬高保蓄 +${ov.target_level_offset_m} m，稳固枯期兴利下泄。`,
      )
    } else {
      ruleBullets.push('控蓄目标：按 SOP 基准目标库容线运行，并严格服从 H-A-V 曲线逐日水量平衡。')
    }
    if (ov && ov.max_release_m3s != null) {
      ruleBullets.push(
        `最大控泄约束：下泄上限 ≤ ${Math.round(ov.max_release_m3s)} m³/s（本时段实际触发控泄 ${node.cap_active_days} 天）。`,
      )
    } else {
      ruleBullets.push('下泄控制：无硬性削峰限流上限，按连续性泄流与梯级安全库容边界自适应调节。')
    }
    if (node.overtop_guard_days > 0) {
      ruleBullets.push(`防洪上限保护：触及库容上限启动超蓄防漫坝保护 ${node.overtop_guard_days} 天，保证库容不越界。`)
    }
  }

  return {
    node,
    meta,
    pt,
    risk,
    riskLabel,
    roleLabel,
    routingText,
    ruleBullets,
  }
})

const isNaturalDayAlert = computed(() => {
  if (!cascadeCompareNatural.value || activeScenarioKind.value === 'drought') return false
  const outNode = cascadeOutletNode.value
  const outPt = outNode ? getNodeDayPoint(outNode) : null
  const q = outPt?.natural_inflow_m3s ?? 0
  return q >= 1800
})

// 枯水情景专用统计（下游最小下泄保障 + 群库期末净蓄水变化）
const cascadeDroughtStats = computed(() => {
  const outlet = cascadeOutletNode.value
  const nodes = cascadeResult.value?.nodes ?? []
  if (!outlet?.points.length) return { minOutflow: 0, minNatural: 0, deltaStorageMm3: 0 }
  let minOut = Infinity
  let minNat = Infinity
  for (const p of outlet.points) {
    if (p.outflow_m3s < minOut) minOut = p.outflow_m3s
    if (p.natural_inflow_m3s < minNat) minNat = p.natural_inflow_m3s
  }
  let deltaS = 0
  for (const n of nodes) {
    if (n.points.length >= 2) {
      deltaS += n.points[n.points.length - 1].storage_mm3 - n.points[0].storage_mm3
    }
  }
  return {
    minOutflow: Number.isFinite(minOut) ? minOut : 0,
    minNatural: Number.isFinite(minNat) ? minNat : 0,
    deltaStorageMm3: deltaS,
  }
})

// 一句话白话调度简报（随工况 + 联控/天然对比 + 当前演进日实时变化）
const cascadeStoryBrief = computed(() => {
  const res = cascadeResult.value
  if (!res) return '正在计算全流域梯级联调过程…'
  const outNode = cascadeOutletNode.value
  const outPt = outNode ? getNodeDayPoint(outNode) : null
  const lyxNode = res.nodes.find((n) => n.site_id === 'longyangxia')
  const jdxNode = res.nodes.find((n) => n.site_id === 'jiudianxia')
  if (cascadeCompareNatural.value) {
    if (activeScenarioKind.value === 'drought') {
      return `【无调度对比】偏枯来水下未蓄水调节，刘家峡最低下泄将跌至 ${Math.round(cascadeDroughtStats.value.minNatural)} m³/s。`
    }
    const dayNat = Math.round(outPt?.natural_inflow_m3s ?? res.system_peak_natural_m3s)
    if (dayNat >= 1800) {
      return `【无调度对比】关闭联控后洪峰直冲下游，${cascadeCurrentDate.value} 刘家峡天然来水高达 ${dayNat} m³/s，下游河道超警！`
    }
    if (dayNat >= 1350) {
      return `【无调度对比】${cascadeCurrentDate.value} 刘家峡天然来水 ${dayNat} m³/s（偏高水势），未拦洪情况下下游行洪承压增大。`
    }
    return `【无调度对比】${cascadeCurrentDate.value} 为平水时段（刘家峡天然来水 ${dayNat} m³/s），点击下方“洪峰日”可直观看拦洪前后的剧烈差异。`
  }
  if (activeScenarioKind.value === 'drought') {
    const sign = cascadeDroughtStats.value.deltaStorageMm3 >= 0 ? '+' : ''
    return `偏枯来水下龙羊峡、刘家峡联合保蓄，全期稳住下游最小下泄 ${Math.round(cascadeDroughtStats.value.minOutflow)} m³/s，群库蓄水变化 ${sign}${Math.round(cascadeDroughtStats.value.deltaStorageMm3)} Mm³。`
  }
  if (cascadePresetId.value === 'mainstem_flood') {
    const lyxShave = lyxNode ? lyxNode.peak_shaving_vs_natural_pct.toFixed(1) : '19.9'
    return `上游暴雨来水激增，龙羊峡主力拦蓄削峰 ${lyxShave}%，下游拉西瓦至公伯峡河段明显减压降温。`
  }
  if (cascadePresetId.value === 'confluence_stagger') {
    const jdxShave = jdxNode ? jdxNode.peak_shaving_vs_natural_pct.toFixed(1) : '36.1'
    const drop = Math.round(res.system_peak_natural_m3s - res.system_peak_outflow_m3s)
    return `黄河干流与洮河洪峰在刘家峡遭遇，九甸峡提前截留错峰 ${jdxShave}%，保住总闸洪峰压降 ${drop} m³/s。`
  }
  return `2024 年正常来水基准下 8 座梯级有序接力运行，当日刘家峡出库 ${Math.round(outPt?.outflow_m3s ?? 0)} m³/s，全线平稳。`
})

const cascadeMapOverlay = computed<CascadeMapOverlay | null>(() => {
  if (!isCascadeMode.value) return null
  return {
    active: true,
    focusSiteId: cascadeFocusSiteId.value,
    scenarioKind: activeScenarioKind.value,
    compareNatural: cascadeCompareNatural.value,
    dayLabel: cascadeCurrentDate.value,
    nodes: (cascadeResult.value?.nodes ?? []).map((n) => {
      const pt = getNodeDayPoint(n)
      return {
        siteId: n.site_id,
        name: n.name,
        branch: n.branch,
        inflowM3s: pt?.inflow_m3s ?? n.peak_inflow_m3s,
        outflowM3s: pt?.outflow_m3s ?? n.peak_outflow_m3s,
        naturalM3s: pt?.natural_inflow_m3s ?? n.peak_natural_m3s,
        fillRatioPct: pt?.fill_ratio_pct ?? n.max_fill_ratio_pct,
        peakOutflowM3s: n.peak_outflow_m3s,
        peakShavingPct: n.peak_shaving_vs_natural_pct,
        riskLevel: getNodeDisplayRisk(n),
      }
    }),
  }
})

function stopCascadePlayback() {
  cascadePlaying.value = false
  if (cascadePlayTimer !== undefined) {
    window.clearInterval(cascadePlayTimer)
    cascadePlayTimer = undefined
  }
}

function toggleCascadePlayback() {
  if (cascadePlaying.value) {
    stopCascadePlayback()
    return
  }
  if (cascadeTotalDays.value <= 1) return
  if (cascadeSafeDayIndex.value >= cascadeTotalDays.value - 1) {
    cascadeDayIndex.value = 0
  }
  cascadePlaying.value = true
  cascadePlayTimer = window.setInterval(() => {
    if (!isCascadeMode.value || cascadeTotalDays.value <= 1) {
      stopCascadePlayback()
      return
    }
    cascadeDayIndex.value = (cascadeDayIndex.value + 1) % cascadeTotalDays.value
  }, 190)
}

function jumpToCascadeKeyDay() {
  stopCascadePlayback()
  cascadeDayIndex.value = cascadeKeyDayIndex.value
}

function focusScenarioCharacteristicRegion() {
  const profile = activeScenarioProfile.value
  if (overviewEngine.value === '2d') {
    sceneHostRef.value?.focusExtent(profile.bounds, profile.maxZoom)
  }
}

function focusCascadeFullBasin() {
  sceneHostRef.value?.fit()
}

function shortReservoirLabel(name: string): string {
  return name.replace('水电站', '').replace('水库', '')
}

function setOverviewMode(mode: 'overview' | 'cascade') {
  if (mode !== 'cascade') stopCascadePlayback()
  void router.push({
    name: 'basin-overview',
    query: {
      facility: mode === 'cascade' ? undefined : activeId.value || undefined,
      engine: overviewEngine.value === '3d' ? '3d' : undefined,
      mode: mode === 'cascade' ? 'cascade' : undefined,
    },
  })
}

function buildCascadeOverridesPayload(): CascadeNodeOverride[] {
  const list: CascadeNodeOverride[] = []
  for (const [siteId, cfg] of Object.entries(cascadeHubOverrides.value)) {
    if (Math.abs(cfg.offset) >= 0.1 || cfg.cap !== null) {
      list.push({
        site_id: siteId,
        target_level_offset_m: cfg.offset,
        max_release_m3s: cfg.cap,
      })
    }
  }
  return list
}

async function runCascadeSimulation(autoFocusRegion = false) {
  if (cascadeStartDate.value && cascadeEndDate.value && cascadeStartDate.value > cascadeEndDate.value) {
    cascadeError.value = '开始日期不能晚于结束日期'
    return
  }
  stopCascadePlayback()
  cascadeError.value = ''
  cascadeAbort?.abort()
  const ctrl = new AbortController()
  cascadeAbort = ctrl
  cascadeLoading.value = true
  try {
    const res = await simulateCascade(
      {
        driver_code: 'glofas_v4',
        start_date: cascadeStartDate.value || null,
        end_date: cascadeEndDate.value || null,
        inflow_scale: cascadeInflowScale.value,
        taohe_inflow_scale: cascadeTaoheScale.value,
        overrides: buildCascadeOverridesPayload(),
        preset_id: cascadePresetId.value || null,
      },
      ctrl.signal,
    )
    if (ctrl.signal.aborted) return
    if (!res) {
      cascadeError.value = '梯级联调求解失败，请检查后端服务'
      return
    }
    cascadeResult.value = res
    cascadeDayIndex.value = computeCascadeKeyDayIndex(res, cascadePresetId.value)
    if (autoFocusRegion && overviewEngine.value === '2d' && mapState.value === 'ready') {
      focusScenarioCharacteristicRegion()
    }
  } finally {
    if (!ctrl.signal.aborted) cascadeLoading.value = false
  }
}

function applyCascadePreset(preset: CascadePresetMeta) {
  cascadePresetId.value = preset.preset_id
  cascadeCompareNatural.value = false
  cascadeRuleCardOpen.value = false
  const profile = getScenarioProfile(preset.preset_id)
  cascadeFocusSiteId.value = profile.focusSite
  cascadeInflowScale.value = preset.inflow_scale
  cascadeTaoheScale.value = preset.taohe_inflow_scale
  const nextOv: Record<string, { offset: number; cap: number | null }> = {
    longyangxia: { offset: 0, cap: null },
    liujiaxia: { offset: 0, cap: null },
    jiudianxia: { offset: 0, cap: null },
  }
  for (const ov of preset.overrides) {
    if (ov.site_id in nextOv) {
      nextOv[ov.site_id] = { offset: ov.target_level_offset_m, cap: ov.max_release_m3s }
    }
  }
  cascadeHubOverrides.value = nextOv
  void runCascadeSimulation(true)
}

function updateCascadeHubOverride(siteId: string, field: 'offset' | 'cap', raw: string) {
  cascadePresetId.value = ''
  const cur = cascadeHubOverrides.value[siteId] ?? { offset: 0, cap: null }
  if (field === 'offset') {
    const val = Number(raw)
    if (Number.isFinite(val)) {
      cascadeHubOverrides.value = { ...cascadeHubOverrides.value, [siteId]: { ...cur, offset: val } }
    }
  } else {
    cascadeHubOverrides.value = {
      ...cascadeHubOverrides.value,
      [siteId]: { ...cur, cap: raw === '' ? null : Number(raw) },
    }
  }
  void runCascadeSimulation(false)
}

function selectCascadeNode(siteId: string, openRuleCard = true) {
  cascadeFocusSiteId.value = siteId
  if (openRuleCard) cascadeRuleCardOpen.value = true
  const target = sites.value.find((s) => s.id === siteId)
  if (target && overviewEngine.value === '2d') {
    sceneHostRef.value?.focus(target)
  }
}

function jumpToSite3dSim(siteId: string) {
  void router.push({
    name: 'reservoir-twin',
    params: { reservoirId: siteId },
    query: {
      mode: 'simulation',
      fromEngine: overviewEngine.value === '3d' ? '3d' : undefined,
    },
  })
}

// 沿程 8 库天然洪峰 vs 联调出峰对比柱状图
const cascadeProfileChartOption = computed(() => {
  const nodes = cascadeResult.value?.nodes ?? []
  if (!nodes.length) return null
  const ordered = [
    ...nodes.filter((n) => n.branch === 'mainstem'),
    ...nodes.filter((n) => n.branch === 'taohe'),
  ]
  return {
    backgroundColor: 'transparent',
    animation: false,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      confine: true,
      backgroundColor: 'rgba(8, 22, 39, 0.94)',
      borderColor: 'rgba(0, 216, 255, 0.42)',
      borderWidth: 1,
      textStyle: { color: '#E6F1FF', fontSize: 11 },
    },
    legend: {
      top: 0,
      left: 4,
      itemWidth: 9,
      itemHeight: 6,
      itemGap: 10,
      textStyle: { color: '#94ACC9', fontSize: 9.5 },
    },
    grid: { left: 38, right: 8, top: 24, bottom: 26 },
    xAxis: {
      type: 'category',
      data: ordered.map((n) => shortReservoirLabel(n.name)),
      axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
      axisTick: { show: false },
      axisLabel: { color: '#9BB7D4', fontSize: 9, interval: 0, rotate: 22 },
    },
    yAxis: {
      type: 'value',
      splitNumber: 3,
      splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
      axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
    },
    series: [
      {
        name: '天然洪峰',
        type: 'bar',
        barGap: '14%',
        barWidth: 7,
        itemStyle: { color: 'rgba(245, 158, 11, 0.72)' },
        data: ordered.map((n) => Math.round(n.peak_natural_m3s)),
      },
      {
        name: '联调出峰',
        type: 'bar',
        barWidth: 7,
        itemStyle: { color: '#00D8FF' },
        data: ordered.map((n) => Math.round(n.peak_outflow_m3s)),
      },
    ],
  }
})

// 单库聚焦过程线（天然来水 vs 梯级入库 vs 联调出库 / 联调水位）
const cascadeNodeChartOption = computed(() => {
  const node = focusedCascadeNode.value
  if (!node?.points.length) return null
  const dates = node.points.map((p) => p.obs_date)
  if (cascadeNodeChartTab.value === 'level') {
    return {
      backgroundColor: 'transparent',
      animation: false,
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: 'rgba(8, 22, 39, 0.94)',
        borderColor: 'rgba(0, 216, 255, 0.42)',
        borderWidth: 1,
        textStyle: { color: '#E6F1FF', fontSize: 11 },
      },
      legend: {
        top: 0,
        left: 4,
        itemWidth: 10,
        itemHeight: 3,
        textStyle: { color: '#94ACC9', fontSize: 9.5 },
      },
      grid: { left: 42, right: 8, top: 24, bottom: 20 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
        axisTick: { show: false },
        axisLabel: { color: '#8EA8C7', fontSize: 9.5, formatter: (v: string) => v.slice(5) },
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitNumber: 3,
        splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
        axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
      },
      series: [
        {
          name: `${shortReservoirLabel(node.name)}联调水位`,
          type: 'line',
          showSymbol: false,
          lineStyle: { color: '#38F2D2', width: 1.6 },
          itemStyle: { color: '#38F2D2' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(56, 242, 210, 0.24)' },
                { offset: 1, color: 'rgba(56, 242, 210, 0.02)' },
              ],
            },
          },
          data: node.points.map((p) => p.level_m),
          markLine: {
            symbol: 'none',
            silent: true,
            lineStyle: { color: '#ffd36b', width: 1.2, type: 'dashed' },
            label: { show: false },
            data: [{ xAxis: cascadeCurrentDate.value }],
          },
        },
      ],
    }
  }
  return {
    backgroundColor: 'transparent',
    animation: false,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(8, 22, 39, 0.94)',
      borderColor: 'rgba(0, 216, 255, 0.42)',
      borderWidth: 1,
      textStyle: { color: '#E6F1FF', fontSize: 11 },
    },
    legend: {
      top: 0,
      left: 4,
      itemWidth: 9,
      itemHeight: 3,
      itemGap: 8,
      textStyle: { color: '#94ACC9', fontSize: 9.5 },
    },
    grid: { left: 40, right: 8, top: 24, bottom: 20 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.35)' } },
      axisTick: { show: false },
      axisLabel: { color: '#8EA8C7', fontSize: 9.5, formatter: (v: string) => v.slice(5) },
    },
    yAxis: {
      type: 'value',
      splitNumber: 3,
      splitLine: { lineStyle: { color: 'rgba(92, 138, 184, 0.16)', type: 'dashed' } },
      axisLabel: { color: '#8EA8C7', fontSize: 9.5 },
    },
    series: [
      {
        name: '天然来水',
        type: 'line',
        showSymbol: false,
        lineStyle: { color: 'rgba(245, 158, 11, 0.85)', width: 1.2, type: 'dashed' },
        itemStyle: { color: '#F59E0B' },
        data: node.points.map((p) => p.natural_inflow_m3s),
      },
      {
        name: '梯级入库',
        type: 'line',
        showSymbol: false,
        lineStyle: { color: '#38BDF8', width: 1.3 },
        itemStyle: { color: '#38BDF8' },
        data: node.points.map((p) => p.inflow_m3s),
      },
      {
        name: '联调出库',
        type: 'line',
        showSymbol: false,
        lineStyle: { color: '#00D8FF', width: 1.7 },
        itemStyle: { color: '#00D8FF' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(0, 216, 255, 0.2)' },
              { offset: 1, color: 'rgba(0, 216, 255, 0.02)' },
            ],
          },
        },
        data: node.points.map((p) => p.outflow_m3s),
        markLine: {
          symbol: 'none',
          silent: true,
          lineStyle: { color: cascadeCompareNatural.value ? '#ff5c4d' : '#ffd36b', width: 1.2, type: 'dashed' },
          label: { show: false },
          data: [{ xAxis: cascadeCurrentDate.value }],
        },
      },
    ],
  }
})

watch(
  isCascadeMode,
  async (active) => {
    if (!active) {
      stopCascadePlayback()
      cascadeCompareNatural.value = false
      return
    }
    showNetwork.value = true
    if (!cascadeTopology.value) {
      cascadeTopology.value = await fetchCascadeTopology()
    }
    if (!cascadeResult.value) {
      await runCascadeSimulation(true)
    } else if (overviewEngine.value === '2d' && mapState.value === 'ready') {
      focusScenarioCharacteristicRegion()
    }
  },
  { immediate: true },
)

watch(mapState, (state) => {
  if (state === 'ready' && isCascadeMode.value && overviewEngine.value === '2d') {
    focusScenarioCharacteristicRegion()
  }
})

const cameraViews = [
  { id: 'dam', label: '枢纽定位', icon: LocateFixed },
  { id: 'reservoir', label: '库区定位', icon: MapPin },
  { id: 'river', label: '下游定位', icon: ChevronsRight },
] as const
const facilityOrder = new Map(
  ['spillway-tunnels', 'spillway-chute', 'dam-crest', 'rockfill-slope', 'powerhouse', 'intake-yintao', 'intake-tower', 'chute-1', 'gate-1', 'service-house', 'river-gauge', 'river-gauge-station', 'environmental-outlet'].map((id, index) => [id, index]),
)
const facilityIcons = new Map([
  ['service-house', Building2],
  ['powerhouse', Building2],
  ['river-gauge', Gauge],
  ['river-gauge-station', Gauge],
  ['environmental-outlet', Droplets],
])

const activeId = computed(() => String(props.model ? route.params.reservoirId ?? '' : route.query.facility ?? ''))
const active = computed(() => sites.value.find((s) => s.id === activeId.value) ?? (!activeId.value ? sites.value[0] : undefined))
const terrainSelection = computed<'procedural' | 'dsm' | 'real-dem'>(() => {
  if (!props.model || !active.value) return 'procedural'
  if (route.query.terrain === 'real-dem' && hasRealDamModel(active.value.id)) return 'real-dem'
  if (route.query.terrain === 'dsm' && active.value.id === 'jiudianxia') return 'dsm'
  if (route.query.terrain === 'procedural') return 'procedural'
  return hasRealDamModel(active.value.id) ? 'real-dem' : 'procedural'
})
const terrainPilotSelected = computed(() => terrainSelection.value === 'dsm')
const realDemSelected = computed(() => terrainSelection.value === 'real-dem')

function setOverviewEngine(next: string) {
  const normalized = normalizeOverviewEngine(next)
  if (normalized === overviewEngine.value) return
  void router.push({
    name: 'basin-overview',
    query: {
      facility: activeId.value || undefined,
      engine: normalized === '3d' ? '3d' : undefined,
      mode: isCascadeMode.value ? 'cascade' : undefined,
    },
  })
}

const activeRealDescriptor = computed(() =>
  realDemSelected.value && active.value ? getRealSceneDescriptor(active.value.id) : undefined,
)
const activeGateCount = computed(() => (activeRealDescriptor.value ? activeRealDescriptor.value.gateCount : virtualGateCount))
const visibleGateStates = computed(() =>
  Array.from({ length: activeGateCount.value }, (_, index) => Boolean(gateStates.value[index])),
)
const facilities = computed(() => {
  const source = activeRealDescriptor.value ? activeRealDescriptor.value.fallbackParts : damParts
  return source
    .map((part) => ({
      ...part,
      icon:
        part.gateIndex !== undefined
          ? PanelTopClose
          : part.id.startsWith('chute-') ||
              part.id === 'spillway-chute' ||
              part.id === 'spillway-tunnels' ||
              part.id === 'sluice-spillway' ||
              part.id === 'overflow-spillway'
            ? Waves
            : facilityIcons.get(part.id) ?? Landmark,
      searchText: [
        part.name,
        part.category,
        part.gateIndex !== undefined ? '闸门 开关' : '',
        part.id.startsWith('chute-') ||
        part.id === 'spillway-chute' ||
        part.id === 'spillway-tunnels' ||
        part.id === 'sluice-spillway' ||
        part.id === 'overflow-spillway'
          ? '溢洪道 泄洪洞 放空洞 冲沙闸 表孔'
          : '',
      ].join(' '),
    }))
    .sort((first, second) => (facilityOrder.get(first.id) ?? source.length) - (facilityOrder.get(second.id) ?? source.length))
})
const matchingFacilities = computed(() => facilities.value.filter((facility) => facility.searchText.includes(facilityFilter.value.trim())))
const weather = ref<DamWeather>('sunny')
const weatherOptions = [
  { value: 'sunny', label: '晴天' },
  { value: 'overcast', label: '阴天' },
  { value: 'rain', label: '雨天' },
  { value: 'fog', label: '雾天' },
] as const

function selectPart(id: string | null) {
  selectedPartId.value = id
  if (id && compact.value) {
    leftCollapsed.value = true
    rightCollapsed.value = true
  }
}

function locatePart(part: DamPart) {
  const registeredView = activeRealDescriptor.value?.partCameraView[part.id]
  const view: DamCamera =
    registeredView ??
    (part.id === 'river-gauge-station' ||
    part.id === 'river-gauge' ||
    part.id === 'environmental-outlet' ||
    part.id === 'powerhouse' ||
    part.id === 'stilling-basin' ||
    part.id === 'spillway-tunnels'
      ? 'river'
      : part.id === 'intake-tower' || part.id === 'intake-yintao' || part.id === 'diversion-intake' || part.id === 'upstream-face'
        ? 'reservoir'
        : 'dam')
  selectPart(part.id)
  cameraRequest.value = { view, partId: part.id }
}

function setCamera(view: DamCamera) {
  cameraRequest.value = { view }
}

function toggleGate(index: number) {
  const next = Array.from({ length: Math.max(gateStates.value.length, activeGateCount.value) }, (_, gate) =>
    gate === index ? !gateStates.value[gate] : Boolean(gateStates.value[gate]),
  )
  gateStates.value = next
}

function closeGates() {
  gateStates.value = new Array<boolean>(Math.max(virtualGateCount, activeGateCount.value)).fill(false)
}

const showHeaderWeather = computed(() => props.model && !compact.value && !!active.value)
const details = computed(() => active.value?.taoheDetail)
const filtered = computed(() =>
  sites.value.filter((site) => [site.name, site.river, site.region].some((v) => v?.includes(filter.value.trim()))),
)

let narrowScreen: MediaQueryList | undefined
const actions: readonly TwinMapAction[] = [
  { id: 'in', label: '放大地图', icon: 'zoom-in' },
  { id: 'out', label: '缩小地图', icon: 'zoom-out' },
  { id: 'fit', label: '定位全流域', icon: 'reset-view' },
]

function syncRails() {
  compact.value = narrowScreen?.matches ?? false
  leftCollapsed.value = compact.value
  rightCollapsed.value = compact.value
}

function toggleRail(side: 'left' | 'right', collapsed: boolean) {
  if (side === 'left') {
    leftCollapsed.value = collapsed
    if (compact.value && !collapsed) rightCollapsed.value = true
  } else {
    rightCollapsed.value = collapsed
    if (compact.value && !collapsed) leftCollapsed.value = true
  }
}

function mapAction(id: string) {
  if (id === 'in') sceneHostRef.value?.zoom(1)
  if (id === 'out') sceneHostRef.value?.zoom(-1)
  if (id === 'fit') {
    if (activeId.value) {
      void router.push({
        name: 'basin-overview',
        query: overviewEngine.value === '3d' ? { engine: '3d' } : {},
      })
    } else {
      sceneHostRef.value?.fit()
    }
  }
}

watch(
  catalogRetry,
  async (_, __, cleanup) => {
    const task = new AbortController()
    cleanup(() => task.abort())
    catalogState.value = 'loading'
    try {
      const data = await fetchBasinCatalog(task.signal)
      if (task.signal.aborted) return
      sites.value = data.facilities
      basinInfo.value = data.basin
      catalogState.value = 'ready'
    } catch {
      if (!task.signal.aborted) catalogState.value = 'error'
    }
  },
  { immediate: true },
)

function select(id: string) {
  if (compact.value) leftCollapsed.value = true
  if (isCascadeMode.value && cascadeResult.value?.nodes.some((n) => n.site_id === id)) {
    cascadeFocusSiteId.value = id
    cascadeRuleCardOpen.value = true
    return
  }
  void router.push({
    name: 'basin-overview',
    query: {
      facility: id,
      engine: overviewEngine.value === '3d' ? '3d' : undefined,
      mode: isCascadeMode.value ? 'cascade' : undefined,
    },
  })
}

function enterThreeDimensionalScene() {
  if (!active.value) return
  void router.push({
    name: 'reservoir-twin',
    params: { reservoirId: active.value.id },
    query: {
      mode: 'monitor',
      fromEngine: overviewEngine.value === '3d' ? '3d' : undefined,
    },
  })
}

watch(activeId, () => {
  selectedPartId.value = null
  facilityFilter.value = ''
  setCamera('dam')
  damReady.value = false
  closeGates()
})

onMounted(() => {
  narrowScreen = matchMedia('(max-width: 1050px)')
  narrowScreen.addEventListener('change', syncRails)
  syncRails()
})

onBeforeUnmount(() => {
  stopCascadePlayback()
  narrowScreen?.removeEventListener('change', syncRails)
})
</script>

<template>
  <TwinStyleScope class="upper-workspace" family="industrial-hud" theme="industrial-hud" density="comfortable">
    <TwinLayout
      template="L01"
      :class="{ 'upper-reservoir-layout': model }"
      :left-collapsed="leftCollapsed"
      :right-collapsed="rightCollapsed"
      @update:left-collapsed="toggleRail('left', $event)"
      @update:right-collapsed="toggleRail('right', $event)"
    >
      <template #header>
        <TwinHeader
          :title="compact ? '水库流域' : '水库流域数字孪生系统'"
          :subtitle="model ? '单库三维实景 · 枢纽模型' : isCascadeMode ? '黄河上游干支流 · 梯级联合调度' : overviewEngine === '3d' ? '河源至河口镇 · 三维地形态势' : '河源至河口镇 · 流域与水库'"
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          :compact="compact"
          :class="['upper-header--clean', { 'upper-header--weather': showHeaderWeather }]"
        >
          <template #left>
            <nav v-if="!compact" class="upper-nav" :class="{ 'upper-nav--reservoir': model }" aria-label="工作台导航">
              <RouterLink
                v-if="model"
                :to="{ name: 'basin-overview', query: overviewEngine === '3d' ? { engine: '3d' } : {} }"
              >
                <Layers :size="17" aria-hidden="true" />流域总览
              </RouterLink>
              <button
                v-else
                type="button"
                class="upper-nav-tab"
                :class="{ 'upper-nav-tab--active': !isCascadeMode }"
                data-testid="overview-mode-tab-basin"
                @click="setOverviewMode('overview')"
              >
                <Layers :size="14" aria-hidden="true" />流域总览
              </button>
              <button
                v-if="!model"
                type="button"
                class="upper-nav-tab"
                :class="{ 'upper-nav-tab--active': isCascadeMode }"
                data-testid="overview-mode-tab-cascade"
                @click="setOverviewMode('cascade')"
              >
                <GitBranch :size="14" aria-hidden="true" />梯级联调
              </button>
              <RouterLink v-if="model" :to="{ name: 'basin-overview', query: { facility: activeId } }">
                <ArrowLeft :size="17" aria-hidden="true" />返回所选水库
              </RouterLink>
              <RouterLink v-if="model && active" :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { mode: 'monitor' } }">
                <Activity :size="16" aria-hidden="true" />三态工作台
              </RouterLink>
            </nav>
          </template>
          <template v-if="showHeaderWeather && active" #right>
            <TwinPanel title="库区天气" variant="overlay" frame-style="P04" hide-header :padded="false" data-testid="upper-header-weather">
              <BasinWeather :longitude="active.longitude" :latitude="active.latitude" :location-name="active.name" compact />
            </TwinPanel>
          </template>
          <template v-else-if="!compact" #right>
            <div class="upper-header-badge twin-tabular" data-testid="upper-header-context">
              <template v-if="isCascadeMode">
                <span>GloFAS v4.0</span>
                <i aria-hidden="true" />
                <strong v-if="cascadeResult">误差 {{ cascadeResult.total_mass_balance_error_mm3.toFixed(2) }} Mm³</strong>
                <strong v-else>梯级联合调度</strong>
              </template>
              <template v-else>
                <span>黄河上游</span>
                <i aria-hidden="true" />
                <strong>{{ sites.length || 23 }} 处工程</strong>
              </template>
            </div>
          </template>
        </TwinHeader>
      </template>

      <template #left>
        <TwinPanel v-if="model && active" title="水库设施查询" frame-style="P04" data-testid="virtual-facility-panel">
          <label class="upper-search upper-facility-search">
            <Search :size="16" aria-hidden="true" />
            <span class="sr-only">搜索本库设施</span>
            <input v-model="facilityFilter" placeholder="搜索本库设施（如泄槽、取水塔）" />
          </label>
          <div class="upper-facilities twin-scroll">
            <TwinButton
              v-for="facility in matchingFacilities"
              :key="facility.id"
              variant="wireframe"
              block
              :selected="selectedPartId === facility.id"
              :aria-pressed="selectedPartId === facility.id"
              :disabled="!damReady"
              @click="locatePart(facility)"
            >
              <template #icon><component :is="facility.icon" :size="17" aria-hidden="true" /></template>
              <span>{{ facility.name }}</span><ChevronRight :size="15" aria-hidden="true" />
            </TwinButton>
            <p v-if="!matchingFacilities.length" role="status" class="muted">暂无匹配设施</p>
          </div>
        </TwinPanel>

        <template v-else-if="!model && isCascadeMode">
          <TwinPanel title="梯级联调情景" frame-style="P04" variant="highlight" class="upper-panel-fixed" data-testid="cascade-control-panel">
            <div class="cascade-presets-grid" role="group" aria-label="梯级联调情景选择">
              <button
                v-for="p in cascadeTopology?.presets ?? []"
                :key="p.preset_id"
                type="button"
                class="cascade-preset-card"
                :class="{ 'cascade-preset-card--active': cascadePresetId === p.preset_id }"
                :data-testid="`cascade-preset-${p.preset_id}`"
                @click="applyCascadePreset(p)"
              >
                <strong>{{ getScenarioProfile(p.preset_id).title }}</strong>
                <small>{{ getScenarioProfile(p.preset_id).sub }}</small>
              </button>
            </div>

            <div class="cascade-compare-bar" role="group" aria-label="联控与无调度天然对比">
              <button
                type="button"
                class="cascade-compare-btn"
                :class="{ 'cascade-compare-btn--on': !cascadeCompareNatural }"
                data-testid="cascade-compare-regulated"
                @click="cascadeCompareNatural = false"
              >
                开启梯级联控
              </button>
              <button
                type="button"
                class="cascade-compare-btn"
                :class="{ 'cascade-compare-btn--warn': cascadeCompareNatural }"
                data-testid="cascade-compare-natural"
                @click="cascadeCompareNatural = true"
              >
                关闭联控（天然）
              </button>
            </div>

            <button
              type="button"
              class="cascade-adv-toggle"
              :aria-expanded="cascadeShowAdvanced"
              data-testid="cascade-advanced-toggle"
              @click="cascadeShowAdvanced = !cascadeShowAdvanced"
            >
              <span><SlidersHorizontal :size="11" aria-hidden="true" />参数微调（日期 / 来水 / 控泄）</span>
              <ChevronDown :size="13" :class="{ 'is-open': cascadeShowAdvanced }" aria-hidden="true" />
            </button>

            <div v-if="cascadeShowAdvanced" class="cascade-adv-body">
              <div class="cascade-date-row twin-tabular">
                <span>时段</span>
                <input
                  v-model="cascadeStartDate"
                  type="date"
                  :min="cascadeTopology?.available_start_date ?? '2021-07-06'"
                  :max="cascadeEndDate || cascadeTopology?.available_end_date || '2026-05-31'"
                  aria-label="梯级联调开始日期"
                  data-testid="cascade-start-date"
                />
                <i>~</i>
                <input
                  v-model="cascadeEndDate"
                  type="date"
                  :min="cascadeStartDate || cascadeTopology?.available_start_date || '2021-07-06'"
                  :max="cascadeTopology?.available_end_date ?? '2026-05-31'"
                  aria-label="梯级联调结束日期"
                  data-testid="cascade-end-date"
                />
                <button
                  type="button"
                  class="cascade-run-btn"
                  :disabled="cascadeLoading"
                  data-testid="cascade-run-btn"
                  @click="runCascadeSimulation(false)"
                >
                  {{ cascadeLoading ? '…' : '联调' }}
                </button>
              </div>
              <p v-if="cascadeError" class="cascade-error">{{ cascadeError }}</p>

              <div class="cascade-scale-row twin-tabular">
                <label class="cascade-select-field">
                  <span>干流来水</span>
                  <select
                    :value="cascadeInflowScale"
                    data-testid="cascade-inflow-scale"
                    @change="cascadePresetId = ''; cascadeInflowScale = Number(($event.target as HTMLSelectElement).value); runCascadeSimulation(false)"
                  >
                    <option v-for="v in cascadeInflowOptions" :key="v" :value="v">{{ v.toFixed(2).replace(/0$/, '') }}×</option>
                  </select>
                </label>
                <label class="cascade-select-field">
                  <span>洮河来水</span>
                  <select
                    :value="cascadeTaoheScale"
                    data-testid="cascade-taohe-scale"
                    @change="cascadePresetId = ''; cascadeTaoheScale = Number(($event.target as HTMLSelectElement).value); runCascadeSimulation(false)"
                  >
                    <option v-for="v in cascadeInflowOptions" :key="v" :value="v">{{ v.toFixed(2).replace(/0$/, '') }}×</option>
                  </select>
                </label>
              </div>

              <div class="cascade-hubs-block twin-tabular">
                <div
                  v-for="hub in [
                    { id: 'longyangxia', label: '龙羊峡' },
                    { id: 'liujiaxia', label: '刘家峡' },
                    { id: 'jiudianxia', label: '九甸峡' },
                  ]"
                  :key="hub.id"
                  class="cascade-hub-row"
                >
                  <span class="cascade-hub-name">{{ hub.label }}</span>
                  <select
                    :value="cascadeHubOverrides[hub.id]?.offset ?? 0"
                    :aria-label="`${hub.label}控蓄偏移`"
                    :data-testid="`cascade-hub-${hub.id}-offset`"
                    @change="updateCascadeHubOverride(hub.id, 'offset', ($event.target as HTMLSelectElement).value)"
                  >
                    <option v-for="v in cascadeOffsetOptions" :key="v" :value="v">
                      {{ v < 0 ? `腾库${v}m` : v > 0 ? `蓄水+${v}m` : '控蓄0m' }}
                    </option>
                  </select>
                  <select
                    :value="cascadeHubOverrides[hub.id]?.cap ?? ''"
                    :aria-label="`${hub.label}最大控泄`"
                    :data-testid="`cascade-hub-${hub.id}-cap`"
                    @change="updateCascadeHubOverride(hub.id, 'cap', ($event.target as HTMLSelectElement).value)"
                  >
                    <option v-for="opt in cascadeCapOptionsBySite[hub.id]" :key="opt.label" :value="opt.value ?? ''">{{ opt.label }}</option>
                  </select>
                </div>
              </div>
            </div>
          </TwinPanel>

          <TwinPanel title="梯级节点状态" frame-style="P04" class="upper-panel-fill" data-testid="cascade-nodes-panel">
            <div class="cascade-node-list twin-scroll twin-tabular">
              <div
                v-for="node in cascadeResult?.nodes ?? []"
                :key="node.site_id"
                class="cascade-node-item"
                :class="{ 'cascade-node-item--active': cascadeFocusSiteId === node.site_id }"
                :data-testid="`cascade-node-${node.site_id}`"
                @click="selectCascadeNode(node.site_id)"
              >
                <div class="cascade-node-item__top">
                  <span class="cascade-node-item__title">
                    <i class="cascade-risk-dot" :class="`cascade-risk-dot--${getNodeDisplayRisk(node)}`" />
                    <strong>{{ shortReservoirLabel(node.name) }}</strong>
                    <small class="cascade-branch-tag" :class="`cascade-branch-tag--${node.branch}`">
                      {{ node.branch === 'mainstem' ? '干流' : '洮河' }}
                    </small>
                  </span>
                  <span class="cascade-node-level">{{ (getNodeDayPoint(node)?.level_m ?? node.max_level_m).toFixed(1) }}m</span>
                </div>
                <div class="cascade-node-item__metrics">
                  <span v-if="cascadeCompareNatural">
                    天然 <strong>{{ Math.round(getNodeDayPoint(node)?.natural_inflow_m3s ?? node.peak_natural_m3s) }}</strong> m³/s
                  </span>
                  <span v-else>
                    入 {{ Math.round(getNodeDayPoint(node)?.inflow_m3s ?? node.peak_inflow_m3s) }}→<strong>{{ Math.round(getNodeDayPoint(node)?.outflow_m3s ?? node.peak_outflow_m3s) }}</strong> m³/s
                  </span>
                  <span
                    v-if="!cascadeCompareNatural && activeScenarioKind !== 'drought'"
                    class="cascade-shave-val"
                    :class="{ 'cascade-shave-val--pos': node.peak_shaving_vs_natural_pct >= 5 }"
                  >
                    削峰 {{ node.peak_shaving_vs_natural_pct.toFixed(1) }}%
                  </span>
                  <span v-else-if="!cascadeCompareNatural" class="cascade-shave-val cascade-shave-val--pos">
                    蓄水 {{ Math.round(getNodeDayPoint(node)?.fill_ratio_pct ?? node.max_fill_ratio_pct) }}%
                  </span>
                </div>
              </div>
            </div>
          </TwinPanel>

          <TwinPanel title="地图图例" frame-style="P04" class="upper-panel-fixed upper-legend-panel" data-testid="upper-map-legend">
            <div class="cascade-legend-sections">
              <div class="cascade-legend-group">
                <div class="cascade-legend-group__title">河道水情</div>
                <div class="upper-legend-grid">
                  <span><i class="lg-line lg-line--flood" />洪峰超警（≥90%）</span>
                  <span><i class="lg-line lg-line--elevated" />偏高关注（66–90%）</span>
                  <span><i class="lg-line lg-line--mainstem" />正常流态（34–66%）</span>
                  <span><i class="lg-line lg-line--drought" />枯水低流（&lt;34%）</span>
                </div>
              </div>
              <div class="cascade-legend-group">
                <div class="cascade-legend-group__title">水库节点状态（点击查调度规则）</div>
                <div class="upper-legend-grid">
                  <span><i class="lg-status lg-status--normal" />正常运行（安全）</span>
                  <span><i class="lg-status lg-status--watch" />高蓄控泄（≥86%）</span>
                  <span><i class="lg-status lg-status--warning" />超警承压（≥98%）</span>
                  <span><i class="lg-status lg-status--focus" />当前聚焦站点</span>
                </div>
              </div>
            </div>
          </TwinPanel>
        </template>

        <TwinPanel v-else-if="!model" title="流域工程" frame-style="P04" class="upper-panel-fill">
          <label class="upper-search">
            <span class="sr-only">搜索水库或河流</span>
            <input v-model="filter" placeholder="搜索水库或河流" />
          </label>
          <p v-if="catalogState === 'loading'" role="status">正在读取工程名录</p>
          <div v-else-if="catalogState === 'error'">
            <p role="alert">工程名录暂不可用</p>
            <TwinButton size="sm" @click="catalogRetry++">重试</TwinButton>
          </div>
          <div v-else class="upper-sites twin-scroll">
            <button
              v-for="site in filtered"
              :key="site.id"
              type="button"
              :data-testid="`overview-site-${site.id}`"
              :aria-pressed="active?.id === site.id"
              @click="select(site.id)"
            >
              <span><strong>{{ site.name }}</strong><small>{{ site.river || '黄河上游' }}</small></span>
              <ChevronRight :size="16" />
            </button>
            <p v-if="!filtered.length">暂无匹配工程</p>
          </div>
        </TwinPanel>

        <template v-if="!model && !isCascadeMode">
          <TwinPanel title="底图与图层" class="upper-layers upper-panel-fixed" frame-style="P04">
            <div class="basemap-grid" role="group" aria-label="底图切换" data-testid="overview-basemap-picker">
              <TwinButton
                v-for="preset in BASEMAP_PRESETS"
                :key="preset.id"
                size="sm"
                variant="wireframe"
                block
                :data-testid="`basemap-${preset.id}`"
                :selected="basemap === preset.id"
                :aria-pressed="basemap === preset.id"
                @click="basemap = preset.id"
              >
                {{ preset.label }}
              </TwinButton>
            </div>
            <div class="layer-toggles">
              <label><input v-model="showNetwork" type="checkbox" /> 详细支流河网</label>
              <label><input v-model="showEnclosed" type="checkbox" /> 归并内流区</label>
              <label v-if="overviewEngine === '3d'">
                <input v-model="cesiumTerrain" type="checkbox" data-testid="cesium-terrain-toggle" />
                三维地形起伏
              </label>
            </div>
          </TwinPanel>

          <TwinPanel title="地图图例" frame-style="P04" class="upper-panel-fixed upper-legend-panel" data-testid="upper-map-legend">
            <div class="upper-legend-grid">
              <span><i class="lg-box lg-box--basin" />流域边界</span>
              <span><i class="lg-line lg-line--mainstem" />黄河干流</span>
              <span><i class="lg-line lg-line--taohe" />洮河支流</span>
              <span><i class="lg-beacon lg-beacon--core" />1:1 实景核心库</span>
              <span><i class="lg-dot lg-dot--minor" />流域工程</span>
              <span><i class="lg-box lg-box--enclosed" />归并内流区</span>
            </div>
          </TwinPanel>
        </template>

        <div v-else-if="model && active" class="upper-scene-controls">
          <TwinPanel title="场景控制" frame-style="P04" data-testid="virtual-scene-panel">
            <div class="upper-view-options" role="group" aria-label="观察视角">
              <TwinButton
                v-for="view in cameraViews"
                :key="view.id"
                variant="wireframe"
                block
                :data-testid="`virtual-camera-${view.id}`"
                :selected="cameraRequest.view === view.id"
                :aria-pressed="cameraRequest.view === view.id"
                :disabled="!damReady"
                @click="setCamera(view.id)"
              >
                <template #icon><component :is="view.icon" :size="21" aria-hidden="true" /></template>
                {{ view.label }}
              </TwinButton>
              <TwinButton aria-label="复位当前视角" variant="wireframe" block :disabled="!damReady" @click="setCamera(cameraRequest.view)">
                <template #icon><RotateCcw :size="21" aria-hidden="true" /></template>
                视角复位
              </TwinButton>
            </div>
            <div class="upper-weather-options" role="group" aria-label="手动天气" data-testid="virtual-weather-panel">
              <TwinButton
                v-for="option in weatherOptions"
                :key="option.value"
                size="sm"
                variant="wireframe"
                :data-testid="`virtual-weather-${option.value}`"
                :selected="weather === option.value"
                :aria-pressed="weather === option.value"
                :disabled="!damReady"
                @click="weather = option.value"
              >
                {{ option.label }}
              </TwinButton>
            </div>
          </TwinPanel>
          <TwinPanel
            title="闸门控制"
            frame-style="P04"
            role="region"
            aria-label="闸门控制"
            data-testid="virtual-gate-panel"
          >
            <div class="upper-gate-controls" role="group" aria-label="逐孔启闭">
              <TwinButton
                v-for="(open, index) in visibleGateStates"
                :key="index"
                size="sm"
                variant="wireframe"
                block
                :data-testid="`virtual-gate-${index + 1}`"
                :aria-label="`${index + 1} 号闸门`"
                :aria-pressed="open"
                :selected="open"
                :disabled="!damReady"
                @click="toggleGate(index)"
              >
                <span>{{ index + 1 }} 号闸</span><small :class="{ 'gate-open': open }">{{ open ? '开启 · 放水动画' : '关闭' }}</small>
              </TwinButton>
            </div>
            <TwinButton
              class="upper-close-gates"
              size="sm"
              variant="wireframe"
              block
              :disabled="!damReady || !visibleGateStates.some(Boolean)"
              @click="closeGates"
            >
              全关
            </TwinButton>
          </TwinPanel>
        </div>
      </template>

      <template #scene>
        <div class="upper-stage" aria-label="流域与枢纽场景">
          <template v-if="model && !active">
            <p class="upper-stage-message" role="status">{{ catalogState === 'loading' ? '正在读取设施信息' : '当前目录没有该设施' }}</p>
          </template>
          <UnifiedSceneHost
            v-else
            ref="sceneHostRef"
            :engine="activeHostEngine"
            :view-mode="model ? 'engineering' : 'basin'"
            :sites="sites"
            :active-site="active"
            :active-id="activeId"
            :catalog-ready="catalogState === 'ready'"
            :show-network="showNetwork"
            :show-enclosed="showEnclosed"
            :basemap="basemap"
            :cascade-overlay="cascadeMapOverlay"
            :cesium-terrain="cesiumTerrain"
            :dam-title="active ? active.name + (realDemSelected ? ' · 1:1 实景枢纽' : ' · 三维枢纽场景') : undefined"
            :selected-part-id="selectedPartId"
            :gate-states="visibleGateStates"
            :weather="weather"
            :camera-request="cameraRequest"
            :left-rail-open="!leftCollapsed"
            :right-rail-open="!rightCollapsed"
            :terrain-site="terrainPilotSelected && active ? active.id : undefined"
            :real-dem-model="realDemSelected"
            :show-terrain-notice="false"
            @state-change="mapState = $event"
            @imagery-change="imageryState = $event"
            @select-site="select"
            @dam-ready="damReady = $event"
            @part-select="selectPart($event?.id ?? null)"
          />

          <template v-if="!model && isCascadeMode && cascadeResult">
            <div
              v-if="cascadeRuleCardOpen && focusedCascadeRuleInfo"
              class="cascade-rule-popover twin-tabular"
              role="dialog"
              aria-label="当前站点调度规则"
              data-testid="cascade-station-rule-card"
            >
              <div class="cascade-rule-popover__head">
                <div class="cascade-rule-popover__title">
                  <i class="cascade-risk-dot" :class="`cascade-risk-dot--${focusedCascadeRuleInfo.risk}`" />
                  <strong>{{ focusedCascadeRuleInfo.node.name }}</strong>
                  <span class="cascade-branch-tag" :class="`cascade-branch-tag--${focusedCascadeRuleInfo.node.branch}`">
                    {{ focusedCascadeRuleInfo.node.branch === 'mainstem' ? '黄河干流' : '洮河支流' }}
                  </span>
                  <small class="cascade-rule-role">{{ focusedCascadeRuleInfo.node.regulation_type || focusedCascadeRuleInfo.roleLabel }}</small>
                  <small class="cascade-rule-status" :class="`cascade-rule-status--${focusedCascadeRuleInfo.risk}`">
                    {{ focusedCascadeRuleInfo.riskLabel }}
                  </small>
                </div>
                <button
                  type="button"
                  class="cascade-rule-close"
                  aria-label="关闭站点调度规则卡"
                  data-testid="cascade-rule-close"
                  @click="cascadeRuleCardOpen = false"
                >
                  <X :size="14" aria-hidden="true" />
                </button>
              </div>

              <div class="cascade-rule-meta">
                <span>死水位 <strong>{{ focusedCascadeRuleInfo.node.dead_level_m != null ? `${focusedCascadeRuleInfo.node.dead_level_m.toFixed(1)}m` : '—' }}</strong></span>
                <span>正常蓄水位 <strong>{{ focusedCascadeRuleInfo.node.normal_level_m != null ? `${focusedCascadeRuleInfo.node.normal_level_m.toFixed(1)}m` : '—' }}</strong></span>
                <span>总库容 <strong>{{ focusedCascadeRuleInfo.node.total_storage_mm3 != null ? `${(focusedCascadeRuleInfo.node.total_storage_mm3 / 100).toFixed(2)} 亿m³` : '—' }}</strong></span>
                <span>当日水位 <strong>{{ (focusedCascadeRuleInfo.pt?.level_m ?? focusedCascadeRuleInfo.node.max_level_m).toFixed(1) }}m（蓄{{ Math.round(focusedCascadeRuleInfo.pt?.fill_ratio_pct ?? focusedCascadeRuleInfo.node.max_fill_ratio_pct) }}%）</strong></span>
              </div>

              <div class="cascade-rule-routing">{{ focusedCascadeRuleInfo.routingText }}</div>

              <ul class="cascade-rule-list">
                <li v-for="(line, idx) in focusedCascadeRuleInfo.ruleBullets" :key="idx">{{ line }}</li>
              </ul>

              <div class="cascade-rule-foot">
                <span v-if="cascadeCompareNatural">
                  当日天然来水 <strong>{{ Math.round(focusedCascadeRuleInfo.pt?.natural_inflow_m3s ?? focusedCascadeRuleInfo.node.peak_natural_m3s) }} m³/s</strong>（无拦蓄）
                </span>
                <span v-else>
                  当日入库 <strong>{{ Math.round(focusedCascadeRuleInfo.pt?.inflow_m3s ?? 0) }}</strong> → 出库 <strong>{{ Math.round(focusedCascadeRuleInfo.pt?.outflow_m3s ?? 0) }} m³/s</strong>
                </span>
                <button
                  type="button"
                  class="cascade-rule-3d-btn"
                  @click="jumpToSite3dSim(focusedCascadeRuleInfo.node.site_id)"
                >
                  <Box :size="12" aria-hidden="true" />
                  <span>进入 1:1 三维仿真</span>
                  <ChevronRight :size="12" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div class="cascade-playback-bar twin-tabular" data-testid="cascade-playback-bar">
              <button
                type="button"
                class="cascade-play-btn"
                :aria-label="cascadePlaying ? '暂停演进' : '播放逐日演进'"
                data-testid="cascade-play-toggle"
                @click="toggleCascadePlayback"
              >
                <Pause v-if="cascadePlaying" :size="13" aria-hidden="true" />
                <Play v-else :size="13" aria-hidden="true" />
                <span>{{ cascadePlaying ? '暂停' : '播放' }}</span>
              </button>
              <div class="cascade-play-date">
                <strong>{{ cascadeCurrentDate }}</strong>
                <small>{{ cascadeKeyDayTag }}</small>
              </div>
              <input
                v-model.number="cascadeDayIndex"
                type="range"
                class="cascade-play-slider"
                :min="0"
                :max="Math.max(0, cascadeTotalDays - 1)"
                aria-label="梯级演进日期进度"
                data-testid="cascade-day-slider"
                @input="stopCascadePlayback"
              />
              <button
                type="button"
                class="cascade-quick-btn"
                data-testid="cascade-jump-keyday"
                @click="jumpToCascadeKeyDay"
              >
                {{ activeScenarioKind === 'drought' ? '最枯日' : '洪峰日' }}
              </button>
              <button
                type="button"
                class="cascade-quick-btn"
                :title="`聚焦${activeScenarioProfile.regionLabel}`"
                data-testid="cascade-focus-region"
                @click="focusScenarioCharacteristicRegion"
              >
                <Crosshair :size="11" aria-hidden="true" />特点区
              </button>
              <button
                type="button"
                class="cascade-quick-btn"
                title="恢复全流域全景"
                data-testid="cascade-focus-full"
                @click="focusCascadeFullBasin"
              >
                <Maximize2 :size="11" aria-hidden="true" />全景
              </button>
            </div>
          </template>
          <template v-else-if="!model">
            <div class="upper-scene-heading">
              <strong>{{ activeId && active ? active.name : '黄河上游流域' }}</strong>
              <small v-if="activeId && active">{{ active.river || '黄河上游' }}</small>
              <small v-else-if="basinInfo">河源 → 河口镇 · {{ basinInfo.subbasinCount }} 子流域 · {{ sites.length }} 处工程</small>
            </div>
            <div v-if="catalogState === 'error'" class="upper-stage-message">
              <p role="alert">地图资料暂不可用</p>
              <TwinButton size="sm" @click="catalogRetry++">重试</TwinButton>
            </div>
          </template>
        </div>
      </template>

      <template v-if="!model && mapState === 'ready'" #toolbar>
        <TwinMapToolbar :actions="actions" @action="mapAction" />
      </template>

      <template #right>
        <template v-if="!model && isCascadeMode">
          <TwinPanel title="联控效果简报" frame-style="P04" variant="highlight" class="upper-panel-fixed" data-testid="cascade-summary-panel">
            <p
              class="cascade-story-banner"
              :class="{
                'cascade-story-banner--warn': isNaturalDayAlert,
                'cascade-story-banner--drought': activeScenarioKind === 'drought' && !cascadeCompareNatural,
              }"
              data-testid="cascade-story-brief"
            >
              {{ cascadeStoryBrief }}
            </p>
            <div v-if="cascadeResult" class="cascade-kpi-grid twin-tabular">
              <div v-if="activeScenarioKind === 'drought'" class="cascade-kpi-card">
                <span>下游最小保供</span>
                <strong class="cascade-kpi-accent">
                  {{ Math.round(cascadeCompareNatural ? cascadeDroughtStats.minNatural : cascadeDroughtStats.minOutflow) }} m³/s
                </strong>
                <small>{{ cascadeCompareNatural ? '无调度天然最低流量' : '刘家峡全期不断流底线' }}</small>
              </div>
              <div v-else-if="cascadeCompareNatural" class="cascade-kpi-card">
                <span>无调度天然洪峰</span>
                <strong class="cascade-kpi-warn">{{ Math.round(cascadeResult.system_peak_natural_m3s) }} m³/s</strong>
                <small>未拦洪直冲下游出口</small>
              </div>
              <div v-else class="cascade-kpi-card">
                <span>刘家峡总闸削峰</span>
                <strong class="cascade-kpi-accent">{{ cascadeResult.system_peak_shaving_pct.toFixed(1) }}%</strong>
                <small>{{ Math.round(cascadeResult.system_peak_natural_m3s) }} → {{ Math.round(cascadeResult.system_peak_outflow_m3s) }} m³/s</small>
              </div>

              <div v-if="activeScenarioKind === 'drought'" class="cascade-kpi-card">
                <span>群库蓄水变化</span>
                <strong class="cascade-kpi-good">
                  {{ cascadeDroughtStats.deltaStorageMm3 >= 0 ? '+' : '' }}{{ Math.round(cascadeDroughtStats.deltaStorageMm3) }} Mm³
                </strong>
                <small>期末较期初净增蓄水</small>
              </div>
              <div v-else class="cascade-kpi-card">
                <span>聚焦节点 · 当日</span>
                <strong>{{ focusedCascadeNode ? shortReservoirLabel(focusedCascadeNode.name) : '—' }}</strong>
                <small v-if="focusedCascadeNode">
                  出 {{ Math.round(cascadeCompareNatural ? (getNodeDayPoint(focusedCascadeNode)?.natural_inflow_m3s ?? 0) : (getNodeDayPoint(focusedCascadeNode)?.outflow_m3s ?? 0)) }} m³/s · 蓄 {{ Math.round(getNodeDayPoint(focusedCascadeNode)?.fill_ratio_pct ?? 0) }}%
                </small>
              </div>

              <div class="cascade-kpi-card">
                <span>特点展示区</span>
                <strong>{{ activeScenarioProfile.regionLabel }}</strong>
                <small>{{ cascadeCurrentDate }} · {{ cascadeKeyDayTag }}</small>
              </div>
              <div class="cascade-kpi-card">
                <span>全线水量平衡</span>
                <strong class="cascade-kpi-good">{{ cascadeResult.total_mass_balance_error_mm3.toFixed(2) }} Mm³</strong>
                <small>梯级节点质量守恒</small>
              </div>
            </div>
            <button
              v-if="focusedCascadeNode"
              type="button"
              class="upper-action upper-action--twin cascade-drill-btn"
              data-testid="cascade-enter-focused-3d"
              @click="jumpToSite3dSim(focusedCascadeNode.site_id)"
            >
              <Box :size="15" />
              <span>进入 {{ shortReservoirLabel(focusedCascadeNode.name) }} 1:1 三维仿真</span>
              <ChevronRight :size="14" />
            </button>
          </TwinPanel>

          <TwinPanel title="沿程洪峰对比" unit="m³/s" frame-style="P04" class="upper-panel-fill" data-testid="cascade-profile-chart-panel">
            <div class="cascade-chart-wrap">
              <TwinChart v-if="cascadeProfileChartOption" kind="C01" :option="cascadeProfileChartOption" height="100%" :animate="false" />
              <TwinChart v-else kind="C02" height="100%" empty empty-text="正在加载沿程削峰对比…" />
            </div>
          </TwinPanel>

          <TwinPanel
            :title="focusedCascadeNode ? `${shortReservoirLabel(focusedCascadeNode.name)}过程` : '单库演进'"
            :unit="cascadeNodeChartTab === 'flow' ? 'm³/s' : 'm'"
            frame-style="P04"
            class="upper-panel-fill"
            data-testid="cascade-node-chart-panel"
          >
            <template #extra>
              <TwinSegmented
                v-model="cascadeNodeChartTab"
                :options="cascadeNodeChartTabOptions"
                size="sm"
                aria-label="切换流量与水位过程"
                data-testid="cascade-node-chart-tab"
              />
            </template>
            <div class="cascade-chart-wrap">
              <TwinChart v-if="cascadeNodeChartOption" kind="C03" :option="cascadeNodeChartOption" height="100%" :animate="false" />
              <TwinChart v-else kind="C02" height="100%" empty empty-text="请选择梯级水库查看过程线" />
            </div>
          </TwinPanel>
        </template>

        <template v-else>
        <TwinPanel title="工程档案" frame-style="P04" class="upper-panel-fixed" data-testid="upper-site-detail">
          <template v-if="active">
            <h2 class="upper-site-name">{{ active.name }}</h2>
            <p class="muted">{{ [active.region, active.river || '黄河上游', active.kind || '水利工程'].filter(Boolean).join(' · ') }}</p>
            <dl v-if="details" class="upper-facts">
              <div v-for="item in details.specifications" :key="item.label"><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div>
            </dl>
            <p class="muted twin-tabular">{{ active.longitude.toFixed(3) }}°E · {{ active.latitude.toFixed(3) }}°N</p>

            <button
              v-if="!model"
              type="button"
              class="upper-action upper-action--twin"
              data-testid="upper-enter-scene"
              @click="enterThreeDimensionalScene"
            >
              <Box :size="16" />
              <span>进入三维场景</span>
              <small class="upper-action__badge">{{ hasRealDamModel(active.id) ? '1:1 实景' : '三维场景' }}</small>
              <ChevronRight :size="15" />
            </button>
          </template>
          <p v-else>请从地图或目录选择一座水库。</p>
        </TwinPanel>
        <TwinPanel v-if="active && (!model || compact)" title="库区天气" frame-style="P04" class="upper-panel-fixed">
          <BasinWeather :longitude="active.longitude" :latitude="active.latitude" :location-name="active.name" />
        </TwinPanel>
        <template v-if="model && active">
          <TwinPanel title="径流监测" frame-style="P04" data-testid="upper-runoff-panel" class="upper-monitoring">
            <div class="upper-monitoring__scope"><span>历史径流过程（近 30 天）</span><small>径流量（m³/s）</small></div>
            <TwinChart kind="C02" height="var(--upper-monitoring-chart-height)" empty empty-text="径流监测数据待接入" />
          </TwinPanel>
          <TwinPanel title="历史水位" frame-style="P04" data-testid="upper-water-level-panel" class="upper-monitoring">
            <div class="upper-monitoring__scope"><span>历史水位过程（近 30 天）</span><small>水位（m）</small></div>
            <TwinChart kind="C02" height="var(--upper-monitoring-chart-height)" empty empty-text="历史水位数据待接入" />
          </TwinPanel>
        </template>
        <TwinPanel v-if="!model" title="流域概况" frame-style="P04" class="upper-panel-fill upper-cascade-entry" data-testid="overview-cascade-entry-card">
          <div class="overview-cascade-card">
            <div class="overview-cascade-stats twin-tabular">
              <div><span>流域面积</span><strong>{{ basinAreaText }}</strong></div>
              <div><span>子流域划分</span><strong>{{ basinInfo?.subbasinCount ?? 619 }} 个</strong></div>
              <div><span>收录工程</span><strong>{{ sites.length || 23 }} 处</strong></div>
              <div><span>三维实景库</span><strong>{{ realSceneCount }} 座枢纽</strong></div>
            </div>

            <div class="overview-river-dist twin-tabular" aria-label="主要水系收录工程分布">
              <div class="overview-river-dist__head">
                <span>主要水系工程分布</span>
                <small>{{ filter ? `筛选：${filter}` : '点击按水系筛选' }}</small>
              </div>
              <div class="overview-river-dist__list">
                <button
                  v-for="row in basinRiverStats"
                  :key="row.label"
                  type="button"
                  class="river-bar-row"
                  :class="{ 'river-bar-row--active': row.filterKey && filter === row.filterKey }"
                  @click="toggleRiverFilter(row.filterKey)"
                >
                  <div class="river-bar-row__meta">
                    <span>{{ row.label }}</span>
                    <strong>{{ row.count }} 处</strong>
                  </div>
                  <div class="river-bar-row__track">
                    <i :class="`river-bar-fill--${row.accent}`" :style="{ width: `${row.pct}%` }" />
                  </div>
                </button>
              </div>
            </div>

            <button
              type="button"
              class="upper-action upper-action--twin overview-cascade-cta"
              data-testid="overview-open-cascade-btn"
              @click="setOverviewMode('cascade')"
            >
              <GitBranch :size="15" />
              <span>进入梯级联合调度</span>
              <ChevronRight :size="14" style="margin-left: auto" />
            </button>
          </div>
        </TwinPanel>
        </template>
      </template>

      <template v-if="!model" #bottom>
        <div class="upper-footer-dock">
          <TwinSegmented
            :options="engineOptions"
            :model-value="overviewEngine"
            size="sm"
            aria-label="二三维地图引擎切换"
            data-testid="overview-engine-switch"
            @update:model-value="setOverviewEngine"
          />
        </div>
      </template>
    </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.upper-nav, .upper-nav a { display: flex; align-items: center; gap: 7px; }
.upper-nav a { padding: 6px 9px; color: var(--twin-color-text); text-decoration: none; font-size: .82rem; }
.upper-nav a:hover, a[aria-current=page] { background: var(--twin-color-accent-soft); color: var(--twin-color-accent); }
.upper-nav-tab { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border: 1px solid rgba(var(--twin-color-structure-rgb), .9); background: rgba(var(--twin-color-bg-rgb), .74); color: var(--twin-color-muted); font-size: .8rem; cursor: pointer; white-space: nowrap; }
.upper-nav-tab:hover { border-color: var(--twin-color-accent); color: var(--twin-color-text); }
.upper-nav-tab--active { border-color: var(--twin-color-accent); background: rgba(var(--twin-color-accent-rgb), .18); color: #e8f8ff; font-weight: 600; }
.upper-nav--reservoir a { padding: 6px 11px; border: 1px solid var(--twin-color-border-strong);
  background: rgba(var(--twin-color-bg-rgb), .76); white-space: nowrap; }
.upper-nav--reservoir svg { color: var(--twin-color-accent); }
.upper-stage { position: absolute; inset: 0; background: radial-gradient(ellipse at 52% 45%, #143759, #081624 78%); overflow: hidden; }
.upper-workspace :deep(.twin-panel p) { margin: 0 0 6px; line-height: 1.45; }
.upper-workspace :deep(.twin-layout:not(.upper-reservoir-layout) .twin-layout__sidebar-scroll) { overflow: hidden; padding-right: 0; }
.upper-panel-fixed { flex: 0 0 auto; }
.upper-panel-fill { flex: 1 1 0; min-height: 0; }
.upper-panel-fill :deep(.twin-panel__collapsible),
.upper-panel-fill :deep(.twin-panel__collapsible-inner),
.upper-panel-fill :deep(.twin-panel__body) { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.upper-site-name { margin: 0 0 4px; font-size: 1.05rem; }
.upper-sites button { cursor: pointer; background: var(--twin-color-surface); color: var(--twin-color-text); border: 1px solid var(--twin-color-border-subtle); }
.upper-search input { width: 100%; padding: 7px 8px; border: 1px solid #416b86; color: #def4ff; background: #0a2032; border-radius: 4px; }
.upper-sites { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 5px; margin-top: 8px; overflow-y: auto; padding-right: 2px; }
.upper-sites button { flex: 0 0 auto; text-align: left; display: flex; justify-content: space-between; align-items: center; padding: 6px 9px; }
.upper-sites button:hover, .upper-sites button[aria-pressed=true] { background: var(--twin-color-accent-soft); border-color: var(--twin-color-accent); }
.upper-sites strong { display: block; font-size: .85rem; }
.upper-sites small, .muted { color: #a5cada; font-size: .78rem; }
.basemap-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; margin-bottom: 8px; }
.layer-toggles { display: flex; flex-wrap: wrap; gap: 6px 12px; font-size: .78rem; }
.layer-toggles label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.upper-facts { margin: 0 0 6px; }
.upper-facts div { display: flex; justify-content: space-between; gap: 6px; padding: 5px 0; border-bottom: 1px solid #264f68; font-size: .78rem; }
.upper-facts dt { color: #a6c8d9; } .upper-facts dd { margin: 0; text-align: right; }
.upper-header--clean :deep(.twin-header__meta),
.upper-header--weather :deep(.twin-header__meta) { display: none; }
.upper-header-badge { display: inline-flex; align-items: center; gap: 8px; padding: 4px 10px; border: 1px solid rgba(56, 232, 255, .32); background: rgba(6, 18, 32, .82); color: #9fc6de; font-size: 11px; white-space: nowrap; }
.upper-header-badge i { display: inline-block; width: 1px; height: 11px; background: rgba(56, 232, 255, .34); }
.upper-header-badge strong { color: #dff7ff; font-weight: 600; }
.upper-monitoring { --upper-monitoring-chart-height: clamp(90px, calc(40dvh - 230px), 152px); }
.upper-monitoring__scope { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 8px; align-items: baseline;
  color: var(--twin-color-text); font-size: .8rem; margin-block-end: 8px; }
.upper-monitoring__scope small { color: var(--twin-color-muted); white-space: nowrap; }
.upper-facility-search { display: flex; align-items: center; gap: 8px; padding: 0 10px; border: 1px solid #416b86;
  color: var(--twin-color-muted); background: rgba(var(--twin-color-bg-rgb), .8); }
.upper-facility-search:focus-within { border-color: var(--twin-color-accent); }
.upper-facility-search input { min-width: 0; padding-inline: 0; outline: 0; border: 0; background: transparent; }
.upper-facility-search svg { flex: none; }
.upper-facilities { display: grid; gap: 4px; margin-top: 9px; max-height: min(30dvh, 264px); overflow-y: auto; }
.upper-facilities :deep(.twin-btn__content), .upper-facilities :deep(.twin-btn__label) { width: 100%; }
.upper-facilities :deep(.twin-btn__label) { display: flex; justify-content: space-between; align-items: center; text-align: start; gap: 5px; }
.upper-facilities :deep(.twin-btn__content > svg) { flex: none; color: var(--twin-color-highlight); }
.upper-scene-controls { flex: none; display: grid; gap: var(--twin-gap); }
.upper-view-options, .upper-weather-options, .upper-gate-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.upper-view-options, .upper-weather-options { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.upper-view-options { margin-bottom: 10px; }
.upper-view-options :deep(.twin-btn) { height: 56px; padding-inline: 3px; font-size: .74rem; }
.upper-view-options :deep(.twin-btn__content) { flex-direction: column; gap: 4px; }
.upper-view-options :deep(svg) { color: var(--twin-color-accent); }
.upper-weather-options :deep(.twin-btn) { padding-inline: 3px; }
.upper-gate-controls :deep(.twin-btn) { height: 36px; padding-inline: 8px; }
.upper-gate-controls :deep(.twin-btn__content), .upper-gate-controls :deep(.twin-btn__label) { width: 100%; }
.upper-gate-controls :deep(.twin-btn__label) { display: flex; align-items: center; justify-content: space-between; gap: 3px; }
.upper-gate-controls small { font-size: .64rem; }
.upper-gate-controls .gate-open { color: #8afaed; }
.upper-close-gates { margin-top: 7px; height: 34px; }
.upper-action { display: flex; align-items: center; gap: 7px; width: 100%; padding: 9px 10px; border: 1px solid #4e9eae; border-radius: 5px;
  background: #15506a; color: #d7fbff; text-decoration: none; font-weight: 650; font-size: .86rem; cursor: pointer; text-align: left; }
.upper-action--twin { border-color: var(--twin-color-accent); background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), .26), rgba(21, 80, 106, .92)); }
.upper-action--twin:hover { background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), .38), rgba(21, 96, 128, .96)); }
.upper-action__badge { margin-left: auto; padding: 1px 6px; border: 1px solid rgba(var(--twin-color-accent-rgb), .45); border-radius: 3px;
  font-size: .7rem; font-weight: 500; color: #b7f6ff; background: rgba(6, 22, 36, .6); }
.upper-scene-heading { position: absolute; top: calc(var(--twin-header-height) + 14px); left: 50%; transform: translateX(-50%); display: grid; gap: 2px; justify-items: center; padding: 6px 16px; border: 1px solid rgba(56, 232, 255, .28); background: rgba(6, 18, 32, .78); backdrop-filter: blur(8px); letter-spacing: .08em; pointer-events: none; text-align: center; z-index: 2; }
.upper-scene-heading strong { font-size: 1.12rem; color: #e8f8ff; } .upper-scene-heading small { color: #9ec8e0; font-size: .74rem; }
.upper-legend-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 10px; font-size: 11px; color: #cde8f8; }
.upper-legend-grid span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.lg-box { display: inline-block; width: 11px; height: 9px; flex-shrink: 0; }
.lg-box--basin { background: rgba(20, 148, 204, .18); border: 1.4px solid #7cf4ff; box-shadow: 0 0 6px rgba(56, 232, 255, .55); }
.lg-box--enclosed { background: rgba(167, 139, 250, .24); border: 1px dashed #c4b5fd; }
.lg-line { display: inline-block; width: 14px; height: 2.5px; border-radius: 2px; flex-shrink: 0; }
.lg-line--mainstem { background: #6ef2ff; box-shadow: 0 0 6px rgba(0, 216, 255, .85); }
.lg-line--taohe { background: #ffd178; box-shadow: 0 0 6px rgba(245, 176, 65, .85); }
.lg-line--elevated { height: 3px; background: #f5b041; box-shadow: 0 0 6px rgba(245, 176, 65, .88); }
.lg-line--flood { height: 4px; background: #ff5c4d; box-shadow: 0 0 7px rgba(255, 77, 61, .9); }
.lg-line--drought { height: 2px; background: #67b4df; box-shadow: 0 0 5px rgba(103, 180, 223, .7); }
.lg-status { display: inline-block; width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; border: 1.5px solid #061526; }
.lg-status--normal { background: #22c55e; box-shadow: 0 0 0 2px rgba(34, 197, 94, .34); }
.lg-status--watch { background: #f59e0b; box-shadow: 0 0 0 2px rgba(245, 158, 11, .36); }
.lg-status--warning { background: #ef4444; box-shadow: 0 0 0 2px rgba(239, 68, 68, .4); }
.lg-status--focus { background: #22c55e; border-color: #ffd36b; box-shadow: 0 0 0 2.5px rgba(255, 211, 107, .55); }
.cascade-legend-sections { display: flex; flex-direction: column; gap: 6px; }
.cascade-legend-group { display: flex; flex-direction: column; gap: 3px; }
.cascade-legend-group__title { font-size: 10px; color: #8cb7d4; font-weight: 600; letter-spacing: .04em; }
.lg-beacon { display: inline-block; width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
.lg-beacon--core { background: #38e8ff; border: 1.5px solid #061526; box-shadow: 0 0 0 2px rgba(56, 232, 255, .42); }
.lg-beacon--focus { background: #ffd36b; border: 1.5px solid #061526; box-shadow: 0 0 0 2px rgba(255, 211, 107, .48); }
.lg-beacon--ring { background: #082038; border: 2px solid #38f2d2; box-shadow: 0 0 6px rgba(56, 242, 210, .6); }
.lg-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin: 0 1.5px; flex-shrink: 0; }
.lg-dot--minor { background: rgba(125, 232, 255, .82); border: 1px solid #061526; }
.overview-cascade-card { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 6px; overflow: hidden; }
.overview-cascade-stats { flex: 0 0 auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.overview-cascade-stats div { display: flex; flex-direction: column; gap: 1px; padding: 4px 7px; border: 1px solid rgba(var(--twin-color-structure-rgb), .85); background: rgba(var(--twin-color-canvas-rgb), .58); }
.overview-cascade-stats span { font-size: 10px; color: var(--twin-color-muted); line-height: 1.25; }
.overview-cascade-stats strong { font-size: 12px; color: #e8f8ff; font-weight: 600; line-height: 1.3; }
.overview-river-dist { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 4px; padding: 6px 8px; border: 1px solid rgba(var(--twin-color-structure-rgb), .8); background: rgba(5, 16, 30, .55); overflow: hidden; }
.overview-river-dist__head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 10.5px; color: #b8ddf2; line-height: 1.25; }
.overview-river-dist__head small { font-size: 9.5px; color: var(--twin-color-muted); }
.overview-river-dist__list { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 2px; overflow-y: auto; }
.river-bar-row { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: 1px 3px; border: 1px solid transparent; background: transparent; text-align: left; cursor: pointer; }
.river-bar-row:hover, .river-bar-row--active { border-color: rgba(var(--twin-color-accent-rgb), .48); background: rgba(var(--twin-color-accent-rgb), .1); }
.river-bar-row__meta { display: flex; align-items: center; justify-content: space-between; font-size: 10px; line-height: 1.25; color: #cde8f8; }
.river-bar-row__meta strong { font-size: 10px; color: #e8f8ff; font-weight: 600; }
.river-bar-row__track { height: 4px; width: 100%; background: rgba(24, 58, 86, .65); overflow: hidden; }
.river-bar-row__track i { display: block; height: 100%; }
.river-bar-fill--mainstem { background: linear-gradient(90deg, #0099cc, #6ef2ff); box-shadow: 0 0 6px rgba(0, 216, 255, .6); }
.river-bar-fill--taohe { background: linear-gradient(90deg, #c97a16, #ffd178); box-shadow: 0 0 6px rgba(245, 176, 65, .6); }
.river-bar-fill--other { background: linear-gradient(90deg, #2d6f9e, #79b8e3); }
.overview-cascade-cta { flex: 0 0 auto; padding: 7px 10px; font-size: .82rem; }
.upper-stage-message { position: absolute; top: 48%; left: 50%; transform: translate(-50%, -50%); text-align: center; padding: 12px; background: #0d2c41; border-radius: 6px; z-index: 3; }
.upper-footer-dock { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
/* Cascade Joint Regulation Mode Styles */
.cascade-presets-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; margin-bottom: 6px; }
.cascade-preset-card { display: flex; flex-direction: column; gap: 1px; padding: 5px 7px; border: 1px solid rgba(var(--twin-color-structure-rgb), .95); background: rgba(var(--twin-color-canvas-rgb), .74); text-align: left; cursor: pointer; }
.cascade-preset-card strong { font-size: 11.5px; color: #d8eefb; font-weight: 600; line-height: 1.25; }
.cascade-preset-card small { font-size: 9.5px; color: #8cb2cc; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cascade-preset-card:hover { border-color: var(--twin-color-accent); }
.cascade-preset-card--active { border-color: var(--twin-color-accent); background: rgba(var(--twin-color-accent-rgb), .18); }
.cascade-preset-card--active strong { color: #ffffff; }
.cascade-preset-card--active small { color: #b7ebff; }
.cascade-compare-bar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; margin-bottom: 6px; }
.cascade-compare-btn { padding: 5px 4px; border: 1px solid rgba(var(--twin-color-structure-rgb), .9); background: rgba(var(--twin-color-canvas-rgb), .7); color: var(--twin-color-muted); font-size: 10.5px; font-weight: 600; cursor: pointer; }
.cascade-compare-btn--on { border-color: #38f2d2; background: rgba(56, 242, 210, .14); color: #d4fff7; }
.cascade-compare-btn--warn { border-color: #ff5c4d; background: rgba(255, 77, 61, .22); color: #ffe0dc; }
.cascade-adv-toggle { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 4px 6px; border: 1px dashed rgba(var(--twin-color-structure-rgb), .85); background: rgba(var(--twin-color-canvas-rgb), .45); color: #9fc4dc; font-size: 10px; cursor: pointer; }
.cascade-adv-toggle span { display: inline-flex; align-items: center; gap: 5px; }
.cascade-adv-toggle svg.is-open { transform: rotate(180deg); }
.cascade-adv-body { margin-top: 5px; padding-top: 5px; border-top: 1px solid rgba(var(--twin-color-structure-rgb), .65); }
.cascade-story-banner { margin: 0 0 6px !important; padding: 5px 8px; border-left: 2.5px solid var(--twin-color-accent); background: rgba(var(--twin-color-accent-rgb), .1); color: #d9f3ff; font-size: 11px; line-height: 1.4 !important; }
.cascade-story-banner--warn { border-left-color: #ff5c4d; background: rgba(255, 77, 61, .16); color: #ffe4e0; }
.cascade-story-banner--drought { border-left-color: #67b4df; background: rgba(103, 180, 223, .14); color: #dcf2ff; }
.cascade-kpi-warn { color: #ff6b57 !important; }
.cascade-ribbon-unit { font-size: 9.5px; color: #7ea6c4; padding-left: 3px; white-space: nowrap; }
.cascade-ribbon-badge--warn { color: #ffe0dc; border-color: rgba(255, 92, 77, .65); background: rgba(255, 77, 61, .24); }
.cascade-ribbon-badge--drought { color: #d6f1ff; border-color: rgba(103, 180, 223, .6); background: rgba(103, 180, 223, .18); }
.cascade-playback-bar { position: absolute; bottom: 58px; left: 50%; transform: translateX(-50%); z-index: 4; display: flex; align-items: center; gap: 8px; padding: 6px 10px; background: rgba(6, 18, 32, .88); border: 1px solid rgba(56, 232, 255, .38); backdrop-filter: blur(8px); box-shadow: 0 6px 22px rgba(0, 0, 0, .42); width: min(610px, calc(100% - 2 * var(--twin-sidebar-width, 320px) - 56px)); }
.cascade-play-btn { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border: 1px solid rgba(var(--twin-color-accent-rgb), .7); background: rgba(var(--twin-color-accent-rgb), .18); color: #e8f9ff; font-size: 11px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.cascade-play-btn:hover { background: rgba(var(--twin-color-accent-rgb), .32); }
.cascade-play-date { display: flex; flex-direction: column; min-width: 78px; line-height: 1.15; }
.cascade-play-date strong { font-size: 11px; color: #e8f8ff; }
.cascade-play-date small { font-size: 9.5px; color: #ffd36b; white-space: nowrap; }
.cascade-play-slider { flex: 1 1 0; min-width: 80px; accent-color: #38e8ff; cursor: pointer; }
.cascade-quick-btn { display: inline-flex; align-items: center; gap: 3px; padding: 3px 7px; border: 1px solid rgba(92, 138, 184, .65); background: rgba(11, 29, 49, .82); color: #cde8f8; font-size: 10.5px; cursor: pointer; white-space: nowrap; }
.cascade-quick-btn:hover { border-color: var(--twin-color-accent); color: #ffffff; }
.cascade-date-row { display: flex; align-items: center; gap: 3px; padding: 2px 4px; margin-bottom: 5px; border: 1px solid rgba(var(--twin-color-structure-rgb), .9); background: rgba(var(--twin-color-canvas-rgb), .72); font-size: 10px; color: var(--twin-color-muted); }
.cascade-date-row span, .cascade-date-row i { font-style: normal; flex-shrink: 0; }
.cascade-date-row input { flex: 1 1 0; min-width: 0; width: 0; border: 0; background: transparent; color: var(--twin-color-text); font-size: 10px; outline: none; color-scheme: dark; }
.cascade-date-row input::-webkit-calendar-picker-indicator { filter: invert(.8) sepia(.3) saturate(2) hue-rotate(165deg); width: 11px; height: 11px; padding: 0; cursor: pointer; }
.cascade-run-btn { flex-shrink: 0; padding: 2px 7px; border: 1px solid rgba(var(--twin-color-accent-rgb), .75); background: rgba(var(--twin-color-accent-rgb), .18); color: #e8f8ff; font-size: 10px; font-weight: 600; cursor: pointer; }
.cascade-run-btn:hover:not(:disabled) { background: rgba(var(--twin-color-accent-rgb), .3); }
.cascade-error { color: #f87171; font-size: 10px; margin: 0 0 4px; }
.cascade-scale-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; margin-bottom: 5px; }
.cascade-select-field { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 2px 5px; border: 1px solid rgba(var(--twin-color-structure-rgb), .9); background: rgba(var(--twin-color-canvas-rgb), .74); font-size: 10px; color: var(--twin-color-muted); }
.cascade-select-field select { border: 0; background: transparent; color: var(--twin-color-accent); font-size: 10.5px; font-weight: 600; outline: none; cursor: pointer; }
.cascade-select-field select option, .cascade-hub-row select option { background: #0b182a; color: #e8f4ff; }
.cascade-hubs-block { display: flex; flex-direction: column; gap: 3px; }
.cascade-hub-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 4px; padding: 2px 5px; border: 1px solid rgba(var(--twin-color-structure-rgb), .82); background: rgba(var(--twin-color-canvas-rgb), .58); font-size: 10px; }
.cascade-hub-name { color: var(--twin-color-text); font-weight: 600; white-space: nowrap; }
.cascade-hub-row select { width: 100%; border: 0; background: transparent; color: var(--twin-color-accent); font-size: 10px; font-weight: 600; outline: none; cursor: pointer; text-align: right; }
.cascade-node-list { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 4px; overflow-y: auto; padding-right: 2px; }
.cascade-node-item { padding: 5px 7px; border: 1px solid rgba(var(--twin-color-structure-rgb), .85); background: rgba(var(--twin-color-canvas-rgb), .62); cursor: pointer; display: flex; flex-direction: column; gap: 3px; }
.cascade-node-item:hover, .cascade-node-item--active { border-color: var(--twin-color-accent); background: rgba(var(--twin-color-accent-rgb), .13); }
.cascade-node-item__top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.cascade-node-item__title { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--twin-color-text); }
.cascade-branch-tag { padding: 0 4px; font-size: 9.5px; border: 1px solid rgba(0, 216, 255, .4); color: #7cecff; }
.cascade-branch-tag--taohe { border-color: rgba(245, 176, 65, .58); color: #ffd178; }
.cascade-node-level { font-size: 10.5px; color: #b9def5; font-weight: 600; }
.cascade-node-item__metrics { display: flex; align-items: center; justify-content: space-between; gap: 4px; font-size: 10px; color: var(--twin-color-muted); }
.cascade-node-item__metrics strong { color: var(--twin-color-text); }
.cascade-shave-val--pos { color: #38f2d2; font-weight: 600; }
.cascade-risk-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.cascade-risk-dot--normal { background: #22c55e; }
.cascade-risk-dot--watch { background: #f59e0b; }
.cascade-risk-dot--warning { background: #ef4444; }
.cascade-rule-popover { position: absolute; top: calc(var(--twin-header-height) + 12px); left: 50%; transform: translateX(-50%); z-index: 5; width: min(500px, calc(100% - 2 * var(--twin-sidebar-width, 320px) - 48px)); padding: 10px 12px; background: rgba(6, 18, 34, .93); border: 1px solid rgba(255, 211, 107, .62); box-shadow: 0 10px 30px rgba(0, 0, 0, .55), 0 0 18px rgba(56, 232, 255, .14); backdrop-filter: blur(10px); display: flex; flex-direction: column; gap: 7px; }
.cascade-rule-popover__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cascade-rule-popover__title { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 12.5px; color: #f0f9ff; }
.cascade-rule-role { font-size: 10px; color: #9ec4df; padding: 1px 5px; border: 1px solid rgba(116, 168, 206, .35); background: rgba(14, 34, 56, .7); }
.cascade-rule-status { font-size: 10px; font-weight: 600; padding: 1px 5px; border: 1px solid transparent; }
.cascade-rule-status--normal { color: #86efac; border-color: rgba(34, 197, 94, .45); background: rgba(34, 197, 94, .14); }
.cascade-rule-status--watch { color: #fde68a; border-color: rgba(245, 158, 11, .5); background: rgba(245, 158, 11, .16); }
.cascade-rule-status--warning { color: #fecaca; border-color: rgba(239, 68, 68, .55); background: rgba(239, 68, 68, .2); }
.cascade-rule-close { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border: 1px solid rgba(102, 150, 188, .45); background: rgba(11, 29, 49, .8); color: #b9dcf2; cursor: pointer; flex-shrink: 0; }
.cascade-rule-close:hover { border-color: var(--twin-color-accent); color: #ffffff; }
.cascade-rule-meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 10px; padding: 5px 8px; background: rgba(10, 28, 48, .75); border: 1px solid rgba(var(--twin-color-structure-rgb), .72); font-size: 10.5px; color: #9ac0db; }
.cascade-rule-meta strong { color: #eaf7ff; font-weight: 600; }
.cascade-rule-routing { font-size: 10.5px; color: #90d5f5; line-height: 1.35; }
.cascade-rule-list { margin: 0; padding-left: 15px; display: flex; flex-direction: column; gap: 3px; font-size: 11px; color: #dff3ff; line-height: 1.42; }
.cascade-rule-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 6px; border-top: 1px solid rgba(var(--twin-color-structure-rgb), .65); font-size: 11px; color: #b4d8ef; }
.cascade-rule-foot strong { color: #ffffff; }
.cascade-rule-3d-btn { display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px; border: 1px solid rgba(var(--twin-color-accent-rgb), .72); background: rgba(var(--twin-color-accent-rgb), .18); color: #e6fbff; font-size: 11px; font-weight: 600; cursor: pointer; }
.cascade-rule-3d-btn:hover { background: rgba(var(--twin-color-accent-rgb), .32); }
.cascade-kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; margin-bottom: 6px; }
.cascade-kpi-card { padding: 5px 7px; border: 1px solid rgba(var(--twin-color-structure-rgb), .85); background: rgba(var(--twin-color-canvas-rgb), .62); display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.cascade-kpi-card span { font-size: 10px; color: var(--twin-color-muted); }
.cascade-kpi-card strong { font-size: 13.5px; color: var(--twin-color-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cascade-kpi-card small { font-size: 9.5px; color: #9bb7d4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cascade-kpi-accent { color: var(--twin-color-accent) !important; }
.cascade-kpi-good { color: #38f2d2 !important; }
.cascade-drill-btn { padding: 6px 8px; font-size: 11.5px; justify-content: space-between; }
.cascade-chart-wrap { flex: 1 1 0; min-height: 92px; position: relative; }
.cascade-map-ribbon { position: absolute; top: calc(var(--twin-header-height) + 12px); left: 50%; transform: translateX(-50%); z-index: 3; display: flex; flex-direction: column; gap: 5px; padding: 7px 11px; background: rgba(7, 20, 36, .88); border: 1px solid rgba(0, 216, 255, .42); backdrop-filter: blur(6px); max-width: calc(100% - 2 * var(--twin-sidebar-width) - 44px); }
.cascade-ribbon-row { display: flex; align-items: center; flex-wrap: nowrap; gap: 4px; overflow-x: auto; }
.cascade-ribbon-label { font-size: 10px; font-weight: 600; color: #7cecff; padding: 2px 5px; border: 1px solid rgba(0, 216, 255, .36); white-space: nowrap; flex-shrink: 0; }
.cascade-ribbon-label--taohe { color: #ffd178; border-color: rgba(245, 176, 65, .55); }
.cascade-ribbon-node { display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border: 1px solid rgba(92, 138, 184, .55); background: rgba(11, 29, 49, .82); color: #e6f4ff; font-size: 10.5px; cursor: pointer; white-space: nowrap; }
.cascade-ribbon-node small { color: #7cecff; font-size: 9.5px; }
.cascade-ribbon-node:hover, .cascade-ribbon-node--active { border-color: var(--twin-color-accent); background: rgba(0, 216, 255, .2); }
.cascade-ribbon-arrow { font-size: 10px; color: #7aa3c4; white-space: nowrap; }
.cascade-ribbon-badge { margin-left: auto; padding: 1px 6px; font-size: 10px; font-weight: 600; color: #38f2d2; border: 1px solid rgba(56, 242, 210, .45); background: rgba(56, 242, 210, .1); white-space: nowrap; }
.cascade-ribbon-badge--warn { color: #ffe0dc; border-color: rgba(255, 92, 77, .65); background: rgba(255, 77, 61, .24); }
.cascade-ribbon-badge--drought { color: #d6f1ff; border-color: rgba(103, 180, 223, .6); background: rgba(103, 180, 223, .18); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (min-width: 1441px) {
  .upper-reservoir-layout { --twin-sidebar-width: clamp(324px, 22vw, 380px); }
}
@media (max-width: 760px) {
  .upper-scene-controls { margin-block-end: 68px; }
}
@media (max-width: 560px) {
  .upper-workspace :deep(.twin-header__wing--right) { display: none; }
  .upper-scene-heading { top: calc(var(--twin-header-height) + 13px); }
  .upper-scene-heading strong { font-size: 1.3rem; }
}
</style>
