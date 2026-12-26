#!/usr/bin/env python3
"""
利用本地 model.glb 提取的局部地形点云 (<site>_terrain_verts_rgb.npy) 与 node06 拉回的 90 m 流域 DEM，
自动校验/反演各站点的精确 UTM 原点、高程基准与下游方位角 (downstreamAzimuthDeg)，
并按实测相关系数 r 验证配准质量后补齐 scene.meta.json 的 coordinateSystem 字段。
"""

import argparse
import json
import math
import os

import numpy as np
import rasterio
from pyproj import Transformer
from scipy import ndimage

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))


def utm_epsg_for_lon(lon: float) -> str:
    zone = int(math.floor((lon + 180.0) / 6.0)) + 1
    return f"EPSG:326{zone:02d}"


def eval_correlation(
    vx: np.ndarray,
    vy: np.ndarray,
    vz: np.ndarray,
    E0: float,
    N0: float,
    az_deg: float,
    to_wgs: Transformer,
    inv_tf,
    dem: np.ndarray,
    valid: np.ndarray,
):
    az = math.radians(az_deg)
    c, s = math.cos(az), math.sin(az)
    E = E0 + vx * c + vy * s
    N = N0 - vx * s + vy * c
    lon, lat = to_wgs.transform(E, N)
    col, row = inv_tf * (lon, lat)
    h, w = dem.shape
    in_b = (row >= 1) & (row <= h - 3) & (col >= 1) & (col <= w - 3)
    if int(in_b.sum()) < 80:
        return -1.0, 0.0, 0
    r_sub = row[in_b]
    c_sub = col[in_b]
    r0 = np.floor(r_sub).astype(np.int32)
    c0 = np.floor(c_sub).astype(np.int32)
    # 严格要求双线性 2x2 邻域全部在有效流域内，杜绝边界 NoData(=0) 污染相关系数！
    ok = valid[r0, c0] & valid[r0 + 1, c0] & valid[r0, c0 + 1] & valid[r0 + 1, c0 + 1]
    if int(ok.sum()) < 80:
        return -1.0, 0.0, 0
    z_dem = ndimage.map_coordinates(dem, np.array([r_sub[ok], c_sub[ok]]), order=1, mode="nearest")
    z_loc = vz[in_b][ok]
    if np.std(z_dem) < 1.0 or np.std(z_loc) < 1.0:
        return -1.0, 0.0, int(ok.sum())
    r = float(np.corrcoef(z_dem, z_loc)[0, 1])
    med_bias = float(np.median(z_dem - z_loc))
    return r, med_bias, int(ok.sum())


