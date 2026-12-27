#!/usr/bin/env python3
"""
ReservoirTwin 完整流域多尺度三维网格与纹理生产脚本（步骤 1：GIS 预处理与网格构建）
运行环境：本机 py_tools (Python 3.11 + numpy / scipy / rasterio / pyproj / shapely / PIL)

核心特性：
1. 严格仅在 D8 集水流域掩膜内建网，流域范围外零顶点；
2. 保留原始 90 m DEM 完整数据，精确统计 90 m 基线拓扑与显存开销，并支持生成 180 m / 270 m / 500 m
   均匀网格及 multi_res_mosaic（整倍谐波多分辨率镶嵌）方案进行实测对比；
3. 融合 HydroLAKES + WISE-Flood Bathymetry.py 水深与正常展示水位连通库容，生成连续无台阶的水下库盆
   及全库区三维水面；
4. 与现有 1:1 局部精细枢纽地形（Terrain_FABDEM，±domainHalfExtentM）逐点配准、边界羽化无缝融合。
"""

import argparse
import json
import math
import os
import subprocess
import time
import tracemalloc

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.features import rasterize
from scipy import ndimage
from scipy.spatial import cKDTree
from shapely.geometry import shape

REPO_ROOT = r"D:\a_lp\ReservoirTwin"


def smooth_valid_dem(dem: np.ndarray, valid: np.ndarray, kernel_px: int) -> np.ndarray:
    """在流域掩膜内部做归一化均值滤波，避免粗网格降采样混叠且不引入 NoData 边界污染。"""
    if kernel_px <= 1:
        return np.where(valid, dem, np.nan).astype(np.float32)
    num = ndimage.uniform_filter(np.where(valid, dem, 0.0).astype(np.float32), size=kernel_px, mode="nearest")
    den = ndimage.uniform_filter(valid.astype(np.float32), size=kernel_px, mode="nearest")
    return np.where(den > 1e-4, num / np.maximum(den, 1e-4), np.nan).astype(np.float32)


def sample_raster_to_local_grid(
    bx_vec: np.ndarray,
    by_vec: np.ndarray,
    E0: float,
    N0: float,
    az_rad: float,
    to_wgs: Transformer,
    inv_tf,
    dem_smooth: np.ndarray,
    valid_src: np.ndarray,
    bath_src: np.ndarray | None = None,
    bath_inv_tf=None,
    lakes_mask_src: np.ndarray | None = None,
    sdf_src: np.ndarray | None = None,
):
    """分条带将 WGS84 90 m 栅格精确映射到局部旋转 Blender (bx, by) 规则网格。"""
    ny, nx = len(by_vec), len(bx_vec)
    c, s = math.cos(az_rad), math.sin(az_rad)
    H, W = dem_smooth.shape

    z_out = np.full((ny, nx), np.nan, dtype=np.float32)
    v_out = np.zeros((ny, nx), dtype=np.bool_)
    bath_out = np.zeros((ny, nx), dtype=np.float32) if bath_src is not None else None
    lake_out = np.zeros((ny, nx), dtype=np.bool_) if lakes_mask_src is not None else None
    sdf_out = np.full((ny, nx), -10.0, dtype=np.float32) if sdf_src is not None else None

    # 为 SDF 平滑边界准备边界外推 DEM，保证零等值线微调处无 NaN 跳变
    dem_filled = np.nan_to_num(dem_smooth, nan=0.0)
    if sdf_src is not None:
        _, nearest_idx = ndimage.distance_transform_edt(~valid_src, return_indices=True)
        dem_filled = dem_smooth[nearest_idx[0], nearest_idx[1]]

    strip_h = 256
    for y0 in range(0, ny, strip_h):
        y1 = min(ny, y0 + strip_h)
        by_sub = by_vec[y0:y1, None]
        bx_sub = bx_vec[None, :]

        # 正向旋转：+by = 下游方位角 az，+bx = 面向下游右岸
        E = E0 + bx_sub * c + by_sub * s
        N = N0 - bx_sub * s + by_sub * c
        lon, lat = to_wgs.transform(E, N)

        col_f, row_f = inv_tf * (lon, lat)
        col_i = np.rint(col_f).astype(np.int32)
        row_i = np.rint(row_f).astype(np.int32)
        in_b = (row_i >= 0) & (row_i < H) & (col_i >= 0) & (col_i < W)

        rr = np.clip(row_i, 0, H - 1)
        cc = np.clip(col_i, 0, W - 1)

        if sdf_src is not None:
            sdf_strip = np.full(in_b.shape, -10.0, dtype=np.float32)
            if np.any(in_b):
                scoords = np.array([row_f[in_b], col_f[in_b]], dtype=np.float64)
                sdf_strip[in_b] = ndimage.map_coordinates(sdf_src, scoords, order=1, mode="constant", cval=-10.0)
            sdf_out[y0:y1] = sdf_strip
            v_strip = in_b & (sdf_strip >= 0.0)
        else:
            v_strip = in_b & valid_src[rr, cc]
        v_out[y0:y1] = v_strip

        # 双线性采样平滑 DEM
        if np.any(v_strip):
            coords = np.array([row_f[v_strip], col_f[v_strip]], dtype=np.float64)
            z_bi = ndimage.map_coordinates(dem_filled, coords, order=1, mode="nearest").astype(np.float32)
            z_strip = np.full(v_strip.shape, np.nan, dtype=np.float32)
            z_strip[v_strip] = z_bi
            z_out[y0:y1] = z_strip

            if lakes_mask_src is not None:
                lake_out[y0:y1] = in_b & lakes_mask_src[rr, cc]

        if bath_src is not None and bath_inv_tf is not None and np.any(v_strip):
            bH, bW = bath_src.shape
            bcol_f, brow_f = bath_inv_tf * (lon[v_strip], lat[v_strip])
            b_in = (brow_f >= 0) & (brow_f <= bH - 1) & (bcol_f >= 0) & (bcol_f <= bW - 1)
            if np.any(b_in):
                bvals = np.zeros(int(v_strip.sum()), dtype=np.float32)
                bcoords = np.array([brow_f[b_in], bcol_f[b_in]], dtype=np.float64)
                bvals[b_in] = ndimage.map_coordinates(bath_src, bcoords, order=1, mode="constant", cval=0.0)
                b_strip = np.zeros(v_strip.shape, dtype=np.float32)
                b_strip[v_strip] = bvals
                bath_out[y0:y1] = b_strip

    return z_out, v_out, bath_out, lake_out, sdf_out


def build_masked_mesh(
    bx_vec: np.ndarray,
    by_vec: np.ndarray,
    z_local: np.ndarray,
    valid: np.ndarray,
    uv_bounds: tuple[float, float, float, float],
    quad_exclude: np.ndarray | None = None,
    sdf_grid: np.ndarray | None = None,
    snap_exclude_fn=None,
    res_m: float = 146.0,
):
    """
    从掩膜规则网格向量化生成紧凑三角形网格（严格零流域外顶点、法线统一朝 Blender +Z）。
    支持 SDF 零等值线边界吸附，彻底消除流域外缘 146 m / 584 m 阶梯锯齿。
    """
    ny, nx = valid.shape
    v00 = valid[:-1, :-1]
    v01 = valid[:-1, 1:]
    v10 = valid[1:, :-1]
    v11 = valid[1:, 1:]

    if quad_exclude is not None:
        keep_q = ~quad_exclude
    else:
        keep_q = np.ones((ny - 1, nx - 1), dtype=np.bool_)

    cnt = v00.astype(np.uint8) + v01.astype(np.uint8) + v10.astype(np.uint8) + v11.astype(np.uint8)
    q4 = keep_q & (cnt == 4)
    q3_no00 = keep_q & (cnt == 3) & (~v00)
    q3_no01 = keep_q & (cnt == 3) & (~v01)
    q3_no10 = keep_q & (cnt == 3) & (~v10)
    q3_no11 = keep_q & (cnt == 3) & (~v11)

    def idx_at(ii, jj):
        return (ii * nx + jj).astype(np.int32)

    tri_chunks = []

    i4, j4 = np.where(q4)
    if len(i4):
        a = idx_at(i4, j4)
        b = idx_at(i4, j4 + 1)
        c = idx_at(i4 + 1, j4 + 1)
        d = idx_at(i4 + 1, j4)
        tri_chunks.append(np.stack([a, b, c], axis=1))
        tri_chunks.append(np.stack([a, c, d], axis=1))

    for mask3, pattern in [
        (q3_no00, ((0, 1), (1, 1), (1, 0))),
        (q3_no01, ((0, 0), (1, 1), (1, 0))),
        (q3_no10, ((0, 0), (0, 1), (1, 1))),
        (q3_no11, ((0, 0), (0, 1), (1, 0))),
    ]:
        i3, j3 = np.where(mask3)
        if len(i3):
            p0 = idx_at(i3 + pattern[0][0], j3 + pattern[0][1])
            p1 = idx_at(i3 + pattern[1][0], j3 + pattern[1][1])
            p2 = idx_at(i3 + pattern[2][0], j3 + pattern[2][1])
            tri_chunks.append(np.stack([p0, p1, p2], axis=1))

    if not tri_chunks:
        return np.zeros((0, 3), np.float32), np.zeros((0, 2), np.float32), np.zeros((0, 3), np.uint32)

    raw_tris = np.concatenate(tri_chunks, axis=0)
    used_mask = np.zeros(ny * nx, dtype=np.bool_)
    used_mask[raw_tris.ravel()] = True
    used_ids = np.flatnonzero(used_mask)
    remap = np.full(ny * nx, -1, dtype=np.int32)
    remap[used_ids] = np.arange(len(used_ids), dtype=np.int32)
    tris = remap[raw_tris].astype(np.uint32)

    ui = used_ids // nx
    uj = used_ids % nx
    vx = bx_vec[uj].astype(np.float32).copy()
    vy = by_vec[ui].astype(np.float32).copy()
    vz = z_local[ui, uj].astype(np.float32).copy()

    # SDF 零等值线平滑吸附：将流域最外圈边界顶点沿 SDF 梯度移至精确零等值线，消除锯齿
    if sdf_grid is not None:
        v_pad = np.pad(valid, 1, mode="constant", constant_values=False)
        has_invalid_nb = ~(
            v_pad[:-2, 1:-1] & v_pad[2:, 1:-1] & v_pad[1:-1, :-2] & v_pad[1:-1, 2:]
        )
        is_rim = has_invalid_nb[ui, uj]
        if snap_exclude_fn is not None:
            is_rim = is_rim & (~snap_exclude_fn(vx, vy))
        if np.any(is_rim):
            gy_s, gx_s = np.gradient(sdf_grid)
            ri, rj = ui[is_rim], uj[is_rim]
            sval = sdf_grid[ri, rj]
            gx = gx_s[ri, rj]
            gy = gy_s[ri, rj]
            g2 = gx * gx + gy * gy + 1e-6
            # 向外(负 SDF 方向)微移至 sdf=0
            dx_cells = np.clip(-sval * gx / g2, -0.52, 0.52)
            dy_cells = np.clip(-sval * gy / g2, -0.52, 0.52)
            vx[is_rim] += (dx_cells * res_m).astype(np.float32)
            vy[is_rim] += (dy_cells * res_m).astype(np.float32)

    verts = np.stack([vx, vy, vz], axis=1)
    xmin, xmax, ymin, ymax = uv_bounds
    u = np.clip((vx - xmin) / max(1.0, xmax - xmin), 0.0, 1.0).astype(np.float32)
    v = np.clip((vy - ymin) / max(1.0, ymax - ymin), 0.0, 1.0).astype(np.float32)
    uvs = np.stack([u, v], axis=1)
    return verts, uvs, tris


