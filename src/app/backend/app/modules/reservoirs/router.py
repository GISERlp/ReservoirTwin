from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.reservoirs.schemas import (
    HavCurveResponse,
    HavInterpolateOut,
    ReservoirListItem,
    ReservoirSummaryOut,
)
from app.modules.reservoirs.service import ReservoirService

router = APIRouter(prefix="/reservoirs", tags=["reservoirs"])


def get_reservoir_service(db: AsyncSession = Depends(get_db)) -> ReservoirService:
    return ReservoirService(db)


@router.get(
    "",
    response_model=list[ReservoirListItem],
    summary="获取水库台账名录（支持按工程类别/坝型/调节能力/流域筛选）",
)
async def list_reservoirs(
    kind: str | None = Query(default=None, description="工程类别筛选（如 水库、水电站、水利枢纽）"),
    dam_type: str | None = Query(
        default=None, description="坝型筛选（如 混凝土面板堆石坝、双曲拱坝、混凝土重力坝）"
    ),
    regulation_type: str | None = Query(
        default=None, description="调节能力筛选（如 多年调节、年调节、季调节、日调节、径流式）"
    ),
    river: str | None = Query(default=None, description="所属河流筛选（如 黄河干流、洮河、大通河）"),
    region: str | None = Query(default=None, description="所在区域筛选（如 青海、甘肃、宁夏）"),
    has_real_3d_model: bool | None = Query(default=None, description="是否具备 1:1 实景三维模型"),
    service: ReservoirService = Depends(get_reservoir_service),
) -> list[ReservoirListItem]:
    return await service.list_reservoirs(
        kind=kind,
        dam_type=dam_type,
        regulation_type=regulation_type,
        river=river,
        region=region,
        has_real_3d_model=has_real_3d_model,
    )


@router.get("/{site_id}/summary", response_model=ReservoirSummaryOut, summary="获取单库汇总与最新状态")
async def get_reservoir_summary(
    site_id: str,
    service: ReservoirService = Depends(get_reservoir_service),
) -> ReservoirSummaryOut:
    return await service.get_summary(site_id)


@router.get("/{site_id}/hav", response_model=HavCurveResponse, summary="获取水位-面积-库容（H-A-V）曲线")
async def get_reservoir_hav(
    site_id: str,
    source_tag: str | None = Query(default=None, description="可选指定曲线版本标签"),
    service: ReservoirService = Depends(get_reservoir_service),
) -> HavCurveResponse:
    return await service.get_hav_curve(site_id, source_tag=source_tag)


@router.get(
    "/{site_id}/hav/interpolate",
    response_model=HavInterpolateOut,
    summary="按指定水位在线插值计算库容与水面面积",
)
async def interpolate_reservoir_hav(
    site_id: str,
    elevation_m: float = Query(..., description="目标库水位（m）"),
    service: ReservoirService = Depends(get_reservoir_service),
) -> HavInterpolateOut:
    return await service.interpolate_hav(site_id, elevation_m=elevation_m)
