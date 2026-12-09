"""Prepare v3 micro-geomorphology eroded 5m DEM, 1024x1024 RGBA Geological Splat/Curvature/AO map,
water-depth/shore/shadow map, and 10,000 Sentinel-2-tinted alpine foliage cluster instances for Jiudianxia.

All geometry stays in exact 1:1 metric local coordinates centered on the dam crest:
  +X = UTM East (Left bank -> Right bank looking downstream)
  +Y = UTM North (Downstream direction)
  +Z = Elevation above tailwater datum (Z_datum = 2110.0 m EGM2008)
"""

from __future__ import annotations

import json
import math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_closing, distance_transform_edt, gaussian_filter, label

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
V1_DATA = REPO_ROOT / "reports/jiudianxia-dem-dam-v1/data_local"
OUT_DIR = REPO_ROOT / "reports/jiudianxia-dem-dam-v3"
DATA_DIR = OUT_DIR / "data_local"
PUBLIC_TERRAIN = REPO_ROOT / "src/app/frontend/public/reservoir-terrain"

OUT_DIR.mkdir(parents=True, exist_ok=True)
DATA_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_TERRAIN.mkdir(parents=True, exist_ok=True)

# Reuse aligned 440x440 10m EPSG:32648 raster bundle (FABDEM v1-2 + GLO-30 + Sentinel-2 L2A 2026-08-13)
d = np.load(V1_DATA / "jiudianxia_aligned_10m.npz")
fabdem = d["fabdem"].astype(np.float64)
ndwi = d["ndwi"].astype(np.float64)
s2_rgb = d["s2_rgb"]  # (3, H, W) uint8
left, bottom, right, top = [float(v) for v in d["bounds"]]
H, W = fabdem.shape

CREST_E = 393385.0
CREST_N = 3865242.0
DATUM_Z = 2110.0
CREST_Z_EGM = 2206.5
NORMAL_POOL_EGM = 2202.0
POOL_Z_EGM = 2194.0
POOL_LOCAL = POOL_Z_EGM - DATUM_Z  # 84.0 m
TAIL_Z_EGM = 2110.0
PH_DECK_Z = 8.5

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
res_mask = (lbl == int(np.argmax(sizes)))
res_mask = binary_closing(res_mask, iterations=1) & (YY < -10.0)
dist_out = distance_transform_edt(~res_mask) * 10.0
dist_in = distance_transform_edt(res_mask) * 10.0

# 2. Trace real downstream Taohe river centerline north of the dam
ds_rows = np.flatnonzero((gy >= 140.0) & (gy <= 1900.0))
ds_rows = ds_rows[np.argsort(gy[ds_rows])]
river_trace = []
prev_x, prev_z = 4.0, TAIL_Z_EGM
for r in ds_rows:
    y_val = float(gy[r])
    c_cands = np.flatnonzero(np.abs(gx - prev_x) <= 150.0)
    cost = fabdem[r, c_cands] + 0.08 * np.abs(gx[c_cands] - prev_x) - 12.0 * np.clip(ndwi[r, c_cands], 0, 1)
    best_c = int(c_cands[int(np.argmin(cost))])
    x_smooth = 0.72 * prev_x + 0.28 * float(gx[best_c])
    z_mono = min(prev_z, max(float(fabdem[r, best_c]), prev_z - 0.35))
    river_trace.append((y_val, x_smooth, z_mono))
    prev_x, prev_z = x_smooth, z_mono

rt_y = np.array([p[0] for p in river_trace])
rt_x = gaussian_filter(np.array([p[1] for p in river_trace]), sigma=2.5)
rt_z_raw = np.array([p[2] for p in river_trace])
rt_z_smooth = np.minimum.accumulate(gaussian_filter(rt_z_raw, sigma=4.0))
rt_z_smooth = np.minimum(rt_z_smooth, TAIL_Z_EGM - 0.015 * np.maximum(0.0, rt_y - 180.0))

# 3. Macro DEM conditioning on 10m grid (identical civil anchoring to v2!)
cond_z = gaussian_filter(fabdem.copy(), sigma=0.65)
w_in = smoothstep(0.0, 55.0, dist_in)
cond_z = np.where(res_mask, np.minimum(cond_z, POOL_Z_EGM - 1.4 - 32.0 * w_in), cond_z)

dry_gorge_dip = (~res_mask) & (YY < -12.0) & (cond_z < POOL_Z_EGM + 2.2)
if dry_gorge_dip.any():
    cond_z = np.where(dry_gorge_dip, np.maximum(cond_z, POOL_Z_EGM + 1.0 + 0.62 * np.minimum(dist_out, 65.0)), cond_z)

