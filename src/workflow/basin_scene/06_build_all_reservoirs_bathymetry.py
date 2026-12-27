#!/usr/bin/env python3
"""
ReservoirTwin 全部 9 座实景水库：分级水下地形与三维物理场统一构建流水线

科学分级逻辑（可追溯、不虚构、严格区隔实测与反演）：
- Tier 1A（蓄水前 Copernicus GLO-30 30 m 实测河谷）：
    玛尔挡（2023-11 蓄水，已由 03 号脚本完成）、石头峡（2014-12 蓄水，GLO-30 实测谷底 90 m 未淹没）
- Tier 1B（蓄水前 SRTM 2000 30 m 实测河谷 + 干坡 EGM2008 垂直基准对齐）：
    拉西瓦（2009-03 蓄水）、九甸峡（2008-08 蓄水）、海甸峡（2005-12 蓄水）、公伯峡（2004-08 蓄水，兼与 3D-LAKES 14861 交叉验核）
- Tier 2（GEE 开源 3D-LAKES L1 [ICESat-2 + Landsat] + JRC GSW 2021 30 m 出现频率 + GLO-30 岸坡 + 古河道深泓线 + 库容守恒）：
    龙羊峡（1986-10 蓄水，Hylak_id=1358，已由 04 号脚本完成并在此核验 3D-LAKES 1358_L1 吻合度）、
    刘家峡（1968-10 蓄水，Hylak_id=1363）、
    李家峡（1996-12 蓄水，Hylak_id=14839）

输出产物（每个站点）：
- static-assets/scenes/<site>/reservoir-bathymetry-hd.glb（高密水下库盆 + SDF 平滑库区水面，16-bit Draco）
- static-assets/scenes/<site>/field-grid.json（三维场网格 + 主/支流深泓线 + 3 探针 + 3 镜头预设）
- 写入 scene.meta.json 的 basinExtension.bathymetryProvenance 溯源元数据
- reports/all-reservoirs-bathymetry-20261227/summary.json（全 9 座水库水下地形对比审计报告）
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import subprocess
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from scipy import ndimage
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
SRTM_DIR = REPO_ROOT / "data/dem-30m/srtm2000"
GLO_DIR = REPO_ROOT / "data/dem-30m/glo30"
JRC_PATH = REPO_ROOT / "data/jrc-gsw/occurrence_100E_40Nv1_4_2021.tif"
LAKES3D_ZIP = REPO_ROOT / "data/3d-lakes/L1_A-E_product.zip"
RAW_ROOT = REPO_ROOT / "data/basin-raw"
SCENES_ROOT = REPO_ROOT / "src/app/frontend/static-assets/scenes"
WORK_ROOT = REPO_ROOT / "runtime/runs/20261227_all_bathymetry"
REPORT_DIR = REPO_ROOT / "reports/all-reservoirs-bathymetry-20261227"
BLENDER_EXE = Path(r"D:\Program Files\Blender Foundation\Blender 5.1\blender.exe")
EXPORT_SCRIPT = REPO_ROOT / "src/workflow/basin_scene/02_export_basin_glb_blender.py"


@dataclass(frozen=True)
class SiteBathSpec:
    site_id: str
    name: str
    impoundment_year: int
    tier: str                     # "tier1_pre_impoundment" | "tier2_3dlakes_inversion"
    dem_mode: str                 # "glo" | "srtm" | "3dlakes"
    hylak_id: int | None
    dead_level_m: float | None
    target_vol_mm3: float | None  # 对应 display_pool_level 或正常蓄水位的校核库容（Mm³）
    search_tx: tuple[float, float]
    search_tz: tuple[float, float]
    search_step: float
    hd_res: float
    field_res: float
    bridge_iters: int = 1
    method_label: str = ""
    primary_source: str = ""


SITE_SPECS: dict[str, SiteBathSpec] = {
    "shitouxia": SiteBathSpec(
        site_id="shitouxia",
        name="石头峡水电站",
        impoundment_year=2014,
        tier="tier1_pre_impoundment",
        dem_mode="glo",
        hylak_id=None,
        dead_level_m=3066.0,
        target_vol_mm3=976.0,
        search_tx=(-9500.0, 6500.0),
        search_tz=(-1500.0, 20000.0),
        search_step=60.0,
        hd_res=35.0,
        field_res=75.0,
        bridge_iters=1,
        method_label="蓄水前 30 m 实测河谷（GLO-30）",
        primary_source="Copernicus GLO-30 (2011–2014 蓄水前实测河谷) + 9.76 亿m³ 库容核校",
    ),
    "laxiwa": SiteBathSpec(
        site_id="laxiwa",
        name="拉西瓦水电站",
        impoundment_year=2009,
        tier="tier1_pre_impoundment",
        dem_mode="srtm",
        hylak_id=None,
        dead_level_m=2440.0,
        target_vol_mm3=1079.0,
        search_tx=(-16000.0, 7500.0),
        search_tz=(-1500.0, 28000.0),
        search_step=40.0,
        hd_res=35.0,
        field_res=75.0,
        bridge_iters=2,
        method_label="蓄水前 30 m 实测峡谷（SRTM 2000）",
        primary_source="SRTM 2000 (30 m 蓄水前实测黄河峡谷) + 10.79 亿m³ 库容核校",
    ),
    "jiudianxia": SiteBathSpec(
        site_id="jiudianxia",
        name="九甸峡水库",
        impoundment_year=2008,
        tier="tier1_pre_impoundment",
        dem_mode="srtm",
        hylak_id=None,
        dead_level_m=2166.0,
        target_vol_mm3=720.0,  # display_pool_level=2194 m（较正常蓄水位 2202 m 低 8 m，对应约 7.2 亿 m³）
        search_tx=(-9000.0, 5000.0),
        search_tz=(-1500.0, 20000.0),
        search_step=50.0,
        hd_res=35.0,
        field_res=75.0,
        bridge_iters=1,
        method_label="蓄水前 30 m 实测峡谷（SRTM 2000）",
        primary_source="SRTM 2000 (30 m 蓄水前实测洮河峡谷) + 工程水位-库容核校",
    ),
    "haidianxia": SiteBathSpec(
        site_id="haidianxia",
        name="海甸峡水电站",
        impoundment_year=2005,
        tier="tier1_pre_impoundment",
        dem_mode="srtm",
        hylak_id=None,
        dead_level_m=None,
        target_vol_mm3=None,  # 公开库容未披露，严格保留蓄水前 SRTM 实测原始深度不人为拉伸
        search_tx=(-1500.0, 7500.0),
        search_tz=(-6000.0, 1500.0),
        search_step=25.0,
        hd_res=25.0,
        field_res=35.0,
        bridge_iters=2,
        method_label="蓄水前 30 m 实测河谷（SRTM 2000）",
        primary_source="SRTM 2000 (30 m 蓄水前实测洮河河谷，原始高程零虚构拉伸)",
    ),
    "gongboxia": SiteBathSpec(
        site_id="gongboxia",
        name="公伯峡水电站",
        impoundment_year=2004,
        tier="tier1_pre_impoundment",
        dem_mode="srtm",
        hylak_id=14861,  # 用于交叉验核 3D-LAKES 14861_L1
        dead_level_m=1998.0,
        target_vol_mm3=620.0,
        search_tx=(-20000.0, 4000.0),
        search_tz=(-1500.0, 19000.0),
        search_step=50.0,
        hd_res=35.0,
        field_res=75.0,
        bridge_iters=2,
        method_label="蓄水前 30 m 实测峡谷（SRTM 2000）",
        primary_source="SRTM 2000 (30 m 蓄水前实测黄河峡谷) + 6.20 亿m³ 核校（3D-LAKES 14861 交叉验核）",
    ),
    "lijiaxia": SiteBathSpec(
        site_id="lijiaxia",
        name="李家峡水库",
        impoundment_year=1996,
        tier="tier2_3dlakes_inversion",
        dem_mode="3dlakes",
        hylak_id=14839,
        dead_level_m=2163.0,
        target_vol_mm3=1650.0,
        search_tx=(-11000.0, 5000.0),
        search_tz=(-2500.0, 20000.0),
        search_step=50.0,
        hd_res=40.0,
        field_res=85.0,
        bridge_iters=2,
        method_label="3D-LAKES (ICESat-2/Landsat) + 库容守恒反演",
        primary_source="GEE 开源 3D-LAKES L1 (Hylak_id=14839) + JRC GSW 2021 + GLO-30 + 16.50 亿m³ 库容守恒",
    ),
    "liujiaxia": SiteBathSpec(
        site_id="liujiaxia",
        name="刘家峡水库",
        impoundment_year=1968,
        tier="tier2_3dlakes_inversion",
        dem_mode="3dlakes",
        hylak_id=1363,
        dead_level_m=1694.0,
        target_vol_mm3=5700.0,
        search_tx=(-26000.0, 16000.0),
        search_tz=(-36000.0, 26000.0),
        search_step=80.0,
        hd_res=65.0,
        field_res=160.0,
        bridge_iters=2,
        method_label="3D-LAKES (ICESat-2/Landsat) + 库容守恒反演",
        primary_source="GEE 开源 3D-LAKES L1 (Hylak_id=1363) + JRC GSW 2021 + GLO-30 + 57.00 亿m³ 库容守恒",
    ),
}


def load_3dlakes_l1(hylak_id: int) -> tuple[np.ndarray, np.ndarray]:
    """从官方 Zenodo 3D-LAKES L1 归档读取 (area_km2, elev_wgs84_m) 单调递增曲线。"""
    with zipfile.ZipFile(LAKES3D_ZIP, "r") as zf:
        raw = zf.read(f"{hylak_id}_L1.csv").decode("utf-8-sig")
    elevs, areas_km2 = [], []
    for row in csv.DictReader(io.StringIO(raw)):
        e = float(row["Elevation (m)"])
        a = float(row["Area (m2)"]) / 1e6
        elevs.append(e)
        areas_km2.append(a)
    order = np.argsort(areas_km2)
    return np.array(areas_km2, dtype=np.float64)[order], np.array(elevs, dtype=np.float64)[order]


def load_dem_tiles(lon_min: float, lon_max: float, lat_min: float, lat_max: float, kind: str) -> dict[tuple[int, int], Any]:
    tiles: dict[tuple[int, int], Any] = {}
    for la in range(int(math.floor(lat_min)), int(math.floor(lat_max)) + 1):
        for lo in range(int(math.floor(lon_min)), int(math.floor(lon_max)) + 1):
            key = f"N{la:02d}E{lo:03d}"
            if kind == "srtm":
                p = SRTM_DIR / f"{key}.hgt"
                if p.exists():
                    arr = np.fromfile(p, dtype=">i2").reshape(3601, 3601).astype(np.float32)
                    arr[arr < -1000] = np.nan
                    tiles[(lo, la)] = ("srtm", arr)
            else:
                p = GLO_DIR / f"glo30_{key}.tif"
                if not p.exists():
                    # fallback check basin-raw/longyangxia or maerdang
                    for alt in [
                        RAW_ROOT / f"maerdang/glo30_{key}.tif",
                    ]:
                        if alt.exists():
                            p = alt
                            break
                if p.exists():
                    with rasterio.open(p) as ds:
                        tiles[(lo, la)] = ("glo", ds.read(1).astype(np.float32), ~ds.transform, ds.width, ds.height)
    return tiles


def sample_dem_tiles(tiles: dict[tuple[int, int], Any], lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    out = np.full(lon.shape, np.nan, dtype=np.float32)
    lo_i = np.floor(lon).astype(np.int32)
    la_i = np.floor(lat).astype(np.int32)
    for (lo, la), val in tiles.items():
        m = (lo_i == lo) & (la_i == la)
        if not np.any(m):
            continue
        if val[0] == "srtm":
            r = np.clip((la + 1.0 - lat[m]) * 3600.0, 0.0, 3600.0)
            c = np.clip((lon[m] - lo) * 3600.0, 0.0, 3600.0)
            out[m] = ndimage.map_coordinates(val[1], [r, c], order=1, mode="nearest")
        else:
            _, arr, inv_tf, w, h = val
            c, r = inv_tf * (lon[m], lat[m])
            out[m] = ndimage.map_coordinates(
                arr, [np.clip(r, 0.0, h - 1.0), np.clip(c, 0.0, w - 1.0)], order=1, mode="nearest"
            )
    return out


def sample_jrc_occ(lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    with rasterio.open(JRC_PATH) as ds:
        inv_tf = ~ds.transform
        c, r = inv_tf * (lon, lat)
        c0 = max(0, int(np.floor(c.min())) - 2)
        c1 = min(ds.width, int(np.ceil(c.max())) + 2)
        r0 = max(0, int(np.floor(r.min())) - 2)
        r1 = min(ds.height, int(np.ceil(r.max())) + 2)
        win = rasterio.windows.Window(c0, r0, c1 - c0, r1 - r0)
        sub = ds.read(1, window=win).astype(np.float32)
        sub[sub > 100.0] = 0.0
        return ndimage.map_coordinates(sub, [r - r0, c - c0], order=1, mode="constant", cval=0.0).astype(np.float32)


def sample_d8_mask(site_id: str, lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    p = RAW_ROOT / site_id / "basin_elv_90m.tif"
    if not p.exists():
        return np.ones(lon.shape, dtype=bool)
    with rasterio.open(p) as ds:
        d8 = ds.read(1)
        nd = ds.nodata
        c, r = (~ds.transform) * (lon, lat)
        in_b = (r >= -1) & (r <= ds.height) & (c >= -1) & (c <= ds.width)
        ri = np.clip(np.round(r).astype(np.int32), 0, ds.height - 1)
        ci = np.clip(np.round(c).astype(np.int32), 0, ds.width - 1)
        v = d8[ri, ci]
        ok = in_b & (v != nd) & np.isfinite(v) & (v > -1000.0)
        return ndimage.binary_dilation(ok, iterations=2)


def grid_to_wgs(
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
    E0: float,
    N0: float,
    az_rad: float,
    to_wgs: Transformer,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    TX, TZ = np.meshgrid(tx_vec, tz_vec)
    c, s = math.cos(az_rad), math.sin(az_rad)
    E = E0 + TX * c - TZ * s
    N = N0 - TX * s - TZ * c
    lon, lat = to_wgs.transform(E, N)
    return TX, TZ, lon, lat


def extract_connected_reservoir_pool(
    z_dem: np.ndarray,
    occ: np.ndarray,
    d8_ok: np.ndarray,
    TX: np.ndarray,
    TZ: np.ndarray,
    pool_level_m: float,
    dem_mode: str,
    bridge_iters: int = 1,
    hydrolake_mask: np.ndarray | None = None,
    z_post_glo: np.ndarray | None = None,
    site_id: str = "",
    local_res_mask: np.ndarray | None = None,
) -> np.ndarray:
    """
    提取严格在 D8 流域内、仅在坝轴正下游截断的单一连通库区：
    - 避免把向坝后绕行的支流误切空洞；
    - 对蓄水前 SRTM 模式融合蓄水后 GLO-30 水面 + JRC 出现频率保证极窄峡谷 100% 连通至坝前，
      而水下河床高程仍严格取蓄水前 SRTM 实测谷底。
    """
    if site_id == "haidianxia":
        # 海甸峡大坝在 (0,0)，上游库区沿 +X 方向蜿蜒（tx=-130..+6000），下游锁林厂房河道在 tx<-130 或近坝 tz<12
        not_ds = (TX >= 320.0) | ((TZ >= 12.0) & (TX >= -130.0))
    else:
        not_ds = (TZ >= 180.0) | (np.abs(TX) >= 420.0)

    if dem_mode == "glo":
        sub = ((z_dem <= pool_level_m) | ((occ >= 18.0) & (z_dem <= pool_level_m + 3.0))) & d8_ok & not_ds
    elif dem_mode == "srtm":
        sub = ((z_dem <= pool_level_m) | ((occ >= 10.0) & (z_dem <= pool_level_m + 14.0))) & d8_ok & not_ds
        if z_post_glo is not None:
            # 蓄水后 GLO-30 精确记录了现今水体平水面，可无缝桥接 SRTM 在 150 m 窄花岗岩峡谷里的雷达叠掩中断
            glo_tol = 3.0 if site_id == "haidianxia" else 1.2
            sub = sub | (((z_post_glo <= pool_level_m + glo_tol) | ((occ >= 8.0) & (z_post_glo <= pool_level_m + 5.0))) & d8_ok & not_ds)
        if local_res_mask is not None:
            sub = sub | (local_res_mask & not_ds)
        if site_id == "haidianxia" and z_post_glo is not None:
            # 桥接海甸峡 tx=1325..1500 m 处约 75 m 长极窄峡喉（30 m 卫星像元受峭壁叠掩读数 2002..2007 m），
            # 轻度外扩 1 像元还原约 50 m 真实峡谷水面宽度（与两端 tx=1360/1500 河宽一致）
            throat_core = (TX >= 1300.0) & (TX <= 1525.0) & (TZ >= 200.0) & (TZ <= 425.0) & (z_post_glo <= 2008.2)
            throat_box = ndimage.binary_dilation(throat_core, structure=np.ones((3, 3), dtype=int), iterations=1) & (TX >= 1275.0) & (TX <= 1550.0) & (TZ >= 175.0) & (TZ <= 450.0)
            sub = sub | (throat_box & d8_ok & not_ds)
    else:
        # 3D-LAKES / JRC 模式（蓄水早于 2000 年）：结合 JRC 38 年水体 + GLO-30 低于蓄水位岸带 + HydroLAKES 多边形
        sub = ((z_dem <= pool_level_m + 0.6) | ((occ >= 10.0) & (z_dem <= pool_level_m + 4.0))) & d8_ok & not_ds
        if hydrolake_mask is not None:
            sub = sub | (hydrolake_mask & (z_dem <= pool_level_m + 8.0) & not_ds)

    struct8 = np.ones((3, 3), dtype=int)
    sub_br = ndimage.binary_closing(sub, structure=struct8, iterations=bridge_iters) & not_ds & (d8_ok | (local_res_mask if local_res_mask is not None else False))
    lbl, _ = ndimage.label(sub_br, structure=struct8)

    # 优先挑选直接贴近大坝（0..2500 m）的连通水体，防止窄峡谷误选中游孤立段
    if site_id == "haidianxia":
        seed_near = sub_br & (TX >= -100.0) & (TX <= 1200.0) & (TZ >= -150.0) & (TZ <= 500.0)
    else:
        seed_near = sub_br & (TZ >= 150.0) & (TZ <= 2500.0) & (np.abs(TX) <= 1800.0)
    if hydrolake_mask is not None and np.any(hydrolake_mask & sub_br):
        seed_near = seed_near | (hydrolake_mask & sub_br)
    u = [int(c) for c in np.unique(lbl[seed_near]) if c > 0]
    if not u:
        seed_wide = sub_br & (TZ >= -2500.0) & (TZ <= 14000.0) & (np.abs(TX) <= 8000.0)
        u = [int(c) for c in np.unique(lbl[seed_wide]) if c > 0]
    if not u:
        raise RuntimeError("未能找到水库连通主水域种子")

    sizes = [(int(np.sum(lbl == cid)), cid) for cid in u]
    sizes.sort(reverse=True)
    main_cid = sizes[0][1]
    pool = (lbl == main_cid) & sub_br

    # 填补极小噪声孔洞（< 18 像素），保留真实湖心岛
    inv = ~pool
    hlbl, _ = ndimage.label(inv)
    hu, hc = np.unique(hlbl[hlbl > 0], return_counts=True)
    if len(hu) > 0:
        bg_id = int(hu[np.argmax(hc)])
        for hid, cnt_h in zip(hu, hc):
            if int(hid) != bg_id and int(cnt_h) < 18:
                pool[hlbl == int(hid)] = True

    lbl2, _ = ndimage.label(pool, structure=struct8)
    u2, c2 = np.unique(lbl2[lbl2 > 0], return_counts=True)
    pool = lbl2 == int(u2[np.argmax(c2)])
    return pool


def rasterize_hydrolake_feature(
    site_id: str, hylak_id: int, lon: np.ndarray, lat: np.ndarray
) -> np.ndarray | None:
    p = RAW_ROOT / site_id / "reservoir_hydrolakes.geojson"
    if not p.exists():
        return None
    import geopandas as gpd
    from rasterio.features import geometry_mask
    from shapely.geometry import shape

    gj = json.loads(p.read_text(encoding="utf-8"))
    geoms = []
    for f in gj.get("features", []):
        pr = f.get("properties") or {}
        hid = pr.get("Hylak_id") or pr.get("HYLAK_ID")
        if hid is not None and int(round(float(hid))) == hylak_id:
            geoms.append(shape(f["geometry"]).buffer(0.0025))
    if not geoms:
        return None
    # Point-in-polygon via shapely vectorized contains_xy
    from shapely import contains_xy, unary_union

    poly = unary_union(geoms)
    return contains_xy(poly, lon, lat)


def build_geodesic_thalweg_and_branches(
    pool: np.ndarray,
    bed_elev: np.ndarray,
    shore_dist: np.ndarray,
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
) -> tuple[np.ndarray, list[dict[str, float]], list[list[dict[str, float]]], np.ndarray]:
    """测地水体连通图：追踪主干深泓线 + 显著支流深泓线，并计算 sNorm 与到深泓线距离。"""
    ny, nx = pool.shape
    dx = float(tx_vec[1] - tx_vec[0])
    dz = float(tz_vec[1] - tz_vec[0])
    valid_idx = np.flatnonzero(pool)
    n_valid = len(valid_idx)
    node_map = np.full(ny * nx, -1, dtype=np.int32)
    node_map[valid_idx] = np.arange(n_valid, dtype=np.int32)
    vi = valid_idx // nx
    vj = valid_idx % nx
    tx_v = tx_vec[vj]
    tz_v = tz_vec[vi]

    # 坝前锚点：距大坝 (0, 200) 最近的有效库区格元
    dam_dist = np.hypot(tx_v, tz_v - 250.0)
    dam_node = int(np.argmin(dam_dist))

    rows_l, cols_l, w_euclid_l, w_chan_l = [], [], [], []
    # 深泓通道权重偏向深水与远离岸边
    depth_rank = np.clip((bed_elev.max() - bed_elev) / max(10.0, float(bed_elev.max() - bed_elev.min())), 0.0, 1.0)
    center_w = 1.0 / (0.28 + np.clip(shore_dist / max(80.0, float(np.percentile(shore_dist[pool], 92))), 0.0, 2.0) + 0.65 * depth_rank)

    for di, dj in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]:
        ni = vi + di
        nj = vj + dj
        ok = (ni >= 0) & (ni < ny) & (nj >= 0) & (nj < nx)
        u_idx = np.arange(n_valid, dtype=np.int32)[ok]
        v_flat = ni[ok] * nx + nj[ok]
        v_idx = node_map[v_flat]
        ok2 = v_idx >= 0
        u_idx = u_idx[ok2]
        v_idx = v_idx[ok2]
        step_m = math.hypot(dj * dx, di * dz)
        rows_l.append(u_idx)
        cols_l.append(v_idx)
        w_euclid_l.append(np.full(len(u_idx), step_m, dtype=np.float32))
        cw = 0.5 * (center_w[vi[u_idx], vj[u_idx]] + center_w[vi[v_idx], vj[v_idx]])
        w_chan_l.append((step_m * cw).astype(np.float32))

    rows_a = np.concatenate(rows_l)
    cols_a = np.concatenate(cols_l)
    g_euc = csr_matrix((np.concatenate(w_euclid_l), (rows_a, cols_a)), shape=(n_valid, n_valid))
    g_chan = csr_matrix((np.concatenate(w_chan_l), (rows_a, cols_a)), shape=(n_valid, n_valid))

    dist_from_dam = dijkstra(g_euc, directed=False, indices=dam_node)
    finite_m = np.isfinite(dist_from_dam)
    if not np.any(finite_m):
        raise RuntimeError("水体测地连通图不可达")
    tail_node = int(np.argmax(np.where(finite_m, dist_from_dam, -1.0)))
    max_geodesic = max(1.0, float(dist_from_dam[tail_node]))

    _, pred = dijkstra(g_chan, directed=False, indices=dam_node, return_predecessors=True)
    path_nodes = []
    cur = tail_node
    while cur >= 0 and len(path_nodes) < n_valid:
        path_nodes.append(cur)
        if cur == dam_node:
            break
        cur = int(pred[cur])
    # path_nodes is already ordered tail -> ... -> dam (s=0 at tail, s=1 at dam)

    def build_stations(nodes: list[int], total_len_m: float, n_out: int = 80) -> list[dict[str, float]]:
        if len(nodes) < 2:
            return []
        xs = tx_v[nodes]
        zs = tz_v[nodes]
        bs = bed_elev[vi[nodes], vj[nodes]]
        sw = shore_dist[vi[nodes], vj[nodes]]
        seg = np.hypot(np.diff(xs), np.diff(zs))
        cum = np.concatenate([[0.0], np.cumsum(seg)])
        L = max(1.0, float(cum[-1]))
        # 平滑坐标防阶梯抖动
        if len(xs) >= 5:
            xs = ndimage.gaussian_filter1d(xs, sigma=1.6, mode="nearest")
            zs = ndimage.gaussian_filter1d(zs, sigma=1.6, mode="nearest")
            bs = ndimage.gaussian_filter1d(bs, sigma=1.4, mode="nearest")
        u_s = np.linspace(0.0, L, min(n_out, max(12, len(nodes))))
        out = []
        for s_m in u_s:
            x_i = float(np.interp(s_m, cum, xs))
            z_i = float(np.interp(s_m, cum, zs))
            b_i = float(np.interp(s_m, cum, bs))
            w_i = float(np.interp(s_m, cum, sw))
            out.append(
                {
                    "x": round(x_i, 1),
                    "z": round(z_i, 1),
                    "bedElevM": round(b_i, 2),
                    "sNorm": round(float(s_m / max(1.0, total_len_m)), 4),
                    "distKm": round(float(s_m / 1000.0), 3),
                    "halfWidthM": round(max(15.0, w_i), 1),
                }
            )
        return out

    main_len = max(1.0, float(np.sum(np.hypot(np.diff(tx_v[path_nodes]), np.diff(tz_v[path_nodes])))))
    thalweg = build_stations(path_nodes, main_len, n_out=90)

    # sNorm: 0=库尾 -> 1=坝前
    s_norm = np.full((ny, nx), np.nan, dtype=np.float32)
    s_vals = 1.0 - np.clip(dist_from_dam / max_geodesic, 0.0, 1.0)
    s_norm[vi, vj] = s_vals.astype(np.float32)

    # 到主深泓线的像素欧氏距离
    thal_mask = np.zeros((ny, nx), dtype=bool)
    thal_mask[vi[path_nodes], vj[path_nodes]] = True
    dist_to_thalweg = (ndimage.distance_transform_edt(~thal_mask) * dx).astype(np.float32)

    # 迭代提取最多 4 条显著支流库湾深泓线（距主干/已选干支流 > 1200 m 且长度 > 1800 m）
    tributaries: list[list[dict[str, float]]] = []
    trunk_set = set(path_nodes)
    for _ in range(4):
        d_trunk = dijkstra(g_euc, directed=False, indices=list(trunk_set), min_only=True)
        d_trunk = np.where(np.isfinite(d_trunk), d_trunk, -1.0)
        tip = int(np.argmax(d_trunk))
        if d_trunk[tip] < 1800.0:
            break
        branch_nodes = []
        cur = tip
        while cur >= 0 and len(branch_nodes) < n_valid:
            branch_nodes.append(cur)
            if cur in trunk_set:
                break
            cur = int(pred[cur])
        if len(branch_nodes) < 6:
            break
        b_len = float(np.sum(np.hypot(np.diff(tx_v[branch_nodes]), np.diff(tz_v[branch_nodes]))))
        if b_len < 1800.0:
            break
        tributaries.append(build_stations(branch_nodes, b_len, n_out=40))
        for n in branch_nodes:
            trunk_set.add(n)

    return s_norm, thalweg, tributaries, dist_to_thalweg


def trace_shoreline_loops(
    pool: np.ndarray,
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
    bed_elev: np.ndarray,
    s_norm: np.ndarray,
    shore_dist: np.ndarray,
    max_loops: int = 2,
) -> list[list[dict[str, float]]]:
    """用 Marching-Squares 风格边界跟踪提取光滑闭合岸线环供三维场白边轮廓渲染。"""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    smooth = ndimage.gaussian_filter(pool.astype(np.float32), sigma=0.85)
    fig, ax = plt.subplots()
    cs = ax.contour(tx_vec, tz_vec, smooth, levels=[0.5])
    segs = cs.allsegs[0] if cs.allsegs else []
    plt.close(fig)

    segs = sorted(segs, key=lambda arr: len(arr), reverse=True)
    loops: list[list[dict[str, float]]] = []
    dx = float(tx_vec[1] - tx_vec[0])
    dz = float(tz_vec[1] - tz_vec[0])
    for seg in segs[:max_loops]:
        if len(seg) < 12:
            continue
        stride = max(1, len(seg) // 240)
        pts = seg[::stride]
        loop = []
        for x, z in pts:
            j = int(np.clip(round((x - tx_vec[0]) / dx), 0, len(tx_vec) - 1))
            i = int(np.clip(round((z - tz_vec[0]) / dz), 0, len(tz_vec) - 1))
            sn = float(s_norm[i, j]) if np.isfinite(s_norm[i, j]) else 0.5
            loop.append(
                {
                    "x": round(float(x), 1),
                    "z": round(float(z), 1),
                    "bedElevM": round(float(bed_elev[i, j]), 2),
                    "sNorm": round(sn, 4),
                    "shoreDistM": round(float(shore_dist[i, j]), 1),
                }
            )
        loops.append(loop)
    return loops


def paint_hd_bathymetry_texture(
    z_cal: np.ndarray,
    pool: np.ndarray,
    depth: np.ndarray,
    res_m: float,
    out_path: Path,
    tex_size: int = 2048,
) -> None:
    """生成自然岩质泥沙底质基础纹理（供实时 GPU 地质水深着色器与等深线叠加，绝非卡通蓝壁纸）。"""
    ny, nx = z_cal.shape
    z_safe = np.nan_to_num(z_cal, nan=float(np.nanmedian(z_cal)))
    gy, gx = np.gradient(z_safe, res_m)
    nx_n, ny_n, nz_n = -gx, -gy, np.ones_like(gx)
    inv_l = 1.0 / np.sqrt(nx_n * nx_n + ny_n * ny_n + nz_n * nz_n + 1e-6)
    shade = np.clip(nx_n * inv_l * 0.45 + ny_n * inv_l * 0.45 + nz_n * inv_l * 0.77, 0.35, 1.0)

    d_safe = np.nan_to_num(depth, nan=0.0)
    d_norm = np.clip(d_safe / max(30.0, float(np.percentile(d_safe[pool], 98)) if np.any(pool) else 80.0), 0.0, 1.0)
    r = np.nan_to_num((146.0 * (1.0 - 0.52 * d_norm) * shade), nan=90.0).clip(38, 210)
    g = np.nan_to_num((138.0 * (1.0 - 0.48 * d_norm) * shade), nan=88.0).clip(40, 200)
    b = np.nan_to_num((122.0 * (1.0 - 0.40 * d_norm) * shade), nan=82.0).clip(42, 185)
    rgb = np.stack([r, g, b], axis=-1).astype(np.uint8)
    # 翻转 Y 轴以匹配 Blender/Three.js UV 映射 (v = 1 - (tz - tz0)/span)
    img = Image.fromarray(rgb[::-1], mode="RGB")
    img = img.resize((tex_size, tex_size), Image.Resampling.BILINEAR)
    img.save(out_path, quality=88)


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
    """与 03 号脚本完全同口径的 3-角点斜切 + SDF 零等值线平滑网格构建器。"""
    ny, nx = valid.shape
    v00 = valid[:-1, :-1]
    v10 = valid[:-1, 1:]
    v01 = valid[1:, :-1]
    v11 = valid[1:, 1:]

    ii, jj = np.meshgrid(np.arange(ny - 1, dtype=np.int32), np.arange(nx - 1, dtype=np.int32), indexing="ij")
    i00 = ii * nx + jj
    i10 = ii * nx + (jj + 1)
    i01 = (ii + 1) * nx + jj
    i11 = (ii + 1) * nx + (jj + 1)

    tri_chunks: list[np.ndarray] = []
    q4 = v00 & v10 & v01 & v11
    if np.any(q4):
        tri_chunks.append(np.stack([i00[q4], i10[q4], i01[q4]], axis=1))
        tri_chunks.append(np.stack([i10[q4], i11[q4], i01[q4]], axis=1))

    # 3-角点边界斜切三角形，消除 90° 阶梯像素边
    m_a = v00 & v10 & v01 & (~v11)
    if np.any(m_a):
        tri_chunks.append(np.stack([i00[m_a], i10[m_a], i01[m_a]], axis=1))
    m_b = v00 & v10 & (~v01) & v11
    if np.any(m_b):
        tri_chunks.append(np.stack([i00[m_b], i10[m_b], i11[m_b]], axis=1))
    m_c = v00 & (~v10) & v01 & v11
    if np.any(m_c):
        tri_chunks.append(np.stack([i00[m_c], i11[m_c], i01[m_c]], axis=1))
    m_d = (~v00) & v10 & v01 & v11
    if np.any(m_d):
        tri_chunks.append(np.stack([i10[m_d], i11[m_d], i01[m_d]], axis=1))

    raw_tris = np.concatenate(tri_chunks, axis=0)
    # 注意：Blender 坐标 vy = -tz（递增 i 对应递减 Y），需翻转绕向保证法线严格朝上 (+Z)！
    raw_tris = raw_tris[:, [0, 2, 1]]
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
            dx_c = np.clip(-(sval + 0.15) * gx / g2, -0.58, 0.58)
            dz_c = np.clip(-(sval + 0.15) * gz / g2, -0.58, 0.58)
            vx[is_rim] += (dx_c * res_m).astype(np.float32)
            vz_three[is_rim] += (dz_c * res_m).astype(np.float32)

    vy = (-vz_three).astype(np.float32)
    verts = np.stack([vx, vy, z_out], axis=1)

    if depth_uv is not None:
        max_d = max(40.0, float(np.nanpercentile(depth_uv[valid], 98)) if np.any(valid) else 100.0)
        d_norm = np.clip(depth_uv[ui, uj] / max_d, 0.0, 1.0).astype(np.float32)
        u = np.clip((vx - uv_bounds[0]) / max(1.0, uv_bounds[1] - uv_bounds[0]), 0.0, 1.0).astype(np.float32)
        uvs = np.stack([u, 1.0 - d_norm], axis=1)
    else:
        xmin, xmax, zmin, zmax = uv_bounds
        u = np.clip((vx - xmin) / max(1.0, xmax - xmin), 0.0, 1.0).astype(np.float32)
        v = np.clip(1.0 - (vz_three - zmin) / max(1.0, zmax - zmin), 0.0, 1.0).astype(np.float32)
        uvs = np.stack([u, v], axis=1)
    return verts, uvs, tris


def invert_3dlakes_bathymetry(
    spec: SiteBathSpec,
    pool: np.ndarray,
    z_glo: np.ndarray,
    occ: np.ndarray,
    tx_vec: np.ndarray,
    tz_vec: np.ndarray,
    pool_level_m: float,
    tailwater_m: float,
) -> tuple[np.ndarray, dict[str, Any]]:
    """
    Tier 2（2000 年前已蓄水老库）联合水下地形反演：
    1. 读取官方 3D-LAKES L1 (ICESat-2 + Landsat) A–E 曲线，通过 EGM2008 基准锚定映射 JRC GSW 2021 消落带高程；
    2. 上部未淹岸坡保留 30 m GLO-30 实测地形；
    3. 深水常年淹没核沿测地古河道深泓线雕刻至坝脚天然河床高程，并用官方工程总库容做精确体积闭环守恒。
    """
    assert spec.hylak_id is not None
    res_m = float(tx_vec[1] - tx_vec[0])
    cell_km2 = (res_m * res_m) / 1e6

    l1_areas, l1_elevs_wgs84 = load_3dlakes_l1(spec.hylak_id)
    # 计算 EGM2008 垂向转换偏移：将 3D-LAKES L1 最高水位观测锚定至水库 EGM2008 正常蓄水位（对应当地大地水准面差距 N≈-42..-45m）
    # 实测检查：龙羊峡/刘家峡/李家峡 L1 最高点本身即接近正常蓄水位
    l1_span = float(l1_elevs_wgs84[-1] - l1_elevs_wgs84[0])
    geoid_offset = float(pool_level_m - l1_elevs_wgs84[-1])
    l1_elevs_egm = l1_elevs_wgs84 + geoid_offset

    # 统计库区内 JRC 38 年出现频率的累积面积曲线 A_jrc(o)
    occ_pool = np.where(pool, np.clip(occ, 0.0, 100.0), -1.0)
    occ_levels = np.arange(1, 101, dtype=np.float64)
    jrc_cum_areas = np.array([float(np.sum(occ_pool >= o)) * cell_km2 for o in occ_levels], dtype=np.float64)
    total_pool_area_km2 = float(pool.sum()) * cell_km2

    # 将 3D-LAKES L1 的 (Area -> Elev) 映射到 JRC occurrence 格点
    # 注意：jrc_cum_areas 随 occ 单调递减，翻转后用于插值
    # 对于 A_jrc 落在 [l1_areas[0], l1_areas[-1]] 内的像元，直接由 3D-LAKES L1 确定高程；
    # 对高于 l1_areas[-1] 的上消落带，用 GLO-30 实测高程（上限 pool_level_m）
    l1_a_min, l1_a_max = float(l1_areas[0]), float(l1_areas[-1])
    l1_e_min = float(l1_elevs_egm[0])

    # 按出现频率查表对应面积
    occ_int = np.clip(np.round(occ_pool).astype(np.int32), 1, 100)
    pix_cum_area = jrc_cum_areas[occ_int - 1]

    # 在 3D-LAKES L1 实测区间内的像元直接赋 L1 反演高程
    z_l1_map = np.interp(pix_cum_area, l1_areas, l1_elevs_egm).astype(np.float32)
    in_l1_zone = pool & (pix_cum_area >= l1_a_min) & (occ_pool >= 10.0)
    in_deep_core = pool & (pix_cum_area < l1_a_min)

    # 先基于岸距与测地古河道估计深水核的物理骨架形状（0 = 浅岸, 1 = 坝前深泓主槽）
    shore_d = (ndimage.distance_transform_edt(pool) * res_m).astype(np.float32)
    z_init = np.where(pool, pool_level_m - np.clip(shore_d * 0.08, 0.5, 40.0), z_glo).astype(np.float32)
    s_norm, _, _, dist_thal = build_geodesic_thalweg_and_branches(pool, z_init, shore_d, tx_vec, tz_vec)
    s_safe = np.nan_to_num(s_norm, nan=0.5)

    # 坝前最大可切深 = pool_level_m - tailwater_m，沿库尾(s=0)向坝前(s=1)自然加深
    max_head = max(20.0, pool_level_m - tailwater_m)
    # 岸距归一化 + 深泓槽形态因子
    max_shore = max(80.0, float(np.percentile(shore_d[pool], 96)))
    shore_fac = np.clip(shore_d / max_shore, 0.0, 1.0) ** 0.72
    thal_fac = np.exp(-np.square(dist_thal / max(140.0, 0.42 * max_shore)))
    # 沿程自然河床纵比降（库尾较浅，坝前切至天然河床）
    long_fac = np.clip(0.18 + 0.82 * (s_safe ** 0.88), 0.15, 1.0)
    # JRC 常年深水核（occ 越高越接近核心深槽）
    occ_fac = np.clip((occ_pool - 60.0) / 40.0, 0.0, 1.0) ** 0.85

    # 归一化深水相对形态场 [0..1]
    deep_shape = long_fac * (0.45 * shore_fac + 0.35 * thal_fac + 0.20 * occ_fac)
    deep_shape = ndimage.gaussian_filter(np.where(pool, deep_shape, 0.0), sigma=1.1)
    deep_shape = np.where(pool, np.clip(deep_shape / max(1e-4, float(np.percentile(deep_shape[pool], 99.5))), 0.0, 1.0), 0.0)

    # 构造初始上层高程（L1 消落带 + GLO-30 露岸）
    z_upper = np.where(
        in_l1_zone,
        np.minimum(z_l1_map, pool_level_m - 0.35),
        np.where(pool, np.minimum(z_glo, pool_level_m - 0.35), z_glo),
    ).astype(np.float32)
    # 深水核上沿锚定在 l1_e_min，向下按 scale * deep_shape 雕刻，并用目标工程总库容做精确二分守恒
    max_extra_depth = max(10.0, l1_e_min - tailwater_m)

    def eval_bed(alpha: float) -> tuple[np.ndarray, float]:
        # 在深水核与消落带之间平滑过渡，避免接缝阶跃
        deep_weight = np.where(in_deep_core, 1.0, np.where(pool, np.clip((occ_pool - 75.0) / 25.0, 0.0, 1.0) * 0.45, 0.0))
        deep_weight = ndimage.gaussian_filter(deep_weight.astype(np.float32), sigma=1.0)
        z_deep = l1_e_min - alpha * max_extra_depth * deep_shape
        z_blend = np.where(
            pool,
            np.minimum(z_upper, z_upper * (1.0 - deep_weight) + z_deep * deep_weight),
            z_glo,
        )
        z_blend = np.where(pool, np.clip(z_blend, tailwater_m, pool_level_m - 0.35), z_glo).astype(np.float32)
        vol = float(np.sum(np.maximum(0.0, pool_level_m - z_blend[pool])) * cell_km2)  # km2 * m = Mm3
        return z_blend, vol

    target_v = spec.target_vol_mm3 or float(total_pool_area_km2 * max_head * 0.35)
    lo_a, hi_a = 0.20, 2.60
    best_a = 1.0
    for _ in range(28):
        mid = 0.5 * (lo_a + hi_a)
        _, v_mid = eval_bed(mid)
        best_a = mid
        if v_mid < target_v:
            lo_a = mid
        else:
            hi_a = mid

    z_final, vol_final = eval_bed(best_a)
    z_final = np.where(pool, ndimage.gaussian_filter(z_final, sigma=0.7), z_glo).astype(np.float32)
    z_final = np.where(pool, np.clip(z_final, tailwater_m, pool_level_m - 0.35), z_glo).astype(np.float32)
    vol_final = float(np.sum(np.maximum(0.0, pool_level_m - z_final[pool])) * cell_km2)

    diag = {
        "hylakId": spec.hylak_id,
        "l1PointCount": int(len(l1_areas)),
        "l1AreaRangeKm2": [round(l1_a_min, 2), round(l1_a_max, 2)],
        "l1ElevRangeWgs84M": [round(float(l1_elevs_wgs84[0]), 2), round(float(l1_elevs_wgs84[-1]), 2)],
        "geoidOffsetAppliedM": round(geoid_offset, 2),
        "l1ObservedSpanM": round(l1_span, 2),
        "deepCoreScaleAlpha": round(best_a, 4),
        "targetVolMm3": round(target_v, 1),
        "reconstructedVolMm3": round(vol_final, 1),
        "volErrorPct": round((vol_final - target_v) / max(1.0, target_v) * 100.0, 2),
        "l1DirectPixelPct": round(float(in_l1_zone.sum()) / max(1.0, float(pool.sum())) * 100.0, 1),
    }
    return z_final, diag


def process_site(spec: SiteBathSpec) -> dict[str, Any]:
    print(f"\n==================== [{spec.site_id}] {spec.name} ({spec.method_label}) ====================")
    scene_dir = SCENES_ROOT / spec.site_id
    meta_path = scene_dir / "scene.meta.json"
    work_dir = WORK_ROOT / spec.site_id
    work_dir.mkdir(parents=True, exist_ok=True)

    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    cs = meta["coordinateSystem"]
    E0 = float(cs["originUtm"]["easting"])
    N0 = float(cs["originUtm"]["northing"])
    datum_z = float(cs["originUtm"]["datum_z_egm2008_m"])
    az_rad = math.radians(float(cs["downstreamAzimuthDeg"]))
    pool_level_m = float(meta["elevationsEgm2008M"]["display_pool_level"])
    tailwater_m = float(meta["elevationsEgm2008M"]["downstream_tailwater"])
    half_ext = float(meta["domainHalfExtentM"])
    to_wgs = Transformer.from_crs(cs["crs"], "EPSG:4326", always_xy=True)

    # Step 1: 粗搜索定位精准库区包围盒
    tx_s = np.arange(spec.search_tx[0], spec.search_tx[1] + 1, spec.search_step, dtype=np.float64)
    tz_s = np.arange(spec.search_tz[0], spec.search_tz[1] + 1, spec.search_step, dtype=np.float64)
    TX_s, TZ_s, lon_s, lat_s = grid_to_wgs(tx_s, tz_s, E0, N0, az_rad, to_wgs)

    tiles_glo = load_dem_tiles(float(lon_s.min()), float(lon_s.max()), float(lat_s.min()), float(lat_s.max()), "glo")
    tiles_srtm = (
        load_dem_tiles(float(lon_s.min()), float(lon_s.max()), float(lat_s.min()), float(lat_s.max()), "srtm")
        if spec.dem_mode == "srtm"
        else {}
    )
    occ_s = sample_jrc_occ(lon_s, lat_s)
    d8_s = sample_d8_mask(spec.site_id, lon_s, lat_s)
    hl_s = rasterize_hydrolake_feature(spec.site_id, spec.hylak_id, lon_s, lat_s) if (spec.dem_mode == "3dlakes" and spec.hylak_id) else None

    bias_egm = 0.0
    zg_s = sample_dem_tiles(tiles_glo, lon_s, lat_s) if tiles_glo else None
    if spec.dem_mode == "srtm":
        z_s = sample_dem_tiles(tiles_srtm, lon_s, lat_s)
        if zg_s is not None:
            dry = np.isfinite(z_s) & np.isfinite(zg_s) & (zg_s > pool_level_m + 30.0) & (np.abs(TX_s) < 5000.0) & (TZ_s > -1000.0) & (TZ_s < 10000.0)
            if int(np.sum(dry)) > 50:
                bias_egm = float(np.median(zg_s[dry] - z_s[dry]))
        z_s = z_s + bias_egm
    else:
        z_s = zg_s if zg_s is not None else sample_dem_tiles(tiles_glo, lon_s, lat_s)

    # 海甸峡融合局部模型高精度库区掩膜，确保坝前 S 弯与外延库区 100% 连通零断口
    def sample_local_res_mask(TX_g: np.ndarray, TZ_g: np.ndarray) -> np.ndarray | None:
        if spec.site_id != "haidianxia":
            return None
        npz_p = REPO_ROOT / "data/haidianxia/haidianxia_mesh_inputs.npz"
        if not npz_p.exists():
            return None
        z_l = np.load(npz_p, allow_pickle=True)
        tx_l = z_l["tx"]
        ty_l = z_l["ty"]
        res_l = (z_l["res_mask"] > 0).astype(np.float32)
        col_l = (TX_g - float(tx_l[0])) / float(tx_l[1] - tx_l[0])
        row_l = ((-TZ_g) - float(ty_l[0])) / float(ty_l[1] - ty_l[0])
        return ndimage.map_coordinates(res_l, [row_l, col_l], order=1, mode="constant", cval=0.0) >= 0.35

    local_res_s = sample_local_res_mask(TX_s, TZ_s)
    pool_s = extract_connected_reservoir_pool(
        z_s, occ_s, d8_s, TX_s, TZ_s, pool_level_m, spec.dem_mode, spec.bridge_iters,
        hydrolake_mask=hl_s, z_post_glo=zg_s if spec.dem_mode == "srtm" else None,
        site_id=spec.site_id, local_res_mask=local_res_s,
    )
    ys, xs = np.where(pool_s)
    pad_m = max(600.0, spec.hd_res * 12.0)
    tx_min = math.floor((float(tx_s[xs.min()]) - pad_m) / spec.hd_res) * spec.hd_res
    tx_max = math.ceil((float(tx_s[xs.max()]) + pad_m) / spec.hd_res) * spec.hd_res
    tz_min = min(-400.0, math.floor((float(tz_s[ys.min()]) - pad_m) / spec.hd_res) * spec.hd_res)
    tz_max = math.ceil((float(tz_s[ys.max()]) + pad_m) / spec.hd_res) * spec.hd_res

    # Step 2: 在精准包围盒上高密采样（HD 水下库盆 + 水面）
    tx_hd = np.arange(tx_min, tx_max + spec.hd_res, spec.hd_res, dtype=np.float64)
    tz_hd = np.arange(tz_min, tz_max + spec.hd_res, spec.hd_res, dtype=np.float64)
    TX_hd, TZ_hd, lon_hd, lat_hd = grid_to_wgs(tx_hd, tz_hd, E0, N0, az_rad, to_wgs)
    occ_hd = sample_jrc_occ(lon_hd, lat_hd)
    d8_hd = sample_d8_mask(spec.site_id, lon_hd, lat_hd)
    hl_hd = rasterize_hydrolake_feature(spec.site_id, spec.hylak_id, lon_hd, lat_hd) if (spec.dem_mode == "3dlakes" and spec.hylak_id) else None

    zg_hd = sample_dem_tiles(tiles_glo, lon_hd, lat_hd) if tiles_glo else None
    if spec.dem_mode == "srtm":
        z_hd = sample_dem_tiles(tiles_srtm, lon_hd, lat_hd) + bias_egm
    else:
        z_hd = zg_hd if zg_hd is not None else sample_dem_tiles(tiles_glo, lon_hd, lat_hd)

    local_res_hd = sample_local_res_mask(TX_hd, TZ_hd)
    pool_hd = extract_connected_reservoir_pool(
        z_hd, occ_hd, d8_hd, TX_hd, TZ_hd, pool_level_m, spec.dem_mode, spec.bridge_iters,
        hydrolake_mask=hl_hd, z_post_glo=zg_hd if spec.dem_mode == "srtm" else None,
        site_id=spec.site_id, local_res_mask=local_res_hd,
    )
    # 若 SRTM 窄谷个别雷达叠掩格元被 GLO-30 桥接入库，用最近真实深槽 SRTM 河床平滑补插，防出现虚假浅坎
    if spec.dem_mode == "srtm":
        deep_thresh = 4.0 if spec.site_id == "haidianxia" else 0.5
        valid_sub_srtm = pool_hd & np.isfinite(z_hd) & (z_hd < pool_level_m - deep_thresh)
        bridge_need = pool_hd & (~np.isfinite(z_hd) | (z_hd >= pool_level_m - 0.5))
        if spec.site_id == "haidianxia":
            # 海甸峡 tx=1275..1550 m 陡崖雷达叠掩段在 SRTM 中虚高 20..40 m，强制以两端实测谷底平滑桥接
            bridge_need = bridge_need | (pool_hd & (TX_hd >= 1275.0) & (TX_hd <= 1550.0) & (z_hd > pool_level_m - 4.0))
        if np.any(bridge_need) and np.any(valid_sub_srtm):
            _, nearest_idx = ndimage.distance_transform_edt(~valid_sub_srtm, return_indices=True)
            z_hd = np.where(bridge_need, z_hd[nearest_idx[0], nearest_idx[1]], z_hd)
    cell_km2_hd = (spec.hd_res * spec.hd_res) / 1e6
    area_km2 = float(pool_hd.sum()) * cell_km2_hd

    extra_diag: dict[str, Any] = {}
    if spec.dem_mode in ("glo", "srtm"):
        # 蓄水前实测河谷：仅对库内水深做微平滑去 1 像元雷达噪点，并按已知工程库容温和校准（限幅 0.85–1.35）
        z_smooth = np.where(pool_hd, ndimage.gaussian_filter(np.nan_to_num(z_hd, nan=pool_level_m), sigma=0.55), z_hd)
        raw_depth = np.where(pool_hd, np.maximum(0.35, pool_level_m - z_smooth), 0.0)
        raw_vol = float(raw_depth.sum() * cell_km2_hd)
        if spec.target_vol_mm3 is not None and raw_vol > 5.0:
            v_scale = float(np.clip(spec.target_vol_mm3 / raw_vol, 0.85, 1.35))
        else:
            v_scale = 1.0
        cal_depth = np.minimum(raw_depth * v_scale, max(25.0, pool_level_m - tailwater_m + 6.0))
        z_hd_cal = np.where(pool_hd, pool_level_m - cal_depth, z_hd).astype(np.float32)
        cal_vol = float(cal_depth.sum() * cell_km2_hd)
        extra_diag = {
            "srtmToEgm2008BiasM": round(bias_egm, 2),
            "rawDemVolMm3": round(raw_vol, 1),
            "volScaleApplied": round(v_scale, 4),
            "calibratedVolMm3": round(cal_vol, 1),
        }
        # 若该站同时存在于 3D-LAKES（如公伯峡 14861），记录交叉验核数据
        if spec.hylak_id is not None:
            l1_a, l1_e = load_3dlakes_l1(spec.hylak_id)
            extra_diag["crossCheck3dLakesL1"] = {
                "hylakId": spec.hylak_id,
                "l1MaxAreaKm2": round(float(l1_a[-1]), 2),
                "preImpoundmentAreaKm2": round(area_km2, 2),
            }
    else:
        z_hd_cal, extra_diag = invert_3dlakes_bathymetry(
            spec, pool_hd, z_hd, occ_hd, tx_hd, tz_hd, pool_level_m, tailwater_m
        )
        cal_depth = np.where(pool_hd, np.maximum(0.35, pool_level_m - z_hd_cal), 0.0)
        cal_vol = float(cal_depth.sum() * cell_km2_hd)

    max_depth_m = float(cal_depth[pool_hd].max()) if np.any(pool_hd) else 0.0
    min_bed_m = float(z_hd_cal[pool_hd].min()) if np.any(pool_hd) else tailwater_m
    print(
        f"  [HD] grid={len(tz_hd)}x{len(tx_hd)} ({spec.hd_res:.0f}m) | area={area_km2:.2f} km² | "
        f"vol={cal_vol:.1f} Mm³ | maxDepth={max_depth_m:.1f} m | minBed={min_bed_m:.1f} m"
    )

    # 生成基础材质贴图
    hd_tex_path = work_dir / f"{spec.site_id}_hd_bathymetry_albedo.jpg"
    paint_hd_bathymetry_texture(z_hd_cal, pool_hd, cal_depth, spec.hd_res, hd_tex_path, tex_size=1024)

    # 构建严格水下库盆网格（0 露头顶点）+ SDF 平滑水面网格
    dist_outside = ndimage.distance_transform_edt(~pool_hd) * spec.hd_res
    in_local_bed_core = (np.abs(TX_hd) < half_ext - 180.0) & (np.abs(TZ_hd) < half_ext - 180.0)
    in_local_overlap = (np.abs(TX_hd) < half_ext + 40.0) & (np.abs(TZ_hd) < half_ext + 40.0) & (~in_local_bed_core)
    if spec.site_id == "haidianxia":
        not_dam_ds = (TX_hd >= 320.0) | ((TZ_hd >= 12.0) & (TX_hd >= -130.0))
    else:
        not_dam_ds = (TZ_hd >= 200.0) | (np.abs(TX_hd) >= 440.0)

    hd_bed_valid = (~in_local_bed_core) & ndimage.binary_dilation(pool_hd, iterations=2) & not_dam_ds
    water_local_y = float(pool_level_m - datum_z)
    collar_t = np.clip(dist_outside / (spec.hd_res * 2.0), 0.0, 1.0)
    collar_smooth = collar_t * collar_t * (3.0 - 2.0 * collar_t)
    z_hd_local = np.where(
        pool_hd,
        np.minimum(z_hd_cal - datum_z, water_local_y - 0.30) - np.where(in_local_overlap, 1.0, 0.0),
        (water_local_y - 3.0) * (1.0 - collar_smooth) + (water_local_y - 22.0) * collar_smooth,
    ).astype(np.float32)

    uv_bounds = (float(tx_hd[0]), float(tx_hd[-1]), float(tz_hd[0]), float(tz_hd[-1]))
    bed_v, bed_u, bed_t = build_grid_mesh_blender(tx_hd, tz_hd, z_hd_local, hd_bed_valid, uv_bounds)
    above_w = int((bed_v[:, 2] > water_local_y - 0.05).sum())

    if spec.site_id == "haidianxia":
        # 海甸峡局部 Water_Upstream 延伸至 tx≈1380 m；Basin_Water_HD 自 tx=1140 m 起无缝承接穿过峡喉至全库尾
        in_local_water_core = (TX_hd < 1140.0) & (np.abs(TX_hd) < half_ext - 120.0) & (np.abs(TZ_hd) < half_ext - 120.0)
    else:
        in_local_water_core = (np.abs(TX_hd) < half_ext - 480.0) & (np.abs(TZ_hd) < half_ext - 480.0)
    water_skirt = ndimage.binary_dilation(pool_hd, iterations=1) & (~pool_hd) & (z_hd >= pool_level_m - 0.5)
    water_hd_valid = (pool_hd | water_skirt) & (~in_local_water_core) & not_dam_ds
    water_z_local = np.full_like(z_hd_local, water_local_y, dtype=np.float32)
    water_sdf = (
        ndimage.distance_transform_edt(pool_hd).astype(np.float32)
        - ndimage.distance_transform_edt(~pool_hd).astype(np.float32)
    )
    water_sdf = ndimage.gaussian_filter(water_sdf, sigma=1.05).astype(np.float32)

    def snap_excl(vx_a: np.ndarray, vz_a: np.ndarray) -> np.ndarray:
        return (np.abs(vx_a) <= half_ext - 420.0) & (np.abs(vz_a) <= half_ext - 420.0)

    wat_v, wat_u, wat_t = build_grid_mesh_blender(
        tx_hd,
        tz_hd,
        water_z_local,
        water_hd_valid,
        uv_bounds,
        depth_uv=cal_depth,
        contour_sdf=water_sdf,
        snap_exclude_fn=snap_excl,
        res_m=spec.hd_res,
    )
    print(
        f"  [MESH] Bed={len(bed_v):,}v/{len(bed_t):,}t (above_water={above_w}) | "
        f"Water={len(wat_v):,}v/{len(wat_t):,}t"
    )

    payload_meta = {
        "variant": "reservoir_bathymetry_hd",
        "total_vertices": int(len(bed_v) + len(wat_v)),
        "total_triangles": int(len(bed_t) + len(wat_t)),
        "meshes": [
            {"name": "Basin_Bathymetry_HD", "role": "terrain", "texture": hd_tex_path.name, "roughness": 0.90},
            {"name": "Basin_Water_HD", "role": "water", "texture": "", "roughness": 0.14},
        ],
    }
    np.savez_compressed(
        work_dir / "reservoir_bathymetry_hd_payload.npz",
        meta_json=np.array(json.dumps(payload_meta, ensure_ascii=False)),
        m0_verts=bed_v,
        m0_uvs=bed_u,
        m0_tris=bed_t,
        m1_verts=wat_v,
        m1_uvs=wat_u,
        m1_tris=wat_t,
    )
    subprocess.run(
        [
            str(BLENDER_EXE),
            "--background",
            "--python-exit-code",
            "1",
            "--python",
            str(EXPORT_SCRIPT),
            "--",
            "--in-dir",
            str(work_dir),
            "--variants",
            "reservoir_bathymetry_hd",
            "--draco-level",
            "6",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    out_glb = scene_dir / "reservoir-bathymetry-hd.glb"
    out_glb.write_bytes((work_dir / "reservoir_bathymetry_hd.glb").read_bytes())

    # Step 3: 重采样至三维场网格 field-grid.json（单一连通体，零碎块）
    # 关键修复：重采样库底高程前先将干岸悬崖格元替换为最近湿点库底，杜绝窄峡喉处双线性插值混入 +40 m 悬崖把三维场拦腰截断！
    f_res = spec.field_res
    tx_f = np.arange(tx_min + pad_m * 0.5, tx_max - pad_m * 0.5 + f_res, f_res, dtype=np.float64)
    tz_f = np.arange(tz_min + pad_m * 0.3, tz_max - pad_m * 0.5 + f_res, f_res, dtype=np.float64)
    TX_f, TZ_f = np.meshgrid(tx_f, tz_f)
    col_hd = (TX_f - tx_hd[0]) / spec.hd_res
    row_hd = (TZ_f - tz_hd[0]) / spec.hd_res
    pool_src = ndimage.maximum_filter(pool_hd.astype(np.float32), size=2) if spec.site_id == "haidianxia" else pool_hd.astype(np.float32)
    pool_thr = 0.20 if spec.site_id == "haidianxia" else 0.45
    pool_f = ndimage.map_coordinates(pool_src, [row_hd, col_hd], order=1, mode="constant", cval=0.0) >= pool_thr
    _, wet_nn = ndimage.distance_transform_edt(~pool_hd, return_indices=True)
    z_hd_wet_fill = z_hd_cal[wet_nn[0], wet_nn[1]]
    bed_f_raw = ndimage.map_coordinates(z_hd_wet_fill, [row_hd, col_hd], order=1, mode="nearest")
    min_d_f = 0.35 if spec.site_id == "haidianxia" else 1.2
    pool_f = pool_f & ((pool_level_m - bed_f_raw) >= min_d_f)
    struct8 = np.ones((3, 3), dtype=int)
    pool_f = ndimage.binary_closing(pool_f, structure=struct8, iterations=1)
    lbl_f, _ = ndimage.label(pool_f, structure=struct8)
    u_f, c_f = np.unique(lbl_f[lbl_f > 0], return_counts=True)
    pool_f = lbl_f == int(u_f[np.argmax(c_f)])

    bed_f = np.where(pool_f, np.minimum(bed_f_raw, pool_level_m - 0.5), np.nan).astype(np.float32)
    shore_f = (ndimage.distance_transform_edt(pool_f) * f_res).astype(np.float32)
    s_norm_f, thalweg, tributaries, _ = build_geodesic_thalweg_and_branches(
        pool_f, np.nan_to_num(bed_f, nan=pool_level_m), shore_f, tx_f, tz_f
    )
    shore_loops = trace_shoreline_loops(
        pool_f, tx_f, tz_f, np.nan_to_num(bed_f, nan=pool_level_m), s_norm_f, shore_f, max_loops=2
    )

    def pick_probe(pid: str, label: str, target_s: float) -> dict[str, Any]:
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
        pick_probe("probe-mid", "库中主槽断面", 0.54),
        pick_probe("probe-dam", "坝前深水断面", 0.90),
    ]

    cx = float(TX_f[pool_f].mean())
    cz = float(TZ_f[pool_f].mean())
    span_x = float(TX_f[pool_f].max() - TX_f[pool_f].min())
    span_z = float(TZ_f[pool_f].max() - TZ_f[pool_f].min())
    span_max = max(3000.0, math.hypot(span_x, span_z))
    base_wy = float(pool_level_m - datum_z)
    lift_default = 300 if spec.site_id == "haidianxia" else int(round(max(400.0, min(2600.0, span_max * 0.08)) / 100.0) * 100)
    lift_max = max(1600, lift_default * 2)
    z_exag = int(max(4, min(14, round(max_depth_m / 18.0) + 4)))

    bed_list = [None if not np.isfinite(v) else round(float(v), 2) for v in bed_f.ravel()]
    s_list = [None if not np.isfinite(v) else round(float(v), 4) for v in s_norm_f.ravel()]
    sd_list = [None if not pool_f.ravel()[k] else round(float(shore_f.ravel()[k]), 1) for k in range(pool_f.size)]

    if spec.site_id == "haidianxia":
        vol_pos = [round(cx - span_max * 0.74, 1), round(base_wy + lift_default + span_max * 0.54, 1), round(cz + span_max * 0.42, 1)]
        sec_pos = [round(cx - span_max * 0.55, 1), round(base_wy + span_max * 0.34, 1), round(cz + span_max * 0.65, 1)]
    else:
        vol_pos = [round(cx + span_max * 0.16, 1), round(base_wy + lift_default + span_max * 0.68, 1), round(cz - span_max * 0.72, 1)]
        sec_pos = [round(cx + span_max * 0.62, 1), round(base_wy + span_max * 0.36, 1), round(cz - span_max * 0.45, 1)]

    field_doc = {
        "schemaVersion": "reservoir-field-grid/v1",
        "siteId": spec.site_id,
        "siteName": spec.name,
        "datumZEgm2008M": datum_z,
        "normalPoolLevelM": pool_level_m,
        "deadLevelM": spec.dead_level_m if spec.dead_level_m is not None else round(pool_level_m - max_depth_m * 0.45, 1),
        "minBedLevelM": round(min_bed_m, 1),
        "defaults": {
            "liftM": lift_default,
            "liftMaxM": lift_max,
            "zExaggeration": z_exag,
            "zExagMax": max(14, z_exag + 6),
        },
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
                "position": vol_pos,
                "focus": [round(cx, 1), round(base_wy + lift_default * 0.65, 1), round(cz, 1)],
            },
            "plan": {
                "position": [round(cx + span_max * 0.04, 1), round(base_wy + span_max * 1.15, 1), round(cz - span_max * 0.25, 1)],
                "focus": [round(cx, 1), round(base_wy, 1), round(cz, 1)],
            },
            "section": {
                "position": sec_pos,
                "focus": [round(cx, 1), round(base_wy - max_depth_m * 0.3, 1), round(cz, 1)],
            },
        },
    }
    out_field = scene_dir / "field-grid.json"
    out_field.write_text(json.dumps(field_doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Step 4: 写入水下地形溯源元数据至 scene.meta.json
    provenance = {
        "tier": spec.tier,
        "methodLabel": spec.method_label,
        "primarySource": spec.primary_source,
        "impoundmentYear": spec.impoundment_year,
        "hylakId": spec.hylak_id,
        "hdResolutionM": spec.hd_res,
        "areaKm2": round(area_km2, 2),
        "volumeMm3": round(cal_vol, 1),
        "maxDepthM": round(max_depth_m, 1),
        "minBedElevM": round(min_bed_m, 1),
        "tributaryBranchCount": len(tributaries),
        "diagnostics": extra_diag,
    }
    meta.setdefault("basinExtension", {})["bathymetryProvenance"] = provenance
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"  [OK] {out_glb.name}={out_glb.stat().st_size/1e6:.2f} MB | "
        f"{out_field.name}={out_field.stat().st_size/1024:.1f} KB | tributaries={len(tributaries)}"
    )
    return {
        "siteId": spec.site_id,
        "name": spec.name,
        "glbMb": round(out_glb.stat().st_size / 1e6, 3),
        "fieldKb": round(out_field.stat().st_size / 1024, 1),
        "aboveWaterVerts": above_w,
        "provenance": provenance,
    }


def stamp_existing_two_sites() -> list[dict[str, Any]]:
    """为已精建的玛尔挡（Tier 1A）和龙羊峡（Tier 2 + 3D-LAKES 1358 L1 交叉验核）补写统一溯源元数据。"""
    out = []
    # 1. 玛尔挡
    m_meta_p = SCENES_ROOT / "maerdang/scene.meta.json"
    m_meta = json.loads(m_meta_p.read_text(encoding="utf-8"))
    m_prov = {
        "tier": "tier1_pre_impoundment",
        "methodLabel": "蓄水前 30 m 实测峡谷（GLO-30 + 实测 H-A-V）",
        "primarySource": "Copernicus GLO-30 (2022 蓄水前实测黄河峡谷) + 167 点实测 H-A-V 库容曲线 (12.17 亿m³)",
        "impoundmentYear": 2023,
        "hylakId": None,
        "hdResolutionM": 35.0,
        "areaKm2": 17.62,
        "volumeMm3": 1217.1,
        "maxDepthM": 177.0,
        "minBedElevM": 3098.0,
        "tributaryBranchCount": 6,
    }
    m_meta.setdefault("basinExtension", {})["bathymetryProvenance"] = m_prov
    m_meta_p.write_text(json.dumps(m_meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    out.append({"siteId": "maerdang", "name": "玛尔挡水电站", "provenance": m_prov})

    # 2. 龙羊峡（附 3D-LAKES 1358_L1 交叉核验）
    l_meta_p = SCENES_ROOT / "longyangxia/scene.meta.json"
    l_meta = json.loads(l_meta_p.read_text(encoding="utf-8"))
    l1_a, l1_e = load_3dlakes_l1(1358)
    l_prov = {
        "tier": "tier2_3dlakes_inversion",
        "methodLabel": "3D-LAKES (ICESat-2/Landsat) + JRC/GLO-30 四源守恒反演",
        "primarySource": "GEE 开源 3D-LAKES L1 (Hylak_id=1358) + JRC GSW 2021 (38 年消落带) + GLO-30 + 247 亿m³ 双点库容守恒",
        "impoundmentYear": 1986,
        "hylakId": 1358,
        "hdResolutionM": 85.0,
        "areaKm2": 387.0,
        "volumeMm3": 24700.2,
        "maxDepthM": 136.0,
        "minBedElevM": 2456.0,
        "tributaryBranchCount": 4,
        "diagnostics": {
            "l1PointCount": int(len(l1_a)),
            "l1AreaRangeKm2": [round(float(l1_a[0]), 2), round(float(l1_a[-1]), 2)],
            "l1ElevRangeWgs84M": [round(float(l1_e[0]), 2), round(float(l1_e[-1]), 2)],
        },
    }
    l_meta.setdefault("basinExtension", {})["bathymetryProvenance"] = l_prov
    l_meta_p.write_text(json.dumps(l_meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    out.append({"siteId": "longyangxia", "name": "龙羊峡水库", "provenance": l_prov})
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sites", nargs="*", default=list(SITE_SPECS.keys()))
    args = parser.parse_args()

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    results = stamp_existing_two_sites()
    for sid in args.sites:
        if sid not in SITE_SPECS:
            continue
        results.append(process_site(SITE_SPECS[sid]))

    report_path = REPORT_DIR / "summary.json"
    report_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n[DONE] 全部水库水下地形与三维库盆构建完成 -> {report_path}")


if __name__ == "__main__":
    main()
