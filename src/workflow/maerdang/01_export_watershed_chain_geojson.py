#!/usr/bin/env python3
"""
玛尔挡水电站：从只读归档 data/07_results.zip 提取
「上游玛曲水文站 -> 34 个子流域 / 6 个汇流分区 -> 玛尔挡水库 -> 下游军功水文站」
全链条空间矢量边界，输出轻量 GeoJSON 至 static-assets/scenes/maerdang/watershed-chain.geojson。

不修改原始归档，不在仓库遗留临时文件。
"""

from __future__ import annotations

import csv
import io
import json
import math
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import geopandas as gpd
from pyproj import Transformer
from shapely.geometry import mapping

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
ARCHIVE_PATH = REPO_ROOT / "data/07_results.zip"
META_PATH = REPO_ROOT / "src/app/frontend/static-assets/scenes/maerdang/scene.meta.json"
OUT_GEOJSON = REPO_ROOT / "src/app/frontend/static-assets/scenes/maerdang/watershed-chain.geojson"

ZONE_LABELS: dict[str, str] = {
    "maqu_main_before_conf": "玛曲来水汇流前",
    "natural_before_conf": "天然产流汇流前",
    "confluence": "玛曲与天然汇流区",
    "after_conf_to_reservoir": "汇流后入库段",
    "lateral_direct_to_reservoir": "库周侧向直入流",
    "reservoir_to_jungong": "坝址至军功区间",
    "unknown": "其他边界微区",
}


def _round_coords(obj: Any, ndigits: int = 5) -> Any:
    if isinstance(obj, (list, tuple)):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(v), ndigits) for v in obj]
        return [_round_coords(item, ndigits) for item in obj]
    return obj


def _to_local_xz(
    lon: float,
    lat: float,
    to_utm: Transformer,
    E0: float,
    N0: float,
    az_rad: float,
) -> tuple[float, float]:
    """WGS84 (lon, lat) -> Three.js local (tx, tz) meters (y is elevation)."""
    E, N = to_utm.transform(lon, lat)
    dE = E - E0
    dN = N - N0
    c, s = math.cos(az_rad), math.sin(az_rad)
    # Forward: E = E0 + tx*c - tz*s; N = N0 - tx*s - tz*c
    # Inverse orthogonal rotation:
    tx = dE * c - dN * s
    tz = -dE * s - dN * c
    return round(tx, 1), round(tz, 1)


def _geom_to_local_rings(
    geom: Any,
    to_utm: Transformer,
    E0: float,
    N0: float,
    az_rad: float,
) -> list[list[list[float]]]:
    """将 Polygon / MultiPolygon 外环转为 Three.js 本地 (tx, tz) 坐标环，前端零投影误差直绘。"""
    polys = [geom] if geom.geom_type == "Polygon" else list(geom.geoms)
    rings: list[list[list[float]]] = []
    for poly in polys:
        coords = list(poly.exterior.coords)
        ring: list[list[float]] = []
        for lon, lat in coords:
            tx, tz = _to_local_xz(lon, lat, to_utm, E0, N0, az_rad)
            ring.append([tx, tz])
        if len(ring) >= 4:
            rings.append(ring)
    return rings


