from datetime import date
from typing import Any

from sqlalchemy import Date, Float, ForeignKey, Index, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class WatershedSubbasin(Base):
    """水库控制区间子流域静态与多年均值产汇流属性表（如玛尔挡 34 子流域）。"""

    __tablename__ = "watershed_subbasins"
    __table_args__ = (
        UniqueConstraint("site_id", "subbasin_id", name="uq_ws_sub_site_subid"),
        Index("ix_ws_sub_site_id", "site_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    site_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
        nullable=False,
    )
    subbasin_id: Mapped[str] = mapped_column(String(32), nullable=False)
    sub_index: Mapped[int] = mapped_column(Integer, nullable=False)
    area_km2: Mapped[float] = mapped_column(Float, nullable=False)
    dominant_zone: Mapped[str] = mapped_column(String(64), nullable=False)
    dominant_zone_label: Mapped[str] = mapped_column(String(64), nullable=False)
    contribution_percent: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    mean_precip_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_tmean_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_pet_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_snowfall_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_snowmelt_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_snow_storage_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_q_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_q_lateral_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    volume_lateral_mm3: Mapped[float | None] = mapped_column(Float, nullable=True)

    centroid_lon: Mapped[float | None] = mapped_column(Float, nullable=True)
    centroid_lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    weights_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)


class WatershedDailyProcess(Base):
    """流域日尺度 ERA5 气象强迫、HBV-Snow 冰雪产流与 6 汇流分区/34 子流域入库过程表（缺测严格存 NULL）。"""

    __tablename__ = "watershed_daily_processes"
    __table_args__ = (
        UniqueConstraint("site_id", "obs_date", name="uq_ws_daily_site_date"),
        Index("ix_ws_daily_site_date", "site_id", "obs_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    site_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
        nullable=False,
    )
    obs_date: Mapped[date] = mapped_column(Date, nullable=False)
    stage_name: Mapped[str | None] = mapped_column(String(64), nullable=True)

    precip_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    tmean_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    pet_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    aet_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    rainfall_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    snowfall_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    snowmelt_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)
    snow_storage_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    soil_storage_mm: Mapped[float | None] = mapped_column(Float, nullable=True)
    runoff_depth_mmday: Mapped[float | None] = mapped_column(Float, nullable=True)

    upstream_obs_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    downstream_obs_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    lateral_total_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    lateral_to_reservoir_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    lateral_upstream_path_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    lateral_direct_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    lateral_downstream_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)

    flow_zones_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    subbasin_q_json: Mapped[dict[str, float]] = mapped_column(JSONB, nullable=False, default=dict)
