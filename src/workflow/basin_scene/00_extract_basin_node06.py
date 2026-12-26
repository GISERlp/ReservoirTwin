#!/usr/bin/env python3
"""
ReservoirTwin 可复用流域提取与水深地形脚本（运行于 node06 只读数据源环境）
复用 WISE-Flood 4_level.db + ESRI-D8 追踪逻辑与 Bathymetry.py 水深计算模块，
仅输出 5 个精简结果文件，不产生冗余的土地利用/土壤栅格。
"""

from __future__ import annotations

import argparse
import json
import math
import os
import resource
import sqlite3
import sys
import time
import warnings
from collections import deque

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from rasterio.features import shapes
from rasterio.transform import from_bounds
from rasterio.windows import Window
from scipy import sparse
from scipy.sparse.csgraph import breadth_first_order
from shapely.geometry import shape
from shapely.ops import unary_union

warnings.filterwarnings("ignore")

# node06 只读数据路径（严格只读，不修改）
ASIA_ROOT = "/data/xujs/data/WEB/queyf/data/Asia"
HYDROLAKES_SHP = "/data/xujs/data/HydroLakes/HydroLAKES_polys_v10.shp"
WISE_HAND_DIR = "/data/user/longp/wise_data/workflow_V1.0/code_public/hand"
GLOBATHY_CSV = os.path.join(WISE_HAND_DIR, "data", "GLOBathy_basic_parameters(ALL_LAKES).csv")


def snap_outlet_to_river(lon: float, lat: float, search_px: int = 10):
    """在 90 m MERIT-Hydro 汇流累积面积栅格上自动捕捉离坝址最近的主河道像元。"""
    upa_path = os.path.join(ASIA_ROOT, "raster", "upa.tif")
    with rasterio.open(upa_path) as src:
        c0, r0 = ~src.transform * (lon, lat)
        r0, c0 = int(round(r0)), int(round(c0))
        win = Window(c0 - search_px, r0 - search_px, 2 * search_px + 1, 2 * search_px + 1)
        patch = src.read(1, window=win)
        max_upa = float(np.nanmax(patch))
        # 在满足主河道流量门槛 (>= 65% 窗口最大汇流面积) 的像元中，选距离输入坝址最近者，避免顺河漂移 1 km
        cand = np.argwhere(patch >= max_upa * 0.65)
        best_dr, best_dc = search_px, search_px
        best_d2 = 1e18
        for dr, dc in cand:
            d2 = (dr - search_px) ** 2 + (dc - search_px) ** 2
            if d2 < best_d2:
                best_d2 = d2
                best_dr, best_dc = int(dr), int(dc)
        rr = r0 - search_px + best_dr
        cc = c0 - search_px + best_dc
        slon, slat = src.transform * (cc + 0.5, rr + 0.5)
        upa_km2 = float(patch[best_dr, best_dc])
        offset_m = math.hypot((slon - lon) * 111320 * math.cos(math.radians(lat)), (slat - lat) * 111320)
    return slon, slat, upa_km2, offset_m


def find_enclosing_tile_from_4level(slon: float, slat: float):
    """查询 WISE-Flood 4_level.db (level_1) 找到包含上游流域的顶层子区边界。"""
    db_path = os.path.join(ASIA_ROOT, "4_level.db")
    conn = sqlite3.connect(f"file:{db_path}?mode=ro&immutable=1", uri=True)
    cur = conn.cursor()
    cur.execute(
        "SELECT code, ul_lon, ul_lat - height, ul_lon + width, ul_lat FROM level_1 "
        "WHERE ul_lon <= ? AND (ul_lon + width) >= ? AND (ul_lat - height) <= ? AND ul_lat >= ?",
        (slon, slon, slat, slat),
    )
    rows = cur.fetchall()
    conn.close()
    if not rows:
        # 兜底：若顶层表无命中，返回黄河上游及周边大包络窗口
        return (0, 95.3, 31.8, 105.0, 38.8)
    # 选取覆盖范围最大的顶层子区
    return max(rows, key=lambda r: (r[3] - r[1]) * (r[4] - r[2]))


