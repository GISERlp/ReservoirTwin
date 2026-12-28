"""
ReservoirTwin 初始数据幂等入库脚本：
1. 从 `static-assets/basin-data/catalog.json` 与 9 座实景 `scene.meta.json` 同步 23 座水库台账；
2. 只读解析 `data/07_results.zip`（不修改原压缩包、不落地冗余临时文件），导入玛尔挡：
   - 静态特征库容与特征水位（25_mardang_reservoir_preinversion_dataset_2021_2026）
   - 归一化 H-A-V 水位-面积-库容曲线（167 点）
   - 3 套核心模拟方案（26F 默认、26C、26G）共 5,373 条日尺度过程线
   - 实测库水位（374 天）、军功断面实测流量（1,791 天）及 26F 率定出入库监测通道记录

运行方式（在 `src/app/backend/` 目录）：
    uv run python scripts/ingest_initial_data.py
"""

from __future__ import annotations

import csv
import io
import json
import math
import zipfile
from datetime import UTC, date, datetime, time
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.modules.monitoring.models import MonitoringObservation
from app.modules.reservoirs.models import Reservoir, ReservoirHavCurve
from app.modules.reservoirs.service import interpolate_hav_linear
from app.modules.simulations.models import SimulationDailySeries, SimulationRun
from app.modules.watershed.models import WatershedDailyProcess, WatershedSubbasin

REPO_ROOT = Path(__file__).resolve().parents[4]
CATALOG_PATH = REPO_ROOT / "src/app/frontend/static-assets/basin-data/catalog.json"
SCENES_ROOT = REPO_ROOT / "src/app/frontend/static-assets/scenes"
ARCHIVE_PATH = REPO_ROOT / "data/07_results.zip"

REAL_SITE_DEFAULTS: dict[str, dict[str, Any]] = {
    "jiudianxia": {
        "gate_count": 3,
        "dead_level_m": 2166.0,
        "normal_level_m": 2202.0,
        "dead_storage_mm3": 295.0,
        "total_storage_mm3": 943.0,
        "dam_type": "混凝土面板堆石坝",
        "regulation_type": "季调节",
    },
    "haidianxia": {
        "gate_count": 5,
        "dead_level_m": 1990.0,
        "normal_level_m": 2002.0,
        "dead_storage_mm3": None,
        "total_storage_mm3": None,
        "dam_type": "碾压混凝土重力坝",
        "regulation_type": "日调节",
    },
    "longyangxia": {
        "gate_count": 5,
        "dead_level_m": 2530.0,
        "normal_level_m": 2600.0,
        "dead_storage_mm3": 5343.0,
        "total_storage_mm3": 27400.0,
        "dam_type": "混凝土重力拱坝",
        "regulation_type": "多年调节",
    },
    "laxiwa": {
        "gate_count": 5,
        "dead_level_m": 2440.0,
        "normal_level_m": 2452.0,
        "dead_storage_mm3": None,
        "total_storage_mm3": 1079.0,
        "dam_type": "双曲拱坝",
        "regulation_type": "日调节",
    },
    "liujiaxia": {
        "gate_count": 5,
        "dead_level_m": 1694.0,
        "normal_level_m": 1735.0,
        "dead_storage_mm3": None,
        "total_storage_mm3": 5700.0,
        "dam_type": "混凝土重力坝",
        "regulation_type": "不完全年调节",
    },
    "gongboxia": {
        "gate_count": 2,
        "dead_level_m": 1998.0,
        "normal_level_m": 2005.0,
        "dead_storage_mm3": None,
        "total_storage_mm3": 620.0,
        "dam_type": "混凝土面板堆石坝",
        "regulation_type": "日调节",
    },
    "lijiaxia": {
        "gate_count": 4,
        "dead_level_m": 2163.0,
        "normal_level_m": 2180.0,
        "dead_storage_mm3": None,
        "total_storage_mm3": 1650.0,
        "dam_type": "双曲拱坝",
        "regulation_type": "日调节",
    },
    "shitouxia": {
        "gate_count": 3,
        "dead_level_m": 3066.0,
        "normal_level_m": 3086.0,
        "dead_storage_mm3": None,
        "total_storage_mm3": 976.0,
        "dam_type": "混凝土面板堆石坝",
        "regulation_type": "季调节",
    },
    "maerdang": {
        "gate_count": 3,
        "dead_level_m": 3240.0,
        "normal_level_m": 3275.0,
        "dead_storage_mm3": 693.6854,
        "total_storage_mm3": 1217.1183,
        "dam_type": "混凝土面板堆石坝",
        "regulation_type": "季调节",
    },
}


def _parse_float(raw: str | None) -> float | None:
    if raw is None:
        return None
    text = raw.strip()
    if not text:
        return None
    try:
        val = float(text)
    except ValueError:
        return None
    if not math.isfinite(val):
        return None
    return val


def _parse_int(raw: str | None) -> int | None:
    val = _parse_float(raw)
    if val is None:
        return None
    return int(round(val))


def _read_zip_csv(zf: zipfile.ZipFile, member: str) -> list[dict[str, str]]:
    raw = zf.read(member).decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(raw)))


def _read_zip_json(zf: zipfile.ZipFile, member: str) -> dict[str, Any]:
    return json.loads(zf.read(member).decode("utf-8-sig"))


def _chunked(rows: list[dict[str, Any]], size: int = 400) -> list[list[dict[str, Any]]]:
    return [rows[i : i + size] for i in range(0, len(rows), size)]


