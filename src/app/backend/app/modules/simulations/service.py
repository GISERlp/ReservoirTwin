from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError, ValidationDomainError
from app.modules.simulations.repository import SimulationRepository
from app.modules.simulations.schemas import (
    SimulationDailyPointOut,
    SimulationRunOut,
    SimulationStageSummary,
    SimulationTimeseriesOut,
)
from app.shared.schemas import format_stage_label


class SimulationService:
    """水文/水库调度模型结果查询与阶段统计服务。"""

    def __init__(self, db: AsyncSession) -> None:
        self._repo = SimulationRepository(db)

    async def list_runs_for_site(self, site_id: str) -> list[SimulationRunOut]:
        runs = await self._repo.list_runs_by_site(site_id)
        return [SimulationRunOut.model_validate(r) for r in runs]

    async def get_run(self, run_id: str) -> SimulationRunOut:
        run = await self._repo.get_run(run_id)
        if run is None:
            raise NotFoundError("SIMULATION_RUN_NOT_FOUND", f"未找到模拟方案：{run_id}")
        return SimulationRunOut.model_validate(run)

    async def get_timeseries(
        self,
        run_id: str,
        start_date: date | None = None,
        end_date: date | None = None,
        stage_name: str | None = None,
        stride: int = 1,
    ) -> SimulationTimeseriesOut:
        if start_date and end_date and start_date > end_date:
            raise ValidationDomainError("INVALID_DATE_RANGE", "开始日期不能晚于结束日期")

        run = await self._repo.get_run(run_id)
        if run is None:
            raise NotFoundError("SIMULATION_RUN_NOT_FOUND", f"未找到模拟方案：{run_id}")

        rows = await self._repo.get_daily_series(
            run_id=run_id,
            start_date=start_date,
            end_date=end_date,
            stage_name=stage_name,
        )

        # 基于全量过滤结果汇总运行阶段区间
        stage_bounds: dict[str, list[date]] = {}
        stage_counts: dict[str, int] = {}
        for row in rows:
            if not row.stage_name:
                continue
            if row.stage_name not in stage_bounds:
                stage_bounds[row.stage_name] = [row.obs_date, row.obs_date]
                stage_counts[row.stage_name] = 1
            else:
                stage_bounds[row.stage_name][1] = row.obs_date
                stage_counts[row.stage_name] += 1

        stages = [
            SimulationStageSummary(
                stage_name=name,
                stage_label=format_stage_label(name) or name,
                start_date=bounds[0],
                end_date=bounds[1],
                days=stage_counts[name],
            )
            for name, bounds in stage_bounds.items()
        ]

        step = max(1, stride)
        sampled = rows[::step]
        if step > 1 and rows and sampled[-1].obs_date != rows[-1].obs_date:
            sampled.append(rows[-1])

        points = [
            SimulationDailyPointOut(
                obs_date=r.obs_date,
                stage_name=r.stage_name,
                stage_label=format_stage_label(r.stage_name),
                inflow_pre_m3s=r.inflow_pre_m3s,
                inflow_eff_m3s=r.inflow_eff_m3s,
                outflow_total_m3s=r.outflow_total_m3s,
                outflow_gate_m3s=r.outflow_gate_m3s,
                outflow_spill_m3s=r.outflow_spill_m3s,
                downstream_obs_m3s=r.downstream_obs_m3s,
                downstream_sim_m3s=r.downstream_sim_m3s,
                storage_mm3=r.storage_mm3,
                area_km2=r.area_km2,
                level_sim_m=r.level_sim_m,
                level_obs_m=r.level_obs_m,
            )
            for r in sampled
        ]

        return SimulationTimeseriesOut(
            run=SimulationRunOut.model_validate(run),
            count=len(points),
            stages=stages,
            points=points,
        )
