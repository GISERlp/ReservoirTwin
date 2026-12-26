"""add dam_type and regulation_type columns to reservoirs

Revision ID: 0002_add_dam_type_and_regulation
Revises: 0001_initial_schema
Create Date: 2026-12-26
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_add_dam_type_and_regulation"
down_revision: str | Sequence[str] | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("reservoirs", sa.Column("dam_type", sa.String(length=64), nullable=True))
    op.add_column(
        "reservoirs", sa.Column("regulation_type", sa.String(length=32), nullable=True)
    )
    op.create_index("ix_reservoirs_dam_type", "reservoirs", ["dam_type"])
    op.create_index("ix_reservoirs_regulation_type", "reservoirs", ["regulation_type"])


def downgrade() -> None:
    op.drop_index("ix_reservoirs_regulation_type", table_name="reservoirs")
    op.drop_index("ix_reservoirs_dam_type", table_name="reservoirs")
    op.drop_column("reservoirs", "regulation_type")
    op.drop_column("reservoirs", "dam_type")