def main() -> None:
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    cs = meta["coordinateSystem"]
    E0 = float(cs["originUtm"]["easting"])
    N0 = float(cs["originUtm"]["northing"])
    epsg = str(cs["crs"])
    az_rad = math.radians(float(cs["downstreamAzimuthDeg"]))
    to_utm = Transformer.from_crs("EPSG:4326", epsg, always_xy=True)

    with zipfile.ZipFile(ARCHIVE_PATH, "r") as zf:
        # 1. 读取 34 子流域 2021-2026 HBV-Snow 汇总指标
        sub_csv = zf.read(
            "07_results/24_hbv_snow_recent_2021_2026_flow_zone_aggregation/"
            "tables/hbv_snow_recent_subbasin_summary_2021_2026.csv"
        ).decode("utf-8-sig")
        sub_stats: dict[str, dict[str, Any]] = {}
        for row in csv.DictReader(io.StringIO(sub_csv)):
            sid = row["subbasin_id"].strip()
            sub_stats[sid] = {
                "areaKm2": round(float(row["area_km2"]), 2),
                "meanQMmDay": round(float(row["mean_q_mmday"]), 4),
                "meanQLateralM3s": round(float(row["mean_q_lateral_m3s"]), 3),
                "volumeLateralMm3": round(float(row["volume_lateral_m3"]) / 1e6, 2),
                "meanPrecipMmDay": round(float(row["mean_precip_mmday"]), 3),
                "meanTmeanC": round(float(row["mean_tmean_C"]), 2),
                "meanSnowfallMmDay": round(float(row["mean_snowfall_mmday"]), 3),
                "meanSnowmeltMmDay": round(float(row["mean_snowmelt_mmday"]), 3),
                "meanSnowStorageMm": round(float(row["mean_snow_storage_mm"]), 2),
                "dominantZone": row["dominant_zone"].strip(),
                "dominantZoneLabel": ZONE_LABELS.get(row["dominant_zone"].strip(), row["dominant_zone"].strip()),
                "contributionPct": round(float(row["contribution_percent"]), 2)
                if row.get("contribution_percent")
                else 0.0,
            }

        # 2. 在临时目录解压 shapefile 并转 WGS84 + 轻量化抽稀
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            for info in zf.infolist():
                if info.filename.startswith(
                    (
                        "07_results/22_mardang_flow_zone_weights_v2_projected/vectors/",
                        "07_results/22_subbasin_outlet_nodes_from_reach_dem/vectors/",
                    )
                ) and not info.is_dir() and not info.filename.endswith(".lock"):
                    (tmp_dir / Path(info.filename).name).write_bytes(zf.read(info.filename))

            sub_gdf = gpd.read_file(tmp_dir / "subbasins_with_flow_zone_weights.shp").to_crs("EPSG:4326")
            zone_gdf = gpd.read_file(tmp_dir / "flow_zone_polygons_for_qc.shp").to_crs("EPSG:4326")
            sta_gdf = gpd.read_file(tmp_dir / "station_nodes.shp").to_crs("EPSG:4326")

    features: list[dict[str, Any]] = []

    # 34 个子流域多边形特征
    for _, row in sub_gdf.iterrows():
        sid = str(row["subbasin_i"]).strip()
        geom = row.geometry.simplify(0.0014, preserve_topology=True)
        c_pt = row.geometry.representative_point()
        tx, tz = _to_local_xz(c_pt.x, c_pt.y, to_utm, E0, N0, az_rad)
        st = sub_stats.get(sid, {})
        geom_dict = mapping(geom)
        geom_dict["coordinates"] = _round_coords(geom_dict["coordinates"], 5)
        local_rings = _geom_to_local_rings(geom, to_utm, E0, N0, az_rad)
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "featureType": "subbasin",
                    "subbasinId": sid,
                    "subIndex": int(row["sub_idx"]),
                    "centroidLon": round(float(c_pt.x), 5),
                    "centroidLat": round(float(c_pt.y), 5),
                    "localTx": tx,
                    "localTz": tz,
                    "localRings": local_rings,
                    **st,
                },
                "geometry": geom_dict,
            }
        )

    # 6 个汇流分区多边形（排除 control_zone 总包避免重复遮挡）
    for _, row in zone_gdf.iterrows():
        zname = str(row["zone_name"]).strip()
        if zname not in ZONE_LABELS:
            continue
        geom = row.geometry.simplify(0.0018, preserve_topology=True)
        c_pt = row.geometry.representative_point()
        tx, tz = _to_local_xz(c_pt.x, c_pt.y, to_utm, E0, N0, az_rad)
        geom_dict = mapping(geom)
        geom_dict["coordinates"] = _round_coords(geom_dict["coordinates"], 5)
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "featureType": "flow_zone",
                    "zoneName": zname,
                    "zoneLabel": ZONE_LABELS[zname],
                    "areaKm2": round(float(row["zone_are_1"]), 2),
                    "centroidLon": round(float(c_pt.x), 5),
                    "centroidLat": round(float(c_pt.y), 5),
                    "localTx": tx,
                    "localTz": tz,
                },
                "geometry": geom_dict,
            }
        )

    # 3 处全链条水文控制断面：上游玛曲站 -> 玛尔挡水电站 -> 下游军功站
    station_labels = {
        "station_maqu": ("上游玛曲水文站", "流域来水控制站（实测径流输入）"),
        "station_jungong": ("下游军功水文站", "出库下游控制站（实测径流检验）"),
    }
    for _, row in sta_gdf.iterrows():
        nid = str(row["node_id"]).strip()
        lon = float(row["x"])
        lat = float(row["y"])
        tx, tz = _to_local_xz(lon, lat, to_utm, E0, N0, az_rad)
        label, desc = station_labels.get(nid, (str(row["station"]), str(row["role"])))
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "featureType": "station",
                    "stationId": nid,
                    "name": label,
                    "role": str(row["role"]).strip(),
                    "description": desc,
                    "lon": round(lon, 5),
                    "lat": round(lat, 5),
                    "localTx": tx,
                    "localTz": tz,
                },
                "geometry": {
                    "type": "Point",
                    "coordinates": [round(lon, 5), round(lat, 5)],
                },
            }
        )

    # 补充玛尔挡坝址控制节点
    dam_lon = float(cs["originWgs84"]["lon"])
    dam_lat = float(cs["originWgs84"]["lat"])
    features.append(
        {
            "type": "Feature",
            "properties": {
                "featureType": "station",
                "stationId": "station_maerdang",
                "name": "玛尔挡水电站大坝",
                "role": "reservoir_dam",
                "description": "211 m 高原面板堆石坝 · 正常蓄水位 3275 m · 总库容 12.17 亿m³",
                "lon": round(dam_lon, 5),
                "lat": round(dam_lat, 5),
                "localTx": 0.0,
                "localTz": 0.0,
            },
            "geometry": {
                "type": "Point",
                "coordinates": [round(dam_lon, 5), round(dam_lat, 5)],
            },
        }
    )

    doc = {
        "type": "FeatureCollection",
        "metadata": {
            "schemaVersion": "watershed-chain-geojson/v1",
            "siteId": "maerdang",
            "siteName": "玛尔挡水电站",
            "sourceArchive": "data/07_results.zip",
            "controlZoneName": "玛曲—玛尔挡—军功控制区间",
            "controlZoneAreaKm2": 10378.43,
            "subbasinCount": 34,
            "flowZoneCount": 6,
            "stationCount": 3,
            "dateRange": ["2021-01-01", "2026-05-31"],
        },
        "features": features,
    }

    OUT_GEOJSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_GEOJSON.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(
        f"[OK] Exported {OUT_GEOJSON} ({OUT_GEOJSON.stat().st_size / 1024:.1f} KB, "
        f"features={len(features)})"
    )


if __name__ == "__main__":
    main()
