"""配准海甸峡 FABDEM v1-2、Copernicus GLO-30 与 10m Sentinel-2 L2A（EPSG:32648），
输出四联诊断图与初始高程/水体/坝轴/锁林厂房坐标核验报告。

中间对齐包写至 data/haidianxia/haidianxia_aligned_10m.npz（Git 忽略）；
诊断图与 JSON 写至 reports/haidianxia-dem-dam-v1/。
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
import rasterio
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.warp import reproject

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
RAW_DIR = REPO_ROOT / "data/haidianxia/raw"
DATA_DIR = REPO_ROOT / "data/haidianxia"
REPORT_DIR = REPO_ROOT / "reports/haidianxia-dem-dam-v1"
DATA_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)

# 1. 加载 10m Sentinel-2 夏季主网格
with rasterio.open(RAW_DIR / "haidianxia_s2_visual.tif") as s2:
    s2_rgb = s2.read()  # (3, H, W) uint8
    master_crs = s2.crs
    master_transform = s2.transform
    H, W = s2.height, s2.width
    bounds = s2.bounds

with rasterio.open(RAW_DIR / "haidianxia_s2_green.tif") as src:
    s2_green = src.read(1).astype(np.float32)
with rasterio.open(RAW_DIR / "haidianxia_s2_nir.tif") as src:
    s2_nir = src.read(1).astype(np.float32)

ndwi = (s2_green - s2_nir) / np.maximum(s2_green + s2_nir, 1.0)


def align_dem(path: Path, resampling=Resampling.cubic) -> np.ndarray:
    dst = np.empty((H, W), dtype=np.float32)
    with rasterio.open(path) as src:
        reproject(
            source=rasterio.band(src, 1),
            destination=dst,
            src_transform=src.transform,
            src_crs=src.crs,
            dst_transform=master_transform,
            dst_crs=master_crs,
            resampling=resampling,
        )
    return dst


fabdem = align_dem(RAW_DIR / "haidianxia_fabdem_v12.tif", Resampling.cubic)
glo30 = align_dem(RAW_DIR / "haidianxia_copernicus_glo30.tif", Resampling.cubic)
canopy_diff = glo30 - fabdem

print(f"[海甸峡] 主 10m UTM 网格: {W}x{H}, bounds={bounds}")
print(f"[海甸峡] FABDEM 高程范围: {fabdem.min():.2f} .. {fabdem.max():.2f} m EGM2008")
print(f"[海甸峡] GLO-30 高程范围: {glo30.min():.2f} .. {glo30.max():.2f} m EGM2008")
print(
    f"[海甸峡] 冠层/建筑差 (GLO30-FABDEM): p5={np.percentile(canopy_diff, 5):.2f}m, "
    f"p50={np.median(canopy_diff):.2f}m, p95={np.percentile(canopy_diff, 95):.2f}m"
)

to_utm = Transformer.from_crs("EPSG:4326", "EPSG:32648", always_xy=True)


def utm_to_rc(e: float, n: float) -> tuple[float, float]:
    col = (e - bounds.left) / 10.0
    row = (bounds.top - n) / 10.0
    return row, col


# Google Earth 目视参考截图读数 + OSM 检查
refs = {
    "ge_dam_screen": (103 + 45 / 60 + 36.38 / 3600, 35 + 5 / 60 + 52.14 / 3600),
    "ge_spillway_screen": (103 + 45 / 60 + 50.22 / 3600, 35 + 5 / 60 + 39.91 / 3600),
    "ge_suolin_ph_screen": (103 + 46 / 60 + 4.44 / 3600, 35 + 6 / 60 + 22.67 / 3600),
}

ref_info: dict = {}
for name, (lon, lat) in refs.items():
    e, n = to_utm.transform(lon, lat)
    r, c = utm_to_rc(e, n)
    ri = int(np.clip(round(r), 0, H - 1))
    ci = int(np.clip(round(c), 0, W - 1))
    ref_info[name] = {
        "lon": round(lon, 6),
        "lat": round(lat, 6),
        "easting": round(e, 2),
        "northing": round(n, 2),
        "row": round(r, 1),
        "col": round(c, 1),
        "fabdem_m": round(float(fabdem[ri, ci]), 2),
        "glo30_m": round(float(glo30[ri, ci]), 2),
        "ndwi": round(float(ndwi[ri, ci]), 3),
    }
    print(f"  参考点 {name}: E={e:.1f}, N={n:.1f}, rc=({r:.1f},{c:.1f}), FABDEM={fabdem[ri,ci]:.2f}m, GLO30={glo30[ri,ci]:.2f}m, NDWI={ndwi[ri,ci]:.3f}")

# 解析 OSM 要素（如有大坝/发电厂房/水系）
osm_path = RAW_DIR / "haidianxia_osm.json"
osm_dams = []
osm_powers = []
if osm_path.exists():
    osm = json.loads(osm_path.read_text(encoding="utf-8"))
    nodes = {el["id"]: (el["lon"], el["lat"]) for el in osm.get("elements", []) if el.get("type") == "node"}
    for el in osm.get("elements", []):
        tags = el.get("tags", {})
        if tags.get("waterway") == "dam" or tags.get("power"):
            pts = []
            if el["type"] == "node":
                pts = [(el["lon"], el["lat"])]
            elif el["type"] == "way":
                pts = [nodes[nid] for nid in el.get("nodes", []) if nid in nodes]
            utm_pts = [to_utm.transform(lon, lat) for lon, lat in pts]
            rec = {"id": el["id"], "type": el["type"], "tags": tags, "utm_pts": [[round(x, 1), round(y, 1)] for x, y in utm_pts]}
            if tags.get("waterway") == "dam":
                osm_dams.append(rec)
            else:
                osm_powers.append(rec)
    print(f"[OSM] 发现 waterway=dam: {len(osm_dams)} 条, power=*: {len(osm_powers)} 条")
    for rec in osm_dams[:5]:
        print("  OSM DAM:", rec["tags"], rec["utm_pts"][:6])
    for rec in osm_powers[:8]:
        if rec["tags"].get("power") in ("plant", "generator", "substation"):
            print("  OSM POWER:", rec["tags"], rec["utm_pts"][:4])

# 2. 自动搜索水体像元中高程陡降位置（即实际拦河大坝跌水线！）
water_mask = ndwi > 0.04
# 在中心 2.6 km x 2.6 km 窗口统计水体高程分布，识别上游水库面（~2000m）vs 下游河道（~1970-1980m）
cy0, cx0 = H // 2, W // 2
win_r0, win_r1 = max(0, cy0 - 130), min(H, cy0 + 130)
win_c0, win_c1 = max(0, cx0 - 130), min(W, cx0 + 130)
w_elevs = fabdem[win_r0:win_r1, win_c0:win_c1][water_mask[win_r0:win_r1, win_c0:win_c1]]
if w_elevs.size:
    qs = np.percentile(w_elevs, [5, 15, 25, 50, 75, 85, 95])
    print(f"[水体高程分位数 FABDEM]: p5={qs[0]:.1f}, p15={qs[1]:.1f}, p25={qs[2]:.1f}, p50={qs[3]:.1f}, p75={qs[4]:.1f}, p85={qs[5]:.1f}, p95={qs[6]:.1f} m")

# 找到高水位水体（FABDEM >= 1995m）的东缘/东南缘，即可精确定位大坝！
high_water = water_mask & (fabdem >= 1994.0) & (fabdem <= 2012.0)
low_water = water_mask & (fabdem >= 1955.0) & (fabdem <= 1986.0)
hw_rc = np.argwhere(high_water[win_r0:win_r1, win_c0:win_c1])
lw_rc = np.argwhere(low_water[win_r0:win_r1, win_c0:win_c1])
print(f"[水体聚类] 高水位水体像元(1994-2012m): {len(hw_rc)}, 低水位水体像元(1955-1986m): {len(lw_rc)}")
if len(hw_rc) and len(lw_rc):
    hw_abs = hw_rc + np.array([win_r0, win_c0])
    lw_abs = lw_rc + np.array([win_r0, win_c0])
    # 找高水位与低水位空间距离最近的一对像元 -> 精确命中大坝位置！
    d2 = (hw_abs[:, None, 0] - lw_abs[None, :, 0]) ** 2 + (hw_abs[:, None, 1] - lw_abs[None, :, 1]) ** 2
    min_idx = int(np.argmin(d2))
    hi_i, lo_i = divmod(min_idx, len(lw_abs))
    hr, hc = hw_abs[hi_i]
    lr, lc = lw_abs[lo_i]
    he = bounds.left + (hc + 0.5) * 10.0
    hn = bounds.top - (hr + 0.5) * 10.0
    le = bounds.left + (lc + 0.5) * 10.0
    ln = bounds.top - (lr + 0.5) * 10.0
    me, mn = 0.5 * (he + le), 0.5 * (hn + ln)
    to_wgs = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
    mlon, mlat = to_wgs.transform(me, mn)
    print(f"[自动检出大坝落差中心] 上游水体({he:.0f},{hn:.0f}, {fabdem[hr,hc]:.1f}m) -> 下游水体({le:.0f},{ln:.0f}, {fabdem[lr,lc]:.1f}m)")
    print(f"  中点 UTM=({me:.1f}, {mn:.1f}), WGS84=({mlon:.6f}°E, {mlat:.6f}°N), 间距={np.hypot(le-he, ln-hn):.1f}m")
    ref_info["auto_dam_drop"] = {
        "lon": round(mlon, 6), "lat": round(mlat, 6),
        "easting": round(me, 1), "northing": round(mn, 1),
        "upstream_fabdem_m": round(float(fabdem[hr, hc]), 2),
        "downstream_fabdem_m": round(float(fabdem[lr, lc]), 2),
        "upstream_utm": [round(he, 1), round(hn, 1)],
        "downstream_utm": [round(le, 1), round(ln, 1)],
    }

# 3. 输出四联诊断图（2x2）：围绕大坝+锁林河湾 2.4km x 2.4km 细看 + 4.8km 全域
# 以自动检出的大坝与锁林厂房之间区域为中心裁剪 240x240 (2.4km x 2.4km)
r0, r1 = max(0, H // 2 - 120), min(H, H // 2 + 120)
c0, c1 = max(0, W // 2 - 120), min(W, W // 2 + 120)
zoom_h, zoom_w = r1 - r0, c1 - c0
scale_px = 3  # 720x720 per panel

rgb_zoom = np.transpose(s2_rgb[:, r0:r1, c0:c1], (1, 2, 0)).astype(np.float32)
p2, p98 = np.percentile(rgb_zoom, [1, 99])
rgb_vis = np.clip((rgb_zoom - p2) / max(p98 - p2, 1.0) * 255.0, 0, 255).astype(np.uint8)
img_s2 = Image.fromarray(rgb_vis).resize((zoom_w * scale_px, zoom_h * scale_px), Image.NEAREST)

# Panel 2: 高水位（亮青）vs 低水位（深蓝）NDWI 水体区分图
rgb_water = rgb_vis.copy()
hw_z = high_water[r0:r1, c0:c1]
lw_z = low_water[r0:r1, c0:c1]
ow_z = water_mask[r0:r1, c0:c1] & (~hw_z) & (~lw_z)
rgb_water[hw_z] = (rgb_water[hw_z] * 0.3 + np.array([0, 240, 255]) * 0.7).astype(np.uint8)
rgb_water[lw_z] = (rgb_water[lw_z] * 0.3 + np.array([30, 120, 255]) * 0.7).astype(np.uint8)
rgb_water[ow_z] = (rgb_water[ow_z] * 0.3 + np.array([255, 190, 0]) * 0.7).astype(np.uint8)
img_ndwi = Image.fromarray(rgb_water).resize((zoom_w * scale_px, zoom_h * scale_px), Image.NEAREST)

# Panel 3: FABDEM 山体阴影 + 10m 等高线
dem_z = fabdem[r0:r1, c0:c1]
gy, gx = np.gradient(dem_z, 10.0)
az, alt = np.radians(315), np.radians(45)
hs = np.sin(alt) * (1.0 / np.sqrt(1 + gx * gx + gy * gy)) + np.cos(alt) * (
    (-gx * np.sin(az) - gy * np.cos(az)) / np.sqrt(1 + gx * gx + gy * gy)
)
hs = np.clip((hs + 0.2) / 1.2, 0.15, 1.0)
norm_z = np.clip((dem_z - 1960.0) / 400.0, 0.0, 1.0)
r_ch = (60 + 185 * norm_z) * hs
g_ch = (95 + 115 * (1 - np.abs(norm_z - 0.45))) * hs
b_ch = (130 * (1 - norm_z) + 55) * hs
dem_rgb = np.stack([r_ch, g_ch, b_ch], axis=-1).clip(0, 255).astype(np.uint8)
contour_mask = (np.floor(dem_z / 10.0) != np.floor(np.roll(dem_z, 1, axis=0) / 10.0)) | (
    np.floor(dem_z / 10.0) != np.floor(np.roll(dem_z, 1, axis=1) / 10.0)
)
dem_rgb[contour_mask] = (dem_rgb[contour_mask] * 0.50).astype(np.uint8)
img_dem = Image.fromarray(dem_rgb).resize((zoom_w * scale_px, zoom_h * scale_px), Image.NEAREST)

# Panel 4: 全域 4.8km x 4.8km S2 RGB
full_rgb = np.transpose(s2_rgb, (1, 2, 0)).astype(np.float32)
fp2, fp98 = np.percentile(full_rgb, [1, 99])
full_vis = np.clip((full_rgb - fp2) / max(fp98 - fp2, 1.0) * 255.0, 0, 255).astype(np.uint8)
img_full = Image.fromarray(full_vis).resize((zoom_w * scale_px, zoom_h * scale_px), Image.BILINEAR)
draw_full = ImageDraw.Draw(img_full)
fx0, fy0 = int(c0 / W * zoom_w * scale_px), int(r0 / H * zoom_h * scale_px)
fx1, fy1 = int(c1 / W * zoom_w * scale_px), int(r1 / H * zoom_h * scale_px)
draw_full.rectangle([fx0, fy0, fx1, fy1], outline=(255, 220, 0), width=3)

# 绘制 200m 网格与参考点
for panel, title in [
    (img_s2, "1) Sentinel-2 10m RGB (2.4km x 2.4km, 200m grid)"),
    (img_ndwi, "2) NDWI Water: Cyan=Up(>=1994m) Blue=Down(<=1986m)"),
    (img_dem, "3) FABDEM v1-2 Hillshade + 10m Contours"),
    (img_full, "4) Full 4.8km x 4.8km Domain (Box = 2.4km)"),
]:
    d = ImageDraw.Draw(panel)
    if panel is not img_full:
        for step in range(0, zoom_w, 20):
            px = step * scale_px
            d.line([(px, 0), (px, zoom_h * scale_px)], fill=(255, 255, 255, 65), width=1)
            d.line([(0, px), (zoom_w * scale_px, px)], fill=(255, 255, 255, 65), width=1)
        for name, color in [
            ("ge_dam_screen", (255, 70, 70)),
            ("ge_suolin_ph_screen", (80, 255, 120)),
            ("auto_dam_drop", (255, 220, 0)),
        ]:
            if name not in ref_info:
                continue
            e, n = ref_info[name]["easting"], ref_info[name]["northing"]
            rr, cc = utm_to_rc(e, n)
            pr = (rr - r0) * scale_px
            pc = (cc - c0) * scale_px
            d.ellipse([pc - 6, pr - 6, pc + 6, pr + 6], outline=color, width=2)
            d.text((pc + 8, pr - 8), name, fill=color)
    d.rectangle([0, 0, zoom_w * scale_px, 24], fill=(10, 20, 30))
    d.text((8, 6), title, fill=(235, 245, 255))

canvas = Image.new("RGB", (zoom_w * scale_px * 2, zoom_h * scale_px * 2))
canvas.paste(img_s2, (0, 0))
canvas.paste(img_ndwi, (zoom_w * scale_px, 0))
canvas.paste(img_dem, (0, zoom_h * scale_px))
canvas.paste(img_full, (zoom_w * scale_px, zoom_h * scale_px))
diag_path = REPORT_DIR / "00_diagnostic_dem_s2.png"
canvas.save(diag_path)
print("[完成] 四联诊断图已保存:", diag_path)

np.savez_compressed(
    DATA_DIR / "haidianxia_aligned_10m.npz",
    fabdem=fabdem,
    glo30=glo30,
    ndwi=ndwi,
    s2_rgb=s2_rgb,
    bounds=np.array([bounds.left, bounds.bottom, bounds.right, bounds.top], dtype=np.float64),
)
(REPORT_DIR / "dem_analysis_initial.json").write_text(
    json.dumps(
        {
            "master_grid": {"crs": str(master_crs), "width": W, "height": H, "res_m": 10.0, "bounds": list(bounds)},
            "fabdem_stats": {"min": float(fabdem.min()), "max": float(fabdem.max())},
            "glo30_stats": {"min": float(glo30.min()), "max": float(glo30.max())},
            "canopy_diff_p5_p50_p95": [
                round(float(np.percentile(canopy_diff, 5)), 2),
                round(float(np.median(canopy_diff)), 2),
                round(float(np.percentile(canopy_diff, 95)), 2),
            ],
            "reference_points": ref_info,
            "osm_dam_count": len(osm_dams),
            "osm_power_count": len(osm_powers),
        },
        indent=2,
        ensure_ascii=False,
    )
    + "\n",
    encoding="utf-8",
)
print("[完成] 对齐数据包与初始分析 JSON 已生成。")
