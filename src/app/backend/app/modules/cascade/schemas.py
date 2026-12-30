from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

CascadeBranch = Literal["mainstem", "taohe"]
CascadeRiskLevel = Literal["normal", "watch", "warning"]


class CascadeNodeMeta(BaseModel):
    site_id: str
    name: str
    branch: CascadeBranch
    order: int
    parents: list[str] = Field(default_factory=list)
    lag_days: int = 0
    alpha_route: float = 0.0
    dead_level_m: float | None = None
    normal_level_m: float | None = None
    total_storage_mm3: float | None = None
    regulation_type: str | None = None
    longitude: float
    latitude: float
    is_key_regulator: bool = False


class CascadeEdgeMeta(BaseModel):
    from_site_id: str
    to_site_id: str
    branch: CascadeBranch
    lag_days: int
    alpha_route: float
    reach_label: str


class CascadeNodeOverride(BaseModel):
    site_id: str
    target_level_offset_m: float = Field(default=0.0, ge=-18.0, le=6.0)
    max_release_m3s: float | None = Field(default=None, ge=20.0, le=10000.0)


class CascadePresetMeta(BaseModel):
    preset_id: str
    label: str
    description: str
    inflow_scale: float
    taohe_inflow_scale: float
    overrides: list[CascadeNodeOverride] = Field(default_factory=list)


class CascadeTopologyOut(BaseModel):
    driver_code: str
    driver_source: str
    available_start_date: date | None = None
    available_end_date: date | None = None
    total_storage_mm3: float
    mainstem_count: int
    tributary_count: int
    excluded_note: str
    nodes: list[CascadeNodeMeta] = Field(default_factory=list)
    edges: list[CascadeEdgeMeta] = Field(default_factory=list)
    presets: list[CascadePresetMeta] = Field(default_factory=list)


class CascadeSimulateRequest(BaseModel):
    driver_code: Literal["glofas_v4"] = Field(
        default="glofas_v4",
        description="全流域统一驱动数据源口径（当前统一 Copernicus GloFAS v4.0，后续可切换课题组全流域模型）",
    )
    start_date: date | None = Field(default=None, description="联调开始日期（默认 2024-04-01）")
    end_date: date | None = Field(default=None, description="联调结束日期（默认末日）")
    inflow_scale: float = Field(default=1.0, ge=0.5, le=2.0, description="黄河干流来水情景倍率")
    taohe_inflow_scale: float | None = Field(
        default=None,
        ge=0.5,
        le=2.2,
        description="洮河支流来水情景倍率（留空则与干流一致；单独放大可模拟干支流洪水遭遇错峰）",
    )
    overrides: list[CascadeNodeOverride] = Field(
        default_factory=list,
        description="重点枢纽控蓄与控泄调控参数（如龙羊峡、刘家峡、九甸峡、玛尔挡）",
    )
    preset_id: str | None = Field(default=None, description="可选预置方案标识（用于记录展示名称）")


class CascadeNodeDailyPoint(BaseModel):
    obs_date: date
    natural_inflow_m3s: float
    upstream_routed_m3s: float
    lateral_inflow_m3s: float
    inflow_m3s: float
    outflow_m3s: float
    storage_mm3: float
    area_km2: float
    level_m: float
    fill_ratio_pct: float


class CascadeNodeResult(BaseModel):
    site_id: str
    name: str
    branch: CascadeBranch
    order: int
    regulation_type: str | None = None
    dead_level_m: float | None = None
    normal_level_m: float | None = None
    total_storage_mm3: float | None = None
    peak_natural_m3s: float
    peak_inflow_m3s: float
    peak_outflow_m3s: float
    peak_shaving_vs_natural_pct: float
    peak_shaving_local_pct: float
    max_level_m: float
    min_level_m: float
    end_level_m: float
    max_fill_ratio_pct: float
    mass_balance_error_mm3: float
    cap_active_days: int
    overtop_guard_days: int
    risk_level: CascadeRiskLevel
    applied_override: CascadeNodeOverride | None = None
    points: list[CascadeNodeDailyPoint] = Field(default_factory=list)


class CascadeSimulateOut(BaseModel):
    driver_code: str
    driver_source: str
    scenario_label: str
    start_date: date
    end_date: date
    total_days: int
    inflow_scale: float
    taohe_inflow_scale: float
    outlet_site_id: str
    system_peak_natural_m3s: float
    system_peak_inflow_m3s: float
    system_peak_outflow_m3s: float
    system_peak_shaving_pct: float
    total_mass_balance_error_mm3: float
    edges: list[CascadeEdgeMeta] = Field(default_factory=list)
    nodes: list[CascadeNodeResult] = Field(default_factory=list)
