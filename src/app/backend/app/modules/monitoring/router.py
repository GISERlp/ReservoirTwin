from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.monitoring.schemas import MonitoringChannelLatestOut, MonitoringSeriesOut
from app.modules.monitoring.service import MonitoringService

router = APIRouter(prefix="/monitoring", tags=["monitoring"])


def get_monitoring_service(db: AsyncSession = Depends(get_db)) -> MonitoringService:
    return MonitoringService(db)


@router.get(
    "/reservoirs/{site_id}/channels",
    response_model=list[MonitoringChannelLatestOut],
    summary="获取水库各监测通道最新值与数据质量标记",
)
async def list_monitoring_channels(
    site_id: str,
    service: MonitoringService = Depends(get_monitoring_service),
) -> list[MonitoringChannelLatestOut]:
    return await service.list_channels(site_id)


@router.get(
    "/reservoirs/{site_id}/series",
    response_model=MonitoringSeriesOut,
    summary="查询单监测通道的实测/率定时序记录",
)
async def get_monitoring_series(
    site_id: str,
    channel_code: str = Query(..., description="监测通道编码（如 level_obs, jungong_q_obs）"),
    start_date: date | None = Query(default=None, description="开始日期"),
    end_date: date | None = Query(default=None, description="结束日期"),
    service: MonitoringService = Depends(get_monitoring_service),
) -> MonitoringSeriesOut:
    return await service.get_series(
        site_id=site_id,
        channel_code=channel_code,
        start_date=start_date,
        end_date=end_date,
    )