dam_x_mask = 1.0 - smoothstep(58.0, 118.0, np.abs(XX))
dam_y_mask = smoothstep(-35.0, -5.0, YY) * (1.0 - smoothstep(155.0, 210.0, YY))
wall_protect = 1.0 - smoothstep(2175.0, 2212.0, fabdem)
pocket_w = dam_x_mask * dam_y_mask * wall_protect
cond_z = cond_z * (1.0 - pocket_w) + np.minimum(cond_z, TAIL_Z_EGM - 3.5) * pocket_w

river_half_width = 23.0
for i, r in enumerate(ds_rows):
    dx = np.abs(gx - rt_x[i])
    ch_w = 1.0 - smoothstep(river_half_width - 8.0, river_half_width + 18.0, dx)
    cond_z[r, :] = np.minimum(cond_z[r, :], cond_z[r, :] * (1.0 - ch_w) + (rt_z_smooth[i] - 4.2 * ch_w) * ch_w)

basin_w = (smoothstep(-76.0, -54.0, XX) * (1.0 - smoothstep(36.0, 56.0, XX))) * (smoothstep(130.0, 152.0, YY) * (1.0 - smoothstep(205.0, 232.0, YY)))
cond_z = np.minimum(cond_z, cond_z * (1.0 - basin_w) + (TAIL_Z_EGM - 4.5) * basin_w)

# ==============================================================================
# 4. UPSAMPLE TO 3.5 m HIGH-RES DOMAIN (1029 x 1029? Use 901 x 901 = 4.0 m!) & SYNTHESIZE MICRO-GEOMORPHOLOGY!
#    Adds sharp alpine ridges, downslope rainwater erosion gullies, and stratified
#    limestone rock ledges RIGHT UP TO THE STEEP FOREGROUND CANYON WALLS beside the dam!
# ==============================================================================
HALF_M = 1800.0
STEP_5M = 4.0
N5 = int(round(2 * HALF_M / STEP_5M)) + 1  # 901 (4.0m crisp rock ledges & fissures!)
tx5 = np.linspace(-HALF_M, HALF_M, N5)
ty5 = np.linspace(-HALF_M, HALF_M, N5)  # -1800 South -> +1800 North


def sample_10m(arr: np.ndarray, qx: np.ndarray, qy: np.ndarray) -> np.ndarray:
    fx = np.clip((qx - gx[0]) / 10.0, 0.0, W - 1.0001)
    fy = np.clip((gy[0] - qy) / 10.0, 0.0, H - 1.0001)
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    ux, uy = fx - x0, fy - y0
    return (
        (arr[y0, x0] * (1 - ux) + arr[y0, x0 + 1] * ux) * (1 - uy)
        + (arr[y0 + 1, x0] * (1 - ux) + arr[y0 + 1, x0 + 1] * ux) * uy
    )


X5, Y5 = np.meshgrid(tx5, ty5)
z_base5 = sample_10m(cond_z - DATUM_Z, X5, Y5)  # local meters above 2110m
res_mask5 = sample_10m(res_mask.astype(np.float64), X5, Y5) > 0.35
dist_out5 = sample_10m(dist_out, X5, Y5)
s2_r5 = sample_10m(s2_rgb[0].astype(np.float64), X5, Y5)
s2_g5 = sample_10m(s2_rgb[1].astype(np.float64), X5, Y5)
s2_b5 = sample_10m(s2_rgb[2].astype(np.float64), X5, Y5)

# Apply exact civil bench cuts (right powerhouse bench, plunge pool, tunnel portal apron) on z_base5
# so the micro-geomorphology protection mask knows exact finished civil grades
wy_ph = smoothstep(120.0, 140.0, Y5) * (1.0 - smoothstep(204.0, 224.0, Y5))
wx_ph = smoothstep(46.0, 58.0, X5) * (1.0 - smoothstep(84.0, 106.0, X5))
w_ph = wx_ph * wy_ph
z_base5 = z_base5 * (1.0 - w_ph) + (PH_DECK_Z - 0.5) * w_ph

wy_pl = smoothstep(130.0, 148.0, Y5) * (1.0 - smoothstep(210.0, 234.0, Y5))
wx_pl = smoothstep(-65.0, -54.0, X5) * (1.0 - smoothstep(46.0, 60.0, X5))
w_pl = wx_pl * wy_pl
z_base5 = np.minimum(z_base5, z_base5 * (1.0 - w_pl) + (-4.5) * w_pl)

wy_tp = smoothstep(134.0, 144.0, Y5) * (1.0 - smoothstep(178.0, 190.0, Y5))
wx_tp = smoothstep(-68.0, -61.0, X5) * (1.0 - smoothstep(-54.0, -48.0, X5))
w_tp = wx_tp * wy_tp
z_base5 = np.minimum(z_base5, z_base5 * (1.0 - w_tp) + (-1.2) * w_tp)

