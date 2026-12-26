from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict


class WatershedSubbasinOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    subbasin_id: str
    sub_index: int
    area_km2: float
    dominant_zone: str
    dominant_zone_label: str
    contribution_percent: float
    mean_precip_mmday: float | None = None
    mean_tmean_c: float | None = None
    mean_pet_mmday: float | None = None
    mean_snowfall_mmday: float | None = None
    mean_snowmelt_mmday: float | None = None
    mean_snow_storage_mm: float | None = None
    mean_q_mmday: float | None = None
    mean_q_lateral_m3s: float | None = None
    volume_lateral_mm3: float | None = None
    centroid_lon: float | None = None
    centroid_lat: float | None = None


class FlowZoneSummaryOut(BaseModel):
    zone_name: str
    zone_label: str
    subbasin_count: int
    area_km2: float
    mean_q_m3s: float
    share_percent: float


class ControlStationOut(BaseModel):
    station_id: str
    name: str
    role: str
    lon: float
    lat: float
    latest_obs_m3s: float | None = None
    latest_obs_date: date | None = None
    obs_days: int = 0


class WatershedDailyPointOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    obs_date: date
    stage_name: str | None = None
    stage_label: str | None = None
    precip_mmday: float | None = None
    tmean_c: float | None = None
    pet_mmday: float | None = None
    aet_mmday: float | None = None
    rainfall_mmday: float | None = None
    snowfall_mmday: float | None = None
    snowmelt_mmday: float | None = None
    snow_storage_mm: float | None = None
    soil_storage_mm: float | None = None
    runoff_depth_mmday: float | None = None
    upstream_obs_m3s: float | None = None
    downstream_obs_m3s: float | None = None
    lateral_total_m3s: float | None = None
    lateral_to_reservoir_m3s: float | None = None
    lateral_upstream_path_m3s: float | None = None
    lateral_direct_m3s: float | None = None
    lateral_downstream_m3s: float | None = None
    flow_zones_json: dict[str, Any] = {}
    subbasin_q_json: dict[str, float] | None = None


class WatershedSummaryOut(BaseModel):
    site_id: str
    has_watershed_chain: bool
    control_zone_name: str | None = None
    total_area_km2: float = 0.0
    subbasin_count: int = 0
    total_days: int = 0
    start_date: date | None = None
    end_date: date | None = None
    upstream_station_name: str | None = None
    downstream_station_name: str | None = None
    mean_precip_mmday: float | None = None
    mean_snowmelt_mmday: float | None = None
    mean_upstream_obs_m3s: float | None = None
    mean_lateral_to_reservoir_m3s: float | None = None
    mean_downstream_obs_m3s: float | None = None
    stations: list[ControlStationOut] = []
    flow_zones: list[FlowZoneSummaryOut] = []
    top_subbasins: list[WatershedSubbasinOut] = []


class WatershedDailySeriesOut(BaseModel):
    site_id: str
    count: int
    start_date: date | None = None
    end_date: date | None = None
    points: list[WatershedDailyPointOut] = []
