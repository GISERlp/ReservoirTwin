/**
 * ReservoirTwin 后端业务与水文仿真 API 客户端（/api/v1/*）。
 * 开发期经由 Vite 代理转发至 127.0.0.1:8090；若后端未启动，只读查询平稳返回空值而不阻塞三维场景。
 */

export interface ReservoirRecord {
  site_id: string
  name: string
  river: string | null
  region: string | null
  kind: string | null
  dam_type: string | null
  regulation_type: string | null
  longitude: number
  latitude: number
  gdw_id: number | null
  has_real_3d_model: boolean
  has_basin_extension: boolean
  gate_count: number
  dead_level_m: number | null
  normal_level_m: number | null
  flood_limit_level_m: number | null
  crest_elevation_m: number | null
  dead_storage_mm3: number | null
  total_storage_mm3: number | null
  metadata_json: Record<string, unknown>
}

export interface DefaultRunBrief {
  run_id: string
  model_code: string
  display_name: string
  start_date: string
  end_date: string
  total_days: number
  obs_level_days: number
  overall_metrics: Record<string, number | string | null>
}

export interface ReservoirSummaryResponse {
  reservoir: ReservoirRecord
  has_simulation_data: boolean
  has_hav_curve: boolean
  default_run: DefaultRunBrief | null
  latest_observed_level_m: number | null
  latest_observed_level_date: string | null
  latest_simulated_level_m: number | null
  latest_simulated_date: string | null
  latest_inflow_m3s: number | null
  latest_outflow_m3s: number | null
  latest_storage_mm3: number | null
  latest_area_km2: number | null
  latest_stage_name: string | null
  latest_stage_label: string | null
  snapshot_count: number
}

export interface HavCurvePoint {
  elevation_m: number
  area_km2: number
  storage_mm3: number
  is_monotonic: boolean
}

export interface HavCurveResponse {
  site_id: string
  source_tag: string | null
  point_count: number
  min_elevation_m: number | null
  max_elevation_m: number | null
  points: HavCurvePoint[]
}

export interface SimulationRunRecord {
  run_id: string
  site_id: string
  model_code: string
  display_name: string
  description: string | null
  source_archive: string | null
  start_date: string
  end_date: string
  total_days: number
  obs_level_days: number
  is_default: boolean
  metrics_json: Record<string, Record<string, number | string | null>>
  storage_bounds_json: Record<string, number | null>
  created_at: string
}

export interface SimulationStageSummary {
  stage_name: string
  stage_label: string
  start_date: string
  end_date: string
  days: number
}

export interface SimulationDailyPoint {
  obs_date: string
  stage_name: string | null
  stage_label: string | null
  inflow_pre_m3s: number | null
  inflow_eff_m3s: number | null
  outflow_total_m3s: number | null
  outflow_gate_m3s: number | null
  outflow_spill_m3s: number | null
  downstream_obs_m3s: number | null
  downstream_sim_m3s: number | null
  storage_mm3: number | null
  area_km2: number | null
  level_sim_m: number | null
  level_obs_m: number | null
}

export interface SimulationTimeseriesResponse {
  run: SimulationRunRecord
  count: number
  stages: SimulationStageSummary[]
  points: SimulationDailyPoint[]
}

export interface ScenarioRegulationRequest {
  base_run_id?: string | null
  start_date?: string | null
  end_date?: string | null
  inflow_scale: number
  target_level_offset_m: number
  max_release_m3s?: number | null
  min_release_m3s?: number | null
  initial_level_m?: number | null
}

export interface ScenarioSummaryMetrics {
  peak_inflow_m3s: number
  peak_outflow_m3s: number
  peak_shaving_pct: number
  peak_downstream_m3s: number
  max_level_m: number
  min_level_m: number
  end_level_m: number
  max_storage_mm3: number
  min_storage_mm3: number
  total_inflow_mm3: number
  total_outflow_mm3: number
  storage_delta_mm3: number
  mass_balance_error_mm3: number
  spill_days: number
  cap_active_days: number
  overtop_guard_days: number
  baseline_peak_outflow_m3s: number | null
  baseline_max_level_m: number | null
}