def ingest_reservoirs(session: Session, zf: zipfile.ZipFile | None) -> int:
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    facilities: list[dict[str, Any]] = catalog.get("facilities", [])

    # 读取玛尔挡静态特征水位/库容（若存在 07_results.zip）
    maerdang_static: dict[str, Any] = {}
    if zf is not None:
        static_member = (
            "07_results/25_mardang_reservoir_preinversion_dataset_2021_2026/"
            "tables/mardang_reservoir_static_used.csv"
        )
        if static_member in zf.namelist():
            rows = _read_zip_csv(zf, static_member)
            if rows:
                maerdang_static = rows[0]

    records: list[dict[str, Any]] = []
    for fac in facilities:
        site_id = str(fac["id"])
        meta_path = SCENES_ROOT / site_id / "scene.meta.json"
        scene_meta: dict[str, Any] = (
            json.loads(meta_path.read_text(encoding="utf-8"))
            if meta_path.is_file()
            else {}
        )
        defaults = REAL_SITE_DEFAULTS.get(site_id, {})
        has_real = meta_path.is_file()
        basin_ext = scene_meta.get("basinExtension") or {}
        has_basin = bool(basin_ext)

        elev = scene_meta.get("elevationsEgm2008M") or scene_meta.get("elevations") or {}
        crest = _parse_float(str(elev.get("dam_crest"))) if elev.get("dam_crest") is not None else None
        normal_lvl = (
            defaults.get("normal_level_m")
            if defaults.get("normal_level_m") is not None
            else (
                _parse_float(str(elev.get("normal_storage_level_engineering")))
                if elev.get("normal_storage_level_engineering") is not None
                else (
                    _parse_float(str(elev.get("display_pool_level")))
                    if elev.get("display_pool_level") is not None
                    else None
                )
            )
        )
        dead_lvl = defaults.get("dead_level_m")
        dead_storage_mm3: float | None = defaults.get("dead_storage_mm3")
        total_storage_mm3: float | None = defaults.get("total_storage_mm3")

        if site_id == "maerdang" and maerdang_static:
            dead_lvl = _parse_float(maerdang_static.get("H_dead_m")) or dead_lvl
            normal_lvl = _parse_float(maerdang_static.get("H_max_m")) or normal_lvl
            v_dead = _parse_float(maerdang_static.get("V_dead_m3"))
            v_max = _parse_float(maerdang_static.get("V_max_m3"))
            dead_storage_mm3 = round(v_dead / 1e6, 4) if v_dead is not None else None
            total_storage_mm3 = round(v_max / 1e6, 4) if v_max is not None else None

        meta_json: dict[str, Any] = {
            "source_id": fac.get("sourceId"),
            "catalog_note": fac.get("note"),
        }
        if basin_ext:
            meta_json["basin_area_km2"] = basin_ext.get("basinAreaKm2")
            meta_json["basin_span_m"] = basin_ext.get("basinSpanM")

        records.append(
            {
                "site_id": site_id,
                "name": str(fac["name"]),
                "river": fac.get("river"),
                "region": fac.get("region"),
                "kind": fac.get("kind"),
                "dam_type": defaults.get("dam_type"),
                "regulation_type": defaults.get("regulation_type"),
                "longitude": float(fac["longitude"]),
                "latitude": float(fac["latitude"]),
                "gdw_id": int(fac["gdwId"]) if fac.get("gdwId") is not None else None,
                "has_real_3d_model": has_real,
                "has_basin_extension": has_basin,
                "gate_count": int(defaults.get("gate_count", 0)),
                "dead_level_m": dead_lvl,
                "normal_level_m": normal_lvl,
                "flood_limit_level_m": None,
                "crest_elevation_m": crest,
                "dead_storage_mm3": dead_storage_mm3,
                "total_storage_mm3": total_storage_mm3,
                "metadata_json": meta_json,
            }
        )

    stmt = pg_insert(Reservoir).values(records)
    upsert_stmt = stmt.on_conflict_do_update(
        index_elements=[Reservoir.site_id],
        set_={
            "name": stmt.excluded.name,
            "river": stmt.excluded.river,
            "region": stmt.excluded.region,
            "kind": stmt.excluded.kind,
            "dam_type": stmt.excluded.dam_type,
            "regulation_type": stmt.excluded.regulation_type,
            "longitude": stmt.excluded.longitude,
            "latitude": stmt.excluded.latitude,
            "gdw_id": stmt.excluded.gdw_id,
            "has_real_3d_model": stmt.excluded.has_real_3d_model,
            "has_basin_extension": stmt.excluded.has_basin_extension,
            "gate_count": stmt.excluded.gate_count,
            "dead_level_m": stmt.excluded.dead_level_m,
            "normal_level_m": stmt.excluded.normal_level_m,
            "crest_elevation_m": stmt.excluded.crest_elevation_m,
            "dead_storage_mm3": stmt.excluded.dead_storage_mm3,
            "total_storage_mm3": stmt.excluded.total_storage_mm3,
            "metadata_json": stmt.excluded.metadata_json,
            "updated_at": func.now(),
        },
    )
    session.execute(upsert_stmt)
    return len(records)


def ingest_maerdang_hav(
    session: Session, zf: zipfile.ZipFile
) -> tuple[list[float], list[float], list[float]]:
    member = (
        "07_results/25_mardang_reservoir_preinversion_dataset_2021_2026/"
        "tables/mardang_hav_curve_used_normalized.csv"
    )
    rows = _read_zip_csv(zf, member)
    source_tag = "mardang_25_normalized_167pt"

    records: list[dict[str, Any]] = []
    elevs: list[float] = []
    areas: list[float] = []
    storages: list[float] = []

    for row in rows:
        h = _parse_float(row.get("water_level_m"))
        a = _parse_float(row.get("area_km2_monotonic")) or _parse_float(row.get("area_km2"))
        v_m3 = _parse_float(row.get("volume_m3_monotonic")) or _parse_float(row.get("volume_m3"))
        if h is None or a is None or v_m3 is None:
            continue
        s_mm3 = v_m3 / 1e6
        elevs.append(h)
        areas.append(a)
        storages.append(s_mm3)
        records.append(
            {
                "site_id": "maerdang",
                "source_tag": source_tag,
                "elevation_m": round(h, 4),
                "area_km2": round(a, 6),
                "storage_mm3": round(s_mm3, 6),
                "is_monotonic": True,
            }
        )

    stmt = pg_insert(ReservoirHavCurve).values(records)
    upsert = stmt.on_conflict_do_update(
        constraint="uq_hav_site_src_elev",
        set_={
            "area_km2": stmt.excluded.area_km2,
            "storage_mm3": stmt.excluded.storage_mm3,
            "is_monotonic": stmt.excluded.is_monotonic,
        },
    )
    session.execute(upsert)
    return elevs, areas, storages


BATHYMETRY_SUMMARY_PATH = REPO_ROOT / "reports/all-reservoirs-bathymetry-20261227/summary.json"

OTHER_8_HAV_SPEC: dict[str, tuple[str, float]] = {
    "longyangxia": ("bathymetry_tier2_3dlakes_hav", 2600.0),
    "laxiwa": ("bathymetry_tier1b_srtm2000_hav", 2458.0),
    "lijiaxia": ("bathymetry_tier2_3dlakes_hav", 2185.0),
    "gongboxia": ("bathymetry_tier1b_srtm2000_hav", 2009.0),
    "liujiaxia": ("bathymetry_tier2_3dlakes_hav", 1738.0),
    "shitouxia": ("bathymetry_tier1a_glo30_hav", 3090.0),
    "jiudianxia": ("bathymetry_tier1b_srtm2000_hav", 2206.0),
    "haidianxia": ("bathymetry_tier1b_srtm2000_hav", 2004.0),
}


