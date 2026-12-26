#!/usr/bin/env python3
"""
ReservoirTwin 完整流域多尺度三维网格与纹理导出脚本（步骤 2：Blender 5.1 高速构建与 Draco GLB 导出）
使用 C 级 foreach_set 接口批量填充百万级顶点与三角面，避免 Python 循环瓶颈。
"""

import argparse
import json
import os
import sys
import time

import bpy
import numpy as np


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--in-dir", required=True, help="步骤 1 生成的 NPZ/纹理目录")
    parser.add_argument("--variants", default="180m,270m,500m,multi_res_mosaic", help="待导出方案列表")
    parser.add_argument("--draco-level", type=int, default=6, help="Draco 压缩等级 (0..10)")
    return parser.parse_args(argv)


def build_mesh_fast(name: str, verts: np.ndarray, uvs: np.ndarray, tris: np.ndarray):
    """利用 Blender foreach_set 零拷贝级别高速构建三角网格与 UV。"""
    mesh = bpy.data.meshes.new(name)
    n_v = int(verts.shape[0])
    n_t = int(tris.shape[0])
    if n_v == 0 or n_t == 0:
        return mesh

    mesh.vertices.add(n_v)
    mesh.vertices.foreach_set("co", verts.astype(np.float32).ravel())

    loop_indices = tris.astype(np.int32).ravel()
    mesh.loops.add(n_t * 3)
    mesh.loops.foreach_set("vertex_index", loop_indices)

    mesh.polygons.add(n_t)
    mesh.polygons.foreach_set("loop_start", np.arange(0, n_t * 3, 3, dtype=np.int32))
    mesh.polygons.foreach_set("loop_total", np.full(n_t, 3, dtype=np.int32))
    mesh.polygons.foreach_set("use_smooth", np.ones(n_t, dtype=np.bool_))

    uv_layer = mesh.uv_layers.new(name="UVMap")
    loop_uvs = uvs[loop_indices].astype(np.float32).ravel()
    uv_layer.data.foreach_set("uv", loop_uvs)

    mesh.update(calc_edges=False)
    return mesh


def make_terrain_material(mat_name: str, tex_path: str, roughness: float):
    mat = bpy.data.materials.new(mat_name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15

    if tex_path and os.path.exists(tex_path):
        tex = nt.nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.load(tex_path)
        img.pack()
        tex.image = img
        tex.extension = "EXTEND"
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (0.48, 0.45, 0.34, 1.0)

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_water_material(mat_name: str):
    mat = bpy.data.materials.new(mat_name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    # 龙羊峡库区基础翡翠碧蓝（Three.js 运行时会接管并升级为带水深渐变/动态波纹/透明度切换的自定义材质）
    bsdf.inputs["Base Color"].default_value = (0.06, 0.34, 0.36, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.14
    bsdf.inputs["Alpha"].default_value = 0.90
    mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "HASHED"
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_skirt_material(mat_name: str):
    mat = bpy.data.materials.new(mat_name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.11, 0.14, 0.18, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.94
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.10
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def export_variant(in_dir: str, variant: str, draco_level: int):
    npz_path = os.path.join(in_dir, f"{variant}_payload.npz")
    if not os.path.exists(npz_path):
        print(f"[SKIP] Missing {npz_path}")
        return None

    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    data = np.load(npz_path, allow_pickle=False)
    meta = json.loads(str(data["meta_json"]))

    for idx, m_info in enumerate(meta["meshes"]):
        verts = data[f"m{idx}_verts"]
        uvs = data[f"m{idx}_uvs"]
        tris = data[f"m{idx}_tris"]
        m_name = m_info["name"]
        mesh = build_mesh_fast(m_name, verts, uvs, tris)
        obj = bpy.data.objects.new(m_name, mesh)
        bpy.context.scene.collection.objects.link(obj)

        if m_info["role"] == "water":
            mat = make_water_material(f"Mat_{m_name}")
        elif m_info["role"] in ("river", "glow_curtain"):
            mat = make_water_material(f"Mat_{m_name}")
        elif m_info["role"] == "skirt":
            mat = make_skirt_material(f"Mat_{m_name}")
        else:
            tex_file = os.path.join(in_dir, m_info["texture"]) if m_info.get("texture") else ""
            mat = make_terrain_material(f"Mat_{m_name}", tex_file, float(m_info.get("roughness", 0.9)))
        obj.data.materials.append(mat)

    glb_path = os.path.join(in_dir, f"{variant}.glb")
    # 大尺度流域使用 16-bit 位置量化保证 580 km 范围下仍保留 ~9 m 内精度（中环另单独对象，各自局部包围盒量化精度 < 1 m！）
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=draco_level,
        export_draco_position_quantization=16,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    elapsed = round(time.time() - t0, 2)
    size_mb = round(os.path.getsize(glb_path) / (1024 * 1024), 2)
    print(f"[EXPORT] {variant}.glb -> {size_mb} MB in {elapsed}s (verts={meta['total_vertices']:,}, tris={meta['total_triangles']:,})")
    return {
        "variant": variant,
        "glb_path": glb_path,
        "glb_size_mb": size_mb,
        "export_sec": elapsed,
        "total_vertices": meta["total_vertices"],
        "total_triangles": meta["total_triangles"],
    }


def main():
    args = parse_args()
    variants = [v.strip() for v in args.variants.split(",") if v.strip()]
    results = {}
    for v in variants:
        res = export_variant(args.in_dir, v, args.draco_level)
        if res:
            results[v] = res
    out_json = os.path.join(args.in_dir, "export_summary.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print("EXPORT_SUMMARY:", json.dumps(results, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
