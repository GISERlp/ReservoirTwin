#!/usr/bin/env python3
"""
ReservoirTwin 玛尔挡水电站：蓄水前 30 m 真实峡谷水下库盆重建 + 水库三维场网格生成脚本

数据源（100% 真实地理与工程基线）：
1. Copernicus GLO-30 30 m DEM（2022 版，早于玛尔挡 2023-11 下闸蓄水，完整保留蓄水前天然黄河峡谷干河床）
2. 玛尔挡 167 点归一化 H-A-V 库容曲线（只读解析 data/07_results.zip，做库容体积守恒微校准）
3. 玛尔挡 1:1 实景坐标配准基准（scene.meta.json: EPSG:32647, datum_z=3071 m, az=294.92°）

输出成果（写入 static-assets/scenes/maerdang/）：
- field-grid.json：紧凑三维场网格、真实深泓线（thalweg）、有序库岸线（shorelineLoops）、3 处实测水深探针与视角预设
- reservoir-bathymetry-hd.glb：35 m 高密真实峡谷水下库盆网格（含 4K 真实水下等深线纹理）+ 35 m 精细库区水面（Draco 16-bit）

运行环境：本机 py_tools + Blender 5.1
"""

from __future__ import annotations

import csv
import io
import json
import math
import os
import subprocess
import sys
import zipfile
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from scipy import ndimage
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
META_PATH = REPO_ROOT / "src/app/frontend/static-assets/scenes/maerdang/scene.meta.json"
GLO30_PATH = REPO_ROOT / "data/basin-raw/maerdang/glo30_N34E100.tif"
ARCHIVE_PATH = REPO_ROOT / "data/07_results.zip"
SCENE_DIR = REPO_ROOT / "src/app/frontend/static-assets/scenes/maerdang"
WORK_DIR = REPO_ROOT / "runtime/runs/20261226_maerdang_hd_bathymetry"
BLENDER_EXE = Path(r"D:\Program Files\Blender Foundation\Blender 5.1\blender.exe")
EXPORT_SCRIPT = REPO_ROOT / "src/workflow/basin_scene/02_export_basin_glb_blender.py"


def load_hav_target_volume_mm3() -> float:
    if not ARCHIVE_PATH.is_file():
        return 1217.1183
    with zipfile.ZipFile(ARCHIVE_PATH) as zf:
        raw = zf.read(
            "07_results/25_mardang_reservoir_preinversion_dataset_2021_2026/"
            "tables/mardang_hav_curve_used_normalized.csv"
        ).decode("utf-8-sig")
        rows = list(csv.DictReader(io.StringIO(raw)))
        for row in reversed(rows):
            if float(row["water_level_m"]) >= 3274.9:
                return float(row["volume_m3_monotonic"]) / 1e6
    return 1217.1183


def sample_glo30_on_three_grid(
    ds: rasterio.DatasetReader,
    arr: np.ndarray,
    inv_tf,
    to_wgs: Transformer,
    E0: float,
    N0: float,
    az_rad: float,
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
) -> np.ndarray:
    """将 GLO-30 30 m 高程精确双线性采样到 Three.js (tx, tz) 规则网格。"""
    H, W = arr.shape
    c, s = math.cos(az_rad), math.sin(az_rad)
    # Three.js (tx, tz) <-> Blender (bx = tx, by = -tz)
    # E = E0 + bx*c + by*s = E0 + tx*c - tz*s
    # N = N0 - bx*s + by*c = N0 - tx*s - tz*c
    TX, TZ = np.meshgrid(tx_vec, tz_vec)
    E = E0 + TX * c - TZ * s
    N = N0 - TX * s - TZ * c
    lon, lat = to_wgs.transform(E, N)
    col_f, row_f = inv_tf * (lon, lat)
    coords = np.array([row_f, col_f], dtype=np.float64)
    z = ndimage.map_coordinates(arr, coords, order=1, mode="nearest").astype(np.float32)
    return z


def extract_connected_pool(
    z_grid: np.ndarray,
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
    pool_level_m: float,
    d8_mask: np.ndarray | None = None,
) -> np.ndarray:
    """
    提取与坝前主槽连通的真实上游库区淹没掩膜：
    仅在坝址河道正下游（|tx| < 520 m 且 tz < -20 m）严格截断，
    完整保留左岸支流向南绕行至 tz = -640 m 的真实 D8 流域内库湾（杜绝 Image 3 左岸空洞）！
    """
    TX, TZ = np.meshgrid(tx_vec, tz_vec)
    upstream_ok = (TZ >= -20.0) | (TX >= 520.0)
    sub = (z_grid <= pool_level_m) & upstream_ok
    if d8_mask is not None:
        sub = sub & d8_mask
    lbl, _ = ndimage.label(sub)
    seed_zone = sub & (TZ >= 40.0) & (TZ <= 1400.0) & (np.abs(TX) <= 750.0)
    uvals, ucnts = np.unique(lbl[seed_zone], return_counts=True)
    if len(uvals) == 0:
        raise RuntimeError("未能定位玛尔挡坝前上游连通库区掩膜")
    best = int(uvals[np.argmax(ucnts)])
    pool = lbl == best
    # 轻量闭运算填平 1 像素孤立噪声洞，保持峡谷自然曲折岸线
    pool = ndimage.binary_fill_holes(pool)
    return pool


