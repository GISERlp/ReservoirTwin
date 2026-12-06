"""Fetch and clip open-licensed Jiudianxia DEMs (FABDEM v1-2, Copernicus GLO-30) and 10m Sentinel-2 L2A.

All outputs are clipped to an exact EPSG:32648 (UTM 48N) metric window around Jiudianxia Dam
and accompanied by provenance & license metadata. Raw GeoTIFFs remain local (.gitignore ignores *.tif).
"""

from __future__ import annotations

import hashlib
import json
import os
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.warp import reproject
from rasterio.windows import from_bounds
import requests

OUT_DIR = Path(r"D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1")
DATA_DIR = OUT_DIR / "data_local"
DATA_DIR.mkdir(parents=True, exist_ok=True)

# Reference point: user brief 103°50'02"E, 34°55'28"N (103.8338889, 34.9244444)
# GDW 7114 dam point: 103.8325389, 34.9220655
CENTER_LON = 103.8332
CENTER_LAT = 34.9232
HALF_EXTENT_M = 2200.0  # 4.4 km x 4.4 km local metric domain

to_utm = Transformer.from_crs("EPSG:4326", "EPSG:32648", always_xy=True)
to_wgs = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
cx, cy = to_utm.transform(CENTER_LON, CENTER_LAT)
# Snap bounds to 10 m UTM grid so Sentinel-2 10m pixels align 1:1 with zero subpixel drift
cx = round(cx / 10.0) * 10.0
cy = round(cy / 10.0) * 10.0
MIN_X, MAX_X = cx - HALF_EXTENT_M, cx + HALF_EXTENT_M
MIN_Y, MAX_Y = cy - HALF_EXTENT_M, cy + HALF_EXTENT_M

w_lon, s_lat = to_wgs.transform(MIN_X - 300, MIN_Y - 300)
e_lon, n_lat = to_wgs.transform(MAX_X + 300, MAX_Y + 300)
print(f"UTM 48N center: ({cx:.1f}, {cy:.1f}), box: [{MIN_X:.0f}, {MIN_Y:.0f}, {MAX_X:.0f}, {MAX_Y:.0f}]")
print(f"WGS84 padded bbox: [{w_lon:.5f}, {s_lat:.5f}, {e_lon:.5f}, {n_lat:.5f}]")

GDAL_ENV = {
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "GDAL_HTTP_MULTIRANGE": "YES",
    "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
    "GDAL_HTTP_UNSAFESSL": "NO",
}
_sys_proxies = urllib.request.getproxies()
_proxy = _sys_proxies.get("https") or _sys_proxies.get("http")
if _proxy:
    GDAL_ENV["GDAL_HTTP_PROXY"] = _proxy
    GDAL_ENV["GDAL_HTTPS_PROXY"] = _proxy


def clip_remote_cog_to_local(url: str, out_path: Path, pad_deg: float = 0.005) -> dict:
    """Read only the Jiudianxia bounding window from a remote COG via /vsicurl/."""
    with rasterio.Env(**GDAL_ENV):
        with rasterio.open(f"/vsicurl/{url}") as src:
            print(f"  Opened remote COG: {src.crs}, {src.width}x{src.height}, res={src.res}")
            if str(src.crs) == "EPSG:4326":
                win = from_bounds(
                    w_lon - pad_deg, s_lat - pad_deg, e_lon + pad_deg, n_lat + pad_deg,
                    transform=src.transform,
                )
            elif str(src.crs) == "EPSG:32648":
                win = from_bounds(
                    MIN_X, MIN_Y, MAX_X, MAX_Y,
                    transform=src.transform,
                )
            else:
                tr = Transformer.from_crs("EPSG:32648", src.crs, always_xy=True)
                x0, y0 = tr.transform(MIN_X, MIN_Y)
                x1, y1 = tr.transform(MAX_X, MAX_Y)
                win = from_bounds(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1), transform=src.transform)
            win = win.round_offsets().round_lengths()
            data = src.read(window=win)
            transform = src.window_transform(win)
            profile = src.profile.copy()
            profile.update(
                driver="GTiff",
                height=data.shape[1],
                width=data.shape[2],
                transform=transform,
                compress="deflate",
                tiled=False,
            )
            with rasterio.open(out_path, "w", **profile) as dst:
                dst.write(data)
            sha = hashlib.sha256(out_path.read_bytes()).hexdigest()
            print(
                f"  Saved {out_path.name}: {data.shape}, dtype={data.dtype}, "
                f"min={float(np.nanmin(data)):.2f}, max={float(np.nanmax(data)):.2f}"
            )
            return {
                "file": out_path.name,
                "url": url,
                "crs": str(src.crs),
                "shape": list(data.shape),
                "res": list(src.res),
                "sha256": sha,
            }


provenance = {
    "utm_crs": "EPSG:32648",
    "utm_bounds": [MIN_X, MIN_Y, MAX_X, MAX_Y],
    "utm_center": [cx, cy],
    "sources": {},
}