def ingest_other_8_sites_hav(session: Session) -> dict[str, int]:
    """
    基于全 9 站已验收高密水下库盆（field-grid.json 真实底高程栅格 + summary.json 分级库容标定），
    为玛尔挡以外的其余 8 座实景站生成 1.0 m 等间距、严格单调递增的 H-A-V 曲线并入库，
    同时回填死库容/总库容（已登记的工程总库容保持原值，仅补全缺失字段）。
    """
    prov_by_site: dict[str, dict[str, Any]] = {}
    if BATHYMETRY_SUMMARY_PATH.is_file():
        for entry in json.loads(BATHYMETRY_SUMMARY_PATH.read_text(encoding="utf-8")):
            prov_by_site[str(entry["siteId"])] = entry.get("provenance") or {}

    counts: dict[str, int] = {}
    for site_id, (source_tag, max_slider_h) in OTHER_8_HAV_SPEC.items():
        fg_path = SCENES_ROOT / site_id / "field-grid.json"
        if not fg_path.is_file():
            continue

        fg = json.loads(fg_path.read_text(encoding="utf-8"))
        grid = fg["grid"]
        nx, ny = int(grid["nx"]), int(grid["ny"])
        dx = (float(grid["xMax"]) - float(grid["xMin"])) / max(1, nx - 1)
        dz = (float(grid["zMax"]) - float(grid["zMin"])) / max(1, ny - 1)
        cell_area_m2 = dx * dz
        valid_bed = [float(v) for v in grid["bedElevM"] if v is not None]
        if not valid_bed:
            continue

        h_norm = float(fg["normalPoolLevelM"])
        h_min = float(math.floor(min(valid_bed)))
        h_top = float(math.ceil(max(h_norm, max_slider_h)))

        # 用高密库盆（25–85 m）实测面积与体积做轻微比例标定，消除粗网格锯齿误差
        raw_area_norm = sum(1 for v in valid_bed if h_norm > v) * cell_area_m2 / 1e6
        raw_vol_norm = sum(max(0.0, h_norm - v) for v in valid_bed) * cell_area_m2 / 1e6
        prov = prov_by_site.get(site_id, {})
        ref_area = float(prov.get("areaKm2") or raw_area_norm)
        ref_vol = float(prov.get("volumeMm3") or raw_vol_norm)
        area_scale = ref_area / raw_area_norm if raw_area_norm > 1e-6 else 1.0
        vol_scale = ref_vol / raw_vol_norm if raw_vol_norm > 1e-6 else 1.0

        # 从最低库底至正常蓄水位按 1.0 m 逐层积分；超出正常蓄水位至滑块上限按 dV = A*dH 平滑外推
        h_int_start = int(h_min)
        h_int_norm = int(math.floor(h_norm))
        h_int_top = int(h_top)

        elevs: list[float] = []
        areas: list[float] = []
        storages: list[float] = []

        prev_a = 0.0
        prev_v = 0.0
        for h_int in range(h_int_start, h_int_norm + 1):
            h = float(h_int)
            a_km2 = (sum(1 for v in valid_bed if h > v) * cell_area_m2 / 1e6) * area_scale
            v_mm3 = (sum(max(0.0, h - v) for v in valid_bed) * cell_area_m2 / 1e6) * vol_scale
            a_km2 = max(prev_a, a_km2)
            v_mm3 = max(prev_v, v_mm3)
            elevs.append(h)
            areas.append(a_km2)
            storages.append(v_mm3)
            prev_a, prev_v = a_km2, v_mm3

        # 精确补上 normalPoolLevelM 非整数点（如海甸峡 1998.5 m）
        if h_norm > float(h_int_norm) + 1e-4:
            a_km2 = max(prev_a, ref_area)
            v_mm3 = max(prev_v, ref_vol)
            elevs.append(round(h_norm, 2))
            areas.append(a_km2)
            storages.append(v_mm3)
            prev_a, prev_v = a_km2, v_mm3

        # 计算顶层坡面面积增长率（km²/m），用于正常蓄水位至校核/滑块上限间物理守恒积分
        if len(elevs) >= 6:
            da_dh = max(0.0, (areas[-1] - areas[-6]) / max(1.0, elevs[-1] - elevs[-6]))
            da_dh = min(da_dh, areas[-1] * 0.06)
        else:
            da_dh = areas[-1] * 0.015

        prev_h = elevs[-1]
        for h_int in range(h_int_norm + 1, h_int_top + 1):
            h = float(h_int)
            if h <= prev_h + 1e-4:
                continue
            dh = h - prev_h
            next_a = prev_a + da_dh * dh
            # 1 km² * 1 m = 1 Mm³（精确单位换算）
            next_v = prev_v + 0.5 * (prev_a + next_a) * dh
            elevs.append(h)
            areas.append(next_a)
            storages.append(next_v)
            prev_h, prev_a, prev_v = h, next_a, next_v

        records = [
            {
                "site_id": site_id,
                "source_tag": source_tag,
                "elevation_m": round(h, 4),
                "area_km2": round(a, 6),
                "storage_mm3": round(v, 6),
                "is_monotonic": True,
            }
            for h, a, v in zip(elevs, areas, storages)
        ]

        for chunk in _chunked(records, size=400):
            stmt = pg_insert(ReservoirHavCurve).values(chunk)
            upsert = stmt.on_conflict_do_update(
                constraint="uq_hav_site_src_elev",
                set_={
                    "area_km2": stmt.excluded.area_km2,
                    "storage_mm3": stmt.excluded.storage_mm3,
                    "is_monotonic": stmt.excluded.is_monotonic,
                },
            )
            session.execute(upsert)

        # 用真实 H-A-V 回填缺失的 dead_storage_mm3 / total_storage_mm3
        res_row = session.get(Reservoir, site_id)
        if res_row is not None:
            if res_row.dead_storage_mm3 is None and res_row.dead_level_m is not None:
                _, _, _, dead_s = interpolate_hav_linear(elevs, areas, storages, res_row.dead_level_m)
                res_row.dead_storage_mm3 = round(dead_s, 3)
            if res_row.total_storage_mm3 is None and res_row.normal_level_m is not None:
                _, _, _, norm_s = interpolate_hav_linear(elevs, areas, storages, res_row.normal_level_m)
                res_row.total_storage_mm3 = round(norm_s, 3)

        counts[site_id] = len(records)

    return counts


