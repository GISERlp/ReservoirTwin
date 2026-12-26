"""initial 6 core tables for ReservoirTwin

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-26
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "reservoirs",
        sa.Column("site_id", sa.String(length=64), primary_key=True),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("river", sa.String(length=64), nullable=True),
        sa.Column("region", sa.String(length=64), nullable=True),
        sa.Column("kind", sa.String(length=64), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("gdw_id", sa.Integer(), nullable=True),
        sa.Column("has_real_3d_model", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("has_basin_extension", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("gate_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("dead_level_m", sa.Float(), nullable=True),
        sa.Column("normal_level_m", sa.Float(), nullable=True),
        sa.Column("flood_limit_level_m", sa.Float(), nullable=True),
        sa.Column("crest_elevation_m", sa.Float(), nullable=True),
        sa.Column("dead_storage_mm3", sa.Float(), nullable=True),
        sa.Column("total_storage_mm3", sa.Float(), nullable=True),
        sa.Column(
            "metadata_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    op.create_table(
        "reservoir_hav_curves",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "site_id",
            sa.String(length=64),
            sa.ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("source_tag", sa.String(length=128), nullable=False),
        sa.Column("elevation_m", sa.Float(), nullable=False),
        sa.Column("area_km2", sa.Float(), nullable=False),
        sa.Column("storage_mm3", sa.Float(), nullable=False),
        sa.Column("is_monotonic", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.UniqueConstraint("site_id", "source_tag", "elevation_m", name="uq_hav_site_src_elev"),
    )
    op.create_index("ix_reservoir_hav_curves_site_id", "reservoir_hav_curves", ["site_id"])

    op.create_table(
        "simulation_runs",
        sa.Column("run_id", sa.String(length=128), primary_key=True),
        sa.Column(
            "site_id",
            sa.String(length=64),
            sa.ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("model_code", sa.String(length=32), nullable=False),
        sa.Column("display_name", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("source_archive", sa.String(length=255), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("total_days", sa.Integer(), nullable=False),
        sa.Column("obs_level_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "metrics_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "storage_bounds_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index("ix_simulation_runs_site_id", "simulation_runs", ["site_id"])

    op.create_table(
        "simulation_daily_series",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "run_id",
            sa.String(length=128),
            sa.ForeignKey("simulation_runs.run_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("obs_date", sa.Date(), nullable=False),
        sa.Column("stage_name", sa.String(length=64), nullable=True),
        sa.Column("inflow_pre_m3s", sa.Float(), nullable=True),
        sa.Column("inflow_eff_m3s", sa.Float(), nullable=True),
        sa.Column("outflow_total_m3s", sa.Float(), nullable=True),
        sa.Column("outflow_gate_m3s", sa.Float(), nullable=True),
        sa.Column("outflow_spill_m3s", sa.Float(), nullable=True),
        sa.Column("downstream_obs_m3s", sa.Float(), nullable=True),
        sa.Column("downstream_sim_m3s", sa.Float(), nullable=True),
        sa.Column("storage_mm3", sa.Float(), nullable=True),
        sa.Column("area_km2", sa.Float(), nullable=True),
        sa.Column("level_sim_m", sa.Float(), nullable=True),
        sa.Column("level_obs_m", sa.Float(), nullable=True),
        sa.Column(
            "extra_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.UniqueConstraint("run_id", "obs_date", name="uq_sim_daily_run_date"),
    )
    op.create_index("ix_sim_daily_run_date", "simulation_daily_series", ["run_id", "obs_date"])

    op.create_table(
        "monitoring_observations",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "site_id",
            sa.String(length=64),
            sa.ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("channel_code", sa.String(length=64), nullable=False),
        sa.Column("channel_name", sa.String(length=128), nullable=False),
        sa.Column("metric_unit", sa.String(length=32), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("value", sa.Float(), nullable=True),
        sa.Column("quality", sa.String(length=16), nullable=False, server_default="valid"),
        sa.Column("source", sa.String(length=16), nullable=False, server_default="observed"),
        sa.Column("note", sa.String(length=255), nullable=True),
        sa.UniqueConstraint(
            "site_id", "channel_code", "observed_at", name="uq_mon_site_channel_time"
        ),
    )
    op.create_index(
        "ix_mon_site_channel_time",
        "monitoring_observations",
        ["site_id", "channel_code", "observed_at"],
    )

    op.create_table(
        "scene_snapshots",
        sa.Column("snapshot_id", sa.String(length=64), primary_key=True),
        sa.Column(
            "site_id",
            sa.String(length=64),
            sa.ForeignKey("reservoirs.site_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column(
            "run_id",
            sa.String(length=128),
            sa.ForeignKey("simulation_runs.run_id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("sim_date", sa.Date(), nullable=True),
        sa.Column("water_level_m", sa.Float(), nullable=False),
        sa.Column(
            "gate_states_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("weather", sa.String(length=24), nullable=False, server_default="sunny"),
        sa.Column("water_mode", sa.String(length=24), nullable=False, server_default="normal"),
        sa.Column("camera_view", sa.String(length=32), nullable=False, server_default="dam"),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index("ix_scene_snapshots_site_id", "scene_snapshots", ["site_id"])


def downgrade() -> None:
    op.drop_index("ix_scene_snapshots_site_id", table_name="scene_snapshots")
    op.drop_table("scene_snapshots")
    op.drop_index("ix_mon_site_channel_time", table_name="monitoring_observations")
    op.drop_table("monitoring_observations")
    op.drop_index("ix_sim_daily_run_date", table_name="simulation_daily_series")
    op.drop_table("simulation_daily_series")
    op.drop_index("ix_simulation_runs_site_id", table_name="simulation_runs")
    op.drop_table("simulation_runs")
    op.drop_index("ix_reservoir_hav_curves_site_id", table_name="reservoir_hav_curves")
    op.drop_table("reservoir_hav_curves")
    op.drop_table("reservoirs")
