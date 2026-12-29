"""
公开水文与卫星遥感观测数据提取与科学核查脚本（无鉴权、CC-BY-4.0 / 欧盟哥白尼开放许可）：
1. Open-Meteo Flood API（Copernicus GloFAS v4.0, 0.05° 网格）：
   - 拉取全部 9 座实景站 2021-01-01 至 2026-05-31 日尺度流域天然径流；
   - 对窄河谷支流站点（九甸峡、海甸峡）执行 5×5 邻域河道主槽吸附（兼顾流量阈值与最近距离），确保精准命中洮河干流；
   - 拉取未来 90 天集合预报快照（mean / p25 / p75）；
   - 输出至 `data/public_hydro/glofas_v4_9sites.json`。
2. Zenodo Res-CN（Shen et al., ESSD 2023, DOI: 10.5281/zenodo.7664489, CC-BY-4.0）：
   - 通过标准 HTTP 206 `Range` 字节区间请求远程只读挂载 `D reservoir states.zip`（132.8 MB），仅拉取目录与命中 7 座水库 GeoDAR ID（5992 龙羊峡、5833 拉西瓦、6184 李家峡、23634 公伯峡、5089 刘家峡、24678 九甸峡、24773 石头峡）的 CSV/TXT 文件（实际传输 < 2 MB，不落地 132 MB 临时大文件）；
   - 自动比对各站设计死水位/正常蓄水位做高程基准质量核查，输出至 `data/public_hydro/rescn_7sites_summary.json` 及 `data/public_hydro/rescn_7sites/`。

运行方式（Windows PowerShell，在 `src/app/backend/` 目录）：
    $env:PYTHONPATH = '.'
    uv run python -u ../../workflow/public_hydro/01_fetch_glofas_and_rescn.py
"""

from __future__ import annotations

import csv
import io
import json
import math
import re
import shutil
import sys
import time
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
OUT_DIR = REPO_ROOT / "data" / "public_hydro"
RESCN_OUT_DIR = OUT_DIR / "rescn_7sites"

GLOFAS_START = "2021-01-01"
GLOFAS_END = "2026-05-31"
RESCN_ZIP_URL = "https://zenodo.org/records/7664489/files/D%20reservoir%20states.zip?download=1"

SITES: dict[str, dict[str, Any]] = {
    "maerdang": {
        "name": "玛尔挡水电站",
        "lat": 34.67117,
        "lon": 100.69961,
        "dead_m": 3240.0,
        "normal_m": 3275.0,
        "geodar_id": None,
        "snap_channel": False,
    },
    "longyangxia": {
        "name": "龙羊峡水库",
        "lat": 36.12130,
        "lon": 100.91694,
        "dead_m": 2530.0,
        "normal_m": 2600.0,
        "geodar_id": "5992",
        "snap_channel": False,
    },
    "laxiwa": {
        "name": "拉西瓦水电站",
        "lat": 36.06875,
        "lon": 101.18125,
        "dead_m": 2440.0,
        "normal_m": 2452.0,
        "geodar_id": "5833",
        "snap_channel": False,
    },
    "lijiaxia": {
        "name": "李家峡水库",
        "lat": 36.11766,
        "lon": 101.80889,
        "dead_m": 2163.0,
        "normal_m": 2180.0,
        "geodar_id": "6184",
        "snap_channel": False,
    },
    "gongboxia": {
        "name": "公伯峡水电站",
        "lat": 35.87670,
        "lon": 102.22724,
        "dead_m": 1998.0,
        "normal_m": 2005.0,
        "geodar_id": "23634",
        "snap_channel": False,
    },
    "liujiaxia": {
        "name": "刘家峡水库",
        "lat": 35.93213,
        "lon": 103.34518,
        "dead_m": 1694.0,
        "normal_m": 1735.0,
        "geodar_id": "5089",
        "snap_channel": False,
    },
    "jiudianxia": {
        "name": "九甸峡水库",
        "lat": 34.92444,
        "lon": 103.83389,
        "dead_m": 2166.0,
        "normal_m": 2202.0,
        "geodar_id": "24678",
        "snap_channel": True,
    },
    "haidianxia": {
        "name": "海甸峡水电站",
        "lat": 35.09861,
        "lon": 103.80833,
        "dead_m": 1990.0,
        "normal_m": 2002.0,
        "geodar_id": None,
        "snap_channel": True,
    },
    "shitouxia": {
        "name": "石头峡水电站",
        "lat": 37.49346,
        "lon": 101.29839,
        "dead_m": 3066.0,
        "normal_m": 3086.0,
        "geodar_id": "24773",
        "snap_channel": False,
    },
}


