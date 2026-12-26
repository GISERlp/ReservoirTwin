from datetime import UTC, date, datetime, time

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError, ValidationDomainError
from app.modules.monitoring.repository import MonitoringRepository
from app.modules.monitoring.schemas import (
    MonitoringChannelLatestOut,
    MonitoringPointOut,
    MonitoringSeriesOut,
)
from app.modules.reservoirs.repository import ReservoirRepository


class MonitoringService:
    """运行监测通道汇总与时序查询服务（严禁对缺测补零）。"""

    def __init__(self, db: AsyncSession) -> None:
        self._repo = MonitoringRepository(db)
        self._reservoir_repo = ReservoirRepository(db)

    async def list_channels(self, site_id: str) -> list[MonitoringChannelLatestOut]:
        reservoir = await self._reservoir_repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")

        rows = await self._repo.get_latest_by_channel(site_id)
        return [
            MonitoringChannelLatestOut(
                site_id=obs.site_id,
                channel_code=obs.channel_code,
                channel_name=obs.channel_name,
                metric_unit=obs.metric_unit,
                latest_value=obs.value,
                latest_observed_at=obs.observed_at,
                quality=obs.quality,
                source=obs.source,
                observation_count=count,
                note=obs.note,
            )
            for obs, count in rows
        ]

    async def get_series(
        self,
        site_id: str,
        channel_code: str,
        start_date: date | None = None,
        end_date: date | None = None,
    ) -> MonitoringSeriesOut:
        if start_date and end_date and start_date > end_date:
            raise ValidationDomainError("INVALID_DATE_RANGE", "开始日期不能晚于结束日期")

        reservoir = await self._reservoir_repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")

        start_dt = (
            datetime.combine(start_date, time.min, tzinfo=UTC)
            if start_date
            else None
        )
        end_dt = (
            datetime.combine(end_date, time.max, tzinfo=UTC)
            if end_date
            else None
        )
        rows = await self._repo.get_channel_series(
            site_id=site_id,
            channel_code=channel_code,
            start_time=start_dt,
            end_time=end_dt,
        )
        if not rows:
            return MonitoringSeriesOut(
                site_id=site_id,
                channel_code=channel_code,
                count=0,
                points=[],
            )
        return MonitoringSeriesOut(
            site_id=site_id,
            channel_code=channel_code,
            channel_name=rows[0].channel_name,
            metric_unit=rows[0].metric_unit,
            count=len(rows),
            points=[MonitoringPointOut.model_validate(r) for r in rows],
        )
