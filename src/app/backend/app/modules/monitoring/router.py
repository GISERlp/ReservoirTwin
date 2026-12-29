from datetime import date

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.monitoring.schemas import (
    MonitoringChannelLatestOut,
    MonitoringIngestOut,
    MonitoringIngestRequest,
    MonitoringSeriesOut,
)
from app.modules.monitoring.service import MonitoringService

router = APIRouter(prefix="/monitoring", tags=["monitoring"])


def get_monitoring_service(db: AsyncSession = Depends(get_db)) -> MonitoringService:
    return MonitoringService(db)


@router.get(
    "/reservoirs/{site_id}/channels",
    response_model=list[MonitoringChannelLatestOut],
    summary="获取水库各监测通道最新值、今日新鲜度判定与在线/离线状态",
)
async def list_monitoring_channels(
    site_id: str,
    include_non_observed: bool = Query(
        default=False,
        description="默认仅返回真实观测（observed/satellite）；设 true 可附带再分析/模拟通道",
    ),
    service: MonitoringService = Depends(get_monitoring_service),
) -> list[MonitoringChannelLatestOut]:
    return await service.list_channels(site_id, include_non_observed=include_non_observed)


@router.post(
    "/ingest",
    response_model=MonitoringIngestOut,
    status_code=status.HTTP_201_CREATED,
    summary="实时/批量写入监测观测数据（幂等 Upsert，更新至今日自动转实时在线）",
)
async def ingest_monitoring_observations(
    payload: MonitoringIngestRequest,
    service: MonitoringService = Depends(get_monitoring_service),
) -> MonitoringIngestOut:
    return await service.ingest_observations(payload)


@router.get(
    "/reservoirs/{site_id}/series",
    response_model=MonitoringSeriesOut,
    summary="查询单监测通道的历史/实时观测时序",
)
async def get_monitoring_series(
    site_id: str,
    channel_code: str = Query(..., description="监测通道编码（如 level_obs, maqu_q_obs, jungong_q_obs）"),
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
