#!/usr/bin/env python3
"""
在 Blender 后台批量提取各实景站点 model.glb 主地形网格顶点 (bx, by, bz) 及采样反照率 (r, g, b)，
保存为 float32 .npy 文件至 runtime/tmp/<site>_terrain_verts_rgb.npy，供方位角配准与多尺度流域无缝镶嵌使用。
"""

import argparse
import json
import os
import sys

import bpy
import numpy as np


def sample_material_rgb_on_mesh(obj, n_verts: int):
    """快速提取网格每个顶点的漫反射反照率 RGB（优先采样主材质 Base Color Image Texture，否则用基础色）。"""
    rgb = np.full((n_verts, 3), [0.40, 0.36, 0.31], dtype=np.float32)
    me = obj.data
    mat = me.materials[0] if len(me.materials) > 0 else None
    if mat is None or not getattr(mat, "use_nodes", False):
        return rgb

    img = None
    for node in mat.node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image is not None:
            # 优先选 Base Color 贴图（排除 normal / rough）
            nm = (node.image.name or "").lower()
            if "nor" not in nm and "rough" not in nm and "arh" not in nm:
                img = node.image
                break
    if img is None:
        # 使用 Principled BSDF Base Color
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                c = node.inputs["Base Color"].default_value
                rgb[:, 0], rgb[:, 1], rgb[:, 2] = c[0], c[1], c[2]
                return rgb
        return rgb

    uv_layer = me.uv_layers.active
    if uv_layer is None or len(me.loops) == 0:
        return rgb

    w, h = img.size[0], img.size[1]
    if w <= 0 or h <= 0:
        return rgb

    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    img_arr = px.reshape(h, w, 4)[:, :, :3]

    n_loops = len(me.loops)
    loop_vi = np.empty(n_loops, dtype=np.int32)
    me.loops.foreach_get("vertex_index", loop_vi)
    loop_uv = np.empty(n_loops * 2, dtype=np.float32)
    uv_layer.data.foreach_get("uv", loop_uv)
    uv2 = loop_uv.reshape(n_loops, 2)

    # 每个顶点取首个出现 loop 的 UV
    vert_uv = np.zeros((n_verts, 2), dtype=np.float32)
    vert_uv[loop_vi] = uv2

    uu = np.clip(np.mod(vert_uv[:, 0], 1.0) * (w - 1), 0, w - 1).astype(np.int32)
    vv = np.clip(np.mod(vert_uv[:, 1], 1.0) * (h - 1), 0, h - 1).astype(np.int32)
    rgb = img_arr[vv, uu].astype(np.float32)
    return rgb


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo-root", required=True)
    parser.add_argument("--sites", required=True, help="逗号分隔的站点 ID")
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args(argv)

    os.makedirs(args.out_dir, exist_ok=True)
    sites = [s.strip() for s in args.sites.split(",") if s.strip()]

    for site in sites:
        scene_dir = os.path.join(args.repo_root, "src", "app", "frontend", "static-assets", "scenes", site)
        meta_path = os.path.join(scene_dir, "scene.meta.json")
        glb_path = os.path.join(scene_dir, "model.glb")
        with open(meta_path, "r", encoding="utf-8") as f:
            smeta = json.load(f)
        tcfg = smeta.get("terrainConfig") or {}
        tnames = tcfg.get("nodeNames") or ["Terrain_FABDEM"]
        primary_name = tnames[0]

        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=glb_path)

        target_obj = None
        for obj in bpy.data.objects:
            if obj.type == "MESH" and obj.name == primary_name:
                target_obj = obj
                break
        if target_obj is None:
            # 兜底：选顶点数最多的地形类网格
            cands = [o for o in bpy.data.objects if o.type == "MESH" and "terrain" in o.name.lower()]
            if cands:
                target_obj = max(cands, key=lambda o: len(o.data.vertices))
        if target_obj is None:
            print(f"[{site}] WARNING: terrain mesh {primary_name} not found!")
            continue

        me = target_obj.data
        n_v = len(me.vertices)
        co = np.empty(n_v * 3, dtype=np.float32)
        me.vertices.foreach_get("co", co)
        pts = co.reshape(n_v, 3)

        # 应用世界矩阵，保证处于统一 Blender 坐标系 (bx=three.x, by=-three.z, bz=three.y)
        mw = np.asarray(target_obj.matrix_world, dtype=np.float32)
        pts_w = pts @ mw[:3, :3].T + mw[:3, 3]
        rgb = sample_material_rgb_on_mesh(target_obj, n_v)

        # 若存在 geo-splat.png（九甸峡/海甸峡等），优先使用模型主贴图即可；无贴图时保持中性值
        out_arr = np.concatenate([pts_w, rgb], axis=1).astype(np.float32)
        out_path = os.path.join(args.out_dir, f"{site}_terrain_verts_rgb.npy")
        np.save(out_path, out_arr)
        print(
            f"[{site}] {target_obj.name}: {n_v:,} verts | "
            f"bx=[{pts_w[:,0].min():.1f},{pts_w[:,0].max():.1f}] "
            f"by=[{pts_w[:,1].min():.1f},{pts_w[:,1].max():.1f}] "
            f"bz=[{pts_w[:,2].min():.1f},{pts_w[:,2].max():.1f}] | "
            f"rgb_mean={rgb.mean(axis=0).round(3).tolist()}"
        )


if __name__ == "__main__":
    main()
