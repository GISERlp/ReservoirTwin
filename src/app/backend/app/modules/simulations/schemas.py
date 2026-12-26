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
