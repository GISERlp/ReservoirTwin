from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.modules.reservoirs.repository import ReservoirRepository
from app.modules.simulations.repository import SimulationRepository
from app.modules.snapshots.models import SceneSnapshot
from app.modules.snapshots.repository import SnapshotRepository
from app.modules.snapshots.schemas import SnapshotCreateIn, SnapshotOut


class SnapshotService:
    """三维仿真快照的创建、查询与删除服务。"""

    def __init__(self, db: AsyncSession) -> None:
        self._repo = SnapshotRepository(db)
        self._reservoir_repo = ReservoirRepository(db)
        self._sim_repo = SimulationRepository(db)

    async def list_snapshots(self, site_id: str) -> list[SnapshotOut]:
        reservoir = await self._reservoir_repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")
        rows = await self._repo.list_by_site(site_id)
        return [SnapshotOut.model_validate(r) for r in rows]

    async def create_snapshot(
        self, site_id: str, payload: SnapshotCreateIn
    ) -> SnapshotOut:
        reservoir = await self._reservoir_repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")

        validated_run_id: str | None = None
        if payload.run_id:
            run = await self._sim_repo.get_run(payload.run_id)
            if run is None:
                raise NotFoundError(
                    "SIMULATION_RUN_NOT_FOUND", f"未找到关联模拟方案：{payload.run_id}"
                )
            validated_run_id = run.run_id

        stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
        short_uid = uuid4().hex[:4].upper()
        snapshot_id = f"SNAP-{site_id[:8].upper()}-{stamp}-{short_uid}"
        title = (
            payload.title.strip()
            if payload.title and payload.title.strip()
            else f"{reservoir.name} 仿真快照 {payload.water_level_m:.1f}m"
        )

        entity = SceneSnapshot(
            snapshot_id=snapshot_id,
            site_id=site_id,
            title=title,
            run_id=validated_run_id,
            sim_date=payload.sim_date,
            water_level_m=round(payload.water_level_m, 3),
            gate_states_json=list(payload.gate_states),
            weather=payload.weather,
            water_mode=payload.water_mode,
            camera_view=payload.camera_view,
            note=payload.note,
        )
        created = await self._repo.create(entity)
        return SnapshotOut.model_validate(created)

    async def delete_snapshot(self, snapshot_id: str) -> None:
        entity = await self._repo.get_by_id(snapshot_id)
        if entity is None:
            raise NotFoundError("SNAPSHOT_NOT_FOUND", f"未找到快照：{snapshot_id}")
        await self._repo.delete(entity)