# Compute distance from downstream Taohe river centerline on 5m grid
river_dist5 = np.full_like(X5, 9999.0)
river_z5 = np.full_like(X5, 0.0)
for yi in range(N5):
    yv = ty5[yi]
    if yv >= 130.0:
        idx = int(np.argmin(np.abs(rt_y - yv)))
        river_dist5[yi, :] = np.abs(tx5 - rt_x[idx])
        river_z5[yi, :] = rt_z_smooth[idx] - DATUM_Z

# Build strict civil & shoreline protection mask (1.0 = locked to macro grade, 0.0 = full alpine micro-geomorphology!)
def rect_mask(x0: float, x1: float, y0: float, y1: float, pad: float = 18.0) -> np.ndarray:
    mx = smoothstep(x0 - pad, x0, X5) * (1.0 - smoothstep(x1, x1 + pad, X5))
    my = smoothstep(y0 - pad, y0, Y5) * (1.0 - smoothstep(y1, y1 + pad, Y5))
    return mx * my


prot = np.zeros_like(z_base5)
# Only lock central dam foundation floor (below abutments) so steep canyon cliff walls beside the dam get full craggy rock sculpting!
dam_floor_only = rect_mask(-78.0, 78.0, -32.0, 148.0, pad=16.0)
prot = np.maximum(prot, dam_floor_only)
# Tight lock ONLY directly around concrete tunnel headwall face (X=-78..-50, Y=140..186, Z < 44m), leaving sheer cliff ABOVE Z=44m craggy!
tun_prot = rect_mask(-78.0, -50.0, 140.0, 186.0, pad=10.0) * (1.0 - smoothstep(38.0, 56.0, z_base5))
prot = np.maximum(prot, tun_prot)
# Tight lock on right powerhouse deck & immediate lattice backing (Z < 38m), leaving steep hill above craggy!
ph_prot = rect_mask(48.0, 102.0, 134.0, 208.0, pad=12.0) * (1.0 - smoothstep(32.0, 52.0, z_base5))
prot = np.maximum(prot, ph_prot)
# Tight lock on right intake road shelf & tower bridges (around deck Z ~ 96m)
road_prot = rect_mask(64.0, 122.0, -212.0, 12.0, pad=12.0) * (1.0 - smoothstep(106.0, 124.0, z_base5))
prot = np.maximum(prot, road_prot)
prot = np.maximum(prot, rect_mask(108.0, 144.0, -10.0, 22.0, pad=10.0))       # Right service house pad
prot = np.maximum(prot, rect_mask(-122.0, -102.0, -155.0, -20.0, pad=8.0) * (1.0 - smoothstep(92.0, 104.0, z_base5)))  # Left lakeside walkway
prot = np.maximum(prot, rect_mask(-52.0, -14.0, 234.0, 256.0, pad=10.0))      # River gauge
# Protect plunge pool water floor cleanly so zero rock pokes through downstream basin!
plunge_prot = rect_mask(-60.0, 48.0, 138.0, 212.0, pad=10.0)
prot = np.maximum(prot, plunge_prot)
# Protect submerged reservoir bed + 8m shoreline contact + downstream river bed
shore_prot = np.where(res_mask5, 1.0, 1.0 - smoothstep(1.0, 10.0, dist_out5))
river_prot = (1.0 - smoothstep(16.0, 32.0, river_dist5)) * smoothstep(134.0, 152.0, Y5)
prot = np.maximum(prot, np.maximum(shore_prot, river_prot))
free_w = 1.0 - np.clip(prot, 0.0, 1.0)