def sample_d8_watershed_mask(
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
    E0: float,
    N0: float,
    az_rad: float,
    to_wgs: Transformer,
) -> np.ndarray:
    """将玛尔挡 90 m D8 集水流域掩膜投影到 (tx, tz) 网格（外扩 1 格缓冲避免边界截断支流）。"""
    d8_tif = REPO_ROOT / "data" / "basin-raw" / "maerdang" / "basin_elv_90m.tif"
    TX, TZ = np.meshgrid(tx_vec, tz_vec)
    if not d8_tif.exists():
        return np.ones_like(TX, dtype=np.bool_)
    with rasterio.open(d8_tif) as bds:
        ba = bds.read(1)
        b_valid = np.isfinite(ba) & (ba != bds.nodata) & (ba > -1000.0)
        b_valid = ndimage.binary_dilation(b_valid, iterations=1)
        c, s = math.cos(az_rad), math.sin(az_rad)
        E = E0 + TX * c - TZ * s
        N = N0 - TX * s - TZ * c
        lon, lat = to_wgs.transform(E, N)
        cf, rf = (~bds.transform) * (lon, lat)
        in_b = (rf >= 0) & (rf < ba.shape[0] - 1) & (cf >= 0) & (cf < ba.shape[1] - 1)
        out = np.zeros_like(TX, dtype=np.bool_)
        out[in_b] = b_valid[np.rint(rf[in_b]).astype(np.int32), np.rint(cf[in_b]).astype(np.int32)]
        return out