def _parse_metrics_table(rows: list[dict[str, str]], key_col: str) -> dict[str, dict[str, Any]]:
    result: dict[str, dict[str, Any]] = {}
    for row in rows:
        key = row.get(key_col, "").strip()
        if not key:
            continue
        parsed: dict[str, Any] = {}
        for col, raw_val in row.items():
            if col == key_col:
                continue
            num = _parse_float(raw_val)
            parsed[col] = round(num, 6) if num is not None else (raw_val.strip() or None)
        result[key] = parsed
    return result


def _upsert_run_and_series(
    session: Session,
    run_payload: dict[str, Any],
    series_rows: list[dict[str, Any]],
) -> None:
    run_stmt = pg_insert(SimulationRun).values([run_payload])
    run_upsert = run_stmt.on_conflict_do_update(
        index_elements=[SimulationRun.run_id],
        set_={
            "display_name": run_stmt.excluded.display_name,
            "description": run_stmt.excluded.description,
            "source_archive": run_stmt.excluded.source_archive,
            "start_date": run_stmt.excluded.start_date,
            "end_date": run_stmt.excluded.end_date,
            "total_days": run_stmt.excluded.total_days,
            "obs_level_days": run_stmt.excluded.obs_level_days,
            "is_default": run_stmt.excluded.is_default,
            "metrics_json": run_stmt.excluded.metrics_json,
            "storage_bounds_json": run_stmt.excluded.storage_bounds_json,
        },
    )
    session.execute(run_upsert)

    for chunk in _chunked(series_rows, size=400):
        ser_stmt = pg_insert(SimulationDailySeries).values(chunk)
        ser_upsert = ser_stmt.on_conflict_do_update(
            constraint="uq_sim_daily_run_date",
            set_={
                "stage_name": ser_stmt.excluded.stage_name,
                "inflow_pre_m3s": ser_stmt.excluded.inflow_pre_m3s,
                "inflow_eff_m3s": ser_stmt.excluded.inflow_eff_m3s,
                "outflow_total_m3s": ser_stmt.excluded.outflow_total_m3s,
                "outflow_gate_m3s": ser_stmt.excluded.outflow_gate_m3s,
                "outflow_spill_m3s": ser_stmt.excluded.outflow_spill_m3s,
                "downstream_obs_m3s": ser_stmt.excluded.downstream_obs_m3s,
                "downstream_sim_m3s": ser_stmt.excluded.downstream_sim_m3s,
                "storage_mm3": ser_stmt.excluded.storage_mm3,
                "area_km2": ser_stmt.excluded.area_km2,
                "level_sim_m": ser_stmt.excluded.level_sim_m,
                "level_obs_m": ser_stmt.excluded.level_obs_m,
                "extra_json": ser_stmt.excluded.extra_json,
            },
        )
        session.execute(ser_upsert)


def ingest_maerdang_26f_or_26g(
    session: Session,
    zf: zipfile.ZipFile,
    version: str,
    folder: str,
    display_name: str,
    is_default: bool,
    hav_curve: tuple[list[float], list[float], list[float]],
) -> list[dict[str, Any]]:
    elevs, areas, storages = hav_curve
    summary = _read_zip_json(zf, f"07_results/{folder}/logs/mardang_{version}_summary.json")
    metrics_rows = _read_zip_csv(zf, f"07_results/{folder}/tables/mardang_{version}_metrics.csv")
    daily_rows = _read_zip_csv(zf, f"07_results/{folder}/tables/mardang_{version}_daily.csv")

    metrics_by_period = _parse_metrics_table(metrics_rows, key_col="period")
    storage_info = summary.get("storage") or {}
    storage_bounds = {
        "H_lower_m": storage_info.get("H_lower_m"),
        "H_upper_m": storage_info.get("H_upper_m"),
        "S_lower_mm3": round(float(storage_info["S_lower_m3"]) / 1e6, 4)
        if storage_info.get("S_lower_m3") is not None
        else None,
        "S_upper_mm3": round(float(storage_info["S_upper_m3"]) / 1e6, 4)
        if storage_info.get("S_upper_m3") is not None
        else None,
    }

    run_id = f"maerdang_{version.lower()}_2021_2026"
    series_rows: list[dict[str, Any]] = []
    obs_level_days = 0

    for row in daily_rows:
        obs_d = date.fromisoformat(row["date"].strip())
        h_sim = _parse_float(row.get(f"H_{version}_m"))
        h_obs = _parse_float(row.get("H_obs_m"))
        if h_obs is not None:
            obs_level_days += 1

        area_km2: float | None = None
        if h_sim is not None and elevs:
            _, _, area_val, _ = interpolate_hav_linear(elevs, areas, storages, h_sim)
            area_km2 = round(area_val, 4)

        extra = {
            "Qmin_m3s": _parse_float(row.get(f"Qmin_{version}_m3s")),
            "rpass": _parse_float(row.get(f"rpass_{version}")),
            "Starget_Mm3": _parse_float(row.get(f"Starget_{version}_Mm3")),
            "Cgate_m3s": _parse_float(row.get(f"Cgate_{version}_m3s")),
            "Hspill_m": _parse_float(row.get(f"Hspill_{version}_m")),
            "Cspill_m3s": _parse_float(row.get(f"Cspill_{version}_m3s")),
            "tau_m": _parse_float(row.get(f"tau_{version}_m")),
            "eta": _parse_float(row.get(f"eta_{version}")),
            "alpha_route": _parse_float(row.get(f"alpha_route_{version}")),
            "Q_downstream_m3s": _parse_float(row.get("Q_downstream_m3s")),
            "Q_routed_m3s": _parse_float(row.get(f"Q_res_out_routed_{version}_m3s")),
        }

        series_rows.append(
            {
                "run_id": run_id,
                "obs_date": obs_d,
                "stage_name": (row.get("stage_name") or "").strip() or None,
                "inflow_pre_m3s": _parse_float(row.get("I_pre_m3s")),
                "inflow_eff_m3s": _parse_float(row.get("I_eff_m3s")),
                "outflow_total_m3s": _parse_float(row.get(f"Q_res_out_{version}_m3s")),
                "outflow_gate_m3s": _parse_float(row.get(f"Q_gate_component_{version}_m3s")),
                "outflow_spill_m3s": _parse_float(row.get(f"Q_spill_component_{version}_m3s")),
                "downstream_obs_m3s": _parse_float(row.get("Q_jungong_obs_m3s")),
                "downstream_sim_m3s": _parse_float(row.get(f"Q_jungong_sim_{version}_m3s")),
                "storage_mm3": _parse_float(row.get(f"S_{version}_Mm3")),
                "area_km2": area_km2,
                "level_sim_m": h_sim,
                "level_obs_m": h_obs,
                "extra_json": extra,
            }
        )

    run_payload = {
        "run_id": run_id,
        "site_id": "maerdang",
        "model_code": version,
        "display_name": display_name,
        "description": summary.get("concept"),
        "source_archive": "data/07_results.zip",
        "start_date": series_rows[0]["obs_date"],
        "end_date": series_rows[-1]["obs_date"],
        "total_days": len(series_rows),
        "obs_level_days": obs_level_days,
        "is_default": is_default,
        "metrics_json": metrics_by_period,
        "storage_bounds_json": storage_bounds,
    }
    _upsert_run_and_series(session, run_payload, series_rows)
    return series_rows