export interface ScenarioRegulationResponse {
  site_id: string
  base_run_id: string
  model_code: string
  scenario_label: string
  params: ScenarioRegulationRequest
  summary: ScenarioSummaryMetrics
  count: number
  points: SimulationDailyPoint[]
}

export interface MonitoringChannelLatest {
  site_id: string
  channel_code: string
  channel_name: string
  metric_unit: string
  latest_value: number | null
  latest_observed_at: string | null
  reference_date: string
  is_live_today: boolean
  stale_days: number | null
  connection_status: 'online' | 'offline_archive' | 'unconnected'
  quality: 'valid' | 'stale' | 'missing' | 'invalid' | 'unknown'
  source: 'observed' | 'satellite' | 'reanalysis' | 'simulated' | 'demo'
  observation_count: number
  note: string | null
}

export interface MonitoringPointRecord {
  observed_at: string
  value: number | null
  quality: string
  source: 'observed' | 'satellite' | 'reanalysis' | 'simulated' | 'demo'
  note: string | null
}

export interface MonitoringSeriesResponse {
  site_id: string
  channel_code: string
  channel_name: string | null
  metric_unit: string | null
  count: number
  points: MonitoringPointRecord[]
}

export interface SnapshotCreatePayload {
  title?: string
  run_id?: string | null
  sim_date?: string | null
  water_level_m: number
  gate_states: boolean[]
  weather: 'sunny' | 'overcast' | 'rain' | 'fog'
  water_mode: 'normal' | 'translucent' | 'hidden'
  camera_view: string
  note?: string | null
}

export interface SnapshotRecord {
  snapshot_id: string
  site_id: string
  title: string
  run_id: string | null
  sim_date: string | null
  water_level_m: number
  gate_states_json: boolean[]
  weather: string
  water_mode: string
  camera_view: string
  note: string | null
  created_at: string
}

export interface WatershedSubbasinRecord {
  subbasin_id: string
  sub_index: number
  area_km2: number
  dominant_zone: string
  dominant_zone_label: string
  contribution_percent: number
  mean_precip_mmday: number | null
  mean_tmean_c: number | null
  mean_pet_mmday: number | null
  mean_snowfall_mmday: number | null
  mean_snowmelt_mmday: number | null
  mean_snow_storage_mm: number | null
  mean_q_mmday: number | null
  mean_q_lateral_m3s: number | null
  volume_lateral_mm3: number | null
  centroid_lon: number | null
  centroid_lat: number | null
}

export interface FlowZoneSummaryRecord {
  zone_name: string
  zone_label: string
  subbasin_count: number
  area_km2: number
  mean_q_m3s: number
  share_percent: number
}

export interface ControlStationRecord {
  station_id: string
  name: string
  role: string
  lon: number
  lat: number
  latest_obs_m3s: number | null
  latest_obs_date: string | null
  obs_days: number
}

export interface WatershedSummaryResponse {
  site_id: string
  has_watershed_chain: boolean
  control_zone_name: string | null
  total_area_km2: number
  subbasin_count: number
  total_days: number
  start_date: string | null
  end_date: string | null
  upstream_station_name: string | null
  downstream_station_name: string | null
  mean_precip_mmday: number | null
  mean_snowmelt_mmday: number | null
  mean_upstream_obs_m3s: number | null
  mean_lateral_to_reservoir_m3s: number | null
  mean_downstream_obs_m3s: number | null
  stations: ControlStationRecord[]
  flow_zones: FlowZoneSummaryRecord[]
  top_subbasins: WatershedSubbasinRecord[]
}

export interface WatershedDailyPoint {
  obs_date: string
  stage_name: string | null
  stage_label: string | null
  precip_mmday: number | null
  tmean_c: number | null
  pet_mmday: number | null
  aet_mmday: number | null
  rainfall_mmday: number | null
  snowfall_mmday: number | null
  snowmelt_mmday: number | null
  snow_storage_mm: number | null
  soil_storage_mm: number | null
  runoff_depth_mmday: number | null
  upstream_obs_m3s: number | null
  downstream_obs_m3s: number | null
  lateral_total_m3s: number | null
  lateral_to_reservoir_m3s: number | null
  lateral_upstream_path_m3s: number | null
  lateral_direct_m3s: number | null
  lateral_downstream_m3s: number | null
  flow_zones_json: Record<string, number | null>
  subbasin_q_json?: Record<string, number> | null
}

