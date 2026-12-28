#!/usr/bin/env python3
r"""
ReservoirTwin 全部 9 座实景水库：合批/误连构件无损拆分与多节点元数据同步流水线

运行方式（在 Windows PowerShell 中调用 Blender 5.1 后台执行）：
    & "D:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python-exit-code 1 --python "D:\a_lp\ReservoirTwin\src\workflow\basin_scene\07_split_merged_dam_parts.py"

严格遵循：
1. 始终以 runtime/backup/src/app/frontend/static-assets/scenes/<site>/model.glb 为只读源（确保幂等可重跑）；
2. 仅拆分拓扑连通岛（loose islands），绝不撕裂单个几何体，且每个拆分网格严格断言 poly_after == poly_before（100% 几何零丢失）；
3. 保留原有材质槽、UV、法线、变换与 16-bit Draco 压缩，绝不修改任何闸门（Gate__/SpillwayGate_）、水体（Water_）或地形节点；
4. 同步更新全部 9 站 scene.meta.json（支持 nodeNames 多节点同楼联动高亮，为拆分出的新设施自动生成精准 cameraConfig.partViews）；
5. 公伯峡无需改动 GLB，仅做 scene.meta.json 多节点补绑与遗漏独立设施补全。
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Callable

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
SCENES_ROOT = REPO_ROOT / "src/app/frontend/static-assets/scenes"
BACKUP_ROOT = REPO_ROOT / "runtime/backup/src/app/frontend/static-assets/scenes"
REPORT_PATH = REPO_ROOT / "runtime/runs/20261228_asset_audit/split_execution_report.json"

RuleFn = Callable[[float, float, float, np.ndarray, np.ndarray], bool]


def compute_loose_islands_three(obj: bpy.types.Object) -> tuple[list[list[int]], list[tuple[float, float, float, np.ndarray, np.ndarray]]]:
    """
    返回 (islands_poly_indices, islands_stats):
    - 按顶点连通关系划分 loose islands，再把每个多边形归入其首顶点所属连通岛；
    - 每个岛的包围盒与质心均转换至 Three.js 世界坐标 (tx = bx, ty = bz, tz = -by)。
    """
    mesh = obj.data
    nv = len(mesh.vertices)
    np_ = len(mesh.polygons)
    if nv == 0 or np_ == 0:
        return [], []

    mw = np.array(obj.matrix_world, dtype=np.float64)
    co = np.empty(nv * 3, dtype=np.float64)
    mesh.vertices.foreach_get("co", co)
    co = co.reshape((nv, 3)) @ mw[:3, :3].T + mw[:3, 3]
    pts = np.column_stack([co[:, 0], co[:, 2], -co[:, 1]])

    parent = list(range(nv))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    ne = len(mesh.edges)
    if ne > 0:
        ek = np.empty(ne * 2, dtype=np.int32)
        mesh.edges.foreach_get("vertices", ek)
        for a, b in zip(ek[0::2].tolist(), ek[1::2].tolist()):
            ra = find(a)
            rb = find(b)
            if ra != rb:
                parent[rb] = ra

    root_to_verts: dict[int, list[int]] = {}
    v_roots = [find(i) for i in range(nv)]
    for vi, r in enumerate(v_roots):
        root_to_verts.setdefault(r, []).append(vi)

    root_to_polys: dict[int, list[int]] = {}
    for poly in mesh.polygons:
        r = v_roots[poly.vertices[0]]
        root_to_polys.setdefault(r, []).append(poly.index)

    islands_polys: list[list[int]] = []
    islands_stats: list[tuple[float, float, float, np.ndarray, np.ndarray]] = []
    for r, plist in root_to_polys.items():
        vlist = root_to_verts[r]
        arr = pts[vlist]
        mn = arr.min(axis=0)
        mx = arr.max(axis=0)
        ctr = 0.5 * (mn + mx)
        islands_polys.append(plist)
        islands_stats.append((float(ctr[0]), float(ctr[1]), float(ctr[2]), mn, mx))
    return islands_polys, islands_stats


def split_mesh_by_rules(
    src_name: str,
    rules: list[tuple[str, RuleFn]],
    default_target: str,
    unparent_all: bool = True,
) -> dict[str, int]:
    """
    按空间规则将 src_name 网格的连通岛无损分拆为多个独立 Blender Mesh 对象。
    返回 {target_name: poly_count}，严格断言总多边形数 100% 守恒。
    """
    orig = bpy.data.objects.get(src_name)
    if orig is None or orig.type != "MESH":
        raise RuntimeError(f"未找到待拆分网格: {src_name}")

    orig_polys = len(orig.data.polygons)
    orig_world = orig.matrix_world.copy()
    orig_parent = orig.parent
    orig_colls = list(orig.users_collection)

    islands_polys, islands_stats = compute_loose_islands_three(orig)
    buckets: dict[str, set[int]] = {}
    for plist, (tx, ty, tz, mn, mx) in zip(islands_polys, islands_stats):
        chosen = default_target
        for tname, fn in rules:
            if fn(tx, ty, tz, mn, mx):
                chosen = tname
                break
        buckets.setdefault(chosen, set()).update(plist)

    total_assigned = sum(len(s) for s in buckets.values())
    if total_assigned != orig_polys:
        raise RuntimeError(f"{src_name} 拆分前后多边形不守恒: {total_assigned} != {orig_polys}")

    # 先重命名原对象占位，允许某个目标沿用原名
    orig.name = f"__TMP_OLD_{src_name}"
    orig.data.name = f"__TMP_OLD_{src_name}_Mesh"

    created_counts: dict[str, int] = {}
    for tname, keep_set in buckets.items():
        if not keep_set:
            continue
        new_obj = orig.copy()
        new_mesh = orig.data.copy()
        new_obj.data = new_mesh
        new_obj.name = tname
        new_mesh.name = f"{tname}_Mesh"

        for coll in orig_colls:
            coll.objects.link(new_obj)

        if unparent_all:
            new_obj.parent = None
            new_obj.matrix_world = orig_world.copy()
        else:
            new_obj.parent = orig_parent
            new_obj.matrix_local = orig.matrix_local.copy()

        # 用 bmesh 精准删除非本桶面并清理悬空顶点（100% 保留材质槽、UV 与法线）
        bm = bmesh.new()
        bm.from_mesh(new_mesh)
        bm.faces.ensure_lookup_table()
        del_faces = [f for f in bm.faces if f.index not in keep_set]
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context="FACES")
        orphan_edges = [e for e in bm.edges if len(e.link_faces) == 0]
        if orphan_edges:
            bmesh.ops.delete(bm, geom=orphan_edges, context="EDGES")
        orphan_verts = [v for v in bm.verts if len(v.link_faces) == 0]
        if orphan_verts:
            bmesh.ops.delete(bm, geom=orphan_verts, context="VERTS")
        bm.to_mesh(new_mesh)
        bm.free()
        new_mesh.update()
        created_counts[tname] = len(new_mesh.polygons)

    # 删除临时旧对象与数据块
    old_mesh = orig.data
    bpy.data.objects.remove(orig, do_unlink=True)
    if old_mesh.users == 0:
        bpy.data.meshes.remove(old_mesh)

    if sum(created_counts.values()) != orig_polys:
        raise RuntimeError(f"{src_name} 实际输出多边形不守恒: {sum(created_counts.values())} != {orig_polys}")
    return created_counts


def unparent_keep_world(obj_name: str) -> None:
    obj = bpy.data.objects.get(obj_name)
    if obj and obj.parent is not None:
        mw = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = mw


def get_nodes_bbox_three(node_names: list[str]) -> tuple[np.ndarray, np.ndarray] | None:
    """计算一组节点（含其子网格）在 Three.js 世界坐标下的精确包围盒。"""
    all_pts = []
    visited = set()

    def collect(o: bpy.types.Object):
        if o.name in visited:
            return
        visited.add(o.name)
        if o.type == "MESH" and len(o.data.vertices) > 0:
            nv = len(o.data.vertices)
            mw = np.array(o.matrix_world, dtype=np.float64)
            co = np.empty(nv * 3, dtype=np.float64)
            o.data.vertices.foreach_get("co", co)
            co = co.reshape((nv, 3)) @ mw[:3, :3].T + mw[:3, 3]
            pts = np.column_stack([co[:, 0], co[:, 2], -co[:, 1]])
            all_pts.append(pts)
        for ch in o.children:
            collect(ch)

    for nm in node_names:
        o = bpy.data.objects.get(nm)
        if o is not None:
            collect(o)
    if not all_pts:
        return None
    cat = np.concatenate(all_pts, axis=0)
    return cat.min(axis=0), cat.max(axis=0)


def build_terrain_bvhs() -> list[BVHTree]:
    """为当前场景中的 DEM/峡谷地形构建 BVH，用于镜头防山体遮挡检测。"""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvhs: list[BVHTree] = []
    for o in bpy.data.objects:
        if o.type == "MESH" and any(k in o.name.lower() for k in ("terrain", "canyon", "dem")):
            eo = o.evaluated_get(depsgraph)
            mesh = eo.to_mesh()
            mesh.transform(o.matrix_world)
            if len(mesh.polygons) > 0:
                bvhs.append(
                    BVHTree.FromPolygons(
                        [v.co.copy() for v in mesh.vertices],
                        [tuple(p.vertices) for p in mesh.polygons],
                    )
                )
            eo.to_mesh_clear()
    return bvhs


def auto_part_view(
    mn: np.ndarray,
    mx: np.ndarray,
    prefer_upstream: bool = False,
    terrain_bvhs: list[BVHTree] | None = None,
) -> dict[str, list[float]]:
    """根据构件真实 Three.js 包围盒生成清晰无山体遮挡的三维对焦镜头。"""
    ctr = 0.5 * (mn + mx)
    sz = mx - mn
    span = float(np.linalg.norm(sz))
    dist = float(np.clip(span * 1.35, 58.0, 290.0))
    z_sign = 1.0 if prefer_upstream else -1.0
    x_pref = -1.0 if ctr[0] >= 0 else 1.0

    # 候选观测方位：(x_ratio, y_ratio, z_ratio)，优先选河谷开阔侧 + 无山体遮挡
    candidates = [
        (0.52 * x_pref, 0.42, 0.80 * z_sign),
        (0.75 * x_pref, 0.62, 0.85 * z_sign),
        (0.92 * x_pref, 0.78, 0.72 * z_sign),
        (0.35 * x_pref, 0.90, 0.95 * z_sign),
        (-0.45 * x_pref, 0.72, 0.85 * z_sign),
        (0.50 * x_pref, 1.15, 0.65 * z_sign),
    ]

    def three_to_bl(v: np.ndarray) -> Vector:
        return Vector((float(v[0]), float(-v[2]), float(v[1])))

    def is_clear(cam_three: np.ndarray) -> bool:
        if not terrain_bvhs:
            return True
        p_cam = three_to_bl(cam_three)
        # 目标点取构件中上部，避免地面基础略埋入地形触发误判
        aim_three = np.array([ctr[0], ctr[1] + sz[1] * 0.25, ctr[2]])
        p_aim = three_to_bl(aim_three)
        # 1) 相机本身必须高于脚下地形 >= 14 m
        for bvh in terrain_bvhs:
            loc, *_ = bvh.ray_cast(Vector((p_cam.x, p_cam.y, 5000.0)), Vector((0.0, 0.0, -1.0)), 10000.0)
            if loc is not None and p_cam.z < loc.z + 14.0:
                return False
        # 2) 视线从相机到构件中上部不被地形截断
        d = p_aim - p_cam
        length = d.length
        if length > 8.0:
            direction = d.normalized()
            for bvh in terrain_bvhs:
                loc, *_ = bvh.ray_cast(p_cam, direction, length - 6.0)
                if loc is not None:
                    return False
        return True

    chosen = None
    for xr, yr, zr in candidates:
        cand = np.array([
            ctr[0] + dist * xr,
            max(ctr[1] + dist * yr, float(mx[1]) + 16.0),
            ctr[2] + dist * zr,
        ])
        if is_clear(cand):
            chosen = cand
            break
    if chosen is None:
        chosen = np.array([
            ctr[0] + dist * 0.55 * x_pref,
            max(ctr[1] + dist * 0.95, float(mx[1]) + 28.0),
            ctr[2] + dist * 0.75 * z_sign,
        ])
    return {
        "position": [round(float(v), 1) for v in chosen],
        "focus": [round(float(v), 1) for v in ctr],
    }


def make_part(
    pid: str,
    name: str,
    category: str,
    description: str,
    node_names: list[str],
) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": pid,
        "name": name,
        "category": category,
        "description": description,
        "nodeName": node_names[0],
    }
    if len(node_names) > 1:
        item["nodeNames"] = node_names
    return item


# ==============================================================================
# 各站拆分逻辑与完整 damParts 清单定义
# ==============================================================================

def process_jiudianxia(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    splits["Part__dam-crest_trim"] = split_mesh_by_rules(
        "Part__dam-crest_trim",
        rules=[
            ("Part__intake-tower_guardrail", lambda tx, ty, tz, mn, mx: tz >= 10.0),
        ],
        default_target="Part__dam-crest_trim",
        unparent_all=True,
    )
    # 将拆出的护栏挂到 intake-tower 多节点列表中，避免坝顶高亮 145 m 外库岸公路
    new_parts = []
    for p in meta["damParts"]:
        cp = dict(p)
        if cp["id"] == "dam-crest":
            cp["nodeNames"] = ["Part__dam-crest", "Part__dam-crest_trim"]
        elif cp["id"] == "intake-tower":
            cp["nodeNames"] = [
                "Part__intake-tower",
                "Part__intake-tower_glass",
                "Part__intake-tower_road",
                "Part__intake-tower_roof",
                "Part__intake-tower_stripe",
                "Part__intake-tower_wall",
                "Part__intake-tower_guardrail",
            ]
        new_parts.append(cp)
    return splits, new_parts, set()


def process_haidianxia(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    # 1) 解除西南盘山进场公路与非溢流坝的父子绑定，避免点大坝顺带亮 251 m 上山白路
    unparent_keep_world("Part__gravity-dam_sw_road")
    # 2) 将室外升压站构架与 100 m 外西坡 2 座高压出线铁塔拆开
    splits["Part__switchyard_gantry"] = split_mesh_by_rules(
        "Part__switchyard_gantry",
        rules=[
            ("Part__hv-towers", lambda tx, ty, tz, mn, mx: tx >= -1090.0),
        ],
        default_target="Part__switchyard_gantry",
        unparent_all=True,
    )
    new_parts = []
    for p in meta["damParts"]:
        if p["id"] in ("hv-towers", "access-road"):
            continue
        cp = dict(p)
        if cp["id"] == "switchyard":
            cp["nodeNames"] = ["Part__switchyard", "Part__switchyard_gantry"]
            cp["description"] = "紧邻副厂房西南侧下台地的 110 kV 室外升压站，含主变场地与 3 排门型出线构架。"
        new_parts.append(cp)
        if cp["id"] == "switchyard":
            new_parts.append(make_part(
                "hv-towers",
                "110 kV 西坡高压输电铁塔",
                "变电设施",
                "矗立于锁林升压站西侧山坡的两座 110 kV 镀锌钢高压出线铁塔。",
                ["Part__hv-towers"],
            ))
        elif cp["id"] == "gravity-dam":
            new_parts.append(make_part(
                "access-road",
                "右岸西南盘山进场公路",
                "巡检交通",
                "衔接海甸峡右岸非溢流坝肩的 250 m 盘山混凝土进场交通路。",
                ["Part__gravity-dam_sw_road"],
            ))
    return splits, new_parts, {"hv-towers", "access-road"}


def process_longyangxia(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    # 1) 拆开下游左岸开关站与 654 m 外上游龙羊峡镇民房
    splits["Part__switchyard"] = split_mesh_by_rules(
        "Part__switchyard",
        rules=[
            ("Split__longyangxia_town", lambda tx, ty, tz, mn, mx: tz >= 0.0),
        ],
        default_target="Split__switchyard_hall",
    )
    # 2) 拆开左右两岸相距 435 m 的重力墩与副坝
    splits["Part__gravity-blocks"] = split_mesh_by_rules(
        "Part__gravity-blocks",
        rules=[
            ("Split__left_gravity_block", lambda tx, ty, tz, mn, mx: tx < 0.0),
        ],
        default_target="Split__right_gravity_block",
    )
    # 3) 拆开 4 台分布跨度 325 m 的启闭机（尾水门机 / 右岸溢洪道门机 / 主坝顶门机）
    splits["Part__dam-cranes"] = split_mesh_by_rules(
        "Part__dam-cranes",
        rules=[
            ("Split__tailrace_crane", lambda tx, ty, tz, mn, mx: ty < 80.0),
            ("Split__spillway_crane", lambda tx, ty, tz, mn, mx: tx > 150.0),
        ],
        default_target="Split__dam_crest_cranes",
    )
    # 4) 拆开厂顶 330 kV 出线构架与两岸山坡高压铁塔（跨度 361 m）
    splits["Part__pylons-gis"] = split_mesh_by_rules(
        "Part__pylons-gis",
        rules=[
            ("Split__gis_roof_gantry", lambda tx, ty, tz, mn, mx: ty < 100.0),
        ],
        default_target="Split__hv_pylons",
    )
    # 5) 拆开坝顶交通桥+电梯竖井塔 与 坝身下游面水平廊道
    splits["Part__dam-crest"] = split_mesh_by_rules(
        "Part__dam-crest",
        rules=[
            ("Split__dam_galleries", lambda tx, ty, tz, mn, mx: ty < 125.0),
        ],
        default_target="Split__dam_crest_bridge",
    )

    gate_parts = [dict(p) for p in meta["damParts"] if p["id"].startswith("gate-")]
    new_parts = [
        make_part(
            "dam-arch",
            "178 m 混凝土重力拱坝",
            "挡水枢纽",
            "18 坝段定圆心定半径重力拱坝（上部深灰褐风化带、横向悬臂检修廊道与竖向分缝）。",
            ["Part__dam-arch", "Split__dam_galleries"],
        ),
        make_part(
            "dam-crest",
            "坝顶交通桥与双电梯竖井塔",
            "巡检交通",
            "2610.0 m 弧形坝顶交通桥面、防浪墙及两座对称尖顶电梯竖井塔楼。",
            ["Split__dam_crest_bridge"],
        ),
        make_part(
            "gravity-blocks",
            "右岸重力墩与副坝",
            "挡水枢纽",
            "右岸重力墩及衔接溢洪道的混凝土重力副坝段。",
            ["Split__right_gravity_block"],
        ),
        make_part(
            "left-gravity-block",
            "左岸重力墩与副坝",
            "挡水枢纽",
            "左岸重力墩与连接左坝肩山体的混凝土重力副坝段。",
            ["Split__left_gravity_block"],
        ),
        make_part(
            "right-spillway",
            "右岸 2 孔泄槽式溢洪道",
            "泄洪设施",
            "右岸高陡泄槽与挑流鼻坎，布置 1–2 号表孔溢洪闸门。",
            ["Part__right-spillway"],
        ),
        make_part(
            "left-spillway",
            "左岸挑流槽与贴崖锚固大护坡",
            "泄洪设施",
            "左岸高孔挑流溢洪槽（3 号闸门）及紧贴左岸陡崖的锚固护坡工程。",
            ["Part__left-spillway"],
        ),
        make_part(
            "mid-outlets",
            "11/12 号坝段深底孔闸室与泄槽",
            "泄洪设施",
            "拱坝中部深孔泄水与底孔排沙闸室高塔及坝后陡坡泄槽（4–5 号闸门）。",
            ["Part__mid-outlets", "Part__mid-outlets-chute"],
        ),
        make_part(
            "powerhouse",
            "坝后 1,280 MW 混合式发电厂房",
            "发电设施",
            "紧靠拱坝下游趾部布置的 4×320 MW 坝后地面主厂房、中控副厂房与尾水孔槽。",
            ["Part__powerhouse", "Part__powerhouse-ctrl", "Part__building-roofs", "Part__tailrace-slots"],
        ),
        make_part(
            "dam-cranes",
            "主坝坝顶门式启闭机",
            "启闭设备",
            "布置于拱坝坝顶轨道上的大型镂空门式启闭机。",
            ["Split__dam_crest_cranes"],
        ),
        make_part(
            "spillway-crane",
            "右岸溢洪道门式启闭机",
            "启闭设备",
            "专用于启闭右岸 2 孔表孔泄槽溢洪道检修与工作闸门的门式启闭机。",
            ["Split__spillway_crane"],
        ),
        make_part(
            "tailrace-crane",
            "厂后尾水门式启闭机",
            "启闭设备",
            "布置于主厂房下游尾水平台、用于启闭 4 台机组尾水闸门的门式启闭机。",
            ["Split__tailrace_crane"],
        ),
        make_part(
            "pylons-gis",
            "厂顶 330 kV 出线构架与母线",
            "变电设施",
            "主厂房顶部 330 kV 钢结构出线门型构架、GIS 铝母线筒与主变防火墙。",
            ["Split__gis_roof_gantry", "Part__gis-busducts", "Part__transformer-firewalls"],
        ),
        make_part(
            "hv-pylons",
            "两岸 330 kV 高压输电铁塔",
            "变电设施",
            "矗立于左右两岸坝肩山脊的 330 kV 高压跨谷输电终端铁塔。",
            ["Split__hv_pylons"],
        ),
        make_part(
            "switchyard",
            "下游左岸 330 kV 升压开关站",
            "变电设施",
            "位于下游左岸台地的 330 kV 升压开关站厂房、场地与配套屋面设施。",
            ["Split__switchyard_hall", "Part__switchyard-roof", "Part__switchyard-pad", "Part__switchyard-red"],
        ),
        make_part(
            "stilling-basin",
            "下游消力池与尾水护岸",
            "消能结构",
            "承接深底孔下泄水流与机组发电尾水的下游左右岸混凝土导墙与护岸。",
            ["Part__stilling-basin"],
        ),
        make_part(
            "downstream-bridge-near",
            "近坝下游跨河交通桥",
            "下游设施",
            "位于消力池下游侧的厂区内部跨河交通桥梁。",
            ["Part__downstream-bridge-near"],
        ),
        make_part(
            "downstream-bridge",
            "龙羊峡黄河双塔悬索吊桥",
            "下游设施",
            "跨越黄河峡谷的双塔悬索钢缆公路吊桥。",
            ["Part__downstream-bridge", "Part__bridge-cables"],
        ),
        make_part(
            "downstream-gallery-road",
            "下游沿崖防落石明洞与护岸公路",
            "巡检交通",
            "沿下游峡谷两岸峭壁修建的防落石明洞与对外交通公路。",
            ["Part__downstream-gallery-road"],
        ),
        make_part(
            "longyangxia-town",
            "上游龙羊峡镇建筑群",
            "附属建筑",
            "坐落于大坝上游左岸高台地的龙羊峡镇区建筑（与下游开关站独立）。",
            ["Split__longyangxia_town", "Part__town-roofs"],
        ),
    ] + gate_parts
    refresh_views = {
        "gravity-blocks", "left-gravity-block", "dam-cranes", "spillway-crane",
        "tailrace-crane", "pylons-gis", "hv-pylons", "switchyard",
        "downstream-bridge-near", "longyangxia-town",
    }
    return splits, new_parts, refresh_views


def process_laxiwa(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    # 1) 拆开 StructConcrete（水垫塘二道坝 / 进水口基础 / GIS 基础 / 拱坝廊道 / 坝顶居中 5 孔溢洪闸墩 / 坝顶交通混凝土）
    splits["StructConcrete"] = split_mesh_by_rules(
        "StructConcrete",
        rules=[
            ("Split__plunge_pool", lambda tx, ty, tz, mn, mx: ty < 45.0 and tz < -20.0),
            ("Split__intake_concrete", lambda tx, ty, tz, mn, mx: tx > 125.0 and tz > 55.0),
            ("Split__gis_foundation", lambda tx, ty, tz, mn, mx: tx > 210.0 and tz < 0.0),
            ("Split__arch_galleries", lambda tx, ty, tz, mn, mx: ty < 180.0 and ty >= 45.0 and abs(tx) <= 185.0 and tz < 15.0),
            ("Split__spillway_piers", lambda tx, ty, tz, mn, mx: abs(tx) <= 55.0 and tz > -45.0 and tz < 35.0),
        ],
        default_target="Split__dam_crest_concrete",
    )
    # 2) 拆开 PrecastLight（纠正原错绑！实际为右岸 2 栋 750 kV GIS 开关站主楼 + 右岸进水口控制楼）
    splits["PrecastLight"] = split_mesh_by_rules(
        "PrecastLight",
        rules=[
            ("Split__intake_hall_wall", lambda tx, ty, tz, mn, mx: tz > 50.0),
        ],
        default_target="Split__gis_hall_walls",
    )
    # 3) 拆开 ArchGlass（进水口控制楼玻璃 / GIS 主楼玻璃 / 坝顶门机驾驶室玻璃）
    splits["ArchGlass"] = split_mesh_by_rules(
        "ArchGlass",
        rules=[
            ("Split__intake_hall_glass", lambda tx, ty, tz, mn, mx: tz > 50.0),
            ("Split__gis_hall_glass", lambda tx, ty, tz, mn, mx: tx > 210.0),
        ],
        default_target="Split__crane_cab_glass",
    )
    # 4) 拆开 CraneAmber（坝顶门机 vs 178 m 外右岸进水口门机）
    splits["CraneAmber"] = split_mesh_by_rules(
        "CraneAmber",
        rules=[
            ("Split__intake_crane", lambda tx, ty, tz, mn, mx: tz > 50.0),
        ],
        default_target="Split__dam_crest_crane",
    )
    # 5) 拆开 GalvSteel（仅抽离右岸 2 座 750 kV 铁塔与 GIS 构架；其余零散护栏设为不可点击装饰）
    splits["GalvSteel"] = split_mesh_by_rules(
        "GalvSteel",
        rules=[
            ("Split__hv_towers", lambda tx, ty, tz, mn, mx: tx > 315.0),
            ("Split__gis_gantry_steel", lambda tx, ty, tz, mn, mx: tx > 220.0 and tx <= 315.0 and tz < -20.0),
        ],
        default_target="Split__galv_decor_misc",
    )
    # 6) 拆开 DarkSteel（5 孔表深孔闸门 / 坝顶交通护栏 / 进水口拦污栅钢构 / 架空高压导线[不点]）
    splits["DarkSteel"] = split_mesh_by_rules(
        "DarkSteel",
        rules=[
            ("Split__hv_conductors_decor", lambda tx, ty, tz, mn, mx: tx > 270.0),
            ("Split__intake_steel", lambda tx, ty, tz, mn, mx: tx > 125.0 and tz > 80.0),
            ("Split__spillway_gates_steel", lambda tx, ty, tz, mn, mx: abs(tx) < 42.0 and tz > -22.0 and tz < 15.0 and ty < 210.0),
            ("Split__crest_crane_steel", lambda tx, ty, tz, mn, mx: tx > 45.0 and tx < 80.0 and ty > 218.0 and tz < 0.0),
        ],
        default_target="Split__dam_crest_rails",
    )

    new_parts = [
        make_part(
            "dam-arch",
            "250 m 抛物线双曲薄拱坝",
            "挡水枢纽",
            "拉西瓦 250 m 级混凝土双曲拱坝（坝顶高程 2460 m、正常蓄水位 2452 m），含坝身下游面 3 道水平检修马道。",
            ["ArchDamShell", "Split__arch_galleries"],
        ),
        make_part(
            "spillway-chute",
            "坝顶 3 表孔与 2 深孔挑流闸墩",
            "泄洪设施",
            "拱坝坝顶对称布置的 3 个泄洪表孔闸墩、2 个深孔挑流鼻坎与溢流堰混凝土结构。",
            ["Split__spillway_piers"],
        ),
        make_part(
            "intake-gates",
            "表深孔 5 孔泄洪弧形闸门",
            "启闭设备",
            "拱坝 3 个表孔与 2 个深孔分层挑流泄洪工作弧形钢闸门。",
            ["Split__spillway_gates_steel"],
        ),
        make_part(
            "stilling-basin",
            "下游水垫塘与二道坝",
            "消能结构",
            "承接拱坝高水头表深孔挑流空中碰撞消能的水垫塘混凝土护坦、边墙与下游二道坝。",
            ["Split__plunge_pool"],
        ),
        make_part(
            "dam-crest",
            "坝顶交通桥与钢护栏",
            "巡检交通",
            "贯通 460 m 拱坝坝顶的 2460 m 高程交通桥面、两岸防浪墙与安全钢护栏。",
            ["Split__dam_crest_concrete", "Split__dam_crest_rails"],
        ),
        make_part(
            "dam-cranes",
            "坝顶门式启闭机",
            "启闭设备",
            "沿拱坝坝顶轨道运行的琥珀色门式启闭机（负责坝身表深孔检修门启闭）。",
            ["Split__dam_crest_crane", "Split__crane_cab_glass", "Split__crest_crane_steel"],
        ),
        make_part(
            "intake-tower",
            "右岸引水进水口与控制楼",
            "取水设施",
            "位于右岸库区山体的 4,200 MW 地下厂房引水隧洞进水口混凝土塔体、拦污栅钢构与控制楼。",
            ["Split__intake_concrete", "Split__intake_hall_wall", "Split__intake_hall_glass", "Split__intake_steel"],
        ),
        make_part(
            "intake-crane",
            "右岸进水口门式启闭机",
            "启闭设备",
            "布置于右岸引水进水口平台上的专用门式启闭机。",
            ["Split__intake_crane"],
        ),
        make_part(
            "gis-station",
            "右岸 750 kV 气体绝缘开关站",
            "变电设施",
            "右岸高台地两栋平行布置的 750 kV 室内 GIS 开关站主楼、幕墙玻璃与出线构架。",
            ["Split__gis_hall_walls", "Split__gis_hall_glass", "Split__gis_foundation", "Split__gis_gantry_steel"],
        ),
        make_part(
            "transmission",
            "750 kV 高压出线铁塔",
            "变电设施",
            "矗立于右岸山脊的两座 750 kV 镀锌钢高压输电出线铁塔。",
            ["Split__hv_towers"],
        ),
        make_part(
            "sign-wall",
            "左坝肩枢纽标识牌",
            "附属设施",
            "矗立于左坝肩山坡的拉西瓦水电站巨幅标识标语。",
            ["SignLaxiwa"],
        ),
    ]
    refresh_views = {
        "spillway-chute", "intake-gates", "stilling-basin", "dam-crest",
        "dam-cranes", "intake-tower", "intake-crane", "gis-station", "transmission",
    }
    return splits, new_parts, refresh_views


def process_liujiaxia(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    # 1) 拆开坝后主厂房 vs 154 m 外左岸岸边厂房
    splits["Part__powerhouse-hybrid"] = split_mesh_by_rules(
        "Part__powerhouse-hybrid",
        rules=[
            ("Split__powerhouse_left", lambda tx, ty, tz, mn, mx: tz <= -140.0),
        ],
        default_target="Split__powerhouse_main",
    )
    # 2) 拆开左右岸相距 298 m 的两座开关站
    splits["Part__gis-halls"] = split_mesh_by_rules(
        "Part__gis-halls",
        rules=[
            ("Split__gis_right", lambda tx, ty, tz, mn, mx: tx >= 0.0),
        ],
        default_target="Split__gis_left",
    )
    # 3) 拆开右岸 3 孔溢洪道 vs 294 m 外左岸泄洪洞出口
    splits["Part__spillway-3bay"] = split_mesh_by_rules(
        "Part__spillway-3bay",
        rules=[
            ("Split__spillway_left_outlet", lambda tx, ty, tz, mn, mx: tx < 0.0),
        ],
        default_target="Split__spillway_right",
    )
    # 4) 拆开 Part__dam-aux-crest（主坝下游廊道 / 452 m 外右岸副坝 / 主坝顶及坝肩副坝）
    splits["Part__dam-aux-crest"] = split_mesh_by_rules(
        "Part__dam-aux-crest",
        rules=[
            ("Split__dam_galleries", lambda tx, ty, tz, mn, mx: ty < 90.0 and tz < -30.0),
            ("Split__aux_dam_right", lambda tx, ty, tz, mn, mx: tx > 395.0),
        ],
        default_target="Split__dam_crest_aux",
    )
    # 5) 拆开 3 台相距 433 m 的启闭机（坝后尾水门机 / 右岸溢洪道门机 / 主坝顶门机）
    splits["Part__dam-cranes"] = split_mesh_by_rules(
        "Part__dam-cranes",
        rules=[
            ("Split__tailrace_crane", lambda tx, ty, tz, mn, mx: ty < 80.0),
            ("Split__spillway_crane", lambda tx, ty, tz, mn, mx: tx > 200.0),
        ],
        default_target="Split__crest_crane",
    )

    gate_parts = [dict(p) for p in meta["damParts"] if p["id"].startswith("gate-")]
    new_parts = [
        make_part(
            "dam-gravity",
            "147 m 混凝土重力坝（10 坝段）",
            "挡水枢纽",
            "刘家峡 147 m 高混凝土重力主坝与下游面水平检修廊道。",
            ["Part__dam-gravity", "Split__dam_galleries"],
        ),
        make_part(
            "dam-aux-crest",
            "主坝坝顶交通与两岸混凝土副坝",
            "巡检交通",
            "贯通主坝与两岸坝肩的坝顶交通道路及混凝土副坝段。",
            ["Split__dam_crest_aux"],
        ),
        make_part(
            "aux-dam-right",
            "右岸远端混凝土副坝",
            "挡水枢纽",
            "衔接右岸黄土心墙堆石副坝的混凝土挡水副坝段。",
            ["Split__aux_dam_right"],
        ),
        make_part(
            "loess-rockfill-aux",
            "右岸 395.25 m 黄土心墙堆石副坝",
            "挡水枢纽",
            "位于右岸垭口的黄土心墙堆石副坝。",
            ["Part__loess-rockfill-aux"],
        ),
        make_part(
            "spillway-3bay",
            "右岸 3 孔溢洪道与泄槽",
            "泄洪设施",
            "右岸 3 孔开敞式溢洪道（1–3 号闸门）、长陡槽与末端挑流鼻坎。",
            ["Split__spillway_right"],
        ),
        make_part(
            "left-outlet",
            "左岸泄洪洞出口构筑物",
            "泄洪设施",
            "位于左岸下游河岸的泄洪隧洞出口挑流与消能构筑物。",
            ["Split__spillway_left_outlet"],
        ),
        make_part(
            "powerhouse-hybrid",
            "坝后主发电厂房",
            "发电设施",
            "紧靠重力坝下游趾部的地面主发电厂房与坝后压力管道（原模型中埋于山体内部的左岸暗盒已剥离，不随主厂房误高亮）。",
            ["Split__powerhouse_main"],
        ),
        make_part(
            "tailrace-structure",
            "5 机尾水出口与护坦",
            "发电设施",
            "坝后 5 台机组尾水出口导墙、栏杆与下游护坦。",
            ["Part__tailrace-structure", "Part__tailrace-rails"],
        ),
        make_part(
            "gis-halls",
            "厂顶 330/220 kV 气体绝缘母线出线",
            "变电设施",
            "布置于主发电厂房屋顶的 330/220 kV 气体绝缘铝母线筒及高压出线引接段。",
            ["Part__gis-busducts"],
        ),
        make_part(
            "hv-pylons",
            "330 kV 高压出线铁塔群",
            "变电设施",
            "跨越黄河峡谷的两岸 330 kV 高压输电终端铁塔。",
            ["Part__hv-pylons"],
        ),
        make_part(
            "dam-cranes",
            "主坝坝顶门式启闭机",
            "启闭设备",
            "布置于重力坝坝顶轨道的门式启闭机。",
            ["Split__crest_crane"],
        ),
        make_part(
            "spillway-crane",
            "右岸溢洪道门式启闭机",
            "启闭设备",
            "布置于右岸 3 孔溢洪道闸室顶部的门式启闭机。",
            ["Split__spillway_crane"],
        ),
        make_part(
            "tailrace-crane",
            "坝后尾水门式启闭机",
            "启闭设备",
            "布置于坝后厂房尾水平台的门式启闭机。",
            ["Split__tailrace_crane"],
        ),
        make_part(
            "s105-bridge-road",
            "S105 刘兰公路与下游跨河大桥",
            "下游设施",
            "穿越枢纽下游的 S105 省道及跨黄河公路大桥。",
            ["Part__s105-bridge-road"],
        ),
    ] + gate_parts
    refresh_views = {
        "dam-aux-crest", "aux-dam-right", "spillway-3bay", "left-outlet",
        "powerhouse-hybrid", "gis-halls",
        "hv-pylons", "dam-cranes", "spillway-crane", "tailrace-crane",
    }
    return splits, new_parts, refresh_views


def process_gongboxia(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    # 公伯峡 42 个 GLB 节点本身已 100% 语义独立，仅补全多节点绑定与 4 个遗漏独立设施
    gate_parts = [dict(p) for p in meta["damParts"] if p["id"].startswith("gate-")]
    new_parts = [
        make_part(
            "rockfill-slope",
            "132.2 m 混凝土面板堆石坝体",
            "挡水枢纽",
            "公伯峡 132.2 m 高混凝土面板堆石坝下游堆石坝体与心墙结构。",
            ["Dam_CFRD_DownstreamFace", "Dam_Core"],
        ),
        make_part(
            "upstream-face",
            "上游混凝土防渗面板",
            "防渗结构",
            "铺设于大坝上游坡面的混凝土防渗面板。",
            ["Dam_CFRD_UpstreamFace"],
        ),
        make_part(
            "dam-crest",
            "2010 m 坝顶沥青公路与防浪墙",
            "巡检交通",
            "长 468 m、高程 2010 m 的坝顶沥青道路及上游防浪墙护栏。",
            ["Dam_Crest_Road", "Dam_Parapet_Walls"],
        ),
        make_part(
            "spillway-chute",
            "左岸两孔开敞式溢洪道",
            "泄洪设施",
            "左岸 2 孔开敞式溢洪道闸室、417 m 混凝土陡槽与末端挑流鼻坎。",
            ["Spillway_Concrete"],
        ),
        make_part(
            "spillway-crane",
            "左岸溢洪道门式启闭机",
            "启闭设备",
            "布置于左岸两孔溢洪道闸室顶部的橙色门式启闭机。",
            ["Spillway_Gantry_Orange"],
        ),
        make_part(
            "spillway-tunnels",
            "泄洪洞马蹄形出口",
            "泄洪设施",
            "左岸泄洪洞马蹄形混凝土洞口、暗洞段与下游防冲护渠。",
            ["Tunnel_Horseshoe_Portal", "Tunnel_Dark_Bore", "Tunnel_Rust_Channel"],
        ),
        make_part(
            "intake-tower",
            "右岸发电引水进水口",
            "取水设施",
            "右岸 5 台机组联合进水口排架与塔柱结构。",
            ["Power_Intake_Colonnade"],
        ),
        make_part(
            "intake-crane",
            "右岸进水口门式启闭机",
            "启闭设备",
            "布置于右岸发电引水进水口顶部的橙色门式启闭机。",
            ["Power_Gantry_Orange"],
        ),
        make_part(
            "penstocks",
            "5 条坝后明管压力钢管",
            "引水系统",
            "沿右岸坡面平行敷设的 5 条八边形引水压力明管与混凝土管床。",
            ["Penstocks_5x_Octagonal", "Penstock_Chute_Bed"],
        ),
        make_part(
            "powerhouse",
            "右岸 1,500 MW 地面厂房",
            "发电设施",
            "右岸下游 5×300 MW 红色饰面地面发电厂房、混凝土框架、主变防火墙与采光窗带。",
            [
                "Powerhouse_Red_Cladding",
                "Powerhouse_Concrete_Frame_Firewalls",
                "Powerhouse_Glass_A",
                "Powerhouse_Glass_B",
                "Powerhouse_Glass_C",
                "Powerhouse_Window_Interior",
            ],
        ),
        make_part(
            "tailrace-crane",
            "右岸尾水门式启闭机",
            "启闭设备",
            "布置于地面厂房下游尾水平台的橙色门式启闭机。",
            ["Tailrace_Gantry_Orange"],
        ),
        make_part(
            "switchyard",
            "330 kV 气体绝缘开关站",
            "变电设施",
            "厂房下游侧 330 kV 室内 GIS 开关站主楼、平台地基与 SF6 组合电器。",
            ["Switchyard_GIS_Red", "Switchyard_GIS_Roof", "Switchyard_Pad", "Transformers_SF6_GIS"],
        ),
        make_part(
            "transmission",
            "330 kV 高压出线铁塔与绝缘子",
            "变电设施",
            "开关站对外送电的 330 kV 高压钢结构铁塔群与瓷瓶绝缘子串。",
            ["Switchyard_Steel_Towers", "Switchyard_Insulators"],
        ),
        make_part(
            "downstream-bridge",
            "下游跨河交通大桥",
            "下游设施",
            "跨越黄河下游河道的沥青桥面交通大桥。",
            ["Bridge_Asphalt_Deck"],
        ),
    ] + gate_parts
    refresh_views = {"spillway-crane", "intake-crane", "tailrace-crane", "transmission"}
    return {}, new_parts, refresh_views


def process_lijiaxia(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    # 1) 拆开 PowerhouseConcrete（坝后主厂房 / 176 m 外右岸副厂房开关楼 / 坝顶左右溢洪道闸室）
    splits["PowerhouseConcrete"] = split_mesh_by_rules(
        "PowerhouseConcrete",
        rules=[
            ("Split__switchyard_hall", lambda tx, ty, tz, mn, mx: tx > 70.0 and tz < -120.0),
            ("Split__spillway_hoist_rooms", lambda tx, ty, tz, mn, mx: tz >= -10.0 and ty > 130.0),
        ],
        default_target="Split__powerhouse_main",
    )
    # 2) 拆开 PowerhouseGlass（主厂房窗带 / 右岸开关楼窗带 / 坝顶门机驾驶室玻璃）
    splits["PowerhouseGlass"] = split_mesh_by_rules(
        "PowerhouseGlass",
        rules=[
            ("Split__switchyard_glass", lambda tx, ty, tz, mn, mx: tx > 70.0 and tz < -120.0),
            ("Split__crest_crane_glass", lambda tx, ty, tz, mn, mx: ty > 120.0),
        ],
        default_target="Split__powerhouse_glass",
    )
    # 3) 拆开 CraneOrangeYellow（坝顶门机 vs 185 m 外尾水门机）
    splits["CraneOrangeYellow"] = split_mesh_by_rules(
        "CraneOrangeYellow",
        rules=[
            ("Split__tailrace_crane", lambda tx, ty, tz, mn, mx: ty <= 100.0),
        ],
        default_target="Split__crest_crane",
    )
    # 4) 拆开 HydraulicConcrete（右岸开关楼基座 / 山坡铁塔混凝土基础 / 坝后尾水墙与墩 / 4 孔溢洪表孔与泄槽）
    splits["HydraulicConcrete"] = split_mesh_by_rules(
        "HydraulicConcrete",
        rules=[
            ("Split__switchyard_base", lambda tx, ty, tz, mn, mx: tx > 70.0 and tz < -130.0 and ty < 100.0),
            ("Split__pylon_footings", lambda tx, ty, tz, mn, mx: ty > 125.0 and tz < -140.0),
            ("Split__tailrace_wall", lambda tx, ty, tz, mn, mx: abs(tx) <= 55.0 and ty < 60.0 and tz < -40.0),
        ],
        default_target="Split__spillway_chutes",
    )
    # 5) 拆开 DarkSteel（4 孔表孔弧形闸门 / 山坡高压出线铁塔 / 其余零散栏杆装饰[不点]）
    splits["DarkSteel"] = split_mesh_by_rules(
        "DarkSteel",
        rules=[
            ("Split__spillway_gates", lambda tx, ty, tz, mn, mx: abs(tx) >= 45.0 and abs(tx) <= 82.0 and ty >= 112.0 and ty <= 142.0 and tz > -15.0),
            ("Split__hv_towers", lambda tx, ty, tz, mn, mx: tz < -135.0 and ty > 115.0),
        ],
        default_target="Split__dark_steel_decor",
    )

    new_parts = [
        make_part(
            "dam-arch",
            "155 m 三心圆双曲拱坝",
            "挡水枢纽",
            "李家峡 155 m 高三心圆混凝土双曲拱坝主坝体（正常蓄水位 2180 m）。",
            ["ArchDamShell"],
        ),
        make_part(
            "spillway-chute",
            "左右两岸 4 孔溢洪表孔与泄槽",
            "泄洪设施",
            "拱坝左右两侧对称布置的 4 孔溢洪表孔、启闭闸室与挑流泄槽。",
            ["Split__spillway_chutes", "Split__spillway_hoist_rooms"],
        ),
        make_part(
            "intake-gates",
            "4 孔溢洪表孔弧形闸门",
            "启闭设备",
            "左右两岸 4 个溢洪表孔的工作弧形钢闸门。",
            ["Split__spillway_gates"],
        ),
        make_part(
            "penstocks",
            "5 条坝后背管引水压力钢管",
            "引水系统",
            "紧贴拱坝下游面敷设的 5 条坝后背管式发电引水压力钢管。",
            ["SteelPenstocks"],
        ),
        make_part(
            "powerhouse",
            "坝后双排机 2,000 MW 发电主厂房",
            "发电设施",
            "国内外首创的坝后双排机布置地面主厂房（5×400 MW）、采光窗带与下游尾水挡墙（已剥离原埋于右岸山体内的副楼暗盒）。",
            ["Split__powerhouse_main", "Split__powerhouse_glass", "Split__tailrace_wall"],
        ),
        make_part(
            "hv-pylons",
            "330 kV 高压出线铁塔",
            "变电设施",
            "矗立于下游两岸山脊的 330 kV 高压输电铁塔及混凝土塔基。",
            ["Split__hv_towers", "Split__pylon_footings"],
        ),
        make_part(
            "dam-cranes",
            "坝顶门式启闭机",
            "启闭设备",
            "布置于拱坝坝顶左岸轨道上的橙黄色门式启闭机。",
            ["Split__crest_crane", "Split__crest_crane_glass"],
        ),
        make_part(
            "tailrace-crane",
            "坝后尾水门式启闭机",
            "启闭设备",
            "布置于双排机主厂房尾水平台上的门式启闭机。",
            ["Split__tailrace_crane"],
        ),
        make_part(
            "sign-wall",
            "枢纽标识铭牌",
            "附属设施",
            "矗立于大坝醒目位置的李家峡水电站枢纽标识铭牌。",
            ["NameplateSign"],
        ),
    ]
    refresh_views = {
        "spillway-chute", "intake-gates", "powerhouse",
        "hv-pylons", "dam-cranes", "tailrace-crane",
    }
    return splits, new_parts, refresh_views


def process_shitouxia(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    # 1) 拆开 StructConcrete（677 m / 16 块 -> 7 个精准建筑部位！）
    splits["StructConcrete"] = split_mesh_by_rules(
        "StructConcrete",
        rules=[
            ("Split__bridge_piers", lambda tx, ty, tz, mn, mx: tz <= -350.0),
            ("Split__intake_bridge_conc", lambda tx, ty, tz, mn, mx: tz >= 100.0),
            ("Split__stilling_basin_conc", lambda tx, ty, tz, mn, mx: tx <= -20.0 and tz <= -195.0),
            ("Split__spillway_conc", lambda tx, ty, tz, mn, mx: tx <= -175.0 and tz > -215.0),
            ("Split__switchyard_conc", lambda tx, ty, tz, mn, mx: tx > 175.0 and tz <= -190.0),
            ("Split__powerhouse_conc", lambda tx, ty, tz, mn, mx: tx > 60.0 and tx <= 175.0 and tz <= -190.0),
        ],
        default_target="Split__berm_retaining_conc",
    )
    # 2) 拆开 PowerhouseFacade（右岸地面厂房 / 上游进水塔控制室 / 左岸溢洪道控制室）
    splits["PowerhouseFacade"] = split_mesh_by_rules(
        "PowerhouseFacade",
        rules=[
            ("Split__intake_facade", lambda tx, ty, tz, mn, mx: tz >= 100.0),
            ("Split__spillway_ctrl_facade", lambda tx, ty, tz, mn, mx: tx < -100.0),
        ],
        default_target="Split__powerhouse_facade",
    )
    # 3) 拆开 RedRoofStation（上游进水塔红屋顶 / 左岸溢洪道控制室红屋顶）
    splits["RedRoofStation"] = split_mesh_by_rules(
        "RedRoofStation",
        rules=[
            ("Split__intake_roof", lambda tx, ty, tz, mn, mx: tz >= 100.0),
        ],
        default_target="Split__spillway_ctrl_roof",
    )
    # 4) 拆开 AsphaltRoads（下游跨河大桥桥面 / 上游进水塔栈桥面 / 坝顶公路 / 下游之字形马道）
    splits["AsphaltRoads"] = split_mesh_by_rules(
        "AsphaltRoads",
        rules=[
            ("Split__bridge_deck", lambda tx, ty, tz, mn, mx: tz <= -350.0),
            ("Split__intake_bridge_deck", lambda tx, ty, tz, mn, mx: tz >= 100.0),
            ("Split__dam_crest_road", lambda tx, ty, tz, mn, mx: tz > -15.0 and ty > 105.0),
        ],
        default_target="Split__z_berm_road",
    )
    # 5) 拆开 GantryCraneYellow（右岸厂房尾水黄色门机 / 上游进水塔启闭梁）
    splits["GantryCraneYellow"] = split_mesh_by_rules(
        "GantryCraneYellow",
        rules=[
            ("Split__intake_hoist_beam", lambda tx, ty, tz, mn, mx: tz >= 100.0),
        ],
        default_target="Split__powerhouse_crane",
    )
    # 6) 拆开 DarkGlass（厂房窗带 / 溢洪道控制室窗带 / 上游进水塔窗带）
    splits["DarkGlass"] = split_mesh_by_rules(
        "DarkGlass",
        rules=[
            ("Split__intake_glass", lambda tx, ty, tz, mn, mx: tz >= 100.0),
            ("Split__spillway_ctrl_glass", lambda tx, ty, tz, mn, mx: tx < -100.0),
        ],
        default_target="Split__powerhouse_glass",
    )
    # 7) 拆开 PrecastConcrete（逐一归位到各自建筑！）
    splits["PrecastConcrete"] = split_mesh_by_rules(
        "PrecastConcrete",
        rules=[
            ("Split__bridge_parapet", lambda tx, ty, tz, mn, mx: tz <= -350.0),
            ("Split__intake_precast", lambda tx, ty, tz, mn, mx: tz >= 100.0),
            ("Split__stilling_basin_precast", lambda tx, ty, tz, mn, mx: tx <= -20.0 and tz <= -195.0),
            ("Split__switchyard_precast", lambda tx, ty, tz, mn, mx: tx > 175.0 and tz <= -190.0),
            ("Split__powerhouse_precast", lambda tx, ty, tz, mn, mx: tx > 60.0 and tx <= 175.0 and tz <= -190.0),
            ("Split__spillway_precast", lambda tx, ty, tz, mn, mx: tx <= -175.0 and tz > -200.0),
            ("Split__dam_crest_precast", lambda tx, ty, tz, mn, mx: ty > 108.0 and tz > -16.0),
        ],
        default_target="Split__dam_berm_precast",
    )

    gate_parts = [dict(p) for p in meta["damParts"] if p["id"].startswith("gate-")]
    new_parts = [
        make_part(
            "upstream-face",
            "上游混凝土防渗面板",
            "防渗结构",
            "铺设于石头峡 114.5 m 高堆石坝上游坡面的混凝土防渗面板。",
            ["DamConcreteFace"],
        ),
        make_part(
            "rockfill-slope",
            "下游堆石坝体",
            "挡水枢纽",
            "石头峡混凝土面板堆石坝下游堆石坝壳主体。",
            ["DamRockfillBody"],
        ),
        make_part(
            "dam-crest",
            "坝顶沥青公路与防浪墙",
            "巡检交通",
            "贯通 434 m 坝顶的沥青交通道路与上游混凝土防浪护栏。",
            ["Split__dam_crest_road", "Split__dam_crest_precast"],
        ),
        make_part(
            "z-berm-road",
            "下游之字形检修马道",
            "巡检交通",
            "沿下游堆石坝坡盘旋而下的之字形巡检道路与挡土混凝土墙。",
            ["Split__z_berm_road", "Split__berm_retaining_conc", "Split__dam_berm_precast"],
        ),
        make_part(
            "spillway-chute",
            "左岸 3 孔溢洪道与控制闸室",
            "泄洪设施",
            "左岸 3 孔溢洪道控制闸室（赭黄墙体与红顶启闭房）、218 m 陡槽与斜向挑流鼻坎。",
            [
                "Split__spillway_conc",
                "Split__spillway_ctrl_facade",
                "Split__spillway_ctrl_roof",
                "Split__spillway_ctrl_glass",
                "Split__spillway_precast",
            ],
        ),
        make_part(
            "stilling-basin",
            "左岸下游消力池与护坦",
            "消能结构",
            "承接左岸 3 孔溢洪道下泄水流的消力池混凝土边墙与护坦。",
            ["Split__stilling_basin_conc", "Split__stilling_basin_precast"],
        ),
        make_part(
            "intake-tower",
            "上游右岸引水进水塔与栈桥",
            "取水设施",
            "位于库区右岸水中的发电引水进水塔（红顶启闭室）及 230 m 跨水交通栈桥。",
            [
                "Split__intake_bridge_conc",
                "Split__intake_facade",
                "Split__intake_roof",
                "Split__intake_bridge_deck",
                "Split__intake_glass",
                "Split__intake_precast",
                "Split__intake_hoist_beam",
            ],
        ),
        make_part(
            "powerhouse",
            "右岸 90 MW 地面发电厂房",
            "发电设施",
            "右岸下游赭黄色地面主厂房（3×30 MW）、窗带与尾水基础结构。",
            [
                "Split__powerhouse_facade",
                "Split__powerhouse_conc",
                "Split__powerhouse_glass",
                "Split__powerhouse_precast",
            ],
        ),
        make_part(
            "dam-cranes",
            "右岸厂房尾水黄色门机",
            "启闭设备",
            "布置于右岸地面厂房尾水平台上的黄色门式启闭机。",
            ["Split__powerhouse_crane"],
        ),
        make_part(
            "service-house",
            "右岸厂区升压开关站与辅房",
            "变电设施",
            "紧邻右岸发电厂房东侧台地的开关站构筑物与生产辅房。",
            ["Split__switchyard_conc", "Split__switchyard_precast"],
        ),
        make_part(
            "downstream-bridge",
            "下游大通河跨河大桥",
            "下游设施",
            "位于厂房下游约 180 m 处的 218 m 跨大通河混凝土柱墩公路大桥。",
            ["Split__bridge_deck", "Split__bridge_piers", "Split__bridge_parapet"],
        ),
        make_part(
            "sign-powerhouse",
            "厂房“石头峡水电站”标识",
            "附属设施",
            "悬挂于右岸地面发电厂房外立面的电站名称标识。",
            ["SignPowerhouse"],
        ),
    ] + gate_parts
    refresh_views = {
        "dam-crest", "z-berm-road", "spillway-chute", "stilling-basin",
        "intake-tower", "powerhouse", "dam-cranes", "service-house", "downstream-bridge",
    }
    return splits, new_parts, refresh_views


def process_maerdang(meta: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]], set[str]]:
    splits = {}
    # 1) 拆开 3 台红色门式启闭机（右岸三孔溢洪道双台门机 X≈61/115 vs 5 机引水塔门机 X≈198）
    splits["gantry_cranes_red"] = split_mesh_by_rules(
        "gantry_cranes_red",
        rules=[
            ("Split__intake_gantry_crane", lambda tx, ty, tz, mn, mx: tx > 160.0),
        ],
        default_target="Split__spillway_gantry_cranes",
    )
    # 2) 拆开 750 kV GIS 主厂房与南侧 2 栋继保/副厂房建筑
    splits["substation_750kv_gis_hall"] = split_mesh_by_rules(
        "substation_750kv_gis_hall",
        rules=[
            ("Split__gis_aux_buildings", lambda tx, ty, tz, mn, mx: tz <= -108.0),
        ],
        default_target="Split__gis_main_hall",
    )
    splits["gis_facade_accents"] = split_mesh_by_rules(
        "gis_facade_accents",
        rules=[
            ("Split__gis_aux_accents", lambda tx, ty, tz, mn, mx: tz <= -108.0),
        ],
        default_target="Split__gis_main_accents",
    )
    # 3) 拆开地下厂房尾水出口 vs 108 m 下游独立通气观测塔楼
    splits["underground_powerhouse_tailrace"] = split_mesh_by_rules(
        "underground_powerhouse_tailrace",
        rules=[
            ("Split__tailrace_shaft", lambda tx, ty, tz, mn, mx: tz <= -385.0),
        ],
        default_target="Split__tailrace_main",
    )

    new_parts = [
        make_part(
            "upstream-face",
            "211 m 高混凝土防渗面板",
            "防渗结构",
            "黄河海拔最高 211 m 高面板堆石坝上游混凝土防渗面板。",
            ["cfrd_concrete_face_slab"],
        ),
        make_part(
            "rockfill-slope",
            "下游高原堆石坝体",
            "挡水枢纽",
            "211 m 级混凝土面板堆石坝下游高原堆石坝体。",
            ["cfrd_rockfill_downstream"],
        ),
        make_part(
            "dam-crest",
            "3283 m 坝顶公路与防浪墙",
            "巡检交通",
            "全长 371 m、海拔 3283 m 的坝顶交通道路。",
            ["cfrd_crest_road"],
        ),
        make_part(
            "spillway-headworks",
            "右岸三孔溢洪道控制闸室",
            "泄洪设施",
            "右岸三孔开敞式溢洪道进口控制闸室与工作弧形闸门墩。",
            ["spillway_headworks"],
        ),
        make_part(
            "spillway-chute",
            "430 m 陡槽泄洪道与挑流鼻坎",
            "泄洪设施",
            "全长 430 m 的高水头混凝土陡槽泄洪道与末端挑流鼻坎。",
            ["spillway_chute_and_flip_bucket"],
        ),
        make_part(
            "spillway-crane",
            "右岸溢洪道双台门式启闭机",
            "启闭设备",
            "布置于右岸三孔溢洪道控制闸室顶部的两台红色门式启闭机。",
            ["Split__spillway_gantry_cranes"],
        ),
        make_part(
            "intake-tower",
            "右岸 5 机地下厂房引水塔",
            "取水设施",
            "为 5 台地下发电机组（总装机 2,320 MW）供水的岸塔式联合进水塔。",
            ["intake_tower_5unit", "intake_trashrack_recess"],
        ),
        make_part(
            "dam-cranes",
            "5 机引水塔门式启闭机",
            "启闭设备",
            "布置于右岸 5 机联合引水塔顶部的红色门式启闭机。",
            ["Split__intake_gantry_crane"],
        ),
        make_part(
            "switchyard",
            "750 kV 气体绝缘开关站主厂房",
            "变电设施",
            "高原 750 kV 室内 GIS 开关站主厂房、SF6 母线构架与主变防火墙。",
            ["Split__gis_main_hall", "Split__gis_main_accents", "gis_busbars_and_firewalls", "gis_terrace_foundation"],
        ),
        make_part(
            "gis-aux-buildings",
            "开关站继保与副厂房建筑群",
            "附属建筑",
            "位于 750 kV GIS 主厂房南侧的两栋继电保护与运行值班副楼。",
            ["Split__gis_aux_buildings", "Split__gis_aux_accents"],
        ),
        make_part(
            "transmission",
            "750 kV 高压出线铁塔群",
            "变电设施",
            "由 750 kV 开关站跨谷送出的 6 座高原超高压镀锌钢输电铁塔。",
            ["transmission_towers_750kv"],
        ),
        make_part(
            "powerhouse",
            "地下厂房尾水出口",
            "发电设施",
            "2,320 MW 地下厂房 5 机尾水隧洞出口混凝土挡墙与孔口结构。",
            ["Split__tailrace_main", "tailrace_outlet_portals_dark"],
        ),
        make_part(
            "tailrace-shaft",
            "尾水下游通气与观测塔楼",
            "附属建筑",
            "位于尾水出口下游约 108 m 岸坡上的独立通气/监测塔楼。",
            ["Split__tailrace_shaft"],
        ),
        make_part(
            "downstream-bridge",
            "下游黄河跨河大桥",
            "下游设施",
            "横跨下游黄河峡谷的 313 m 混凝土交通大桥。",
            ["downstream_river_bridge"],
        ),
        make_part(
            "hillside-banner",
            "山坡枢纽标识标语",
            "附属设施",
            "玛尔挡水电站山坡醒目红色标识标语。",
            ["hillside_red_banner"],
        ),
    ]
    refresh_views = {"spillway-crane", "dam-cranes", "switchyard", "gis-aux-buildings", "transmission", "powerhouse", "tailrace-shaft"}
    return splits, new_parts, refresh_views


SITE_HANDLERS = {
    "jiudianxia": (True, process_jiudianxia),
    "haidianxia": (True, process_haidianxia),
    "longyangxia": (True, process_longyangxia),
    "laxiwa": (True, process_laxiwa),
    "liujiaxia": (True, process_liujiaxia),
    "gongboxia": (False, process_gongboxia),
    "lijiaxia": (True, process_lijiaxia),
    "shitouxia": (True, process_shitouxia),
    "maerdang": (True, process_maerdang),
}


def main() -> None:
    report: dict[str, Any] = {}
    for site, (needs_glb_edit, handler) in SITE_HANDLERS.items():
        print(f"\n==================== [{site}] ====================")
        scene_dir = SCENES_ROOT / site
        meta_path = scene_dir / "scene.meta.json"
        meta = json.loads(meta_path.read_text(encoding="utf-8"))

        # 源 GLB：若需改 GLB 则始终从只读备份读取以保证幂等可重跑；公伯峡直接读现行 GLB 算镜头包围盒
        src_glb = (BACKUP_ROOT / site / "model.glb") if needs_glb_edit else (scene_dir / "model.glb")
        if not src_glb.exists():
            raise FileNotFoundError(f"缺少源 GLB: {src_glb}")

        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(src_glb))
        polys_before = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
        meshes_before = sum(1 for o in bpy.data.objects if o.type == "MESH")

        splits, new_parts, refresh_views = handler(meta)

        polys_after = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
        meshes_after = sum(1 for o in bpy.data.objects if o.type == "MESH")
        if polys_before != polys_after:
            raise RuntimeError(f"[{site}] 整站总多边形不守恒: before={polys_before}, after={polys_after}")

        # 核验 new_parts 中每个绑定节点均真实存在于场景，并结合地形 BVH 自动生成无遮挡 partViews
        terrain_bvhs = build_terrain_bvhs()
        part_views = dict(meta.get("cameraConfig", {}).get("partViews") or {})
        parts_summary = []
        for p in new_parts:
            nodes = list(p.get("nodeNames") or [p["nodeName"]])
            missing = [n for n in nodes if bpy.data.objects.get(n) is None]
            if missing:
                raise RuntimeError(f"[{site}] damPart '{p['id']}' 引用了不存在的节点: {missing}")
            bbox = get_nodes_bbox_three(nodes)
            if bbox is None:
                raise RuntimeError(f"[{site}] damPart '{p['id']}' 对应节点为空几何: {nodes}")
            mn, mx = bbox
            span = round(float(np.linalg.norm(mx - mn)), 1)
            ctr = [round(float(v), 1) for v in (0.5 * (mn + mx))]
            # 移除旧的过期 anchorThree（现每个构件自身包围盒即真实建筑中心）
            p.pop("anchorThree", None)
            if p["id"] in refresh_views or p["id"] not in part_views:
                prefer_up = p["id"] in ("intake-tower", "intake-crane", "longyangxia-town", "upstream-face") or ctr[2] > 60.0
                part_views[p["id"]] = auto_part_view(mn, mx, prefer_upstream=prefer_up, terrain_bvhs=terrain_bvhs)
            parts_summary.append({
                "id": p["id"],
                "name": p["name"],
                "nodes": nodes,
                "span_m": span,
                "center_three": ctr,
            })

        # 仅保留仍在 new_parts 中的 partViews（外加门视图无影响）
        valid_ids = {p["id"] for p in new_parts}
        meta.setdefault("cameraConfig", {})["partViews"] = {k: v for k, v in part_views.items() if k in valid_ids}
        meta["damParts"] = new_parts

        out_size_mb = round((scene_dir / "model.glb").stat().st_size / (1024 * 1024), 2)
        if needs_glb_edit:
            out_glb = scene_dir / "model.glb"
            bpy.ops.export_scene.gltf(
                filepath=str(out_glb),
                export_format="GLB",
                export_yup=True,
                export_normals=True,
                export_texcoords=True,
                export_materials="EXPORT",
                export_image_format="AUTO",
                export_draco_mesh_compression_enable=True,
                export_draco_mesh_compression_level=6,
                export_draco_position_quantization=16,
                export_draco_normal_quantization=10,
                export_draco_texcoord_quantization=12,
            )
            out_size_mb = round(out_glb.stat().st_size / (1024 * 1024), 2)

        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(
            f"  [OK] glb_edited={needs_glb_edit} | meshes {meshes_before}->{meshes_after} | "
            f"polys={polys_after:,} (100% conserved) | damParts={len(new_parts)} | size={out_size_mb} MB"
        )
        for ps in parts_summary:
            print(f"       [{ps['id']:22s}] {ps['name']:20s} | span={ps['span_m']:5.1f}m | nodes={len(ps['nodes'])}")

        report[site] = {
            "glb_edited": needs_glb_edit,
            "meshes_before": meshes_before,
            "meshes_after": meshes_after,
            "polys_before": polys_before,
            "polys_after": polys_after,
            "glb_size_mb": out_size_mb,
            "splits": splits,
            "damParts": parts_summary,
        }

    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n[DONE] 全部 9 座实景站拆分与元数据同步完成 -> {REPORT_PATH}")


if __name__ == "__main__":
    main()