def ingest_maerdang_26c(session: Session, zf: zipfile.ZipFile) -> int:
    folder = "26C_mardang_release_function_jungong_waterlevel_supervised"
    summary = _read_zip_json(zf, f"07_results/{folder}/logs/summary.json")
    metrics_rows = _read_zip_csv(zf, f"07_results/{folder}/tables/mardang_26C_metrics.csv")
    period_rows = _read_zip_csv(zf, f"07_results/{folder}/tables/mardang_26C_period_metrics.csv")
    daily_rows = _read_zip_csv(
        zf,
        f"07_results/{folder}/tables/mardang_26C_jungong_waterlevel_supervised_daily_2021_2026.csv",
    )

    overall_raw = metrics_rows[0] if metrics_rows else {}
    overall_normalized = {
        "Q_NSE": _parse_float(overall_raw.get("NSE_flow")),
        "Q_KGE": _parse_float(overall_raw.get("KGE_flow")),
        "Q_RMSE_m3s": _parse_float(overall_raw.get("RMSE_flow")),
        "Q_MAE_m3s": _parse_float(overall_raw.get("MAE_flow")),
        "Q_PBIAS_percent": _parse_float(overall_raw.get("PBIAS_percent_flow")),
        "H_NSE": _parse_float(overall_raw.get("NSE_H")),
        "H_KGE": _parse_float(overall_raw.get("KGE_H")),
        "H_RMSE_m": _parse_float(overall_raw.get("RMSE_H")),
        "H_MAE_m": _parse_float(overall_raw.get("MAE_H")),
        "S_NSE": _parse_float(overall_raw.get("NSE_S_Mm3")),
        "H_obs_n": _parse_int(overall_raw.get("N_H")),
    }
    metrics_json: dict[str, Any] = {"overall": overall_normalized}
    for pr in period_rows:
        if pr.get("period_kind") == "fine" and pr.get("period_name"):
            metrics_json[pr["period_name"]] = {
                "Q_NSE": _parse_float(pr.get("NSE_flow")),
                "Q_KGE": _parse_float(pr.get("KGE_flow")),
                "Q_RMSE_m3s": _parse_float(pr.get("RMSE_flow")),
                "H_NSE": _parse_float(pr.get("NSE_H")),
                "H_RMSE_m": _parse_float(pr.get("RMSE_H")),
            }

    run_id = "maerdang_26c_2021_2026"
    series_rows: list[dict[str, Any]] = []
    obs_level_days = 0
    for row in daily_rows:
        obs_d = date.fromisoformat(row["date"].strip())
        h_obs = _parse_float(row.get("H_obs_m"))
        if h_obs is not None:
            obs_level_days += 1
        out_total = _parse_float(row.get("Q_res_out_model_gate_m3s"))
        series_rows.append(
            {
                "run_id": run_id,
                "obs_date": obs_d,
                "stage_name": (row.get("fine_period_name") or "").strip() or None,
                "inflow_pre_m3s": _parse_float(row.get("Q_res_in_pre_m3s")),
                "inflow_eff_m3s": _parse_float(row.get("Q_res_in_model_m3s")),
                "outflow_total_m3s": out_total,
                "outflow_gate_m3s": out_total,
                "outflow_spill_m3s": None,
                "downstream_obs_m3s": _parse_float(row.get("Q_jungong_obs_m3s")),
                "downstream_sim_m3s": _parse_float(row.get("Q_jungong_sim_m3s")),
                "storage_mm3": _parse_float(row.get("S_model_clipped_Mm3")),
                "area_km2": _parse_float(row.get("area_model_clipped_km2")),
                "level_sim_m": _parse_float(row.get("water_level_model_m")),
                "level_obs_m": h_obs,
                "extra_json": {
                    "Q_maqu_obs_m3s": _parse_float(row.get("Q_maqu_obs_m3s")),
                    "V_obs_Mm3_from_HAV": _parse_float(row.get("V_obs_Mm3_from_HAV")),
                    "H_model_residual_m": _parse_float(row.get("H_model_residual_m")),
                },
            }
        )

    run_payload = {
        "run_id": run_id,
        "site_id": "maerdang",
        "model_code": "26C",
        "display_name": "26C 军功流量与水位监督放流模型",
        "description": summary.get("core_principle"),
        "source_archive": "data/07_results.zip",
        "start_date": series_rows[0]["obs_date"],
        "end_date": series_rows[-1]["obs_date"],
        "total_days": len(series_rows),
        "obs_level_days": obs_level_days,
        "is_default": False,
        "metrics_json": metrics_json,
        "storage_bounds_json": {
            "H_lower_m": 3240.0,
            "H_upper_m": 3275.0,
            "S_lower_mm3": 693.6854,
            "S_upper_mm3": 1217.1183,
        },
    }
    _upsert_run_and_series(session, run_payload, series_rows)
    return len(series_rows)


