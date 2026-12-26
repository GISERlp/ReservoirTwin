from datetime import datetime

from sqlalchemy import (
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class MonitoringObservation(Base):
    """水库实测/遥测水情与监测通道时序表（严格保留质量标记，缺测严禁补零）。"""

    __tablename__ = "monitoring_observations"
    __table_args__ = (
        UniqueConstraint(
            "site_id",
            "channel_code",
            "observed_at",
            name="uq_mon_site_channel_time",
        ),
        Index("ix_mon_site_channel_time", "site_id", "channel_code", "observed_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    site_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
        nullable=False,
    )
    channel_code: Mapped[str] = mapped_column(String(64), nullable=False)
    channel_name: Mapped[str] = mapped_column(String(128), nullable=False)
    metric_unit: Mapped[str] = mapped_column(String(32), nullable=False)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    value: Mapped[float | None] = mapped_column(Float, nullable=True)
    quality: Mapped[str] = mapped_column(String(16), nullable=False, default="valid")
    source: Mapped[str] = mapped_column(String(16), nullable=False, default="observed")
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