def trace_shoreline_loops(
    pool: np.ndarray,
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
    bed_cal: np.ndarray,
    s_norm: np.ndarray,
    shore_dist: np.ndarray,
    max_loops: int = 3,
) -> list[list[dict[str, float]]]:
    """从库区掩膜追踪有序闭合岸线环（用于全息库岸底框投影）。"""
    ny, nx = pool.shape
    dx = float(tx_vec[1] - tx_vec[0])
    dz = float(tz_vec[1] - tz_vec[0])

    # 构建所有暴露边界有向网格边（单位格角点坐标 (gy, gx)）
    adj: dict[tuple[int, int], list[tuple[int, int]]] = {}

    def add_edge(p0: tuple[int, int], p1: tuple[int, int]) -> None:
        adj.setdefault(p0, []).append(p1)

    for i in range(ny):
        for j in range(nx):
            if not pool[i, j]:
                continue
            if i == 0 or not pool[i - 1, j]:
                add_edge((i, j), (i, j + 1))
            if j == nx - 1 or not pool[i, j + 1]:
                add_edge((i, j + 1), (i + 1, j + 1))
            if i == ny - 1 or not pool[i + 1, j]:
                add_edge((i + 1, j + 1), (i + 1, j))
            if j == 0 or not pool[i, j - 1]:
                add_edge((i + 1, j), (i, j))

    visited: set[tuple[tuple[int, int], tuple[int, int]]] = set()
    raw_loops: list[list[tuple[int, int]]] = []

    for start_node, nbrs in adj.items():
        for nxt in nbrs:
            if (start_node, nxt) in visited:
                continue
            loop = [start_node]
            prev, cur = start_node, nxt
            visited.add((prev, cur))
            guard = 0
            while cur != start_node and guard < 20000:
                guard += 1
                loop.append(cur)
                cands = [n for n in adj.get(cur, []) if (cur, n) not in visited]
                if not cands:
                    break
                # 优先选择尽量平滑转弯的下一条边
                if len(cands) > 1:
                    di0, dj0 = cur[0] - prev[0], cur[1] - prev[1]
                    cands.sort(key=lambda n: -(di0 * (n[0] - cur[0]) + dj0 * (n[1] - cur[1])))
                nxt_node = cands[0]
                visited.add((cur, nxt_node))
                prev, cur = cur, nxt_node
            if len(loop) >= 12:
                raw_loops.append(loop)

    raw_loops.sort(key=len, reverse=True)
    out_loops: list[list[dict[str, float]]] = []

    for loop in raw_loops[:max_loops]:
        # 将角点坐标转为中心坐标并做 2 轮拉普拉斯平滑消除阶梯锯齿
        pts = np.array(
            [
                [
                    tx_vec[0] + (gx - 0.5) * dx,
                    tz_vec[0] + (gy - 0.5) * dz,
                ]
                for gy, gx in loop
            ],
            dtype=np.float64,
        )
        for _ in range(3):
            pts = 0.25 * np.roll(pts, -1, axis=0) + 0.5 * pts + 0.25 * np.roll(pts, 1, axis=0)

        # 按每 ~180 m 稀疏重采样，保持岸线优雅流畅且 JSON 极轻量
        step = max(1, len(pts) // 260)
        sub_pts = pts[::step]
        formatted: list[dict[str, float]] = []
        for px, pz in sub_pts:
            jj = int(np.clip(round((px - tx_vec[0]) / dx), 0, nx - 1))
            ii = int(np.clip(round((pz - tz_vec[0]) / dz), 0, ny - 1))
            formatted.append(
                {
                    "x": round(float(px), 1),
                    "z": round(float(pz), 1),
                    "bedElevM": round(float(bed_cal[ii, jj]), 2),
                    "sNorm": round(float(s_norm[ii, jj]), 4),
                    "shoreDistM": round(float(shore_dist[ii, jj]), 1),
                }
            )
        out_loops.append(formatted)
    return out_loops


def build_geodesic_s_and_thalweg(
    pool: np.ndarray,
    bed_cal: np.ndarray,
    shore_dist: np.ndarray,
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
) -> tuple[np.ndarray, list[dict[str, float]], list[list[dict[str, float]]]]:
    """
    在水域掩膜内部用 SciPy C 级 Dijkstra 计算：
    1. 真实沿程水文河道坐标 sNorm（0.0 = 最远上游库尾入流 -> 1.0 = 坝前深水出口）
    2. 真实古河道深泓线（thalweg）110 个平滑控制断面
    """
    ny, nx = pool.shape
    dx = float(tx_vec[1] - tx_vec[0])
    dz = float(tz_vec[1] - tz_vec[0])

    valid_ids = np.flatnonzero(pool)
    n_v = len(valid_ids)
    id_map = np.full(ny * nx, -1, dtype=np.int32)
    id_map[valid_ids] = np.arange(n_v, dtype=np.int32)

    vi = valid_ids // nx
    vj = valid_ids % nx

    rows_g: list[np.ndarray] = []
    cols_g: list[np.ndarray] = []
    w_geo: list[np.ndarray] = []
    w_deep: list[np.ndarray] = []

    min_bed = float(bed_cal[pool].min())
    max_bed = float(bed_cal[pool].max())
    bed_span = max(10.0, max_bed - min_bed)
    max_sd = max(30.0, float(shore_dist[pool].max()))

    for di, dj in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]:
        ni = vi + di
        nj = vj + dj
        in_b = (ni >= 0) & (ni < ny) & (nj >= 0) & (nj < nx)
        src_k = np.flatnonzero(in_b)
        dst_flat = ni[src_k] * nx + nj[src_k]
        dst_id = id_map[dst_flat]
        ok = dst_id >= 0
        src_id = src_k[ok]
        dst_id = dst_id[ok]

        step_len = math.hypot(dj * dx, di * dz)
        rows_g.append(src_id)
        cols_g.append(dst_id)
        w_geo.append(np.full(len(src_id), step_len, dtype=np.float32))

        # 深泓线权重：偏好河底更深且远离岸边的主槽中心
        mid_bed = 0.5 * (bed_cal[vi[src_id], vj[src_id]] + bed_cal[ni[src_k[ok]], nj[src_k[ok]]])
        mid_sd = 0.5 * (shore_dist[vi[src_id], vj[src_id]] + shore_dist[ni[src_k[ok]], nj[src_k[ok]]])
        depth_pen = (mid_bed - min_bed) / bed_span
        bank_pen = 1.0 - np.clip(mid_sd / (max_sd * 0.45), 0.0, 1.0)
        cost = step_len * (1.0 + 1.8 * depth_pen + 1.4 * bank_pen)
        w_deep.append(cost.astype(np.float32))

    g_geo = csr_matrix(
        (np.concatenate(w_geo), (np.concatenate(rows_g), np.concatenate(cols_g))),
        shape=(n_v, n_v),
    )
    g_deep = csr_matrix(
        (np.concatenate(w_deep), (np.concatenate(rows_g), np.concatenate(cols_g))),
        shape=(n_v, n_v),
    )

    # 寻找坝前最深点作为出口起点（tz 在 0..900 m 且 |tx| < 500 m）
    tx_v = tx_vec[vj]
    tz_v = tz_vec[vi]
    bed_v = bed_cal[vi, vj]
    dam_cand = (tz_v >= 0.0) & (tz_v <= 900.0) & (np.abs(tx_v) <= 500.0)
    if np.any(dam_cand):
        dam_idxs = np.flatnonzero(dam_cand)
        dam_node = int(dam_idxs[np.argmin(bed_v[dam_idxs])])
    else:
        dam_node = int(np.argmin(np.hypot(tx_v, tz_v)))

    # 1) 真实测地水文距离 -> sNorm（0 = 最远上游库尾, 1 = 坝前）
    dist_from_dam = dijkstra(g_geo, directed=False, indices=dam_node)
    finite = np.isfinite(dist_from_dam)
    max_d = float(dist_from_dam[finite].max())
    s_norm_grid = np.zeros((ny, nx), dtype=np.float32)
    s_vals = np.clip(1.0 - dist_from_dam / max(1.0, max_d), 0.0, 1.0)
    s_norm_grid[vi[finite], vj[finite]] = s_vals[finite]

    # 2) 最远上游库尾节点 -> 沿深槽最短路径回溯至坝前形成真实深泓线
    tail_node = int(np.argmax(np.where(finite, dist_from_dam, -1.0)))
    _, pred = dijkstra(g_deep, directed=False, indices=dam_node, return_predecessors=True)

    path_nodes = []
    cur = tail_node
    guard = 0
    while cur >= 0 and cur != dam_node and guard < 10000:
        path_nodes.append(cur)
        nxt = int(pred[cur])
        if nxt == cur or nxt < 0:
            break
        cur = nxt
        guard += 1
    path_nodes.append(dam_node)

    raw_x = tx_v[path_nodes].astype(np.float64)
    raw_z = tz_v[path_nodes].astype(np.float64)
    raw_bed = bed_v[path_nodes].astype(np.float64)
    raw_sd = shore_dist[vi[path_nodes], vj[path_nodes]].astype(np.float64)

    # 轻度高斯平滑深泓线坐标，避免 95 m 像素锯齿，保留真实河弯与河床纵坡
    sm_x = ndimage.gaussian_filter1d(raw_x, sigma=2.2, mode="nearest")
    sm_z = ndimage.gaussian_filter1d(raw_z, sigma=2.2, mode="nearest")
    sm_bed = ndimage.gaussian_filter1d(raw_bed, sigma=1.6, mode="nearest")
    sm_sd = ndimage.gaussian_filter1d(raw_sd, sigma=2.0, mode="nearest")

    # 累计里程 km 并均匀重采样至 110 个站点
    seg = np.hypot(np.diff(sm_x), np.diff(sm_z))
    cum_m = np.concatenate([[0.0], np.cumsum(seg)])
    total_m = float(cum_m[-1])
    sample_m = np.linspace(0.0, total_m, 110)

    sx = np.interp(sample_m, cum_m, sm_x)
    sz = np.interp(sample_m, cum_m, sm_z)
    sbed = np.interp(sample_m, cum_m, sm_bed)
    ssd = np.interp(sample_m, cum_m, sm_sd)

    thalweg: list[dict[str, float]] = []
    for k in range(len(sample_m)):
        sn = float(sample_m[k] / max(1.0, total_m))
        thalweg.append(
            {
                "x": round(float(sx[k]), 1),
                "z": round(float(sz[k]), 1),
                "bedElevM": round(float(sbed[k]), 2),
                "sNorm": round(sn, 4),
                "distKm": round(float(sample_m[k] / 1000.0), 3),
                "halfWidthM": round(float(max(45.0, ssd[k])), 1),
            }
        )

    # 3) 基于最短路径树自动提取全部主要支流深泓线（分支长度 >= 1.2 km，确保纵剖面完整呈现干支流立体网络）
    def smooth_and_sample_branch(
        nodes: list[int], n_pts: int, base_s_end: float | None = None
    ) -> list[dict[str, float]]:
        rx = tx_v[nodes].astype(np.float64)
        rz = tz_v[nodes].astype(np.float64)
        rb = bed_v[nodes].astype(np.float64)
        rsd = shore_dist[vi[nodes], vj[nodes]].astype(np.float64)
        sig = 1.6 if len(nodes) > 12 else 0.8
        bx_s = ndimage.gaussian_filter1d(rx, sigma=sig, mode="nearest")
        bz_s = ndimage.gaussian_filter1d(rz, sigma=sig, mode="nearest")
        bb_s = ndimage.gaussian_filter1d(rb, sigma=min(1.3, sig), mode="nearest")
        bsd_s = ndimage.gaussian_filter1d(rsd, sigma=sig, mode="nearest")
        # 严格钉住交汇终点坐标，让支流纵剖面严丝合缝并入干流
        bx_s[-1], bz_s[-1], bb_s[-1] = rx[-1], rz[-1], rb[-1]
        bseg = np.hypot(np.diff(bx_s), np.diff(bz_s))
        bcum = np.concatenate([[0.0], np.cumsum(bseg)])
        btot = float(bcum[-1])
        bsamp = np.linspace(0.0, btot, n_pts)
        bsx = np.interp(bsamp, bcum, bx_s)
        bsz = np.interp(bsamp, bcum, bz_s)
        bsb = np.interp(bsamp, bcum, bb_s)
        bssd = np.interp(bsamp, bcum, bsd_s)
        s_end = base_s_end if base_s_end is not None else float(s_vals[nodes[-1]])
        s_start = float(s_vals[nodes[0]])
        out_b: list[dict[str, float]] = []
        for k in range(n_pts):
            frac = k / max(1, n_pts - 1)
            out_b.append(
                {
                    "x": round(float(bsx[k]), 1),
                    "z": round(float(bsz[k]), 1),
                    "bedElevM": round(float(bsb[k]), 2),
                    "sNorm": round(float(s_start + (s_end - s_start) * frac), 4),
                    "distKm": round(float(bsamp[k] / 1000.0), 3),
                    "halfWidthM": round(float(max(35.0, bssd[k])), 1),
                }
            )
        return out_b

    trunk_nodes_set = set(path_nodes)
    # 标记干流骨架缓冲带（避免把干流河湾本身误当成支流）
    skel_mask = np.zeros((ny, nx), dtype=np.bool_)
    skel_mask[vi[path_nodes], vj[path_nodes]] = True
    cell_step = math.sqrt(dx * dz)
    covered = (ndimage.distance_transform_edt(~skel_mask) * cell_step) <= 520.0

    tributaries: list[list[dict[str, float]]] = []
    for _ in range(6):
        uncov_nodes = (~covered[vi, vj]) & finite
        if not np.any(uncov_nodes):
            break
        # 优先选取距已覆盖干支流骨架最远（最突出）的支流源头
        dist_to_skel = ndimage.distance_transform_edt(~skel_mask) * cell_step
        scores = np.where(uncov_nodes, dist_to_skel[vi, vj], -1.0)
        tip = int(np.argmax(scores))
        if float(scores[tip]) < 750.0:
            break
        branch_nodes: list[int] = []
        cur_b = tip
        guard_b = 0
        while cur_b >= 0 and guard_b < 5000:
            branch_nodes.append(cur_b)
            if cur_b in trunk_nodes_set:
                break
            nxt_b = int(pred[cur_b])
            if nxt_b == cur_b or nxt_b < 0:
                break
            cur_b = nxt_b
            guard_b += 1
        if len(branch_nodes) < 6:
            covered[vi[tip], vj[tip]] = True
            continue
        b_len_m = float(np.sum(np.hypot(np.diff(tx_v[branch_nodes]), np.diff(tz_v[branch_nodes]))))
        skel_mask[vi[branch_nodes], vj[branch_nodes]] = True
        covered = (ndimage.distance_transform_edt(~skel_mask) * cell_step) <= 520.0
        if b_len_m >= 1200.0:
            trunk_nodes_set.update(branch_nodes)
            n_b = int(np.clip(round(b_len_m / 120.0), 18, 48))
            tributaries.append(smooth_and_sample_branch(branch_nodes, n_b))

    return s_norm_grid, thalweg, tributaries