export interface WatershedDailySeriesResponse {
  site_id: string
  count: number
  start_date: string | null
  end_date: string | null
  points: WatershedDailyPoint[]
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/+$/, '')

async function fetchJsonOrNull<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, { signal })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export function fetchReservoirSummary(
  siteId: string,
  signal?: AbortSignal,
): Promise<ReservoirSummaryResponse | null> {
  return fetchJsonOrNull<ReservoirSummaryResponse>(
    `/reservoirs/${encodeURIComponent(siteId)}/summary`,
    signal,
  )
}

export function fetchReservoirHav(
  siteId: string,
  signal?: AbortSignal,
): Promise<HavCurveResponse | null> {
  return fetchJsonOrNull<HavCurveResponse>(
    `/reservoirs/${encodeURIComponent(siteId)}/hav`,
    signal,
  )
}

export async function fetchSiteSimulationRuns(
  siteId: string,
  signal?: AbortSignal,
): Promise<SimulationRunRecord[]> {
  const data = await fetchJsonOrNull<SimulationRunRecord[]>(
    `/simulations/reservoirs/${encodeURIComponent(siteId)}/runs`,
    signal,
  )
  return data ?? []
}

export function fetchSimulationTimeseries(
  runId: string,
  params?: { startDate?: string; endDate?: string; stage?: string; stride?: number },
  signal?: AbortSignal,
): Promise<SimulationTimeseriesResponse | null> {
  const qs = new URLSearchParams()
  if (params?.startDate) qs.set('start_date', params.startDate)
  if (params?.endDate) qs.set('end_date', params.endDate)
  if (params?.stage) qs.set('stage', params.stage)
  if (params?.stride && params.stride > 1) qs.set('stride', String(params.stride))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return fetchJsonOrNull<SimulationTimeseriesResponse>(
    `/simulations/runs/${encodeURIComponent(runId)}/timeseries${suffix}`,
    signal,
  )
}

export async function runRegulationScenario(
  siteId: string,
  payload: ScenarioRegulationRequest,
  signal?: AbortSignal,
): Promise<ScenarioRegulationResponse | null> {
  try {
    const res = await fetch(
      `${API_BASE}/simulations/reservoirs/${encodeURIComponent(siteId)}/scenario`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal,
      },
    )
    if (!res.ok) return null
    return (await res.json()) as ScenarioRegulationResponse
  } catch {
    return null
  }
}

export async function fetchSiteMonitoringChannels(
  siteId: string,
  signal?: AbortSignal,
): Promise<MonitoringChannelLatest[]> {
  const data = await fetchJsonOrNull<MonitoringChannelLatest[]>(
    `/monitoring/reservoirs/${encodeURIComponent(siteId)}/channels`,
    signal,
  )
  return data ?? []
}

export function fetchMonitoringSeries(
  siteId: string,
  channelCode: string,
  params?: { startDate?: string; endDate?: string },
  signal?: AbortSignal,
): Promise<MonitoringSeriesResponse | null> {
  const qs = new URLSearchParams({ channel_code: channelCode })
  if (params?.startDate) qs.set('start_date', params.startDate)
  if (params?.endDate) qs.set('end_date', params.endDate)
  return fetchJsonOrNull<MonitoringSeriesResponse>(
    `/monitoring/reservoirs/${encodeURIComponent(siteId)}/series?${qs.toString()}`,
    signal,
  )
}

export async function fetchSiteSnapshots(
  siteId: string,
  signal?: AbortSignal,
): Promise<SnapshotRecord[]> {
  const data = await fetchJsonOrNull<SnapshotRecord[]>(
    `/snapshots/reservoirs/${encodeURIComponent(siteId)}`,
    signal,
  )
  return data ?? []
}

