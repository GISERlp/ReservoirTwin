from collections import defaultdict
from datetime import date
from typing import TypedDict

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.watershed.repository import WatershedRepository
from app.modules.watershed.schemas import (
    ControlStationOut,
    FlowZoneSummaryOut,
    WatershedDailyPointOut,
    WatershedDailySeriesOut,
    WatershedSubbasinOut,
    WatershedSummaryOut,
)


class StationMeta(TypedDict):
    station_id: str
    name: str
    role: str
    lon: float
    lat: float


STAGE_LABELS: dict[str, str] = {
    "pre_impoundment": "蓄水前天然河道期",
    "impoundment_before_generation": "初期下闸蓄水期",
    "partial_operation": "首批机组投产期",
    "full_operation": "全面投产运行期",
}

SITE_CONTROL_STATIONS: dict[str, list[StationMeta]] = {
    "maerdang": [
        {
            "station_id": "station_maqu",
            "name": "上游玛曲水文站",
            "role": "upstream_boundary",
            "lon": 102.085,
            "lat": 33.96,
        },
        {
            "station_id": "station_maerdang",
            "name": "玛尔挡水电站大坝",
            "role": "reservoir_dam",
            "lon": 100.69961,
            "lat": 34.67117,
        },
        {
            "station_id": "station_jungong",
            "name": "下游军功水文站",
            "role": "downstream_control",
            "lon": 100.65468,
            "lat": 34.68615,
        },
    ],
}