def build_outer_geological_skirt(
    mesh_list: list[tuple[np.ndarray, np.ndarray, callable]],
    basin_span_m: float = 600000.0,
):
    """
    沿所有流域外边界分水岭裸露边同步构建：
      1. Basin_Edge_Skirt（向下延伸的全息立体地质边界侧壁，近坝轻薄 280 m、全流域按流域跨度自适应比例）
      2. Basin_Glow_Curtain（向上升腾的青蓝霓虹边界光幕，供 Three.js 叠加发光特效）
    UV.x = 沿边界近似周长位置，UV.y 编码垂直比例（补偿 glTF UV.y 翻转）。
    """
    skirt_v, skirt_u, skirt_t = [], [], []
    curtain_v, curtain_u, curtain_t = [], [], []
    sv_off = 0
    cv_off = 0
    drop_far = float(np.clip(basin_span_m * 0.015, 1600.0, 9100.0))
    rise_far = float(np.clip(basin_span_m * 0.022, 2400.0, 13800.0))
    ramp_dist = float(np.clip(basin_span_m * 0.075, 12000.0, 42000.0))

    for verts, tris, keep_edge_fn in mesh_list:
        if len(tris) == 0:
            continue
        e01 = tris[:, [0, 1]]
        e12 = tris[:, [1, 2]]
        e20 = tris[:, [2, 0]]
        all_dir = np.concatenate([e01, e12, e20], axis=0)
        lo = np.minimum(all_dir[:, 0], all_dir[:, 1]).astype(np.int64)
        hi = np.maximum(all_dir[:, 0], all_dir[:, 1]).astype(np.int64)
        keys = (lo << 32) | hi
        _, idx_first, counts = np.unique(keys, return_index=True, return_counts=True)
        b_edges = all_dir[idx_first[counts == 1]]
        if len(b_edges) == 0:
            continue

        p0 = verts[b_edges[:, 0]]
        p1 = verts[b_edges[:, 1]]
        mid_xy = 0.5 * (p0[:, :2] + p1[:, :2])
        keep = keep_edge_fn(mid_xy[:, 0], mid_xy[:, 1])
        b_edges = b_edges[keep]
        if len(b_edges) == 0:
            continue

        p0 = verts[b_edges[:, 0]]
        p1 = verts[b_edges[:, 1]]
        n_e = len(b_edges)

        # 按距坝址距离平滑调节侧壁深度与光幕高度：近坝轻薄克制（280 m 渐隐），全流域按流域尺度成比例立体呈现
        d0 = np.hypot(p0[:, 0], p0[:, 1])
        d1 = np.hypot(p1[:, 0], p1[:, 1])
        t0 = np.clip((d0 - 2800.0) / ramp_dist, 0.0, 1.0)
        t1 = np.clip((d1 - 2800.0) / ramp_dist, 0.0, 1.0)
        s0 = t0 * t0 * (3.0 - 2.0 * t0)
        s1 = t1 * t1 * (3.0 - 2.0 * t1)

        # 向下立体全息边界墙
        drop0 = 280.0 + (drop_far - 280.0) * s0
        drop1 = 280.0 + (drop_far - 280.0) * s1
        p0_bot = p0.copy()
        p1_bot = p1.copy()
        p0_bot[:, 2] = p0[:, 2] - drop0
        p1_bot[:, 2] = p1[:, 2] - drop1

        # 用世界坐标投影近似连续沿边坐标（km），保证相邻边光柱无缝连续
        ch0 = ((p0[:, 0] * 0.73 + p0[:, 1] * 0.68) / 1000.0).astype(np.float32)
        ch1 = ((p1[:, 0] * 0.73 + p1[:, 1] * 0.68) / 1000.0).astype(np.float32)

        ev = np.empty((n_e * 4, 3), dtype=np.float32)
        ev[0::4] = p0
        ev[1::4] = p0_bot
        ev[2::4] = p1_bot
        ev[3::4] = p1

        # Blender UV.y=0 -> glTF/Three.js uv.y=1 (顶边); Blender UV.y=1 -> Three.js uv.y=0 (底边)
        eu = np.empty((n_e * 4, 2), dtype=np.float32)
        eu[0::4, 0] = ch0; eu[0::4, 1] = 0.0
        eu[1::4, 0] = ch0; eu[1::4, 1] = 1.0
        eu[2::4, 0] = ch1; eu[2::4, 1] = 1.0
        eu[3::4, 0] = ch1; eu[3::4, 1] = 0.0

        b_idx = sv_off + np.arange(n_e, dtype=np.uint32) * 4
        skirt_v.append(ev)
        skirt_u.append(eu)
        skirt_t.append(np.stack([b_idx, b_idx + 1, b_idx + 2], axis=1))
        skirt_t.append(np.stack([b_idx, b_idx + 2, b_idx + 3], axis=1))
        sv_off += n_e * 4

        # 向上升腾的发光边界光幕（Three.js uv.y=0 贴合分水岭山脊，uv.y=1 在顶部渐隐）
        rise0 = 260.0 + (rise_far - 260.0) * s0
        rise1 = 260.0 + (rise_far - 260.0) * s1
        p0_top = p0.copy()
        p1_top = p1.copy()
        p0_top[:, 2] = p0[:, 2] + rise0
        p1_top[:, 2] = p1[:, 2] + rise1

        cv = np.empty((n_e * 4, 3), dtype=np.float32)
        cv[0::4] = p0
        cv[1::4] = p1
        cv[2::4] = p1_top
        cv[3::4] = p0_top

        # Blender UV.y=1 -> Three.js uv.y=0 (山脊底部最亮); Blender UV.y=0 -> Three.js uv.y=1 (光幕顶部归零)
        cu = np.empty((n_e * 4, 2), dtype=np.float32)
        cu[0::4, 0] = ch0; cu[0::4, 1] = 1.0
        cu[1::4, 0] = ch1; cu[1::4, 1] = 1.0
        cu[2::4, 0] = ch1; cu[2::4, 1] = 0.0
        cu[3::4, 0] = ch0; cu[3::4, 1] = 0.0

        c_idx = cv_off + np.arange(n_e, dtype=np.uint32) * 4
        curtain_v.append(cv)
        curtain_u.append(cu)
        curtain_t.append(np.stack([c_idx, c_idx + 1, c_idx + 2], axis=1))
        curtain_t.append(np.stack([c_idx, c_idx + 2, c_idx + 3], axis=1))
        cv_off += n_e * 4

    empty = (np.zeros((0, 3), np.float32), np.zeros((0, 2), np.float32), np.zeros((0, 3), np.uint32))
    if not skirt_v:
        return empty, empty
    skirt = (np.concatenate(skirt_v, axis=0), np.concatenate(skirt_u, axis=0), np.concatenate(skirt_t, axis=0))
    curtain = (np.concatenate(curtain_v, axis=0), np.concatenate(curtain_u, axis=0), np.concatenate(curtain_t, axis=0))
    return skirt, curtain


def sample_s2_satellite_to_local(
    tiles_meta_json: str,
    bx_vec: np.ndarray,
    by_vec: np.ndarray,
    E0: float,
    N0: float,
    az_rad: float,
    to_merc: Transformer,
):
    """
    将本地缓存的 EOxCloudless Sentinel-2 2025 (CC-BY 4.0) 瓦片拼接后，
    精确反算重投影到局部旋转 Blender (bx, by) 规则网格，返回 (ny, nx, 3) float32 [0..1]。
    """
    if not tiles_meta_json or not os.path.exists(tiles_meta_json):
        return None
    with open(tiles_meta_json, "r", encoding="utf-8") as f:
        tm = json.load(f)

    cols, rows = int(tm["cols"]), int(tm["rows"])
    z = int(tm["z"])
    xMin, yMin = int(tm["xMin"]), int(tm["yMin"])
    cache_root = tm["cacheRoot"]
    mosaic = Image.new("RGB", (cols * 256, rows * 256))
    for r_i in range(rows):
        for c_i in range(cols):
            tp = os.path.join(cache_root, str(z), str(xMin + c_i), f"{yMin + r_i}.jpg")
            if os.path.exists(tp):
                with Image.open(tp) as im:
                    mosaic.paste(im.convert("RGB"), (c_i * 256, r_i * 256))
    m_arr = np.asarray(mosaic, dtype=np.float32) / 255.0
    mH, mW, _ = m_arr.shape
    minX, minY, maxX, maxY = [float(v) for v in tm["mercBounds"]]

    ny, nx = len(by_vec), len(bx_vec)
    c, s = math.cos(az_rad), math.sin(az_rad)
    rgb_out = np.zeros((ny, nx, 3), dtype=np.float32)

    strip_h = 256
    for y0 in range(0, ny, strip_h):
        y1 = min(ny, y0 + strip_h)
        by_sub = by_vec[y0:y1, None]
        bx_sub = bx_vec[None, :]
        E = E0 + bx_sub * c + by_sub * s
        N = N0 - bx_sub * s + by_sub * c
        mx, my = to_merc.transform(E, N)
        px = np.clip((mx - minX) / (maxX - minX) * (mW - 1), 0.0, mW - 1.0)
        py = np.clip((maxY - my) / (maxY - minY) * (mH - 1), 0.0, mH - 1.0)
        coords = np.array([py, px], dtype=np.float64)
        for ch in range(3):
            rgb_out[y0:y1, :, ch] = ndimage.map_coordinates(m_arr[:, :, ch], coords, order=1, mode="nearest")
    print(f"[S2-2025] Warped {tm['label']} ({mW}x{mH}) -> local ({ny}x{nx})")
    return rgb_out


