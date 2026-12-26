from datetime import date
from typing import TypedDict

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.watershed.models import WatershedDailyProcess, WatershedSubbasin


class WatershedDailyStats(TypedDict):
    count: int
    start_date: date | None
    end_date: date | None
    mean_precip: float | None
    mean_snowmelt: float | None
    mean_up: float | None
    mean_lat: float | None
    mean_down: float | None
    up_obs_days: int
    down_obs_days: int


class WatershedRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_subbasins(self, site_id: str) -> list[WatershedSubbasin]:
        stmt = (
            select(WatershedSubbasin)
            .where(WatershedSubbasin.site_id == site_id)
            .order_by(WatershedSubbasin.sub_index.asc())
        )
        return list((await self.db.execute(stmt)).scalars().all())

    async def get_daily_stats(self, site_id: str) -> WatershedDailyStats:
        stmt = select(
            func.count(WatershedDailyProcess.id),
            func.min(WatershedDailyProcess.obs_date),
            func.max(WatershedDailyProcess.obs_date),
            func.avg(WatershedDailyProcess.precip_mmday),
            func.avg(WatershedDailyProcess.snowmelt_mmday),
            func.avg(WatershedDailyProcess.upstream_obs_m3s),
            func.avg(WatershedDailyProcess.lateral_to_reservoir_m3s),
            func.avg(WatershedDailyProcess.downstream_obs_m3s),
            func.count(WatershedDailyProcess.upstream_obs_m3s),
            func.count(WatershedDailyProcess.downstream_obs_m3s),
        ).where(WatershedDailyProcess.site_id == site_id)
        row = (await self.db.execute(stmt)).one()
        return {
            "count": int(row[0] or 0),
            "start_date": row[1],
            "end_date": row[2],
            "mean_precip": float(row[3]) if row[3] is not None else None,
            "mean_snowmelt": float(row[4]) if row[4] is not None else None,
            "mean_up": float(row[5]) if row[5] is not None else None,
            "mean_lat": float(row[6]) if row[6] is not None else None,
            "mean_down": float(row[7]) if row[7] is not None else None,
            "up_obs_days": int(row[8] or 0),
            "down_obs_days": int(row[9] or 0),
        }

    async def get_latest_observed(
        self, site_id: str, field: str
    ) -> tuple[float | None, date | None]:
        col = (
            WatershedDailyProcess.upstream_obs_m3s
            if field == "upstream"
            else WatershedDailyProcess.downstream_obs_m3s
        )
        stmt = (
            select(col, WatershedDailyProcess.obs_date)
            .where(WatershedDailyProcess.site_id == site_id, col.is_not(None))
            .order_by(WatershedDailyProcess.obs_date.desc())
            .limit(1)
        )
        row = (await self.db.execute(stmt)).first()
        if row is None:
            return None, None
        val, obs_dt = row[0], row[1]
        if val is None:
            return None, None
        return float(val), obs_dt

    async def list_daily(
        self,
        site_id: str,
        start_date: date | None = None,
        end_date: date | None = None,
    ) -> list[WatershedDailyProcess]:
        stmt = select(WatershedDailyProcess).where(WatershedDailyProcess.site_id == site_id)
        if start_date is not None:
            stmt = stmt.where(WatershedDailyProcess.obs_date >= start_date)
        if end_date is not None:
            stmt = stmt.where(WatershedDailyProcess.obs_date <= end_date)
        stmt = stmt.order_by(WatershedDailyProcess.obs_date.asc())
        return list((await self.db.execute(stmt)).scalars().all())

    async def get_day(self, site_id: str, obs_date: date) -> WatershedDailyProcess | None:
        stmt = select(WatershedDailyProcess).where(
            WatershedDailyProcess.site_id == site_id,
            WatershedDailyProcess.obs_date == obs_date,
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()
