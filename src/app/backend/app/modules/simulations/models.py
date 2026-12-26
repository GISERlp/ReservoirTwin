from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class SimulationRun(Base):
    """水文/水库调度模型模拟批次与总体评估指标表。"""

    __tablename__ = "simulation_runs"

    run_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    site_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    model_code: Mapped[str] = mapped_column(String(32), nullable=False)
    display_name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_archive: Mapped[str | None] = mapped_column(String(255), nullable=True)

    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_days: Mapped[int] = mapped_column(Integer, nullable=False)
    obs_level_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    metrics_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    storage_bounds_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    daily_series: Mapped[list["SimulationDailySeries"]] = relationship(
        back_populates="run",
        cascade="all, delete-orphan",
        order_by="SimulationDailySeries.obs_date",
    )


class SimulationDailySeries(Base):
    """日尺度入库、出库、分泄流组成、库容与水位模拟/实测过程线表（缺测严格存 NULL）。"""

    __tablename__ = "simulation_daily_series"
    __table_args__ = (
        UniqueConstraint("run_id", "obs_date", name="uq_sim_daily_run_date"),
        Index("ix_sim_daily_run_date", "run_id", "obs_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    run_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("simulation_runs.run_id", ondelete="CASCADE"),
        nullable=False,
    )
    obs_date: Mapped[date] = mapped_column(Date, nullable=False)
    stage_name: Mapped[str | None] = mapped_column(String(64), nullable=True)

    inflow_pre_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    inflow_eff_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    outflow_total_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    outflow_gate_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    outflow_spill_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    downstream_obs_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)
    downstream_sim_m3s: Mapped[float | None] = mapped_column(Float, nullable=True)

    storage_mm3: Mapped[float | None] = mapped_column(Float, nullable=True)
    area_km2: Mapped[float | None] = mapped_column(Float, nullable=True)
    level_sim_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    level_obs_m: Mapped[float | None] = mapped_column(Float, nullable=True)

    extra_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)

    run: Mapped[SimulationRun] = relationship(back_populates="daily_series")
