from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class SimulationRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    run_id: str
    site_id: str
    model_code: str
    display_name: str
    description: str | None = None
    source_archive: str | None = None
    start_date: date
    end_date: date
    total_days: int
    obs_level_days: int
    is_default: bool
    metrics_json: dict[str, Any] = Field(default_factory=dict)
    storage_bounds_json: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class SimulationStageSummary(BaseModel):
    stage_name: str
    stage_label: str
    start_date: date
    end_date: date
    days: int


class SimulationDailyPointOut(BaseModel):
    obs_date: date
    stage_name: str | None = None
    stage_label: str | None = None
    inflow_pre_m3s: float | None = None
    inflow_eff_m3s: float | None = None
    outflow_total_m3s: float | None = None
    outflow_gate_m3s: float | None = None
    outflow_spill_m3s: float | None = None
    downstream_obs_m3s: float | None = None
    downstream_sim_m3s: float | None = None
    storage_mm3: float | None = None
    area_km2: float | None = None
    level_sim_m: float | None = None
    level_obs_m: float | None = None


class SimulationTimeseriesOut(BaseModel):
    run: SimulationRunOut
    count: int
    stages: list[SimulationStageSummary] = Field(default_factory=list)
    points: list[SimulationDailyPointOut] = Field(default_factory=list)


class ScenarioRegulationRequest(BaseModel):
    base_run_id: str | None = Field(default=None, description="基准调度模型 run_id，默认取站点默认方案（如 26F）")
    start_date: date | None = Field(default=None, description="推演开始日期（默认投产运行期 2024-04-01）")
    end_date: date | None = Field(default=None, description="推演结束日期（默认基准序列末日）")
    inflow_scale: float = Field(default=1.0, ge=0.4, le=2.2, description="来水情景倍率（1.0=基准，>1偏丰/洪水，<1偏枯）")
    target_level_offset_m: float = Field(
        default=0.0,
        ge=-18.0,
        le=6.0,
        description="目标控蓄水位偏移量 (m)：负值表示预泄腾库防洪，正值表示抬高蓄水保发电",
    )
    max_release_m3s: float | None = Field(
        default=None,
        ge=150.0,
        le=4000.0,
        description="下游控泄上限 (m³/s)，防漫顶时自动释放以确保库容安全",
    )
    min_release_m3s: float | None = Field(
        default=None,
        ge=0.0,
        le=1000.0,
        description="最小生态/发电下泄流量下限 (m³/s)，为空沿用 26F 逐日率定下限",
    )
    initial_level_m: float | None = Field(
        default=None,
        description="初始起调水位 (m)，为空沿用基准方案起调水位",
    )


class ScenarioSummaryMetrics(BaseModel):
    peak_inflow_m3s: float
    peak_outflow_m3s: float
    peak_shaving_pct: float
    peak_downstream_m3s: float
    max_level_m: float
    min_level_m: float
    end_level_m: float
    max_storage_mm3: float
    min_storage_mm3: float
    total_inflow_mm3: float
    total_outflow_mm3: float
    storage_delta_mm3: float
    mass_balance_error_mm3: float
    spill_days: int
    cap_active_days: int
    overtop_guard_days: int
    baseline_peak_outflow_m3s: float | None = None
    baseline_max_level_m: float | None = None


class ScenarioRegulationOut(BaseModel):
    site_id: str
    base_run_id: str
    model_code: str
    scenario_label: str
    params: ScenarioRegulationRequest
    summary: ScenarioSummaryMetrics
    count: int
    points: list[SimulationDailyPointOut] = Field(default_factory=list)