def build_draped_river_network(
    rivers_geojson: str,
    E0: float,
    N0: float,
    az_rad: float,
    to_utm: Transformer,
    mbx: np.ndarray,
    mby: np.ndarray,
    mz_local: np.ndarray,
    m_valid: np.ndarray,
    m_pool: np.ndarray,
    obx: np.ndarray,
    oby: np.ndarray,
    oz_local: np.ndarray,
    o_valid: np.ndarray,
    half_ext: float,
    mid_bounds: tuple[float, float, float, float],
    wgs_bounds: tuple[float, float, float, float] = (95.5, 32.0, 104.5, 38.5),
    area_km2: float = 132000.0,
    pool_local_y: float = 136.0,
    hd_field_json: str = "",
):
    """
    将 HydroRIVERS 分级水系（order 3..6）严格裁剪至 D8 流域内，
    并与真实高密库区范围（优先读取 field-grid.json 真实 30 m 库区掩膜）实现无缝衔接：
    - 中环内按 80 m 加密细分（彻底消除 550 m 粗步长导致的入库支流悬空断口）；
    - 允许河道延伸进入库区边缘 340 m，并在入水后将高程顺滑潜入正常库水位下方 -8 m，
      由深度缓冲自然遮挡，实现干支流与库尾/库湾零断口、零越界覆盖！
    """
    if not os.path.exists(rivers_geojson):
        return np.zeros((0, 3), np.float32), np.zeros((0, 2), np.float32), np.zeros((0, 3), np.uint32)

    with open(rivers_geojson, "r", encoding="utf-8") as f:
        gj = json.load(f)

    c, s = math.cos(az_rad), math.sin(az_rad)
    mx0, mx1, my0, my1 = mid_bounds
    m_dx = float(mbx[1] - mbx[0])
    m_dy = float(mby[1] - mby[0])
    o_dx = float(obx[1] - obx[0])
    o_dy = float(oby[1] - oby[0])
    mH, mW = mz_local.shape
    oH, oW = oz_local.shape
    mz_safe = np.nan_to_num(mz_local, nan=0.0)
    oz_safe = np.nan_to_num(oz_local, nan=0.0)

    # 优先使用高密 30 m/85 m 真实库区淹没掩膜（field-grid.json），并外扩 2 格缓冲彻底消除窄峡谷 147 m 漏判斑块！
    eff_pool = m_pool.copy()
    hd_wet_grid = None
    hd_grid_meta = None
    if hd_field_json and os.path.exists(hd_field_json):
        try:
            with open(hd_field_json, "r", encoding="utf-8") as ff:
                fg = json.load(ff)["grid"]
            fnx, fny = int(fg["nx"]), int(fg["ny"])
            fx0, fx1 = float(fg["xMin"]), float(fg["xMax"])
            fz0, fz1 = float(fg["zMin"]), float(fg["zMax"])
            f_wet = np.array([v is not None for v in fg["bedElevM"]], dtype=np.bool_).reshape((fny, fnx))
            # 按物理距离（~300 m）对窄峡谷高密掩膜外扩缓冲，彻底清除 HydroRIVERS 粗折线切过河湾半岛的残留矩形块
            f_step_m = max(15.0, min((fx1 - fx0) / max(1, fnx - 1), (fz1 - fz0) / max(1, fny - 1)))
            dil_iters = max(2, int(math.ceil(300.0 / f_step_m))) if f_step_m < 140.0 else 2
            f_wet_dil = ndimage.binary_dilation(f_wet, iterations=dil_iters)
            hd_wet_grid = f_wet_dil
            hd_grid_meta = (fnx, fny, fx0, fx1, fz0, fz1)
            MBX_g, MBY_g = np.meshgrid(mbx, mby)
            # Blender (bx, by) -> Three (tx = bx, tz = -by)
            MTZ_g = -MBY_g
            fj_g = (MBX_g - fx0) / max(1.0, fx1 - fx0) * (fnx - 1)
            fi_g = (MTZ_g - fz0) / max(1.0, fz1 - fz0) * (fny - 1)
            in_fg = (fj_g >= 0) & (fj_g <= fnx - 1) & (fi_g >= 0) & (fi_g <= fny - 1)
            hd_wet_mid = np.zeros_like(eff_pool)
            if np.any(in_fg):
                sampled = ndimage.map_coordinates(f_wet_dil.astype(np.float32), [fi_g[in_fg], fj_g[in_fg]], order=1, mode="constant", cval=0.0)
                hd_wet_mid[in_fg] = sampled >= 0.20
            eff_pool = hd_wet_mid
            print(f"[river-net] Synced river-mouth mask directly from HD field-grid ({int(eff_pool.sum()):,} mid cells)")
        except Exception as exc:
            print(f"[river-net] Fallback to MERIT m_pool ({exc})")

    # 计算距库区岸线的外部距离（用于入库前 500 m 高程平顺衔接），
    # 入库裁剪改按“沿河道自身进入库区的里程”控制（最多深入 220 m 即潜伏截断），无论宽库（龙羊峡）还是 120 m 窄峡谷（玛尔挡）均绝不穿库！
    dist_out_pool_m = (ndimage.distance_transform_edt(~eff_pool) * abs(m_dx)).astype(np.float32)

    # 按 Strahler 河网等级与流域尺度分级设宽（小流域适当收细保持精致）
    w_scale = 1.0 if area_km2 >= 50000.0 else (0.58 if area_km2 >= 14000.0 else 0.44)
    half_widths = {3: 95.0 * w_scale, 4: 175.0 * w_scale, 5: 310.0 * w_scale, 6: 520.0 * w_scale}
    order_norm = {3: 0.25, 4: 0.50, 5: 0.78, 6: 1.00}
    w_minlon, w_minlat, w_maxlon, w_maxlat = wgs_bounds

    verts_chunks = []
    uvs_chunks = []
    tris_chunks = []
    v_off = 0
    kept_reaches = 0

    def sample_point_info(px_arr: np.ndarray, py_arr: np.ndarray):
        """批量查询各点是否位于有效流域内、是否落入库区，并按沿河入库里程（<=220 m）做无缝潜入衔接。"""
        n = len(px_arr)
        in_mid = (px_arr >= mx0) & (px_arr <= mx1) & (py_arr >= my0) & (py_arr <= my1)
        valid_domain = np.zeros(n, dtype=np.bool_)
        in_pool_pt = np.zeros(n, dtype=np.bool_)
        dout_arr = np.full(n, 9999.0, dtype=np.float32)
        z_land_arr = np.zeros(n, dtype=np.float32)

        # 中环查询
        if np.any(in_mid):
            fx = (px_arr[in_mid] - mx0) / m_dx
            fy = (py_arr[in_mid] - my0) / m_dy
            jj = np.clip(np.rint(fx).astype(np.int32), 0, mW - 1)
            ii = np.clip(np.rint(fy).astype(np.int32), 0, mH - 1)
            in_local = (np.abs(px_arr[in_mid]) < half_ext + 40.0) & (np.abs(py_arr[in_mid]) < half_ext + 40.0)
            valid_domain[in_mid] = m_valid[ii, jj] & (~in_local)
            if hd_wet_grid is not None and hd_grid_meta is not None:
                fnx, fny, fx0, fx1, fz0, fz1 = hd_grid_meta
                pt_tx = px_arr[in_mid]
                pt_tz = -py_arr[in_mid]
                in_hd = (pt_tx >= fx0) & (pt_tx <= fx1) & (pt_tz >= fz0) & (pt_tz <= fz1)
                hd_hit = np.zeros(int(in_mid.sum()), dtype=np.bool_)
                if np.any(in_hd):
                    hj = np.clip(np.rint((pt_tx[in_hd] - fx0) / max(1.0, fx1 - fx0) * (fnx - 1)).astype(np.int32), 0, fnx - 1)
                    hi = np.clip(np.rint((pt_tz[in_hd] - fz0) / max(1.0, fz1 - fz0) * (fny - 1)).astype(np.int32), 0, fny - 1)
                    hd_hit[in_hd] = hd_wet_grid[hi, hj]
                in_pool_pt[in_mid] = eff_pool[ii, jj] | hd_hit
            else:
                in_pool_pt[in_mid] = eff_pool[ii, jj]
            dout = ndimage.map_coordinates(dist_out_pool_m, np.array([fy, fx]), order=1, mode="nearest")
            dout_arr[in_mid] = dout
            z_bi = ndimage.map_coordinates(mz_safe, np.array([fy, fx]), order=1, mode="nearest")
            mouth_t = np.clip(1.0 - dout / 520.0, 0.0, 1.0)
            z_land = z_bi + (15.0 * (1.0 - mouth_t) + 4.0 * mouth_t)
            z_land_arr[in_mid] = (
                z_land * (1.0 - mouth_t * 0.65) + np.maximum(z_bi + 3.0, pool_local_y + 0.6) * (mouth_t * 0.65)
            ).astype(np.float32)

        # 外环查询
        in_out = ~in_mid
        if np.any(in_out):
            fx = (px_arr[in_out] - float(obx[0])) / o_dx
            fy = (py_arr[in_out] - float(oby[0])) / o_dy
            in_b = (fx >= 0) & (fx <= oW - 1) & (fy >= 0) & (fy <= oH - 1)
            ok = np.zeros(int(in_out.sum()), dtype=np.bool_)
            z_o = np.zeros(int(in_out.sum()), dtype=np.float32)
            if np.any(in_b):
                jj = np.clip(np.rint(fx[in_b]).astype(np.int32), 0, oW - 1)
                ii = np.clip(np.rint(fy[in_b]).astype(np.int32), 0, oH - 1)
                ok[in_b] = o_valid[ii, jj]
                z_bi = ndimage.map_coordinates(oz_safe, np.array([fy[in_b], fx[in_b]]), order=1, mode="nearest")
                z_o[in_b] = (z_bi + 72.0).astype(np.float32)
            valid_domain[in_out] = ok
            z_land_arr[in_out] = z_o

        # 沿当前河道自身计算每个库内点距最近“库外干河点”的沿程距离（前向 + 反向取最小）
        # 仅保留入库 <= 220 m 的衔接舌尖并顺滑潜至水面下方 -8.5 m，彻底杜绝窄峡谷穿库！
        step_ds = np.hypot(np.diff(px_arr), np.diff(py_arr)) if n > 1 else np.zeros(0, dtype=np.float64)
        along_in = np.full(n, 1e9, dtype=np.float64)
        for k in range(n):
            if not in_pool_pt[k]:
                along_in[k] = 0.0
            elif k > 0 and along_in[k - 1] < 1e8:
                along_in[k] = along_in[k - 1] + step_ds[k - 1]
        for k in range(n - 2, -1, -1):
            if in_pool_pt[k] and along_in[k + 1] < 1e8:
                cand = along_in[k + 1] + step_ds[k]
                if cand < along_in[k]:
                    along_in[k] = cand

        keep = valid_domain & ((~in_pool_pt) | (along_in <= 220.0))
        dive_t = np.clip(along_in / 190.0, 0.0, 1.0).astype(np.float32)
        z_dive = (pool_local_y + 0.35) * (1.0 - dive_t) + (pool_local_y - 8.5) * dive_t
        z_out = np.where(in_pool_pt, z_dive, z_land_arr).astype(np.float32)
        return keep, z_out

    for ft in gj.get("features", []):
        props = ft.get("properties", {})
        order = int(props.get("order", 3))
        if order < 3:
            continue
        geom = ft.get("geometry", {})
        gtype = geom.get("type")
        if gtype == "LineString":
            lines = [geom["coordinates"]]
        elif gtype == "MultiLineString":
            lines = geom["coordinates"]
        else:
            continue

        hw = half_widths.get(order, 95.0)
        onorm = order_norm.get(order, 0.25)

        for coords in lines:
            if len(coords) < 2:
                continue
            arr = np.asarray(coords, dtype=np.float64)
            # 先快速剔除明显在包络外的河段（动态跟随当前站点流域 WGS84 外包框）
            if (
                arr[:, 0].max() < w_minlon - 0.15
                or arr[:, 0].min() > w_maxlon + 0.15
                or arr[:, 1].max() < w_minlat - 0.15
                or arr[:, 1].min() > w_maxlat + 0.15
            ):
                continue

            E, N = to_utm.transform(arr[:, 0], arr[:, 1])
            dE, dN = E - E0, N - N0
            px = dE * c - dN * s
            py = dE * s + dN * c

            # 中环内按 80 m 精细加密，外环按 420 m 细分，彻底消除入库支流折线锯齿与悬空断口
            sub_x, sub_y = [px[0]], [py[0]]
            for k in range(len(px) - 1):
                seg_len = math.hypot(px[k + 1] - px[k], py[k + 1] - py[k])
                seg_in_mid = (
                    max(px[k], px[k + 1]) >= mx0 - 500.0
                    and min(px[k], px[k + 1]) <= mx1 + 500.0
                    and max(py[k], py[k + 1]) >= my0 - 500.0
                    and min(py[k], py[k + 1]) <= my1 + 500.0
                )
                step_target = 80.0 if seg_in_mid else 420.0
                n_sub = max(1, int(math.ceil(seg_len / step_target)))
                for st in range(1, n_sub + 1):
                    t = st / n_sub
                    sub_x.append(px[k] + (px[k + 1] - px[k]) * t)
                    sub_y.append(py[k] + (py[k + 1] - py[k]) * t)
            sx = np.asarray(sub_x, dtype=np.float64)
            sy = np.asarray(sub_y, dtype=np.float64)

            keep, sz = sample_point_info(sx, sy)
            if int(keep.sum()) < 2:
                continue

            # 切分为连续有效子段
            idx = 0
            n_pts = len(sx)
            while idx < n_pts:
                if not keep[idx]:
                    idx += 1
                    continue
                end = idx
                while end < n_pts and keep[end]:
                    end += 1
                if end - idx >= 2:
                    rx = sx[idx:end]
                    ry = sy[idx:end]
                    rz = sz[idx:end]
                    m = len(rx)
                    # 计算切向与法向以展开水平河道条带
                    tx = np.empty(m, dtype=np.float64)
                    ty = np.empty(m, dtype=np.float64)
                    tx[0] = rx[1] - rx[0]
                    ty[0] = ry[1] - ry[0]
                    tx[-1] = rx[-1] - rx[-2]
                    ty[-1] = ry[-1] - ry[-2]
                    if m > 2:
                        tx[1:-1] = rx[2:] - rx[:-2]
                        ty[1:-1] = ry[2:] - ry[:-2]
                    tlen = np.hypot(tx, ty) + 1e-6
                    nx_v = -ty / tlen
                    ny_v = tx / tlen

                    # 沿程累计里程（km）用于着色器水流动画
                    ds = np.hypot(np.diff(rx), np.diff(ry)) / 1000.0
                    chain = np.concatenate([[0.0], np.cumsum(ds)]).astype(np.float32)

                    # 河宽在中环适当收细 0.45x，让近景支流更精致自然
                    in_m_pt = (rx >= mx0) & (rx <= mx1) & (ry >= my0) & (ry <= my1)
                    hw_pt = np.where(in_m_pt, hw * 0.42, hw)

                    lv = np.stack([rx + nx_v * hw_pt, ry + ny_v * hw_pt, rz], axis=1).astype(np.float32)
                    rv = np.stack([rx - nx_v * hw_pt, ry - ny_v * hw_pt, rz], axis=1).astype(np.float32)
                    seg_v = np.empty((m * 2, 3), dtype=np.float32)
                    seg_v[0::2] = lv
                    seg_v[1::2] = rv

                    # UV.x = chainage, UV.y = 1.0 - onorm（补偿 glTF UV.y 翻转，使 Three.js uv.y == onorm）
                    seg_uv = np.empty((m * 2, 2), dtype=np.float32)
                    seg_uv[0::2, 0] = chain
                    seg_uv[1::2, 0] = chain
                    seg_uv[:, 1] = 1.0 - onorm

                    k_arr = np.arange(m - 1, dtype=np.uint32)
                    a = v_off + 2 * k_arr
                    b = a + 1
                    c_i = a + 2
                    d_i = a + 3
                    # 右手朝 +Z 法线
                    t1 = np.stack([a, b, c_i], axis=1)
                    t2 = np.stack([b, d_i, c_i], axis=1)
                    verts_chunks.append(seg_v)
                    uvs_chunks.append(seg_uv)
                    tris_chunks.append(t1)
                    tris_chunks.append(t2)
                    v_off += m * 2
                    kept_reaches += 1
                idx = end

    if not verts_chunks:
        return np.zeros((0, 3), np.float32), np.zeros((0, 2), np.float32), np.zeros((0, 3), np.uint32)
    rv_all = np.concatenate(verts_chunks, axis=0)
    ru_all = np.concatenate(uvs_chunks, axis=0)
    rt_all = np.concatenate(tris_chunks, axis=0)
    print(f"[river-net] Draped {kept_reaches:,} river reaches -> {len(rv_all):,}v / {len(rt_all):,}t")
    return rv_all, ru_all, rt_all


