"""add watershed subbasins and daily processes tables for full-chain modeling

Revision ID: 0003_add_watershed_chain_tables
Revises: 0002_add_dam_type_and_regulation
Create Date: 2026-12-27
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0003_add_watershed_chain_tables"
down_revision: str | Sequence[str] | None = "0002_add_dam_type_and_regulation"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "watershed_subbasins",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("site_id", sa.String(length=64), nullable=False),
        sa.Column("subbasin_id", sa.String(length=32), nullable=False),
        sa.Column("sub_index", sa.Integer(), nullable=False),
        sa.Column("area_km2", sa.Float(), nullable=False),
        sa.Column("dominant_zone", sa.String(length=64), nullable=False),
        sa.Column("dominant_zone_label", sa.String(length=64), nullable=False),
        sa.Column("contribution_percent", sa.Float(), nullable=False, server_default="0"),
        sa.Column("mean_precip_mmday", sa.Float(), nullable=True),
        sa.Column("mean_tmean_c", sa.Float(), nullable=True),
        sa.Column("mean_pet_mmday", sa.Float(), nullable=True),
        sa.Column("mean_snowfall_mmday", sa.Float(), nullable=True),
        sa.Column("mean_snowmelt_mmday", sa.Float(), nullable=True),
        sa.Column("mean_snow_storage_mm", sa.Float(), nullable=True),
        sa.Column("mean_q_mmday", sa.Float(), nullable=True),
        sa.Column("mean_q_lateral_m3s", sa.Float(), nullable=True),
        sa.Column("volume_lateral_mm3", sa.Float(), nullable=True),
        sa.Column("centroid_lon", sa.Float(), nullable=True),
        sa.Column("centroid_lat", sa.Float(), nullable=True),
        sa.Column("weights_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default="{}"),
        sa.ForeignKeyConstraint(["site_id"], ["reservoirs.site_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("site_id", "subbasin_id", name="uq_ws_sub_site_subid"),
    )
    op.create_index("ix_ws_sub_site_id", "watershed_subbasins", ["site_id"])

    op.create_table(
        "watershed_daily_processes",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("site_id", sa.String(length=64), nullable=False),
        sa.Column("obs_date", sa.Date(), nullable=False),
        sa.Column("stage_name", sa.String(length=64), nullable=True),
        sa.Column("precip_mmday", sa.Float(), nullable=True),
        sa.Column("tmean_c", sa.Float(), nullable=True),
        sa.Column("pet_mmday", sa.Float(), nullable=True),
        sa.Column("aet_mmday", sa.Float(), nullable=True),
        sa.Column("rainfall_mmday", sa.Float(), nullable=True),
        sa.Column("snowfall_mmday", sa.Float(), nullable=True),
        sa.Column("snowmelt_mmday", sa.Float(), nullable=True),
        sa.Column("snow_storage_mm", sa.Float(), nullable=True),
        sa.Column("soil_storage_mm", sa.Float(), nullable=True),
        sa.Column("runoff_depth_mmday", sa.Float(), nullable=True),
        sa.Column("upstream_obs_m3s", sa.Float(), nullable=True),
        sa.Column("downstream_obs_m3s", sa.Float(), nullable=True),
        sa.Column("lateral_total_m3s", sa.Float(), nullable=True),
        sa.Column("lateral_to_reservoir_m3s", sa.Float(), nullable=True),
        sa.Column("lateral_upstream_path_m3s", sa.Float(), nullable=True),
        sa.Column("lateral_direct_m3s", sa.Float(), nullable=True),
        sa.Column("lateral_downstream_m3s", sa.Float(), nullable=True),
        sa.Column("flow_zones_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default="{}"),
        sa.Column("subbasin_q_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default="{}"),
        sa.ForeignKeyConstraint(["site_id"], ["reservoirs.site_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("site_id", "obs_date", name="uq_ws_daily_site_date"),
    )
    op.create_index("ix_ws_daily_site_date", "watershed_daily_processes", ["site_id", "obs_date"])


def downgrade() -> None:
    op.drop_index("ix_ws_daily_site_date", table_name="watershed_daily_processes")
    op.drop_table("watershed_daily_processes")
    op.drop_index("ix_ws_sub_site_id", table_name="watershed_subbasins")
    op.drop_table("watershed_subbasins")
