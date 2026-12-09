"""获取并裁剪海甸峡水电站开放许可遥感与高程数据：
- Copernicus GLO-30 DSM (N35_00_E103_00)
- FABDEM v1-2 裸地 DTM (N35E103)
- 夏季无云 Sentinel-2 L2A 10m（含 visual/red/green/blue/nir，用于精确 10m NDWI 水体掩膜）
- OSM Overpass 水系/大坝/厂房矢量交叉核验

原始 GeoTIFF 与缓存统一存放于 data/haidianxia/raw/（Git 忽略），
不改动 data/dam-refs/haidianxia_ref/ 与原始 zip 包。
"""

from __future__ import annotations

import hashlib
import json
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
import requests
from pyproj import Transformer
from rasterio.windows import from_bounds

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
RAW_DIR = REPO_ROOT / "data/haidianxia/raw"
REPORT_DIR = REPO_ROOT / "reports/haidianxia-dem-dam-v1"
RAW_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)

# 初定中心位于海甸峡大坝与锁林厂房之间偏向大坝（大坝约 103.7601°E, 35.0978°N；锁林厂房约 103.7679°E, 35.1063°N）
CENTER_LON = 103.7620
CENTER_LAT = 35.1000
HALF_EXTENT_M = 2400.0  # 4.8 km x 4.8 km，完整涵盖大坝、上游海甸村库湾、下游锁林村河湾及厂房

to_utm = Transformer.from_crs("EPSG:4326", "EPSG:32648", always_xy=True)
to_wgs = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
cx, cy = to_utm.transform(CENTER_LON, CENTER_LAT)
cx = round(cx / 10.0) * 10.0
cy = round(cy / 10.0) * 10.0
MIN_X, MAX_X = cx - HALF_EXTENT_M, cx + HALF_EXTENT_M
MIN_Y, MAX_Y = cy - HALF_EXTENT_M, cy + HALF_EXTENT_M

w_lon, s_lat = to_wgs.transform(MIN_X - 300, MIN_Y - 300)
e_lon, n_lat = to_wgs.transform(MAX_X + 300, MAX_Y + 300)
print(f"[海甸峡] UTM 48N 中心: ({cx:.1f}, {cy:.1f}), 窗口: [{MIN_X:.0f}, {MIN_Y:.0f}, {MAX_X:.0f}, {MAX_Y:.0f}]")
print(f"[海甸峡] WGS84 缓冲范围: [{w_lon:.5f}, {s_lat:.5f}, {e_lon:.5f}, {n_lat:.5f}]")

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
    """通过 /vsicurl/ 仅拉取海甸峡局部窗口，避免下载整幅原始瓦片。"""
    with rasterio.Env(**GDAL_ENV):
        with rasterio.open(f"/vsicurl/{url}") as src:
            print(f"  打开远程 COG: {src.crs}, {src.width}x{src.height}, res={src.res}")
            if str(src.crs) == "EPSG:4326":
                win = from_bounds(
                    w_lon - pad_deg, s_lat - pad_deg, e_lon + pad_deg, n_lat + pad_deg,
                    transform=src.transform,
                )
            elif str(src.crs) == "EPSG:32648":
                win = from_bounds(MIN_X, MIN_Y, MAX_X, MAX_Y, transform=src.transform)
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
                f"  已保存 {out_path.name}: {data.shape}, dtype={data.dtype}, "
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


provenance: dict = {
    "site_id": "haidianxia",
    "name": "海甸峡水电站",
    "utm_crs": "EPSG:32648",
    "utm_bounds": [MIN_X, MIN_Y, MAX_X, MAX_Y],
    "utm_center": [cx, cy],
    "sources": {},
}

# 1. Copernicus GLO-30 DSM (N35_00_E103_00)
cop_url = "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N35_00_E103_00_DEM/Copernicus_DSM_COG_10_N35_00_E103_00_DEM.tif"
print("1) 裁剪 Copernicus GLO-30 DSM (N35_00_E103_00)...")
provenance["sources"]["copernicus_glo30"] = {
    **clip_remote_cog_to_local(cop_url, RAW_DIR / "haidianxia_copernicus_glo30.tif"),
    "license": "Copernicus WorldDEM-30 (EU / ESA / DLR / Airbus)",
    "vertical_datum": "EGM2008",
}

# 2. FABDEM v1-2 Bare-Earth DTM (N35E103)
print("2) 裁剪 FABDEM v1-2 裸地 DTM (N35E103)...")
fab_url = "https://huggingface.co/buckets/links-ads/fabdem/resolve/tiles/N30E100-N40E110_FABDEM_V1-2/N35E103_FABDEM_V1-2.tif"
provenance["sources"]["fabdem_v12"] = {
    **clip_remote_cog_to_local(fab_url, RAW_DIR / "haidianxia_fabdem_v12.tif"),
    "license": "CC BY-NC-SA 4.0 / University of Bristol FABDEM V1-2 (research/non-commercial local evaluation)",
    "vertical_datum": "EGM2008",
}