def build_upstream_csr_graph(dir_arr: np.ndarray) -> sparse.csr_matrix:
    """将 ESRI-D8 流向栅格一次向量化构建为上游邻接 CSR 稀疏图（C 级广度优先遍历，速度提升 >300 倍）。"""
    t0 = time.time()
    h, w = dir_arr.shape
    n = h * w
    # ESRI D8 编码: 1=E, 2=SE, 4=S, 8=SW, 16=W, 32=NW, 64=N, 128=NE
    lut_dr = np.zeros(256, dtype=np.int8)
    lut_dc = np.zeros(256, dtype=np.int8)
    lut_valid = np.zeros(256, dtype=np.bool_)
    for code, dr, dc in [
        (1, 0, 1), (2, 1, 1), (4, 1, 0), (8, 1, -1),
        (16, 0, -1), (32, -1, -1), (64, -1, 0), (128, -1, 1),
    ]:
        lut_dr[code] = dr
        lut_dc[code] = dc
        lut_valid[code] = True

    d_flat = dir_arr.ravel()
    ok = lut_valid[d_flat]
    src_idx = np.flatnonzero(ok).astype(np.int32)
    codes = d_flat[src_idx]
    r = (src_idx // w).astype(np.int32)
    c = (src_idx - r * w).astype(np.int32)
    nr = r + lut_dr[codes].astype(np.int32)
    nc = c + lut_dc[codes].astype(np.int32)
    inb = (nr >= 0) & (nr < h) & (nc >= 0) & (nc < w)
    src_idx = src_idx[inb]
    dst_idx = (nr[inb] * w + nc[inb]).astype(np.int32)
    # 边方向 dst -> src 表示下游指向上游
    data = np.ones(len(src_idx), dtype=np.int8)
    up_graph = sparse.csr_matrix((data, (dst_idx, src_idx)), shape=(n, n))
    print(f"[D8-CSR] Built upstream graph {h}x{w} ({len(src_idx):,} edges) in {time.time() - t0:.2f}s", flush=True)
    return up_graph


def trace_d8_upstream_fast(
    up_graph: sparse.csr_matrix,
    shape_hw: tuple[int, int],
    start_r: int,
    start_c: int,
    expected_upa_km2: float = 0.0,
):
    """基于 CSR 上游图执行 C 级 BFS；若因 1 像元栅格偏移导致命中岸边，自动在 3x3 邻域锁定主河道。"""
    h, w = shape_hw
    min_expected_px = max(100, int(expected_upa_km2 / 0.011 * 0.55))
    candidates = [(start_r, start_c)] + [
        (start_r + dr, start_c + dc)
        for dr in (-1, 0, 1)
        for dc in (-1, 0, 1)
        if not (dr == 0 and dc == 0)
    ]
    best_nodes = np.array([start_r * w + start_c], dtype=np.int32)
    best_rc = (start_r, start_c)
    for rr, cc in candidates:
        if not (0 <= rr < h and 0 <= cc < w):
            continue
        nodes = breadth_first_order(up_graph, int(rr * w + cc), directed=True, return_predecessors=False)
        if len(nodes) > len(best_nodes):
            best_nodes = nodes
            best_rc = (rr, cc)
        if len(best_nodes) >= min_expected_px:
            break
    ys = (best_nodes // w).astype(np.int32)
    xs = (best_nodes - ys * w).astype(np.int32)
    rmin, rmax = int(ys.min()), int(ys.max())
    cmin, cmax = int(xs.min()), int(xs.max())
    crop_mask = np.zeros((rmax - rmin + 1, cmax - cmin + 1), dtype=np.bool_)
    crop_mask[ys - rmin, xs - cmin] = True
    return crop_mask, rmin, rmax, cmin, cmax, len(best_nodes), best_rc


def extract_single_site(
    site: str,
    site_name: str,
    lon: float,
    lat: float,
    hylak_id: int,
    dmax_cal: float,
    out_dir: str,
    shared_up_graph: sparse.csr_matrix | None = None,
    shared_shape_hw: tuple[int, int] | None = None,
    shared_win: Window | None = None,
    shared_w_tf=None,
    shared_lakes_gdf=None,
    shared_df_gb=None,
):
    real_out = os.path.realpath(out_dir)
    if not real_out.startswith("/data/user/longp/"):
        raise PermissionError(f"安全限制：拒绝写入 {real_out}（仅允许 /data/user/longp/）")
    os.makedirs(real_out, exist_ok=True)

    t0 = time.time()
    slon, slat, upa_km2, offset_m = snap_outlet_to_river(lon, lat)
    print(f"[{site}] [1/5] Snapped outlet: ({slon:.6f}, {slat:.6f}), UPA={upa_km2:,.1f} km2, offset={offset_m:.1f} m", flush=True)

    dir_path = os.path.join(ASIA_ROOT, "raster", "dir.tif")
    elv_path = os.path.join(ASIA_ROOT, "raster", "elv.tif")

    if shared_up_graph is not None and shared_shape_hw is not None and shared_win is not None and shared_w_tf is not None:
        up_graph = shared_up_graph
        shape_hw = shared_shape_hw
        win = shared_win
        w_tf = shared_w_tf
        sc, sr = ~w_tf * (slon, slat)
        sr, sc = int(math.floor(sr)), int(math.floor(sc))
        print(f"[{site}] [2/5] Using shared CSR graph shape={shape_hw}, start=({sr},{sc})", flush=True)
    else:
        code, min_x, min_y, max_x, max_y = find_enclosing_tile_from_4level(slon, slat)
        with rasterio.open(dir_path) as dsrc:
            win = dsrc.window(min_x, min_y, max_x, max_y).round_offsets().round_lengths()
            dir_arr = dsrc.read(1, window=win)
            w_tf = dsrc.window_transform(win)
            sc, sr = ~w_tf * (slon, slat)
            sr, sc = int(math.floor(sr)), int(math.floor(sc))
        shape_hw = dir_arr.shape
        up_graph = build_upstream_csr_graph(dir_arr)
        print(f"[{site}] [2/5] Enclosing 4_level.db tile: code={code}, shape={shape_hw}", flush=True)

    t_d8 = time.time()
    crop_mask, rmin, rmax, cmin, cmax, valid_px, matched_rc = trace_d8_upstream_fast(
        up_graph, shape_hw, sr, sc, expected_upa_km2=upa_km2
    )
    d8_sec = time.time() - t_d8
    crop_win = Window(win.col_off + cmin, win.row_off + rmin, cmax - cmin + 1, rmax - rmin + 1)
    print(f"[{site}] [3/5] D8 trace done in {d8_sec:.2f}s! start_used={matched_rc}, valid_pixels={valid_px:,}, crop_shape={crop_mask.shape}", flush=True)

    with rasterio.open(elv_path) as esrc:
        elv = esrc.read(1, window=crop_win).astype(np.float32)
        crop_tf = esrc.window_transform(crop_win)
        crs = esrc.crs

    nodata_val = -9999.0
    elv_masked = np.where(crop_mask, elv, nodata_val).astype(np.float32)
    dem_out = os.path.join(real_out, "basin_elv_90m.tif")
    with rasterio.open(
        dem_out,
        "w",
        driver="GTiff",
        height=elv_masked.shape[0],
        width=elv_masked.shape[1],
        count=1,
        dtype="float32",
        crs=crs,
        transform=crop_tf,
        nodata=nodata_val,
        compress="deflate",
        predictor=2,
        tiled=True,
    ) as dst:
        dst.write(elv_masked, 1)

    row_lats = crop_tf.f + (np.arange(crop_mask.shape[0]) + 0.5) * crop_tf.e
    dy_km = abs(crop_tf.e) * 111.3195
    dx_km = abs(crop_tf.a) * 111.3195 * np.cos(np.radians(row_lats))
    area_km2 = float((crop_mask.sum(axis=1) * dx_km * dy_km).sum())
    dem_mb = os.path.getsize(dem_out) / (1024 * 1024)
    valid_elv = elv[crop_mask]
    print(
        f"[{site}] [4/5] Saved basin_elv_90m.tif ({dem_mb:.2f} MB), area={area_km2:,.2f} km2, "
        f"elv=[{valid_elv.min():.1f}, {valid_elv.max():.1f}] m",
        flush=True,
    )

    ds = 4
    m_ds = crop_mask[::ds, ::ds].astype(np.uint8)
    tf_ds = crop_tf * rasterio.Affine.scale(ds, ds)
    polys = [shape(g) for g, v in shapes(m_ds, mask=m_ds == 1, transform=tf_ds) if v == 1]
    basin_geom = unary_union(polys).simplify(0.002, preserve_topology=True)
    gpd.GeoDataFrame(
        [{"site_id": site, "area_km2": round(area_km2, 2)}],
        geometry=[basin_geom],
        crs="EPSG:4326",
    ).to_file(os.path.join(real_out, "basin_boundary.geojson"), driver="GeoJSON")

    minx, miny, maxx, maxy = basin_geom.bounds
    if shared_lakes_gdf is not None:
        lakes = shared_lakes_gdf.cx[minx:maxx, miny:maxy]
    else:
        lakes = gpd.read_file(HYDROLAKES_SHP, bbox=(minx, miny, maxx, maxy))
    lakes_in = lakes[lakes.geometry.intersects(basin_geom)].copy()
    major = lakes_in[(lakes_in["Lake_area"] >= 1.0) | (lakes_in["Hylak_id"] == hylak_id)].copy()
    keep_cols = [c for c in ["Hylak_id", "Lake_name", "Lake_type", "Lake_area", "Depth_avg", "Vol_total", "Elevation", "geometry"] if c in major.columns]
    if len(major):
        major[keep_cols].to_file(os.path.join(real_out, "reservoir_hydrolakes.geojson"), driver="GeoJSON")
    else:
        with open(os.path.join(real_out, "reservoir_hydrolakes.geojson"), "w", encoding="utf-8") as f:
            json.dump({"type": "FeatureCollection", "features": []}, f)
    print(f"[{site}] [5/5] HydroLAKES inside basin: total={len(lakes_in)}, major(>=1km2)={len(major)}", flush=True)

    stats = {
        "site_id": site,
        "site_name": site_name,
        "input_outlet_wgs84": [lon, lat],
        "snapped_outlet_wgs84": [round(slon, 6), round(slat, 6)],
        "snap_offset_m": round(offset_m, 1),
        "merit_upa_km2": round(upa_km2, 2),
        "d8_basin_area_km2": round(area_km2, 2),
        "d8_valid_pixels_90m": valid_px,
        "dem_90m_shape": list(crop_mask.shape),
        "dem_90m_bounds_wgs84": [round(minx, 6), round(miny, 6), round(maxx, 6), round(maxy, 6)],
        "dem_90m_elv_min_max_mean_m": [round(float(valid_elv.min()), 1), round(float(valid_elv.max()), 1), round(float(valid_elv.mean()), 1)],
        "dem_90m_file_mb": round(dem_mb, 2),
        "d8_trace_sec": round(d8_sec, 2),
        "hydrolakes_total_in_basin": int(len(lakes_in)),
        "hydrolakes_major_count": int(len(major)),
        "target_hylak_id": int(hylak_id),
    }

    if hylak_id > 0 and len(lakes_in) and hylak_id in set(lakes_in["Hylak_id"].astype(int)):
        sys.path.insert(0, WISE_HAND_DIR)
        from Bathymetry import calculate_bathymetry_merged

        target_lake = lakes_in[lakes_in["Hylak_id"] == hylak_id].copy()
        df_gb = shared_df_gb if shared_df_gb is not None else pd.read_csv(GLOBATHY_CSV)
        sub_gb = df_gb[df_gb["Hylak_id"] == hylak_id].copy()
        raw_dmax = float(sub_gb["Dmax_use_m"].iloc[0]) if len(sub_gb) else float(dmax_cal)

        raw_tmp = os.path.join(real_out, "_raw_bath")
        os.makedirs(raw_tmp, exist_ok=True)
        lake_geojson = os.path.join(raw_tmp, "target_lake.geojson")
        target_lake[["Hylak_id", "geometry"]].to_file(lake_geojson, driver="GeoJSON")

        # 裁剪紧凑的湖泊包络小 DEM 传给 Bathymetry.py，既保持 90 m 精度又避免写出整流域巨型水深矩阵
        lminx, lminy, lmaxx, lmaxy = target_lake.total_bounds
        pad_d = 0.02
        small_dem_path = os.path.join(raw_tmp, "lake_dem_crop.tif")
        with rasterio.open(dem_out) as dsrc:
            lwin = dsrc.window(lminx - pad_d, lminy - pad_d, lmaxx + pad_d, lmaxy + pad_d).round_offsets().round_lengths()
            lwin = lwin.intersection(Window(0, 0, dsrc.width, dsrc.height))
            lprof = dsrc.profile.copy()
            lprof.update(height=int(lwin.height), width=int(lwin.width), transform=dsrc.window_transform(lwin))
            with rasterio.open(small_dem_path, "w", **lprof) as ldst:
                ldst.write(dsrc.read(1, window=lwin), 1)

        raw_csv = os.path.join(raw_tmp, "gb_raw.csv")
        sub_gb.to_csv(raw_csv, index=False)
        calculate_bathymetry_merged(lake_geojson, raw_csv, small_dem_path)
        with rasterio.open(os.path.join(raw_tmp, "Bathymetry.tif")) as bsrc:
            braw = bsrc.read(1)
            braw_valid = braw[np.isfinite(braw) & (braw > 0)]
            raw_dmean = float(braw_valid.mean()) if len(braw_valid) else 0.0

        cal_gb = sub_gb.copy()
        cal_gb["Dmax_use_m"] = float(dmax_cal)
        cal_csv = os.path.join(real_out, "_gb_cal.csv")
        cal_gb.to_csv(cal_csv, index=False)
        calculate_bathymetry_merged(lake_geojson, cal_csv, small_dem_path)

        bath_src = os.path.join(real_out, "Bathymetry.tif")
        bath_dst = os.path.join(real_out, "reservoir_bathymetry_90m.tif")
        with rasterio.open(bath_src) as bsrc:
            bcal = bsrc.read(1).astype(np.float32)
            prof = bsrc.profile.copy()
            prof.update(dtype="float32", compress="deflate", predictor=2, nodata=0.0)
            bcal_clean = np.where(np.isfinite(bcal) & (bcal > 0), bcal, 0.0).astype(np.float32)
            with rasterio.open(bath_dst, "w", **prof) as dst:
                dst.write(bcal_clean, 1)
        os.remove(bath_src)
        os.remove(cal_csv)
        for fn in os.listdir(raw_tmp):
            os.remove(os.path.join(raw_tmp, fn))
        os.rmdir(raw_tmp)

        bcal_valid = bcal_clean[bcal_clean > 0]
        stats.update({
            "target_hydrolakes_area_km2": round(float(target_lake["Lake_area"].iloc[0]), 2),
            "target_hydrolakes_elv_m": round(float(target_lake["Elevation"].iloc[0]), 1),
            "bathymetry_pixels_90m": int(len(bcal_valid)),
            "bathymetry_globathy_raw_dmax_m": round(raw_dmax, 2),
            "bathymetry_globathy_raw_dmean_m": round(raw_dmean, 2),
            "bathymetry_calibrated_dmax_m": round(float(bcal_valid.max()), 2),
            "bathymetry_calibrated_dmean_m": round(float(bcal_valid.mean()), 2),
            "bathymetry_file_mb": round(os.path.getsize(bath_dst) / (1024 * 1024), 3),
        })

    stats["total_preprocess_sec"] = round(time.time() - t0, 2)
    stats["peak_memory_mb"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0, 1)

    with open(os.path.join(real_out, "basin_stats.json"), "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=2)
    return stats


def main():
    parser = argparse.ArgumentParser(description="提取完整上游 D8 流域与 WISE-Flood 水深地形（支持单站或共享窗口批量模式）")
    parser.add_argument("--site", default="", help="单站模式：站点 ID")
    parser.add_argument("--site-name", default="", help="单站模式：站点中文名")
    parser.add_argument("--lon", type=float, default=0.0, help="单站模式：坝址经度 (WGS84)")
    parser.add_argument("--lat", type=float, default=0.0, help="单站模式：坝址纬度 (WGS84)")
    parser.add_argument("--hylak-id", type=int, default=0, help="目标水库 HydroLAKES ID（无则填 0）")
    parser.add_argument("--dmax-cal", type=float, default=136.0, help="按工程蓄水水头标定的最大水深 (m)")
    parser.add_argument("--out-dir", required=True, help="node06 临时输出目录（必须在 /data/user/longp 下）")
    parser.add_argument("--batch-json", default="", help="批量模式：JSON 站点清单路径（共享读取一次 dir.tif 与 HydroLAKES）")
    args = parser.parse_args()

    real_root = os.path.realpath(args.out_dir)
    if not real_root.startswith("/data/user/longp/"):
        raise PermissionError(f"安全限制：拒绝写入 {real_root}（仅允许 /data/user/longp/）")
    os.makedirs(real_root, exist_ok=True)

    if args.batch_json:
        with open(args.batch_json, "r", encoding="utf-8") as f:
            jobs = json.load(f)
        # 一次性加载覆盖整个黄河上游+洮河+大通河的 dir.tif 与 HydroLAKES（避免重复 I/O）
        dir_path = os.path.join(ASIA_ROOT, "raster", "dir.tif")
        min_x, min_y, max_x, max_y = 95.3, 31.8, 105.0, 38.8
        with rasterio.open(dir_path) as dsrc:
            shared_win = dsrc.window(min_x, min_y, max_x, max_y).round_offsets().round_lengths()
            shared_dir = dsrc.read(1, window=shared_win)
            shared_tf = dsrc.window_transform(shared_win)
        shared_shape_hw = shared_dir.shape
        print(f"[batch] Preloaded shared dir.tif {shared_shape_hw} ({shared_dir.nbytes/1048576:.1f} MB)", flush=True)
        shared_up_graph = build_upstream_csr_graph(shared_dir)
        del shared_dir
        shared_lakes = gpd.read_file(HYDROLAKES_SHP, bbox=(min_x, min_y, max_x, max_y))
        shared_gb = pd.read_csv(GLOBATHY_CSV)
        print(f"[batch] Preloaded HydroLAKES ({len(shared_lakes)} polys) & GLOBathy ({len(shared_gb)} rows)", flush=True)

        summary = []
        for jb in jobs:
            st = extract_single_site(
                site=jb["site"],
                site_name=jb["site_name"],
                lon=float(jb["lon"]),
                lat=float(jb["lat"]),
                hylak_id=int(jb.get("hylak_id", 0)),
                dmax_cal=float(jb.get("dmax_cal", 100.0)),
                out_dir=os.path.join(real_root, jb["site"]),
                shared_up_graph=shared_up_graph,
                shared_shape_hw=shared_shape_hw,
                shared_win=shared_win,
                shared_w_tf=shared_tf,
                shared_lakes_gdf=shared_lakes,
                shared_df_gb=shared_gb,
            )
            summary.append(st)
        with open(os.path.join(real_root, "batch_summary.json"), "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=2)
        print("BATCH_DONE_COUNT:", len(summary), flush=True)
    else:
        st = extract_single_site(
            site=args.site,
            site_name=args.site_name,
            lon=args.lon,
            lat=args.lat,
            hylak_id=args.hylak_id,
            dmax_cal=args.dmax_cal,
            out_dir=real_root,
        )
        print("STATS_JSON:", json.dumps(st, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