def ingest_maerdang_monitoring(
    session: Session,
    series_26f: list[dict[str, Any]],
    maqu_obs_by_date: dict[date, float] | None = None,
) -> int:
    records: list[dict[str, Any]] = []
    for row in series_26f:
        obs_d = row["obs_date"]
        obs_dt = datetime.combine(obs_d, time(8, 0, tzinfo=UTC))

        if row["level_obs_m"] is not None:
            records.append(
                {
                    "site_id": "maerdang",
                    "channel_code": "level_obs",
                    "channel_name": "坝前库水位站",
                    "metric_unit": "m",
                    "observed_at": obs_dt,
                    "value": round(float(row["level_obs_m"]), 3),
                    "quality": "valid",
                    "source": "observed",
                    "note": "玛尔挡实测日水位（07_results 质控集）",
                }
            )
        if maqu_obs_by_date and obs_d in maqu_obs_by_date:
            records.append(
                {
                    "site_id": "maerdang",
                    "channel_code": "maqu_q_obs",
                    "channel_name": "上游玛曲水文站流量",
                    "metric_unit": "m³/s",
                    "observed_at": obs_dt,
                    "value": round(float(maqu_obs_by_date[obs_d]), 2),
                    "quality": "valid",
                    "source": "observed",
                    "note": "上游玛曲水文站实测日均径流（流域来水控制边界）",
                }
            )
        if row["downstream_obs_m3s"] is not None:
            records.append(
                {
                    "site_id": "maerdang",
                    "channel_code": "jungong_q_obs",
                    "channel_name": "下游军功水文站流量",
                    "metric_unit": "m³/s",
                    "observed_at": obs_dt,
                    "value": round(float(row["downstream_obs_m3s"]), 2),
                    "quality": "valid",
                    "source": "observed",
                    "note": "下游军功水文站实测日均径流",
                }
            )
        if row["inflow_eff_m3s"] is not None:
            records.append(
                {
                    "site_id": "maerdang",
                    "channel_code": "inflow_eff_sim",
                    "channel_name": "黄河上游入库流量",
                    "metric_unit": "m³/s",
                    "observed_at": obs_dt,
                    "value": round(float(row["inflow_eff_m3s"]), 2),
                    "quality": "valid",
                    "source": "simulated",
                    "note": "26F 可微水文模型率定入库径流",
                }
            )
        if row["outflow_total_m3s"] is not None:
            records.append(
                {
                    "site_id": "maerdang",
                    "channel_code": "outflow_total_sim",
                    "channel_name": "枢纽总出库流量",
                    "metric_unit": "m³/s",
                    "observed_at": obs_dt,
                    "value": round(float(row["outflow_total_m3s"]), 2),
                    "quality": "valid",
                    "source": "simulated",
                    "note": "26F 可微水库模型总出流（发电+泄洪）",
                }
            )

    for chunk in _chunked(records, size=500):
        stmt = pg_insert(MonitoringObservation).values(chunk)
        upsert = stmt.on_conflict_do_update(
            constraint="uq_mon_site_channel_time",
            set_={
                "channel_name": stmt.excluded.channel_name,
                "metric_unit": stmt.excluded.metric_unit,
                "value": stmt.excluded.value,
                "quality": stmt.excluded.quality,
                "source": stmt.excluded.source,
                "note": stmt.excluded.note,
            },
        )
        session.execute(upsert)
    return len(records)


ZONE_LABELS: dict[str, str] = {
    "maqu_main_before_conf": "玛曲来水汇流前",
    "natural_before_conf": "天然产流汇流前",
    "confluence": "玛曲与天然汇流区",
    "after_conf_to_reservoir": "汇流后入库段",
    "lateral_direct_to_reservoir": "库周侧向直入流",
    "reservoir_to_jungong": "坝址至军功区间",
    "unknown": "其他边界微区",
}


