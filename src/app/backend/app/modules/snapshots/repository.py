from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.snapshots.models import SceneSnapshot


class SnapshotRepository:
    """三维仿真场景快照数据访问层。"""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_by_site(self, site_id: str, limit: int = 50) -> list[SceneSnapshot]:
        stmt = (
            select(SceneSnapshot)
            .where(SceneSnapshot.site_id == site_id)
            .order_by(SceneSnapshot.created_at.desc())
            .limit(limit)
        )
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def count_by_site(self, site_id: str) -> int:
        stmt = select(func.count(SceneSnapshot.snapshot_id)).where(
            SceneSnapshot.site_id == site_id
        )
        result = await self._db.execute(stmt)
        return int(result.scalar_one())

    async def get_by_id(self, snapshot_id: str) -> SceneSnapshot | None:
        return await self._db.get(SceneSnapshot, snapshot_id)

    async def create(self, entity: SceneSnapshot) -> SceneSnapshot:
        self._db.add(entity)
        await self._db.commit()
        await self._db.refresh(entity)
        return entity

    async def delete(self, entity: SceneSnapshot) -> None:
        await self._db.delete(entity)
        await self._db.commit()
