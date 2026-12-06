"""Build 1:1 metric FABDEM terrain grid, Sentinel-2 10m orthophoto texture,
real water masks/channels, and exact dam anchor specification for Jiudianxia.

All geometry is in exact 1:1 metric local coordinates centered on the dam crest:
  +X = UTM East (Left bank -> Right bank looking downstream)
  +Y = UTM North (Downstream direction; true downstream azimuth ~0.6 deg)
  +Z = Elevation above tailwater datum (Z_datum = 2110.0 m EGM2008)
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import binary_closing, binary_opening, distance_transform_edt, gaussian_filter, label

OUT_DIR = Path(r"D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1")
DATA_DIR = OUT_DIR / "data_local"

d = np.load(DATA_DIR / "jiudianxia_aligned_10m.npz")
fabdem = d["fabdem"].astype(np.float64)
glo30 = d["glo30"].astype(np.float64)
ndwi = d["ndwi"].astype(np.float64)
s2_rgb = d["s2_rgb"]  # (3, H, W) uint8
left, bottom, right, top = [float(v) for v in d["bounds"]]
H, W = fabdem.shape

# Verified dam crest anchor (from 10m Sentinel-2 straight upstream waterline + FABDEM gorge throat)
CREST_E = 393385.0
CREST_N = 3865242.0
DATUM_Z = 2110.0          # Downstream tailwater reference (EGM2008 m)
CREST_Z_EGM = 2206.5      # Engineering design crest elevation (m)
POOL_Z_EGM = 2192.0       # Display pool level (between FABDEM 2186m and normal pool 2202m; checked vs S2 shoreline!)
NORMAL_POOL_EGM = 2202.0  # Engineering normal storage level (documented)
TAIL_Z_EGM = 2110.0       # Measured downstream FABDEM tailwater at dN=+240..320m

# Local metric coordinate arrays for the 440x440 10m grid
# Pixel center coordinates relative to (CREST_E, CREST_N)
gx = (left + (np.arange(W) + 0.5) * 10.0) - CREST_E   # increases West -> East (+X)
gy = (top - (np.arange(H) + 0.5) * 10.0) - CREST_N    # decreases North -> South (+Y is North/downstream)
XX, YY = np.meshgrid(gx, gy)

# 1. Extract REAL upstream reservoir connected water body from 10m Sentinel-2 NDWI
raw_water = ndwi > 0.04
# Restrict upstream reservoir strictly south of the upstream face line (Y < -10m)
up_seed_mask = raw_water & (YY < -12.0)
lbl, n_lbl = label(up_seed_mask)
# Keep the largest connected component (the Jiudianxia reservoir itself)
sizes = np.bincount(lbl.ravel())
sizes[0] = 0
main_res_id = int(np.argmax(sizes))
res_mask = lbl == main_res_id
# Clean 1-pixel pinholes while preserving crisp shoreline
res_mask = binary_closing(res_mask, iterations=1)
res_mask = res_mask & (YY < -10.0)
print(f"Real Sentinel-2 10m upstream reservoir pixels: {int(res_mask.sum())} ({res_mask.sum()*100/1e6:.3f} km^2)")

# Check shore elevation along the 10m Sentinel-2 reservoir perimeter to pick the cleanest pool elevation
dist_out = distance_transform_edt(~res_mask) * 10.0
dist_in = distance_transform_edt(res_mask) * 10.0
shore_ring = (dist_out > 0) & (dist_out <= 25.0) & (YY < -200.0)
shore_elevs = fabdem[shore_ring]
print(
    f"FABDEM elevation right outside 10m S2 reservoir shoreline (Y<-200m): "
    f"p10={np.percentile(shore_elevs,10):.1f}m, p25={np.percentile(shore_elevs,25):.1f}m, "
    f"med={np.median(shore_elevs):.1f}m, p75={np.percentile(shore_elevs,75):.1f}m"
)
# Also check inside the gorge (Y in [-250, -15]) along the shoreline
gorge_shore = (dist_out > 0) & (dist_out <= 25.0) & (YY >= -250.0) & (YY <= -15.0)
print(
    f"FABDEM elevation outside S2 shoreline in dam gorge (-250<Y<-15): "
    f"p10={np.percentile(fabdem[gorge_shore],10):.1f}m, med={np.median(fabdem[gorge_shore]):.1f}m"
)

# Use POOL_Z_EGM = 2196.0 m (10.5 m freeboard below 2206.5 m crest; visually clear concrete face above water,
# cleanly matches FABDEM wide reservoir + shoreline banks without flooding dry benches)
POOL_Z_EGM = 2194.0

# 2. Extract REAL downstream Taohe river centerline north of the dam (Y > +140m)
# Trace minimum-elevation valley floor + Sentinel-2 water/gravel channel going North
ds_rows = np.flatnonzero((gy >= 140.0) & (gy <= 1900.0))
# Sort from south (near dam, higher row index) to north (far downstream, lower row index)
ds_rows = ds_rows[np.argsort(gy[ds_rows])]
river_trace = []
prev_x = 5.0
prev_z = TAIL_Z_EGM
for r in ds_rows:
    y_val = float(gy[r])
    # Search within +/- 160m of previous channel center
    c_cands = np.flatnonzero(np.abs(gx - prev_x) <= 150.0)
    # Combine elevation + gentle continuity penalty + NDWI bonus
    cost = fabdem[r, c_cands] + 0.08 * np.abs(gx[c_cands] - prev_x) - 12.0 * np.clip(ndwi[r, c_cands], 0, 1)
    best_c = int(c_cands[int(np.argmin(cost))])
    x_best = float(gx[best_c])
    z_best = float(fabdem[r, best_c])
    # Smooth x and enforce gentle monotonic downhill water surface
    x_smooth = 0.72 * prev_x + 0.28 * x_best
    z_mono = min(prev_z, max(z_best, prev_z - 0.35))
    river_trace.append((y_val, x_smooth, z_mono))
    prev_x = x_smooth
    prev_z = z_mono

# Smooth centerline X slightly with Gaussian for graceful canyon river flow
rt_y = np.array([p[0] for p in river_trace])
rt_x = gaussian_filter(np.array([p[1] for p in river_trace]), sigma=2.5)
rt_z = np.array([p[2] for p in river_trace])
# Enforce smooth downhill river water level from 2110.0m at Y=150m to ~2074m at Y=1850m
# Interpolate monotonic envelope of observed FABDEM river floor
rt_z_smooth = np.minimum.accumulate(gaussian_filter(rt_z, sigma=4.0))
rt_z_smooth = np.minimum(rt_z_smooth, TAIL_Z_EGM - 0.015 * np.maximum(0.0, rt_y - 180.0))
print(f"Downstream river trace: Y={rt_y[0]:.0f}..{rt_y[-1]:.0f}m, X={rt_x[0]:.1f}..{rt_x[-1]:.1f}m, Z={rt_z_smooth[0]:.1f}..{rt_z_smooth[-1]:.1f}m")

# 3. Condition the 1:1 FABDEM terrain ONLY where strictly required (keeping natural mountain walls intact!)
cond_z = fabdem.copy()

# 3a. Gently smooth 30m stair-stepping slightly (sigma=0.7 px = 7m) while preserving sharp ridges & slopes
cond_z = gaussian_filter(cond_z, sigma=0.75)

# 3b. Upstream reservoir bed: inside the real 10m Sentinel-2 reservoir mask, carve clean submerged bed
# so reflective water at POOL_Z_EGM never z-fights with TanDEM-X water noise, AND lift dry shoreline slightly
# just outside the mask where TanDEM-X gorge radar shadow dipped below POOL_Z_EGM!
# Smooth distance fields in meters
w_in = np.clip(dist_in / 35.0, 0.0, 1.0)
w_in = w_in * w_in * (3.0 - 2.0 * w_in)
submerged_target = POOL_Z_EGM - 2.5 - 16.0 * w_in
# Apply strictly inside res_mask (and smooth 15m shoreline transition)
shore_blend = np.clip(1.0 - dist_out / 18.0, 0.0, 1.0)
shore_blend = shore_blend * shore_blend * (3.0 - 2.0 * shore_blend)
in_water_blend = np.where(res_mask, 1.0, shore_blend * 0.35)
# Inside reservoir water: push terrain below water surface cleanly
cond_z = np.where(res_mask, np.minimum(cond_z, submerged_target), cond_z)

# Fix TanDEM-X narrow-gorge radar shadow right along the dry canyon walls beside the reservoir
# (Where pixel is NOT water in 10m S2, Y < -12m, and FABDEM artificially dipped below POOL_Z_EGM + 1.5m)
dry_gorge_dip = (~res_mask) & (YY < -12.0) & (cond_z < POOL_Z_EGM + 2.0)
if dry_gorge_dip.any():
    # Lift smoothly proportional to distance outside the 10m S2 shoreline
    min_dry_bank = POOL_Z_EGM + 1.2 + 0.55 * np.minimum(dist_out, 60.0)
    cond_z = np.where(dry_gorge_dip, np.maximum(cond_z, min_dry_bank), cond_z)

# 3c. Dam foundation pocket (strictly under the central gorge dam body, leaving real mountain abutments untouched!)
# Real dam crest at Y=0, upstream concrete face goes to Y=-130m (submerged below pool),
# downstream rockfill slope goes from Y=+5.5m down to Y=+150m at Z=2110m.
# In the central gorge (|X| < 95m) between Y=-15m and Y=+165m, FABDEM had a 2158m SAR hump from the dam itself;
# depress ONLY that central floor down toward tailwater (2108m) so our true 3D concrete-faced rockfill dam sits cleanly on it
# without the raw 30m SAR blob poking through the downstream slope or toe!
dam_x_mask = 1.0 - np.clip((np.abs(XX) - 55.0) / 65.0, 0.0, 1.0)
dam_x_mask = dam_x_mask * dam_x_mask * (3.0 - 2.0 * dam_x_mask)
dam_y_mask = np.clip((YY - (-35.0)) / 30.0, 0.0, 1.0) * (1.0 - np.clip((YY - 155.0) / 55.0, 0.0, 1.0))
dam_y_mask = dam_y_mask * dam_y_mask * (3.0 - 2.0 * dam_y_mask)
dam_pocket = dam_x_mask * dam_y_mask
# Never lower solid mountain walls above 2215m (preserve real canyon abutments!)
wall_protect = 1.0 - np.clip((fabdem - 2180.0) / 35.0, 0.0, 1.0)
pocket_w = dam_pocket * wall_protect
cond_z = cond_z * (1.0 - pocket_w) + np.minimum(cond_z, TAIL_Z_EGM - 3.0) * pocket_w

# 3d. Downstream Taohe river bed channel (Y >= 140m): carve a subtle natural river trough along traced thalweg
# so the reflective downstream water ribbon sits cleanly inside the canyon floor without ground poking through
river_half_width = 24.0  # ~48m realistic Taohe gorge channel width
for i, r in enumerate(ds_rows):
    cx_r = rt_x[i]
    cz_r = rt_z_smooth[i]
    dx = np.abs(gx - cx_r)
    ch_w = 1.0 - np.clip((dx - (river_half_width - 8.0)) / 24.0, 0.0, 1.0)
    ch_w = ch_w * ch_w * (3.0 - 2.0 * ch_w)
    bed_z = cz_r - 3.8 * ch_w
    cond_z[r, :] = np.minimum(cond_z[r, :], cond_z[r, :] * (1.0 - ch_w) + bed_z * ch_w)

# Also ensure gentle transition right at stilling basin / tailrace (Y in [140, 210])
basin_x = 1.0 - np.clip((np.abs(XX - 2.0) - 32.0) / 28.0, 0.0, 1.0)
basin_y = np.clip((YY - 125.0) / 25.0, 0.0, 1.0) * (1.0 - np.clip((YY - 205.0) / 40.0, 0.0, 1.0))
basin_w = basin_x * basin_y
cond_z = np.minimum(cond_z, cond_z * (1.0 - basin_w) + (TAIL_Z_EGM - 4.0) * basin_w)

# 3e. Left-bank spillway chute terrace & Right-bank powerhouse bench:
# Right-bank powerhouse terrace at X in [68, 128], Y in [125, 195], Z = 2116 m (6 m above tailwater)
# Wait: check natural FABDEM elevation at X=90, Y=160 first!
r_ph = int(np.argmin(np.abs(gy - 160.0)))
c_ph = int(np.argmin(np.abs(gx - 85.0)))
c_sp = int(np.argmin(np.abs(gx - (-112.0))))
r_sp = int(np.argmin(np.abs(gy - 40.0)))
print(f"Natural FABDEM at right-bank powerhouse (X=+85, Y=+160): {fabdem[r_ph, c_ph]:.1f}m (cond={cond_z[r_ph, c_ph]:.1f}m)")
print(f"Natural FABDEM at left-bank spillway shoulder (X=-112, Y=+40): {fabdem[r_sp, c_sp]:.1f}m (cond={cond_z[r_sp, c_sp]:.1f}m)")

# Check natural FABDEM along exact crest line (Y=0) across left & right abutments
r0_idx = int(np.argmin(np.abs(gy - 0.0)))
print("\nConditioned terrain along dam crest Y=0:")
for x_probe in range(-200, 220, 25):
    ci = int(np.argmin(np.abs(gx - x_probe)))
    print(f"  X={x_probe:+4d}m: raw_FABDEM={fabdem[r0_idx, ci]:7.1f}m -> cond={cond_z[r0_idx, ci]:7.1f}m (rel to datum: {cond_z[r0_idx, ci]-DATUM_Z:+6.1f}m)")

# 4. Crop clean 3.6 km x 3.6 km domain (X, Y in [-1800, +1800], 361x361 @ 10m)
# Build exact 361x361 bilinear sample centered at (CREST_E, CREST_N)
HALF_M = 1800.0
STEP_M = 10.0
N_GRID = int(round(2 * HALF_M / STEP_M)) + 1  # 361
tx = np.linspace(-HALF_M, HALF_M, N_GRID)
ty = np.linspace(-HALF_M, HALF_M, N_GRID)  # -1800 (South/upstream) -> +1800 (North/downstream)

def sample_2d(arr: np.ndarray, qx: np.ndarray, qy: np.ndarray) -> np.ndarray:
    # gx is ascending (-2195..+2195), gy is descending (+2195..-2195)
    fx = (qx - gx[0]) / 10.0
    fy = (gy[0] - qy) / 10.0
    fx = np.clip(fx, 0.0, W - 1.0001)
    fy = np.clip(fy, 0.0, H - 1.0001)
    x0 = np.floor(fx).astype(int)
    y0 = np.floor(fy).astype(int)
    ux = fx - x0
    uy = fy - y0
    v00 = arr[y0, x0]
    v10 = arr[y0, x0 + 1]
    v01 = arr[y0 + 1, x0]
    v11 = arr[y0 + 1, x0 + 1]
    return (v00 * (1 - ux) + v10 * ux) * (1 - uy) + (v01 * (1 - ux) + v11 * ux) * uy

TXX, TYY = np.meshgrid(tx, ty)  # shape (361, 361), row 0 = Y=-1800 (South), row -1 = Y=+1800 (North)
z_cond_grid = sample_2d(cond_z, TXX, TYY)
z_raw_grid = sample_2d(fabdem, TXX, TYY)
res_mask_grid = sample_2d(res_mask.astype(np.float64), TXX, TYY) > 0.35

# 5. Prepare 2048x2048 Sentinel-2 orthophoto texture mapped 1:1 to [-1800, +1800] x [-1800, +1800]
# Note: row 0 of PNG = top (V=1 -> Y=+1800 North), row -1 of PNG = bottom (V=0 -> Y=-1800 South)
# Let's build crisp color-balanced RGB from S2 bands + gently neutralize the bright 2D dam photo inside the 3D dam footprint
# so the satellite photo of the dam doesn't show as a flat white smear on the excavated ground under the 3D dam.
rgb_f = np.stack(
    [
        sample_2d(s2_rgb[0].astype(np.float64), TXX, TYY),
        sample_2d(s2_rgb[1].astype(np.float64), TXX, TYY),
        sample_2d(s2_rgb[2].astype(np.float64), TXX, TYY),
    ],
    axis=-1,
)
# Flip vertically so row 0 = +1800 (North, UV v=1) and row -1 = -1800 (South, UV v=0)
rgb_img_arr = rgb_f[::-1, :, :]
# Subtle natural alpine color grading (preserve deep shadows & forest richness, never blow out highlights)
p1, p99 = np.percentile(rgb_img_arr, [1.5, 99.6])
rgb_norm = np.clip((rgb_img_arr - p1) / max(p99 - p1, 1.0), 0.0, 1.0)
rgb_norm = np.power(rgb_norm, 1.12) * 0.86

# Inside the 3D dam & spillway footprint, blend overly bright 2D satellite dam photo into natural alpine slate/earth
TYY_flip = TYY[::-1, :]
TXX_flip = TXX[::-1, :]
dam_tex_mask = (
    np.clip(1.0 - (np.abs(TXX_flip + 10.0) - 115.0) / 45.0, 0.0, 1.0)
    * np.clip((TYY_flip - (-45.0)) / 25.0, 0.0, 1.0)
    * np.clip(1.0 - (TYY_flip - 185.0) / 55.0, 0.0, 1.0)
)
earth_tone = np.array([0.33, 0.31, 0.27])
rgb_norm = rgb_norm * (1.0 - 0.72 * dam_tex_mask[:, :, None]) + earth_tone[None, None, :] * (0.72 * dam_tex_mask[:, :, None])

# Also tint submerged reservoir bed dark teal-slate so water edges look naturally deep
res_flip = res_mask_grid[::-1, :]
bed_tone = np.array([0.05, 0.11, 0.12])
rgb_norm = np.where(res_flip[:, :, None], rgb_norm * 0.20 + bed_tone[None, None, :] * 0.80, rgb_norm)

# Compute slope from conditioned FABDEM for crisp high-resolution cliff/foliage micro-texture synthesis at 2048x2048
z_flip = z_cond_grid[::-1, :]
gy_s, gx_s = np.gradient(z_flip, STEP_M)
slope_grid = np.hypot(gx_s, gy_s)
slope_2048 = np.array(
    Image.fromarray((np.clip(slope_grid / 1.4, 0.0, 1.0) * 255.0).astype(np.uint8)).resize((2048, 2048), Image.Resampling.BILINEAR),
    dtype=np.float32,
) / 255.0

tex_pil = Image.fromarray((rgb_norm * 255.0).clip(0, 255).astype(np.uint8))
base_2048 = np.array(tex_pil.resize((2048, 2048), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0

# Synthesize multi-scale rocky/forest micro-detail so 10m S2 imagery stays crisp even up close in Blender & Three.js
rng = np.random.default_rng(20260813)
n_med = np.array(Image.fromarray((rng.normal(0.5, 0.16, (512, 512)).clip(0, 1) * 255).astype(np.uint8)).resize((2048, 2048), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0 - 0.5
n_fine = rng.normal(0.0, 0.065, (2048, 2048)).astype(np.float32)
# Stratified horizontal rock banding along steep slopes
yy_2k = np.linspace(0, 1, 2048, dtype=np.float32)[:, None]
strata = 0.06 * np.sin(yy_2k * 260.0 + n_med * 14.0)
detail_mult = 1.0 + (n_med * 0.34 + n_fine * 0.55) * (0.45 + 0.55 * slope_2048) + strata * slope_2048
# Slight warm cliff rock exposure on very steep canyon slopes (> 40 deg)
cliff_w = np.clip((slope_2048 - 0.52) / 0.38, 0.0, 1.0) * 0.32
cliff_rgb = np.array([0.36, 0.34, 0.30], dtype=np.float32)
final_2048 = base_2048 * (1.0 - cliff_w[:, :, None]) + cliff_rgb[None, None, :] * cliff_w[:, :, None]
final_2048 = np.clip(final_2048 * detail_mult[:, :, None], 0.0, 1.0)

tex_2048 = Image.fromarray((final_2048 * 255.0).astype(np.uint8))
tex_path = DATA_DIR / "jiudianxia_s2_ortho_2048.jpg"
tex_2048.save(tex_path, quality=91)
print("Saved 2048x2048 Sentinel-2 + micro-detail orthophoto texture:", tex_path)

# Save local terrain dataset for Blender + Three.js
np.savez_compressed(
    DATA_DIR / "jiudianxia_dem_mesh_inputs.npz",
    tx=tx,
    ty=ty,
    z_cond=z_cond_grid - DATUM_Z,  # Local meters above DATUM_Z (2110.0m)
    z_raw=z_raw_grid - DATUM_Z,
    res_mask=res_mask_grid,
    rt_y=rt_y,
    rt_x=rt_x,
    rt_z=rt_z_smooth - DATUM_Z,
)

spec = {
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
        "embed_crest_length_m": 320.0,
        "crest_width_m": 11.0,
        "wave_wall_height_m": 3.5,
        "upstream_slope": "1:1.4",
        "downstream_slope": "1:1.5",
        "berm_width_m": 8.0,
        "berm_pattern": "两层8m之字形马道",
        "installed_capacity_mw": 300,
    },
    "sources": [
        "FABDEM v1-2 Bare-Earth DTM (University of Bristol, N34E103)",
        "Copernicus GLO-30 DSM (EU/ESA/DLR/Airbus, N34_00_E103_00)",
        "Copernicus Sentinel-2 L2A 10m (S2A_48SUD_20260813_0_L2A, cloud 0.002%)",
    ],
}
(OUT_DIR / "jiudianxia_anchor_spec.json").write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("Saved anchor spec:", OUT_DIR / "jiudianxia_anchor_spec.json")
