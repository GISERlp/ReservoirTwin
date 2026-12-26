#!/usr/bin/env python3
"""
ReservoirTwin 玛尔挡水电站：局部 1:1 场景地形（model.glb/terrain_canyon）与实测 30 m GLO-30 真实峡谷及 Sentinel-2 影像精准配准重塑脚本

解决的核心问题：
原云盘 `12_玛尔挡 v1/model.glb` 中 `terrain_canyon` 在大坝上游（tz > 280 m）采用近似直槽地形，
而实测 GLO-30 真实黄河在坝前向右（+X）急转弯并汇入南北两条大支沟，导致：
  1) 局部水面与外环 35 m 真实库区水面/水下库盆在 1600 m 边界处发生 ~1 km 错位与截断；
  2) 土褐色局部方框贴图与外环翠绿 Sentinel-2 流域影像色差明显，形似方补丁。

本脚本在不移动任何 1 座大坝/溢洪道/进水塔/GIS/桥梁等 23 处工程构筑物的前提下：
  1) 以 `runtime/backup/src/app/frontend/static-assets/scenes/maerdang/model.glb` 为只读源；
  2) 精确保护工程核心包络（x ∈ [-360, +410], z ∈ [-780, +240]）内原地形 100% 不动；
  3) 在包络外 340 m 过渡带平滑过渡至 100% 实测 30 m Copernicus GLO-30 真实峡谷（水下部分同步应用 H-A-V 标定系数 1.0523），
     并疏通坝前上游河槽咽喉，让真实黄河主槽与两侧支沟无阻直抵混凝土面板坝趾；
  4) 从本地 `basin-extension.glb` 的 `Basin_Terrain_Mid` 离线提取完全同源的 Sentinel-2 2025 卫星影像，
     在工程区外围平滑融合进 `_tmp_maerdang_terrain`（1536×1536），彻底消除土黄方框补丁感；
  5) 以 Blender 5.1 导出 16-bit Draco 压缩 `static-assets/scenes/maerdang/model.glb`。

运行环境：本机 py_tools + Blender 5.1
"""

from __future__ import annotations

import json
import math
import subprocess
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from scipy import ndimage

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
BACKUP_GLB = REPO_ROOT / "runtime/backup/src/app/frontend/static-assets/scenes/maerdang/model.glb"
TARGET_GLB = REPO_ROOT / "src/app/frontend/static-assets/scenes/maerdang/model.glb"
BASIN_EXT_GLB = REPO_ROOT / "src/app/frontend/static-assets/scenes/maerdang/basin-extension.glb"
META_PATH = REPO_ROOT / "src/app/frontend/static-assets/scenes/maerdang/scene.meta.json"
GLO30_PATH = REPO_ROOT / "data/basin-raw/maerdang/glo30_N34E100.tif"
WORK_DIR = REPO_ROOT / "runtime/runs/20261226_maerdang_align_diag"
BLENDER_EXE = Path(r"D:\Program Files\Blender Foundation\Blender 5.1\blender.exe")

VOL_SCALE = 1.0523  # 与 03_build_maerdang_bathymetry_and_field.py 严格一致的 H-A-V 库容标定系数