# Fast smooth value-noise & ridged-multifractal generator on arbitrary coordinates
def make_noise_grid(seed: int, grid_n: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    return rng.uniform(-1.0, 1.0, (grid_n, grid_n))


def sample_periodic_noise(grid: np.ndarray, ux: np.ndarray, uy: np.ndarray) -> np.ndarray:
    n = grid.shape[0]
    fx = np.mod(ux, n)
    fy = np.mod(uy, n)
    x0 = np.floor(fx).astype(int) % n
    y0 = np.floor(fy).astype(int) % n
    x1 = (x0 + 1) % n
    y1 = (y0 + 1) % n
    tx = fx - np.floor(fx)
    ty = fy - np.floor(fy)
    # Quintic C2 smoothstep for crisp artifact-free derivatives!
    sx = tx * tx * tx * (tx * (tx * 6.0 - 15.0) + 10.0)
    sy = ty * ty * ty * (ty * (ty * 6.0 - 15.0) + 10.0)
    return (
        (grid[y0, x0] * (1.0 - sx) + grid[y0, x1] * sx) * (1.0 - sy)
        + (grid[y1, x0] * (1.0 - sx) + grid[y1, x1] * sx) * sy
    )


g_n1 = make_noise_grid(3101, 128)
g_n2 = make_noise_grid(3102, 128)
g_n3 = make_noise_grid(3103, 128)
g_n4 = make_noise_grid(3104, 128)

# Compute macro slope & smooth downslope gradient direction (for realistic rainwater erosion gullies!)
z_macro_smooth = gaussian_filter(z_base5, sigma=3.5)
gy_m, gx_m = np.gradient(z_macro_smooth, STEP_5M)
slope_macro = np.hypot(gx_m, gy_m)
inv_sl = 1.0 / np.maximum(slope_macro, 0.08)
# Unit downslope vector (-grad_z) and contour-tangent vector
down_x = -gx_m * inv_sl
down_y = -gy_m * inv_sl
cont_x = -down_y
cont_y = down_x

# Domain warp for organic geological curves
warp_x = sample_periodic_noise(g_n1, X5 / 190.0, Y5 / 190.0) * 34.0
warp_y = sample_periodic_noise(g_n2, X5 / 190.0 + 17.3, Y5 / 190.0 - 9.1) * 34.0
XW = X5 + warp_x
YW = Y5 + warp_y

# 4a. Ridged Multifractal Alpine Crags (sharp mountain spines & angular cliff ribs!)
r1 = 1.0 - np.abs(sample_periodic_noise(g_n1, XW / 135.0, YW / 135.0))
r2 = 1.0 - np.abs(sample_periodic_noise(g_n2, XW / 62.0 + 5.1, YW / 62.0 - 3.7))
r3 = 1.0 - np.abs(sample_periodic_noise(g_n3, XW / 28.0 - 2.4, YW / 28.0 + 8.2))
r4 = 1.0 - np.abs(sample_periodic_noise(g_n4, XW / 14.0 + 9.3, YW / 14.0 + 1.9))
# Sharpen ridges (squared) and cascade weight so fine crags concentrate on steep spines
ridge_field = (r1 * r1 - 0.38) * 10.5 + (r2 * r2 - 0.38) * 5.2 * (0.45 + 0.55 * r1) + (r3 * r3 - 0.38) * 2.4 * (0.4 + 0.6 * r2) + (r4 * r4 - 0.38) * 0.95

# 4b. Slope-Aligned Anisotropic Rainwater Erosion Gullies (冲沟侵蚀 — carves real vertical flutes!)
# Project coordinates onto contour axis (high frequency) vs downslope axis (low frequency -> elongated vertical chutes!)
u_cont = (XW * cont_x + YW * cont_y) / 36.0
u_down = (XW * down_x + YW * down_y) / 145.0
gully1 = 1.0 - np.abs(sample_periodic_noise(g_n3, u_cont, u_down))
gully2 = 1.0 - np.abs(sample_periodic_noise(g_n4, u_cont * 2.15 + 4.3, u_down * 1.9 - 2.1))
# Negative troughs = eroded gullies; positive ridges = sharp interfluve rock ribs!
gully_w = smoothstep(0.28, 0.72, slope_macro) * (1.0 - smoothstep(1.35, 2.2, slope_macro))
gully_disp = ((gully1 * gully1 - 0.42) * 5.8 + (gully2 * gully2 - 0.42) * 2.6) * gully_w

# 4c. Stratified Limestone Bedding Steps & Vertical Rock Fracture Buttresses (灰岩层理台阶 + 垂直岩柱裂隙 on sheer cliffs!)
strata_phase = (z_base5 + 0.14 * XW - 0.08 * YW) * 0.42 + sample_periodic_noise(g_n2, XW / 75.0, YW / 75.0) * 2.6
strata_ledge = np.sin(strata_phase) * 2.35 + np.sin(strata_phase * 2.0 + 0.7) * 0.85
# Sharp vertical cliff buttresses & fracture fissures running down steep 50-80 deg gorge walls!
cliff_rib = (1.0 - np.abs(sample_periodic_noise(g_n4, XW / 24.0 + 1.2, YW / 24.0 - 3.4))) ** 2 - 0.36
cliff_ledge_w = smoothstep(0.45, 0.95, slope_macro)
ledge_disp = (strata_ledge + cliff_rib * 5.2) * cliff_ledge_w

# Combine micro-geomorphology smoothly modulated by free_w (zero displacement on civil footprints & shoreline!)
slope_amp = 0.48 + 0.76 * smoothstep(0.18, 1.02, slope_macro)
delta_z = (ridge_field * slope_amp + gully_disp + ledge_disp) * free_w
# Clamp displacement safely to +-15 m so macro FABDEM elevations stay 100% honest
delta_z = np.clip(delta_z, -15.0, 15.0)
z_eroded5 = z_base5 + delta_z

# Ensure reservoir stays strictly below POOL_LOCAL and dry banks outside S2 mask never dip below POOL_LOCAL + 0.8m
z_eroded5 = np.where(res_mask5, np.minimum(z_eroded5, POOL_LOCAL - 1.2), z_eroded5)
dry_up = (~res_mask5) & (Y5 < -12.0)
z_eroded5 = np.where(dry_up, np.maximum(z_eroded5, POOL_LOCAL + 0.7), z_eroded5)

print(f"5m Micro-geomorphology delta_z stats: min={delta_z.min():.2f}m, max={delta_z.max():.2f}m, std={delta_z.std():.2f}m")

# ==============================================================================
# 5. COMPUTE GEOLOGICAL CURVATURE, ERODED SLOPE & MULTI-AZIMUTH BAKED CANYON AO!
# ==============================================================================
gy_e, gx_e = np.gradient(z_eroded5, STEP_5M)
slope_e = np.hypot(gx_e, gy_e)

# Multi-scale Laplacian curvature (convex sharp rock ridge > 0, concave dark erosion gully < 0!)
curv_fine = z_eroded5 - gaussian_filter(z_eroded5, sigma=2.2)   # 11m kernel
curv_med = z_eroded5 - gaussian_filter(z_eroded5, sigma=5.5)    # 27m kernel
curvature = np.clip(0.5 + (curv_fine * 0.085 + curv_med * 0.032), 0.0, 1.0)

# Fast 8-azimuth horizon Ambient Occlusion (Geo-AO) directly on the 5m eroded DEM!
def sample_5m(arr: np.ndarray, qx: np.ndarray, qy: np.ndarray) -> np.ndarray:
    fx = np.clip((qx + HALF_M) / STEP_5M, 0.0, N5 - 1.0001)
    fy = np.clip((qy + HALF_M) / STEP_5M, 0.0, N5 - 1.0001)
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    ux, uy = fx - x0, fy - y0
    return (
        (arr[y0, x0] * (1 - ux) + arr[y0, x0 + 1] * ux) * (1 - uy)
        + (arr[y0 + 1, x0] * (1 - ux) + arr[y0 + 1, x0 + 1] * ux) * uy
    )


ao_accum = np.zeros_like(z_eroded5)
az_angles = np.linspace(0.0, 2.0 * math.pi, 8, endpoint=False)
for ang in az_angles:
    dx_a, dy_a = math.cos(ang), math.sin(ang)
    max_tan = np.zeros_like(z_eroded5)
    for dist_m in (12.0, 28.0, 62.0, 125.0):
        zh = sample_5m(z_eroded5, X5 + dx_a * dist_m, Y5 + dy_a * dist_m)
        t_ang = np.maximum(0.0, (zh - z_eroded5) / dist_m)
        max_tan = np.maximum(max_tan, t_ang)
    # Sky visibility fraction cos(horizon_angle) = 1 / sqrt(1 + tan^2)
    ao_accum += 1.0 / np.sqrt(1.0 + max_tan * max_tan)
geo_ao = np.clip((ao_accum / len(az_angles)) ** 1.45, 0.22, 1.0)
# Extra crevice darkening inside concave erosion gullies!
gully_ao = np.clip(1.0 - np.maximum(0.0, 0.48 - curvature) * 0.95, 0.58, 1.0)
geo_ao = np.clip(geo_ao * gully_ao, 0.20, 1.0)

# Drawdown pale limestone rock band + downstream alluvial shoal mask
n_band = sample_periodic_noise(g_n3, X5 / 45.0, Y5 / 45.0)
band_top5 = POOL_LOCAL + 11.5 + n_band * 3.8
dd_mask = (
    smoothstep(POOL_LOCAL - 3.0, POOL_LOCAL + 0.4, z_eroded5)
    * (1.0 - smoothstep(band_top5 - 2.2, band_top5 + 1.5, z_eroded5))
    * (1.0 - smoothstep(0.0, 65.0, dist_out5))
    * (1.0 - smoothstep(-14.0, 6.0, Y5))
)
shoal_mask = (
    smoothstep(138.0, 165.0, Y5)
    * (1.0 - smoothstep(20.0, 68.0, river_dist5))
    * (1.0 - smoothstep(river_z5 + 2.5, river_z5 + 14.0, z_eroded5))
    * (1.0 - smoothstep(0.55, 0.95, slope_e))
)
drawdown_shoal5 = np.clip(np.maximum(dd_mask, shoal_mask * 0.78), 0.0, 1.0)

# Micro-slope + limestone strata channel (G)
strata_band = (np.sin(strata_phase * 1.4) * 0.5 + 0.5) * 0.16
cliff_mask5 = np.clip(smoothstep(0.45, 1.18, slope_e) + np.maximum(0.0, curvature - 0.54) * 1.45 + strata_band * smoothstep(0.55, 0.95, slope_e), 0.0, 1.0)

# Save 1024x1024 RGBA Geological Splat + AO Map (flipped vertically so PNG row 0 = Y=+1800 North!)
geo_rgba = np.stack([
    curvature[::-1, :],
    cliff_mask5[::-1, :],
    geo_ao[::-1, :],
    drawdown_shoal5[::-1, :],
], axis=-1)
geo_splat_img = Image.fromarray((geo_rgba * 255.0).clip(0, 255).astype(np.uint8), mode="RGBA").resize((1024, 1024), Image.Resampling.BILINEAR)
geo_splat_path = PUBLIC_TERRAIN / "jiudianxia-dem-v3-geo-splat.png"
geo_splat_img.save(geo_splat_path, optimize=True)
print(f"Saved 1024x1024 RGBA Geological Splat/Curvature/AO map: {geo_splat_path} ({geo_splat_path.stat().st_size / 1024:.1f} KB)")

# ==============================================================================
# 6. BUILD CLEAN 2048x2048 MACRO ALPINE BASE TEXTURE (FOR BLENDER + THREE.JS MACRO TINT)
# ==============================================================================
rgb_5 = np.stack([s2_r5, s2_g5, s2_b5], axis=-1)[::-1, :, :]
p1, p99 = np.percentile(rgb_5, [1.2, 99.5])
rgb_norm = np.clip((rgb_5 - p1) / max(p99 - p1, 1.0), 0.0, 1.0)
rgb_norm = np.power(rgb_norm, 1.04) * 0.90

# Sentinel-2 greenness for vegetation vs rock calibration
exg5 = 2.0 * rgb_norm[:, :, 1] - rgb_norm[:, :, 0] - rgb_norm[:, :, 2]
veg5 = smoothstep(0.012, 0.14, exg5)

# Neutralize 2D satellite dam photo underneath the 3D dam footprint
X5_f, Y5_f = X5[::-1, :], Y5[::-1, :]
dam_tex_mask = (1.0 - smoothstep(112.0, 165.0, np.abs(X5_f))) * smoothstep(-45.0, -15.0, Y5_f) * (1.0 - smoothstep(160.0, 215.0, Y5_f))
rgb_norm = rgb_norm * (1.0 - 0.80 * dam_tex_mask[:, :, None]) + np.array([0.40, 0.38, 0.34])[None, None, :] * (0.80 * dam_tex_mask[:, :, None])

# Blend rich alpine vegetation in concave gullies & cool fractured gray-buff limestone on sharp ridges/cliffs
curv_f = curvature[::-1, :]
cliff_f = cliff_mask5[::-1, :]
ao_f = geo_ao[::-1, :]
dd_f = drawdown_shoal5[::-1, :]
res_f = res_mask5[::-1, :]
z_f = z_eroded5[::-1, :]

# Alpine forest/shrub base (deep emerald-olive in gullies, warm bright moss-green on sunlit ridges)
fol_col = np.stack([
    0.11 + 0.09 * np.clip(curv_f, 0, 1),
    0.23 + 0.14 * np.clip(curv_f * 0.7 + veg5 * 0.4, 0, 1),
    0.09 + 0.05 * np.clip(curv_f, 0, 1),
], axis=-1)
fol_w = np.clip((veg5 * 0.78 + 0.24) * (1.0 - smoothstep(0.45, 0.82, cliff_f)) * (1.0 - dd_f), 0.0, 0.62)
macro_rgb = rgb_norm * (1.0 - fol_w[:, :, None]) + fol_col * fol_w[:, :, None]

# Cool fractured limestone cliff color (stronger on steep cliffs & sharp convex rock spines!)
limestone_dark = np.array([0.31, 0.30, 0.28])
limestone_pale = np.array([0.52, 0.49, 0.43])
cliff_rgb = limestone_dark[None, None, :] * (1.0 - curv_f[:, :, None]) + limestone_pale[None, None, :] * curv_f[:, :, None]
cliff_blend = np.clip(cliff_f * 0.72, 0.0, 0.82)
macro_rgb = macro_rgb * (1.0 - cliff_blend[:, :, None]) + cliff_rgb * cliff_blend[:, :, None]

# Pale weathered cream-buff limestone drawdown rim
dd_rgb = np.array([0.69, 0.64, 0.54])
macro_rgb = macro_rgb * (1.0 - dd_f[:, :, None] * 0.78) + dd_rgb[None, None, :] * (dd_f[:, :, None] * 0.78)

# Subtle baked AO shading into macro base so Blender Cycles & far views have crisp sculptural depth
macro_rgb *= (0.62 + 0.42 * ao_f[:, :, None])

# Submerged reservoir bed (warm shallow limestone -> dark deep pine-teal)
depth_f = np.maximum(0.0, POOL_LOCAL - z_f)
bed_t = smoothstep(0.0, 12.0, depth_f)
bed_col = np.array([0.36, 0.42, 0.34])[None, None, :] * (1.0 - bed_t[:, :, None]) + np.array([0.04, 0.14, 0.14])[None, None, :] * bed_t[:, :, None]
macro_rgb = np.where(res_f[:, :, None], macro_rgb * 0.12 + bed_col * 0.88, macro_rgb)

# Upsample smoothly to 2048x2048 + subtle rock/leaf micro-grain for Blender & far views
base_2k = np.array(
    Image.fromarray((macro_rgb * 255.0).clip(0, 255).astype(np.uint8)).resize((2048, 2048), Image.Resampling.BICUBIC),
    dtype=np.float32,
) / 255.0
rng_g = np.random.default_rng(20261208)
grain = rng_g.normal(0.0, 0.032, (2048, 2048)).astype(np.float32)
base_2k = np.clip(base_2k * (1.0 + grain[:, :, None]), 0.0, 1.0)
tex_path = DATA_DIR / "jiudianxia_v3_terrain_2048.jpg"
Image.fromarray((base_2k * 255.0).astype(np.uint8)).save(tex_path, quality=91)
print("Saved v3 2048x2048 macro terrain albedo:", tex_path)

# ==============================================================================
# 7. REFRESH 512x512 REAL WATER DEPTH / SHORELINE / CANYON SUN MAP AGAINST ERODED V3 DEM
# ==============================================================================
water_open5 = res_mask5 & (Y5 < -23.0)
dist_shore_dam5 = gaussian_filter(distance_transform_edt(water_open5) * STEP_5M, sigma=1.1)
water_depth5 = gaussian_filter(np.where(Y5 < 120.0, np.maximum(0.0, POOL_LOCAL - z_eroded5), np.maximum(0.0, river_z5 - z_eroded5)), sigma=1.2)

sun_dx, sun_dy, sun_tan = 0.55, 0.68, 0.88
shadow_occ = np.zeros_like(z_eroded5)
for step_m in (20, 40, 70, 110, 160, 220, 300, 400, 520):
    z_hit = sample_5m(z_eroded5, X5 + sun_dx * step_m, Y5 + sun_dy * step_m)
    occ = smoothstep(-8.0, 26.0, z_hit - (z_eroded5 + sun_tan * step_m))
    shadow_occ = np.maximum(shadow_occ, occ)
sun_vis5 = 1.0 - gaussian_filter(shadow_occ, sigma=2.2) * 0.78

water_rgb = np.stack([
    np.clip(water_depth5[::-1, :] / 36.0, 0.0, 1.0),
    np.clip(dist_shore_dam5[::-1, :] / 55.0, 0.0, 1.0),
    np.clip(sun_vis5[::-1, :], 0.0, 1.0),
], axis=-1)
water_data_path = PUBLIC_TERRAIN / "jiudianxia-dem-v3-water-data.png"
Image.fromarray((water_rgb * 255.0).clip(0, 255).astype(np.uint8)).resize((512, 512), Image.Resampling.BILINEAR).save(water_data_path, optimize=True)
print(f"Saved v3 512x512 water-data map: {water_data_path} ({water_data_path.stat().st_size / 1024:.1f} KB)")

# ==============================================================================
# 8. SAMPLE 10,000 LUSH ALPINE FOLIAGE CLUSTERS (PACKED BINARY Int16 -> ~120 KB!)
#    Concentrates lushly in concave gullies & Sentinel-2 vegetated slopes,
#    leaving sharp convex limestone ridges & drawdown rock bands cleanly exposed!
# ==============================================================================
rng_f = np.random.default_rng(20261209)
exg_direct = exg5[::-1, :]
s2_col_direct = rgb_norm[::-1, :, :]

# Build vectorized candidate probability field on 5m grid!
in_bounds = (np.abs(X5) < 1420.0) & (np.abs(Y5) < 1420.0)
not_water = ~res_mask5
above_dd = np.where(Y5 < 8.0, z_eroded5 > POOL_LOCAL + 11.8, z_eroded5 > river_z5 + 13.5)
not_sheer_cliff = slope_e < 1.12
not_sharp_ridge = curvature < 0.57  # Keep jagged convex limestone ridges naked & rocky!
not_civil = prot < 0.35

# Higher density in concave gullies & near-mid canyon slopes (within 1050m of dam) so visual canopy is super lush!
dist_dam = np.hypot(X5, Y5)
near_boost = np.where(dist_dam < 680.0, 1.65, np.where(dist_dam < 1050.0, 0.95, 0.45))
gully_boost = np.clip(1.35 - (curvature - 0.38) * 2.2, 0.45, 1.65)
veg_weight = smoothstep(0.005, 0.11, exg_direct) * 0.78 + 0.22

elig = in_bounds & not_water & above_dd & not_sheer_cliff & not_sharp_ridge & not_civil
prob_map = np.where(elig, near_boost * gully_boost * veg_weight * (1.0 - smoothstep(0.75, 1.12, slope_e)), 0.0)

flat_p = prob_map.ravel()
total_p = float(flat_p.sum())
N_TREES = 10000
chosen = rng_f.choice(flat_p.size, size=N_TREES, replace=True, p=flat_p / total_p)
cy_idx, cx_idx = np.divmod(chosen, N5)

# Sub-cell jitter + exact re-sample on 5m eroded terrain
jx = tx5[cx_idx] + rng_f.uniform(-3.6, 3.6, N_TREES)
jy = ty5[cy_idx] + rng_f.uniform(-3.6, 3.6, N_TREES)
jz = sample_5m(z_eroded5, jx, jy)
j_slope = sample_5m(slope_e, jx, jy)
j_curv = sample_5m(curvature, jx, jy)
# Larger conifers/tall shrubs in sheltered gullies, compact low mountain scrub on upper slopes
j_scale = rng_f.uniform(0.72, 1.55, N_TREES) * np.where(j_curv < 0.48, 1.18, 0.92) * np.where(j_slope > 0.75, 0.80, 1.04)

# Inherit real Sentinel-2 hillside green color tint (clamped to authentic alpine spruce/olive palette!)
s2_r_t = sample_5m(s2_col_direct[:, :, 0], jx, jy)
s2_g_t = sample_5m(s2_col_direct[:, :, 1], jx, jy)
tone_var = rng_f.uniform(-0.08, 0.08, N_TREES)
col_r = np.clip(0.16 + s2_r_t * 0.24 + tone_var, 0.09, 0.36)
col_g = np.clip(0.28 + s2_g_t * 0.32 + tone_var, 0.18, 0.54)
col_b = np.clip(0.11 + s2_r_t * 0.14 + tone_var * 0.5, 0.07, 0.24)

# Pack into ultra-compact little-endian Int16 binary: 6 x Int16 = 12 bytes/tree (120 KB total!)
# [x_dm, y_dm, z_dm, scale_cm, rgb565_like_r_g_packed, rot_and_b_packed] -> cleaner: 7 x Int16 = 14 bytes (140 KB)!
# [x*10, y*10, z*10, scale*100, r*255, g*255, b*255]
fol_packed = np.empty((N_TREES, 7), dtype=np.int16)
fol_packed[:, 0] = np.round(jx * 10.0).astype(np.int16)
fol_packed[:, 1] = np.round(jy * 10.0).astype(np.int16)
fol_packed[:, 2] = np.round(jz * 10.0).astype(np.int16)
fol_packed[:, 3] = np.round(j_scale * 100.0).astype(np.int16)
fol_packed[:, 4] = np.round(col_r * 255.0).astype(np.int16)
fol_packed[:, 5] = np.round(col_g * 255.0).astype(np.int16)
fol_packed[:, 6] = np.round(col_b * 255.0).astype(np.int16)

fol_bin_path = PUBLIC_TERRAIN / "jiudianxia-dem-v3-foliage.bin"
fol_packed.tofile(fol_bin_path)
print(f"Saved {N_TREES} Sentinel-2-tinted alpine foliage instances: {fol_bin_path} ({fol_bin_path.stat().st_size / 1024:.1f} KB)")

# Save full 5m eroded terrain dataset for Blender v3 build
np.savez_compressed(
    DATA_DIR / "jiudianxia_v3_mesh_inputs.npz",
    tx=tx5,
    ty=ty5,
    z_eroded=z_eroded5,
    z_base=z_base5,
    slope=slope_e,
    curvature=curvature,
    prot=prot,
    res_mask=res_mask5,
    rt_y=rt_y,
    rt_x=rt_x,
    rt_z=rt_z_smooth - DATUM_Z,
)

spec = {
    "version": 3,
    "site_id": "jiudianxia",
    "name": "九甸峡水利枢纽",
    "crs": "EPSG:32648",
    "vertical_datum": "EGM2008",
    "origin_utm": {"easting": CREST_E, "northing": CREST_N, "datum_z_egm2008_m": DATUM_Z},
    "origin_wgs84": {"lon": 103.83275, "lat": 34.92403},
    "downstream_azimuth_deg": 0.61,
    "domain_half_extent_m": HALF_M,
    "grid_step_m": STEP_5M,
    "foliage_count": N_TREES,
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
    "sources": [
        "FABDEM v1-2 Bare-Earth DTM (University of Bristol, N34E103) + 5m procedural alpine gully/strata micro-geomorphology",
        "Copernicus GLO-30 DSM (EU/ESA/DLR/Airbus, N34_00_E103_00)",
        "Copernicus Sentinel-2 L2A 10m (S2A_48SUD_20260813_0_L2A, cloud 0.002%)",
        "Poly Haven CC0 1.0 PBR texture sets (rock_face, rocky_terrain, aerial_grass_rock: Diffuse + Normal GL + AO + Roughness + Height)",
    ],
}
(OUT_DIR / "jiudianxia_v3_anchor_spec.json").write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("Saved v3 anchor spec:", OUT_DIR / "jiudianxia_v3_anchor_spec.json")