# 3. 夏季无云 Sentinel-2 L2A 10m（优先 7–9 月无云无雪植被茂盛期）
print("3) 检索夏季无云 Sentinel-2 L2A 10m 影像...")
stac_resp = requests.post(
    "https://earth-search.aws.element84.com/v1/search",
    json={
        "collections": ["sentinel-2-l2a"],
        "bbox": [w_lon, s_lat, e_lon, n_lat],
        "datetime": "2024-06-01T00:00:00Z/2026-10-31T23:59:59Z",
        "query": {"eo:cloud_cover": {"lt": 4}},
        "limit": 25,
    },
    timeout=30,
)
stac_resp.raise_for_status()
features = stac_resp.json().get("features", [])


def scene_score(feat: dict) -> tuple[float, float]:
    dt = feat["properties"]["datetime"]
    month = int(dt[5:7])
    cloud = float(feat["properties"].get("eo:cloud_cover", 100.0))
    month_penalty = {7: 0.0, 8: 0.0, 9: 0.5, 6: 1.0, 10: 2.0}.get(month, 5.0)
    return (month_penalty, cloud)


features.sort(key=scene_score)
chosen = features[0]
print(f"  选中 Sentinel-2 景: {chosen['id']} ({chosen['properties']['datetime']}, cloud={chosen['properties']['eo:cloud_cover']}%)")
s2_meta = {
    "id": chosen["id"],
    "datetime": chosen["properties"]["datetime"],
    "cloud_cover": chosen["properties"]["eo:cloud_cover"],
    "license": "Copernicus Sentinel-2 L2A Open Data (EU / ESA)",
    "assets": {},
}
for asset_key in ("visual", "red", "green", "blue", "nir"):
    href = chosen["assets"][asset_key]["href"]
    s2_meta["assets"][asset_key] = clip_remote_cog_to_local(href, RAW_DIR / f"haidianxia_s2_{asset_key}.tif")
provenance["sources"]["sentinel2_l2a"] = s2_meta

# 4. OSM Overpass 矢量交叉核验
print("4) 查询 OSM 矢量交叉核验...")
osm_q = f"""[out:json][timeout:25];
(
  way["waterway"="dam"]({s_lat},{w_lon},{n_lat},{e_lon});
  node["waterway"="dam"]({s_lat},{w_lon},{n_lat},{e_lon});
  way["natural"="water"]({s_lat},{w_lon},{n_lat},{e_lon});
  relation["natural"="water"]({s_lat},{w_lon},{n_lat},{e_lon});
  way["waterway"~"river|stream|canal|spillway"]({s_lat},{w_lon},{n_lat},{e_lon});
  way["power"]({s_lat},{w_lon},{n_lat},{e_lon});
  way["highway"]({s_lat},{w_lon},{n_lat},{e_lon});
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
            (RAW_DIR / "haidianxia_osm.json").write_text(r.text, encoding="utf-8")
            els = r.json().get("elements", [])
            print(f"  OSM 成功 ({endpoint}): {len(els)} 条要素")
            provenance["sources"]["osm"] = {"endpoint": endpoint, "elements": len(els), "license": "ODbL 1.0"}
            osm_ok = True
            break
        else:
            print(f"  OSM 镜像 {endpoint} 返回 {r.status_code}")
    except Exception as exc:
        print(f"  OSM 镜像 {endpoint} 异常: {exc}")
if not osm_ok:
    provenance["sources"]["osm"] = {"status": "UNAVAILABLE"}

# 记录本地资料包中的 2026-10-30 对照影像与 GLO-30 DSM 留痕
provenance["local_reference_pack"] = {
    "s2_oct_2026": "data/dam-refs/haidianxia_ref/02_遥感与地形/Haidianxia_S2C_20261030_RGB_10m.tif",
    "glo30_dsm": "data/dam-refs/haidianxia_ref/02_遥感与地形/HD_Copernicus_GLO30_DSM.tif",
    "meta_extracted": "data/haidianxia/meta/",
    "zip_dedup_note": "除 03_来源与元数据 下 3 个文件外，压缩包内其余 20 个现场照/卫星截图/TIF 与 data/dam-refs/haidianxia_ref/ SHA-256 完全一致。",
}

(REPORT_DIR / "provenance.json").write_text(json.dumps(provenance, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("[完成] 来源清单已写入:", REPORT_DIR / "provenance.json")
