from datetime import date, datetime

from sqlalchemy import Date, DateTime, Float, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class SceneSnapshot(Base):
    """三维仿真场景快照表（持久化水位、闸门开度、天气与视角状态）。"""

    __tablename__ = "scene_snapshots"

    snapshot_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    site_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    run_id: Mapped[str | None] = mapped_column(
        String(128),
        ForeignKey("simulation_runs.run_id", ondelete="SET NULL"),
        nullable=True,
    )
    sim_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    water_level_m: Mapped[float] = mapped_column(Float, nullable=False)
    gate_states_json: Mapped[list[bool]] = mapped_column(JSONB, nullable=False, default=list)
    weather: Mapped[str] = mapped_column(String(24), nullable=False, default="sunny")
    water_mode: Mapped[str] = mapped_column(String(24), nullable=False, default="normal")
    camera_view: Mapped[str] = mapped_column(String(32), nullable=False, default="dam")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
