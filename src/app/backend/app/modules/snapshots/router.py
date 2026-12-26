from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.snapshots.schemas import SnapshotCreateIn, SnapshotOut
from app.modules.snapshots.service import SnapshotService

router = APIRouter(prefix="/snapshots", tags=["snapshots"])


def get_snapshot_service(db: AsyncSession = Depends(get_db)) -> SnapshotService:
    return SnapshotService(db)


@router.get(
    "/reservoirs/{site_id}",
    response_model=list[SnapshotOut],
    summary="获取指定水库已保存的三维仿真快照列表",
)
async def list_site_snapshots(
    site_id: str,
    service: SnapshotService = Depends(get_snapshot_service),
) -> list[SnapshotOut]:
    return await service.list_snapshots(site_id)


@router.post(
    "/reservoirs/{site_id}",
    response_model=SnapshotOut,
    status_code=status.HTTP_201_CREATED,
    summary="创建并持久化一条三维仿真场景快照",
)
async def create_site_snapshot(
    site_id: str,
    payload: SnapshotCreateIn,
    service: SnapshotService = Depends(get_snapshot_service),
) -> SnapshotOut:
    return await service.create_snapshot(site_id, payload)


@router.delete(
    "/{snapshot_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除指定三维仿真快照",
)
async def delete_snapshot(
    snapshot_id: str,
    service: SnapshotService = Depends(get_snapshot_service),
) -> Response:
    await service.delete_snapshot(snapshot_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
