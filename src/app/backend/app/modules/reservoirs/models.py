from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Reservoir(Base):
    """水库与水利枢纽基础台账表（覆盖黄河上游名录及实景三维元数据）。"""

    __tablename__ = "reservoirs"

    site_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    river: Mapped[str | None] = mapped_column(String(64), nullable=True)
    region: Mapped[str | None] = mapped_column(String(64), nullable=True)
    kind: Mapped[str | None] = mapped_column(String(64), nullable=True)
    dam_type: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    regulation_type: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    gdw_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    has_real_3d_model: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    has_basin_extension: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    gate_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    dead_level_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    normal_level_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    flood_limit_level_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    crest_elevation_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    dead_storage_mm3: Mapped[float | None] = mapped_column(Float, nullable=True)
    total_storage_mm3: Mapped[float | None] = mapped_column(Float, nullable=True)

    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    hav_points: Mapped[list["ReservoirHavCurve"]] = relationship(
        back_populates="reservoir",
        cascade="all, delete-orphan",
        order_by="ReservoirHavCurve.elevation_m",
    )


class ReservoirHavCurve(Base):
    """水库水位-面积-库容（H-A-V）关系曲线点表。"""

    __tablename__ = "reservoir_hav_curves"
    __table_args__ = (
        UniqueConstraint("site_id", "source_tag", "elevation_m", name="uq_hav_site_src_elev"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    site_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    source_tag: Mapped[str] = mapped_column(String(128), nullable=False)
    elevation_m: Mapped[float] = mapped_column(Float, nullable=False)
    area_km2: Mapped[float] = mapped_column(Float, nullable=False)
    storage_mm3: Mapped[float] = mapped_column(Float, nullable=False)
    is_monotonic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    reservoir: Mapped[Reservoir] = relationship(back_populates="hav_points")