class WatershedService:
    def __init__(self, db: AsyncSession) -> None:
        self.repo = WatershedRepository(db)

    async def get_summary(self, site_id: str) -> WatershedSummaryOut:
        subbasins = await self.repo.list_subbasins(site_id)
        stats = await self.repo.get_daily_stats(site_id)
        total_days = int(stats["count"])

        if not subbasins and total_days == 0:
            return WatershedSummaryOut(site_id=site_id, has_watershed_chain=False)

        total_area = round(sum(s.area_km2 for s in subbasins), 2)
        total_q = sum((s.mean_q_lateral_m3s or 0.0) for s in subbasins)

        zone_agg: dict[str, dict[str, float | int | str]] = defaultdict(
            lambda: {"label": "", "count": 0, "area": 0.0, "q": 0.0}
        )
        for sb in subbasins:
            if sb.dominant_zone == "unknown":
                continue
            z = zone_agg[sb.dominant_zone]
            z["label"] = sb.dominant_zone_label
            z["count"] = int(z["count"]) + 1
            z["area"] = float(z["area"]) + sb.area_km2
            z["q"] = float(z["q"]) + (sb.mean_q_lateral_m3s or 0.0)

        flow_zones = [
            FlowZoneSummaryOut(
                zone_name=k,
                zone_label=str(v["label"]),
                subbasin_count=int(v["count"]),
                area_km2=round(float(v["area"]), 2),
                mean_q_m3s=round(float(v["q"]), 2),
                share_percent=round(float(v["q"]) / total_q * 100.0, 2) if total_q > 0 else 0.0,
            )
            for k, v in sorted(zone_agg.items(), key=lambda item: float(item[1]["q"]), reverse=True)
        ]

        up_val, up_dt = await self.repo.get_latest_observed(site_id, "upstream")
        down_val, down_dt = await self.repo.get_latest_observed(site_id, "downstream")

        stations: list[ControlStationOut] = []
        for meta in SITE_CONTROL_STATIONS.get(site_id, []):
            role = meta["role"]
            latest_val = (
                up_val
                if role == "upstream_boundary"
                else (down_val if role == "downstream_control" else None)
            )
            latest_dt = (
                up_dt
                if role == "upstream_boundary"
                else (down_dt if role == "downstream_control" else None)
            )
            obs_days = (
                stats["up_obs_days"]
                if role == "upstream_boundary"
                else (stats["down_obs_days"] if role == "downstream_control" else 0)
            )
            stations.append(
                ControlStationOut(
                    station_id=meta["station_id"],
                    name=meta["name"],
                    role=role,
                    lon=meta["lon"],
                    lat=meta["lat"],
                    latest_obs_m3s=round(latest_val, 1) if latest_val is not None else None,
                    latest_obs_date=latest_dt,
                    obs_days=obs_days,
                )
            )

        top_subs = sorted(subbasins, key=lambda x: x.contribution_percent, reverse=True)[:8]

        zone_name = (
            "玛曲—玛尔挡—军功控制区间"
            if site_id == "maerdang"
            else f"{site_id} 流域产汇流区间"
        )
        mean_precip = stats["mean_precip"]
        mean_snowmelt = stats["mean_snowmelt"]
        mean_up = stats["mean_up"]
        mean_lat = stats["mean_lat"]
        mean_down = stats["mean_down"]

        return WatershedSummaryOut(
            site_id=site_id,
            has_watershed_chain=True,
            control_zone_name=zone_name,
            total_area_km2=total_area,
            subbasin_count=len(subbasins),
            total_days=total_days,
            start_date=stats["start_date"],  # type: ignore[arg-type]
            end_date=stats["end_date"],  # type: ignore[arg-type]
            upstream_station_name="上游玛曲水文站" if site_id == "maerdang" else None,
            downstream_station_name="下游军功水文站" if site_id == "maerdang" else None,
            mean_precip_mmday=round(float(mean_precip), 3) if mean_precip is not None else None,
            mean_snowmelt_mmday=(
                round(float(mean_snowmelt), 3) if mean_snowmelt is not None else None
            ),
            mean_upstream_obs_m3s=round(float(mean_up), 1) if mean_up is not None else None,
            mean_lateral_to_reservoir_m3s=(
                round(float(mean_lat), 1) if mean_lat is not None else None
            ),
            mean_downstream_obs_m3s=round(float(mean_down), 1) if mean_down is not None else None,
            stations=stations,
            flow_zones=flow_zones,
            top_subbasins=[WatershedSubbasinOut.model_validate(s) for s in top_subs],
        )

    async def list_subbasins(self, site_id: str) -> list[WatershedSubbasinOut]:
        rows = await self.repo.list_subbasins(site_id)
        return [WatershedSubbasinOut.model_validate(r) for r in rows]

    async def list_daily(
        self,
        site_id: str,
        start_date: date | None = None,
        end_date: date | None = None,
        include_subbasins: bool = False,
        stride: int = 1,
    ) -> WatershedDailySeriesOut:
        if start_date and end_date and start_date > end_date:
            raise HTTPException(status_code=422, detail="start_date 不能晚于 end_date")
        rows = await self.repo.list_daily(site_id, start_date=start_date, end_date=end_date)
        if stride > 1 and rows:
            sampled = rows[::stride]
            if sampled[-1].obs_date != rows[-1].obs_date:
                sampled.append(rows[-1])
            rows = sampled

        points = [
            WatershedDailyPointOut(
                obs_date=r.obs_date,
                stage_name=r.stage_name,
                stage_label=STAGE_LABELS.get(r.stage_name or ""),
                precip_mmday=r.precip_mmday,
                tmean_c=r.tmean_c,
                pet_mmday=r.pet_mmday,
                aet_mmday=r.aet_mmday,
                rainfall_mmday=r.rainfall_mmday,
                snowfall_mmday=r.snowfall_mmday,
                snowmelt_mmday=r.snowmelt_mmday,
                snow_storage_mm=r.snow_storage_mm,
                soil_storage_mm=r.soil_storage_mm,
                runoff_depth_mmday=r.runoff_depth_mmday,
                upstream_obs_m3s=r.upstream_obs_m3s,
                downstream_obs_m3s=r.downstream_obs_m3s,
                lateral_total_m3s=r.lateral_total_m3s,
                lateral_to_reservoir_m3s=r.lateral_to_reservoir_m3s,
                lateral_upstream_path_m3s=r.lateral_upstream_path_m3s,
                lateral_direct_m3s=r.lateral_direct_m3s,
                lateral_downstream_m3s=r.lateral_downstream_m3s,
                flow_zones_json=r.flow_zones_json,
                subbasin_q_json=r.subbasin_q_json if include_subbasins else None,
            )
            for r in rows
        ]
        return WatershedDailySeriesOut(
            site_id=site_id,
            count=len(points),
            start_date=points[0].obs_date if points else None,
            end_date=points[-1].obs_date if points else None,
            points=points,
        )

    async def get_day_snapshot(self, site_id: str, obs_date: date) -> WatershedDailyPointOut:
        r = await self.repo.get_day(site_id, obs_date)
        if r is None:
            raise HTTPException(status_code=404, detail=f"未找到 {site_id} 在 {obs_date} 的流域产汇流记录")
        return WatershedDailyPointOut(
            obs_date=r.obs_date,
            stage_name=r.stage_name,
            stage_label=STAGE_LABELS.get(r.stage_name or ""),
            precip_mmday=r.precip_mmday,
            tmean_c=r.tmean_c,
            pet_mmday=r.pet_mmday,
            aet_mmday=r.aet_mmday,
            rainfall_mmday=r.rainfall_mmday,
            snowfall_mmday=r.snowfall_mmday,
            snowmelt_mmday=r.snowmelt_mmday,
            snow_storage_mm=r.snow_storage_mm,
            soil_storage_mm=r.soil_storage_mm,
            runoff_depth_mmday=r.runoff_depth_mmday,
            upstream_obs_m3s=r.upstream_obs_m3s,
            downstream_obs_m3s=r.downstream_obs_m3s,
            lateral_total_m3s=r.lateral_total_m3s,
            lateral_to_reservoir_m3s=r.lateral_to_reservoir_m3s,
            lateral_upstream_path_m3s=r.lateral_upstream_path_m3s,
            lateral_direct_m3s=r.lateral_direct_m3s,
            lateral_downstream_m3s=r.lateral_downstream_m3s,
            flow_zones_json=r.flow_zones_json,
            subbasin_q_json=r.subbasin_q_json,
        )
