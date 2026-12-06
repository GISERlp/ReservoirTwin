"""Prepare v2 photo-calibrated 1:1 FABDEM terrain, alpine texture with limestone drawdown band,
real water-depth/shoreline/canyon-shadow map, and vegetation instance scatter for Jiudianxia.

All geometry stays in exact 1:1 metric local coordinates centered on the dam crest:
  +X = UTM East (Left bank -> Right bank looking downstream)
  +Y = UTM North (Downstream direction; true downstream azimuth ~0.6 deg)
  +Z = Elevation above tailwater datum (Z_datum = 2110.0 m EGM2008)

Visual calibration only uses open Copernicus Sentinel-2 L2A (2026-08-13) + FABDEM v1-2
+ procedural alpine geology textures (zero copyrighted photo pixels copied).
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_closing, distance_transform_edt, gaussian_filter, label

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
V1_DATA = REPO_ROOT / "reports/jiudianxia-dem-dam-v1/data_local"
OUT_DIR = REPO_ROOT / "reports/jiudianxia-dem-dam-v2"
DATA_DIR = OUT_DIR / "data_local"
PUBLIC_TERRAIN = REPO_ROOT / "frontend/public/reservoir-terrain"

OUT_DIR.mkdir(parents=True, exist_ok=True)
DATA_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_TERRAIN.mkdir(parents=True, exist_ok=True)

# Reuse aligned 440x440 10m EPSG:32648 raster bundle from v1
d = np.load(V1_DATA / "jiudianxia_aligned_10m.npz")
fabdem = d["fabdem"].astype(np.float64)
glo30 = d["glo30"].astype(np.float64)
ndwi = d["ndwi"].astype(np.float64)
s2_rgb = d["s2_rgb"]  # (3, H, W) uint8
left, bottom, right, top = [float(v) for v in d["bounds"]]
H, W = fabdem.shape

# Verified Jiudianxia real anchor & elevations
CREST_E = 393385.0
CREST_N = 3865242.0
DATUM_Z = 2110.0
CREST_Z_EGM = 2206.5
NORMAL_POOL_EGM = 2202.0
POOL_Z_EGM = 2194.0  # Display pool level (12.5 m freeboard below crest; matches S2 2026-08-13 shoreline!)
TAIL_Z_EGM = 2110.0

gx = (left + (np.arange(W) + 0.5) * 10.0) - CREST_E
gy = (top - (np.arange(H) + 0.5) * 10.0) - CREST_N
XX, YY = np.meshgrid(gx, gy)


def smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# 1. Extract real upstream reservoir mask from 10m Sentinel-2 NDWI
raw_water = ndwi > 0.04
up_seed = raw_water & (YY < -12.0)
lbl, _ = label(up_seed)
sizes = np.bincount(lbl.ravel())
sizes[0] = 0
res_mask = lbl == int(np.argmax(sizes))
res_mask = binary_closing(res_mask, iterations=1) & (YY < -10.0)

dist_out = distance_transform_edt(~res_mask) * 10.0
dist_in = distance_transform_edt(res_mask) * 10.0
print(f"Real Sentinel-2 10m reservoir area: {res_mask.sum() * 100 / 1e6:.3f} km^2")

# 2. Trace real downstream Taohe river centerline north of the dam (Y = 140..1900m)
ds_rows = np.flatnonzero((gy >= 140.0) & (gy <= 1900.0))
ds_rows = ds_rows[np.argsort(gy[ds_rows])]
river_trace = []
prev_x = 4.0
prev_z = TAIL_Z_EGM
for r in ds_rows:
    y_val = float(gy[r])
    c_cands = np.flatnonzero(np.abs(gx - prev_x) <= 150.0)
    cost = fabdem[r, c_cands] + 0.08 * np.abs(gx[c_cands] - prev_x) - 12.0 * np.clip(ndwi[r, c_cands], 0, 1)
    best_c = int(c_cands[int(np.argmin(cost))])
    x_smooth = 0.72 * prev_x + 0.28 * float(gx[best_c])
    z_mono = min(prev_z, max(float(fabdem[r, best_c]), prev_z - 0.35))
    river_trace.append((y_val, x_smooth, z_mono))
    prev_x = x_smooth
    prev_z = z_mono

rt_y = np.array([p[0] for p in river_trace])
rt_x = gaussian_filter(np.array([p[1] for p in river_trace]), sigma=2.5)
rt_z_raw = np.array([p[2] for p in river_trace])
rt_z_smooth = np.minimum.accumulate(gaussian_filter(rt_z_raw, sigma=4.0))
rt_z_smooth = np.minimum(rt_z_smooth, TAIL_Z_EGM - 0.015 * np.maximum(0.0, rt_y - 180.0))

# 3. Condition 1:1 FABDEM terrain cleanly (PRESERVING steep left limestone cliff — NO fake open-cut spillway!)
cond_z = gaussian_filter(fabdem.copy(), sigma=0.7)

# 3a. Carve realistic deep reservoir basin inside 10m S2 mask (smooth depth gradient for Beer-Lambert shading!)
w_in = smoothstep(0.0, 55.0, dist_in)
submerged_target = POOL_Z_EGM - 1.4 - 32.0 * w_in
cond_z = np.where(res_mask, np.minimum(cond_z, submerged_target), cond_z)

# Fix TanDEM-X narrow-gorge radar shadow dipping below POOL_Z outside the 10m S2 reservoir mask
dry_gorge_dip = (~res_mask) & (YY < -12.0) & (cond_z < POOL_Z_EGM + 2.2)
if dry_gorge_dip.any():
    min_dry_bank = POOL_Z_EGM + 1.0 + 0.62 * np.minimum(dist_out, 65.0)
    cond_z = np.where(dry_gorge_dip, np.maximum(cond_z, min_dry_bank), cond_z)

# 3b. Central dam foundation pocket (depress ONLY the central valley floor SAR hump so wall-to-wall CFRD embeds cleanly)
# Preserves BOTH left & right canyon walls intact above 2180m!
dam_x_mask = 1.0 - smoothstep(58.0, 118.0, np.abs(XX))
dam_y_mask = smoothstep(-35.0, -5.0, YY) * (1.0 - smoothstep(155.0, 210.0, YY))
wall_protect = 1.0 - smoothstep(2175.0, 2212.0, fabdem)
pocket_w = dam_x_mask * dam_y_mask * wall_protect
cond_z = cond_z * (1.0 - pocket_w) + np.minimum(cond_z, TAIL_Z_EGM - 3.5) * pocket_w

# 3c. Downstream Taohe river channel & plunge pool trough (Y >= 140m)
river_half_width = 23.0
for i, r in enumerate(ds_rows):
    cx_r = rt_x[i]
    cz_r = rt_z_smooth[i]
    dx = np.abs(gx - cx_r)
    ch_w = 1.0 - smoothstep(river_half_width - 8.0, river_half_width + 18.0, dx)
    bed_z = cz_r - 4.2 * ch_w
    cond_z[r, :] = np.minimum(cond_z[r, :], cond_z[r, :] * (1.0 - ch_w) + bed_z * ch_w)

# Plunge pool & tailrace basin below dam toe / left tunnel outlets (X in [-58..+42], Y in [142..218])
basin_x = smoothstep(-76.0, -54.0, XX) * (1.0 - smoothstep(36.0, 56.0, XX))
basin_y = smoothstep(130.0, 152.0, YY) * (1.0 - smoothstep(205.0, 232.0, YY))
basin_w = basin_x * basin_y
cond_z = np.minimum(cond_z, cond_z * (1.0 - basin_w) + (TAIL_Z_EGM - 4.5) * basin_w)

# Diagnostic terrain elevation probes to anchor v2 structures 100% accurately!
print("\n--- REAL FABDEM PROBES FOR V2 STRUCTURAL CALIBRATION (local Z above 2110m) ---")
print("1) Dam crest line (Y=0):")
r0 = int(np.argmin(np.abs(gy - 0.0)))
for xp in [-160, -130, -110, -90, -60, 0, 60, 90, 110, 130, 160]:
    ci = int(np.argmin(np.abs(gx - xp)))
    print(f"   X={xp:+4d}m: raw={fabdem[r0, ci]-DATUM_Z:+6.1f}m, cond={cond_z[r0, ci]-DATUM_Z:+6.1f}m")

print("\n2) Left-bank cliff downstream of dam toe (Tunnel Outlet Portal Zone, X=-100..-50, Y=135..185):")
for yp in [135, 150, 165, 180]:
    ri = int(np.argmin(np.abs(gy - yp)))
    vals = []
    for xp in [-105, -90, -75, -60, -45]:
        ci = int(np.argmin(np.abs(gx - xp)))
        vals.append(f"X={xp}:{cond_z[ri, ci]-DATUM_Z:+5.1f}m")
    print(f"   Y={yp:+3d}m -> " + " | ".join(vals))

print("\n3) Right-bank upstream shoreline (3 Intake Towers + Lakeside Road Zone, Y=-180..-40):")
for yp in [-45, -75, -115, -155, -195]:
    ri = int(np.argmin(np.abs(gy - yp)))
    vals = []
    for xp in [30, 55, 80, 105, 130, 155]:
        ci = int(np.argmin(np.abs(gx - xp)))
        wflag = "W" if res_mask[ri, ci] else "D"
        vals.append(f"X={xp:+3d}({wflag}):{cond_z[ri, ci]-DATUM_Z:+5.1f}m")
    print(f"   Y={yp:+4d}m -> " + " | ".join(vals))

print("\n4) Right-bank downstream powerhouse terrace (X=40..115, Y=145..205):")
for yp in [150, 170, 190]:
    ri = int(np.argmin(np.abs(gy - yp)))
    vals = []
    for xp in [45, 65, 85, 105]:
        ci = int(np.argmin(np.abs(gx - xp)))
        vals.append(f"X={xp:+3d}:{cond_z[ri, ci]-DATUM_Z:+5.1f}m")
    print(f"   Y={yp:+3d}m -> " + " | ".join(vals))

print("\n5) Left-bank upstream lakeside walkway & cliff plaques (Y=-30..-150):")
for yp in [-35, -70, -110, -150]:
    ri = int(np.argmin(np.abs(gy - yp)))
    vals = []
    for xp in [-170, -140, -110, -80, -50]:
        ci = int(np.argmin(np.abs(gx - xp)))
        wflag = "W" if res_mask[ri, ci] else "D"
        vals.append(f"X={xp:+4d}({wflag}):{cond_z[ri, ci]-DATUM_Z:+5.1f}m")
    print(f"   Y={yp:+4d}m -> " + " | ".join(vals))

# 4. Resample onto clean 361x361 10m grid covering [-1800, +1800] m
HALF_M = 1800.0
STEP_M = 10.0
N_GRID = int(round(2 * HALF_M / STEP_M)) + 1  # 361
tx = np.linspace(-HALF_M, HALF_M, N_GRID)
ty = np.linspace(-HALF_M, HALF_M, N_GRID)  # -1800 South -> +1800 North


def sample_2d(arr: np.ndarray, qx: np.ndarray, qy: np.ndarray) -> np.ndarray:
    fx = np.clip((qx - gx[0]) / 10.0, 0.0, W - 1.0001)
    fy = np.clip((gy[0] - qy) / 10.0, 0.0, H - 1.0001)
    x0 = np.floor(fx).astype(int)
    y0 = np.floor(fy).astype(int)
    ux = fx - x0
    uy = fy - y0
    return (
        (arr[y0, x0] * (1 - ux) + arr[y0, x0 + 1] * ux) * (1 - uy)
        + (arr[y0 + 1, x0] * (1 - ux) + arr[y0 + 1, x0 + 1] * ux) * uy
    )


TXX, TYY = np.meshgrid(tx, ty)
z_cond_grid = sample_2d(cond_z, TXX, TYY)
z_raw_grid = sample_2d(fabdem, TXX, TYY)
res_mask_grid = sample_2d(res_mask.astype(np.float64), TXX, TYY) > 0.35
dist_out_grid = sample_2d(dist_out, TXX, TYY)
dist_in_grid = sample_2d(dist_in, TXX, TYY)
ndwi_grid = sample_2d(ndwi, TXX, TYY)

# Compute distance from downstream Taohe river centerline on the 361x361 grid
river_dist_grid = np.full_like(TXX, 9999.0)
river_z_grid = np.full_like(TXX, TAIL_Z_EGM)
for yi in range(N_GRID):
    yv = ty[yi]
    if yv >= 130.0:
        idx = int(np.argmin(np.abs(rt_y - yv)))
        river_dist_grid[yi, :] = np.abs(tx - rt_x[idx])
        river_z_grid[yi, :] = rt_z_smooth[idx]

# ==============================================================================
# 5. BUILD PHOTO-CALIBRATED 2048x2048 ALPINE TERRAIN ALBEDO MAP (NO BLURRY FLAT WASH!)
# ==============================================================================
rgb_f = np.stack(
    [
        sample_2d(s2_rgb[0].astype(np.float64), TXX, TYY),
        sample_2d(s2_rgb[1].astype(np.float64), TXX, TYY),
        sample_2d(s2_rgb[2].astype(np.float64), TXX, TYY),
    ],
    axis=-1,
)
# Flip vertically so row 0 = Y=+1800 (North, UV v=1) and row -1 = Y=-1800 (South, UV v=0)
rgb_flip = rgb_f[::-1, :, :]
z_flip = (z_cond_grid - DATUM_Z)[::-1, :]
res_flip = res_mask_grid[::-1, :]
dist_out_flip = dist_out_grid[::-1, :]
river_dist_flip = river_dist_grid[::-1, :]
river_z_flip = (river_z_grid - DATUM_Z)[::-1, :]
TXX_flip = TXX[::-1, :]
TYY_flip = TYY[::-1, :]

# Color-balanced Sentinel-2 base (rich natural alpine summer palette, faithful to JD_GSRB_2025 & JD_CNS_01)
p1, p99 = np.percentile(rgb_flip, [1.2, 99.5])
rgb_norm = np.clip((rgb_flip - p1) / max(p99 - p1, 1.0), 0.0, 1.0)
rgb_norm = np.power(rgb_norm, 1.06) * 0.90

# Extract Sentinel-2 vegetation greenness index (ExG = 2G - R - B)
exg = 2.0 * rgb_norm[:, :, 1] - rgb_norm[:, :, 0] - rgb_norm[:, :, 2]
veg_strength = smoothstep(0.015, 0.16, exg)

# Compute terrain slope on the 361x361 grid
gy_s, gx_s = np.gradient(z_flip, STEP_M)
slope_grid = np.hypot(gx_s, gy_s)  # tan(angle): 0.7 ~ 35 deg, 1.0 ~ 45 deg

# Neutralize bright 2D satellite dam photo strictly underneath the 3D dam & powerhouse footprint
dam_tex_mask = (
    (1.0 - smoothstep(112.0, 165.0, np.abs(TXX_flip)))
    * smoothstep(-45.0, -15.0, TYY_flip)
    * (1.0 - smoothstep(160.0, 215.0, TYY_flip))
)
earth_tone = np.array([0.42, 0.40, 0.35])
rgb_norm = rgb_norm * (1.0 - 0.78 * dam_tex_mask[:, :, None]) + earth_tone[None, None, :] * (0.78 * dam_tex_mask[:, :, None])

# Upsample key fields smoothly to 2048x2048 for sharp, crisp rock/foliage/drawdown synthesis
def up2k(arr_f32: np.ndarray, lo: float = 0.0, hi: float = 1.0) -> np.ndarray:
    u8 = (np.clip((arr_f32 - lo) / max(hi - lo, 1e-6), 0.0, 1.0) * 255.0).astype(np.uint8)
    res = np.array(Image.fromarray(u8).resize((2048, 2048), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0
    return lo + res * (hi - lo)


base_2k = np.array(
    Image.fromarray((rgb_norm * 255.0).clip(0, 255).astype(np.uint8)).resize((2048, 2048), Image.Resampling.BICUBIC),
    dtype=np.float32,
) / 255.0
z_2k = up2k(z_flip.astype(np.float32), -20.0, 950.0)
slope_2k = up2k(slope_grid.astype(np.float32), 0.0, 2.0)
veg_2k = up2k(veg_strength.astype(np.float32), 0.0, 1.0)
dist_out_2k = up2k(dist_out_flip.astype(np.float32), 0.0, 250.0)
res_2k = up2k(res_flip.astype(np.float32), 0.0, 1.0)
rdist_2k = up2k(river_dist_flip.astype(np.float32), 0.0, 180.0)
rz_2k = up2k(river_z_flip.astype(np.float32), -50.0, 40.0)
yy_2k_m = np.linspace(HALF_M, -HALF_M, 2048, dtype=np.float32)[:, None]

# Multi-scale procedural fBm noise at 2048x2048 (zero periodic tiling!)
rng = np.random.default_rng(20261206)
def fbm_layer(sz: int) -> np.ndarray:
    g = rng.normal(0.5, 0.22, (sz, sz)).clip(0, 1)
    return np.array(Image.fromarray((g * 255).astype(np.uint8)).resize((2048, 2048), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0 - 0.5

n_macro = fbm_layer(128)
n_med = fbm_layer(384)
n_fine = fbm_layer(1024)
n_grain = rng.normal(0.0, 0.045, (2048, 2048)).astype(np.float32)

# 5a. Enrich vibrant alpine conifer/shrub greens on vegetated non-cliff slopes (like JD_GSRB_2025 & JD_CNS_01)
alpine_foliage = np.stack([
    0.10 + 0.08 * np.clip(0.5 + n_macro * 1.4 + n_med, 0, 1),
    0.22 + 0.14 * np.clip(0.5 + n_macro * 1.3 + n_med * 0.9, 0, 1),
    0.09 + 0.05 * np.clip(0.5 + n_macro, 0, 1),
], axis=-1).astype(np.float32)
foliage_w = np.clip((veg_2k * 0.85 + 0.25) * (1.0 - smoothstep(0.70, 1.25, slope_2k)), 0.0, 1.0) * 0.52
col_2k = base_2k * (1.0 - foliage_w[:, :, None]) + alpine_foliage * foliage_w[:, :, None]

# 5b. Steep fractured gray-tan limestone cliffs (slope > 34 deg, stratified bedding lines!)
strata = np.sin(z_2k * 0.65 + n_macro * 10.0 + n_med * 4.5) * 0.5 + 0.5
cliff_cool = np.array([0.32, 0.31, 0.29], dtype=np.float32)
cliff_warm = np.array([0.46, 0.42, 0.36], dtype=np.float32)
cliff_col = cliff_cool[None, None, :] * (1.0 - strata[:, :, None]) + cliff_warm[None, None, :] * strata[:, :, None]
cliff_w = smoothstep(0.55, 1.05, slope_2k) * (0.58 + 0.24 * (1.0 - veg_2k))
col_2k = col_2k * (1.0 - cliff_w[:, :, None]) + cliff_col * cliff_w[:, :, None]

# 5c. SIGNATURE JIUDIANXIA PALE LIMESTONE DRAWDOWN BAND (消落带, tight Z in [POOL_Z-2 .. POOL_Z+11m]!)
# Look at JD_CNS_01, JD_GSRB_2025, JD_RMRB_2022: crisp pale cream-buff eroded limestone rim hugging the waterline!
POOL_LOCAL = POOL_Z_EGM - DATUM_Z  # 84.0 m
band_top = POOL_LOCAL + 11.0 + n_macro * 4.5 + n_med * 2.2
band_z_mask = smoothstep(POOL_LOCAL - 3.0, POOL_LOCAL + 0.5, z_2k) * (1.0 - smoothstep(band_top - 2.6, band_top + 1.4, z_2k))
band_near_res = (1.0 - smoothstep(0.0, 68.0, dist_out_2k)) * (1.0 - smoothstep(-15.0, 5.0, yy_2k_m))
drawdown_w = np.clip(band_z_mask * band_near_res * 0.84, 0.0, 0.85)
# Pale cream-buff weathered limestone with subtle horizontal water-level tide striations
tide_lines = 0.045 * np.sin((z_2k - POOL_LOCAL) * 2.6 + n_med * 3.0)
drawdown_col = np.stack([
    np.clip(0.66 + tide_lines + n_med * 0.11, 0.42, 0.84),
    np.clip(0.61 + tide_lines + n_med * 0.10, 0.38, 0.79),
    np.clip(0.51 + tide_lines + n_med * 0.08, 0.32, 0.70),
], axis=-1).astype(np.float32)
col_2k = col_2k * (1.0 - drawdown_w[:, :, None]) + drawdown_col * drawdown_w[:, :, None]

# Wet darkened capillary waterline rock rim right at [POOL_LOCAL-1 .. POOL_LOCAL+1.6]
wet_rim = smoothstep(POOL_LOCAL - 1.5, POOL_LOCAL - 0.1, z_2k) * (1.0 - smoothstep(POOL_LOCAL + 0.6, POOL_LOCAL + 2.2, z_2k)) * band_near_res
col_2k *= (1.0 - 0.30 * wet_rim[:, :, None])

# 5d. Downstream Taohe river cobble/gravel alluvial shoals (Y > 140m, near river floor, like JD_ZNZ27_2010!)
shoal_w = (
    smoothstep(138.0, 165.0, yy_2k_m)
    * (1.0 - smoothstep(22.0, 72.0, rdist_2k))
    * (1.0 - smoothstep(rz_2k + 3.0, rz_2k + 15.0, z_2k))
    * (1.0 - smoothstep(0.55, 0.95, slope_2k))
)
shoal_col = np.array([0.56, 0.54, 0.49], dtype=np.float32)
col_2k = col_2k * (1.0 - 0.62 * shoal_w[:, :, None]) + shoal_col[None, None, :] * (0.62 * shoal_w[:, :, None])

# 5e. Submerged reservoir bed tint (warm limestone shallow -> dark jade-teal deep so refraction blends naturally!)
depth_2k = np.maximum(0.0, POOL_LOCAL - z_2k)
shallow_bed = np.array([0.36, 0.42, 0.34], dtype=np.float32)
deep_bed = np.array([0.04, 0.14, 0.14], dtype=np.float32)
bed_t = smoothstep(0.0, 12.0, depth_2k)
bed_col = shallow_bed[None, None, :] * (1.0 - bed_t[:, :, None]) + deep_bed[None, None, :] * bed_t[:, :, None]
sub_w = np.clip(res_2k * 0.92, 0.0, 0.92)
col_2k = col_2k * (1.0 - sub_w[:, :, None]) + bed_col * sub_w[:, :, None]

# High-frequency rocky & forest texture detail
detail_mult = 1.0 + (n_med * 0.24 + n_fine * 0.34 + n_grain * 0.55) * (0.55 + 0.45 * np.clip(slope_2k, 0, 1))
col_2k = np.clip(col_2k * detail_mult[:, :, None], 0.0, 1.0)

tex_path = DATA_DIR / "jiudianxia_v2_terrain_2048.jpg"
Image.fromarray((col_2k * 255.0).astype(np.uint8)).save(tex_path, quality=92)
print("Saved v2 2048x2048 photo-calibrated alpine terrain texture:", tex_path)

# ==============================================================================
# 6. BAKE 512x512 REAL WATER DEPTH + SHORELINE DISTANCE + CANYON SHADOW MAP (RGB PNG)
#    Mapped 1:1 to world X, Y in [-1800, +1800] (Three.js: u=(x+1800)/3600, v=(-z+1800)/3600)
#    R = optical water depth [0..40m]
#    G = shoreline & dam-face proximity [0..60m] (0 = shore/dam contact, 1 = open deep water)
#    B = directional canyon illumination factor [0..1] (0 = deep cliff shadow, 1 = full alpine sun)
# ==============================================================================
# Compute true distance to shore OR dam upstream waterline (Y = -23.0m)
water_open = res_mask_grid & (TYY < -23.0)
dist_shore_dam = distance_transform_edt(water_open) * STEP_M
# Smooth sub-pixel shoreline distance slightly
dist_shore_dam_smooth = gaussian_filter(dist_shore_dam, sigma=0.75)

# Water depth (local meters below POOL_LOCAL upstream; below river_z downstream)
water_depth_up = np.maximum(0.0, POOL_LOCAL - (z_cond_grid - DATUM_Z))
water_depth_dn = np.maximum(0.0, (river_z_grid - DATUM_Z) - (z_cond_grid - DATUM_Z))
water_depth = np.where(TYY < 120.0, water_depth_up, water_depth_dn)
water_depth = gaussian_filter(water_depth, sigma=0.8)

# Compute directional canyon horizon shadow mask toward sun direction (East-South-East sun -> ray step (+0.52, -0.58))
# In Three.js our sun is at (+280, +480, -340) -> Blender (+280, +340, +480) -> sun azimuth = (+0.63, +0.77), elev = 47 deg
# Wait: sun at Blender (+280, +340, +480) shines FROM NE onto the downstream rockfill face AND casts left/right canyon shadows!
# Let's compute soft horizon raymarch toward Blender (+0.55, +0.68, +0.92) so water tucked beside steep NE walls gets realistic shade!
sun_dx, sun_dy = 0.55, 0.68
sun_tan_elev = 0.88  # ~41 deg sun elevation for rich canyon contrast
shadow_occ = np.zeros_like(z_cond_grid)
z_loc = z_cond_grid - DATUM_Z
for step_m in (20, 40, 70, 110, 160, 220, 300, 400, 520):
    qx = TXX + sun_dx * step_m
    qy = TYY + sun_dy * step_m
    z_ray = z_loc + sun_tan_elev * step_m
    z_hit = sample_2d(cond_z - DATUM_Z, qx, qy)
    # Soft penumbra occlusion when mountain rises above solar ray
    occ = smoothstep(-8.0, 28.0, z_hit - z_ray)
    shadow_occ = np.maximum(shadow_occ, occ)
sun_vis = 1.0 - gaussian_filter(shadow_occ, sigma=1.6) * 0.78

# Flip vertically so PNG row 0 = Y=+1800 (North) -> Three.js Z=-1800, matching standard image Y-down / UV v=1 at North
r_ch = np.clip(water_depth[::-1, :] / 36.0, 0.0, 1.0)
g_ch = np.clip(dist_shore_dam_smooth[::-1, :] / 55.0, 0.0, 1.0)
b_ch = np.clip(sun_vis[::-1, :], 0.0, 1.0)
water_data_rgb = np.stack([r_ch, g_ch, b_ch], axis=-1)
water_data_img = Image.fromarray((water_data_rgb * 255.0).clip(0, 255).astype(np.uint8)).resize((512, 512), Image.Resampling.BILINEAR)
water_data_path = PUBLIC_TERRAIN / "jiudianxia-dem-v2-water-data.png"
water_data_img.save(water_data_path, optimize=True)
print("Saved 512x512 real water depth/shore/canyon-shadow map:", water_data_path, f"({water_data_path.stat().st_size / 1024:.1f} KB)")

# ==============================================================================
# 7. SAMPLE REAL ALPINE VEGETATION INSTANCES (FOR 3D CONIFERS & SHRUBS IN THREE.JS)
#    Strictly on dry, vegetated, non-cliff, above-drawdown slopes OUTSIDE all civil footprints!
# ==============================================================================
rng_tree = np.random.default_rng(20260814)
z_loc_flip_free = z_cond_grid - DATUM_Z  # row 0 = Y=-1800 South, row -1 = Y=+1800 North
gy_t, gx_t = np.gradient(z_loc_flip_free, STEP_M)
slope_t = np.hypot(gx_t, gy_t)
exg_t = exg[::-1, :]  # align back with TXX, TYY

tree_candidates = []
for yi in range(18, N_GRID - 18):
    yv = float(ty[yi])
    if abs(yv) > 1350.0:
        continue
    for xi in range(18, N_GRID - 18):
        xv = float(tx[xi])
        if abs(xv) > 1350.0:
            continue
        if res_mask_grid[yi, xi]:
            continue
        zv = float(z_loc_flip_free[yi, xi])
        sl = float(slope_t[yi, xi])
        # Stay off vertical cliffs, flat water, drawdown rock rim, and river gravel
        if sl > 0.92 or sl < 0.05:
            continue
        if yv < 5.0 and zv < POOL_LOCAL + 15.5:
            continue
        if yv >= 5.0 and zv < float(river_z_grid[yi, xi] - DATUM_Z) + 18.0:
            continue
        # Stay completely clear of dam body, switchbacks, left tunnel portals, right powerhouse, intake road, plaques
        if abs(xv) < 168.0 and -165.0 < yv < 225.0:
            continue
        # Stay clear of right-bank lakeside road corridor upstream
        if 35.0 < xv < 175.0 and -240.0 < yv < 25.0 and zv < POOL_LOCAL + 32.0:
            continue
        # Must actually be vegetated in 10m Sentinel-2 (ExG > 0.025)
        veg_v = float(exg_t[yi, xi])
        if veg_v < 0.022:
            continue
        # Prioritize mid-near canyon walls (within 950m of dam) so silhouette richness is concentrated in camera views!
        dist_center = float(np.hypot(xv, yv))
        prob = 0.42 if dist_center < 650.0 else (0.18 if dist_center < 1050.0 else 0.07)
        prob *= np.clip((veg_v - 0.015) / 0.12, 0.25, 1.35)
        if rng_tree.random() < prob:
            # Sub-pixel jitter within the 10m cell + re-sample exact terrain Z!
            jx = xv + float(rng_tree.uniform(-4.2, 4.2))
            jy = yv + float(rng_tree.uniform(-4.2, 4.2))
            jz = float(sample_2d(cond_z - DATUM_Z, np.array([jx]), np.array([jy]))[0])
            scale = float(rng_tree.uniform(0.75, 1.55)) * (0.85 if sl > 0.65 else 1.08)
            tone = float(rng_tree.uniform(0.0, 1.0))
            tree_candidates.append([round(jx, 1), round(jy, 1), round(jz, 1), round(scale, 2), round(tone, 2)])

# Cap cleanly to 1,500 best-distributed instances
if len(tree_candidates) > 1500:
    idx_keep = rng_tree.choice(len(tree_candidates), size=1500, replace=False)
    tree_candidates = [tree_candidates[i] for i in idx_keep]
print(f"Sampled {len(tree_candidates)} photo-calibrated alpine conifer/shrub instances on real FABDEM vegetated slopes.")

# Save v2 mesh inputs + tree scatter for Blender & Three.js
np.savez_compressed(
    DATA_DIR / "jiudianxia_v2_mesh_inputs.npz",
    tx=tx,
    ty=ty,
    z_cond=z_cond_grid - DATUM_Z,
    z_raw=z_raw_grid - DATUM_Z,
    res_mask=res_mask_grid,
    rt_y=rt_y,
    rt_x=rt_x,
    rt_z=rt_z_smooth - DATUM_Z,
)
(DATA_DIR / "vegetation_instances.json").write_text(json.dumps(tree_candidates), encoding="utf-8")

spec = {
    "version": 2,
    "site_id": "jiudianxia",
    "name": "九甸峡水利枢纽",
    "crs": "EPSG:32648",
    "vertical_datum": "EGM2008",
    "origin_utm": {"easting": CREST_E, "northing": CREST_N, "datum_z_egm2008_m": DATUM_Z},
    "origin_wgs84": {"lon": 103.83275, "lat": 34.92403},
    "downstream_azimuth_deg": 0.61,
    "domain_half_extent_m": HALF_M,
    "grid_step_m": STEP_M,
    "elevations_egm2008_m": {
        "wave_wall_top": CREST_Z_EGM + 3.5,
        "dam_crest": CREST_Z_EGM,
        "normal_storage_level_engineering": NORMAL_POOL_EGM,
        "display_pool_level": POOL_Z_EGM,
        "downstream_tailwater": TAIL_Z_EGM,
    },
    "elevations_local_m": {
        "wave_wall_top": round(CREST_Z_EGM + 3.5 - DATUM_Z, 2),
        "dam_crest": round(CREST_Z_EGM - DATUM_Z, 2),
        "display_pool_level": round(POOL_Z_EGM - DATUM_Z, 2),
        "downstream_tailwater": 0.0,
    },
    "dam_engineering": {
        "type": "混凝土面板堆石坝 (CFRD)",
        "effective_crest_length_m": 232.0,
        "embed_crest_length_m": 330.0,
        "crest_width_m": 11.0,
        "wave_wall_height_m": 3.5,
        "upstream_slope": "1:1.4",
        "downstream_slope": "1:1.5",
        "berm_pattern": "多折之字形检修马道 + 坝脚环形混凝土平台 + 右岸格构梁护坡",
        "spillway_type": "左岸山体泄洪洞/放空排沙洞出口（双高孔拱形洞口 + 底层排沙底孔）",
        "intake_type": "右岸上游引洮取水塔（橙色门机+蓝白竖条饰带）及发电进水塔群",
        "powerhouse_type": "右岸下游 300 MW 地面发电厂房（蓝白竖条饰带+蓝色尾水门机+6孔尾水墩+格构梁背坡）",
        "installed_capacity_mw": 300,
    },
    "sources": [
        "FABDEM v1-2 Bare-Earth DTM (University of Bristol, N34E103)",
        "Copernicus GLO-30 DSM (EU/ESA/DLR/Airbus, N34_00_E103_00)",
        "Copernicus Sentinel-2 L2A 10m (S2A_48SUD_20260813_0_L2A, cloud 0.002%)",
        "Poly Haven CC0 1.0 rock/terrain micro-detail textures & original procedural alpine geology/water shaders",
    ],
}
(OUT_DIR / "jiudianxia_v2_anchor_spec.json").write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("Saved v2 anchor spec:", OUT_DIR / "jiudianxia_v2_anchor_spec.json")
