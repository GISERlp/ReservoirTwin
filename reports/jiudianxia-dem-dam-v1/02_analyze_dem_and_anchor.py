"""Align FABDEM v1-2, Copernicus GLO-30, and 10m Sentinel-2 L2A on EPSG:32648
and render diagnostic inspection maps to measure the true Jiudianxia dam axis,
upstream/downstream water levels, and canyon cross-section."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
import rasterio
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.warp import reproject

OUT_DIR = Path(r"D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1")
DATA_DIR = OUT_DIR / "data_local"

# Load 10m Sentinel-2 grid as master UTM 48N reference
with rasterio.open(DATA_DIR / "jiudianxia_s2_visual.tif") as s2:
    s2_rgb = s2.read()  # (3, H, W) uint8
    master_crs = s2.crs
    master_transform = s2.transform
    H, W = s2.height, s2.width
    bounds = s2.bounds

with rasterio.open(DATA_DIR / "jiudianxia_s2_green.tif") as src:
    s2_green = src.read(1).astype(np.float32)
with rasterio.open(DATA_DIR / "jiudianxia_s2_nir.tif") as src:
    s2_nir = src.read(1).astype(np.float32)

# NDWI (McFeeters) for water detection at 10m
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


fabdem = align_dem(DATA_DIR / "jiudianxia_fabdem_v12.tif", Resampling.cubic)
glo30 = align_dem(DATA_DIR / "jiudianxia_copernicus_glo30.tif", Resampling.cubic)
canopy_diff = glo30 - fabdem

print(f"Master 10m UTM grid: {W}x{H}, bounds={bounds}")
print(f"FABDEM range: {fabdem.min():.2f} .. {fabdem.max():.2f} m EGM2008")
print(f"GLO-30 range: {glo30.min():.2f} .. {glo30.max():.2f} m EGM2008")
print(
    f"Canopy/DSM diff (GLO30 - FABDEM): p5={np.percentile(canopy_diff, 5):.2f}m, "
    f"median={np.median(canopy_diff):.2f}m, p95={np.percentile(canopy_diff, 95):.2f}m, max={canopy_diff.max():.2f}m"
)

# Project known reference points into pixel coordinates
to_utm = Transformer.from_crs("EPSG:4326", "EPSG:32648", always_xy=True)
refs = {
    "user_brief": (103 + 50 / 60 + 2 / 3600, 34 + 55 / 60 + 28 / 3600),
    "gdw_7114": (103.832538922, 34.922065544),
}


def utm_to_rc(e: float, n: float) -> tuple[float, float]:
    col = (e - bounds.left) / 10.0
    row = (bounds.top - n) / 10.0
    return row, col


ref_info = {}
for name, (lon, lat) in refs.items():
    e, n = to_utm.transform(lon, lat)
    r, c = utm_to_rc(e, n)
    ri, ci = int(round(r)), int(round(c))
    ref_info[name] = {
        "lon": lon,
        "lat": lat,
        "easting": round(e, 2),
        "northing": round(n, 2),
        "row": round(r, 1),
        "col": round(c, 1),
        "fabdem_m": round(float(fabdem[ri, ci]), 2),
        "glo30_m": round(float(glo30[ri, ci]), 2),
        "ndwi": round(float(ndwi[ri, ci]), 3),
    }
    print(f"Ref {name}: E={e:.1f}, N={n:.1f}, rc=({r:.1f},{c:.1f}), FABDEM={fabdem[ri,ci]:.2f}m, GLO30={glo30[ri,ci]:.2f}m, NDWI={ndwi[ri,ci]:.3f}")

# Inspect water pixels (NDWI > 0.05) elevation distribution upstream vs downstream of dam
water_mask = ndwi > 0.05
# Print zoom region around center (1.2 km x 1.2 km = 120 x 120 pixels)
r0, r1 = H // 2 - 70, H // 2 + 70
c0, c1 = W // 2 - 70, W // 2 + 70

# Find steep drop along the water/valley corridor to pinpoint the real dam face!
# Compute elevation statistics of water pixels south vs north of each row in the gorge
print("\n=== North-South water elevation profile near dam (rows r0..r1, step 2 = 20m) ===")
for r in range(H // 2 - 35, H // 2 + 35, 2):
    row_w = water_mask[r, c0:c1]
    row_f = fabdem[r, c0:c1]
    n_coord = bounds.top - (r + 0.5) * 10.0
    if row_w.any():
        w_cols = np.flatnonzero(row_w) + c0
        w_es = bounds.left + (w_cols + 0.5) * 10.0
        print(
            f"  row={r:3d} N={n_coord:.0f} | water_px={len(w_cols):2d} "
            f"E=[{w_es.min():.0f}..{w_es.max():.0f}] "
            f"FABDEM_water_med={np.median(fabdem[r, w_cols]):.1f}m "
            f"GLO30_water_med={np.median(glo30[r, w_cols]):.1f}m "
            f"min_elev_row={row_f.min():.1f}m"
        )
    else:
        min_c = c0 + int(np.argmin(row_f))
        min_e = bounds.left + (min_c + 0.5) * 10.0
        print(
            f"  row={r:3d} N={n_coord:.0f} | water_px= 0 "
            f"min_elev={row_f.min():.1f}m @ E={min_e:.0f} (GLO30={glo30[r, min_c]:.1f}m)"
        )

# Build a 4-panel visual diagnostic image (2x2) zoomed to 1.4 km x 1.4 km around the dam
# Panel 1: 10m Sentinel-2 RGB with 100m UTM grid + ref points
# Panel 2: Sentinel-2 NDWI water mask overlay
# Panel 3: FABDEM shaded relief + 20m contours
# Panel 4: Canopy diff (GLO30 - FABDEM) + full 4.4km overview
zoom_h, zoom_w = r1 - r0, c1 - c0
scale_px = 4  # 140 * 4 = 560 px per panel

# Panel 1: S2 RGB enhanced slightly for crisp inspection
rgb_zoom = np.transpose(s2_rgb[:, r0:r1, c0:c1], (1, 2, 0)).astype(np.float32)
p2, p98 = np.percentile(rgb_zoom, [1, 99])
rgb_vis = np.clip((rgb_zoom - p2) / max(p98 - p2, 1.0) * 255.0, 0, 255).astype(np.uint8)
img_s2 = Image.fromarray(rgb_vis).resize((zoom_w * scale_px, zoom_h * scale_px), Image.NEAREST)

# Panel 2: S2 RGB + NDWI water pixels highlighted in cyan
ndwi_zoom = ndwi[r0:r1, c0:c1]
rgb_water = rgb_vis.copy()
wm = ndwi_zoom > 0.05
rgb_water[wm] = (rgb_water[wm] * 0.35 + np.array([0, 220, 255]) * 0.65).astype(np.uint8)
# Also mark bright concrete/rock pixels inside gorge (high brightness, low vegetation)
img_ndwi = Image.fromarray(rgb_water).resize((zoom_w * scale_px, zoom_h * scale_px), Image.NEAREST)

# Panel 3: FABDEM hillshade + elevation tint + 20m contours
dem_z = fabdem[r0:r1, c0:c1]
gy, gx = np.gradient(dem_z, 10.0)
az, alt = np.radians(315), np.radians(45)
hs = np.sin(alt) * (1.0 / np.sqrt(1 + gx * gx + gy * gy)) + np.cos(alt) * (
    (-gx * np.sin(az) - gy * np.cos(az)) / np.sqrt(1 + gx * gx + gy * gy)
)
hs = np.clip((hs + 0.2) / 1.2, 0.15, 1.0)
norm_z = np.clip((dem_z - 2100.0) / 500.0, 0.0, 1.0)
r_ch = (60 + 185 * norm_z) * hs
g_ch = (95 + 115 * (1 - np.abs(norm_z - 0.45))) * hs
b_ch = (130 * (1 - norm_z) + 55) * hs
dem_rgb = np.stack([r_ch, g_ch, b_ch], axis=-1).clip(0, 255).astype(np.uint8)
# Overlay 20m contours
contour_mask = (np.floor(dem_z / 20.0) != np.floor(np.roll(dem_z, 1, axis=0) / 20.0)) | (
    np.floor(dem_z / 20.0) != np.floor(np.roll(dem_z, 1, axis=1) / 20.0)
)
dem_rgb[contour_mask] = (dem_rgb[contour_mask] * 0.45).astype(np.uint8)
img_dem = Image.fromarray(dem_rgb).resize((zoom_w * scale_px, zoom_h * scale_px), Image.NEAREST)

# Panel 4: Full 4.4 km x 4.4 km S2 RGB overview with 1.4 km box marked
full_rgb = np.transpose(s2_rgb, (1, 2, 0)).astype(np.float32)
fp2, fp98 = np.percentile(full_rgb, [1, 99])
full_vis = np.clip((full_rgb - fp2) / max(fp98 - fp2, 1.0) * 255.0, 0, 255).astype(np.uint8)
img_full = Image.fromarray(full_vis).resize((zoom_w * scale_px, zoom_h * scale_px), Image.BILINEAR)
draw_full = ImageDraw.Draw(img_full)
fx0, fy0 = int(c0 / W * zoom_w * scale_px), int(r0 / H * zoom_h * scale_px)
fx1, fy1 = int(c1 / W * zoom_w * scale_px), int(r1 / H * zoom_h * scale_px)
draw_full.rectangle([fx0, fy0, fx1, fy1], outline=(255, 220, 0), width=3)

# Annotate grid lines (every 100m = 10px) and reference points on zoom panels
for panel, title in [
    (img_s2, "1) Sentinel-2 10m RGB (1.4km x 1.4km, 100m grid)"),
    (img_ndwi, "2) Sentinel-2 10m NDWI Water Mask (Cyan)"),
    (img_dem, "3) FABDEM v1-2 Bare-Earth Hillshade + 20m Contours"),
    (img_full, "4) Full 4.4km x 4.4km Sentinel-2 Domain (Box = 1.4km)"),
]:
    d = ImageDraw.Draw(panel)
    if panel is not img_full:
        for step in range(0, zoom_w, 10):
            px = step * scale_px
            d.line([(px, 0), (px, zoom_h * scale_px)], fill=(255, 255, 255, 70), width=1)
            d.line([(0, px), (zoom_w * scale_px, px)], fill=(255, 255, 255, 70), width=1)
        for name, color in [("user_brief", (255, 70, 70)), ("gdw_7114", (255, 220, 0))]:
            pr = (ref_info[name]["row"] - r0) * scale_px
            pc = (ref_info[name]["col"] - c0) * scale_px
            d.ellipse([pc - 6, pr - 6, pc + 6, pr + 6], outline=color, width=2)
            d.text((pc + 8, pr - 8), name, fill=color)
    d.rectangle([0, 0, zoom_w * scale_px, 24], fill=(10, 20, 30))
    d.text((8, 6), title, fill=(235, 245, 255))

canvas = Image.new("RGB", (zoom_w * scale_px * 2, zoom_h * scale_px * 2))
canvas.paste(img_s2, (0, 0))
canvas.paste(img_ndwi, (zoom_w * scale_px, 0))
canvas.paste(img_dem, (0, zoom_h * scale_px))
canvas.paste(img_full, (zoom_w * scale_px, zoom_h * scale_px))
diag_path = OUT_DIR / "00_diagnostic_dem_s2.png"
canvas.save(diag_path)
print("Saved visual diagnostic map:", diag_path)

# Also save aligned arrays as compressed npz in data_local for fast Blender/analysis reuse
np.savez_compressed(
    DATA_DIR / "jiudianxia_aligned_10m.npz",
    fabdem=fabdem,
    glo30=glo30,
    ndwi=ndwi,
    s2_rgb=s2_rgb,
    bounds=np.array([bounds.left, bounds.bottom, bounds.right, bounds.top], dtype=np.float64),
)
(OUT_DIR / "dem_analysis_initial.json").write_text(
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
        },
        indent=2,
        ensure_ascii=False,
    )
    + "\n",
    encoding="utf-8",
)
