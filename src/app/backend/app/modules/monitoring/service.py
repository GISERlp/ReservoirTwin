from datetime import UTC, date, datetime, time, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError, ValidationDomainError
from app.modules.monitoring.repository import MonitoringRepository
from app.modules.monitoring.schemas import (
    MonitoringChannelLatestOut,
    MonitoringConnectionStatus,
    MonitoringIngestOut,
    MonitoringIngestRequest,
    MonitoringPointOut,
    MonitoringSeriesOut,
)
from app.modules.reservoirs.repository import ReservoirRepository

CN_TZ = timezone(timedelta(hours=8))
REAL_OBSERVATION_SOURCES: tuple[str, ...] = ("observed", "satellite")


class MonitoringService:
    """运行监测通道汇总、实时新鲜度核查与时序读写服务（严禁对缺测补零，严禁把模拟/再分析混为实测）。"""

    def __init__(self, db: AsyncSession) -> None:
        self._repo = MonitoringRepository(db)
        self._reservoir_repo = ReservoirRepository(db)

    @staticmethod
    def _today_cn() -> date:
        return datetime.now(CN_TZ).date()

    @staticmethod
    def _evaluate_freshness(
        observed_at: datetime | None,
        value: float | None,
        source: str,
        reference_date: date,
    ) -> tuple[bool, int | None, MonitoringConnectionStatus]:
        if observed_at is None or value is None:
            return False, None, "unconnected"
        obs_dt = observed_at if observed_at.tzinfo is not None else observed_at.replace(tzinfo=CN_TZ)
        obs_date = obs_dt.astimezone(CN_TZ).date()
        stale_days = max(0, (reference_date - obs_date).days)
        if source not in REAL_OBSERVATION_SOURCES:
            return False, stale_days, "offline_archive"
        if obs_date >= reference_date:
            return True, 0, "online"
        return False, stale_days, "offline_archive"

    async def list_channels(
        self,
        site_id: str,
        include_non_observed: bool = False,
    ) -> list[MonitoringChannelLatestOut]:
        reservoir = await self._reservoir_repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")

        allowed = None if include_non_observed else REAL_OBSERVATION_SOURCES
        rows = await self._repo.get_latest_by_channel(site_id, allowed_sources=allowed)
        today_cn = self._today_cn()

        out: list[MonitoringChannelLatestOut] = []
        for obs, count in rows:
            is_live, stale_days, conn_status = self._evaluate_freshness(
                obs.observed_at, obs.value, obs.source, today_cn
            )
            out.append(
                MonitoringChannelLatestOut(
                    site_id=obs.site_id,
                    channel_code=obs.channel_code,
                    channel_name=obs.channel_name,
                    metric_unit=obs.metric_unit,
                    latest_value=obs.value,
                    latest_observed_at=obs.observed_at,
                    reference_date=today_cn,
                    is_live_today=is_live,
                    stale_days=stale_days,
                    connection_status=conn_status,
                    quality=obs.quality,
                    source=obs.source,
                    observation_count=count,
                    note=obs.note,
                )
            )
        return out

    async def ingest_observations(
        self,
        payload: MonitoringIngestRequest,
    ) -> MonitoringIngestOut:
        unique_sites = sorted({rec.site_id for rec in payload.records})
        for sid in unique_sites:
            reservoir = await self._reservoir_repo.get_by_id(sid)
            if reservoir is None:
                raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{sid}")

        rows = []
        for rec in payload.records:
            obs_dt = (
                rec.observed_at
                if rec.observed_at.tzinfo is not None
                else rec.observed_at.replace(tzinfo=CN_TZ)
            )
            rows.append(
                {
                    "site_id": rec.site_id,
                    "channel_code": rec.channel_code,
                    "channel_name": rec.channel_name,
                    "metric_unit": rec.metric_unit,
                    "observed_at": obs_dt,
                    "value": rec.value,
                    "quality": rec.quality,
                    "source": rec.source,
                    "note": rec.note,
                }
            )
        accepted = await self._repo.upsert_observations(rows)
        return MonitoringIngestOut(
            accepted_count=accepted,
            site_ids=unique_sites,
            reference_date=self._today_cn(),
        )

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
