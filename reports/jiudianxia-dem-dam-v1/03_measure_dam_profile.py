"""Measure exact Jiudianxia dam crest line, reservoir elevation, downstream river elevation,
and canyon wall cross-sections from aligned 10m Sentinel-2 + FABDEM v1-2."""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
from pyproj import Transformer

OUT_DIR = Path(r"D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1")
DATA_DIR = OUT_DIR / "data_local"

d = np.load(DATA_DIR / "jiudianxia_aligned_10m.npz")
fabdem = d["fabdem"]
glo30 = d["glo30"]
ndwi = d["ndwi"]
s2_rgb = d["s2_rgb"]
left, bottom, right, top = d["bounds"]
H, W = fabdem.shape

# Pixel center coordinates
xs = left + (np.arange(W) + 0.5) * 10.0
ys = top - (np.arange(H) + 0.5) * 10.0

# 1. Measure flat reservoir elevation in the wide southern basin (rows 280..420, NDWI > 0.2)
south_water = (ndwi > 0.2) & (np.arange(H)[:, None] >= 280) & (np.arange(H)[:, None] <= 420)
res_fab = fabdem[south_water]
res_glo = glo30[south_water]
print(f"Wide southern reservoir water pixels: {south_water.sum()}")
print(f"  FABDEM reservoir water: p10={np.percentile(res_fab,10):.2f}, med={np.median(res_fab):.2f}, p90={np.percentile(res_fab,90):.2f} m")
print(f"  GLO-30 reservoir water: p10={np.percentile(res_glo,10):.2f}, med={np.median(res_glo):.2f}, p90={np.percentile(res_glo,90):.2f} m")

# 2. Measure exact northern edge of upstream reservoir water (dam upstream waterline)
# Search rows 200..225, cols 200..235
print("\n=== Fine 10m grid around dam crest (rows 204..220, cols 202..234) ===")
# Print NDWI > 0.05 mask and brightness for each row
bright = s2_rgb.mean(axis=0)
water_edge_points = []
for r in range(204, 220):
    line = []
    for c in range(202, 234):
        if ndwi[r, c] > 0.05:
            line.append("~")
        elif bright[r, c] > 165:
            line.append("#")
        elif bright[r, c] > 110:
            line.append("+")
        else:
            line.append(".")
    print(f"r={r:3d} N={ys[r]:.0f}: {''.join(line)}")

# Find first water row for each column across the gorge (cols 208..227)
for c in range(207, 228):
    w_rows = np.flatnonzero(ndwi[205:225, c] > 0.05) + 205
    if len(w_rows) > 0:
        r_first = int(w_rows[0])
        water_edge_points.append((float(xs[c]), float(ys[r_first]), r_first, c))

pts = np.array([(p[0], p[1]) for p in water_edge_points])
# Fit line N = a * E + b to the straight central portion (middle columns)
mid_pts = pts[2:-2]
slope, intercept = np.polyfit(mid_pts[:, 0], mid_pts[:, 1], 1)
crest_angle_from_east_deg = float(np.degrees(np.arctan(slope)))
# Downstream is perpendicular to crest pointing North:
# Crest unit vector (left->right = west->east): (cos a, sin a)
# Downstream normal (+90 deg CCW from east = north): (-sin a, cos a)
# Azimuth clockwise from North = -a
downstream_azimuth_deg = (-crest_angle_from_east_deg) % 360.0
edge_e_center = float(mid_pts[:, 0].mean())
edge_n_center = float(slope * edge_e_center + intercept)
print(f"\nUpstream water-edge fit across {len(mid_pts)} cols (E={mid_pts[:,0].min():.0f}..{mid_pts[:,0].max():.0f}):")
print(f"  Center on water edge: E={edge_e_center:.1f}, N={edge_n_center:.1f}")
print(f"  Crest angle CCW from East: {crest_angle_from_east_deg:.2f} deg -> Downstream azimuth CW from North: {downstream_azimuth_deg:.2f} deg")

# 3. Inspect downstream river valley floor elevation north of the dam (rows 50..195)
print("\n=== Downstream Taohe valley floor elevation (FABDEM min within gorge corridor) ===")
for r in range(195, 45, -15):
    # Gorge drifts slightly east going north (Panel 4)
    c_lo = max(0, 195 + int((195 - r) * 0.25))
    c_hi = min(W, 255 + int((195 - r) * 0.45))
    sub = fabdem[r, c_lo:c_hi]
    mc = c_lo + int(np.argmin(sub))
    print(f"  r={r:3d} N={ys[r]:.0f}: min_FABDEM={sub.min():.1f}m @ E={xs[mc]:.0f} (NDWI={ndwi[r,mc]:.2f})")

# 4. Cross-section of FABDEM right along the dam crest (N ≈ edge_n_center + 18m)
# In a 1:1.4 upstream concrete face, from normal pool (2202m) to crest (2206.5m) is 4.5*1.4 = 6.3m;
# if S2 Aug-13 pool is around ~2190-2200m, crest centerline is ~15-25m north of water edge!
crest_n = edge_n_center + 20.0
crest_e = edge_e_center
r_crest = int(round((top - crest_n) / 10.0))
print(f"\n=== Canyon cross-section at dam crest (r={r_crest}, N={ys[r_crest]:.0f}, center E={crest_e:.0f}) ===")
for de in range(-300, 320, 20):
    e_val = crest_e + de
    c_idx = int(round((e_val - left) / 10.0))
    print(f"  dE={de:+4d}m (E={e_val:.0f}): FABDEM={fabdem[r_crest, c_idx]:7.1f}m  GLO30={glo30[r_crest, c_idx]:7.1f}m  bright={bright[r_crest, c_idx]:5.1f}")

# Convert dam crest center back to WGS84
to_wgs = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
dam_lon, dam_lat = to_wgs.transform(crest_e, crest_n)
print(f"\nMeasured Dam Crest Center (WGS84): lon={dam_lon:.6f}, lat={dam_lat:.6f}")

# Check exact downstream toe row (where bright rockfill meets valley floor ~160-180m north of crest)
print("\n=== Longitudinal profile along dam centerline (E = crest_e, N from -120m upstream to +320m downstream) ===")
c_center = int(round((crest_e - left) / 10.0))
for dn in range(-120, 340, 20):
    n_val = crest_n + dn
    r_idx = int(round((top - n_val) / 10.0))
    print(f"  dN={dn:+4d}m (N={n_val:.0f}): FABDEM={fabdem[r_idx, c_center]:7.1f}m  GLO30={glo30[r_idx, c_center]:7.1f}m  NDWI={ndwi[r_idx, c_center]:+.2f}  bright={bright[r_idx, c_center]:5.1f}")
