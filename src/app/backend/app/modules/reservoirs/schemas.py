from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ReservoirOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    site_id: str
    name: str
    river: str | None = None
    region: str | None = None
    kind: str | None = None
    dam_type: str | None = None
    regulation_type: str | None = None
    longitude: float
    latitude: float
    gdw_id: int | None = None
    has_real_3d_model: bool = False
    has_basin_extension: bool = False
    gate_count: int = 0
    dead_level_m: float | None = None
    normal_level_m: float | None = None
    flood_limit_level_m: float | None = None
    crest_elevation_m: float | None = None
    dead_storage_mm3: float | None = None
    total_storage_mm3: float | None = None
    metadata_json: dict[str, Any] = Field(default_factory=dict)


class ReservoirListItem(ReservoirOut):
    has_simulation_data: bool = False
    has_hav_curve: bool = False
    default_run_id: str | None = None


class DefaultRunSummary(BaseModel):
    run_id: str
    model_code: str
    display_name: str
    start_date: date
    end_date: date
    total_days: int
    obs_level_days: int
    overall_metrics: dict[str, Any] = Field(default_factory=dict)


class ReservoirSummaryOut(BaseModel):
    reservoir: ReservoirOut
    has_simulation_data: bool
    has_hav_curve: bool
    default_run: DefaultRunSummary | None = None
    latest_observed_level_m: float | None = None
    latest_observed_level_date: date | None = None
    latest_simulated_level_m: float | None = None
    latest_simulated_date: date | None = None
    latest_inflow_m3s: float | None = None
    latest_outflow_m3s: float | None = None
    latest_storage_mm3: float | None = None
    latest_area_km2: float | None = None
    latest_stage_name: str | None = None
    latest_stage_label: str | None = None
    snapshot_count: int = 0


class HavPointOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    elevation_m: float
    area_km2: float
    storage_mm3: float
    is_monotonic: bool = True


class HavCurveResponse(BaseModel):
    site_id: str
    source_tag: str | None = None
    point_count: int
    min_elevation_m: float | None = None
    max_elevation_m: float | None = None
    points: list[HavPointOut] = Field(default_factory=list)


class HavInterpolateOut(BaseModel):
    site_id: str
    source_tag: str
    requested_elevation_m: float
    clamped_elevation_m: float
    is_clamped: bool
    area_km2: float
    storage_mm3: float
    fill_ratio_pct: float | None = None
