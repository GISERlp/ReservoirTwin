from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.watershed.schemas import (
    WatershedDailyPointOut,
    WatershedDailySeriesOut,
    WatershedSubbasinOut,
    WatershedSummaryOut,
)
from app.modules.watershed.service import WatershedService

router = APIRouter(prefix="/watershed", tags=["watershed"])


def get_watershed_service(db: AsyncSession = Depends(get_db)) -> WatershedService:
    return WatershedService(db)


@router.get(
    "/reservoirs/{site_id}/summary",
    response_model=WatershedSummaryOut,
    summary="获取流域全链条（上游来水 -> 子流域产汇流 -> 水库 -> 下游断面）汇总",
)
async def get_watershed_summary(
    site_id: str,
    service: WatershedService = Depends(get_watershed_service),
) -> WatershedSummaryOut:
    return await service.get_summary(site_id)


@router.get(
    "/reservoirs/{site_id}/subbasins",
    response_model=list[WatershedSubbasinOut],
    summary="获取控制区间全部子流域静态与多年均值产汇流列表",
)
async def list_watershed_subbasins(
    site_id: str,
    service: WatershedService = Depends(get_watershed_service),
) -> list[WatershedSubbasinOut]:
    return await service.list_subbasins(site_id)


@router.get(
    "/reservoirs/{site_id}/daily",
    response_model=WatershedDailySeriesOut,
    summary="获取日尺度 ERA5 降水/融雪/积雪与区间产汇流过程线",
)
async def list_watershed_daily(
    site_id: str,
    start_date: date | None = Query(default=None, description="开始日期"),
    end_date: date | None = Query(default=None, description="结束日期"),
    include_subbasins: bool = Query(default=False, description="是否附带每日 34 子流域产流字典"),
    stride: int = Query(default=1, ge=1, le=30, description="抽稀步长（天）"),
    service: WatershedService = Depends(get_watershed_service),
) -> WatershedDailySeriesOut:
    return await service.list_daily(
        site_id=site_id,
        start_date=start_date,
        end_date=end_date,
        include_subbasins=include_subbasins,
        stride=stride,
    )


@router.get(
    "/reservoirs/{site_id}/daily/{obs_date}",
    response_model=WatershedDailyPointOut,
    summary="获取单日 34 子流域产流快照与全链条水量平衡",
)
async def get_watershed_day(
    site_id: str,
    obs_date: date,
    service: WatershedService = Depends(get_watershed_service),
) -> WatershedDailyPointOut:
    return await service.get_day_snapshot(site_id, obs_date)
