from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.simulations.schemas import (
    ScenarioRegulationOut,
    ScenarioRegulationRequest,
    SimulationRunOut,
    SimulationTimeseriesOut,
)
from app.modules.simulations.service import SimulationService

router = APIRouter(prefix="/simulations", tags=["simulations"])


def get_simulation_service(db: AsyncSession = Depends(get_db)) -> SimulationService:
    return SimulationService(db)


@router.get(
    "/reservoirs/{site_id}/runs",
    response_model=list[SimulationRunOut],
    summary="获取指定水库的模拟模型方案列表",
)
async def list_site_simulation_runs(
    site_id: str,
    service: SimulationService = Depends(get_simulation_service),
) -> list[SimulationRunOut]:
    return await service.list_runs_for_site(site_id)


@router.post(
    "/reservoirs/{site_id}/scenario",
    response_model=ScenarioRegulationOut,
    summary="在线运行径流预测与水库调节情景推演（基于 26F 物理方程与 H-A-V 质量守恒）",
)
async def run_site_regulation_scenario(
    site_id: str,
    payload: ScenarioRegulationRequest,
    service: SimulationService = Depends(get_simulation_service),
) -> ScenarioRegulationOut:
    return await service.run_regulation_scenario(site_id=site_id, req=payload)


@router.get(
    "/runs/{run_id}",
    response_model=SimulationRunOut,
    summary="获取单个模拟方案的元信息与评估指标",
)
async def get_simulation_run(
    run_id: str,
    service: SimulationService = Depends(get_simulation_service),
) -> SimulationRunOut:
    return await service.get_run(run_id)


@router.get(
    "/runs/{run_id}/timeseries",
    response_model=SimulationTimeseriesOut,
    summary="查询日尺度入库、出库、库容与水位模拟/实测过程线",
)
async def get_simulation_timeseries(
    run_id: str,
    start_date: date | None = Query(default=None, description="开始日期（YYYY-MM-DD）"),
    end_date: date | None = Query(default=None, description="结束日期（YYYY-MM-DD）"),
    stage: str | None = Query(default=None, description="运行阶段筛选（如 full_operation）"),
    stride: int = Query(default=1, ge=1, le=30, description="抽稀步长（默认 1 = 逐日完整序列）"),
    service: SimulationService = Depends(get_simulation_service),
) -> SimulationTimeseriesOut:
    return await service.get_timeseries(
        run_id=run_id,
        start_date=start_date,
        end_date=end_date,
        stage_name=stage,
        stride=stride,
    )