def extract_inputs_via_blender() -> None:
    """用 Blender 5.1 导出备份 model.glb 的地形顶点与原贴图，以及 basin-extension.glb 的 Sentinel-2 贴图与 UV 边界。"""
    script = WORK_DIR / "_step1_extract.py"
    code = f"""
import bpy, json, numpy as np
from pathlib import Path

work = Path(r"{WORK_DIR}")

# 1. 从备份 model.glb 提取 terrain_canyon 顶点与原纹理
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"{BACKUP_GLB}")
obj = bpy.data.objects["terrain_canyon"]
me = obj.data
verts = np.array([[v.co.x, v.co.y, v.co.z] for v in me.vertices], dtype=np.float32)
np.save(work / "orig_terrain_verts.npy", verts)

orig_img = None
for m in me.materials:
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                orig_img = n.image
                break
if orig_img is not None:
    orig_img.filepath_raw = str(work / "orig_terrain_tex.png")
    orig_img.file_format = 'PNG'
    orig_img.save()
    print("SAVED orig_terrain_tex:", orig_img.size[:])

# 2. 从本地 basin-extension.glb 提取 Basin_Terrain_Mid 的 Sentinel-2 贴图及其精确 (bx, by) -> (u, v) 映射
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"{BASIN_EXT_GLB}")
mid_obj = bpy.data.objects["Basin_Terrain_Mid"]
mid_me = mid_obj.data
uv_layer = mid_me.uv_layers.active.data
mw = mid_obj.matrix_world
samples = []
n_p = len(mid_me.polygons)
step = max(1, n_p // 400)
for idx in range(0, n_p, step):
    li = mid_me.polygons[idx].loop_indices[0]
    co = mw @ mid_me.vertices[mid_me.loops[li].vertex_index].co
    uv = uv_layer[li].uv
    samples.append([co.x, co.y, uv.x, uv.y])
samples = np.array(samples, dtype=np.float64)
# 线性拟合 u = au * bx + bu, v = av * by + bv
au, bu = np.polyfit(samples[:, 0], samples[:, 2], 1)
av, bv = np.polyfit(samples[:, 1], samples[:, 3], 1)
max_err_u = float(np.max(np.abs(au * samples[:, 0] + bu - samples[:, 2])))
max_err_v = float(np.max(np.abs(av * samples[:, 1] + bv - samples[:, 3])))
print(f"MID_UV_FIT: u={{au:.8e}}*bx+{{bu:.6f}} (err={{max_err_u:.2e}}), v={{av:.8e}}*by+{{bv:.6f}} (err={{max_err_v:.2e}})")

mid_img = None
for m in mid_me.materials:
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                mid_img = n.image
                break
if mid_img is not None:
    mid_img.filepath_raw = str(work / "mid_s2_tex.png")
    mid_img.file_format = 'PNG'
    mid_img.save()
    print("SAVED mid_s2_tex:", mid_img.size[:])

(work / "mid_uv_fit.json").write_text(
    json.dumps({{"au": float(au), "bu": float(bu), "av": float(av), "bv": float(bv)}}, indent=2),
    encoding="utf-8",
)
"""
    script.write_text(code, encoding="utf-8")
    subprocess.run(
        [str(BLENDER_EXE), "--background", "--python-exit-code", "1", "--python", str(script)],
        check=True,
    )


def compute_engineering_weight(tx: np.ndarray, tz: np.ndarray) -> np.ndarray:
    """
    计算 23 处 1:1 大坝/溢洪道/进水塔/GIS/桥梁构筑物包络的平滑保护权重 w_eng ∈ [0, 1]：
    - 核心包络 x ∈ [-360, +410], z ∈ [-780, +240] 内 w_eng = 1.0（100% 保护原地形与构筑物基础）；
    - 包络外 340 m 平滑过渡至 0.0（100% 切换为实测 30 m GLO-30 真实峡谷）。
    """
    dx_out = np.maximum(0.0, np.maximum(-360.0 - tx, tx - 410.0))
    dz_out = np.maximum(0.0, np.maximum(-780.0 - tz, tz - 240.0))
    d_box = np.hypot(dx_out, dz_out)
    t = np.clip(d_box / 340.0, 0.0, 1.0)
    s = t * t * (3.0 - 2.0 * t)
    return (1.0 - s).astype(np.float32)