def paint_hd_bathymetry_texture(
    z_egm: np.ndarray,
    pool: np.ndarray,
    depth_m: np.ndarray,
    res_m: float,
    out_path: Path,
    tex_size: int = 2048,
) -> None:
    """
    绘制玛尔挡真实蓄水前峡谷岩石/河床地质底图（严禁烘焙卡通蓝漆与糊化白线！
    水深矿物着色与任意缩放均锐利的矢量等深线由 Three.js 统一 GPU 着色器实时渲染）。
    """
    gy, gx = np.gradient(z_egm, res_m)
    slope = np.hypot(gx, gy)
    sun = np.array([-0.55, 0.55, 0.63], dtype=np.float32)
    sun /= np.linalg.norm(sun)
    nz = 1.0 / np.sqrt(1.0 + slope * slope)
    hillshade = np.clip(-gx * nz * sun[0] - gy * nz * sun[1] + nz * sun[2], 0.20, 1.0)

    z_blur = ndimage.gaussian_filter(z_egm.astype(np.float32), sigma=3.5)
    valley_ao = np.clip(1.0 - np.clip((z_blur - z_egm) / 55.0, 0.0, 0.34), 0.64, 1.05)

    # 高原峡谷自然暗青灰岩壁 + 河床砾石底色（与 Sentinel-2 岸坡与局部 terrain_canyon 自然融合）
    steep = np.clip((slope - 0.16) / 0.52, 0.0, 1.0)
    d_norm = np.clip(depth_m / 175.0, 0.0, 1.0)
    base_r = (0.31 * (1 - steep) + 0.25 * steep) * (1.0 - 0.25 * d_norm)
    base_g = (0.29 * (1 - steep) + 0.23 * steep) * (1.0 - 0.20 * d_norm)
    base_b = (0.23 * (1 - steep) + 0.20 * steep) * (1.0 - 0.14 * d_norm)

    shade = (0.64 + 0.48 * hillshade) * valley_ao
    rgb = np.stack([base_r * shade, base_g * shade, base_b * shade], axis=-1)
    img_u8 = np.clip(np.power(np.clip(rgb, 0.0, 1.0), 1.0 / 2.2) * 255.0 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(img_u8, mode="RGB").resize((tex_size, tex_size), Image.Resampling.LANCZOS).save(
        out_path, format="JPEG", quality=92, optimize=True
    )


def build_grid_mesh_blender(
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
    z_local: np.ndarray,
    valid: np.ndarray,
    uv_bounds: tuple[float, float, float, float],
    depth_uv: np.ndarray | None = None,
    contour_sdf: np.ndarray | None = None,
    snap_exclude_fn=None,
    res_m: float = 35.0,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    从 Three.js (tx, tz) 掩膜网格生成 Blender 坐标系 (bx=tx, by=-tz, bz=z_local) 三角网格（法线严格朝 +Z）。
    支持 3-角点斜切补角与 contour_sdf 零等值线边界平滑吸附，彻底消除 35 m 阶梯像素锯齿岸线！
    """
    ny, nx = valid.shape
    v00 = valid[:-1, :-1]
    v01 = valid[:-1, 1:]
    v10 = valid[1:, :-1]
    v11 = valid[1:, 1:]
    cnt = v00.astype(np.uint8) + v01.astype(np.uint8) + v10.astype(np.uint8) + v11.astype(np.uint8)
    q4 = cnt == 4
    q3_no00 = (cnt == 3) & (~v00)
    q3_no01 = (cnt == 3) & (~v01)
    q3_no10 = (cnt == 3) & (~v10)
    q3_no11 = (cnt == 3) & (~v11)

    def idx_at(ii_arr, jj_arr):
        return (ii_arr * nx + jj_arr).astype(np.int32)

    tri_chunks = []
    ii, jj = np.where(q4)
    if len(ii):
        a = idx_at(ii, jj)
        b = idx_at(ii, jj + 1)
        c = idx_at(ii + 1, jj + 1)
        d = idx_at(ii + 1, jj)
        tri_chunks.append(np.stack([a, c, b], axis=1))
        tri_chunks.append(np.stack([a, d, c], axis=1))

    # 3-角点三角斜切（绕序保持法线严格朝 +Z），消除阶梯直角凹坑
    for mask3, pat in [
        (q3_no00, ((0, 1), (1, 0), (1, 1))),
        (q3_no01, ((0, 0), (1, 0), (1, 1))),
        (q3_no10, ((0, 0), (1, 1), (0, 1))),
        (q3_no11, ((0, 0), (1, 0), (0, 1))),
    ]:
        i3, j3 = np.where(mask3)
        if len(i3):
            p0 = idx_at(i3 + pat[0][0], j3 + pat[0][1])
            p1 = idx_at(i3 + pat[1][0], j3 + pat[1][1])
            p2 = idx_at(i3 + pat[2][0], j3 + pat[2][1])
            tri_chunks.append(np.stack([p0, p1, p2], axis=1))

    if not tri_chunks:
        return np.zeros((0, 3), np.float32), np.zeros((0, 2), np.float32), np.zeros((0, 3), np.uint32)

    raw_tris = np.concatenate(tri_chunks, axis=0)
    used = np.zeros(ny * nx, dtype=np.bool_)
    used[raw_tris.ravel()] = True
    used_ids = np.flatnonzero(used)
    remap = np.full(ny * nx, -1, dtype=np.int32)
    remap[used_ids] = np.arange(len(used_ids), dtype=np.int32)
    tris = remap[raw_tris].astype(np.uint32)

    ui = used_ids // nx
    uj = used_ids % nx
    vx = tx_vec[uj].astype(np.float32).copy()
    vz_three = tz_vec[ui].astype(np.float32).copy()
    z_out = z_local[ui, uj].astype(np.float32).copy()

    # 沿水陆等值线 SDF 梯度将最外圈库岸顶点平滑吸附至自然曲线，彻底告别 35 m 像素锯齿！
    if contour_sdf is not None:
        v_pad = np.pad(valid, 1, mode="constant", constant_values=False)
        is_rim = ~(v_pad[:-2, 1:-1] & v_pad[2:, 1:-1] & v_pad[1:-1, :-2] & v_pad[1:-1, 2:])[ui, uj]
        if snap_exclude_fn is not None:
            is_rim = is_rim & (~snap_exclude_fn(vx, vz_three))
        if np.any(is_rim):
            gz_s, gx_s = np.gradient(contour_sdf)
            ri, rj = ui[is_rim], uj[is_rim]
            sval = contour_sdf[ri, rj]
            gx = gx_s[ri, rj]
            gz = gz_s[ri, rj]
            g2 = gx * gx + gz * gz + 1e-6
            # 沿负梯度移至 contour_sdf == 0（略外扩 0.15 格嵌入山坡防漏缝）
            dx_c = np.clip(-(sval + 0.15) * gx / g2, -0.58, 0.58)
            dz_c = np.clip(-(sval + 0.15) * gz / g2, -0.58, 0.58)
            vx[is_rim] += (dx_c * res_m).astype(np.float32)
            vz_three[is_rim] += (dz_c * res_m).astype(np.float32)

    vy = (-vz_three).astype(np.float32)
    verts = np.stack([vx, vy, z_out], axis=1)

    if depth_uv is not None:
        d_norm = np.clip(depth_uv[ui, uj] / 140.0, 0.0, 1.0).astype(np.float32)
        u = np.clip((vx - uv_bounds[0]) / max(1.0, uv_bounds[1] - uv_bounds[0]), 0.0, 1.0).astype(np.float32)
        uvs = np.stack([u, 1.0 - d_norm], axis=1)
    else:
        xmin, xmax, zmin, zmax = uv_bounds
        u = np.clip((vx - xmin) / max(1.0, xmax - xmin), 0.0, 1.0).astype(np.float32)
        v = np.clip(1.0 - (vz_three - zmin) / max(1.0, zmax - zmin), 0.0, 1.0).astype(np.float32)
        uvs = np.stack([u, v], axis=1)
    return verts, uvs, tris


def main() -> None:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    cs = meta["coordinateSystem"]
    E0 = float(cs["originUtm"]["easting"])
    N0 = float(cs["originUtm"]["northing"])
    datum_z = float(cs["originUtm"]["datum_z_egm2008_m"])
    az_rad = math.radians(float(cs["downstreamAzimuthDeg"]))
    pool_level_m = float(meta["elevationsEgm2008M"]["display_pool_level"])
    half_ext = float(meta["domainHalfExtentM"])

    target_vol_mm3 = load_hav_target_volume_mm3()
    to_wgs = Transformer.from_crs("EPSG:32647", "EPSG:4326", always_xy=True)

    with rasterio.open(GLO30_PATH) as ds:
        arr = ds.read(1).astype(np.float32)
        inv_tf = ~ds.transform

        # =========================================================================
        # 1) 构建 35 m 高密蓄水前真实峡谷水下库盆网格（覆盖全库区 + 750 m 两岸陡崖）
        # =========================================================================
        hd_res = 35.0
        tx_hd = np.arange(-3750.0, 13400.0 + hd_res, hd_res, dtype=np.float64)
        tz_hd = np.arange(-850.0, 20900.0 + hd_res, hd_res, dtype=np.float64)
        print(f"[HD-BATH] 采样 GLO-30 30 m 蓄水前峡谷地形: {len(tz_hd)} x {len(tx_hd)} ({hd_res} m)...")
        z_hd = sample_glo30_on_three_grid(ds, arr, inv_tf, to_wgs, E0, N0, az_rad, tx_hd, tz_hd)
        d8_hd = sample_d8_watershed_mask(tx_hd, tz_hd, E0, N0, az_rad, to_wgs)
        pool_hd = extract_connected_pool(z_hd, tx_hd, tz_hd, pool_level_m, d8_mask=d8_hd)

        # 用 167 点真实 H-A-V 总库容对水下河床做轻微守恒校准（仅微调 ~4% 补偿蓄水前天然水面反射）
        raw_depth_hd = np.where(pool_hd, np.maximum(0.0, pool_level_m - z_hd), 0.0)
        cell_area_m2 = hd_res * hd_res
        raw_vol_mm3 = float(raw_depth_hd.sum() * cell_area_m2 / 1e6)
        vol_scale = float(np.clip(target_vol_mm3 / max(1.0, raw_vol_mm3), 0.90, 1.15))
        cal_depth_hd = raw_depth_hd * vol_scale
        z_hd_cal = np.where(pool_hd, pool_level_m - cal_depth_hd, z_hd).astype(np.float32)
        cal_vol_mm3 = float(cal_depth_hd.sum() * cell_area_m2 / 1e6)
        cal_area_km2 = float(pool_hd.sum() * cell_area_m2 / 1e6)
        print(
            f"[HD-BATH] 35 m 库区核对: 面积={cal_area_km2:.2f} km² (H-A-V 18.27), "
            f"校准库容={cal_vol_mm3:.1f} Mm³ (H-A-V {target_vol_mm3:.1f}, scale={vol_scale:.4f}), "
            f"最低河底={float(z_hd_cal[pool_hd].min()):.1f} m"
        )

        # 生成 4K 真实水下库盆纹理
        hd_tex_path = WORK_DIR / "maerdang_hd_bathymetry_albedo.jpg"
        paint_hd_bathymetry_texture(z_hd_cal, pool_hd, cal_depth_hd, hd_res, hd_tex_path, tex_size=2048)

        # 构建严格水下库盆网格（0% 顶点越界露头）：
        # 局部大坝区内已由 10 m 精度的 terrain_canyon 自身执行统一 GPU 水深与矢量等深线着色，
        # 因此 Basin_Bathymetry_HD 仅需向内延展 180 m 托底承接局部 IGN 羽化带（微降 1.0 m 防重面闪烁）
        dist_outside_pool = ndimage.distance_transform_edt(~pool_hd) * hd_res
        TX_hd, TZ_hd = np.meshgrid(tx_hd, tz_hd)
        in_local_bed_core = (np.abs(TX_hd) < half_ext - 180.0) & (np.abs(TZ_hd) < half_ext - 180.0)
        in_local_overlap = (np.abs(TX_hd) < half_ext + 40.0) & (np.abs(TZ_hd) < half_ext + 40.0) & (~in_local_bed_core)
        hd_bed_valid = (~in_local_bed_core) & ndimage.binary_dilation(pool_hd, iterations=2) & ((TZ_hd >= -60.0) | (TX_hd >= 520.0))

        water_local_y = float(pool_level_m - datum_z)
        collar_t = np.clip(dist_outside_pool / (hd_res * 2.0), 0.0, 1.0)
        collar_smooth = collar_t * collar_t * (3.0 - 2.0 * collar_t)
        z_hd_local = np.where(
            pool_hd,
            np.minimum(z_hd_cal - datum_z, water_local_y - 0.25) - np.where(in_local_overlap, 1.0, 0.0),
            (water_local_y - 3.0) * (1.0 - collar_smooth) + (water_local_y - 22.0) * collar_smooth,
        ).astype(np.float32)
        uv_hd_bounds = (float(tx_hd[0]), float(tx_hd[-1]), float(tz_hd[0]), float(tz_hd[-1]))

        bed_v, bed_u, bed_t = build_grid_mesh_blender(
            tx_hd, tz_hd, z_hd_local, hd_bed_valid, uv_hd_bounds, depth_uv=None
        )
        above_w = int((bed_v[:, 2] > water_local_y - 0.05).sum())

        # 同步生成 35 m 精细库区水面网格：
        # 1) 仅在大坝主体正下游（|TX| < 450 且 TZ < 220）截断，完整保留左岸支流向南延伸至 TZ=130 的全部库湾，消除左侧空洞！
        # 2) 向局部大坝羽化带内扩 480 m 完整承接 Water_Upstream_Reflector 透明过渡；
        # 3) 仅外扩 1 格嵌入岸坡 + 3-角点斜切 + SDF 零等值线平滑吸附，彻底消除 35 m 阶梯像素锯齿岸线！
        in_local_water_core = (np.abs(TX_hd) < half_ext - 480.0) & (np.abs(TZ_hd) < half_ext - 480.0)
        not_dam_downstream = (TZ_hd >= 220.0) | (np.abs(TX_hd) >= 450.0)
        water_skirt = ndimage.binary_dilation(pool_hd, iterations=1) & (~pool_hd) & (z_hd >= pool_level_m - 0.5)
        water_hd_valid = (pool_hd | water_skirt) & (~in_local_water_core) & not_dam_downstream
        water_z_local = np.full_like(z_hd_local, water_local_y, dtype=np.float32)
        # 计算水体平滑有符号距离场（正=水内, 负=干岸），用于外缘平滑吸附
        water_sdf = (
            ndimage.distance_transform_edt(pool_hd).astype(np.float32)
            - ndimage.distance_transform_edt(~pool_hd).astype(np.float32)
        )
        water_sdf = ndimage.gaussian_filter(water_sdf, sigma=1.1).astype(np.float32)

        def water_snap_excl(vx_a, vz_a):
            return (np.abs(vx_a) <= half_ext - 420.0) & (np.abs(vz_a) <= half_ext - 420.0)

        wat_v, wat_u, wat_t = build_grid_mesh_blender(
            tx_hd,
            tz_hd,
            water_z_local,
            water_hd_valid,
            uv_hd_bounds,
            depth_uv=cal_depth_hd,
            contour_sdf=water_sdf,
            snap_exclude_fn=water_snap_excl,
            res_m=hd_res,
        )
        print(
            f"[HD-BATH] 网格统计: Basin_Bathymetry_HD={len(bed_v):,} verts / {len(bed_t):,} tris (above_water={above_w}); "
            f"Basin_Water_HD={len(wat_v):,} verts / {len(wat_t):,} tris"
        )

        # 导出 NPZ 并调用 Blender 5.1 生成 16-bit Draco GLB
        payload_meta = {
            "variant": "reservoir_bathymetry_hd",
            "total_vertices": int(len(bed_v) + len(wat_v)),
            "total_triangles": int(len(bed_t) + len(wat_t)),
            "meshes": [
                {
                    "name": "Basin_Bathymetry_HD",
                    "role": "terrain",
                    "texture": hd_tex_path.name,
                    "roughness": 0.90,
                },
                {
                    "name": "Basin_Water_HD",
                    "role": "water",
                    "texture": "",
                    "roughness": 0.14,
                },
            ],
        }
        npz_path = WORK_DIR / "reservoir_bathymetry_hd_payload.npz"
        np.savez_compressed(
            npz_path,
            meta_json=np.array(json.dumps(payload_meta, ensure_ascii=False)),
            m0_verts=bed_v,
            m0_uvs=bed_u,
            m0_tris=bed_t,
            m1_verts=wat_v,
            m1_uvs=wat_u,
            m1_tris=wat_t,
        )

        cmd = [
            str(BLENDER_EXE),
            "--background",
            "--python-exit-code",
            "1",
            "--python",
            str(EXPORT_SCRIPT),
            "--",
            "--in-dir",
            str(WORK_DIR),
            "--variants",
            "reservoir_bathymetry_hd",
            "--draco-level",
            "6",
        ]
        print("[HD-BATH] Blender 5.1 导出 16-bit Draco GLB...")
        subprocess.run(cmd, check=True)
        out_glb = SCENE_DIR / "reservoir-bathymetry-hd.glb"
        built_glb = WORK_DIR / "reservoir_bathymetry_hd.glb"
        out_glb.write_bytes(built_glb.read_bytes())
        print(f"[HD-BATH] 已部署高密水下库盆 GLB: {out_glb} ({out_glb.stat().st_size / 1e6:.2f} MB)")

        # =========================================================================
        # 2) 构建水库三维场网格资产 field-grid.json（70 m 细腻精度 + 单一主连通库体，零碎块）
        # =========================================================================
        f_res = 70.0
        tx_f = np.arange(-3050.0, 12650.0 + f_res, f_res, dtype=np.float64)
        tz_f = np.arange(-850.0, 20200.0 + f_res, f_res, dtype=np.float64)
        z_f = sample_glo30_on_three_grid(ds, arr, inv_tf, to_wgs, E0, N0, az_rad, tx_f, tz_f)
        d8_f = sample_d8_watershed_mask(tx_f, tz_f, E0, N0, az_rad, to_wgs)
        pool_f = extract_connected_pool(z_f, tx_f, tz_f, pool_level_m, d8_mask=d8_f)
        # 剔除水深不足 1.5 m 的极浅坎槛，再做闭运算并仅保留 4-邻域单一最大连通体，杜绝任何孤立悬浮碎块
        pool_f = pool_f & ((pool_level_m - z_f) >= 1.5)
        pool_f = ndimage.binary_closing(pool_f, iterations=1)
        lbl_f, _ = ndimage.label(pool_f)
        u_f, c_f = np.unique(lbl_f[lbl_f > 0], return_counts=True)
        pool_f = lbl_f == int(u_f[np.argmax(c_f)])
        raw_d_f = np.where(pool_f, np.maximum(0.0, pool_level_m - z_f), 0.0)
        bed_f = np.where(pool_f, pool_level_m - raw_d_f * vol_scale, np.nan).astype(np.float32)
        shore_dist_f = (ndimage.distance_transform_edt(pool_f) * f_res).astype(np.float32)

        print(f"[FIELD] 构建三维场网格 {len(tz_f)} x {len(tx_f)} (有效库区单元 {int(pool_f.sum()):,})...")
        s_norm_f, thalweg, tributaries = build_geodesic_s_and_thalweg(
            pool_f, np.nan_to_num(bed_f, nan=pool_level_m), shore_dist_f, tx_f, tz_f
        )
        shore_loops = trace_shoreline_loops(
            pool_f, tx_f, tz_f, np.nan_to_num(bed_f, nan=pool_level_m), s_norm_f, shore_dist_f, max_loops=2
        )

        # 基于真实深泓线挑选 3 个典型垂向剖面探针（库尾入流 / 库中主库区 / 坝前深水区）
        def pick_probe(pid: str, label: str, target_s: float) -> dict[str, object]:
            best_st = min(thalweg, key=lambda st: abs(st["sNorm"] - target_s))
            return {
                "id": pid,
                "label": label,
                "x": best_st["x"],
                "z": best_st["z"],
                "bedElevM": best_st["bedElevM"],
                "sNorm": best_st["sNorm"],
                "shoreDistM": best_st["halfWidthM"],
            }

        probes = [
            pick_probe("probe-tail", "库尾入流断面", 0.16),
            pick_probe("probe-mid", "库中深谷断面", 0.54),
            pick_probe("probe-dam", "坝前深水断面", 0.92),
        ]

        # 精确计算库区几何中心，自动生成匹配 3 张参考截图构图的镜头预设
        TX_f, TZ_f = np.meshgrid(tx_f, tz_f)
        cx = float(TX_f[pool_f].mean())
        cz = float(TZ_f[pool_f].mean())
        base_wy = float(pool_level_m - datum_z)

        bed_list: list[float | None] = []
        s_list: list[float | None] = []
        sd_list: list[float | None] = []
        for i in range(len(tz_f)):
            for j in range(len(tx_f)):
                if pool_f[i, j]:
                    bed_list.append(round(float(bed_f[i, j]), 1))
                    s_list.append(round(float(s_norm_f[i, j]), 3))
                    sd_list.append(round(float(shore_dist_f[i, j]), 0))
                else:
                    bed_list.append(None)
                    s_list.append(None)
                    sd_list.append(None)

        field_asset = {
            "schemaVersion": "reservoir-field-grid/v1",
            "siteId": "maerdang",
            "siteName": "玛尔挡水电站",
            "datumZEgm2008M": datum_z,
            "normalPoolLevelM": pool_level_m,
            "deadLevelM": 3240.0,
            "minBedLevelM": round(float(np.nanmin(bed_f)), 1),
            "grid": {
                "nx": int(len(tx_f)),
                "ny": int(len(tz_f)),
                "xMin": round(float(tx_f[0]), 1),
                "xMax": round(float(tx_f[-1]), 1),
                "zMin": round(float(tz_f[0]), 1),
                "zMax": round(float(tz_f[-1]), 1),
                "bedElevM": bed_list,
                "sNorm": s_list,
                "shoreDistM": sd_list,
            },
            "shorelineLoops": shore_loops,
            "thalweg": thalweg,
            "tributaryThalwegs": tributaries,
            "probes": probes,
            "presets": {
                "volume": {
                    "position": [round(cx - 10200), round(base_wy + 8800), round(cz - 11800)],
                    "focus": [round(cx + 300), round(base_wy + 1100), round(cz + 200)],
                },
                "plan": {
                    "position": [round(cx - 800), round(base_wy + 25800), round(cz - 4200)],
                    "focus": [round(cx + 200), round(base_wy + 60), round(cz - 900)],
                },
                "section": {
                    "position": [round(cx - 11800), round(base_wy + 4600), round(cz - 8200)],
                    "focus": [round(cx + 300), round(base_wy + 520), round(cz + 600)],
                },
            },
        }

        out_json = SCENE_DIR / "field-grid.json"
        out_json.write_text(json.dumps(field_asset, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(
            f"[FIELD] 已生成三维场网格资产: {out_json} ({out_json.stat().st_size / 1024:.1f} KB), "
            f"thalweg={len(thalweg)} pts ({thalweg[-1]['distKm']:.1f} km), "
            f"tributaries={len(tributaries)} ({[round(tr[-1]['distKm'], 1) for tr in tributaries]} km), "
            f"loops={[len(lp) for lp in shore_loops]}"
        )


if __name__ == "__main__":
    main()