def ingest_maerdang_watershed_chain(
    session: Session, zf: zipfile.ZipFile
) -> tuple[int, int, dict[date, float]]:
    """
    从 07_results.zip 22/24/25 批结果导入玛尔挡全链条流域数据：
    - 34 个子流域多年均值与汇流分区权重
    - 1,977 天 ERA5 气象强迫 + HBV-Snow 融雪/积雪/土壤含水 + 6 汇流分区 + 34 子流域逐日产流
    - 上游玛曲水文站与下游军功水文站真实日观测流量（1,791 天，缺测严格留 NULL）
    """
    # 尝试读取已导出的 GeoJSON 质心，便于前端一键空间联动
    centroids: dict[str, tuple[float, float]] = {}
    geojson_path = SCENES_ROOT / "maerdang/watershed-chain.geojson"
    if geojson_path.is_file():
        gj = json.loads(geojson_path.read_text(encoding="utf-8"))
        for feat in gj.get("features", []):
            pr = feat.get("properties") or {}
            if pr.get("featureType") == "subbasin" and pr.get("subbasinId"):
                centroids[str(pr["subbasinId"])] = (
                    float(pr["centroidLon"]),
                    float(pr["centroidLat"]),
                )

    sub_rows = _read_zip_csv(
        zf,
        "07_results/24_hbv_snow_recent_2021_2026_flow_zone_aggregation/"
        "tables/hbv_snow_recent_subbasin_summary_2021_2026.csv",
    )
    weight_rows = {
        r["subbasin_id"].strip(): r
        for r in _read_zip_csv(
            zf,
            "07_results/22_mardang_flow_zone_weights_v2_projected/"
            "tables/subbasin_flow_zone_weights.csv",
        )
    }

    sub_records: list[dict[str, Any]] = []
    for idx, row in enumerate(sub_rows, start=1):
        sid = row["subbasin_id"].strip()
        wrow = weight_rows.get(sid, {})
        dom = (row.get("dominant_zone") or "unknown").strip()
        vol_m3 = _parse_float(row.get("volume_lateral_m3"))
        lon, lat = centroids.get(sid, (None, None))
        sub_records.append(
            {
                "site_id": "maerdang",
                "subbasin_id": sid,
                "sub_index": _parse_int(wrow.get("sub_idx")) or idx,
                "area_km2": round(_parse_float(row.get("area_km2")) or 0.0, 3),
                "dominant_zone": dom,
                "dominant_zone_label": ZONE_LABELS.get(dom, dom),
                "contribution_percent": round(_parse_float(row.get("contribution_percent")) or 0.0, 3),
                "mean_precip_mmday": _parse_float(row.get("mean_precip_mmday")),
                "mean_tmean_c": _parse_float(row.get("mean_tmean_C")),
                "mean_pet_mmday": _parse_float(row.get("mean_pet_mmday")),
                "mean_snowfall_mmday": _parse_float(row.get("mean_snowfall_mmday")),
                "mean_snowmelt_mmday": _parse_float(row.get("mean_snowmelt_mmday")),
                "mean_snow_storage_mm": _parse_float(row.get("mean_snow_storage_mm")),
                "mean_q_mmday": _parse_float(row.get("mean_q_mmday")),
                "mean_q_lateral_m3s": _parse_float(row.get("mean_q_lateral_m3s")),
                "volume_lateral_mm3": round(vol_m3 / 1e6, 3) if vol_m3 is not None else None,
                "centroid_lon": lon,
                "centroid_lat": lat,
                "weights_json": {
                    "w_to_reservoir_total": _parse_float(row.get("w_to_reservoir_total")),
                    "w_upstream_path_to_reservoir": _parse_float(row.get("w_upstream_path_to_reservoir")),
                    "w_lateral_direct_to_reservoir": _parse_float(row.get("w_lateral_direct_to_reservoir")),
                    "w_downstream_total": _parse_float(row.get("w_downstream_total")),
                },
            }
        )

    sub_stmt = pg_insert(WatershedSubbasin).values(sub_records)
    session.execute(
        sub_stmt.on_conflict_do_update(
            constraint="uq_ws_sub_site_subid",
            set_={
                "sub_index": sub_stmt.excluded.sub_index,
                "area_km2": sub_stmt.excluded.area_km2,
                "dominant_zone": sub_stmt.excluded.dominant_zone,
                "dominant_zone_label": sub_stmt.excluded.dominant_zone_label,
                "contribution_percent": sub_stmt.excluded.contribution_percent,
                "mean_precip_mmday": sub_stmt.excluded.mean_precip_mmday,
                "mean_tmean_c": sub_stmt.excluded.mean_tmean_c,
                "mean_pet_mmday": sub_stmt.excluded.mean_pet_mmday,
                "mean_snowfall_mmday": sub_stmt.excluded.mean_snowfall_mmday,
                "mean_snowmelt_mmday": sub_stmt.excluded.mean_snowmelt_mmday,
                "mean_snow_storage_mm": sub_stmt.excluded.mean_snow_storage_mm,
                "mean_q_mmday": sub_stmt.excluded.mean_q_mmday,
                "mean_q_lateral_m3s": sub_stmt.excluded.mean_q_lateral_m3s,
                "volume_lateral_mm3": sub_stmt.excluded.volume_lateral_mm3,
                "centroid_lon": sub_stmt.excluded.centroid_lon,
                "centroid_lat": sub_stmt.excluded.centroid_lat,
                "weights_json": sub_stmt.excluded.weights_json,
            },
        )
    )

    # 汇总 24 号 HBV-Snow 日过程 + 6 分区汇流 + 34 子流域逐日侧向入流 + 25 号玛曲/军功实测
    hbv_daily = _read_zip_csv(
        zf,
        "07_results/24_hbv_snow_recent_2021_2026_flow_zone_aggregation/"
        "tables/hbv_snow_recent_daily_summary_2021_2026.csv",
    )
    fz_by_date = {
        date.fromisoformat(r["date"].strip()): r
        for r in _read_zip_csv(
            zf,
            "07_results/24_hbv_snow_recent_2021_2026_flow_zone_aggregation/"
            "tables/flow_zone_lateral_inflow_2021_2026_with_mardang_periods.csv",
        )
    }
    sub_daily_by_date: dict[date, dict[str, float]] = {}
    for r in _read_zip_csv(
        zf,
        "07_results/24_hbv_snow_recent_2021_2026_flow_zone_aggregation/"
        "tables/subbasin_hbv_snow_lateral_inflow_2021_2026.csv",
    ):
        d = date.fromisoformat(r["date"].strip())
        q_map: dict[str, float] = {}
        for k, v in r.items():
            if k.endswith("_q_lateral_m3s"):
                sid = k.replace("_q_lateral_m3s", "")
                val = _parse_float(v)
                if val is not None:
                    q_map[sid] = round(val, 4)
        sub_daily_by_date[d] = q_map

    preinv_by_date = {
        date.fromisoformat(r["date"].strip()): r
        for r in _read_zip_csv(
            zf,
            "07_results/25_mardang_reservoir_preinversion_dataset_2021_2026/"
            "tables/mardang_reservoir_preinversion_daily_2021_2026.csv",
        )
    }

    maqu_obs_by_date: dict[date, float] = {}
    daily_records: list[dict[str, Any]] = []
    for row in hbv_daily:
        d = date.fromisoformat(row["date"].strip())
        fz = fz_by_date.get(d, {})
        pre = preinv_by_date.get(d, {})

        q_maqu = _parse_float(pre.get("Q_maqu_obs_m3s")) or _parse_float(fz.get("Q_up"))
        q_jungong = _parse_float(pre.get("Q_jungong_obs_m3s")) or _parse_float(fz.get("Q_down"))
        if q_maqu is not None:
            maqu_obs_by_date[d] = q_maqu

        flow_zones = {
            "maqu_main_before_conf": _parse_float(fz.get("Q_maqu_main_before_conf_local_m3s")),
            "natural_before_conf": _parse_float(fz.get("Q_natural_before_conf_m3s")),
            "confluence": _parse_float(fz.get("Q_confluence_local_m3s")),
            "after_conf_to_reservoir": _parse_float(fz.get("Q_after_conf_to_reservoir_m3s")),
            "lateral_direct_to_reservoir": _parse_float(fz.get("Q_lateral_direct_to_reservoir_m3s")),
            "reservoir_to_jungong": _parse_float(fz.get("Q_reservoir_to_jungong_m3s")),
        }
        lat_to_res = _parse_float(fz.get("Q_to_reservoir_total_m3s"))
        lat_down = _parse_float(fz.get("Q_reservoir_to_jungong_m3s"))
        lat_total = (
            round((lat_to_res or 0.0) + (lat_down or 0.0), 4)
            if (lat_to_res is not None or lat_down is not None)
            else None
        )

        stage_raw = (pre.get("fine_period_name") or fz.get("fine_period_name") or "").strip()
        daily_records.append(
            {
                "site_id": "maerdang",
                "obs_date": d,
                "stage_name": stage_raw or None,
                "precip_mmday": _parse_float(row.get("precip_mean_mmday")),
                "tmean_c": _parse_float(row.get("tmean_mean_C")),
                "pet_mmday": _parse_float(row.get("pet_mean_mmday")),
                "aet_mmday": _parse_float(row.get("aet_mean_mmday")),
                "rainfall_mmday": _parse_float(row.get("rainfall_mean_mmday")),
                "snowfall_mmday": _parse_float(row.get("snowfall_mean_mmday")),
                "snowmelt_mmday": _parse_float(row.get("snowmelt_mean_mmday")),
                "snow_storage_mm": _parse_float(row.get("snow_storage_mean_mm")),
                "soil_storage_mm": _parse_float(row.get("soil_storage_mean_mm")),
                "runoff_depth_mmday": _parse_float(row.get("q_mm_mean")),
                "upstream_obs_m3s": q_maqu,
                "downstream_obs_m3s": q_jungong,
                "lateral_total_m3s": lat_total,
                "lateral_to_reservoir_m3s": lat_to_res,
                "lateral_upstream_path_m3s": _parse_float(fz.get("Q_upstream_path_to_reservoir_m3s")),
                "lateral_direct_m3s": _parse_float(fz.get("Q_lateral_direct_to_reservoir_m3s")),
                "lateral_downstream_m3s": lat_down,
                "flow_zones_json": flow_zones,
                "subbasin_q_json": sub_daily_by_date.get(d, {}),
            }
        )

    for chunk in _chunked(daily_records, size=250):
        stmt = pg_insert(WatershedDailyProcess).values(chunk)
        session.execute(
            stmt.on_conflict_do_update(
                constraint="uq_ws_daily_site_date",
                set_={
                    "stage_name": stmt.excluded.stage_name,
                    "precip_mmday": stmt.excluded.precip_mmday,
                    "tmean_c": stmt.excluded.tmean_c,
                    "pet_mmday": stmt.excluded.pet_mmday,
                    "aet_mmday": stmt.excluded.aet_mmday,
                    "rainfall_mmday": stmt.excluded.rainfall_mmday,
                    "snowfall_mmday": stmt.excluded.snowfall_mmday,
                    "snowmelt_mmday": stmt.excluded.snowmelt_mmday,
                    "snow_storage_mm": stmt.excluded.snow_storage_mm,
                    "soil_storage_mm": stmt.excluded.soil_storage_mm,
                    "runoff_depth_mmday": stmt.excluded.runoff_depth_mmday,
                    "upstream_obs_m3s": stmt.excluded.upstream_obs_m3s,
                    "downstream_obs_m3s": stmt.excluded.downstream_obs_m3s,
                    "lateral_total_m3s": stmt.excluded.lateral_total_m3s,
                    "lateral_to_reservoir_m3s": stmt.excluded.lateral_to_reservoir_m3s,
                    "lateral_upstream_path_m3s": stmt.excluded.lateral_upstream_path_m3s,
                    "lateral_direct_m3s": stmt.excluded.lateral_direct_m3s,
                    "lateral_downstream_m3s": stmt.excluded.lateral_downstream_m3s,
                    "flow_zones_json": stmt.excluded.flow_zones_json,
                    "subbasin_q_json": stmt.excluded.subbasin_q_json,
                },
            )
        )

    return len(sub_records), len(daily_records), maqu_obs_by_date