def calibrate_site(site: str, catalog_coords: dict[str, tuple[float, float]], write_meta: bool):
    meta_path = os.path.join(REPO_ROOT, "src", "app", "frontend", "static-assets", "scenes", site, "scene.meta.json")
    dem_path = os.path.join(REPO_ROOT, "data", "basin-raw", site, "basin_elv_90m.tif")
    npy_path = os.path.join(REPO_ROOT, "runtime", "tmp", f"{site}_terrain_verts_rgb.npy")
    if site == "longyangxia" and not os.path.exists(npy_path):
        npy_path = os.path.join(REPO_ROOT, "runtime", "tmp", "lyx_fabdem_verts_rgb.npy")

    with open(meta_path, "r", encoding="utf-8") as f:
        smeta = json.load(f)
    arr = np.load(npy_path)

    # 均匀抽样约 4000 个局部点（优先包含上游半区及山体，剔除水面平整点）
    pool_local = float(smeta["elevationsLocalM"]["display_pool_level"])
    pool_egm = float(smeta["elevationsEgm2008M"]["display_pool_level"])
    datum_z_from_pool = round(pool_egm - pool_local, 2)

    # 仅使用非平水面点做地形相关，避免库面掩盖峡谷方位角特征
    dry = (arr[:, 2] > pool_local + 3.0) | (arr[:, 1] > 40.0)
    sub = arr[dry] if int(dry.sum()) > 1000 else arr
    step = max(1, len(sub) // 3500)
    pts = sub[::step]
    vx, vy, vz = pts[:, 0].astype(np.float64), pts[:, 1].astype(np.float64), pts[:, 2].astype(np.float64)

    with rasterio.open(dem_path) as src:
        dem_raw = src.read(1).astype(np.float32)
        nodata = src.nodata
        inv_tf = ~src.transform
    valid_raw = np.isfinite(dem_raw) & (dem_raw != nodata) & (dem_raw > -1000.0)
    dem_safe = np.where(valid_raw, dem_raw, 0.0).astype(np.float32)

    cs = smeta.get("coordinateSystem")
    # 仅保留原有手工精校过的站点（无 demCorrelationR 标记）；之前自动反演的 5 站强制用无边界污染算法重算
    if cs and cs.get("originUtm") and cs.get("downstreamAzimuthDeg") is not None and "demCorrelationR" not in cs:
        crs = cs["crs"]
        E0 = float(cs["originUtm"]["easting"])
        N0 = float(cs["originUtm"]["northing"])
        Z0 = float(cs["originUtm"]["datum_z_egm2008_m"])
        az0 = float(cs["downstreamAzimuthDeg"])
        to_wgs = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)
        r, bias, n_ok = eval_correlation(vx, vy, vz, E0, N0, az0, to_wgs, inv_tf, dem_safe, valid_raw)
        print(
            f"[EXISTING] {site:12s} | crs={crs} az={az0:6.2f}° Z0={Z0:.1f} | "
            f"r={r:+.4f} (n={n_ok}) dem_med_Z0={bias:.1f} (diff={bias-Z0:+.1f}m)"
        )
        return {
            "site": site,
            "mode": "existing",
            "crs": crs,
            "az_deg": az0,
            "r": round(r, 4),
            "z0_meta": Z0,
            "z0_dem_median": round(bias, 2),
        }

    # 需要自动反演：从 catalog.json 获取经纬度，先由 D8 掩膜确定真实上游->下游主方向 dn_az，再在 ±55° 扇区内联合精修
    lon0, lat0 = catalog_coords[site]
    crs = utm_epsg_for_lon(lon0)
    to_utm = Transformer.from_crs("EPSG:4326", crs, always_xy=True)
    to_wgs = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)
    E_init, N_init = to_utm.transform(lon0, lat0)

    # 由 D8 流域掩膜距坝 1..8 km 上游质心反推真实下游方位角（防止对称峡谷 180° 翻转）
    with rasterio.open(dem_path) as src:
        tf_dem = src.transform
    ys_v, xs_v = np.where(valid_raw)
    lo_v, la_v = rasterio.transform.xy(tf_dem, ys_v, xs_v)
    lo_v, la_v = np.asarray(lo_v), np.asarray(la_v)
    near_v = (np.abs(lo_v - lon0) < 0.07) & (np.abs(la_v - lat0) < 0.07)
    nE, nN = to_utm.transform(lo_v[near_v], la_v[near_v])
    dEv, dNv = nE - E_init, nN - N_init
    distv = np.hypot(dEv, dNv)
    ringv = (distv >= 1000.0) & (distv <= 8000.0)
    up_az = (math.degrees(math.atan2(float(np.median(dEv[ringv])), float(np.median(dNv[ringv])))) + 360.0) % 360.0
    dn_az = (up_az + 180.0) % 360.0

    # 1) 在 [dn_az - 55°, dn_az + 55°] 物理有效扇区内粗搜（步长 2°）
    best_r, best_az, best_bias = -1.0, dn_az, datum_z_from_pool
    for daz in np.arange(-55.0, 55.1, 2.0):
        az = (dn_az + float(daz)) % 360.0
        r, bias, _ = eval_correlation(vx, vy, vz, E_init, N_init, az, to_wgs, inv_tf, dem_safe, valid_raw)
        if r > best_r:
            best_r, best_az, best_bias = r, az, bias

    # 2) 在最优方位角 ±6° × 平移 ±450 m 联合精修（步长 1.5° / 150 m），确保始终处于上游方向扇区
    best_E, best_N = E_init, N_init
    for dE in (-450.0, -300.0, -150.0, 0.0, 150.0, 300.0, 450.0):
        for dN in (-450.0, -300.0, -150.0, 0.0, 150.0, 300.0, 450.0):
            for daz in (-4.5, -3.0, -1.5, 0.0, 1.5, 3.0, 4.5):
                az = (best_az + daz) % 360.0
                ang_diff = abs(((az - dn_az + 180.0) % 360.0) - 180.0)
                if ang_diff > 58.0:
                    continue
                r, bias, _ = eval_correlation(
                    vx, vy, vz, E_init + dE, N_init + dN, az, to_wgs, inv_tf, dem_safe, valid_raw
                )
                if r > best_r:
                    best_r, best_az, best_bias, best_E, best_N = r, az, bias, E_init + dE, N_init + dN

    # 3) 最终细搜 ±1.5° (0.25°) 与 ±80 m (40 m)
    cur_E, cur_N, cur_az = best_E, best_N, best_az
    for dE in (-80.0, -40.0, 0.0, 40.0, 80.0):
        for dN in (-80.0, -40.0, 0.0, 40.0, 80.0):
            for daz in (-1.0, -0.5, -0.25, 0.0, 0.25, 0.5, 1.0):
                az = (cur_az + daz) % 360.0
                r, bias, _ = eval_correlation(
                    vx, vy, vz, cur_E + dE, cur_N + dN, az, to_wgs, inv_tf, dem_safe, valid_raw
                )
                if r > best_r:
                    best_r, best_az, best_bias, best_E, best_N = r, az, bias, cur_E + dE, cur_N + dN

    # 若局部地形为手工/程序化雕琢峡谷（相关系数 < 0.60，如玛尔挡），直接对齐真实坝址坐标与 D8 河谷下游主方位角
    if best_r < 0.60:
        best_E, best_N, best_az = E_init, N_init, dn_az
        best_r, best_bias, _ = eval_correlation(vx, vy, vz, best_E, best_N, best_az, to_wgs, inv_tf, dem_safe, valid_raw)

    opt_lon, opt_lat = to_wgs.transform(best_E, best_N)
    shift_m = math.hypot(best_E - E_init, best_N - N_init)
    print(
        f"[SOLVED]   {site:12s} | crs={crs} az={best_az:6.2f}° (dn_az={dn_az:5.1f}°) shift={shift_m:5.1f}m "
        f"lon,lat=({opt_lon:.5f},{opt_lat:.5f}) | r={best_r:+.4f} | "
        f"Z0_pool={datum_z_from_pool:.1f} Z0_dem={best_bias:.1f} (diff={best_bias-datum_z_from_pool:+.1f}m)"
    )

    if write_meta:
        smeta["coordinateSystem"] = {
            "crs": crs,
            "verticalDatum": "EGM2008",
            "originUtm": {
                "easting": round(best_E, 1),
                "northing": round(best_N, 1),
                "datum_z_egm2008_m": datum_z_from_pool,
            },
            "originWgs84": {
                "lon": round(opt_lon, 6),
                "lat": round(opt_lat, 6),
            },
            "downstreamAzimuthDeg": round(best_az, 2),
            "blenderToThree": "three.x = blender.x; three.y = blender.z; three.z = -blender.y",
            "scaleMetersPerUnit": 1,
            "demCorrelationR": round(best_r, 4),
        }
        with open(meta_path, "w", encoding="utf-8") as f:
            json.dump(smeta, f, ensure_ascii=False, indent=2)
            f.write("\n")

    return {
        "site": site,
        "mode": "solved",
        "crs": crs,
        "az_deg": round(best_az, 2),
        "shift_m": round(shift_m, 1),
        "lon": round(opt_lon, 6),
        "lat": round(opt_lat, 6),
        "r": round(best_r, 4),
        "z0_pool": datum_z_from_pool,
        "z0_dem_median": round(best_bias, 2),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sites", default="maerdang,laxiwa,lijiaxia,gongboxia,liujiaxia,jiudianxia,haidianxia,shitouxia")
    parser.add_argument("--write-meta", action="store_true")
    parser.add_argument("--out-json", default="")
    args = parser.parse_args()

    cat_path = os.path.join(REPO_ROOT, "src", "app", "frontend", "static-assets", "basin-data", "catalog.json")
    with open(cat_path, "r", encoding="utf-8") as f:
        cat = json.load(f)
    catalog_coords = {
        it["id"]: (float(it["longitude"]), float(it["latitude"]))
        for it in cat.get("facilities", [])
        if "longitude" in it and "latitude" in it
    }

    results = []
    for s in [x.strip() for x in args.sites.split(",") if x.strip()]:
        results.append(calibrate_site(s, catalog_coords, args.write_meta))
    if args.out_json:
        with open(args.out_json, "w", encoding="utf-8") as f:
            json.dump(results, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