export function fetchWatershedSummary(
  siteId: string,
  signal?: AbortSignal,
): Promise<WatershedSummaryResponse | null> {
  return fetchJsonOrNull<WatershedSummaryResponse>(
    `/watershed/reservoirs/${encodeURIComponent(siteId)}/summary`,
    signal,
  )
}

export async function fetchWatershedSubbasins(
  siteId: string,
  signal?: AbortSignal,
): Promise<WatershedSubbasinRecord[]> {
  const data = await fetchJsonOrNull<WatershedSubbasinRecord[]>(
    `/watershed/reservoirs/${encodeURIComponent(siteId)}/subbasins`,
    signal,
  )
  return data ?? []
}

export function fetchWatershedDaily(
  siteId: string,
  params?: { startDate?: string; endDate?: string; includeSubbasins?: boolean; stride?: number },
  signal?: AbortSignal,
): Promise<WatershedDailySeriesResponse | null> {
  const qs = new URLSearchParams()
  if (params?.startDate) qs.set('start_date', params.startDate)
  if (params?.endDate) qs.set('end_date', params.endDate)
  if (params?.includeSubbasins) qs.set('include_subbasins', 'true')
  if (params?.stride && params.stride > 1) qs.set('stride', String(params.stride))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return fetchJsonOrNull<WatershedDailySeriesResponse>(
    `/watershed/reservoirs/${encodeURIComponent(siteId)}/daily${suffix}`,
    signal,
  )
}

export function fetchWatershedDaySnapshot(
  siteId: string,
  obsDate: string,
  signal?: AbortSignal,
): Promise<WatershedDailyPoint | null> {
  return fetchJsonOrNull<WatershedDailyPoint>(
    `/watershed/reservoirs/${encodeURIComponent(siteId)}/daily/${encodeURIComponent(obsDate)}`,
    signal,
  )
}

export async function createSiteSnapshot(
  siteId: string,
  payload: SnapshotCreatePayload,
): Promise<SnapshotRecord | null> {
  try {
    const res = await fetch(`${API_BASE}/snapshots/reservoirs/${encodeURIComponent(siteId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null
    return (await res.json()) as SnapshotRecord
  } catch {
    return null
  }
}

export async function deleteSiteSnapshot(snapshotId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/snapshots/${encodeURIComponent(snapshotId)}`, {
      method: 'DELETE',
    })
    return res.ok
  } catch {
    return false
  }
}

/**
 * 基于后端下发的 H-A-V 曲线在前端做本地线性插值（保障拖动水位滑块时 144 FPS 零网络抖动）。
 */
export function interpolateHavLocal(
  points: readonly HavCurvePoint[],
  targetElevationM: number,
  deadStorageMm3?: number | null,
  totalStorageMm3?: number | null,
): { areaKm2: number; storageMm3: number; fillRatioPct: number | null } | null {
  if (!points.length) return null
  let areaKm2: number
  let storageMm3: number

  if (targetElevationM <= points[0].elevation_m) {
    areaKm2 = points[0].area_km2
    storageMm3 = points[0].storage_mm3
  } else if (targetElevationM >= points[points.length - 1].elevation_m) {
    const last = points[points.length - 1]
    areaKm2 = last.area_km2
    storageMm3 = last.storage_mm3
  } else {
    let lo = 0
    let hi = points.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (points[mid].elevation_m <= targetElevationM) lo = mid
      else hi = mid
    }
    const p0 = points[lo]
    const p1 = points[hi]
    const t =
      p1.elevation_m > p0.elevation_m
        ? (targetElevationM - p0.elevation_m) / (p1.elevation_m - p0.elevation_m)
        : 0
    areaKm2 = p0.area_km2 + t * (p1.area_km2 - p0.area_km2)
    storageMm3 = p0.storage_mm3 + t * (p1.storage_mm3 - p0.storage_mm3)
  }

  let fillRatioPct: number | null = null
  if (
    deadStorageMm3 != null &&
    totalStorageMm3 != null &&
    totalStorageMm3 > deadStorageMm3
  ) {
    const pct = ((storageMm3 - deadStorageMm3) / (totalStorageMm3 - deadStorageMm3)) * 100
    fillRatioPct = Math.round(Math.max(0, Math.min(100, pct)) * 10) / 10
  }
  return {
    areaKm2: Math.round(areaKm2 * 100) / 100,
    storageMm3: Math.round(storageMm3 * 10) / 10,
    fillRatioPct,
  }
}

