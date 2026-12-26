from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.simulations.models import SimulationDailySeries, SimulationRun


class SimulationRepository:
    """水文/水库模拟批次与日过程线数据访问层。"""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_runs_by_site(self, site_id: str) -> list[SimulationRun]:
        stmt = (
            select(SimulationRun)
            .where(SimulationRun.site_id == site_id)
            .order_by(SimulationRun.is_default.desc(), SimulationRun.model_code.asc())
        )
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def get_run(self, run_id: str) -> SimulationRun | None:
        return await self._db.get(SimulationRun, run_id)

    async def get_default_run_for_site(self, site_id: str) -> SimulationRun | None:
        stmt = (
            select(SimulationRun)
            .where(SimulationRun.site_id == site_id)
            .order_by(SimulationRun.is_default.desc(), SimulationRun.model_code.asc())
            .limit(1)
        )
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_default_run_map(self) -> dict[str, SimulationRun]:
        stmt = select(SimulationRun).order_by(
            SimulationRun.site_id.asc(),
            SimulationRun.is_default.desc(),
            SimulationRun.model_code.asc(),
        )
        result = await self._db.execute(stmt)
        mapping: dict[str, SimulationRun] = {}
        for run in result.scalars().all():
            if run.site_id not in mapping:
                mapping[run.site_id] = run
        return mapping

    async def get_latest_point(self, run_id: str) -> SimulationDailySeries | None:
        stmt = (
            select(SimulationDailySeries)
            .where(SimulationDailySeries.run_id == run_id)
            .order_by(SimulationDailySeries.obs_date.desc())
            .limit(1)
        )
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_latest_observed_level_point(
        self, run_id: str
    ) -> SimulationDailySeries | None:
        stmt = (
            select(SimulationDailySeries)
            .where(
                SimulationDailySeries.run_id == run_id,
                SimulationDailySeries.level_obs_m.is_not(None),
            )
            .order_by(SimulationDailySeries.obs_date.desc())
            .limit(1)
        )
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_daily_series(
        self,
        run_id: str,
        start_date: date | None = None,
        end_date: date | None = None,
        stage_name: str | None = None,
    ) -> list[SimulationDailySeries]:
        stmt = select(SimulationDailySeries).where(SimulationDailySeries.run_id == run_id)
        if start_date is not None:
            stmt = stmt.where(SimulationDailySeries.obs_date >= start_date)
        if end_date is not None:
            stmt = stmt.where(SimulationDailySeries.obs_date <= end_date)
        if stage_name is not None:
            stmt = stmt.where(SimulationDailySeries.stage_name == stage_name)
        stmt = stmt.order_by(SimulationDailySeries.obs_date.asc())
        result = await self._db.execute(stmt)
        return list(result.scalars().all())