def paint_terrain_texture(
    z_egm: np.ndarray,
    valid: np.ndarray,
    res_m: float,
    pool_level_m: float,
    bath_depth_m: np.ndarray | None,
    other_lakes: np.ndarray | None,
    tex_size: int,
    out_png: str,
    bx_vec: np.ndarray | None = None,
    by_vec: np.ndarray | None = None,
    fabdem_rgb_tree=None,
    half_ext: float = 1460.0,
    sat_rgb: np.ndarray | None = None,
):
    """
    绘制高保真卫星影像 + 柔和地形山影 + 水下库盆等深线 PBR 漫反射贴图。
    优先使用 CC-BY 4.0 EOxCloudless Sentinel-2 2025 真实无云卫星影像；若无则自动回退高原自然地貌配色。
    """
    ny, nx = z_egm.shape
    z_fill = np.where(valid, z_egm, np.nanmedian(z_egm[valid])).astype(np.float32)

    # 计算坡度与柔和立体山影（增强山脊/峡谷 3D 立体纵深，无周期条纹）
    gy, gx = np.gradient(z_fill, res_m)
    slope_deg = np.degrees(np.arctan(np.hypot(gx, gy)))
    nx_v = -gx * 1.45
    ny_v = -gy * 1.45
    nz_v = np.ones_like(gx)
    nlen = np.sqrt(nx_v * nx_v + ny_v * ny_v + nz_v * nz_v) + 1e-6
    lx, ly, lz = -0.48, 0.52, 0.70
    hillshade = np.clip((nx_v * lx + ny_v * ly + nz_v * lz) / nlen, 0.22, 1.0)

    if sat_rgb is not None and sat_rgb.shape[:2] == (ny, nx):
        # 真实 2025 哨兵二号无云真彩卫星影像 + 适度山影立体增强与色阶提纯
        r = np.clip(sat_rgb[:, :, 0], 0.0, 1.0)
        g = np.clip(sat_rgb[:, :, 1], 0.0, 1.0)
        b = np.clip(sat_rgb[:, :, 2], 0.0, 1.0)
        # 轻微增强立体对比与山脊光影，突出青藏高原雪山与峡谷肌理
        sat_shade = 0.80 + 0.34 * hillshade
        r = np.clip(np.power(np.clip(r, 0.001, 1.0), 0.94) * sat_shade, 0.0, 1.0)
        g = np.clip(np.power(np.clip(g, 0.001, 1.0), 0.94) * sat_shade, 0.0, 1.0)
        b = np.clip(np.power(np.clip(b, 0.001, 1.0), 0.96) * sat_shade, 0.0, 1.0)
        # 略微提亮高原天然湖泊（扎陵湖/鄂陵湖）水色清晰度
        if other_lakes is not None:
            ol = other_lakes & valid
            r = np.where(ol, r * 0.45 + 0.06, r)
            g = np.where(ol, g * 0.55 + 0.24, g)
            b = np.where(ol, b * 0.55 + 0.30, b)
    else:
        shade_mul = 0.74 + 0.34 * hillshade
        k_val = max(3, int(round(2500.0 / max(res_m, 100.0))) | 1)
        z_blur = ndimage.uniform_filter(z_fill, size=min(k_val, 25), mode="nearest")
        rel_valley = np.clip((z_blur - z_fill) / 140.0, 0.0, 1.0)

        stops_h = np.array([2450.0, 2650.0, 3050.0, 3650.0, 4250.0, 4750.0, 5150.0, 6300.0], dtype=np.float32)
        stops_r = np.array([0.39, 0.41, 0.43, 0.42, 0.46, 0.51, 0.80, 0.94], dtype=np.float32)
        stops_g = np.array([0.35, 0.36, 0.39, 0.43, 0.43, 0.49, 0.84, 0.96], dtype=np.float32)
        stops_b = np.array([0.27, 0.28, 0.30, 0.30, 0.34, 0.46, 0.88, 0.98], dtype=np.float32)

        r = np.interp(z_fill, stops_h, stops_r)
        g = np.interp(z_fill, stops_h, stops_g)
        b = np.interp(z_fill, stops_h, stops_b)

        rock_t = np.clip((slope_deg - 12.0) / 20.0, 0.0, 1.0)
        r = r * (1.0 - 0.58 * rock_t) + 0.34 * (0.58 * rock_t)
        g = g * (1.0 - 0.58 * rock_t) + 0.30 * (0.58 * rock_t)
        b = b * (1.0 - 0.58 * rock_t) + 0.25 * (0.58 * rock_t)

        snow_mask = (z_fill > 4800.0) & (slope_deg > 34.0)
        r = np.where(snow_mask, 0.46, r)
        g = np.where(snow_mask, 0.45, g)
        b = np.where(snow_mask, 0.47, b)

        r = r * (1.0 - 0.18 * rel_valley) + 0.28 * (0.18 * rel_valley)
        g = g * (1.0 - 0.14 * rel_valley) + 0.35 * (0.14 * rel_valley)
        b = b * (1.0 - 0.10 * rel_valley) + 0.30 * (0.10 * rel_valley)

        if other_lakes is not None:
            ol = other_lakes & valid
            r = np.where(ol, 0.09, r)
            g = np.where(ol, 0.39, g)
            b = np.where(ol, 0.47, b)

        r = np.clip(r * shade_mul, 0.0, 1.0)
        g = np.clip(g * shade_mul, 0.0, 1.0)
        b = np.clip(b * shade_mul, 0.0, 1.0)

    # 在 ±half_ext 外延 900 m 过渡带仅做全局低频色温/亮度标量对齐（严禁边缘像素钳位复制，彻底杜绝 2.2 km 平行拉伸条纹！）
    if fabdem_rgb_tree is not None and bx_vec is not None and by_vec is not None:
        rgb_tree, fab_rgb = fabdem_rgb_tree
        TBX, TBY = np.meshgrid(bx_vec, by_vec)
        dx_b = np.maximum(np.abs(TBX) - half_ext, 0.0)
        dy_b = np.maximum(np.abs(TBY) - half_ext, 0.0)
        d_edge = np.hypot(dx_b, dy_b)
        ring_sample = valid & (d_edge > 40.0) & (d_edge < 420.0)
        if np.any(ring_sample):
            # 采样局部模型外缘中位色与当前卫星影像外缘中位色，仅施加柔和标量色平衡增益
            fab_med = np.median(fab_rgb, axis=0) * 0.93
            s2_med = np.array([
                float(np.median(r[ring_sample])),
                float(np.median(g[ring_sample])),
                float(np.median(b[ring_sample])),
            ], dtype=np.float32)
            gain = np.clip(fab_med / np.maximum(s2_med, 0.08), 0.84, 1.22)
            halo = valid & (d_edge < 900.0)
            t_col = np.clip(d_edge[halo] / 900.0, 0.0, 1.0)
            w_col = 1.0 - (3.0 * t_col * t_col - 2.0 * t_col * t_col * t_col)
            r[halo] = np.clip(r[halo] * (1.0 + (gain[0] - 1.0) * w_col), 0.0, 1.0)
            g[halo] = np.clip(g[halo] * (1.0 + (gain[1] - 1.0) * w_col), 0.0, 1.0)
            b[halo] = np.clip(b[halo] * (1.0 + (gain[2] - 1.0) * w_col), 0.0, 1.0)

    # 水下库盆等深分层底色（等深线稍后在目标高分辨率 tex_size 上连续绘制，消除锯齿点状伪影）
    if bath_depth_m is not None:
        sub = (bath_depth_m > 0.3) & valid
        if np.any(sub):
            d = np.clip(bath_depth_m, 0.0, 140.0)
            d_stops = np.array([0.0, 10.0, 28.0, 58.0, 95.0, 136.0], dtype=np.float32)
            br = np.interp(d, d_stops, [0.54, 0.36, 0.16, 0.09, 0.05, 0.03]) * (0.74 + 0.34 * hillshade)
            bg = np.interp(d, d_stops, [0.47, 0.47, 0.41, 0.28, 0.17, 0.10]) * (0.74 + 0.34 * hillshade)
            bb = np.interp(d, d_stops, [0.34, 0.42, 0.49, 0.46, 0.38, 0.28]) * (0.74 + 0.34 * hillshade)
            blend = np.clip(d / 4.0, 0.0, 1.0)
            r = np.where(sub, r * (1.0 - blend) + br * blend, r)
            g = np.where(sub, g * (1.0 - blend) + bg * blend, g)
            b = np.where(sub, b * (1.0 - blend) + bb * blend, b)

    # 流域外区域填均值边缘色避免纹理双线性过滤黑边
    r = np.where(valid, r, 0.40)
    g = np.where(valid, g, 0.38)
    b = np.where(valid, b, 0.29)

    # Blender/glTF UV 原点在左下角 (v=0 对应 by_min -> 图像最底行)，因此需上下翻转
    rgb = np.stack([r, g, b], axis=-1)
    rgb = np.flipud(rgb)
    img_u8 = np.clip(rgb * 255.0 + 0.5, 0, 255).astype(np.uint8)
    pil_img = Image.fromarray(img_u8, mode="RGB")
    if pil_img.size != (tex_size, tex_size):
        pil_img = pil_img.resize((tex_size, tex_size), Image.Resampling.LANCZOS)

    # 在高分辨率 tex_size 上插值深度场并叠加连续丝滑的 20 m 水下等深线
    if bath_depth_m is not None and np.any((bath_depth_m > 0.3) & valid):
        d_flip = np.flipud(np.where(valid, np.clip(bath_depth_m, 0.0, 140.0), 0.0)).astype(np.float32)
        d_hi = np.asarray(
            Image.fromarray(d_flip, mode="F").resize((tex_size, tex_size), Image.Resampling.BILINEAR),
            dtype=np.float32,
        )
        # 计算连续 20 m 等深线与 40 m 主等深线
        dist20 = np.abs(((d_hi + 10.0) % 20.0) - 10.0)
        line20 = np.clip(1.0 - dist20 / 0.85, 0.0, 1.0) * (d_hi > 6.0)
        dist40 = np.abs(((d_hi + 20.0) % 40.0) - 20.0)
        line40 = np.clip(1.0 - dist40 / 1.1, 0.0, 1.0) * (d_hi > 15.0)
        line_w = np.clip(line20 * 0.45 + line40 * 0.45, 0.0, 0.85)
        arr_f = np.asarray(pil_img, dtype=np.float32) / 255.0
        arr_f[..., 0] = np.clip(arr_f[..., 0] + line_w * 0.24, 0.0, 1.0)
        arr_f[..., 1] = np.clip(arr_f[..., 1] + line_w * 0.40, 0.0, 1.0)
        arr_f[..., 2] = np.clip(arr_f[..., 2] + line_w * 0.46, 0.0, 1.0)
        pil_img = Image.fromarray(np.clip(arr_f * 255.0 + 0.5, 0, 255).astype(np.uint8), mode="RGB")
    # 使用高质量 JPEG 或 PNG（PNG 无损且在 GLB 中可清晰保留等深线；若需控体积可选 JPG 88）
    if out_png.lower().endswith(".jpg") or out_png.lower().endswith(".jpeg"):
        pil_img.save(out_png, format="JPEG", quality=88, optimize=True)
    else:
        pil_img.save(out_png, format="PNG", optimize=True)


def extract_fabdem_interpolators(fabdem_verts_npy: str, fabdem_rgb_npy: str, half_ext: float):
    """提取现有局部 30 m Terrain_FABDEM 全域高程 KDTree、边界高程 KDTree 与 Sentinel-2 颜色 KDTree。"""
    full_interp = None
    border_interp = None
    rgb_interp = None
    if os.path.exists(fabdem_rgb_npy):
        arr = np.load(fabdem_rgb_npy)
        xy = arr[:, :2].astype(np.float64)
        z = arr[:, 2].astype(np.float32)
        rgb = arr[:, 3:6].astype(np.float32)
        full_tree = cKDTree(xy)
        full_interp = (full_tree, z)
        rgb_interp = (full_tree, rgb)
        on_border = (np.abs(np.abs(xy[:, 0]) - half_ext) < 25.0) | (np.abs(np.abs(xy[:, 1]) - half_ext) < 25.0)
        if np.sum(on_border) >= 50:
            border_interp = (cKDTree(xy[on_border]), z[on_border])
        else:
            border_interp = full_interp
    elif os.path.exists(fabdem_verts_npy):
        v = np.load(fabdem_verts_npy)
        xy = v[:, :2].astype(np.float64)
        z = v[:, 2].astype(np.float32)
        full_tree = cKDTree(xy)
        full_interp = (full_tree, z)
        on_border = (np.abs(np.abs(xy[:, 0]) - half_ext) < 25.0) | (np.abs(np.abs(xy[:, 1]) - half_ext) < 25.0)
        border_interp = (cKDTree(xy[on_border]), z[on_border]) if np.sum(on_border) >= 50 else full_interp
    return full_interp, border_interp, rgb_interp


def compute_pool_and_bathymetry(
    z_egm: np.ndarray,
    valid: np.ndarray,
    bath_cal: np.ndarray,
    bx_vec: np.ndarray,
    by_vec: np.ndarray,
    pool_level_m: float,
    max_depth_m: float,
):
    """
    构建连续无台阶的库区水面范围与水下库盆地形：
    - 库区淹没域 = (DEM <= pool_level_m 且与坝前连通) ∪ (HydroLAKES/Bathymetry.py 水体域)
    - 水下床面深 = dem_depth + (max_depth - dem_depth) * (bath_cal / max_depth)，
      在 2592 m 岸线处深度为 0，在 HydroLAKES 边线处连续衔接，最深处精确达到 max_depth_m（坝前河床高程）。
    """
    has_bath = bath_cal is not None
    below_pool = valid & ((z_egm <= pool_level_m) | ((bath_cal > 0.1) if has_bath else False))
    lbl, _ = ndimage.label(below_pool)

    # 找到最靠近坝址上游 (bx=0, by=-1200) 的连通水体标签
    j0 = int(np.argmin(np.abs(bx_vec - 0.0)))
    i0 = int(np.argmin(np.abs(by_vec - (-1200.0))))
    r_win = max(6, int(round(3500.0 / max(1.0, abs(bx_vec[1] - bx_vec[0])))))
    patch = lbl[max(0, i0 - r_win) : i0 + r_win + 1, max(0, j0 - r_win) : j0 + r_win + 1]
    uvals, ucnts = np.unique(patch[patch > 0], return_counts=True)
    if len(uvals) == 0:
        return np.zeros_like(valid), np.zeros_like(z_egm), z_egm.copy()

    main_lbl = uvals[np.argmax(ucnts)]
    pool_mask = lbl == main_lbl

    # 若无 HydroLAKES 水深栅格（如玛尔挡/拉西瓦/九甸峡/海甸峡/石头峡），使用距离变换 + 高程差生成自然水下库盆
    if (not has_bath) or float(np.max(bath_cal[pool_mask])) < 1.0:
        dist = ndimage.distance_transform_edt(pool_mask).astype(np.float32)
        dmax_px = float(dist.max()) if dist.max() > 0 else 1.0
        bath_eff = np.where(pool_mask, (dist / dmax_px) * max_depth_m, 0.0).astype(np.float32)
    else:
        bath_eff = np.where(pool_mask, np.clip(bath_cal, 0.0, max_depth_m), 0.0).astype(np.float32)

    dem_depth = np.where(pool_mask, np.clip(pool_level_m - z_egm, 0.0, max_depth_m * 0.45), 0.0)
    bath_ratio = np.clip(bath_eff / max(1.0, max_depth_m), 0.0, 1.0)
    total_depth = np.where(pool_mask, dem_depth + (max_depth_m - dem_depth) * bath_ratio, 0.0).astype(np.float32)

    # 柔和滤波平滑水下库盆地形并保持岸线处严格归零
    total_depth = ndimage.gaussian_filter(total_depth, sigma=1.1)
    total_depth = np.where(pool_mask, total_depth, 0.0).astype(np.float32)

    z_carved = np.where(pool_mask, np.minimum(z_egm, pool_level_m - total_depth), z_egm).astype(np.float32)
    return pool_mask, total_depth, z_carved


def build_uniform_variant(
    name: str,
    res_m: float,
    bx_bounds: tuple[float, float],
    by_bounds: tuple[float, float],
    E0: float,
    N0: float,
    Z0: float,
    az_rad: float,
    pool_level_m: float,
    max_depth_m: float,
    half_ext: float,
    to_wgs: Transformer,
    inv_tf,
    dem_raw: np.ndarray,
    valid_raw: np.ndarray,
    bath_raw: np.ndarray | None,
    bath_inv_tf,
    other_lakes_raw: np.ndarray | None,
    fabdem_interp,
    out_dir: str,
):
    """构建单一均匀分辨率流域网格（180 m / 270 m / 500 m）用于性能基准对比。"""
    t0 = time.time()
    bx_min = math.floor(bx_bounds[0] / res_m) * res_m
    bx_max = math.ceil(bx_bounds[1] / res_m) * res_m
    by_min = math.floor(by_bounds[0] / res_m) * res_m
    by_max = math.ceil(by_bounds[1] / res_m) * res_m
    bx_vec = np.arange(bx_min, bx_max + 0.5 * res_m, res_m, dtype=np.float64)
    by_vec = np.arange(by_min, by_max + 0.5 * res_m, res_m, dtype=np.float64)

    k = max(1, int(round(res_m / 90.0)))
    dem_sm = smooth_valid_dem(dem_raw, valid_raw, k)
    z_egm, valid, bath_cal, lakes_m, _ = sample_raster_to_local_grid(
        bx_vec, by_vec, E0, N0, az_rad, to_wgs, inv_tf, dem_sm, valid_raw, bath_raw, bath_inv_tf, other_lakes_raw
    )
    pool_mask, total_depth, z_carved = compute_pool_and_bathymetry(
        z_egm, valid, bath_cal, bx_vec, by_vec, pool_level_m, max_depth_m
    )
    z_local = (z_carved - Z0).astype(np.float32)

    # 挖空现有 ±half_ext 局部精细工程区（与多分辨率方案一致的比较口径）
    BX, BY = np.meshgrid(bx_vec, by_vec)
    cx = 0.5 * (BX[:-1, :-1] + BX[1:, 1:])
    cy = 0.5 * (BY[:-1, :-1] + BY[1:, 1:])
    quad_excl = (np.abs(cx) < half_ext - 10.0) & (np.abs(cy) < half_ext - 10.0)

    tex_path = os.path.join(out_dir, f"{name}_albedo.jpg")
    tex_sz = 2048 if res_m >= 270 else 4096
    paint_terrain_texture(z_carved, valid, res_m, pool_level_m, total_depth, lakes_m, tex_sz, tex_path)

    uv_bounds = (float(bx_vec[0]), float(bx_vec[-1]), float(by_vec[0]), float(by_vec[-1]))
    verts, uvs, tris = build_masked_mesh(bx_vec, by_vec, z_local, valid, uv_bounds, quad_exclude=quad_excl)

    npz_path = os.path.join(out_dir, f"{name}_payload.npz")
    meta = {
        "variant": name,
        "resolution_m": res_m,
        "meshes": [
            {
                "name": "Basin_Terrain_Uniform",
                "role": "terrain",
                "texture": os.path.basename(tex_path),
                "roughness": 0.90,
                "vertex_count": int(len(verts)),
                "triangle_count": int(len(tris)),
            }
        ],
        "total_vertices": int(len(verts)),
        "total_triangles": int(len(tris)),
        "prepare_sec": round(time.time() - t0, 2),
    }
    np.savez(
        npz_path,
        m0_verts=verts,
        m0_uvs=uvs,
        m0_tris=tris,
        meta_json=json.dumps(meta, ensure_ascii=False),
    )
    print(
        f"[{name}] grid={valid.shape}, verts={len(verts):,}, tris={len(tris):,}, "
        f"prep={meta['prepare_sec']}s -> {os.path.basename(npz_path)}"
    )
    return meta