def main() -> None:
    settings = get_settings()
    engine = create_engine(settings.database_sync_url)

    print(f"[INGEST] 目标数据库: {settings.database_sync_url}")
    print(f"[INGEST] 水库名录: {CATALOG_PATH}")
    print(f"[INGEST] 玛尔挡归档: {ARCHIVE_PATH}")

    with Session(engine) as session:
        if ARCHIVE_PATH.is_file():
            with zipfile.ZipFile(ARCHIVE_PATH) as zf:
                n_res = ingest_reservoirs(session, zf)
                print(f"[INGEST] 1/5 水库基础台账已同步: {n_res} 座")

                hav = ingest_maerdang_hav(session, zf)
                print(f"[INGEST] 2/5 玛尔挡 H-A-V 曲线已入库: {len(hav[0])} 点")

                series_26f = ingest_maerdang_26f_or_26g(
                    session=session,
                    zf=zf,
                    version="26F",
                    folder="26F_generalized_differentiable_mardang_reservoir",
                    display_name="26F 通用可微水库调度模型",
                    is_default=True,
                    hav_curve=hav,
                )
                print(f"[INGEST] 3/5 玛尔挡 26F 日过程线已入库: {len(series_26f)} 天")

                n_26c = ingest_maerdang_26c(session, zf)
                print(f"[INGEST] 4/5 玛尔挡 26C 日过程线已入库: {n_26c} 天")

                series_26g = ingest_maerdang_26f_or_26g(
                    session=session,
                    zf=zf,
                    version="26G",
                    folder="26G_stagewise_differentiable_mardang_reservoir",
                    display_name="26G 分阶段物理参数可微模型",
                    is_default=False,
                    hav_curve=hav,
                )
                print(f"[INGEST] 4b/5 玛尔挡 26G 日过程线已入库: {len(series_26g)} 天")

                n_ws_sub, n_ws_daily, maqu_obs_by_date = ingest_maerdang_watershed_chain(
                    session, zf
                )
                print(
                    f"[INGEST] 5/6 玛尔挡全链条流域数据已入库: "
                    f"subbasins={n_ws_sub}, daily={n_ws_daily}, maqu_obs={len(maqu_obs_by_date)}"
                )

                n_mon = ingest_maerdang_monitoring(session, series_26f, maqu_obs_by_date)
                print(f"[INGEST] 6/7 玛尔挡监测通道时序已入库: {n_mon} 条")

                other_hav = ingest_other_8_sites_hav(session)
                print(
                    f"[INGEST] 7/7 其余 8 座实景站分级水下库盆 H-A-V 曲线已入库: "
                    f"{len(other_hav)} 站 / 共 {sum(other_hav.values())} 点 -> {other_hav}"
                )
        else:
            n_res = ingest_reservoirs(session, None)
            print(f"[INGEST] 未找到 {ARCHIVE_PATH}，仅同步水库台账: {n_res} 座")

        session.commit()

        # 输出最终入库统计核对
        total_res = session.scalar(select(func.count(Reservoir.site_id)))
        total_hav = session.scalar(select(func.count(ReservoirHavCurve.id)))
        total_runs = session.scalar(select(func.count(SimulationRun.run_id)))
        total_daily = session.scalar(select(func.count(SimulationDailySeries.id)))
        total_mon = session.scalar(select(func.count(MonitoringObservation.id)))
        total_ws_sub = session.scalar(select(func.count(WatershedSubbasin.id)))
        total_ws_daily = session.scalar(select(func.count(WatershedDailyProcess.id)))
        print(
            f"[INGEST] 完成统计 -> reservoirs={total_res}, hav_points={total_hav}, "
            f"runs={total_runs}, daily_series={total_daily}, monitoring={total_mon}, "
            f"ws_subbasins={total_ws_sub}, ws_daily={total_ws_daily}"
        )


if __name__ == "__main__":
    main()
