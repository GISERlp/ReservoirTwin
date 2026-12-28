from bisect import bisect_right

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.modules.reservoirs.repository import ReservoirRepository
from app.modules.reservoirs.schemas import (
    DefaultRunSummary,
    HavCurveResponse,
    HavInterpolateOut,
    HavPointOut,
    ReservoirListItem,
    ReservoirOut,
    ReservoirSummaryOut,
)
from app.modules.simulations.repository import SimulationRepository
from app.modules.snapshots.repository import SnapshotRepository
from app.shared.schemas import format_stage_label


def interpolate_hav_linear(
    elevations: list[float],
    areas: list[float],
    storages: list[float],
    target_elevation_m: float,
) -> tuple[float, bool, float, float]:
    """在单调水位-面积-库容曲线上进行分段线性插值；超界自动夹紧并标记。"""
    if not elevations:
        raise ValueError("Empty HAV curve")
    if target_elevation_m <= elevations[0]:
        return elevations[0], target_elevation_m < elevations[0], areas[0], storages[0]
    if target_elevation_m >= elevations[-1]:
        return (
            elevations[-1],
            target_elevation_m > elevations[-1],
            areas[-1],
            storages[-1],
        )

    idx = bisect_right(elevations, target_elevation_m)
    i0 = max(0, idx - 1)
    i1 = min(len(elevations) - 1, idx)
    h0, h1 = elevations[i0], elevations[i1]
    if h1 <= h0:
        return target_elevation_m, False, areas[i0], storages[i0]
    t = (target_elevation_m - h0) / (h1 - h0)
    area = areas[i0] + t * (areas[i1] - areas[i0])
    storage = storages[i0] + t * (storages[i1] - storages[i0])
    return target_elevation_m, False, area, storage


def interpolate_hav_by_storage(
    elevations: list[float],
    areas: list[float],
    storages: list[float],
    target_storage_mm3: float,
) -> tuple[float, float, float, bool]:
    """在单调 H-A-V 曲线上按库容反查水位与水面面积：(storage_clamped, elevation_m, area_km2, is_clamped)。"""
    if not storages:
        raise ValueError("Empty HAV curve")
    if target_storage_mm3 <= storages[0]:
        return storages[0], elevations[0], areas[0], target_storage_mm3 < storages[0]
    if target_storage_mm3 >= storages[-1]:
        return storages[-1], elevations[-1], areas[-1], target_storage_mm3 > storages[-1]

    idx = bisect_right(storages, target_storage_mm3)
    i0 = max(0, idx - 1)
    i1 = min(len(storages) - 1, idx)
    s0, s1 = storages[i0], storages[i1]
    if s1 <= s0:
        return target_storage_mm3, elevations[i0], areas[i0], False
    t = (target_storage_mm3 - s0) / (s1 - s0)
    elev = elevations[i0] + t * (elevations[i1] - elevations[i0])
    area = areas[i0] + t * (areas[i1] - areas[i0])
    return target_storage_mm3, elev, area, False


