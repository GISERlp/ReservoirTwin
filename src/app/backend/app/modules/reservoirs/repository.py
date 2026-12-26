from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.reservoirs.models import Reservoir, ReservoirHavCurve


class ReservoirRepository:
    """水库台账与 H-A-V 曲线的数据访问层。"""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_all(
        self,
        kind: str | None = None,
        dam_type: str | None = None,
        regulation_type: str | None = None,
        river: str | None = None,
        region: str | None = None,
        has_real_3d_model: bool | None = None,
    ) -> list[Reservoir]:
        stmt = select(Reservoir)
        if kind:
            stmt = stmt.where(Reservoir.kind == kind)
        if dam_type:
            stmt = stmt.where(Reservoir.dam_type == dam_type)
        if regulation_type:
            stmt = stmt.where(Reservoir.regulation_type == regulation_type)
        if river:
            stmt = stmt.where(Reservoir.river == river)
        if region:
            stmt = stmt.where(Reservoir.region == region)
        if has_real_3d_model is not None:
            stmt = stmt.where(Reservoir.has_real_3d_model == has_real_3d_model)
        stmt = stmt.order_by(
            Reservoir.has_real_3d_model.desc(),
            Reservoir.site_id.asc(),
        )
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def get_by_id(self, site_id: str) -> Reservoir | None:
        return await self._db.get(Reservoir, site_id)

    async def get_hav_site_ids(self) -> set[str]:
        stmt = select(ReservoirHavCurve.site_id).distinct()
        result = await self._db.execute(stmt)
        return set(result.scalars().all())

    async def get_hav_points(
        self,
        site_id: str,
        source_tag: str | None = None,
    ) -> list[ReservoirHavCurve]:
        target_tag = source_tag
        if target_tag is None:
            tag_stmt = (
                select(ReservoirHavCurve.source_tag)
                .where(ReservoirHavCurve.site_id == site_id)
                .order_by(ReservoirHavCurve.source_tag.asc())
                .limit(1)
            )
            tag_res = await self._db.execute(tag_stmt)
            target_tag = tag_res.scalar_one_or_none()
            if target_tag is None:
                return []

        stmt = (
            select(ReservoirHavCurve)
            .where(
                ReservoirHavCurve.site_id == site_id,
                ReservoirHavCurve.source_tag == target_tag,
            )
            .order_by(ReservoirHavCurve.elevation_m.asc())
        )
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def count_hav_points(self, site_id: str) -> int:
        stmt = select(func.count(ReservoirHavCurve.id)).where(
            ReservoirHavCurve.site_id == site_id
        )
        result = await self._db.execute(stmt)
        return int(result.scalar_one())
