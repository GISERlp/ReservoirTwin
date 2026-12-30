from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.cascade.schemas import (
    CascadeSimulateOut,
    CascadeSimulateRequest,
    CascadeTopologyOut,
)
from app.modules.cascade.service import CascadeService

router = APIRouter(prefix="/cascade", tags=["cascade"])


def get_cascade_service(db: AsyncSession = Depends(get_db)) -> CascadeService:
    return CascadeService(db)


@router.get(
    "/topology",
    response_model=CascadeTopologyOut,
    summary="获取黄河上游干支流 6+2 实景梯级拓扑结构、驱动口径与预置联调方案",
)
async def get_cascade_topology(
    service: CascadeService = Depends(get_cascade_service),
) -> CascadeTopologyOut:
    return await service.get_topology()


@router.post(
    "/simulate",
    response_model=CascadeSimulateOut,
    summary="在线求解黄河上游干支流 6+2 梯级串联水量平衡与协同削峰联调",
)
async def simulate_cascade(
    payload: CascadeSimulateRequest,
    service: CascadeService = Depends(get_cascade_service),
) -> CascadeSimulateOut:
    return await service.simulate_cascade(payload)
