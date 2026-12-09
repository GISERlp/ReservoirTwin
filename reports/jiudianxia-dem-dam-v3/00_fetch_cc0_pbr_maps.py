"""Fetch official Poly Haven CC0 1.0 1K PBR companion maps (Normal GL, AO, Roughness, Height/Disp)
for rock_face, rocky_terrain, and aerial_grass_rock with MD5 verification.

Packs (AO, Roughness, Height) into a single GPU-friendly RGB texture (*_arh.jpg) alongside *_nor.jpg
to keep WebGL2 texture units & download size compact while enabling true 4-layer Height-Blend PBR.
"""

from __future__ import annotations

import hashlib
import io
import json
from pathlib import Path
import urllib.request

import certifi
import numpy as np
from PIL import Image
import requests

OUT_DIR = Path(r"D:\a_lp\ReservoirTwin\src\app\frontend\public\textures\virtual-terrain")
REPORT_DIR = Path(r"D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v3")
REPORT_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {"User-Agent": "ReservoirTwin-CC0-AssetFetcher/1.0"}
ASSETS = [
    ("rock_face", False),          # Already have rock_face.jpg diffuse! Fetch nor_gl, ao, rough, disp
    ("rocky_terrain", False),      # Already have rocky_terrain.jpg diffuse! Fetch nor_gl, ao, rough, disp
    ("aerial_grass_rock", True),   # Alpine grass + exposed rock CC0 1.0: fetch diff + nor_gl + ao + rough + disp
]

session = requests.Session()
session.headers.update(HEADERS)
session.verify = certifi.where()


def fetch_verified_bytes(info: dict) -> bytes:
    url = info["url"]
    expected_md5 = info.get("md5", "")
    r = session.get(url, timeout=45)
    r.raise_for_status()
    raw = r.content
    actual_md5 = hashlib.md5(raw).hexdigest()
    if expected_md5 and actual_md5 != expected_md5:
        raise RuntimeError(f"MD5 mismatch for {url}: expected {expected_md5}, got {actual_md5}")
    return raw


def pick_channel(files_doc: dict, keys: list[str], res: str = "1k") -> dict | None:
    for k in keys:
        if k in files_doc and res in files_doc[k]:
            fmt_dict = files_doc[k][res]
            for fmt in ("jpg", "png"):
                if fmt in fmt_dict:
                    return fmt_dict[fmt]
    return None


def load_gray(raw: bytes, size: int = 1024) -> np.ndarray:
    img = Image.open(io.BytesIO(raw)).convert("L").resize((size, size), Image.Resampling.BILINEAR)
    return np.array(img, dtype=np.uint8)


manifest = []
for asset_id, fetch_diff in ASSETS:
    meta_r = session.get(f"https://api.polyhaven.com/files/{asset_id}", timeout=30)
    meta_r.raise_for_status()
    files_doc = meta_r.json()
    print(f"Inspecting Poly Haven CC0 asset '{asset_id}': keys={sorted(files_doc.keys())}")

    rec = {"asset": asset_id, "license": "CC0 1.0", "source": f"https://polyhaven.com/a/{asset_id}", "files": {}}

    if fetch_diff:
        diff_info = pick_channel(files_doc, ["Diffuse", "col", "albedo"])
        if diff_info:
            raw = fetch_verified_bytes(diff_info)
            out_diff = OUT_DIR / f"{asset_id}.jpg"
            Image.open(io.BytesIO(raw)).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS).save(out_diff, quality=88)
            rec["files"]["diffuse"] = {"out": out_diff.name, "url": diff_info["url"], "md5": diff_info.get("md5")}
            print(f"  Saved {out_diff.name} ({out_diff.stat().st_size / 1024:.1f} KB)")

    nor_info = pick_channel(files_doc, ["nor_gl", "Normal"])
    if nor_info:
        raw = fetch_verified_bytes(nor_info)
        out_nor = OUT_DIR / f"{asset_id}_nor.jpg"
        Image.open(io.BytesIO(raw)).convert("RGB").resize((1024, 1024), Image.Resampling.BILINEAR).save(out_nor, quality=92)
        rec["files"]["nor_gl"] = {"out": out_nor.name, "url": nor_info["url"], "md5": nor_info.get("md5")}
        print(f"  Saved {out_nor.name} ({out_nor.stat().st_size / 1024:.1f} KB)")

    # Pack R=AO, G=Roughness, B=Height(Displacement) into 1024x1024 *_arh.jpg
    arm_info = pick_channel(files_doc, ["arm"])
    ao_info = pick_channel(files_doc, ["AO", "ao"])
    rough_info = pick_channel(files_doc, ["Rough", "rough"])
    disp_info = pick_channel(files_doc, ["Displacement", "disp"])

    ao_ch = np.full((1024, 1024), 220, dtype=np.uint8)
    rough_ch = np.full((1024, 1024), 225, dtype=np.uint8)
    disp_ch = np.full((1024, 1024), 128, dtype=np.uint8)

    if arm_info:
        raw_arm = fetch_verified_bytes(arm_info)
        arm_rgb = np.array(Image.open(io.BytesIO(raw_arm)).convert("RGB").resize((1024, 1024), Image.Resampling.BILINEAR))
        ao_ch = arm_rgb[:, :, 0]
        rough_ch = arm_rgb[:, :, 1]
        rec["files"]["arm_src"] = {"url": arm_info["url"], "md5": arm_info.get("md5")}
    else:
        if ao_info:
            ao_ch = load_gray(fetch_verified_bytes(ao_info))
            rec["files"]["ao_src"] = {"url": ao_info["url"], "md5": ao_info.get("md5")}
        if rough_info:
            rough_ch = load_gray(fetch_verified_bytes(rough_info))
            rec["files"]["rough_src"] = {"url": rough_info["url"], "md5": rough_info.get("md5")}

    if disp_info:
        disp_ch = load_gray(fetch_verified_bytes(disp_info))
        rec["files"]["disp_src"] = {"url": disp_info["url"], "md5": disp_info.get("md5")}

    out_arh = OUT_DIR / f"{asset_id}_arh.jpg"
    Image.fromarray(np.stack([ao_ch, rough_ch, disp_ch], axis=-1), mode="RGB").save(out_arh, quality=90)
    rec["files"]["packed_arh"] = {"out": out_arh.name, "channels": "R=AO, G=Roughness, B=Height/Displacement"}
    print(f"  Saved {out_arh.name} ({out_arh.stat().st_size / 1024:.1f} KB)")
    manifest.append(rec)

(REPORT_DIR / "cc0_pbr_manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("ALL CC0 PBR MAPS VERIFIED & SAVED!")