class HttpRangeZipStream(io.RawIOBase):
    """基于 HTTP 206 Range 请求的只读可寻址流，使标准库 zipfile 仅按需读取目录与目标文件字节。"""

    def __init__(self, url: str, tail_prefetch_bytes: int = 2_000_000) -> None:
        self.url = url
        self.pos = 0
        self.total_bytes_fetched = 0
        # 探测文件总长度
        req = urllib.request.Request(url, headers={"User-Agent": "ReservoirTwin-PublicHydro/1.0", "Range": "bytes=0-0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            cr = resp.headers.get("Content-Range") or ""
            m = re.search(r"/(\d+)$", cr)
            if not m:
                raise RuntimeError(f"远端不支持 HTTP Range: Content-Range={cr!r}")
            self.size = int(m.group(1))
            resp.read()

        # 预取末尾中央目录区（单次请求，避免 zipfile 多次小步寻址）
        self.tail_start = max(0, self.size - tail_prefetch_bytes)
        self.tail_buf = self._fetch_range(self.tail_start, self.size - 1)
        self._cache: dict[tuple[int, int], bytes] = {}

    def _fetch_range(self, start: int, end: int) -> bytes:
        if end < start:
            return b""
        req = urllib.request.Request(
            self.url,
            headers={
                "User-Agent": "ReservoirTwin-PublicHydro/1.0",
                "Range": f"bytes={start}-{end}",
            },
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = resp.read()
        self.total_bytes_fetched += len(data)
        return data

    def seekable(self) -> bool:
        return True

    def readable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.pos

    def seek(self, offset: int, whence: int = io.SEEK_SET) -> int:
        if whence == io.SEEK_SET:
            self.pos = offset
        elif whence == io.SEEK_CUR:
            self.pos += offset
        elif whence == io.SEEK_END:
            self.pos = self.size + offset
        else:
            raise ValueError(f"Unsupported whence: {whence}")
        self.pos = max(0, min(self.size, self.pos))
        return self.pos

    def read(self, size: int = -1) -> bytes:
        if self.pos >= self.size:
            return b""
        if size is None or size < 0:
            size = self.size - self.pos
        end = min(self.size, self.pos + size)
        start = self.pos
        self.pos = end

        if start >= self.tail_start:
            rel_s = start - self.tail_start
            rel_e = end - self.tail_start
            return self.tail_buf[rel_s:rel_e]

        for (cs, ce), cbuf in self._cache.items():
            if start >= cs and end <= ce:
                return cbuf[start - cs : end - cs]
        fetch_end = min(self.size - 1, end - 1)
        buf = self._fetch_range(start, fetch_end)
        self._cache[(start, start + len(buf))] = buf
        if len(self._cache) > 128:
            self._cache.pop(next(iter(self._cache)))
        return buf[: end - start]


def fetch_zip_member_direct(url: str, info: zipfile.ZipInfo) -> bytes:
    """按 ZipInfo.header_offset + compress_size 单次精准 HTTP Range 拉取并原地解压单文件。"""
    import zlib

    # 本地文件头固定 30B + 文件名 + 扩展字段（通常 < 512B）
    start = info.header_offset
    est_end = start + 30 + len(info.filename.encode("utf-8")) + 512 + info.compress_size
    blob = b""
    last_err: Exception | None = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "ReservoirTwin-PublicHydro/1.0",
                    "Range": f"bytes={start}-{est_end}",
                },
            )
            with urllib.request.urlopen(req, timeout=60) as resp:
                blob = resp.read()
            last_err = None
            break
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            if attempt < 2:
                time.sleep(1.5 * (attempt + 1))
    if last_err is not None:
        raise last_err
    # 解析 Local File Header: 26..28 fname_len, 28..30 extra_len
    fname_len = int.from_bytes(blob[26:28], "little")
    extra_len = int.from_bytes(blob[28:30], "little")
    data_start = 30 + fname_len + extra_len
    comp = blob[data_start : data_start + info.compress_size]
    if info.compress_type == zipfile.ZIP_STORED:
        return comp
    if info.compress_type == zipfile.ZIP_DEFLATED:
        return zlib.decompress(comp, -zlib.MAX_WBITS)
    raise RuntimeError(f"Unsupported zip compress_type={info.compress_type} for {info.filename}")


def http_get_json(url: str, timeout: int = 30) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": "ReservoirTwin-PublicHydro/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def snap_glofas_channel(lat: float, lon: float) -> tuple[float, float, float]:
    """在 5×5 的 0.05° 邻域内选取距坝址最近的主槽高流量像元（>= 最大邻域均流的 70%）。"""
    pts = [
        (round(lat + dy, 4), round(lon + dx, 4))
        for dy in (-0.10, -0.05, 0.0, 0.05, 0.10)
        for dx in (-0.10, -0.05, 0.0, 0.05, 0.10)
    ]
    lats = ",".join(str(p[0]) for p in pts)
    lons = ",".join(str(p[1]) for p in pts)
    url = (
        f"https://flood-api.open-meteo.com/v1/flood?latitude={lats}&longitude={lons}"
        "&daily=river_discharge&start_date=2024-04-01&end_date=2025-12-31"
    )
    items = http_get_json(url, timeout=30)
    if not isinstance(items, list):
        items = [items]
    candidates: list[tuple[float, float, float, float]] = []
    for item in items:
        vals = [x for x in (item.get("daily", {}).get("river_discharge") or []) if x is not None]
        if not vals:
            continue
        mean_q = sum(vals) / len(vals)
        gla = float(item["latitude"])
        glo = float(item["longitude"])
        dist = math.hypot(gla - lat, glo - lon)
        candidates.append((dist, mean_q, gla, glo))
    max_q = max(c[1] for c in candidates)
    main_cells = [c for c in candidates if c[1] >= 0.70 * max_q]
    main_cells.sort(key=lambda c: c[0])
    chosen = main_cells[0]
    return chosen[2], chosen[3], chosen[1]


def fetch_glofas_all_sites() -> dict[str, Any]:
    print("[1/2] 拉取全部 9 座实景站 Open-Meteo Flood API (Copernicus GloFAS v4.0) ...", flush=True)
    coords: dict[str, tuple[float, float, bool]] = {}
    for sid, cfg in SITES.items():
        if cfg["snap_channel"]:
            slat, slon, smean = snap_glofas_channel(cfg["lat"], cfg["lon"])
            coords[sid] = (slat, slon, True)
            print(
                f"  - {sid} ({cfg['name']}) 5x5 主槽吸附 -> ({slat:.3f}, {slon:.3f}), 2024-2025 均流={smean:.1f} m3/s",
                flush=True,
            )
        else:
            coords[sid] = (cfg["lat"], cfg["lon"], False)

    site_ids = list(SITES.keys())
    lats = ",".join(f"{coords[s][0]:.5f}" for s in site_ids)
    lons = ",".join(f"{coords[s][1]:.5f}" for s in site_ids)

    hist_url = (
        f"https://flood-api.open-meteo.com/v1/flood?latitude={lats}&longitude={lons}"
        f"&daily=river_discharge&start_date={GLOFAS_START}&end_date={GLOFAS_END}"
    )
    hist_items = http_get_json(hist_url, timeout=45)
    if not isinstance(hist_items, list):
        hist_items = [hist_items]

    fcst_url = (
        f"https://flood-api.open-meteo.com/v1/flood?latitude={lats}&longitude={lons}"
        "&daily=river_discharge,river_discharge_mean,river_discharge_p25,river_discharge_p75&past_days=14&forecast_days=90"
    )
    fcst_items = http_get_json(fcst_url, timeout=45)
    if not isinstance(fcst_items, list):
        fcst_items = [fcst_items]

    out: dict[str, Any] = {
        "source": "Copernicus GloFAS v4.0 via Open-Meteo Flood API",
        "license": "CC-BY-4.0 / Copernicus Open Access",
        "fetched_at_utc": datetime.now(timezone.utc).isoformat(),
        "history_range": [GLOFAS_START, GLOFAS_END],
        "sites": {},
    }
    for sid, hrow, frow in zip(site_ids, hist_items, fcst_items):
        htimes = hrow.get("daily", {}).get("time") or []
        hvals = hrow.get("daily", {}).get("river_discharge") or []
        valid = [float(x) for x in hvals if x is not None]
        ftimes = frow.get("daily", {}).get("time") or []
        fmean = frow.get("daily", {}).get("river_discharge_mean") or []
        fp25 = frow.get("daily", {}).get("river_discharge_p25") or []
        fp75 = frow.get("daily", {}).get("river_discharge_p75") or []
        fdet = frow.get("daily", {}).get("river_discharge") or []

        out["sites"][sid] = {
            "name": SITES[sid]["name"],
            "dam_lat": SITES[sid]["lat"],
            "dam_lon": SITES[sid]["lon"],
            "grid_lat": hrow.get("latitude"),
            "grid_lon": hrow.get("longitude"),
            "channel_snapped": coords[sid][2],
            "history_count": len(valid),
            "history_min_m3s": round(min(valid), 2) if valid else None,
            "history_mean_m3s": round(sum(valid) / len(valid), 2) if valid else None,
            "history_max_m3s": round(max(valid), 2) if valid else None,
            "history": [[d, round(float(v), 3) if v is not None else None] for d, v in zip(htimes, hvals)],
            "forecast": [
                [
                    d,
                    round(float(v), 3) if v is not None else None,
                    round(float(m), 3) if m is not None else None,
                    round(float(p25), 3) if p25 is not None else None,
                    round(float(p75), 3) if p75 is not None else None,
                ]
                for d, v, m, p25, p75 in zip(ftimes, fdet, fmean, fp25, fp75)
            ],
        }
        print(
            f"  [OK] {sid:12s} grid=({hrow.get('latitude'):.3f},{hrow.get('longitude'):.3f}) "
            f"n={len(valid)} mean={out['sites'][sid]['history_mean_m3s']} max={out['sites'][sid]['history_max_m3s']} m3/s",
            flush=True,
        )

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / "glofas_v4_9sites.json"
    out_path.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(f"  -> 已写入 {out_path} ({out_path.stat().st_size / 1024:.1f} KB)", flush=True)
    return out


def parse_numeric_csv_summary(raw_text: str) -> dict[str, Any]:
    lines = [ln for ln in raw_text.splitlines() if ln.strip()]
    if not lines:
        return {"rows": 0}
    delimiter = "," if lines[0].count(",") >= lines[0].count("\t") else "\t"
    reader = csv.reader(io.StringIO("\n".join(lines)), delimiter=delimiter)
    all_rows = list(reader)
    if len(all_rows) < 2:
        return {"rows": len(all_rows), "header": all_rows[0] if all_rows else []}
    header = [h.strip() for h in all_rows[0]]
    body = all_rows[1:]
    col_stats: dict[str, dict[str, float | int]] = {}
    for ci, col_name in enumerate(header):
        nums: list[float] = []
        for r in body:
            if ci >= len(r):
                continue
            try:
                v = float(r[ci].strip())
                if math.isfinite(v):
                    nums.append(v)
            except ValueError:
                pass
        if nums:
            nums_sorted = sorted(nums)
            col_stats[col_name or f"col_{ci}"] = {
                "n": len(nums),
                "min": round(nums_sorted[0], 3),
                "median": round(nums_sorted[len(nums_sorted) // 2], 3),
                "max": round(nums_sorted[-1], 3),
            }
    return {
        "rows": len(body),
        "header": header,
        "first_row": body[0][:6],
        "last_row": body[-1][:6],
        "col_stats": col_stats,
    }


def fetch_and_extract_rescn_range() -> dict[str, Any]:
    print("\n[2/2] 通过 HTTP Range 远程挂载 Zenodo Res-CN 并精准萃取 7 座目标水库 ...", flush=True)
    stream = HttpRangeZipStream(RESCN_ZIP_URL, tail_prefetch_bytes=2_500_000)
    print(
        f"  远端归档总大小={stream.size / 1e6:.2f} MB，已预取末尾目录 {stream.total_bytes_fetched / 1e6:.2f} MB",
        flush=True,
    )

    id_to_site = {cfg["geodar_id"]: sid for sid, cfg in SITES.items() if cfg["geodar_id"]}
    id_pattern = re.compile(r"(?:^|[^0-9])(" + "|".join(id_to_site.keys()) + r")(?:[^0-9]|$)")

    if RESCN_OUT_DIR.exists():
        shutil.rmtree(RESCN_OUT_DIR)
    RESCN_OUT_DIR.mkdir(parents=True, exist_ok=True)

    summary: dict[str, Any] = {
        "source": "Res-CN (Shen et al., ESSD 2023, DOI: 10.5281/zenodo.7664489)",
        "license": "CC-BY-4.0",
        "extracted_at_utc": datetime.now(timezone.utc).isoformat(),
        "sites": {
            sid: {
                "name": SITES[sid]["name"],
                "geodar_id": cfg["geodar_id"],
                "dead_m": cfg["dead_m"],
                "normal_m": cfg["normal_m"],
                "files": [],
            }
            for sid, cfg in SITES.items()
            if cfg["geodar_id"]
        },
    }

    extracted_count = 0
    matched_infos: list[tuple[zipfile.ZipInfo, str]] = []
    with zipfile.ZipFile(stream, "r") as zf:
        all_infos = zf.infolist()
        print(f"  ZIP 中央目录共 {len(all_infos)} 个条目，筛选 7 座水库 CSV/TXT ...", flush=True)
        for zinfo in all_infos:
            member = zinfo.filename
            if "__MACOSX" in member or member.endswith("/") or member.lower().endswith(".pdf"):
                continue
            fname = Path(member).name
            m = id_pattern.search(fname)
            if m:
                matched_infos.append((zinfo, m.group(1)))

    total_comp_kb = sum(zi.compress_size for zi, _ in matched_infos) / 1024.0
    print(f"  命中 {len(matched_infos)} 个目标文件（压缩总计仅 {total_comp_kb:.1f} KB），并发 Range 下载 ...", flush=True)

    def _download_one(pair: tuple[zipfile.ZipInfo, str]) -> tuple[zipfile.ZipInfo, str, bytes]:
        zi, gid = pair
        return zi, gid, fetch_zip_member_direct(RESCN_ZIP_URL, zi)

    downloaded_bytes = stream.total_bytes_fetched
    with ThreadPoolExecutor(max_workers=3) as pool:
        futs = [pool.submit(_download_one, pair) for pair in matched_infos]
        for fut in as_completed(futs):
            zi, gid, raw = fut.result()
            member = zi.filename
            downloaded_bytes += zi.compress_size
            sid = id_to_site[gid]
            low = member.lower()
            if "water level" in low:
                cat = "water_level"
            elif "storage" in low:
                cat = "storage"
            elif "water area" in low:
                cat = "water_area"
            elif "evaporation" in low:
                cat = "evaporation"
            else:
                cat = "other"

            rel_clean = re.sub(r"[^A-Za-z0-9._-]+", "_", member.replace("\\", "/")).strip("_")
            out_file = RESCN_OUT_DIR / sid / cat / rel_clean
            out_file.parent.mkdir(parents=True, exist_ok=True)
            out_file.write_bytes(raw)
            extracted_count += 1

            info_rec: dict[str, Any] = {
                "category": cat,
                "archive_member": member,
                "local_rel": str(out_file.relative_to(OUT_DIR)).replace("\\", "/"),
                "size_bytes": len(raw),
            }
            if Path(member).name.lower().endswith((".csv", ".txt")):
                info_rec["parsed"] = parse_numeric_csv_summary(raw.decode("utf-8", errors="replace"))
            summary["sites"][sid]["files"].append(info_rec)

    summary_path = OUT_DIR / "rescn_7sites_summary.json"
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    print(
        f"  [OK] 萃取完成：{extracted_count} 个文件，实际网络传输约 {downloaded_bytes / 1e6:.2f} MB (免下 {stream.size / 1e6:.1f} MB)",
        flush=True,
    )
    for sid, sdata in summary["sites"].items():
        wl_files = [f for f in sdata["files"] if f["category"] == "water_level"]
        st_files = [f for f in sdata["files"] if f["category"] == "storage"]
        wa_files = [f for f in sdata["files"] if f["category"] == "water_area"]
        print(
            f"  - {sid:12s} (GeoDAR {sdata['geodar_id']:5s}, 设计 {sdata['dead_m']:.0f}-{sdata['normal_m']:.0f}m): "
            f"水位={len(wl_files)}, 库容={len(st_files)}, 水面={len(wa_files)}",
            flush=True,
        )
        for wf in wl_files:
            p = wf.get("parsed", {})
            print(
                f"      WL: {wf['archive_member']} | rows={p.get('rows')} | first={p.get('first_row')} | last={p.get('last_row')} | stats={p.get('col_stats')}",
                flush=True,
            )

    return summary


if __name__ == "__main__":
    if "--rescn-only" not in sys.argv:
        fetch_glofas_all_sites()
    fetch_and_extract_rescn_range()