def build_multires_mosaic(
    site: str,
    area_km2: float,
    wgs_bounds: tuple[float, float, float, float],
    bx_bounds: tuple[float, float],
    by_bounds: tuple[float, float],
    pool_bx_bounds: tuple[float, float],
    pool_by_bounds: tuple[float, float],
    E0: float,
    N0: float,
    Z0: float,
    az_rad: float,
    pool_level_m: float,
    max_depth_m: float,
    half_ext: float,
    to_wgs: Transformer,
    to_utm: Transformer,
    to_merc: Transformer,
    inv_tf,
    dem_raw: np.ndarray,
    valid_raw: np.ndarray,
    sdf_90: np.ndarray,
    bath_raw: np.ndarray | None,
    bath_inv_tf,
    other_lakes_raw: np.ndarray | None,
    rivers_geojson: str,
    fabdem_full_interp,
    fabdem_border_interp,
    fabdem_rgb_interp,
    out_dir: str,
    auto_s2: bool = False,
    mid_z_override: int | None = None,
    skip_mid_bath_paint: bool = False,
):
    """
    构建推荐方案 `multi_res_mosaic`（整倍谐波三层无缝嵌套 + SDF 平滑外轮廓 + 20 m 水密精细坝址侧壁）：
      - Tier 0: 现有 30 m / 1:1 局部枢纽（±half_ext，原样保留并通过噪声羽化融入中环）
      - Tier 1 (`Basin_Terrain_Mid`): 步长 146–183 m，向内延伸至 ±inner_cut 托底局部地形外缘，
                贴图直接融合 4K 开源哨兵二号 2025 真实影像与局部边界色调
      - Tier 2 (`Basin_Terrain_Outer`): 依据流域面积自适应整倍谐波步长（大流域 4x，中小流域 2x），
                边界与 Tier 1 消除 T-junction，外缘沿 SDF 零等值线平滑吸附
      - Tier W (`Basin_Reservoir_Water`): 完整库区 3D 水面，向内承接局部水面羽化
      - Tier S (`Basin_Edge_Skirt`) & Tier G (`Basin_Glow_Curtain`) & Tier R (`Basin_River_Network`)
    """
    t0 = time.time()
    n_inner = 25 if site == "haidianxia" else max(8, int(round(half_ext / 150.0)))
    mid_res = half_ext / n_inner
    inner_cut = half_ext - (4.0 if site == "haidianxia" else 3.0) * mid_res
    ratio = 4 if (area_km2 >= 55000.0 or site == "haidianxia") else 2
    outer_res = mid_res * ratio

    # 中环边界严格对齐 outer_res 整数倍，外扩库区缓冲以包络两岸库岸山体（同时限制单轴跨度控体积）
    pad_mid = 6500.0 if area_km2 >= 50000.0 else 4500.0
    mx0_raw = max(min(pool_bx_bounds[0] - pad_mid, -half_ext - 4000.0), bx_bounds[0] - outer_res, -38000.0)
    mx1_raw = min(max(pool_bx_bounds[1] + pad_mid, half_ext + 4000.0), bx_bounds[1] + outer_res, 38000.0)
    my0_raw = max(min(pool_by_bounds[0] - pad_mid, -half_ext - 4000.0), by_bounds[0] - outer_res, -72000.0)
    my1_raw = min(max(pool_by_bounds[1] + pad_mid, half_ext + 2500.0), by_bounds[1] + outer_res, 18000.0)

    mx0 = math.floor(mx0_raw / outer_res) * outer_res
    mx1 = math.ceil(mx1_raw / outer_res) * outer_res
    my0 = math.floor(my0_raw / outer_res) * outer_res
    my1 = math.ceil(my1_raw / outer_res) * outer_res

    nx_mid = int(round((mx1 - mx0) / mid_res)) + 1
    ny_mid = int(round((my1 - my0) / mid_res)) + 1
    mbx = mx0 + np.arange(nx_mid, dtype=np.float64) * mid_res
    mby = my0 + np.arange(ny_mid, dtype=np.float64) * mid_res

    # 外环边界同样严格对齐 outer_res 整数倍，且至少包络中环
    ox0 = math.floor((min(bx_bounds[0], mx0) - outer_res) / outer_res) * outer_res
    ox1 = math.ceil((max(bx_bounds[1], mx1) + outer_res) / outer_res) * outer_res
    oy0 = math.floor((min(by_bounds[0], my0) - outer_res) / outer_res) * outer_res
    oy1 = math.ceil((max(by_bounds[1], my1) + outer_res) / outer_res) * outer_res

    # 若启用 --auto-s2，则按当前站点实际中环/外环精确 WGS84 包络自动拉取/复用本地哨兵二号 2025 瓦片缓存
    if auto_s2:
        c_az, s_az = math.cos(az_rad), math.sin(az_rad)
        def corners_to_wgs_bbox(x0, x1, y0, y1, pad_deg):
            xs_c = np.array([x0, x1, x0, x1], dtype=np.float64)
            ys_c = np.array([y0, y0, y1, y1], dtype=np.float64)
            Ec = E0 + xs_c * c_az + ys_c * s_az
            Nc = N0 - xs_c * s_az + ys_c * c_az
            lo, la = to_wgs.transform(Ec, Nc)
            return [
                round(float(lo.min()) - pad_deg, 4),
                round(float(la.min()) - pad_deg, 4),
                round(float(lo.max()) + pad_deg, 4),
                round(float(la.max()) + pad_deg, 4),
            ]
        mid_wgs_bb = corners_to_wgs_bbox(mx0, mx1, my0, my1, 0.04)
        out_wgs_bb = [
            round(wgs_bounds[0] - 0.08, 4),
            round(wgs_bounds[1] - 0.08, 4),
            round(wgs_bounds[2] + 0.08, 4),
            round(wgs_bounds[3] + 0.08, 4),
        ]
        mid_z = mid_z_override if mid_z_override is not None else (13 if max(mx1 - mx0, my1 - my0) <= 85000.0 else 12)
        out_z = 9 if area_km2 >= 50000.0 else 10
        fetch_js = os.path.join(os.path.dirname(__file__), "fetch_s2_mosaic.mjs")
        cmd_s2 = [
            "node",
            fetch_js,
            "--out-dir", out_dir,
            "--mid-bbox", ",".join(str(v) for v in mid_wgs_bb),
            "--outer-bbox", ",".join(str(v) for v in out_wgs_bb),
            "--mid-z", str(mid_z),
            "--outer-z", str(out_z),
        ]
        subprocess.run(cmd_s2, check=True)

    nx_out = int(round((ox1 - ox0) / outer_res)) + 1
    ny_out = int(round((oy1 - oy0) / outer_res)) + 1
    obx = ox0 + np.arange(nx_out, dtype=np.float64) * outer_res
    oby = oy0 + np.arange(ny_out, dtype=np.float64) * outer_res

    # --- 1) 采样中环（146 m 几何 + SDF 平滑边界） ---
    dem_mid_sm = smooth_valid_dem(dem_raw, valid_raw, 2)
    mz_egm, m_valid, m_bath, m_lakes, m_sdf = sample_raster_to_local_grid(
        mbx, mby, E0, N0, az_rad, to_wgs, inv_tf, dem_mid_sm, valid_raw, bath_raw, bath_inv_tf, other_lakes_raw, sdf_90
    )
    m_pool, m_depth, mz_carved = compute_pool_and_bathymetry(
        mz_egm, m_valid, m_bath, mbx, mby, pool_level_m, max_depth_m
    )
    mz_local = (mz_carved - Z0).astype(np.float32)

    # 重叠带（1022..1460 m）精确贴合局部 Terrain_FABDEM - 0.8 m 托底；外延 1460..3000 m 做 C1 高程羽化
    MBX, MBY = np.meshgrid(mbx, mby)
    if fabdem_full_interp is not None and fabdem_border_interp is not None:
        full_tree, fab_z_full = fabdem_full_interp
        border_tree, fab_z_border = fabdem_border_interp
        cheb_m = np.maximum(np.abs(MBX), np.abs(MBY))
        # (a) 重叠托底区：直接贴紧 Terrain_FABDEM 真实高程并下压 0.8 m 绝不穿透
        overlap_band = m_valid & (cheb_m <= half_ext + 1.0) & (cheb_m >= inner_cut - 1.0)
        if np.any(overlap_band):
            _, nn_f = full_tree.query(np.stack([MBX[overlap_band], MBY[overlap_band]], axis=1), k=3)
            mz_local[overlap_band] = (np.mean(fab_z_full[nn_f], axis=1) - 0.8).astype(np.float32)
        # (b) 外延羽化区（1460..3000 m）：从边界高程差平滑过渡回 MERIT 地形
        dx_box = np.maximum(np.abs(MBX) - half_ext, 0.0)
        dy_box = np.maximum(np.abs(MBY) - half_ext, 0.0)
        dist_box = np.hypot(dx_box, dy_box)
        blend_band = m_valid & (dist_box > 0.5) & (dist_box <= 1650.0)
        if np.any(blend_band):
            px = np.clip(MBX[blend_band], -half_ext, half_ext)
            py = np.clip(MBY[blend_band], -half_ext, half_ext)
            _, nn_b = border_tree.query(np.stack([px, py], axis=1), k=3)
            z_fab_edge = np.mean(fab_z_border[nn_b], axis=1)
            pj = np.clip(np.rint((px - mx0) / mid_res).astype(np.int32), 0, nx_mid - 1)
            pi = np.clip(np.rint((py - my0) / mid_res).astype(np.int32), 0, ny_mid - 1)
            # 注意读取未修改的原始 MERIT 边界高程
            z_merit_edge = (mz_carved[pi, pj] - Z0)
            dz = np.where(np.isfinite(z_merit_edge), z_fab_edge - z_merit_edge, 0.0)
            dz = np.clip(dz, -65.0, 65.0)
            t = np.clip(dist_box[blend_band] / 1650.0, 0.0, 1.0)
            w_smooth = 1.0 - (3.0 * t * t - 2.0 * t * t * t)
            mz_local[blend_band] = (mz_local[blend_band] + dz * w_smooth).astype(np.float32)

    # 若已生成高密 field-grid.json，直接将中环落入真实高密水库槽内的顶面提前下压至库底下方 -10 m，彻底杜绝粗地形桥接切割水面
    hd_field_path_mid = os.path.join(REPO_ROOT, "src", "app", "frontend", "static-assets", "scenes", site, "field-grid.json")
    if os.path.exists(hd_field_path_mid):
        try:
            with open(hd_field_path_mid, "r", encoding="utf-8") as hff:
                hfg = json.load(hff)
            hg = hfg["grid"]
            hnx, hny = int(hg["nx"]), int(hg["ny"])
            hx0, hx1 = float(hg["xMin"]), float(hg["xMax"])
            hz0, hz1 = float(hg["zMin"]), float(hg["zMax"])
            hbed = np.array([np.nan if v is None else float(v) for v in hg["bedElevM"]], dtype=np.float32).reshape((hny, hnx))
            hwet = np.isfinite(hbed)
            if np.any(hwet):
                MTZ_m = -MBY
                hj = (MBX - hx0) / max(1.0, hx1 - hx0) * (hnx - 1)
                hi = (MTZ_m - hz0) / max(1.0, hz1 - hz0) * (hny - 1)
                in_hg = m_valid & (hj >= 0) & (hj <= hnx - 1) & (hi >= 0) & (hi <= hny - 1)
                if np.any(in_hg):
                    # 轻微外扩 1 格确保 58 m 中环顶点完整下沉于 25 m 高密库盆之下
                    hwet_d = ndimage.binary_dilation(hwet, iterations=1)
                    _, hnn = ndimage.distance_transform_edt(~hwet, return_indices=True)
                    hbed_fill = hbed[hnn[0], hnn[1]]
                    s_wet = ndimage.map_coordinates(hwet_d.astype(np.float32), [hi[in_hg], hj[in_hg]], order=1, mode="constant", cval=0.0) >= 0.35
                    s_bed = ndimage.map_coordinates(hbed_fill, [hi[in_hg], hj[in_hg]], order=1, mode="nearest")
                    # 仅对库槽及局部边缘 120 m 外实施下沉（避免破坏坝址山体）
                    outside_dam_core = (np.abs(MBX[in_hg]) > half_ext - 150.0) | (np.abs(MBY[in_hg]) > half_ext - 150.0)
                    carve_sel = s_wet & outside_dam_core
                    if np.any(carve_sel):
                        cur_z = mz_local[in_hg]
                        target_z = (s_bed - Z0 - 10.0).astype(np.float32)
                        cur_z[carve_sel] = np.minimum(cur_z[carve_sel], target_z[carve_sel])
                        mz_local[in_hg] = cur_z
                        print(f"[mid-carve] Pre-carved {int(carve_sel.sum())} Basin_Terrain_Mid vertices under HD reservoir bed")
        except Exception as exc:
            print(f"[mid-carve] Skipped ({exc})")

    # --- 2) 采样外环（584 m 几何 + SDF 平滑边界） ---
    dem_out_sm = smooth_valid_dem(dem_raw, valid_raw, 6)
    oz_egm, o_valid, _, o_lakes, o_sdf = sample_raster_to_local_grid(
        obx, oby, E0, N0, az_rad, to_wgs, inv_tf, dem_out_sm, valid_raw, None, None, other_lakes_raw, sdf_90
    )
    oz_local = (oz_egm - Z0).astype(np.float32)

    # --- 3) 消除中环(146 m) 与外环(584 m) 接缝 T-junction 裂缝 ---
    oj0 = int(round((mx0 - ox0) / outer_res))
    oj1 = int(round((mx1 - ox0) / outer_res))
    oi0 = int(round((my0 - oy0) / outer_res))
    oi1 = int(round((my1 - oy0) / outer_res))

    for m_row, o_row in [(0, oi0), (ny_mid - 1, oi1)]:
        if 0 <= o_row < ny_out:
            for k_seg in range(oj0, oj1):
                if 0 <= k_seg < nx_out - 1:
                    mj0 = (k_seg - oj0) * ratio
                    if o_valid[o_row, k_seg] and o_valid[o_row, k_seg + 1]:
                        za = float(oz_local[o_row, k_seg])
                        zb = float(oz_local[o_row, k_seg + 1])
                        for step in range(ratio + 1):
                            if m_valid[m_row, mj0 + step]:
                                mz_local[m_row, mj0 + step] = za + (zb - za) * (step / ratio)
    for m_col, o_col in [(0, oj0), (nx_mid - 1, oj1)]:
        if 0 <= o_col < nx_out:
            for k_seg in range(oi0, oi1):
                if 0 <= k_seg < ny_out - 1:
                    mi0 = (k_seg - oi0) * ratio
                    if o_valid[k_seg, o_col] and o_valid[k_seg + 1, o_col]:
                        za = float(oz_local[k_seg, o_col])
                        zb = float(oz_local[k_seg + 1, o_col])
                        for step in range(ratio + 1):
                            if m_valid[mi0 + step, m_col]:
                                mz_local[mi0 + step, m_col] = za + (zb - za) * (step / ratio)

    # --- 4) 基于 2025 开源哨兵二号卫星影像（z=13 原生高密采样至 2560–3072 -> 4096）绘制中环高清纹理 ---
    tex_res = 22.0  # 2x 锐度直采，消除 42 m 二次降采样糊化
    n_tx = int(np.clip(round((mx1 - mx0) / tex_res), 1536, 3072))
    n_ty = int(np.clip(round((my1 - my0) / tex_res), 1536, 3584))
    tbx = np.linspace(mx0, mx1, n_tx)
    tby = np.linspace(my0, my1, n_ty)
    tz_egm, t_valid, t_bath, t_lakes, _ = sample_raster_to_local_grid(
        tbx, tby, E0, N0, az_rad, to_wgs, inv_tf, dem_raw, valid_raw, bath_raw, bath_inv_tf, other_lakes_raw, sdf_90
    )
    t_pool, t_depth, tz_carved = compute_pool_and_bathymetry(
        tz_egm, t_valid, t_bath, tbx, tby, pool_level_m, max_depth_m
    )
    mid_s2_meta = os.path.join(out_dir, "s2_mid_tiles.json")
    mid_sat = sample_s2_satellite_to_local(mid_s2_meta, tbx, tby, E0, N0, az_rad, to_merc)
    mid_tex = os.path.join(out_dir, "multi_res_mosaic_mid_albedo.jpg")
    # 对拥有独立高密水下库盆 GLB 的站点（如龙羊峡/玛尔挡），中环岸坡保持 100% 纯净实景卫星影像，不叠加 90 m 粗蓝库底染色
    mid_depth_for_paint = None if skip_mid_bath_paint else t_depth
    paint_terrain_texture(
        tz_carved, t_valid, float(tbx[1] - tbx[0]), pool_level_m, mid_depth_for_paint, t_lakes & (~t_pool),
        4096, mid_tex, bx_vec=tbx, by_vec=tby, fabdem_rgb_tree=fabdem_rgb_interp, half_ext=half_ext, sat_rgb=mid_sat
    )

    # --- 5) 构建中环网格（挖空内部 ±inner_cut，外缘 SDF 零等值线平滑吸附） ---
    mcx = 0.5 * (MBX[:-1, :-1] + MBX[1:, 1:])
    mcy = 0.5 * (MBY[:-1, :-1] + MBY[1:, 1:])
    mid_excl = (np.abs(mcx) < inner_cut - 1.0) & (np.abs(mcy) < inner_cut - 1.0)
    mid_uv_bounds = (float(mbx[0]), float(mbx[-1]), float(mby[0]), float(mby[-1]))

    def mid_snap_exclude(vx_arr, vy_arr):
        on_inner = (np.abs(vx_arr) <= inner_cut + mid_res) & (np.abs(vy_arr) <= inner_cut + mid_res)
        on_seam = (
            (np.abs(vx_arr - mx0) < mid_res * 0.6)
            | (np.abs(vx_arr - mx1) < mid_res * 0.6)
            | (np.abs(vy_arr - my0) < mid_res * 0.6)
            | (np.abs(vy_arr - my1) < mid_res * 0.6)
        )
        return on_inner | on_seam

    m_verts, m_uvs, m_tris = build_masked_mesh(
        mbx, mby, mz_local, m_valid, mid_uv_bounds, quad_exclude=mid_excl,
        sdf_grid=m_sdf, snap_exclude_fn=mid_snap_exclude, res_m=mid_res,
    )

    # --- 6) 构建外环网格（挖空中环矩形 [mx0, mx1] × [my0, my1]，外缘 SDF 平滑吸附） ---
    OBX, OBY = np.meshgrid(obx, oby)
    ocx = 0.5 * (OBX[:-1, :-1] + OBX[1:, 1:])
    ocy = 0.5 * (OBY[:-1, :-1] + OBY[1:, 1:])
    out_excl = (ocx > mx0 + 1.0) & (ocx < mx1 - 1.0) & (ocy > my0 + 1.0) & (ocy < my1 - 1.0)

    out_s2_meta = os.path.join(out_dir, "s2_outer_tiles.json")
    out_sat = sample_s2_satellite_to_local(out_s2_meta, obx, oby, E0, N0, az_rad, to_merc)
    out_tex = os.path.join(out_dir, "multi_res_mosaic_outer_albedo.jpg")
    paint_terrain_texture(oz_egm, o_valid, outer_res, pool_level_m, None, o_lakes, 2048, out_tex, sat_rgb=out_sat)
    out_uv_bounds = (float(obx[0]), float(obx[-1]), float(oby[0]), float(oby[-1]))

    def out_snap_exclude(vx_arr, vy_arr):
        return (
            (vx_arr >= mx0 - outer_res * 0.6)
            & (vx_arr <= mx1 + outer_res * 0.6)
            & (vy_arr >= my0 - outer_res * 0.6)
            & (vy_arr <= my1 + outer_res * 0.6)
        )

    o_verts, o_uvs, o_tris = build_masked_mesh(
        obx, oby, oz_local, o_valid, out_uv_bounds, quad_exclude=out_excl,
        sdf_grid=o_sdf, snap_exclude_fn=out_snap_exclude, res_m=outer_res,
    )

    # --- 7) 构建连贯闭合的全息边界墙与向上光幕（中环/外环外轮廓 + 20 m 高精度精细枢纽下游轮廓无缝合龙） ---
    basin_span_m = float(max(bx_bounds[1] - bx_bounds[0], by_bounds[1] - by_bounds[0], 30000.0))
    # 与前端 enhanceTerrain* 完全一致的 C1 光滑圆角下游轮廓符号距离（>0 表示轮廓外）
    y_dn_max = half_ext - 140.0
    if site == "longyangxia":
        rr_fillet = 900.0
        rl_fillet = 440.0
    else:
        r_sym = float(min(560.0, round(half_ext * 0.30)))
        rr_fillet = r_sym
        rl_fillet = r_sym
    rx_c, ry_c = -half_ext + rr_fillet, y_dn_max - rr_fillet
    lx_c, ly_c = half_ext - rl_fillet, y_dn_max - rl_fillet

    # 自动检测左右两翼中环实际托底最大下游 by（供前端着色器零缝隙衔接）
    def detect_backed_max_by(x_side: float) -> float:
        test_ys = np.arange(-200.0, y_dn_max, 40.0)
        fc = np.full_like(test_ys, (x_side - mx0) / mid_res)
        fr = (test_ys - my0) / mid_res
        svals = ndimage.map_coordinates(m_sdf, np.array([fr, fc]), order=1, mode="nearest")
        valid_ys = test_ys[svals > 0.35]
        return float(valid_ys.max()) if len(valid_ys) else 0.0

    backed_right_max_by = 80.0 if site == "longyangxia" else round(min(detect_backed_max_by(-half_ext), ry_c), 1)
    backed_left_max_by = 840.0 if site == "longyangxia" else round(min(detect_backed_max_by(half_ext), ly_c), 1)

    def dam_dn_rim_dist(ex, ey):
        d_front = ey - y_dn_max
        d_side = np.abs(ex) - half_ext
        d_arc_r = np.where((ex < rx_c) & (ey > ry_c), np.hypot(ex - rx_c, ey - ry_c) - rr_fillet, -1e5)
        d_arc_l = np.where((ex > lx_c) & (ey > ly_c), np.hypot(ex - lx_c, ey - ly_c) - rl_fillet, -1e5)
        return np.maximum(np.maximum(d_front, d_side), np.maximum(d_arc_r, d_arc_l))

    def keep_mid_outer_edge(ex, ey):
        not_inner = ~((np.abs(ex) < inner_cut + mid_res * 0.6) & (np.abs(ey) < inner_cut + mid_res * 0.6))
        not_seam = ~(
            (np.abs(ex - mx0) < mid_res * 0.6)
            | (np.abs(ex - mx1) < mid_res * 0.6)
            | (np.abs(ey - my0) < mid_res * 0.6)
            | (np.abs(ey - my1) < mid_res * 0.6)
        )
        # 剔除被局部精细大坝地形覆盖的内部 D8 坝址截断边，由 20 m 精细下游轮廓裙摆无缝接管
        not_buried_in_dam = (ey < -100.0) | (dam_dn_rim_dist(ex, ey) > -45.0)
        return not_inner & not_seam & not_buried_in_dam

    def keep_out_outer_edge(ex, ey):
        not_mid_box = ~(
            (ex >= mx0 - outer_res * 0.6)
            & (ex <= mx1 + outer_res * 0.6)
            & (ey >= my0 - outer_res * 0.6)
            & (ey <= my1 + outer_res * 0.6)
        )
        return not_mid_box

    (s_verts, s_uvs, s_tris), (g_verts, g_uvs, g_tris) = build_outer_geological_skirt(
        [(m_verts, m_tris, keep_mid_outer_edge), (o_verts, o_tris, keep_out_outer_edge)],
        basin_span_m=basin_span_m,
    )

    # 沿局部精细枢纽下游 C1 光滑轮廓（20 m 步长）采样局部真实表面高程，生成零缝隙水密侧壁与光幕
    if fabdem_full_interp is not None:
        ftree, fz = fabdem_full_interp
        step_m = 20.0
        pts = []
        # 1) 右岸直线 (-half_ext, -200 -> ry_c)
        for yv in np.arange(-200.0, ry_c, step_m):
            pts.append((-half_ext, float(yv)))
        # 2) 右下游圆角弧 (angle pi -> pi/2)
        n_ar = max(12, int(round((0.5 * math.pi * rr_fillet) / step_m)))
        for k in range(n_ar):
            ang = math.pi - (0.5 * math.pi) * (k / n_ar)
            pts.append((rx_c + rr_fillet * math.cos(ang), ry_c + rr_fillet * math.sin(ang)))
        # 3) 下游前缘直线 (rx_c -> lx_c, y = y_dn_max)
        for xv in np.arange(rx_c, lx_c, step_m):
            pts.append((float(xv), y_dn_max))
        # 4) 左下游圆角弧 (angle pi/2 -> 0)
        n_al = max(10, int(round((0.5 * math.pi * rl_fillet) / step_m)))
        for k in range(n_al):
            ang = 0.5 * math.pi * (1.0 - k / n_al)
            pts.append((lx_c + rl_fillet * math.cos(ang), ly_c + rl_fillet * math.sin(ang)))
        # 5) 左岸直线 (+half_ext, ly_c -> -200) 保证左右两翼无论流域界线在何处都能无缝合龙
        for yv in np.arange(ly_c, -200.0 - 1.0, -step_m):
            pts.append((half_ext, float(yv)))
        pts_arr = np.asarray(pts, dtype=np.float64)

        # 仅保留暴露于 D8 流域外（或紧贴 D8 外缘 1.2 格内用于无缝搭接）的精细下游边段
        mid_pts = 0.5 * (pts_arr[:-1] + pts_arr[1:])
        f_col = (mid_pts[:, 0] - mx0) / mid_res
        f_row = (mid_pts[:, 1] - my0) / mid_res
        sdf_mid = ndimage.map_coordinates(m_sdf, np.array([f_row, f_col]), order=1, mode="nearest")
        keep_seg = sdf_mid <= 1.25

        if np.any(keep_seg):
            # 反距离加权精确采样 Terrain_FABDEM 真实表面高程（精度 < 0.3 m）
            dists, nn_idx = ftree.query(pts_arr, k=4)
            w_idw = 1.0 / np.maximum(dists, 1e-3)
            z_pts = (np.sum(fz[nn_idx] * w_idw, axis=1) / np.sum(w_idw, axis=1) - 0.35).astype(np.float32)

            idx_seg = np.flatnonzero(keep_seg)
            p0 = np.column_stack([pts_arr[idx_seg, 0], pts_arr[idx_seg, 1], z_pts[idx_seg]]).astype(np.float32)
            p1 = np.column_stack([pts_arr[idx_seg + 1, 0], pts_arr[idx_seg + 1, 1], z_pts[idx_seg + 1]]).astype(np.float32)
            n_e = len(idx_seg)
            drop_dn = 280.0
            rise_dn = 280.0
            p0_bot = p0.copy(); p0_bot[:, 2] -= drop_dn
            p1_bot = p1.copy(); p1_bot[:, 2] -= drop_dn
            p0_top = p0.copy(); p0_top[:, 2] += rise_dn
            p1_top = p1.copy(); p1_top[:, 2] += rise_dn

            ch0 = ((p0[:, 0] * 0.73 + p0[:, 1] * 0.68) / 1000.0).astype(np.float32)
            ch1 = ((p1[:, 0] * 0.73 + p1[:, 1] * 0.68) / 1000.0).astype(np.float32)

            # 追加到 Basin_Edge_Skirt
            dv = np.empty((n_e * 4, 3), dtype=np.float32)
            dv[0::4] = p0; dv[1::4] = p0_bot; dv[2::4] = p1_bot; dv[3::4] = p1
            du = np.empty((n_e * 4, 2), dtype=np.float32)
            du[0::4, 0] = ch0; du[0::4, 1] = 0.0
            du[1::4, 0] = ch0; du[1::4, 1] = 1.0
            du[2::4, 0] = ch1; du[2::4, 1] = 1.0
            du[3::4, 0] = ch1; du[3::4, 1] = 0.0
            b_off = len(s_verts) + np.arange(n_e, dtype=np.uint32) * 4
            dt = np.concatenate([
                np.stack([b_off, b_off + 1, b_off + 2], axis=1),
                np.stack([b_off, b_off + 2, b_off + 3], axis=1),
            ], axis=0)
            s_verts = np.concatenate([s_verts, dv], axis=0)
            s_uvs = np.concatenate([s_uvs, du], axis=0)
            s_tris = np.concatenate([s_tris, dt], axis=0)

            # 同步追加到 Basin_Glow_Curtain
            gv = np.empty((n_e * 4, 3), dtype=np.float32)
            gv[0::4] = p0; gv[1::4] = p1; gv[2::4] = p1_top; gv[3::4] = p0_top
            gu = np.empty((n_e * 4, 2), dtype=np.float32)
            gu[0::4, 0] = ch0; gu[0::4, 1] = 1.0
            gu[1::4, 0] = ch1; gu[1::4, 1] = 1.0
            gu[2::4, 0] = ch1; gu[2::4, 1] = 0.0
            gu[3::4, 0] = ch0; gu[3::4, 1] = 0.0
            g_off = len(g_verts) + np.arange(n_e, dtype=np.uint32) * 4
            gt = np.concatenate([
                np.stack([g_off, g_off + 1, g_off + 2], axis=1),
                np.stack([g_off, g_off + 2, g_off + 3], axis=1),
            ], axis=0)
            g_verts = np.concatenate([g_verts, gv], axis=0)
            g_uvs = np.concatenate([g_uvs, gu], axis=0)
            g_tris = np.concatenate([g_tris, gt], axis=0)
            print(f"[dam-rim-skirt] Stitched {n_e} watertight 20m precision segments along C1 downstream canyon rim")

    # --- 8) 构建全库区 3D 水面网格（向内延伸至 ±inner_cut 承接局部 Reflector 水面羽化；保留库湾绕行至 by>0 的真实上游水域） ---
    water_valid = ndimage.binary_dilation(m_pool, iterations=1) & m_valid
    water_excl = ((np.abs(mcx) < inner_cut - 1.0) & (mcy > -inner_cut - 1.0) & (mcy < half_ext)) | (
        (np.abs(mcx) < half_ext) & (mcy > 0.0) & (mcy < half_ext)
    )
    water_z_local = np.full(m_valid.shape, pool_level_m - Z0, dtype=np.float32)

    w_verts, w_uvs_pos, w_tris = build_masked_mesh(
        mbx, mby, water_z_local, water_valid, mid_uv_bounds, quad_exclude=water_excl
    )
    if len(w_verts):
        # 在局部 Reflector 羽化重叠区内微降 0.14 m 防止 Z-fighting，边界外严格保持 136.0 m
        in_water_overlap = (np.abs(w_verts[:, 0]) <= half_ext + 40.0) & (w_verts[:, 1] >= -half_ext - 40.0)
        w_verts[in_water_overlap, 2] -= 0.14
        wj = np.clip(np.rint((w_verts[:, 0] - mx0) / mid_res).astype(np.int32), 0, nx_mid - 1)
        wi = np.clip(np.rint((w_verts[:, 1] - my0) / mid_res).astype(np.int32), 0, ny_mid - 1)
        w_depth_norm = np.clip(m_depth[wi, wj] / max(1.0, max_depth_m), 0.0, 1.0).astype(np.float32)
        w_uvs = np.stack([w_uvs_pos[:, 0], w_depth_norm], axis=1)
    else:
        w_uvs = w_uvs_pos

    # --- 9) 叠加流域分级三维贴地河网（HydroRIVERS order 3..6，优先对齐高密 field-grid 真实库口零断河） ---
    hd_field_path = os.path.join(REPO_ROOT, "src", "app", "frontend", "static-assets", "scenes", site, "field-grid.json")
    r_verts, r_uvs, r_tris = build_draped_river_network(
        rivers_geojson, E0, N0, az_rad, to_utm,
        mbx, mby, mz_local, m_valid, m_pool,
        obx, oby, oz_local, o_valid,
        half_ext, (mx0, mx1, my0, my1),
        wgs_bounds=wgs_bounds,
        area_km2=area_km2,
        pool_local_y=float(pool_level_m - Z0),
        hd_field_json=hd_field_path,
    )

    # 自动计算全流域 / 全库区 / 水下库盆三维相机预设与全息底面网格中心（Three.js: tx=bx, ty=bz, tz=-by）
    bc_bx = 0.5 * (bx_bounds[0] + bx_bounds[1])
    bc_by = 0.5 * (by_bounds[0] + by_bounds[1])
    bc_tx, bc_tz = round(bc_bx, 0), round(-bc_by, 0)
    b_alt = round(max(65000.0, basin_span_m * 0.72), 0)
    b_back = round(max(45000.0, basin_span_m * 0.62), 0)

    # 若已生成高密 field-grid.json，则优先用其精确库区范围反推全库区/水下视角中心，防止 MERIT 90m 断库偏移
    if hd_field_path and os.path.exists(hd_field_path):
        try:
            with open(hd_field_path, "r", encoding="utf-8") as ff:
                fg = json.load(ff)["grid"]
            fnx, fny = int(fg["nx"]), int(fg["ny"])
            ftx = np.linspace(float(fg["xMin"]), float(fg["xMax"]), fnx)
            ftz = np.linspace(float(fg["zMin"]), float(fg["zMax"]), fny)
            FTX, FTZ = np.meshgrid(ftx, ftz)
            fwet = np.array([v is not None for v in fg["bedElevM"]], dtype=np.bool_).reshape((fny, fnx))
            if np.any(fwet):
                pc_tx = round(float(np.mean(FTX[fwet])), 0)
                pc_tz = round(float(np.mean(FTZ[fwet])), 0)
                p_span = float(max(FTX[fwet].max() - FTX[fwet].min(), FTZ[fwet].max() - FTZ[fwet].min(), 4500.0))
            else:
                pc_tx, pc_tz, p_span = 0.0, 5500.0, 12000.0
        except Exception:
            pc_tx, pc_tz, p_span = 0.0, 5500.0, 12000.0
    elif np.any(m_pool):
        p_bx = MBX[m_pool]
        p_by = MBY[m_pool]
        pc_tx = round(float(np.median(p_bx)), 0)
        pc_tz = round(float(-np.median(p_by)), 0)
        p_span = float(max(p_bx.max() - p_bx.min(), p_by.max() - p_by.min(), 7000.0))
    else:
        pc_tx, pc_tz, p_span = 0.0, 5500.0, 12000.0
    fr_alt = round(np.clip(p_span * 0.50, 2600.0, 32000.0), 0)
    fr_back = round(np.clip(p_span * 0.62, 3000.0, 42000.0), 0)
    uw_alt = round(np.clip(p_span * 0.28, 1500.0, 14000.0), 0)
    uw_back = round(np.clip(p_span * 0.34, 1900.0, 18000.0), 0)
    pool_y_loc = round(pool_level_m - Z0, 1)

    if site == "haidianxia":
        # 海甸峡库区沿 +X/-Z 延伸，镜头置于大坝 (0,0) 下游侧，将大坝留在画面左下方并完整斜瞰整条 9.4 km 连续库区
        fr_pos = [-1550.0, 3150.0, 1850.0]
        uw_pos = [-320.0, 1850.0, 1080.0]
        pc_tx, pc_tz = 2350.0, -520.0
    else:
        fr_pos = [round(pc_tx - fr_back * 0.42, 0), fr_alt, round(pc_tz - fr_back, 0)]
        uw_pos = [round(pc_tx - uw_back * 0.48, 0), uw_alt, round(pc_tz - uw_back, 0)]

    auto_basin_ext = {
        "basinCenterThree": [bc_tx, bc_tz],
        "basinSpanM": round(basin_span_m, 0),
        "maxDistance": round(max(180000.0, basin_span_m * 1.38), 0),
        "maxTargetRadius": round(max(120000.0, basin_span_m * 0.90), 0),
        "safeEdgeM": round(max(200000.0, basin_span_m * 1.25), 0),
        "rimConfig": {
            "yDnMax": round(y_dn_max, 1),
            "rrFillet": round(rr_fillet, 1),
            "rlFillet": round(rl_fillet, 1),
            "backedRightMaxBy": round(backed_right_max_by, 1),
            "backedLeftMaxBy": round(backed_left_max_by, 1),
        },
        "presets": {
            "basin": {
                "position": [round(bc_tx - b_back * 0.24, 0), b_alt, round(bc_tz - b_back, 0)],
                "focus": [bc_tx, round(max(400.0, pool_y_loc + 600.0), 0), bc_tz],
            },
            "fullReservoir": {
                "position": fr_pos,
                "focus": [pc_tx, pool_y_loc, pc_tz],
            },
            "underwater": {
                "position": uw_pos,
                "focus": [pc_tx, round(pool_y_loc * 0.45, 0), pc_tz],
            },
        },
    }

    npz_path = os.path.join(out_dir, "multi_res_mosaic_payload.npz")
    meta = {
        "variant": "multi_res_mosaic",
        "site": site,
        "mid_resolution_m": round(mid_res, 2),
        "outer_resolution_m": round(outer_res, 2),
        "mid_bounds_local_m": [mx0, mx1, my0, my1],
        "outer_bounds_local_m": [ox0, ox1, oy0, oy1],
        "pool_level_local_y_m": round(pool_level_m - Z0, 2),
        "max_bathymetry_depth_m": round(max_depth_m, 2),
        "auto_basin_extension_meta": auto_basin_ext,
        "meshes": [
            {
                "name": "Basin_Terrain_Mid",
                "role": "terrain",
                "texture": os.path.basename(mid_tex),
                "roughness": 0.90,
                "vertex_count": int(len(m_verts)),
                "triangle_count": int(len(m_tris)),
            },
            {
                "name": "Basin_Terrain_Outer",
                "role": "terrain",
                "texture": os.path.basename(out_tex),
                "roughness": 0.92,
                "vertex_count": int(len(o_verts)),
                "triangle_count": int(len(o_tris)),
            },
            {
                "name": "Basin_Reservoir_Water",
                "role": "water",
                "texture": "",
                "roughness": 0.14,
                "vertex_count": int(len(w_verts)),
                "triangle_count": int(len(w_tris)),
            },
            {
                "name": "Basin_Edge_Skirt",
                "role": "skirt",
                "texture": "",
                "roughness": 0.94,
                "vertex_count": int(len(s_verts)),
                "triangle_count": int(len(s_tris)),
            },
            {
                "name": "Basin_Glow_Curtain",
                "role": "glow_curtain",
                "texture": "",
                "roughness": 0.20,
                "vertex_count": int(len(g_verts)),
                "triangle_count": int(len(g_tris)),
            },
            {
                "name": "Basin_River_Network",
                "role": "river",
                "texture": "",
                "roughness": 0.18,
                "vertex_count": int(len(r_verts)),
                "triangle_count": int(len(r_tris)),
            },
        ],
        "total_vertices": int(len(m_verts) + len(o_verts) + len(w_verts) + len(s_verts) + len(g_verts) + len(r_verts)),
        "total_triangles": int(len(m_tris) + len(o_tris) + len(w_tris) + len(s_tris) + len(g_tris) + len(r_tris)),
        "prepare_sec": round(time.time() - t0, 2),
    }
    np.savez(
        npz_path,
        m0_verts=m_verts,
        m0_uvs=m_uvs,
        m0_tris=m_tris,
        m1_verts=o_verts,
        m1_uvs=o_uvs,
        m1_tris=o_tris,
        m2_verts=w_verts,
        m2_uvs=w_uvs,
        m2_tris=w_tris,
        m3_verts=s_verts,
        m3_uvs=s_uvs,
        m3_tris=s_tris,
        m4_verts=g_verts,
        m4_uvs=g_uvs,
        m4_tris=g_tris,
        m5_verts=r_verts,
        m5_uvs=r_uvs,
        m5_tris=r_tris,
        meta_json=json.dumps(meta, ensure_ascii=False),
    )
    print(
        f"[multi_res_mosaic] Mid({mid_res:.0f}m)={len(m_verts):,}v/{len(m_tris):,}t | "
        f"Outer({outer_res:.0f}m)={len(o_verts):,}v/{len(o_tris):,}t | "
        f"Water={len(w_verts):,}v/{len(w_tris):,}t | Skirt={len(s_verts):,}v/{len(s_tris):,}t | "
        f"Glow={len(g_verts):,}v/{len(g_tris):,}t | River={len(r_verts):,}v/{len(r_tris):,}t | "
        f"total={meta['total_vertices']:,}v/{meta['total_triangles']:,}t ({meta['prepare_sec']}s)"
    )
    return meta