export type CascadeBranch = 'mainstem' | 'taohe'
export type CascadeRiskLevel = 'normal' | 'watch' | 'warning'

export interface CascadeNodeMeta {
  site_id: string
  name: string
  branch: CascadeBranch
  order: number
  parents: string[]
  lag_days: number
  alpha_route: number
  dead_level_m: number | null
  normal_level_m: number | null
  total_storage_mm3: number | null
  regulation_type: string | null
  longitude: number
  latitude: number
  is_key_regulator: boolean
}

export interface CascadeEdgeMeta {
  from_site_id: string
  to_site_id: string
  branch: CascadeBranch
  lag_days: number
  alpha_route: number
  reach_label: string
}

export interface CascadeNodeOverride {
  site_id: string
  target_level_offset_m: number
  max_release_m3s: number | null
}

export interface CascadePresetMeta {
  preset_id: string
  label: string
  description: string
  inflow_scale: number
  taohe_inflow_scale: number
  overrides: CascadeNodeOverride[]
}

export interface CascadeTopologyResponse {
  driver_code: string
  driver_source: string
  available_start_date: string | null
  available_end_date: string | null
  total_storage_mm3: number
  mainstem_count: number
  tributary_count: number
  excluded_note: string
  nodes: CascadeNodeMeta[]
  edges: CascadeEdgeMeta[]
  presets: CascadePresetMeta[]
}

export interface CascadeSimulateRequest {
  driver_code?: 'glofas_v4'
  start_date?: string | null
  end_date?: string | null
  inflow_scale?: number
  taohe_inflow_scale?: number | null
  overrides?: CascadeNodeOverride[]
  preset_id?: string | null
}

export interface CascadeNodeDailyPoint {
  obs_date: string
  natural_inflow_m3s: number
  upstream_routed_m3s: number
  lateral_inflow_m3s: number
  inflow_m3s: number
  outflow_m3s: number
  storage_mm3: number
  area_km2: number
  level_m: number
  fill_ratio_pct: number
}

export interface CascadeNodeResult {
  site_id: string
  name: string
  branch: CascadeBranch
  order: number
  regulation_type: string | null
  dead_level_m: number | null
  normal_level_m: number | null
  total_storage_mm3: number | null
  peak_natural_m3s: number
  peak_inflow_m3s: number
  peak_outflow_m3s: number
  peak_shaving_vs_natural_pct: number
  peak_shaving_local_pct: number
  max_level_m: number
  min_level_m: number
  end_level_m: number
  max_fill_ratio_pct: number
  mass_balance_error_mm3: number
  cap_active_days: number
  overtop_guard_days: number
  risk_level: CascadeRiskLevel
  applied_override: CascadeNodeOverride | null
  points: CascadeNodeDailyPoint[]
}

export interface CascadeSimulateResponse {
  driver_code: string
  driver_source: string
  scenario_label: string
  start_date: string
  end_date: string
  total_days: number
  inflow_scale: number
  taohe_inflow_scale: number
  outlet_site_id: string
  system_peak_natural_m3s: number
  system_peak_inflow_m3s: number
  system_peak_outflow_m3s: number
  system_peak_shaving_pct: number
  total_mass_balance_error_mm3: number
  edges: CascadeEdgeMeta[]
  nodes: CascadeNodeResult[]
}

export function fetchCascadeTopology(
  signal?: AbortSignal,
): Promise<CascadeTopologyResponse | null> {
  return fetchJsonOrNull<CascadeTopologyResponse>('/cascade/topology', signal)
}

export async function simulateCascade(
  payload: CascadeSimulateRequest,
  signal?: AbortSignal,
): Promise<CascadeSimulateResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/cascade/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    })
    if (!res.ok) return null
    return (await res.json()) as CascadeSimulateResponse
  } catch {
    return null
  }
}
