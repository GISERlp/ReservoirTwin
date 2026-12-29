from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.monitoring.models import MonitoringObservation


class MonitoringRepository:
    """实测/遥测水情与监测通道时序数据访问层。"""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_latest_by_channel(
        self,
        site_id: str,
        allowed_sources: tuple[str, ...] | None = None,
    ) -> list[tuple[MonitoringObservation, int]]:
        base_filters = [MonitoringObservation.site_id == site_id]
        if allowed_sources:
            base_filters.append(MonitoringObservation.source.in_(allowed_sources))

        count_subq = (
            select(
                MonitoringObservation.channel_code.label("channel_code"),
                func.count(MonitoringObservation.id).label("obs_count"),
            )
            .where(*base_filters)
            .group_by(MonitoringObservation.channel_code)
            .subquery()
        )

        ranked_subq = (
            select(
                MonitoringObservation.id.label("obs_id"),
                func.row_number()
                .over(
                    partition_by=MonitoringObservation.channel_code,
                    order_by=MonitoringObservation.observed_at.desc(),
                )
                .label("rn"),
            )
            .where(*base_filters)
            .subquery()
        )

        stmt = (
            select(MonitoringObservation, count_subq.c.obs_count)
            .join(ranked_subq, MonitoringObservation.id == ranked_subq.c.obs_id)
            .join(
                count_subq,
                MonitoringObservation.channel_code == count_subq.c.channel_code,
            )
            .where(ranked_subq.c.rn == 1)
            .order_by(MonitoringObservation.channel_code.asc())
        )
        result = await self._db.execute(stmt)
        return [(row[0], int(row[1])) for row in result.all()]

    async def get_channel_series(
        self,
        site_id: str,
        channel_code: str,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
    ) -> list[MonitoringObservation]:
        stmt = select(MonitoringObservation).where(
            MonitoringObservation.site_id == site_id,
            MonitoringObservation.channel_code == channel_code,
        )
        if start_time is not None:
            stmt = stmt.where(MonitoringObservation.observed_at >= start_time)
        if end_time is not None:
            stmt = stmt.where(MonitoringObservation.observed_at <= end_time)
        stmt = stmt.order_by(MonitoringObservation.observed_at.asc())
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def upsert_observations(self, rows: list[dict[str, Any]]) -> int:
        if not rows:
            return 0
        # 同一批次内按唯一键去重（保留靠后的最新值），防止 PostgreSQL ON CONFLICT 批内冲突
        dedup: dict[tuple[str, str, datetime], dict[str, Any]] = {}
        for row in rows:
            dedup[(row["site_id"], row["channel_code"], row["observed_at"])] = row
        clean_rows = list(dedup.values())

        stmt = pg_insert(MonitoringObservation).values(clean_rows)
        stmt = stmt.on_conflict_do_update(
            constraint="uq_mon_site_channel_time",
            set_={
                "channel_name": stmt.excluded.channel_name,
                "metric_unit": stmt.excluded.metric_unit,
                "value": stmt.excluded.value,
                "quality": stmt.excluded.quality,
                "source": stmt.excluded.source,
                "note": stmt.excluded.note,
            },
        )
        await self._db.execute(stmt)
        await self._db.commit()
        return len(clean_rows)