def main():
    parser = argparse.ArgumentParser(description="生成多尺度流域三维地形与库盆网格载荷")
    parser.add_argument("--site", default="longyangxia", help="站点 ID")
    parser.add_argument("--variants", default="180m,270m,500m,multi_res_mosaic", help="逗号分隔的构建方案")
    parser.add_argument("--out-dir", required=True, help="输出目录")
    parser.add_argument("--fabdem-verts", default="", help="局部 Terrain_FABDEM 顶点 .npy 路径（可选）")
    parser.add_argument("--auto-s2", action="store_true", help="自动按中环/外环 WGS84 范围调用 fetch_s2_mosaic.mjs 拉取/复用哨兵二号影像")
    parser.add_argument("--mid-z", type=int, default=0, help="强制指定中环 Sentinel-2 瓦片缩放级别（如 13）")
    parser.add_argument("--skip-mid-bath-paint", action="store_true", help="中环纹理不叠加 90 m 粗水下蓝色染色（留给独立 HD 库盆 GLB）")
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    tracemalloc.start()
    t_all = time.time()

    raw_dir = os.path.join(REPO_ROOT, "data", "basin-raw", args.site)
    meta_path = os.path.join(REPO_ROOT, "src", "app", "frontend", "static-assets", "scenes", args.site, "scene.meta.json")
    with open(meta_path, "r", encoding="utf-8") as f:
        smeta = json.load(f)

    cs = smeta["coordinateSystem"]
    crs = cs["crs"]
    E0 = float(cs["originUtm"]["easting"])
    N0 = float(cs["originUtm"]["northing"])
    Z0 = float(cs["originUtm"]["datum_z_egm2008_m"])
    az_rad = math.radians(float(cs["downstreamAzimuthDeg"]))
    half_ext = float(smeta["domainHalfExtentM"])
    pool_level_m = float(smeta["elevationsEgm2008M"]["display_pool_level"])
    max_depth_m = float(smeta["elevationsLocalM"]["display_pool_level"])

    to_utm = Transformer.from_crs("EPSG:4326", crs, always_xy=True)
    to_wgs = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)
    to_merc = Transformer.from_crs(crs, "EPSG:3857", always_xy=True)

    # 读取 90 m 完整流域掩膜 DEM 与站点统计
    dem_tif = os.path.join(raw_dir, "basin_elv_90m.tif")
    with rasterio.open(dem_tif) as src:
        dem_raw = src.read(1).astype(np.float32)
        nodata = src.nodata
        inv_tf = ~src.transform
        tf_dem = src.transform
        dem_shape = dem_raw.shape
        dem_wgs_bounds = (float(src.bounds.left), float(src.bounds.bottom), float(src.bounds.right), float(src.bounds.top))
    valid_raw = np.isfinite(dem_raw) & (dem_raw != nodata) & (dem_raw > -1000.0)

    area_km2 = 132000.0
    stats_path = os.path.join(raw_dir, "basin_stats.json")
    if os.path.exists(stats_path):
        with open(stats_path, "r", encoding="utf-8") as sf:
            area_km2 = float(json.load(sf).get("d8_basin_area_km2", area_km2))

    # 精确计算原始 90 m 网格拓扑基线（无需展开 3700 万三角面到内存即可严格统计）
    v00 = valid_raw[:-1, :-1]
    v01 = valid_raw[:-1, 1:]
    v10 = valid_raw[1:, :-1]
    v11 = valid_raw[1:, 1:]
    cnt90 = v00.astype(np.uint8) + v01.astype(np.uint8) + v10.astype(np.uint8) + v11.astype(np.uint8)
    tris_90m = int(2 * np.sum(cnt90 == 4) + np.sum(cnt90 == 3))
    verts_90m = int(valid_raw.sum())
    # 标准 glTF WebGL2 Buffer：Pos(12B) + Normal(12B) + UV(8B) = 32 B/vert，Index = 12 B/tri
    raw_gpu_bytes_90m = verts_90m * 32 + tris_90m * 12
    baseline_90m = {
        "variant": "90m_raw_baseline",
        "resolution_m": 90.0,
        "grid_shape": list(dem_shape),
        "total_vertices": verts_90m,
        "total_triangles": tris_90m,
        "uncompressed_gpu_buffer_mb": round(raw_gpu_bytes_90m / (1024 * 1024), 1),
        "estimated_draco_glb_mb": round(verts_90m * 6.5 / (1024 * 1024), 1),
        "browser_feasibility": "EXCEEDS_REALTIME_BUDGET (>1.0 GB raw geometry buffers / >37M triangles)",
    }
    print(
        f"[90m baseline] verts={verts_90m:,}, tris={tris_90m:,}, "
        f"raw_GPU_buffers={baseline_90m['uncompressed_gpu_buffer_mb']} MB"
    )

    # 计算全流域在局部旋转坐标下的包围盒
    ys, xs = np.where(valid_raw)
    step = max(1, len(ys) // 80000)
    lons, lats = rasterio.transform.xy(tf_dem, ys[::step], xs[::step])
    Es, Ns = to_utm.transform(np.asarray(lons), np.asarray(lats))
    c, s = math.cos(az_rad), math.sin(az_rad)
    lbx = (Es - E0) * c - (Ns - N0) * s
    lby = (Es - E0) * s + (Ns - N0) * c
    bx_bounds = (float(lbx.min()), float(lbx.max()))
    by_bounds = (float(lby.min()), float(lby.max()))

    # 读取水深栅格与 HydroLAKES 湖泊（无 HydroLAKES 时按 90 m DEM 实际淹没连通域自动测定库区包络）
    bath_tif = os.path.join(raw_dir, "reservoir_bathymetry_90m.tif")
    bath_raw, bath_inv_tf = None, None
    pool_bx_bounds = (-8000.0, 8000.0)
    pool_by_bounds = (-22000.0, 0.0)
    if os.path.exists(bath_tif):
        with rasterio.open(bath_tif) as bsrc:
            bath_raw = bsrc.read(1).astype(np.float32)
            bath_inv_tf = ~bsrc.transform
            by_i, bx_i = np.where(bath_raw > 0)
            if len(by_i):
                blon, blat = rasterio.transform.xy(bsrc.transform, by_i, bx_i)
                bE, bN = to_utm.transform(np.asarray(blon), np.asarray(blat))
                bbx = (bE - E0) * c - (bN - N0) * s
                bby = (bE - E0) * s + (bN - N0) * c
                pad_tail = 14000.0 if args.site == "longyangxia" else 5000.0
                pool_bx_bounds = (min(float(bbx.min()) - 2500.0, -half_ext - 3500.0), max(float(bbx.max()) + 3500.0, half_ext + 3500.0))
                pool_by_bounds = (min(float(bby.min()) - pad_tail, -14000.0), max(float(bby.max()), 0.0))
    else:
        # 从 90 m DEM 中查找低于展示水位且与坝址连通的真实水库淹没范围
        sub_mask = valid_raw & (dem_raw <= pool_level_m + 3.0)
        py_i, px_i = np.where(sub_mask)
        if len(py_i):
            plon, plat = rasterio.transform.xy(tf_dem, py_i, px_i)
            pE, pN = to_utm.transform(np.asarray(plon), np.asarray(plat))
            pbx = (pE - E0) * c - (pN - N0) * s
            pby = (pE - E0) * s + (pN - N0) * c
            # 仅关注坝址上游 65 km 范围内的淹没区
            near_p = (pby <= 800.0) & (pby >= -65000.0) & (np.abs(pbx) <= 35000.0)
            if np.any(near_p):
                pool_bx_bounds = (
                    min(float(np.percentile(pbx[near_p], 1)) - 2500.0, -half_ext - 3500.0),
                    max(float(np.percentile(pbx[near_p], 99)) + 2500.0, half_ext + 3500.0),
                )
                pool_by_bounds = (
                    min(float(np.percentile(pby[near_p], 1)) - 3500.0, -14000.0),
                    0.0,
                )
    # 若该站已存在高密 field-grid.json，确保中环完整包络高密库区范围（注意 Blender by = -Three.tz）
    fg_bound_p = os.path.join(REPO_ROOT, "src", "app", "frontend", "static-assets", "scenes", args.site, "field-grid.json")
    if os.path.exists(fg_bound_p):
        try:
            with open(fg_bound_p, "r", encoding="utf-8") as fgf:
                fgg = json.load(fgf)["grid"]
            fnx, fny = int(fgg["nx"]), int(fgg["ny"])
            ftx = np.linspace(float(fgg["xMin"]), float(fgg["xMax"]), fnx)
            ftz = np.linspace(float(fgg["zMin"]), float(fgg["zMax"]), fny)
            FTX, FTZ = np.meshgrid(ftx, ftz)
            fw = np.array([v is not None for v in fgg["bedElevM"]], dtype=np.bool_).reshape((fny, fnx))
            if np.any(fw):
                fbx_min, fbx_max = float(FTX[fw].min()), float(FTX[fw].max())
                fby_min, fby_max = float((-FTZ[fw]).min()), float((-FTZ[fw]).max())
                pool_bx_bounds = (min(pool_bx_bounds[0], fbx_min - 2500.0), max(pool_bx_bounds[1], fbx_max + 2500.0))
                pool_by_bounds = (min(pool_by_bounds[0], fby_min - 2500.0), max(pool_by_bounds[1], fby_max + 2500.0))
        except Exception:
            pass
    print(f"[{args.site}] Pool local bounds: bx={[round(v) for v in pool_bx_bounds]}, by={[round(v) for v in pool_by_bounds]}")

    other_lakes_raw = None
    lakes_geojson = os.path.join(raw_dir, "reservoir_hydrolakes.geojson")
    if os.path.exists(lakes_geojson):
        with open(lakes_geojson, "r", encoding="utf-8") as f:
            gj = json.load(f)
        # 仅栅格化上游其他天然湖泊（排除目标水库自身，目标水库使用高精度三维水面与水下库盆）
        stats_path = os.path.join(raw_dir, "basin_stats.json")
        target_hid = 1358 if args.site == "longyangxia" else -1
        if os.path.exists(stats_path):
            with open(stats_path, "r", encoding="utf-8") as sf:
                st = json.load(sf)
                target_hid = int(st.get("longyangxia_hylak_id", st.get("target_hylak_id", target_hid)))
        geoms = [
            shape(ft["geometry"])
            for ft in gj.get("features", [])
            if int(ft.get("properties", {}).get("Hylak_id", -1)) != target_hid
        ]
        if geoms:
            other_lakes_raw = rasterize(
                [(g, 1) for g in geoms], out_shape=dem_shape, transform=tf_dem, fill=0, dtype=np.uint8
            ).astype(np.bool_)

    site_rgb_npy = os.path.join(REPO_ROOT, "runtime", "tmp", f"{args.site}_terrain_verts_rgb.npy")
    if args.site == "longyangxia" and not os.path.exists(site_rgb_npy):
        site_rgb_npy = os.path.join(REPO_ROOT, "runtime", "tmp", "lyx_fabdem_verts_rgb.npy")
    fabdem_path = args.fabdem_verts or site_rgb_npy
    fabdem_rgb_path = site_rgb_npy
    fabdem_full_interp, fabdem_border_interp, fabdem_rgb_interp = extract_fabdem_interpolators(
        fabdem_path, fabdem_rgb_path, half_ext
    )
    if fabdem_full_interp is not None:
        print(f"[align] Loaded local terrain interpolators for {args.site} (rgb={fabdem_rgb_interp is not None})")

    # 计算 90 m 流域掩膜带符号距离场（SDF），用于平滑流域外缘分水岭轮廓
    sdf_90 = (
        ndimage.distance_transform_edt(valid_raw).astype(np.float32)
        - ndimage.distance_transform_edt(~valid_raw).astype(np.float32)
    )
    sdf_90 = ndimage.gaussian_filter(sdf_90, sigma=2.0).astype(np.float32)

    variants = [v.strip() for v in args.variants.split(",") if v.strip()]
    summary = {"site": args.site, "baseline_90m": baseline_90m, "variants": {}}

    rivers_geojson = os.path.join(REPO_ROOT, "src", "app", "frontend", "static-assets", "basin-data", "rivers.geojson")

    for v in variants:
        if v == "multi_res_mosaic":
            summary["variants"][v] = build_multires_mosaic(
                args.site, area_km2, dem_wgs_bounds,
                bx_bounds, by_bounds, pool_bx_bounds, pool_by_bounds,
                E0, N0, Z0, az_rad, pool_level_m, max_depth_m, half_ext,
                to_wgs, to_utm, to_merc, inv_tf, dem_raw, valid_raw, sdf_90, bath_raw, bath_inv_tf,
                other_lakes_raw, rivers_geojson, fabdem_full_interp, fabdem_border_interp, fabdem_rgb_interp,
                args.out_dir, auto_s2=args.auto_s2,
                mid_z_override=(args.mid_z if args.mid_z > 0 else None),
                skip_mid_bath_paint=args.skip_mid_bath_paint,
            )
        elif v.endswith("m") and v[:-1].isdigit():
            res = float(v[:-1])
            summary["variants"][v] = build_uniform_variant(
                v, res, bx_bounds, by_bounds,
                E0, N0, Z0, az_rad, pool_level_m, max_depth_m, half_ext,
                to_wgs, inv_tf, dem_raw, valid_raw, bath_raw, bath_inv_tf,
                other_lakes_raw, fabdem_border_interp, args.out_dir,
            )
        else:
            raise ValueError(f"不支持的变体名称: {v}")

    _, peak_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    summary["total_prepare_sec"] = round(time.time() - t_all, 2)
    summary["python_peak_traced_mb"] = round(peak_bytes / (1024 * 1024), 1)

    with open(os.path.join(args.out_dir, "prepare_summary.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f"DONE preparing all variants in {summary['total_prepare_sec']}s! Saved prepare_summary.json")


if __name__ == "__main__":
    main()