def compute_aligned_terrain_and_texture() -> None:
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    cs = meta["coordinateSystem"]
    E0 = float(cs["originUtm"]["easting"])
    N0 = float(cs["originUtm"]["northing"])
    datum_z = float(cs["originUtm"]["datum_z_egm2008_m"])
    az_rad = math.radians(float(cs["downstreamAzimuthDeg"]))
    pool_level_m = float(meta["elevationsEgm2008M"]["display_pool_level"])
    c, s = math.cos(az_rad), math.sin(az_rad)
    to_wgs = Transformer.from_crs("EPSG:32647", "EPSG:4326", always_xy=True)

    orig_verts = np.load(WORK_DIR / "orig_terrain_verts.npy")
    bx = orig_verts[:, 0].astype(np.float64)
    by = orig_verts[:, 1].astype(np.float64)
    bz_orig = orig_verts[:, 2].astype(np.float64)
    tx = bx
    tz = -by

    with rasterio.open(GLO30_PATH) as ds:
        arr = ds.read(1).astype(np.float32)
        inv_tf = ~ds.transform

        E = E0 + tx * c - tz * s
        N = N0 - tx * s - tz * c
        lon, lat = to_wgs.transform(E, N)
        cf, rf = inv_tf * (lon, lat)
        z_glo = ndimage.map_coordinates(arr, [rf, cf], order=1, mode="nearest").astype(np.float64)

        # 与 03_build_maerdang_bathymetry_and_field.py 完全一致的上游连通库区标定水深
        # 先在 35 m 局部精细栅格上判断真正的上游连通库区，避免下游河道被错误当成水下库盆
        g_tx = np.arange(-1700.0, 1701.0, 25.0)
        g_tz = np.arange(-1700.0, 1701.0, 25.0)
        GTX, GTZ = np.meshgrid(g_tx, g_tz)
        GE = E0 + GTX * c - GTZ * s
        GN = N0 - GTX * s - GTZ * c
        glon, glat = to_wgs.transform(GE, GN)
        gcf, grf = inv_tf * (glon, glat)
        gz = ndimage.map_coordinates(arr, [grf, gcf], order=1, mode="nearest").astype(np.float64)

        # 提取 tz >= -20 处低于 3275 m 且与坝前河槽连通的上游淹没区
        sub_up = (gz <= pool_level_m) & (GTZ >= -20.0)
        lbl, _ = ndimage.label(sub_up)
        seed = sub_up & (GTZ >= 40.0) & (GTZ <= 1200.0) & (np.abs(GTX) <= 750.0)
        u, cnt = np.unique(lbl[seed], return_counts=True)
        pool_grid = lbl == int(u[np.argmax(cnt)])

        # 检查是否存在 z >= 10 但不属于上游主库区的低洼区（防止 proceduralUpstream 误淹下游/孤立沟谷）
        leaked_mask = (GTZ >= 10.0) & (gz <= pool_level_m) & (~pool_grid)
        print(f"[ALIGN] 局部 3.2 km 域检查: 上游真实库区像素={int(pool_grid.sum())}, 非连通低洼像素={int(leaked_mask.sum())}")

        # 对每个 terrain_canyon 顶点判断其是否处于上游库区
        vi_f = (tz - g_tz[0]) / 25.0
        vj_f = (tx - g_tx[0]) / 25.0
        in_pool = ndimage.map_coordinates(pool_grid.astype(np.float32), [vi_f, vj_f], order=1, mode="nearest") > 0.35

        # 水下顶点应用与 Basin_Bathymetry_HD 相同的 H-A-V 守恒系数 VOL_SCALE，保证 0.0 m 贴合
        z_real = np.where(
            in_pool & (z_glo < pool_level_m),
            pool_level_m - (pool_level_m - z_glo) * VOL_SCALE,
            z_glo,
        )
        z_real_local = z_real - datum_z

        # 对非上游连通但位于 z >= 10 的边缘低洼（若有），维持在 pool_level_m + 4 以上，防止上游平水面渗漏到下游沟谷
        in_leaked = ndimage.map_coordinates(leaked_mask.astype(np.float32), [vi_f, vj_f], order=1, mode="nearest") > 0.35
        z_real_local = np.where(in_leaked & (tz >= 6.0), np.maximum(z_real_local, (pool_level_m - datum_z) + 4.5), z_real_local)

    w_eng = compute_engineering_weight(tx, tz)

    # 在混凝土面板趾部（z=240..560）内，如果真实黄河河道比原假地形更低，平滑疏通河槽直抵坝趾，避免假山埂阻断水流
    throat_open = (
        np.clip((tz - 230.0) / 140.0, 0.0, 1.0)
        * np.clip((198.0 - z_real_local) / 40.0, 0.0, 1.0)
        * in_pool.astype(np.float64)
    )
    w_eff = w_eng * (1.0 - 0.85 * throat_open)

    bz_new = w_eff * bz_orig + (1.0 - w_eff) * z_real_local

    # 对原地形与新地形分别计算与真实 GLO-30 的相关系数与 RMSE，量化配准改善
    r_before = float(np.corrcoef(bz_orig, z_glo)[0, 1])
    r_after = float(np.corrcoef(bz_new, z_glo)[0, 1])
    rmse_before = float(np.sqrt(np.mean((bz_orig + datum_z - z_glo) ** 2)))
    rmse_after = float(np.sqrt(np.mean((bz_new + datum_z - z_glo) ** 2)))
    outside_m = w_eng < 0.05
    rmse_outer = float(np.sqrt(np.mean((bz_new[outside_m] + datum_z - z_glo[outside_m]) ** 2)))
    print(
        f"[ALIGN] 配准量化核对: DEM 相关系数 r: {r_before:.4f} -> {r_after:.4f} | "
        f"全域 RMSE: {rmse_before:.1f} m -> {rmse_after:.1f} m | "
        f"工程区外 RMSE: {rmse_outer:.2f} m"
    )

    new_verts = orig_verts.copy()
    new_verts[:, 2] = bz_new.astype(np.float32)
    np.save(WORK_DIR / "aligned_terrain_verts.npy", new_verts)

    # 同步生成无缝融合 Sentinel-2 2025 的 1536x1536 局部地形贴图，彻底消除土褐方框补丁感
    orig_tex = np.asarray(Image.open(WORK_DIR / "orig_terrain_tex.png").convert("RGB"), dtype=np.float32)
    mid_tex = np.asarray(Image.open(WORK_DIR / "mid_s2_tex.png").convert("RGB"), dtype=np.float32)
    uv_fit = json.loads((WORK_DIR / "mid_uv_fit.json").read_text(encoding="utf-8"))
    au, bu, av, bv = uv_fit["au"], uv_fit["bu"], uv_fit["av"], uv_fit["bv"]

    H_o, W_o = orig_tex.shape[:2]
    H_m, W_m = mid_tex.shape[:2]

    # 实测 UV: u = (bx + 1600) / 3200, v = (by + 1600) / 3200 (row=0 对应图像顶部 v=1 -> by=+1600)
    u_vec = (np.arange(W_o, dtype=np.float64) + 0.5) / W_o
    v_vec = 1.0 - (np.arange(H_o, dtype=np.float64) + 0.5) / H_o
    UU, VV = np.meshgrid(u_vec, v_vec)
    BX_p = UU * 3200.0 - 1600.0
    BY_p = VV * 3200.0 - 1600.0
    TX_p = BX_p
    TZ_p = -BY_p

    # 采样 Basin_Terrain_Mid 完全同源的 Sentinel-2 RGB
    mu = au * BX_p + bu
    mv = av * BY_p + bv
    mc = np.clip(mu * (W_m - 1), 0.0, W_m - 1)
    mr = np.clip((1.0 - mv) * (H_m - 1), 0.0, H_m - 1)
    s2_rgb = np.stack(
        [ndimage.map_coordinates(mid_tex[..., ch], [mr, mc], order=1, mode="nearest") for ch in range(3)],
        axis=-1,
    )

    # 工程核心（d_box < 160 m）保留原精细岩石贴图，160 -> 780 m 平滑过渡至 100% Sentinel-2 绿色高原影像
    dx_p = np.maximum(0.0, np.maximum(-360.0 - TX_p, TX_p - 410.0))
    dz_p = np.maximum(0.0, np.maximum(-780.0 - TZ_p, TZ_p - 240.0))
    d_p = np.hypot(dx_p, dz_p)
    t_tex = np.clip((d_p - 160.0) / 620.0, 0.0, 1.0)
    w_s2 = (t_tex * t_tex * (3.0 - 2.0 * t_tex))[..., None]

    # 稍微压低核心施工岩石与外围草坡之间的饱和跳变，整体自然协调
    blended = orig_tex * (1.0 - w_s2) + s2_rgb * w_s2
    Image.fromarray(np.clip(blended + 0.5, 0, 255).astype(np.uint8), mode="RGB").save(
        WORK_DIR / "aligned_terrain_tex.jpg", format="JPEG", quality=92, optimize=True
    )
    print(f"[ALIGN] 已生成无缝 Sentinel-2 融合贴图: {WORK_DIR / 'aligned_terrain_tex.jpg'}")

    # 同步更新 scene.meta.json 中的 demCorrelationR 为实测配准后精度
    meta["coordinateSystem"]["demCorrelationR"] = round(r_after, 4)
    META_PATH.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def apply_and_export_glb_via_blender() -> None:
    """写回重塑顶点与融合贴图至 model.glb，保持全部 23 处工程构筑物与 16-bit Draco 压缩不变。"""
    script = WORK_DIR / "_step2_export.py"
    code = f"""
import bpy, numpy as np
from pathlib import Path

work = Path(r"{WORK_DIR}")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"{BACKUP_GLB}")

obj = bpy.data.objects["terrain_canyon"]
me = obj.data
new_verts = np.load(work / "aligned_terrain_verts.npy")
assert len(new_verts) == len(me.vertices), f"Vertex count mismatch: {{len(new_verts)}} vs {{len(me.vertices)}}"
me.vertices.foreach_set("co", new_verts.ravel())
me.update()

# 替换 terrain_canyon 贴图为无缝 Sentinel-2 融合贴图
new_img = bpy.data.images.load(str(work / "aligned_terrain_tex.jpg"))
new_img.pack()
for m in me.materials:
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE':
                n.image = new_img

bpy.ops.export_scene.gltf(
    filepath=r"{TARGET_GLB}",
    export_format='GLB',
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=16,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
)
print("EXPORTED_ALIGNED_MAERDANG_GLB:", Path(r"{TARGET_GLB}").stat().st_size)
"""
    script.write_text(code, encoding="utf-8")
    subprocess.run(
        [str(BLENDER_EXE), "--background", "--python-exit-code", "1", "--python", str(script)],
        check=True,
    )


def main() -> None:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    if not BACKUP_GLB.is_file():
        raise FileNotFoundError(f"缺少备份原件: {BACKUP_GLB}")
    print("[ALIGN] Step 1/3: 从备份 model.glb 与 basin-extension.glb 提取地形与 Sentinel-2 贴图...")
    extract_inputs_via_blender()
    print("[ALIGN] Step 2/3: 按实测 30 m GLO-30 重塑局部峡谷并融合 Sentinel-2 贴图...")
    compute_aligned_terrain_and_texture()
    print("[ALIGN] Step 3/3: Blender 5.1 导出 16-bit Draco 对齐版 model.glb...")
    apply_and_export_glb_via_blender()
    print(f"[ALIGN] 完成! 输出体积: {TARGET_GLB.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