class ReservoirService:
    """水库台账、工程汇总与 H-A-V 曲线插值业务服务。"""

    def __init__(self, db: AsyncSession) -> None:
        self._repo = ReservoirRepository(db)
        self._sim_repo = SimulationRepository(db)
        self._snap_repo = SnapshotRepository(db)

    async def list_reservoirs(
        self,
        kind: str | None = None,
        dam_type: str | None = None,
        regulation_type: str | None = None,
        river: str | None = None,
        region: str | None = None,
        has_real_3d_model: bool | None = None,
    ) -> list[ReservoirListItem]:
        reservoirs = await self._repo.list_all(
            kind=kind,
            dam_type=dam_type,
            regulation_type=regulation_type,
            river=river,
            region=region,
            has_real_3d_model=has_real_3d_model,
        )
        hav_sites = await self._repo.get_hav_site_ids()
        default_runs = await self._sim_repo.get_default_run_map()

        items: list[ReservoirListItem] = []
        for res in reservoirs:
            default_run = default_runs.get(res.site_id)
            base = ReservoirOut.model_validate(res)
            items.append(
                ReservoirListItem(
                    **base.model_dump(),
                    has_simulation_data=default_run is not None,
                    has_hav_curve=res.site_id in hav_sites,
                    default_run_id=default_run.run_id if default_run else None,
                )
            )
        return items

    async def get_summary(self, site_id: str) -> ReservoirSummaryOut:
        reservoir = await self._repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")

        hav_points = await self._repo.get_hav_points(site_id)
        has_hav = len(hav_points) > 0
        default_run = await self._sim_repo.get_default_run_for_site(site_id)
        snapshot_count = await self._snap_repo.count_by_site(site_id)

        default_run_summary: DefaultRunSummary | None = None
        latest_obs_level: float | None = None
        latest_obs_date = None
        latest_sim_level: float | None = None
        latest_sim_date = None
        latest_inflow: float | None = None
        latest_outflow: float | None = None
        latest_storage: float | None = None
        latest_area: float | None = None
        latest_stage_name: str | None = None

        if default_run is not None:
            overall = default_run.metrics_json.get("overall", default_run.metrics_json)
            default_run_summary = DefaultRunSummary(
                run_id=default_run.run_id,
                model_code=default_run.model_code,
                display_name=default_run.display_name,
                start_date=default_run.start_date,
                end_date=default_run.end_date,
                total_days=default_run.total_days,
                obs_level_days=default_run.obs_level_days,
                overall_metrics=overall if isinstance(overall, dict) else {},
            )

            latest_row = await self._sim_repo.get_latest_point(default_run.run_id)
            if latest_row is not None:
                latest_sim_level = latest_row.level_sim_m
                latest_sim_date = latest_row.obs_date
                latest_inflow = latest_row.inflow_eff_m3s or latest_row.inflow_pre_m3s
                latest_outflow = latest_row.outflow_total_m3s
                latest_storage = latest_row.storage_mm3
                latest_area = latest_row.area_km2
                latest_stage_name = latest_row.stage_name

                if latest_area is None and has_hav and latest_sim_level is not None:
                    _, _, area_interp, _ = interpolate_hav_linear(
                        [p.elevation_m for p in hav_points],
                        [p.area_km2 for p in hav_points],
                        [p.storage_mm3 for p in hav_points],
                        latest_sim_level,
                    )
                    latest_area = round(area_interp, 4)

            latest_obs_row = await self._sim_repo.get_latest_observed_level_point(
                default_run.run_id
            )
            if latest_obs_row is not None:
                latest_obs_level = latest_obs_row.level_obs_m
                latest_obs_date = latest_obs_row.obs_date

        return ReservoirSummaryOut(
            reservoir=ReservoirOut.model_validate(reservoir),
            has_simulation_data=default_run is not None,
            has_hav_curve=has_hav,
            default_run=default_run_summary,
            latest_observed_level_m=latest_obs_level,
            latest_observed_level_date=latest_obs_date,
            latest_simulated_level_m=latest_sim_level,
            latest_simulated_date=latest_sim_date,
            latest_inflow_m3s=latest_inflow,
            latest_outflow_m3s=latest_outflow,
            latest_storage_mm3=latest_storage,
            latest_area_km2=latest_area,
            latest_stage_name=latest_stage_name,
            latest_stage_label=format_stage_label(latest_stage_name),
            snapshot_count=snapshot_count,
        )

    async def get_hav_curve(
        self,
        site_id: str,
        source_tag: str | None = None,
    ) -> HavCurveResponse:
        reservoir = await self._repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")

        points = await self._repo.get_hav_points(site_id, source_tag=source_tag)
        if not points:
            return HavCurveResponse(site_id=site_id, source_tag=None, point_count=0, points=[])

        return HavCurveResponse(
            site_id=site_id,
            source_tag=points[0].source_tag,
            point_count=len(points),
            min_elevation_m=points[0].elevation_m,
            max_elevation_m=points[-1].elevation_m,
            points=[HavPointOut.model_validate(p) for p in points],
        )

    async def interpolate_hav(
        self,
        site_id: str,
        elevation_m: float,
    ) -> HavInterpolateOut:
        reservoir = await self._repo.get_by_id(site_id)
        if reservoir is None:
            raise NotFoundError("RESERVOIR_NOT_FOUND", f"未找到水库：{site_id}")

        points = await self._repo.get_hav_points(site_id)
        if not points:
            raise NotFoundError("HAV_CURVE_NOT_FOUND", f"水库 {site_id} 尚未导入 H-A-V 库容曲线")

        clamped_h, is_clamped, area_km2, storage_mm3 = interpolate_hav_linear(
            [p.elevation_m for p in points],
            [p.area_km2 for p in points],
            [p.storage_mm3 for p in points],
            elevation_m,
        )

        fill_ratio_pct: float | None = None
        if (
            reservoir.dead_storage_mm3 is not None
            and reservoir.total_storage_mm3 is not None
            and reservoir.total_storage_mm3 > reservoir.dead_storage_mm3
        ):
            usable = reservoir.total_storage_mm3 - reservoir.dead_storage_mm3
            ratio = (storage_mm3 - reservoir.dead_storage_mm3) / usable * 100.0
            fill_ratio_pct = round(max(0.0, min(100.0, ratio)), 2)

        return HavInterpolateOut(
            site_id=site_id,
            source_tag=points[0].source_tag,
            requested_elevation_m=round(elevation_m, 3),
            clamped_elevation_m=round(clamped_h, 3),
            is_clamped=is_clamped,
            area_km2=round(area_km2, 4),
            storage_mm3=round(storage_mm3, 3),
            fill_ratio_pct=fill_ratio_pct,
        )