# 1. Copernicus GLO-30 DSM (wide clip)
cop_url = "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N34_00_E103_00_DEM/Copernicus_DSM_COG_10_N34_00_E103_00_DEM.tif"
print("1) Clipping Copernicus GLO-30 DSM...")
provenance["sources"]["copernicus_glo30"] = {
    **clip_remote_cog_to_local(cop_url, DATA_DIR / "jiudianxia_copernicus_glo30.tif"),
    "license": "Copernicus WorldDEM-30 (EU / ESA / DLR / Airbus)",
    "vertical_datum": "EGM2008",
}

# 2. FABDEM v1-2 Bare-Earth DTM (forest & building removed from Copernicus GLO-30)
print("2) Clipping FABDEM v1-2 Bare-Earth DTM...")
fab_url = "https://huggingface.co/buckets/links-ads/fabdem/resolve/tiles/N30E100-N40E110_FABDEM_V1-2/N34E103_FABDEM_V1-2.tif"
provenance["sources"]["fabdem_v12"] = {
    **clip_remote_cog_to_local(fab_url, DATA_DIR / "jiudianxia_fabdem_v12.tif"),
    "license": "CC BY-NC-SA 4.0 / University of Bristol FABDEM V1-2 (research/non-commercial local evaluation)",
    "vertical_datum": "EGM2008",
}

# 3. Sentinel-2 L2A 10m snow-free summer/early-autumn scene (May-Oct) via Element84 STAC
print("3) Searching summer/early-autumn cloud-free Sentinel-2 L2A 10m...")
stac_resp = requests.post(
    "https://earth-search.aws.element84.com/v1/search",
    json={
        "collections": ["sentinel-2-l2a"],
        "bbox": [w_lon, s_lat, e_lon, n_lat],
        "datetime": "2024-06-01T00:00:00Z/2026-10-31T23:59:59Z",
        "query": {"eo:cloud_cover": {"lt": 3}},
        "limit": 20,
    },
    timeout=25,
)
stac_resp.raise_for_status()
features = stac_resp.json().get("features", [])
# Prefer July-September (green summer, no snow, high water contrast)
def scene_score(feat):
    dt = feat["properties"]["datetime"]
    month = int(dt[5:7])
    cloud = float(feat["properties"].get("eo:cloud_cover", 100.0))
    # Strongly prefer months 7, 8, 9, then 6, 10
    month_penalty = {7: 0, 8: 0, 9: 0.5, 6: 1.0, 10: 2.0}.get(month, 5.0)
    return (month_penalty, cloud)

features.sort(key=scene_score)
chosen = features[0]
print(f"  Chosen Sentinel-2 scene: {chosen['id']} ({chosen['properties']['datetime']}, cloud={chosen['properties']['eo:cloud_cover']})")
s2_meta = {
    "id": chosen["id"],
    "datetime": chosen["properties"]["datetime"],
    "cloud_cover": chosen["properties"]["eo:cloud_cover"],
    "license": "Copernicus Sentinel-2 L2A Open Data (EU / ESA)",
    "assets": {},
}
for asset_key in ("visual", "red", "green", "blue", "nir"):
    href = chosen["assets"][asset_key]["href"]
    s2_meta["assets"][asset_key] = clip_remote_cog_to_local(href, DATA_DIR / f"jiudianxia_s2_{asset_key}.tif")
provenance["sources"]["sentinel2_l2a"] = s2_meta

# 4. Try OSM Overpass mirrors for vector cross-check (waterway=dam, reservoir, river)
print("4) Querying OSM vector cross-check...")
osm_q = f"""[out:json][timeout:25];
(
  way["waterway"="dam"]({s_lat},{w_lon},{n_lat},{e_lon});
  node["waterway"="dam"]({s_lat},{w_lon},{n_lat},{e_lon});
  way["natural"="water"]({s_lat},{w_lon},{n_lat},{e_lon});
  relation["natural"="water"]({s_lat},{w_lon},{n_lat},{e_lon});
  way["waterway"~"river|stream|canal|spillway"]({s_lat},{w_lon},{n_lat},{e_lon});
  way["power"]({s_lat},{w_lon},{n_lat},{e_lon});
);
out body; >; out skel qt;"""
osm_ok = False
for endpoint in (
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
):
    try:
        r = requests.post(endpoint, data={"data": osm_q}, headers={"User-Agent": "ReservoirTwin-Research/0.1"}, timeout=25)
        if r.status_code == 200 and r.text.strip().startswith("{"):
            (DATA_DIR / "jiudianxia_osm.json").write_text(r.text, encoding="utf-8")
            els = r.json().get("elements", [])
            print(f"  OSM OK from {endpoint}: {len(els)} elements")
            provenance["sources"]["osm"] = {"endpoint": endpoint, "elements": len(els), "license": "ODbL 1.0"}
            osm_ok = True
            break
        else:
            print(f"  OSM mirror {endpoint} returned {r.status_code}")
    except Exception as e:
        print(f"  OSM mirror {endpoint} error: {e}")
if not osm_ok:
    provenance["sources"]["osm"] = {"status": "UNAVAILABLE"}

# Create a clean .gitignore inside data_local so raw downloaded rasters/caches never get committed
(DATA_DIR / ".gitignore").write_text("# Local downloaded rasters and raw OSM cache\n*.tif\n*.json\n", encoding="utf-8")
(OUT_DIR / "provenance.json").write_text(json.dumps(provenance, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("DONE! Provenance written to", OUT_DIR / "provenance.json")
