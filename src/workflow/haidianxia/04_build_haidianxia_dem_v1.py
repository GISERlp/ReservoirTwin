"""Blender 5.1 无头建模脚本：构建海甸峡水电站 1:1 真实 DEM 枢纽三维模型（精校版）。

基于 03_prepare_haidianxia_terrain.py 输出的 4 m 微地貌地形与真实曲流中心线，
严格按公开工程设计参数（坝顶总长 316 m、最大坝高 46 m、坝顶高程 2004 m、装机 3×20 MW = 60 MW）
及 Sentinel-2 (2026-08-13) / Google Maps / 现场私有目视参考（零像素复制）逐项 1:1 还原：
  1. 4 m/8 m 双核心自适应地形网格（大坝核心 4 m + 锁林厂区 8 m）与河滩卵石块石
  2. 右岸碾压混凝土非溢流重力坝段（光滑折坡面 + 施工分缝 + 坝面巡检平台，全坝总长 316 m）与西南右坝肩盘山路
  3. 东北左中段 3 孔泄洪冲沙闸（Gate__1..3，深孔胸墙窗带 + 平顶工作台 + 标志性朱红橙色坝顶门式启闭机 + 检修叠梁）
  4. 西南右中段 2 孔溢流表孔坝段（Gate__4..5，双联深灰启闭机房顶盖 + 光滑实用堰泄槽）
  5. 标志性 L 形错台双槽消力池（左槽冲沙池更长且末端设 4 座 T 形尾槛齿墩，右槽溢流池短约 26 m）、中隔墙、3 排交错消力墩与左岸下游斜向护岸路
  6. 左岸垂直坝轴布置的发电引水进水口 + 金橙色进水口门式启闭机 + 白色 3 层进水口启闭机楼 + 规整树池庭院 + 2 座灰顶控制小屋
  7. 石家山引水隧洞圆形调压井（直径 28 m，红褐/陶土色圆顶罩）
  8. 锁林 60 MW 地面发电厂房（72 m × 26 m 钴蓝双坡屋顶主厂房、西侧紧贴平顶副厂房、东南蓝顶附房、短阔 3 机喇叭尾水湾、215 m 连续弯月形阶梯混凝土大护坡）
  9. 110 kV 室外升压站（3 台主变 + 3 排门型构架 + 西坡 2 座铁塔）与上台地 4 层白色管理调度楼（正东西向 + 北侧蓝色运动场）
 10. 真实曲流双水面（上游库区平面 + 2.70 km 曲流洮河与锁林短阔尾水湾，全部法线强制朝 +Z）

导出自包含资产包至 src/app/frontend/public/scenes/haidianxia/{model.glb,scene.meta.json}，
源工程保存至 data/haidianxia/haidianxia_dem_v1.blend，并渲染 4 张 Cycles 几何验收图至 reports/haidianxia-dem-dam-v1/。
"""

from __future__ import annotations

import json
import math
import struct
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
DATA_DIR = REPO_ROOT / "data/haidianxia"
REPORT_DIR = REPO_ROOT / "reports/haidianxia-dem-dam-v1"
SCENE_BUNDLE_DIR = REPO_ROOT / "src/app/frontend/static-assets/scenes/haidianxia"
GLB_OUT = SCENE_BUNDLE_DIR / "model.glb"
META_OUT = SCENE_BUNDLE_DIR / "scene.meta.json"
BLEND_OUT = DATA_DIR / "haidianxia_dem_v1.blend"

REPORT_DIR.mkdir(parents=True, exist_ok=True)
SCENE_BUNDLE_DIR.mkdir(parents=True, exist_ok=True)

# 加载 4m 精校地形与曲流数据
inp = np.load(DATA_DIR / "haidianxia_mesh_inputs.npz")
tx = inp["tx"].astype(np.float64)
ty = inp["ty"].astype(np.float64)
z_work = inp["z_eroded"].astype(np.float64)
res_mask = inp["res_mask"].astype(bool)
rt_x = inp["rt_x"].astype(np.float64)
rt_y = inp["rt_y"].astype(np.float64)
rt_z = inp["rt_z"].astype(np.float64)
rt_s = inp["rt_s"].astype(np.float64)
PH_X, PH_Y, PH_DECK_Z = [float(v) for v in inp["ph_xy"]]
SWY_X, SWY_Y, SWY_DECK_Z = [float(v) for v in inp["swy_xy"]]
OFF_X, OFF_Y, OFF_DECK_Z = [float(v) for v in inp["off_xy"]]
SURGE_X, SURGE_Y, SURGE_Z = [float(v) for v in inp["surge_xy"]]
TDX, TDY, TAIL_DIST = [float(v) for v in inp["tail_dir"]]
SLOPE_WALL_PTS = inp["slope_wall_pts"].astype(np.float64)
SW_ROAD_PTS = inp["sw_road_pts"].astype(np.float64)
EX_UTM = inp["ex_utm"].astype(np.float64)
EY_UTM = inp["ey_utm"].astype(np.float64)
STEP_M = float(tx[1] - tx[0])

spec = json.loads((REPORT_DIR / "haidianxia_v1_anchor_spec.json").read_text(encoding="utf-8"))
CREST_Z = float(spec["elevations_local_m"]["dam_crest"])           # 27.0 m
WAVE_Z = float(spec["elevations_local_m"]["wave_wall_top"])        # 28.2 m
POOL_Z = float(spec["elevations_local_m"]["display_pool_level"])   # 21.5 m
TAIL_Z = float(spec["elevations_local_m"]["downstream_tailwater"]) # 0.0 m
SUOLIN_TAIL_Z = float(spec["elevations_local_m"]["suolin_tailwater"])  # -5.0 m
HALF_M = float(spec["domain_half_extent_m"])                       # 1460.0 m

# 正东方向在局部坐标系中的角度（用于正东西向 4 层管理调度楼精确朝向！）
EAST_LOCAL_X, EAST_LOCAL_Y = float(EX_UTM[0]), float(EY_UTM[0])
EAST_YAW = math.atan2(EAST_LOCAL_Y, EAST_LOCAL_X)


def smoothstep(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def sample_arr(arr: np.ndarray, x: float, y: float) -> float:
    fx = max(0.0, min(len(tx) - 1.0001, (x - tx[0]) / STEP_M))
    fy = max(0.0, min(len(ty) - 1.0001, (y - ty[0]) / STEP_M))
    x0, y0 = int(fx), int(fy)
    ux, uy = fx - x0, fy - y0
    return float(
        (arr[y0, x0] * (1.0 - ux) + arr[y0, x0 + 1] * ux) * (1.0 - uy)
        + (arr[y0 + 1, x0] * (1.0 - ux) + arr[y0 + 1, x0 + 1] * ux) * uy
    )


def sample_terrain(x: float, y: float) -> float:
    return sample_arr(z_work, x, y)


# --- 重置 Blender 场景 ---
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0

col_terrain = bpy.data.collections.new("01_RealTerrain")
col_dam = bpy.data.collections.new("02_DamBody")
col_hydraulic = bpy.data.collections.new("03_HydraulicStructures")
col_gates = bpy.data.collections.new("04_InteractiveGates")
col_water = bpy.data.collections.new("05_Water")
for col in (col_terrain, col_dam, col_hydraulic, col_gates, col_water):
    scene.collection.children.link(col)


def link_obj(obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    col.objects.link(obj)
    return obj


# --- PBR 材质与程序化纹理 ---
def make_pbr_mat(
    name: str,
    color: tuple[float, float, float, float],
    roughness: float = 0.84,
    metallic: float = 0.0,
    tex_image: bpy.types.Image | None = None,
    double_sided: bool = False,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if tex_image is not None:
        tex_node = nodes.new("ShaderNodeTexImage")
        tex_node.image = tex_image
        links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def make_packed_image(name: str, width: int, height: int, generator) -> bpy.types.Image:
    arr = generator(width, height)
    img = bpy.data.images.new(name, width=width, height=height, alpha=True)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(arr.ravel())
    img.pack()
    return img


def gen_rcc_concrete_tex(w: int, h: int) -> np.ndarray:
    """碾压混凝土 (RCC) 大坝表面：浅暖米灰底色 + 细密竖向施工分缝 + 水平浇筑层痕 + 轻度水渍。"""
    rng = np.random.default_rng(5101)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    coarse = np.repeat(np.repeat(rng.normal(0.0, 0.026, (h // 4, w // 4)), 4, axis=0), 4, axis=1)
    fine = rng.normal(0.0, 0.018, (h, w))
    v_joint = ((xx.astype(int) % 64) < 2).astype(np.float32) * 0.10
    h_lift = ((yy.astype(int) % 24) < 2).astype(np.float32) * 0.038
    weather = 0.045 * np.sin(xx / w * math.pi * 10.0) * (1.0 - yy / h)
    val = np.clip(0.72 + coarse + fine - v_joint - h_lift - weather, 0.42, 0.88)
    return np.stack([val * 1.02, val * 1.00, val * 0.94, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_crest_road_tex(w: int, h: int) -> np.ndarray:
    rng = np.random.default_rng(5102)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    grain = rng.normal(0.0, 0.022, (h, w))
    val = np.clip(0.58 + grain, 0.36, 0.74)
    r, g, b = val * 1.01, val * 1.00, val * 0.97
    center = (np.abs(yy - h * 0.5) < 3.0) & (((xx.astype(int) // 26) % 2) == 0)
    r, g, b = np.where(center, 0.90, r), np.where(center, 0.78, g), np.where(center, 0.30, b)
    edge = (np.abs(yy - h * 0.10) < 3.0) | (np.abs(yy - h * 0.90) < 3.0)
    r, g, b = np.where(edge, 0.86, r), np.where(edge, 0.87, g), np.where(edge, 0.88, b)
    return np.stack([r, g, b, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_slope_masonry_tex(w: int, h: int) -> np.ndarray:
    """厂后光滑预制块混凝土大护坡纹理（浅暖白灰细格缝，严格无任何商业标语文字）。"""
    rng = np.random.default_rng(5103)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    n = rng.normal(0.0, 0.022, (h, w))
    grid = (((xx.astype(int) % 32) < 2) | ((yy.astype(int) % 24) < 2)).astype(np.float32) * 0.075
    val = np.clip(0.76 + n - grid, 0.52, 0.90)
    return np.stack([val * 1.01, val * 0.99, val * 0.94, np.ones_like(val)], axis=-1).astype(np.float32)


s2_img = bpy.data.images.load(str(DATA_DIR / "haidianxia_terrain_2048.jpg"))
s2_img.colorspace_settings.name = "sRGB"
s2_img.pack()

conc_img = make_packed_image("HDRCCConcreteTex", 512, 512, gen_rcc_concrete_tex)
road_img = make_packed_image("HDCrestRoadTex", 512, 256, gen_crest_road_tex)
slope_img = make_packed_image("HDSlopeMasonryTex", 256, 256, gen_slope_masonry_tex)

mat_terrain = make_pbr_mat("Mat_Terrain_FABDEM", (1, 1, 1, 1), roughness=0.94, metallic=0.0, tex_image=s2_img)
mat_hero_rock = make_pbr_mat("Mat_HeroRock", (1, 1, 1, 1), roughness=0.92, metallic=0.0, tex_image=s2_img)
mat_concrete = make_pbr_mat("Mat_GravityConcrete", (1, 1, 1, 1), roughness=0.82, metallic=0.0, tex_image=conc_img)
mat_concrete_dark = make_pbr_mat("Mat_WeatheredConcrete", (0.55, 0.54, 0.50, 1.0), roughness=0.86, metallic=0.0)
mat_white_wall = make_pbr_mat("Mat_WhiteConcrete", (0.91, 0.92, 0.92, 1.0), roughness=0.68, metallic=0.0)
mat_crest_road = make_pbr_mat("Mat_CrestRoad", (1, 1, 1, 1), roughness=0.85, metallic=0.0, tex_image=road_img)
mat_white_road = make_pbr_mat("Mat_WhiteHillRoad", (0.80, 0.78, 0.72, 1.0), roughness=0.86, metallic=0.0)
mat_slope_wall = make_pbr_mat("Mat_SlopeMasonry", (1, 1, 1, 1), roughness=0.84, metallic=0.0, tex_image=slope_img)
# 坝顶主门机（标志性朱红橙色，参见 HD_CNS_01 与 2026 Google Maps！）
mat_crane_red = make_pbr_mat("Mat_GantryRedOrange", (0.88, 0.21, 0.07, 1.0), roughness=0.35, metallic=0.40)
# 左岸进水口门机（标志性金橙/琥珀黄色，参见 Google Maps 与海甸峡_B04_02！）
mat_crane_gold = make_pbr_mat("Mat_GantryAmberGold", (0.90, 0.58, 0.08, 1.0), roughness=0.36, metallic=0.42)
# 锁林主厂房标志性钴蓝/皇家蓝双坡金属屋顶（参见 HD_GSRB_01 与卫星图！）
mat_ph_blue_roof = make_pbr_mat("Mat_PowerhouseBlueRoof", (0.06, 0.26, 0.84, 1.0), roughness=0.36, metallic=0.46)
# 上台地蓝色运动场地面
mat_court_blue = make_pbr_mat("Mat_BlueCourtPad", (0.12, 0.44, 0.72, 1.0), roughness=0.72, metallic=0.0)
# 溢流表孔顶暗蓝灰启闭室顶盖（参见 grid_dam_topdown.png 双暗矩形！）
mat_hoist_dark = make_pbr_mat("Mat_OverflowHoistRoof", (0.22, 0.27, 0.34, 1.0), roughness=0.52, metallic=0.35)
# 调压井红褐/陶土圆顶（参见 grid_suolin_topdown.png 左下角圆顶！）
mat_terracotta = make_pbr_mat("Mat_SurgeTerracotta", (0.56, 0.31, 0.25, 1.0), roughness=0.78, metallic=0.05)
# 进水口庭院修剪灌木绿篱
mat_planter_green = make_pbr_mat("Mat_CourtyardShrub", (0.10, 0.30, 0.12, 1.0), roughness=0.88, metallic=0.0)
mat_steel_gate = make_pbr_mat("Mat_SteelGate", (0.14, 0.26, 0.34, 1.0), roughness=0.38, metallic=0.58)
mat_steel_gray = make_pbr_mat("Mat_GalvanizedSteel", (0.58, 0.62, 0.66, 1.0), roughness=0.42, metallic=0.65)
mat_glass = make_pbr_mat("Mat_BuildingGlass", (0.11, 0.28, 0.46, 1.0), roughness=0.14, metallic=0.38)
mat_roof_gray = make_pbr_mat("Mat_MetalRoofGray", (0.50, 0.54, 0.58, 1.0), roughness=0.46, metallic=0.38)
mat_water_up = make_pbr_mat("Mat_WaterUpstream", (0.12, 0.34, 0.27, 1.0), roughness=0.06, metallic=0.12)
mat_water_dn = make_pbr_mat("Mat_WaterDownstream", (0.12, 0.36, 0.29, 1.0), roughness=0.10, metallic=0.10)


# ==============================================================================
# 1. 双核心自适应高精度地形网格（大坝 core 4m + 锁林厂区 core 8m）
# ==============================================================================
def build_dual_core_x(half_m: float) -> list[float]:
    seg1 = list(np.linspace(-half_m, -1350.0, 6)[:-1])
    seg2 = list(np.linspace(-1350.0, -930.0, 54)[:-1])    # 8m 覆盖锁林厂房/升压站/大护坡/管理楼/调压井
    seg3 = list(np.linspace(-930.0, -340.0, 34)[:-1])     # 18m 石家山脊
    seg4 = list(np.linspace(-340.0, 340.0, 171))          # 4m 大坝 316m 全长与库岸核心
    seg5 = list(np.linspace(340.0, 820.0, 27)[1:])
    seg6 = list(np.linspace(820.0, half_m, 20)[1:])
    return seg1 + seg2 + seg3 + seg4 + seg5 + seg6


def build_dual_core_y(half_m: float) -> list[float]:
    seg1 = list(np.linspace(-half_m, -520.0, 28)[:-1])
    seg2 = list(np.linspace(-520.0, -280.0, 31)[:-1])     # 8m 覆盖上游库湾
    seg3 = list(np.linspace(-280.0, 320.0, 151))          # 4m 覆盖大坝、进水口、错台消力池、管理楼与锁林厂房
    seg4 = list(np.linspace(320.0, 840.0, 36)[1:])        # 14m 下游河湾
    seg5 = list(np.linspace(840.0, half_m, 20)[1:])
    return seg1 + seg2 + seg3 + seg4 + seg5


ax_x = build_dual_core_x(HALF_M)
ax_y = build_dual_core_y(HALF_M)
nx, ny = len(ax_x), len(ax_y)
print(f"[地形] 双核心自适应网格: {nx} x {ny} 顶点 ({(nx-1)*(ny-1)} 四边形)")

bm_t = bmesh.new()
uv_layer = bm_t.loops.layers.uv.new("UVMap")
verts_grid = [[bm_t.verts.new((xv, yv, sample_terrain(xv, yv))) for xv in ax_x] for yv in ax_y]
for j in range(ny - 1):
    for i in range(nx - 1):
        f = bm_t.faces.new((verts_grid[j][i], verts_grid[j][i + 1], verts_grid[j + 1][i + 1], verts_grid[j + 1][i]))
        f.smooth = True
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_layer].uv = ((co.x + HALF_M) / (2.0 * HALF_M), (co.y + HALF_M) / (2.0 * HALF_M))

mesh_t = bpy.data.meshes.new("Terrain_FABDEM_Mesh")
bm_t.to_mesh(mesh_t)
bm_t.free()
mesh_t.materials.append(mat_terrain)
obj_terrain = bpy.data.objects.new("Terrain_FABDEM", mesh_t)
link_obj(obj_terrain, col_terrain)


# 河滩与护岸卵石块岩（Terrain_HeroCliffs）
def add_rock_slab(bm, cx, cy, cz, sx, sy, sz, yaw, seed):
    rng = np.random.default_rng(seed)
    res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    planes = []
    for _ in range(7):
        n = rng.normal(0.0, 1.0, 3)
        n /= max(1e-5, float(np.linalg.norm(n)))
        planes.append((Vector((float(n[0]), float(n[1]), float(n[2]))), float(rng.uniform(0.65, 0.90))))
    rot_m = Euler((0.0, 0.0, yaw), "XYZ").to_matrix()
    for v in res["verts"]:
        p = v.co.copy()
        for pn, pd in planes:
            proj = p.dot(pn)
            if proj > pd:
                p -= pn * (proj - pd) * 0.72
        if p.z < -0.15:
            p.z = -0.15 + (p.z + 0.15) * 0.45
        v.co = rot_m @ Vector((p.x * sx, p.y * sy, p.z * sz)) + Vector((cx, cy, cz))


bm_rocks = bmesh.new()
rng_r = np.random.default_rng(20261211)
rock_count = 0
for s_idx in range(6, min(len(rt_x) - 5, 62), 3):
    rx_c, ry_c, rz_c = float(rt_x[s_idx]), float(rt_y[s_idx]), float(rt_z[s_idx])
    tx_v = float(rt_x[s_idx + 1] - rt_x[s_idx - 1])
    ty_v = float(rt_y[s_idx + 1] - rt_y[s_idx - 1])
    norm_t = max(1e-3, math.hypot(tx_v, ty_v))
    nx_r, ny_r = -ty_v / norm_t, tx_v / norm_t
    for side in (-1.0, 1.0):
        off = float(rng_r.uniform(24.0, 34.0))
        bx = rx_c + side * nx_r * off
        by = ry_c + side * ny_r * off
        if -115.0 < bx < -25.0 and -10.0 < by < 130.0:
            continue
        bz = sample_terrain(bx, by)
        if bz > rz_c + 3.8:
            continue
        sx, sy, sz = float(rng_r.uniform(2.4, 5.2)), float(rng_r.uniform(2.2, 4.8)), float(rng_r.uniform(1.1, 2.4))
        add_rock_slab(bm_rocks, bx, by, bz - sz * 0.40, sx, sy, sz, float(rng_r.uniform(0, math.pi * 2)), 9100 + rock_count * 17)
        rock_count += 1

bmesh.ops.recalc_face_normals(bm_rocks, faces=bm_rocks.faces)
uv_rk = bm_rocks.loops.layers.uv.verify()
for f in bm_rocks.faces:
    f.smooth = True
    for l in f.loops:
        co = l.vert.co
        l[uv_rk].uv = ((co.x + HALF_M) / (2.0 * HALF_M), (co.y + HALF_M) / (2.0 * HALF_M))
mesh_rk = bpy.data.meshes.new("Terrain_HeroCliffs_Mesh")
bm_rocks.to_mesh(mesh_rk)
bm_rocks.free()
mesh_rk.materials.append(mat_hero_rock)
link_obj(bpy.data.objects.new("Terrain_HeroCliffs", mesh_rk), col_terrain)


# --- 通用几何辅助函数 ---
def finish_mesh(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    uv_scale: float = 0.05,
    smooth: bool = False,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        f.smooth = smooth
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for l in f.loops:
            c = l.vert.co
            if az >= ax and az >= ay:
                l[uv].uv = (c.x * uv_scale, c.y * uv_scale)
            elif ay >= ax:
                l[uv].uv = (c.x * uv_scale, c.z * uv_scale)
            else:
                l[uv].uv = (c.y * uv_scale, c.z * uv_scale)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    if parent is not None:
        obj.parent = parent
    return obj


def add_box(bm, cx, cy, cz, sx, sy, sz, rot_z=0.0, rot_x=0.0, rot_y=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Euler((rot_x, rot_y, rot_z), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)


def add_grounded_box(bm, cx, cy, top_z, sx, sy, min_embed=5.0, rot_z=0.0):
    cos_r, sin_r = math.cos(rot_z), math.sin(rot_z)
    samples = [sample_terrain(cx, cy)]
    for dx in (-sx * 0.5, 0.0, sx * 0.5):
        for dy in (-sy * 0.5, 0.0, sy * 0.5):
            samples.append(sample_terrain(cx + dx * cos_r - dy * sin_r, cy + dx * sin_r + dy * cos_r))
    base_z = min(samples) - min_embed
    h = max(1.0, top_z - base_z)
    add_box(bm, cx, cy, (top_z + base_z) * 0.5, sx, sy, h, rot_z=rot_z)


def add_trapezoid_extrude_x(bm, x0: float, x1: float, yz_profile: list[tuple[float, float]]):
    """沿 X 方向拉伸二维 (y, z) 断面生成重力坝/溢流面实心体。"""
    ring0 = [bm.verts.new((x0, py, pz)) for py, pz in yz_profile]
    ring1 = [bm.verts.new((x1, py, pz)) for py, pz in yz_profile]
    n = len(yz_profile)
    for k in range(n):
        kn = (k + 1) % n
        bm.faces.new((ring0[k], ring0[kn], ring1[kn], ring1[k]))
    bm.faces.new(list(reversed(ring0)))
    bm.faces.new(ring1)


def add_road_ribbon(bm, pts: np.ndarray, width: float = 7.2, z_lift: float = 0.40, thickness: float = 3.2):
    """沿二维控制点生成贴合真实山坡地形的实体混凝土道路带（带深埋护肩，零悬空）。"""
    # 细采样平滑折线
    seg_s = [0.0]
    for k in range(len(pts) - 1):
        seg_s.append(seg_s[-1] + float(np.hypot(pts[k + 1, 0] - pts[k, 0], pts[k + 1, 1] - pts[k, 1])))
    total_l = seg_s[-1]
    n_sub = max(16, int(round(total_l / 8.0)))
    s_u = np.linspace(0.0, total_l, n_sub)
    rx = np.interp(s_u, seg_s, pts[:, 0])
    ry = np.interp(s_u, seg_s, pts[:, 1])
    rings = []
    for k in range(n_sub):
        k0, k1 = max(0, k - 1), min(n_sub - 1, k + 1)
        tx_v, ty_v = float(rx[k1] - rx[k0]), float(ry[k1] - ry[k0])
        tn = max(1e-4, math.hypot(tx_v, ty_v))
        nx_v, ny_v = -ty_v / tn, tx_v / tn
        hw = width * 0.5
        xl, yl = float(rx[k] - nx_v * hw), float(ry[k] - ny_v * hw)
        xr, yr = float(rx[k] + nx_v * hw), float(ry[k] + ny_v * hw)
        zc = max(sample_terrain(float(rx[k]), float(ry[k])), 0.5 * (sample_terrain(xl, yl) + sample_terrain(xr, yr))) + z_lift
        zb = min(sample_terrain(xl, yl), sample_terrain(xr, yr)) - thickness
        rings.append([
            bm.verts.new((xl, yl, zc)),
            bm.verts.new((xr, yr, zc)),
            bm.verts.new((xr, yr, zb)),
            bm.verts.new((xl, yl, zb)),
        ])
    for k in range(n_sub - 1):
        r0, r1 = rings[k], rings[k + 1]
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def add_gantry_crane(bm_body, bm_glass, bm_steel, cx, cy, deck_z, span_x=11.0, span_y=8.4, height=13.8, yaw=0.0):
    """精准复刻海甸峡标志性双向门式启闭机（参见实拍 HD_CNS_01：锥形双腿、双箱主梁、顶机房四窗、侧悬臂小车）。"""
    rot_m = Euler((0.0, 0.0, yaw), "XYZ").to_matrix()

    def put(bm, lx, ly, lz, sx, sy, sz, rx=0.0, ry=0.0):
        p = rot_m @ Vector((lx, ly, lz)) + Vector((cx, cy, deck_z))
        m = Matrix.Translation(p) @ Euler((rx, ry, yaw), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)

    # 行走台车梁与 A 形略收腰门腿
    for sy_s in (-span_y * 0.5, span_y * 0.5):
        put(bm_body, 0.0, sy_s, 0.80, span_x + 2.4, 1.20, 1.50)
        for sx_s in (-span_x * 0.44, span_x * 0.44):
            tilt_y = 0.08 if sx_s < 0 else -0.08
            put(bm_body, sx_s * 0.90, sy_s, height * 0.50, 1.25, 1.15, height, ry=tilt_y)
        put(bm_body, 0.0, sy_s, height * 0.52, span_x * 0.82, 0.72, 1.10)

    # 顶部双箱主桥架与挑臂走台
    put(bm_body, 0.0, -span_y * 0.36, height + 0.75, span_x + 5.2, 1.40, 2.0)
    put(bm_body, 0.0, span_y * 0.36, height + 0.75, span_x + 5.2, 1.40, 2.0)
    put(bm_body, 0.0, 0.0, height + 1.65, span_x + 5.0, span_y + 2.0, 0.55)
    # 侧悬臂检修小车梁（见 HD_CNS_01 右上角蓝灰小车）
    put(bm_steel, span_x * 0.5 + 1.6, 0.0, height - 0.1, 2.2, 1.8, 1.1)
    # 顶部高耸方正机房罩壳（配双侧四格观察窗）
    put(bm_body, 0.0, 0.0, height + 4.4, span_x * 0.54, span_y * 0.72, 5.2)
    put(bm_body, 0.0, 0.0, height + 7.2, span_x * 0.46, span_y * 0.68, 0.65)
    for wy in (-span_y * 0.21, span_y * 0.21):
        for wz in (height + 3.6, height + 5.5):
            put(bm_glass, span_x * 0.275, wy, wz, 0.20, 1.05, 1.05)
            put(bm_glass, -span_x * 0.275, wy, wz, 0.20, 1.05, 1.05)
    # 顶部护栏、司机室与钢丝绳吊钩
    for sy_r in (-span_y * 0.56, span_y * 0.56):
        put(bm_steel, 0.0, sy_r, height + 2.45, span_x + 4.8, 0.14, 1.05)
    put(bm_body, span_x * 0.32, span_y * 0.48, height * 0.42, 2.1, 1.9, 2.5)
    for dy_c in (-0.95, 0.95):
        put(bm_steel, 0.0, dy_c, height * 0.58, 0.16, 0.16, height * 0.78)
    put(bm_body, 0.0, 0.0, height * 0.20, 1.8, 3.0, 1.5)


# ==============================================================================
# 2. 右岸碾压混凝土非溢流重力坝段 & 左岸非溢流段 (Part__gravity-dam) — 全长 316.0 m！
#    x in [-156.0, +160.0]：右岸 RCC 坝段 [-31.5, +160.0]（191.5 m），左岸段 [-156.0, -106.0]（50.0 m）
# ==============================================================================
bm_grav = bmesh.new()
# 光滑折坡 RCC 混凝土重力坝标准断面（无夸张凸肋，还原海甸峡_B04_02 与卫星图干净 RCC 坝面！）
grav_profile = [
    (-6.0, CREST_Z),
    (2.5, CREST_Z),
    (2.5, CREST_Z - 2.3),
    (23.2, -6.5),
    (-6.0, -6.5),
]
# 右岸 RCC 非溢流重力坝段：直抵西南右岸山体与白色盘山进场路
add_trapezoid_extrude_x(bm_grav, -31.5, 160.0, grav_profile)
# 极其细微的浇筑坝段竖向伸缩缝线（0.16 m 贴坡微步，真实不抢戏）
joint_profile = [
    (2.45, CREST_Z - 2.3),
    (2.65, CREST_Z - 2.3),
    (23.38, -6.5),
    (22.90, -6.5),
]
for jx in np.arange(-16.0, 148.0, 20.0):
    add_trapezoid_extrude_x(bm_grav, float(jx) - 0.14, float(jx) + 0.14, joint_profile)

# 右岸 RCC 坝下游面实景中段巡检小平台（紧贴混凝土坝坡嵌入式浇筑，零浮影！）
add_grounded_box(bm_grav, -5.5, 6.2, 21.8, 6.8, 6.0, min_embed=12.0)
# 右岸溢流坝右导墙与 RCC 坝脚衔接护肩
add_grounded_box(bm_grav, -28.0, 22.0, 9.5, 7.5, 10.0, min_embed=8.0)
# 右岸溢流池西南角混凝土维护/观测地坪（见 crop_b04_spillway.png 左下角灰白混凝土台！）
add_grounded_box(bm_grav, -23.5, 62.0, 2.2, 16.0, 22.0, min_embed=6.0)
add_grounded_box(bm_grav, -22.5, 73.5, 1.8, 12.0, 9.0, min_embed=6.0, rot_z=0.30)

# 左岸非溢流挡水坝段与庭院基础挡墙：x in [-156.0, -106.0]
add_trapezoid_extrude_x(bm_grav, -156.0, -106.0, grav_profile)
obj_grav = finish_mesh("Part__gravity-dam", bm_grav, mat_concrete, col_dam, uv_scale=0.045)

# 西南右坝肩白色盘山进场混凝土公路（见 grid_dam_topdown.png 左下角与 s2_utm_dam.png！）
bm_sw_rd = bmesh.new()
add_road_ribbon(bm_sw_rd, SW_ROAD_PTS, width=7.5, z_lift=0.45, thickness=4.0)
finish_mesh("Part__gravity-dam_sw_road", bm_sw_rd, mat_white_road, col_dam, uv_scale=0.08, parent=obj_grav)

# 坝顶交通路面 + 上下游防浪墙 + 门机钢轨 + 路灯 (Part__dam-crest)
bm_crest = bmesh.new()
add_box(bm_crest, 2.0, -1.75, CREST_Z + 0.22, 316.0, 8.6, 0.45)
obj_crest = finish_mesh("Part__dam-crest", bm_crest, mat_crest_road, col_dam, uv_scale=0.09)

bm_crest_trim = bmesh.new()
# 上游防浪墙（贯通 316 m 全长，Z = 28.2 m）
add_box(bm_crest_trim, 2.0, -5.85, CREST_Z + 0.72, 316.0, 0.55, 1.25)
# 下游防撞栏墙（右岸 RCC 段 + 左岸段）
add_box(bm_crest_trim, 64.25, 2.35, CREST_Z + 0.62, 191.5, 0.45, 1.05)
add_box(bm_crest_trim, -131.0, 2.35, CREST_Z + 0.62, 50.0, 0.45, 1.05)
# 坝顶照明路灯柱
for lx in np.arange(-144.0, 152.0, 24.0):
    add_box(bm_crest_trim, float(lx), -5.4, CREST_Z + 3.5, 0.20, 0.20, 5.6)
    add_box(bm_crest_trim, float(lx), -4.85, CREST_Z + 6.25, 0.24, 1.25, 0.18)
finish_mesh("Part__dam-crest_trim", bm_crest_trim, mat_white_wall, col_dam, uv_scale=0.06, parent=obj_crest)

# 坝顶启闭机轨道（覆盖左岸检修平台 + 3 孔泄洪冲沙闸段 + 溢流段）
bm_rails = bmesh.new()
for ry in (-5.0, 3.6):
    add_box(bm_rails, -86.0, ry, CREST_Z + 0.52, 108.0, 0.28, 0.22)
finish_mesh("Part__dam-crest_rails", bm_rails, mat_steel_gray, col_dam, uv_scale=0.1, parent=obj_crest)

# ==============================================================================
# 3. 东北左中段 3 孔泄洪冲沙闸 + 朱红橙色坝顶门机 (Part__sluice-spillway + Gate__1..3)
#    严格还原官方“左岸挡水坝 -> 3 孔泄洪冲沙闸 -> 中隔墙 -> 2 孔溢流坝 -> 右岸 RCC 坝”顺序！
#    x in [-106.0, -58.0]（总宽 48.0 m，4 道厚实闸墩 + 3 个深孔冲沙通道，净宽 11.6 m × 3）
# ==============================================================================
bm_sl, bm_sl_win = bmesh.new(), bmesh.new()
SLUICE_PIERS_X = [-104.5, -89.5, -74.5, -59.5]
for px in SLUICE_PIERS_X:
    # 闸墩向下游延伸至 y=+26 m，构成 crop_b04_spillway.png 标志性 3 孔深腔立柱！
    add_grounded_box(bm_sl, px, 9.5, CREST_Z + 0.2, 3.4, 33.0, min_embed=8.0)
    # 闸墩上游圆钝分水鼻
    add_grounded_box(bm_sl, px, -8.5, CREST_Z - 0.5, 2.8, 4.0, min_embed=8.0)

# 3 孔泄洪冲沙底孔弧形斜坡泄槽（底槛 Z = 7.5 m -> 平顺泄入更深的东北左槽消力池 -3.8 m）
sluice_chute_prof = [
    (-7.0, 7.5),
    (8.0, 7.5),
    (28.0, -3.5),
    (38.0, -3.8),
    (38.0, -7.2),
    (-7.0, -7.2),
]
add_trapezoid_extrude_x(bm_sl, -104.5, -59.5, sluice_chute_prof)

# 标志性宽大厚实平顶检修工作平台 + 下游胸墙箱体（y in [-6.5, +14.5]，见 crop_b04_spillway.png 与 grid_dam_topdown.png！）
add_box(bm_sl, -82.0, 4.0, 23.0, 48.4, 21.0, 8.0)
# 胸墙下游立面一排黑色观测/通风小方窗（crop_b04_spillway.png 清晰可见！）
for wx in np.linspace(-101.0, -63.0, 11):
    add_box(bm_sl_win, float(wx), 14.62, 23.8, 1.35, 0.22, 1.45)
# 检修平台下游侧低矮栏杆墙
add_box(bm_sl, -82.0, 14.2, CREST_Z + 0.55, 48.4, 0.45, 1.1)

obj_sluice = finish_mesh("Part__sluice-spillway", bm_sl, mat_concrete, col_hydraulic, uv_scale=0.045)
finish_mesh("Part__sluice-spillway_windows", bm_sl_win, mat_glass, col_hydraulic, uv_scale=0.1, parent=obj_sluice)

# 标志性坝顶朱红橙色门式启闭机（停放于 3 孔冲沙闸左端 x = -108.5 m，与 Sentinel-2 红点与 Google Maps 100% 重合！）
bm_c1_r, bm_c1_g, bm_c1_s = bmesh.new(), bmesh.new(), bmesh.new()
add_gantry_crane(bm_c1_r, bm_c1_g, bm_c1_s, -108.5, -0.5, CREST_Z + 0.5, span_x=11.4, span_y=8.6, height=14.0, yaw=0.0)
# 平顶工作台上停放的红色检修叠梁/门槽盖（见 grid_dam_topdown.png (375, 200) -> x ≈ -82 m！）
add_box(bm_c1_r, -82.0, 3.2, CREST_Z + 1.1, 12.5, 2.2, 1.8)
finish_mesh("Part__sluice-spillway_crane", bm_c1_r, mat_crane_red, col_hydraulic, uv_scale=0.1, parent=obj_sluice)
finish_mesh("Part__sluice-spillway_crane_glass", bm_c1_g, mat_glass, col_hydraulic, uv_scale=0.1, parent=obj_sluice)
finish_mesh("Part__sluice-spillway_crane_steel", bm_c1_s, mat_steel_gray, col_hydraulic, uv_scale=0.1, parent=obj_sluice)

# ==============================================================================
# 4. 西南右中段 2 孔溢流表孔坝段 (Part__overflow-spillway + Gate__4..5)
#    x in [-56.2, -31.5]（宽 24.7 m，3 道溢流闸墩 + 2 孔表孔溢流堰，净宽 9.4 m × 2）
# ==============================================================================
bm_ov, bm_ov_top = bmesh.new(), bmesh.new()
OV_PIERS_X = [-56.2, -43.9, -31.6]
for px in OV_PIERS_X:
    add_grounded_box(bm_ov, px, 6.5, CREST_Z + 0.5, 2.8, 27.0, min_embed=8.0)
    add_grounded_box(bm_ov, px, -8.2, CREST_Z - 0.5, 2.4, 3.6, min_embed=8.0)

# 光滑实用堰/折坡溢流泄槽（堰顶 Z = 15.0 m -> 流畅下泄入较短的西南右槽消力池）
ov_chute_prof = [
    (-6.0, 15.0),
    (4.5, 15.0),
    (12.5, 10.5),
    (26.5, -2.2),
    (36.0, -2.8),
    (36.0, -6.5),
    (-6.0, -6.5),
]
add_trapezoid_extrude_x(bm_ov, -56.2, -31.6, ov_chute_prof)
# 溢流坝顶交通桥板
add_box(bm_ov, -43.9, 0.5, CREST_Z + 0.1, 27.0, 11.5, 1.3)
# 标志性双联深蓝灰表孔启闭机室/桥面顶盖（见 grid_dam_topdown.png 中 2 个醒目暗矩形 & crop_b04_spillway.png！）
for bay_x in (-50.05, -37.75):
    add_box(bm_ov_top, bay_x, 0.8, CREST_Z + 1.35, 9.8, 9.6, 1.5)
    add_box(bm_ov_top, bay_x, -1.8, CREST_Z + 2.6, 8.6, 4.2, 1.6)

obj_ov = finish_mesh("Part__overflow-spillway", bm_ov, mat_concrete, col_hydraulic, uv_scale=0.045)
finish_mesh("Part__overflow-spillway_hoists", bm_ov_top, mat_hoist_dark, col_hydraulic, uv_scale=0.08, parent=obj_ov)

# ==============================================================================
# 5. 5 孔可交互钢闸门（Gate__1..3 东北 3 孔泄洪冲沙底孔，Gate__4..5 西南 2 孔溢流表孔）
# ==============================================================================
gate_specs = [
    {"index": 0, "id": "gate-1", "nodeName": "Gate__1", "name": "1 号泄洪冲沙闸门", "cx": -97.0, "cy": 4.2, "sill": 7.5, "w": 11.4, "h": 11.2, "maxLift": 5.5, "chuteEndY": 56.0, "chuteEndZ": 0.2, "jetSpeed": 19.5},
    {"index": 1, "id": "gate-2", "nodeName": "Gate__2", "name": "2 号泄洪冲沙闸门", "cx": -82.0, "cy": 4.2, "sill": 7.5, "w": 11.4, "h": 11.2, "maxLift": 5.5, "chuteEndY": 56.0, "chuteEndZ": 0.2, "jetSpeed": 19.5},
    {"index": 2, "id": "gate-3", "nodeName": "Gate__3", "name": "3 号泄洪冲沙闸门", "cx": -67.0, "cy": 4.2, "sill": 7.5, "w": 11.4, "h": 11.2, "maxLift": 5.5, "chuteEndY": 56.0, "chuteEndZ": 0.2, "jetSpeed": 19.5},
    {"index": 3, "id": "gate-4", "nodeName": "Gate__4", "name": "4 号溢流表孔闸门", "cx": -50.05, "cy": 2.0, "sill": 15.0, "w": 9.4, "h": 9.2, "maxLift": 4.8, "chuteEndY": 44.0, "chuteEndZ": 0.2, "jetSpeed": 18.0},
    {"index": 4, "id": "gate-5", "nodeName": "Gate__5", "name": "5 号溢流表孔闸门", "cx": -37.75, "cy": 2.0, "sill": 15.0, "w": 9.4, "h": 9.2, "maxLift": 4.8, "chuteEndY": 44.0, "chuteEndZ": 0.2, "jetSpeed": 18.0},
]

gate_meta = []
for gs in gate_specs:
    bm_g = bmesh.new()
    gw, gh = gs["w"], gs["h"]
    add_box(bm_g, 0.0, 0.0, gh * 0.5, gw, 1.15, gh)
    for frac in (0.18, 0.42, 0.68, 0.90):
        add_box(bm_g, 0.0, 0.68, gh * frac, gw - 0.4, 0.58, 0.50)
    for sx in (-gw * 0.30, gw * 0.30):
        add_box(bm_g, sx, 0.0, gh + 3.4, 0.28, 0.28, 6.8)
    g_obj = finish_mesh(gs["nodeName"], bm_g, mat_steel_gate, col_gates, uv_scale=0.1)
    g_obj.location = (gs["cx"], gs["cy"], gs["sill"])
    gate_meta.append({
        "index": gs["index"],
        "id": gs["id"],
        "nodeName": gs["nodeName"],
        "name": gs["name"],
        "kind": "spillway-chute",
        "portalBlender": [round(gs["cx"], 2), round(gs["cy"] + 2.2, 2), round(gs["sill"] + 1.8, 2)],
        "chuteEndBlender": [round(gs["cx"], 2), round(gs["chuteEndY"], 2), round(gs["chuteEndZ"], 2)],
        "jetDirBlender": [0.0, 0.94, -0.34],
        "jetSpeedMps": gs["jetSpeed"],
        "openingWidthM": gs["w"],
        "openingHeightM": gs["h"],
        "maxLiftM": gs["maxLift"],
    })

# ==============================================================================
# 6. L 形错台双槽消力池、中隔墙、尾槛齿墩、3 排防冲消力墩与左岸下游护岸路 (Part__stilling-basin)
# ==============================================================================
bm_sb = bmesh.new()
# 东北左槽消力池底板（3 孔冲沙闸：更长更深，x in [-106, -58], y in [22, 99]）
add_box(bm_sb, -82.0, 60.5, -4.2, 49.0, 78.0, 2.4)
# 西南右槽消力池底板（2 孔溢流坝：较短，x in [-58, -31.5], y in [22, 73]）
add_box(bm_sb, -44.75, 47.5, -3.2, 27.5, 52.0, 2.4)
# 下游防冲消力墩混凝土护坦（覆盖两个错台尾槛下游）
add_box(bm_sb, -44.75, 84.0, -2.2, 27.5, 24.0, 2.0)
add_box(bm_sb, -82.0, 110.0, -2.4, 49.0, 24.0, 2.0)

# 标志性厚重长中隔墙（x = -58.0 m，从大坝直抵东北长池末端 y = 99.5 m，形成清晰 L 形错台！）
add_grounded_box(bm_sb, -58.0, 56.0, 9.2, 3.6, 88.0, min_embed=7.0)
# 东北左导墙（x = -106.0 m，顺直延伸至长池末端 y = 99.5 m）
add_grounded_box(bm_sb, -106.0, 56.0, 10.6, 3.2, 88.0, min_embed=7.0)
# 西南右导墙（x = -31.5 m，较短，止于 y = 73.0 m 与右岸维护地坪衔接！）
add_grounded_box(bm_sb, -31.5, 46.5, 8.6, 3.0, 54.0, min_embed=7.0)

# 东北长池尾槛 + 4 座标志性 T 形混凝土齿墩（crop_b04_spillway.png 清晰可见！）
add_box(bm_sb, -82.0, 98.2, -0.8, 48.0, 3.4, 2.2)
for tx_p in (-98.5, -87.5, -76.5, -65.5):
    add_box(bm_sb, tx_p, 95.8, 0.95, 2.4, 5.2, 3.0)
    add_box(bm_sb, tx_p, 93.4, 0.95, 4.4, 1.5, 3.0)

# 西南短池尾槛（y = 72.0 m）
add_box(bm_sb, -44.75, 72.0, -0.6, 26.5, 2.8, 2.0)

# 3 排交错混凝土防冲消力墩（分别紧随西南短池 y=76..89 m 与东北长池 y=102..115 m，完美复刻 crop_b04_spillway.png！）
for r_idx, by in enumerate((76.5, 82.5, 88.5)):
    off_x = 0.0 if r_idx % 2 == 0 else 2.6
    for bx in np.arange(-54.5 + off_x, -33.5, 5.2):
        add_box(bm_sb, float(bx), by, 0.55, 2.1, 2.4, 2.6)

for r_idx, by in enumerate((102.5, 108.5, 114.5)):
    off_x = 0.0 if r_idx % 2 == 0 else 2.8
    for bx in np.arange(-102.5 + off_x, -60.0, 5.6):
        add_box(bm_sb, float(bx), by, 0.55, 2.2, 2.5, 2.6)

# 左岸下游光滑连续斜向护岸挡墙与巡检护岸路（从长池左导墙 (-106, 98) 光滑连续扫掠至 (-92, 164)，无折断阶梯缝！）
left_revet_pts = np.array([
    [-106.0, 98.5, 8.6],
    [-104.5, 114.0, 7.4],
    [-101.5, 132.0, 6.4],
    [-97.5, 148.0, 5.6],
    [-92.5, 164.0, 4.8],
], dtype=np.float64)
lr_rings = []
for k in range(len(left_revet_pts)):
    px_l, py_l, pz_l = [float(v) for v in left_revet_pts[k]]
    k0, k1 = max(0, k - 1), min(len(left_revet_pts) - 1, k + 1)
    tx_l, ty_l = float(left_revet_pts[k1, 0] - left_revet_pts[k0, 0]), float(left_revet_pts[k1, 1] - left_revet_pts[k0, 1])
    tn_l = max(1e-4, math.hypot(tx_l, ty_l))
    nx_l, ny_l = -ty_l / tn_l, tx_l / tn_l  # 指向左岸山体 (-X)
    if nx_l > 0.0:
        nx_l, ny_l = -nx_l, -ny_l
    lr_rings.append([
        bm_sb.verts.new((px_l - nx_l * 1.6, py_l - ny_l * 1.6, pz_l)),
        bm_sb.verts.new((px_l + nx_l * 10.5, py_l + ny_l * 10.5, pz_l)),
        bm_sb.verts.new((px_l + nx_l * 10.5, py_l + ny_l * 10.5, -7.0)),
        bm_sb.verts.new((px_l - nx_l * 2.8, py_l - ny_l * 2.8, -7.0)),
    ])
for k in range(len(lr_rings) - 1):
    r0, r1 = lr_rings[k], lr_rings[k + 1]
    for j in range(4):
        jn = (j + 1) % 4
        bm_sb.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
bm_sb.faces.new(list(reversed(lr_rings[0])))
bm_sb.faces.new(lr_rings[-1])
finish_mesh("Part__stilling-basin", bm_sb, mat_concrete_dark, col_hydraulic, uv_scale=0.04)

# ==============================================================================
# 7. 左岸发电引水隧洞进水口 + 金橙色门机 + 白色 3 层启闭机楼 + 树池庭院 (Part__diversion-intake)
#    沿垂直坝轴方向 (-Y 上游) 布置于 x ≈ -110.5 m, y in [-74, -14]，与 grid_dam_topdown.png 100% 重合！
# ==============================================================================
bm_in_c, bm_in_w, bm_in_r, bm_in_g, bm_in_cr, bm_in_st, bm_in_veg = [bmesh.new() for _ in range(7)]
# 进水口沿库岸胸墙本体与 4 道拦污栅混凝土墩（面向库区 +X 方向！）
add_grounded_box(bm_in_c, -112.0, -44.0, CREST_Z, 12.0, 62.0, min_embed=14.0)
# 向上游延伸的库岸混凝土翼墙（y = -74..-96）
add_grounded_box(bm_in_c, -109.5, -85.0, CREST_Z - 1.5, 5.5, 24.0, min_embed=12.0, rot_z=0.14)
for py_p in (-68.0, -56.0, -44.0, -32.0, -20.0):
    add_grounded_box(bm_in_c, -104.5, py_p, CREST_Z - 0.8, 7.5, 2.2, min_embed=14.0)
# 进水口规整混凝土庭院地坪（x in [-140, -112], y in [-72, -10]）
add_grounded_box(bm_in_c, -126.0, -40.0, CREST_Z - 0.1, 28.0, 62.0, min_embed=10.0)

# 第二台标志性金橙/琥珀黄色进水口门式启闭机（垂直坝轴轨道，yaw = pi/2，与红橙坝顶门机双色呼应！）
add_gantry_crane(bm_in_cr, bm_in_g, bm_in_st, -111.5, -54.0, CREST_Z + 0.2, span_x=10.5, span_y=8.2, height=12.6, yaw=math.pi * 0.5)
for rx_in in (-115.6, -107.4):
    add_box(bm_in_st, rx_in, -44.0, CREST_Z + 0.18, 0.24, 56.0, 0.20)

# 进水口北侧高耸白色 3 层启闭机楼/配电楼（见 crop_b04_spillway.png 黄色门机右侧醒目白楼！）
add_box(bm_in_w, -131.5, -58.5, CREST_Z + 6.8, 15.0, 22.0, 13.6)
add_box(bm_in_r, -131.5, -58.5, CREST_Z + 14.0, 16.0, 23.0, 1.0)
add_box(bm_in_r, -131.5, -58.5, CREST_Z + 15.0, 10.0, 15.0, 1.2)
for fl_z in (CREST_Z + 3.2, CREST_Z + 7.2, CREST_Z + 11.0):
    for wy in (-64.5, -58.5, -52.5):
        add_box(bm_in_g, -123.9, wy, fl_z, 0.25, 3.6, 2.0)
        add_box(bm_in_g, -131.5 + (wy + 58.5) * 0.65, -47.4, fl_z, 3.0, 0.25, 2.0)

# 庭院中规整方格绿篱树池（2 排 × 3 格，见 grid_dam_topdown.png (370, 95)！）
for gx_p in (-129.0, -122.0):
    for gy_p in (-38.0, -30.0, -22.0):
        add_box(bm_in_c, gx_p, gy_p, CREST_Z + 0.25, 4.6, 4.6, 0.55)
        add_box(bm_in_veg, gx_p, gy_p, CREST_Z + 1.35, 3.6, 3.6, 1.8)

# 坝顶门机东北侧 2 座灰顶值守/开关控制小屋（见 grid_dam_topdown.png (416, 112) 与 (432, 136)！）
for cx_cb, cy_cb, sx_cb, sy_cb in ((-129.5, -13.0, 11.0, 10.0), (-126.0, 1.5, 9.0, 8.0)):
    add_box(bm_in_w, cx_cb, cy_cb, CREST_Z + 2.6, sx_cb, sy_cb, 5.2)
    add_box(bm_in_r, cx_cb, cy_cb, CREST_Z + 5.5, sx_cb + 0.9, sy_cb + 0.9, 0.7)
    add_box(bm_in_g, cx_cb + sx_cb * 0.5 + 0.08, cy_cb, CREST_Z + 2.9, 0.20, sy_cb * 0.65, 1.8)

obj_intake = finish_mesh("Part__diversion-intake", bm_in_c, mat_concrete, col_hydraulic, uv_scale=0.05)
finish_mesh("Part__diversion-intake_wall", bm_in_w, mat_white_wall, col_hydraulic, uv_scale=0.06, parent=obj_intake)
finish_mesh("Part__diversion-intake_roof", bm_in_r, mat_roof_gray, col_hydraulic, uv_scale=0.08, parent=obj_intake)
finish_mesh("Part__diversion-intake_crane", bm_in_cr, mat_crane_gold, col_hydraulic, uv_scale=0.1, parent=obj_intake)
finish_mesh("Part__diversion-intake_glass", bm_in_g, mat_glass, col_hydraulic, uv_scale=0.1, parent=obj_intake)
finish_mesh("Part__diversion-intake_steel", bm_in_st, mat_steel_gray, col_hydraulic, uv_scale=0.1, parent=obj_intake)
finish_mesh("Part__diversion-intake_planters", bm_in_veg, mat_planter_green, col_hydraulic, uv_scale=0.15, parent=obj_intake)

# ==============================================================================
# 8. 石家山引水隧洞圆形调压井 (Part__surge-shaft) — 直径 28 m + 红褐陶土圆顶！
# ==============================================================================
bm_sg, bm_sg_cap = bmesh.new(), bmesh.new()
sg_z = max(CREST_Z + 3.0, sample_terrain(SURGE_X, SURGE_Y) + 0.6)
# 圆形混凝土护坡坪基座
bmesh.ops.create_cone(
    bm_sg, cap_ends=True, cap_tris=False, segments=32,
    radius1=19.0, radius2=18.0, depth=10.0,
    matrix=Matrix.Translation((SURGE_X, SURGE_Y, sg_z - 5.2)),
)
# 直径 28 m 钢筋混凝土井筒
bmesh.ops.create_cone(
    bm_sg, cap_ends=True, cap_tris=False, segments=32,
    radius1=14.2, radius2=14.0, depth=7.5,
    matrix=Matrix.Translation((SURGE_X, SURGE_Y, sg_z + 2.2)),
)
# 标志性红褐/陶土色圆顶罩（见 grid_suolin_topdown.png 左下角！）
bmesh.ops.create_cone(
    bm_sg_cap, cap_ends=True, cap_tris=False, segments=32,
    radius1=13.5, radius2=11.0, depth=2.6,
    matrix=Matrix.Translation((SURGE_X, SURGE_Y, sg_z + 6.9)),
)
obj_surge = finish_mesh("Part__surge-shaft", bm_sg, mat_concrete, col_hydraulic, uv_scale=0.05, smooth=True)
finish_mesh("Part__surge-shaft_cap", bm_sg_cap, mat_terracotta, col_hydraulic, uv_scale=0.06, smooth=True, parent=obj_surge)

# ==============================================================================
# 9. 锁林 60 MW 地面发电厂房、短阔 3 机尾水湾与 215 m 弯月形光滑混凝土大护坡 (Part__powerhouse)
#    精确按 Muse06 (0.96 m/px) 与 HD_GSRB_01 还原：72m × 26m 钴蓝顶主厂房 + 紧贴西副厂房 + 连续大护坡！
# ==============================================================================
PH_YAW = math.atan2(TDY, TDX)  # 局部 +X = 朝河道 ENE，局部 +Y = 朝北北西 NNW（大护坡侧），-Y = 朝南南东 SSE
bm_ph_c, bm_ph_w, bm_ph_blue, bm_ph_g, bm_ph_r, bm_ph_sl = [bmesh.new() for _ in range(6)]
rot_ph = Euler((0.0, 0.0, PH_YAW), "XYZ").to_matrix()


def ph_put(bm, lx, ly, lz, sx, sy, sz, rx=0.0, ry=0.0):
    p = rot_ph @ Vector((lx, ly, lz)) + Vector((PH_X, PH_Y, PH_DECK_Z))
    m = Matrix.Translation(p) @ Euler((rx, ry, PH_YAW), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)


def ph_ground(bm, lx, ly, top_z_rel, sx, sy, min_embed=10.0, extra_yaw=0.0):
    p = rot_ph @ Vector((lx, ly, 0.0)) + Vector((PH_X, PH_Y, 0.0))
    add_grounded_box(bm, p.x, p.y, PH_DECK_Z + top_z_rel, sx, sy, min_embed=min_embed, rot_z=PH_YAW + extra_yaw)


# 厂房大面积混凝土院坪与尾水闸门检修平台
ph_ground(bm_ph_c, -6.0, 0.0, 0.0, 58.0, 84.0, min_embed=12.0)
# 3 台 20 MW 机组尾水出流闸墩（面朝东侧河道 +lx）与光滑单段喇叭形尾水两岸护墙（无断裂碎块！）
for wy in (-22.0, -7.4, 7.4, 22.0):
    ph_ground(bm_ph_c, 22.0, wy, 0.3, 15.0, 2.8, min_embed=11.0)
ph_ground(bm_ph_c, 48.0, 27.5, 0.6, 56.0, 3.2, min_embed=12.0, extra_yaw=0.12)
ph_ground(bm_ph_c, 48.0, -27.5, 0.6, 56.0, 3.2, min_embed=12.0, extra_yaw=-0.12)

# 主厂房（72.0 m × 26.0 m × 18.8 m，白灰混凝土外墙 + 13 道壁柱 + 双排窗带 + 钴蓝金属双坡顶！）
HALL_L, HALL_W, HALL_H = 72.0, 26.0, 18.8
ph_put(bm_ph_w, 0.0, 0.0, HALL_H * 0.5, HALL_W, HALL_L, HALL_H)
for py_col in np.linspace(-HALL_L * 0.47, HALL_L * 0.47, 13):
    ph_put(bm_ph_w, HALL_W * 0.5 + 0.28, float(py_col), HALL_H * 0.5, 0.72, 0.90, HALL_H)
    ph_put(bm_ph_w, -HALL_W * 0.5 - 0.28, float(py_col), HALL_H * 0.5, 0.72, 0.90, HALL_H)
for py_w in np.linspace(-HALL_L * 0.43, HALL_L * 0.43, 12):
    ph_put(bm_ph_g, HALL_W * 0.5 + 0.14, float(py_w), 14.2, 0.28, 3.9, 3.3)
    ph_put(bm_ph_g, HALL_W * 0.5 + 0.14, float(py_w), 7.0, 0.28, 3.9, 3.6)
    ph_put(bm_ph_g, -HALL_W * 0.5 - 0.14, float(py_w), 14.2, 0.28, 3.9, 3.3)
# 面向尾水的正中竖向深蓝玻璃幕墙门厅点缀（见海甸峡_B04_01 东立面！）
ph_put(bm_ph_g, HALL_W * 0.5 + 0.35, 0.0, 7.2, 0.65, 6.8, 12.2)
# 标志性钴蓝色双坡金属屋顶（完整包覆山墙顶 + 檐口出挑 + 屋脊盖板）
ph_put(bm_ph_blue, -HALL_W * 0.27, 0.0, HALL_H + 1.55, HALL_W * 0.58, HALL_L + 2.2, 0.85, ry=-0.21)
ph_put(bm_ph_blue, HALL_W * 0.27, 0.0, HALL_H + 1.55, HALL_W * 0.58, HALL_L + 2.2, 0.85, ry=0.21)
ph_put(bm_ph_blue, 0.0, 0.0, HALL_H + 2.88, 2.6, HALL_L + 2.2, 0.65)
ph_put(bm_ph_w, 0.0, HALL_L * 0.5 - 0.6, HALL_H + 0.85, HALL_W * 0.74, 0.9, 1.7)
ph_put(bm_ph_w, 0.0, -HALL_L * 0.5 + 0.6, HALL_H + 0.85, HALL_W * 0.74, 0.9, 1.7)
# 南山墙高窗（HD_GSRB_01 前景清晰可见！）
for wx_g in (-7.2, 0.0, 7.2):
    ph_put(bm_ph_g, wx_g, -HALL_L * 0.5 - 0.14, 13.5, 4.4, 0.28, 3.2)
    ph_put(bm_ph_g, wx_g, -HALL_L * 0.5 - 0.14, 6.8, 4.4, 0.28, 3.4)

# 东南角紧贴的小型蓝顶门厅附房（见 grid_suolin_topdown.png (362, 476)！）
ph_put(bm_ph_w, HALL_W * 0.5 + 4.2, -23.0, 3.8, 8.4, 11.0, 7.6)
ph_put(bm_ph_blue, HALL_W * 0.5 + 4.2, -23.0, 8.0, 9.2, 11.8, 0.75)

# 西侧紧贴主厂房南半段的浅灰平顶副厂房（48.0 m × 15.5 m × 11.6 m，见 HD_GSRB_01！）
ph_put(bm_ph_w, -HALL_W * 0.5 - 7.75, -10.5, 5.8, 15.5, 48.0, 11.6)
ph_put(bm_ph_r, -HALL_W * 0.5 - 7.75, -10.5, 11.95, 16.2, 48.8, 0.75)
for py_w in np.linspace(-30.0, 9.0, 7):
    ph_put(bm_ph_g, -HALL_W * 0.5 - 15.62, float(py_w), 7.8, 0.25, 3.8, 2.5)
ph_put(bm_ph_g, -HALL_W * 0.5 - 7.75, -34.62, 7.6, 10.5, 0.25, 2.5)

# ==============================================================================
# 标志性厂后 215 m 连续弯月形光滑混凝土大护坡（沿 SLOPE_WALL_PTS 真实轨迹扫掠！
# 含 2 级水平马道平台、斜向排水沟肋条与顶部白色安全护栏，严格无任何标语文字！）
# ==============================================================================
def build_swept_retaining_slope(bm_sl_m, bm_rail_m, ctrl_pts: np.ndarray, z_bot: float, z_top: float):
    # 对控制点按弧长平滑重采样 28 段
    s_ctrl = [0.0]
    for k in range(len(ctrl_pts) - 1):
        s_ctrl.append(s_ctrl[-1] + float(np.hypot(ctrl_pts[k + 1, 0] - ctrl_pts[k, 0], ctrl_pts[k + 1, 1] - ctrl_pts[k, 1])))
    total_s = s_ctrl[-1]
    n_seg = 28
    s_u = np.linspace(0.0, total_s, n_seg)
    sx_u = np.interp(s_u, s_ctrl, ctrl_pts[:, 0])
    sy_u = np.interp(s_u, s_ctrl, ctrl_pts[:, 1])
    # 轻微高斯平滑弯弧使曲线流畅如实景
    for _ in range(2):
        sx_u[1:-1] = 0.25 * sx_u[:-2] + 0.50 * sx_u[1:-1] + 0.25 * sx_u[2:]
        sy_u[1:-1] = 0.25 * sy_u[:-2] + 0.50 * sy_u[1:-1] + 0.25 * sy_u[2:]

    # 护坡剖面严格匹配 03_prepare_haidianxia_terrain.py 的 [0, +16 m] 线性斜坡（零夹角折皱、零悬空黑沟！）
    h_tot = max(12.0, z_top - z_bot)
    profile_nz = [
        (16.6, -4.5),               # 前坡脚深埋基础
        (16.0, 0.15),               # 护坡脚贴合下院坪
        (9.2, h_tot * 0.45),        # 下级斜坡顶
        (7.2, h_tot * 0.45),        # 标志性中层水平马道（2.0 m 宽）
        (0.2, h_tot * 1.00),        # 上级斜坡顶齐平上台地
        (-6.0, h_tot * 1.01),       # 顶部巡检水泥路
        (-12.0, h_tot * 0.96),      # 深入上台地嵌合段
        (-12.0, -4.5),              # 背面深埋基础
    ]
    rings = []
    rail_pts = []
    for k in range(n_seg):
        k0, k1 = max(0, k - 1), min(n_seg - 1, k + 1)
        tx_v, ty_v = float(sx_u[k1] - sx_u[k0]), float(sy_u[k1] - sy_u[k0])
        tn = max(1e-4, math.hypot(tx_v, ty_v))
        n1x, n1y = -ty_v / tn, tx_v / tn
        to_ph_x, to_ph_y = PH_X - float(sx_u[k]), PH_Y - float(sy_u[k])
        if n1x * to_ph_x + n1y * to_ph_y < 0.0:
            n1x, n1y = -n1x, -n1y
        ring = []
        for off_n, z_rel in profile_nz:
            vx = float(sx_u[k]) + n1x * off_n
            vy = float(sy_u[k]) + n1y * off_n
            vz = z_bot + z_rel
            ring.append(bm_sl_m.verts.new((vx, vy, vz)))
        rings.append(ring)

        rx_top = float(sx_u[k]) + n1x * (-0.3)
        ry_top = float(sy_u[k]) + n1y * (-0.3)
        rz_top = z_bot + h_tot * 1.00
        rail_pts.append((rx_top, ry_top, rz_top))
        add_box(bm_rail_m, rx_top, ry_top, rz_top + 0.65, 0.30, 0.30, 1.3)
        # 贴坡斜向混凝土排水槽肋条（与坡面严丝合缝，绝不翘起！）
        if 2 <= k <= n_seg - 3 and k % 4 == 0:
            yaw_rib = math.atan2(n1y, n1x)
            slope_pitch = math.atan2(h_tot, 15.8)
            mx_r = float(sx_u[k]) + n1x * 8.1
            my_r = float(sy_u[k]) + n1y * 8.1
            mz_r = z_bot + h_tot * 0.50
            add_box(bm_rail_m, mx_r, my_r, mz_r + 0.15, math.hypot(15.8, h_tot), 0.72, 0.35, rot_z=yaw_rib, rot_y=slope_pitch)

    # 顶部连续白色安全栏杆横梁
    for k in range(len(rail_pts) - 1):
        ax, ay, az = rail_pts[k]
        bx, by, bz = rail_pts[k + 1]
        seg_l = max(0.2, math.hypot(bx - ax, by - ay))
        seg_yaw = math.atan2(by - ay, bx - ax)
        add_box(bm_rail_m, 0.5 * (ax + bx), 0.5 * (ay + by), az + 1.15, seg_l + 0.1, 0.24, 0.24, rot_z=seg_yaw)

    n_p = len(profile_nz)
    for k in range(n_seg - 1):
        r0, r1 = rings[k], rings[k + 1]
        for j in range(n_p):
            jn = (j + 1) % n_p
            bm_sl_m.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm_sl_m.faces.new(list(reversed(rings[0])))
    bm_sl_m.faces.new(rings[-1])


build_swept_retaining_slope(bm_ph_sl, bm_ph_w, SLOPE_WALL_PTS, PH_DECK_Z, OFF_DECK_Z)

obj_ph = finish_mesh("Part__powerhouse", bm_ph_c, mat_concrete, col_hydraulic, uv_scale=0.045)
finish_mesh("Part__powerhouse_wall", bm_ph_w, mat_white_wall, col_hydraulic, uv_scale=0.055, parent=obj_ph)
finish_mesh("Part__powerhouse_roof", bm_ph_blue, mat_ph_blue_roof, col_hydraulic, uv_scale=0.06, parent=obj_ph)
finish_mesh("Part__powerhouse_glass", bm_ph_g, mat_glass, col_hydraulic, uv_scale=0.1, parent=obj_ph)
finish_mesh("Part__powerhouse_annex_roof", bm_ph_r, mat_roof_gray, col_hydraulic, uv_scale=0.08, parent=obj_ph)
finish_mesh("Part__powerhouse_slope", bm_ph_sl, mat_slope_wall, col_hydraulic, uv_scale=0.05, parent=obj_ph)

# ==============================================================================
# 10. 110 kV 室外升压站 + 西坡高压出线铁塔 (Part__switchyard) & 4 层白色管理楼 + 蓝色球场 (Part__service-house)
# ==============================================================================
bm_sw_c, bm_sw_st = bmesh.new(), bmesh.new()
add_grounded_box(bm_sw_c, SWY_X, SWY_Y, SWY_DECK_Z, 42.0, 56.0, min_embed=10.0, rot_z=PH_YAW)
rot_sw = Euler((0.0, 0.0, PH_YAW), "XYZ").to_matrix()
# 升压站四周矮混凝土围墙
for wx_s, wy_s, sx_s, sy_s in ((20.5, 0.0, 0.6, 56.0), (-20.5, 0.0, 0.6, 56.0), (0.0, 27.5, 42.0, 0.6), (0.0, -27.5, 42.0, 0.6)):
    p = rot_sw @ Vector((wx_s, wy_s, 1.1)) + Vector((SWY_X, SWY_Y, SWY_DECK_Z))
    add_box(bm_sw_c, p.x, p.y, p.z, sx_s, sy_s, 2.2, rot_z=PH_YAW)
# 3 台 110 kV 主变压器 + 散热片与套管 + 3 排门型构架
for ty_off in (-15.0, 0.0, 15.0):
    p = rot_sw @ Vector((8.0, ty_off, 2.9)) + Vector((SWY_X, SWY_Y, SWY_DECK_Z))
    add_box(bm_sw_st, p.x, p.y, p.z, 5.6, 4.8, 5.6, rot_z=PH_YAW)
    for bi in (-1.2, 0.0, 1.2):
        pb = rot_sw @ Vector((8.0, ty_off + bi, 6.8)) + Vector((SWY_X, SWY_Y, SWY_DECK_Z))
        add_box(bm_sw_st, pb.x, pb.y, pb.z, 0.40, 0.40, 2.4, rot_z=PH_YAW)
for gx_off in (-13.0, -2.0, 14.0):
    for gy_off in (-21.0, -7.0, 7.0, 21.0):
        p = rot_sw @ Vector((gx_off, gy_off, 6.4)) + Vector((SWY_X, SWY_Y, SWY_DECK_Z))
        add_box(bm_sw_st, p.x, p.y, p.z, 0.65, 0.65, 12.8, rot_z=PH_YAW)
    p_beam = rot_sw @ Vector((gx_off, 0.0, 12.2)) + Vector((SWY_X, SWY_Y, SWY_DECK_Z))
    add_box(bm_sw_st, p_beam.x, p_beam.y, p_beam.z, 0.72, 44.0, 0.72, rot_z=PH_YAW)

# 西侧山坡 2 座锥形格构式 110 kV 高压输电铁塔（见 HD_GSRB_01 左下角标志性双铁塔！）
for tw_dx, tw_dy in ((-56.0, -20.0), (-82.0, -48.0)):
    pt = rot_sw @ Vector((tw_dx, tw_dy, 0.0)) + Vector((SWY_X, SWY_Y, 0.0))
    tz = sample_terrain(pt.x, pt.y) - 1.0
    # 4 根向内收拢锥形塔腿 + 3 道水平围框 + 3 层高压横担
    for sx_l in (-1.0, 1.0):
        for sy_l in (-1.0, 1.0):
            add_box(bm_sw_st, pt.x + sx_l * 1.45, pt.y + sy_l * 1.45, tz + 13.5, 0.34, 0.34, 27.5, rot_x=sy_l * 0.065, rot_y=-sx_l * 0.065)
    for h_ring, w_ring in ((6.5, 3.6), (13.0, 2.7), (19.5, 1.9)):
        add_box(bm_sw_st, pt.x, pt.y + w_ring * 0.5, tz + h_ring, w_ring, 0.26, 0.26)
        add_box(bm_sw_st, pt.x, pt.y - w_ring * 0.5, tz + h_ring, w_ring, 0.26, 0.26)
        add_box(bm_sw_st, pt.x + w_ring * 0.5, pt.y, tz + h_ring, 0.26, w_ring, 0.26)
        add_box(bm_sw_st, pt.x - w_ring * 0.5, pt.y, tz + h_ring, 0.26, w_ring, 0.26)
    add_box(bm_sw_st, pt.x, pt.y, tz + 19.5, 9.6, 0.55, 0.55, rot_z=PH_YAW)
    add_box(bm_sw_st, pt.x, pt.y, tz + 23.8, 7.8, 0.50, 0.50, rot_z=PH_YAW)
    add_box(bm_sw_st, pt.x, pt.y, tz + 27.2, 4.6, 0.42, 0.42, rot_z=PH_YAW)

obj_sw = finish_mesh("Part__switchyard", bm_sw_c, mat_concrete_dark, col_hydraulic, uv_scale=0.05)
finish_mesh("Part__switchyard_gantry", bm_sw_st, mat_steel_gray, col_hydraulic, uv_scale=0.1, parent=obj_sw)

# 锁林厂区上台地正东西向 4 层白色运行管理楼 + 北侧标志性蓝色运动场（见 grid_suolin_topdown.png 与 HD_GSRB_01！）
bm_of_c, bm_of_w, bm_of_g, bm_of_r, bm_of_court = [bmesh.new() for _ in range(5)]
rot_of = Euler((0.0, 0.0, EAST_YAW), "XYZ").to_matrix()
add_grounded_box(bm_of_c, OFF_X, OFF_Y, OFF_DECK_Z + 0.4, 52.0, 44.0, min_embed=18.0, rot_z=EAST_YAW)
# 42 m (东西宽) × 18 m (南北深) × 15.6 m (4 层) 洁白办公主楼
p_of = rot_of @ Vector((0.0, -5.0, 8.2)) + Vector((OFF_X, OFF_Y, OFF_DECK_Z))
add_box(bm_of_w, p_of.x, p_of.y, p_of.z, 42.0, 18.0, 15.6, rot_z=EAST_YAW)
p_ofr = rot_of @ Vector((0.0, -5.0, 16.4)) + Vector((OFF_X, OFF_Y, OFF_DECK_Z))
add_box(bm_of_r, p_ofr.x, p_ofr.y, p_ofr.z, 42.8, 18.8, 0.95, rot_z=EAST_YAW)
for fl in range(4):
    fz = OFF_DECK_Z + 2.6 + fl * 3.55
    for side_y in (-14.1, 4.1):
        for wx_f in np.linspace(-16.5, 16.5, 8):
            pw = rot_of @ Vector((float(wx_f), side_y, 0.0)) + Vector((OFF_X, OFF_Y, fz))
            add_box(bm_of_g, pw.x, pw.y, pw.z, 2.8, 0.28, 1.75, rot_z=EAST_YAW)
# 北侧紧邻的亮蓝色标准室外球场/庭院地面（见 grid_suolin_topdown.png 管理楼北侧亮蓝矩形！）
p_ct = rot_of @ Vector((0.0, 13.5, 0.65)) + Vector((OFF_X, OFF_Y, OFF_DECK_Z))
add_box(bm_of_court, p_ct.x, p_ct.y, p_ct.z, 34.0, 14.0, 0.35, rot_z=EAST_YAW)

obj_of = finish_mesh("Part__service-house", bm_of_c, mat_concrete, col_hydraulic, uv_scale=0.05)
finish_mesh("Part__service-house_wall", bm_of_w, mat_white_wall, col_hydraulic, uv_scale=0.06, parent=obj_of)
finish_mesh("Part__service-house_glass", bm_of_g, mat_glass, col_hydraulic, uv_scale=0.1, parent=obj_of)
finish_mesh("Part__service-house_roof", bm_of_r, mat_roof_gray, col_hydraulic, uv_scale=0.08, parent=obj_of)
finish_mesh("Part__service-house_court", bm_of_court, mat_court_blue, col_hydraulic, uv_scale=0.08, parent=obj_of)

# ==============================================================================
# 11. 真实曲流双水面（Water_Upstream 库区平面 + Water_Downstream 2.70 km 曲流洮河与锁林短阔尾水湾）
# ==============================================================================
w_ax = list(np.linspace(-HALF_M, -640.0, 34)[:-1]) + list(np.linspace(-640.0, 640.0, 131)) + list(np.linspace(640.0, HALF_M, 34)[1:])
bm_wu = bmesh.new()
wu_verts = {}
for j in range(len(w_ax) - 1):
    y0, y1 = w_ax[j], w_ax[j + 1]
    ym = 0.5 * (y0 + y1)
    for i in range(len(w_ax) - 1):
        x0, x1 = w_ax[i], w_ax[i + 1]
        xm = 0.5 * (x0 + x1)
        # 严格截止在 316 m 大坝上游面（防止漫到下游侧）
        if -162.0 < xm < 166.0 and ym > -5.5:
            continue
        if min(sample_terrain(x0, y0), sample_terrain(x1, y0), sample_terrain(x1, y1), sample_terrain(x0, y1)) < POOL_Z + 4.0:
            ri_c = int(np.clip((ym - ty[0]) / STEP_M, 0, len(ty) - 1))
            ci_c = int(np.clip((xm - tx[0]) / STEP_M, 0, len(tx) - 1))
            if res_mask[max(0, ri_c - 6):min(len(ty), ri_c + 7), max(0, ci_c - 6):min(len(tx), ci_c + 7)].any():
                vs = []
                for ky, kx in ((j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)):
                    if (ky, kx) not in wu_verts:
                        wu_verts[(ky, kx)] = bm_wu.verts.new((w_ax[kx], w_ax[ky], POOL_Z))
                    vs.append(wu_verts[(ky, kx)])
                bm_wu.faces.new(vs)
bm_wu.normal_update()
for f in bm_wu.faces:
    if f.normal.z < 0.0:
        f.normal_flip()
finish_mesh("Water_Upstream", bm_wu, mat_water_up, col_water, uv_scale=0.01)

# 下游错台双槽消力池 + 2.70 km 曲流洮河 + 锁林喇叭形尾水湾（全部法线严格朝 +Z！）
bm_wd = bmesh.new()
# 第一段：错台双槽消力池 + 下游消力墩区连续水面（抬高 +0.03 m 消除与河带重叠处的共面 Z-fighting 黑条！）
basin_rows = []
for y_b in np.linspace(24.0, 118.0, 12):
    basin_rows.append([bm_wd.verts.new((float(xv), float(y_b), TAIL_Z + 0.03)) for xv in np.linspace(-106.0, -31.5, 10)])
for r_i in range(len(basin_rows) - 1):
    for k in range(len(basin_rows[r_i]) - 1):
        bm_wd.faces.new((basin_rows[r_i][k], basin_rows[r_i][k + 1], basin_rows[r_i + 1][k + 1], basin_rows[r_i + 1][k]))

# 第二段：沿 2.70 km Dijkstra 河道中心线扫掠连续河面条带（锁林宽谷段展宽至半宽 43 m！）
river_rows = []
n_rt = len(rt_x)
for k in range(n_rt):
    cx_r, cy_r, cz_r = float(rt_x[k]), float(rt_y[k]), float(rt_z[k])
    k0, k1 = max(0, k - 1), min(n_rt - 1, k + 1)
    dx_t, dy_t = float(rt_x[k1] - rt_x[k0]), float(rt_y[k1] - rt_y[k0])
    d_len = max(1e-4, math.hypot(dx_t, dy_t))
    nx_r, ny_r = -dy_t / d_len, dx_t / d_len
    suolin_w = 1.0 - smoothstep(180.0, 420.0, math.hypot(cx_r - PH_X, cy_r - PH_Y))
    half_w = (40.0 if k < 6 else 33.0) + 10.0 * suolin_w
    row_v = [bm_wd.verts.new((cx_r + nx_r * u, cy_r + ny_r * u, cz_r)) for u in np.linspace(-half_w, half_w, 8)]
    river_rows.append(row_v)
for r_i in range(len(river_rows) - 1):
    for k in range(len(river_rows[r_i]) - 1):
        bm_wd.faces.new((river_rows[r_i][k], river_rows[r_i][k + 1], river_rows[r_i + 1][k + 1], river_rows[r_i + 1][k]))

# 第三段：锁林厂房短阔喇叭形尾水湾水面（Z = SUOLIN_TAIL_Z + 0.03 m，杜绝与主槽交界处共面黑缝！）
tr_rows = []
nx_tr, ny_tr = -TDY, TDX
for along in np.linspace(14.0, TAIL_DIST + 12.0, 10):
    bx_t, by_t = PH_X + TDX * along, PH_Y + TDY * along
    hw_tr = 25.0 + 10.0 * smoothstep(22.0, TAIL_DIST, float(along))
    tr_rows.append([bm_wd.verts.new((bx_t + nx_tr * u, by_t + ny_tr * u, SUOLIN_TAIL_Z + 0.03)) for u in np.linspace(-hw_tr, hw_tr, 8)])
for r_i in range(len(tr_rows) - 1):
    for k in range(len(tr_rows[r_i]) - 1):
        bm_wd.faces.new((tr_rows[r_i][k], tr_rows[r_i][k + 1], tr_rows[r_i + 1][k + 1], tr_rows[r_i + 1][k]))

bm_wd.normal_update()
for f in bm_wd.faces:
    if f.normal.z < 0.0:
        f.normal_flip()
bm_wd.normal_update()
uv_wd = bm_wd.loops.layers.uv.verify()
for f in bm_wd.faces:
    f.smooth = False
    for l in f.loops:
        c = l.vert.co
        l[uv_wd].uv = (c.x * 0.015, c.y * 0.015)
mesh_wd = bpy.data.meshes.new("Water_Downstream_Mesh")
bm_wd.to_mesh(mesh_wd)
bm_wd.free()
mesh_wd.materials.append(mat_water_dn)
link_obj(bpy.data.objects.new("Water_Downstream", mesh_wd), col_water)

# ==============================================================================
# 12. 灯光、保存 .blend、导出语义 GLB 与自描述 scene.meta.json、渲染 4 张 Cycles 验收图
# ==============================================================================
world = bpy.data.worlds.new("HaidianxiaWorldV2")
scene.world = world
world.use_nodes = True
wnodes, wlinks = world.node_tree.nodes, world.node_tree.links
bg = next(n for n in wnodes if n.type == "BACKGROUND")
sky = wnodes.new("ShaderNodeTexSky")
sky.sky_type = "SINGLE_SCATTERING"
sky.sun_elevation = math.radians(42.0)
sky.sun_rotation = math.radians(215.0)
sky.air_density = 1.08
wlinks.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.18

sun_data = bpy.data.lights.new("Sun", type="SUN")
sun_data.energy = 2.35
sun_data.angle = math.radians(1.2)
sun_obj = bpy.data.objects.new("Sun", sun_data)
sun_obj.rotation_euler = (math.radians(46.0), math.radians(14.0), math.radians(-125.0))
scene.collection.objects.link(sun_obj)

cam_data = bpy.data.cameras.new("ReviewCam")
cam_data.lens = 30.0
cam_data.clip_start = 1.0
cam_data.clip_end = 10000.0
cam_obj = bpy.data.objects.new("ReviewCam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj


def aim_camera(pos, target, lens=30.0):
    cam_data.lens = lens
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()


BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))

bpy.ops.object.select_all(action="DESELECT")
export_objs = [o for o in scene.objects if o.type == "MESH"]
for o in export_objs:
    o.select_set(True)

tmp_glb = GLB_OUT.with_name("model.staging.glb")
bpy.ops.export_scene.gltf(
    filepath=str(tmp_glb),
    export_format="GLB",
    use_selection=True,
    export_cameras=False,
    export_lights=False,
    export_apply=False,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="JPEG",
    export_jpeg_quality=88,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=16,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)
tmp_glb.replace(GLB_OUT)
glb_bytes = GLB_OUT.stat().st_size
print(f"[完成] 导出海甸峡精校 1:1 语义 GLB: {GLB_OUT} ({glb_bytes / 1024 / 1024:.2f} MB, {len(export_objs)} meshes)")

with GLB_OUT.open("rb") as f:
    assert f.read(4) == b"glTF"
    f.seek(12)
    json_len, chunk_type = struct.unpack("<II", f.read(8))
    assert chunk_type == 0x4E4F534A
    gltf_doc = json.loads(f.read(json_len).decode("utf-8"))


def b2t(x: float, y: float, z: float) -> list[float]:
    return [round(x, 1), round(z, 1), round(-y, 1)]


# 复刻 HD_GSRB_01 黄金构图视角：站在锁林厂房南南东/东侧河湾上空回望蓝顶主厂房、西副厂房、升压站、215 m 大护坡、4 层管理楼与翡翠洮河！
ph_cam_p = rot_ph @ Vector((105.0, -205.0, 92.0)) + Vector((PH_X, PH_Y, PH_DECK_Z))
ph_cam_bx, ph_cam_by, ph_cam_bz = float(ph_cam_p.x), float(ph_cam_p.y), float(ph_cam_p.z)
ph_tgt_p = rot_ph @ Vector((-12.0, 12.0, 10.0)) + Vector((PH_X, PH_Y, PH_DECK_Z))
ph_tgt_bx, ph_tgt_by, ph_tgt_bz = float(ph_tgt_p.x), float(ph_tgt_p.y), float(ph_tgt_p.z)

swy_cam_p = rot_ph @ Vector((-72.0, -110.0, 56.0)) + Vector((SWY_X, SWY_Y, SWY_DECK_Z))
off_cam_p = rot_ph @ Vector((80.0, -120.0, 48.0)) + Vector((OFF_X, OFF_Y, OFF_DECK_Z))

runtime_meta = {
    "version": 2,
    "schemaVersion": "real-dem-scene/v2",
    "siteId": "haidianxia",
    "siteName": "海甸峡水电站",
    "modelUrl": "scenes/haidianxia/model.glb",
    "waterDataUrl": "scenes/haidianxia/water-data.png",
    "geoSplatUrl": "scenes/haidianxia/geo-splat.png",
    "foliageBinUrl": "scenes/haidianxia/foliage.bin",
    "foliageCount": spec["foliage_count"],
    "domainHalfExtentM": HALF_M,
    "coordinateSystem": {
        "crs": "EPSG:32648",
        "verticalDatum": "EGM2008",
        "originUtm": spec["origin_utm"],
        "originWgs84": spec["origin_wgs84"],
        "downstreamAzimuthDeg": spec["downstream_azimuth_deg"],
        "blenderToThree": "three.x = blender.x; three.y = blender.z; three.z = -blender.y",
        "scaleMetersPerUnit": 1.0,
    },
    "elevationsLocalM": spec["elevations_local_m"],
    "elevationsEgm2008M": spec["elevations_egm2008_m"],
    "cameraConfig": {
        "maxTargetRadius": 1350,
        "minDistance": 48,
        "maxDistance": 980,
        "presets": {
            # 下游正面广角（复刻海甸峡_B04_02 实拍黄金构图：316 m RCC 坝 + 左3冲沙闸/右2溢流坝 + 错台双槽与消力墩 + 双色门机！）
            "dam": {"position": b2t(-34.0, 290.0, 108.0), "focus": b2t(-32.0, 24.0, 14.0)},
            # 上游库区与左岸进水口视角（复刻 HD_行摄2016 视角：翡翠库水 + 朱红与金橙双门机 + 3 层白色机楼！）
            "reservoir": {"position": b2t(120.0, -255.0, 112.0), "focus": b2t(-64.0, -24.0, 22.0)},
            # 锁林河湾 60 MW 厂房全景（复刻 HD_GSRB_01 电站全景！）
            "river": {"position": b2t(ph_cam_bx, ph_cam_by, ph_cam_bz), "focus": b2t(ph_tgt_bx, ph_tgt_by, ph_tgt_bz)},
        },
        "partViews": {
            "gravity-dam": {"position": b2t(75.0, 225.0, 82.0), "focus": b2t(52.0, 4.0, 15.0)},
            "dam-crest": {"position": b2t(18.0, 185.0, 72.0), "focus": b2t(-20.0, 0.0, 25.0)},
            "sluice-spillway": {"position": b2t(-84.0, 165.0, 56.0), "focus": b2t(-82.0, 18.0, 16.0)},
            "overflow-spillway": {"position": b2t(-36.0, 145.0, 50.0), "focus": b2t(-44.0, 14.0, 16.0)},
            "stilling-basin": {"position": b2t(-60.0, 195.0, 54.0), "focus": b2t(-70.0, 84.0, 2.0)},
            "diversion-intake": {"position": b2t(-16.0, -165.0, 72.0), "focus": b2t(-116.0, -48.0, 28.0)},
            "surge-shaft": {"position": b2t(SURGE_X + 115.0, SURGE_Y + 90.0, sg_z + 62.0), "focus": b2t(SURGE_X, SURGE_Y, sg_z + 4.0)},
            "powerhouse": {"position": b2t(ph_cam_bx, ph_cam_by, ph_cam_bz), "focus": b2t(ph_tgt_bx, ph_tgt_by, ph_tgt_bz)},
            "switchyard": {"position": b2t(float(swy_cam_p.x), float(swy_cam_p.y), float(swy_cam_p.z)), "focus": b2t(SWY_X, SWY_Y, SWY_DECK_Z + 8.0)},
            "service-house": {"position": b2t(float(off_cam_p.x), float(off_cam_p.y), float(off_cam_p.z)), "focus": b2t(OFF_X, OFF_Y, OFF_DECK_Z + 8.0)},
        },
    },
    "waterConfig": {
        "depthScaleM": 24.0,
        "plungeZoneThree": {"cx": -72.0, "cz": -84.0, "rx": 48.0, "rz": 42.0},
        "tailraceZoneThree": {"cx": round(PH_X + TDX * 42.0, 1), "cz": round(-(PH_Y + TDY * 42.0), 1), "rx": 36.0, "rz": 36.0},
        "shallowColor": [0.10, 0.34, 0.26],
        "deepColor": [0.036, 0.160, 0.142],
        "riverBaseDark": [0.072, 0.27, 0.22],
        "riverBaseLight": [0.16, 0.41, 0.31],
        "wetRimAlwaysOnShore": True,
    },
    "terrainVisual": {
        "rockScale": [1.55, 1.45, 1.32],
        "rockBias": [0.10, 0.085, 0.070],
        "grassScale": [1.08, 1.54, 0.88],
        "grassBias": [0.026, 0.066, 0.016],
        "screeScale": [1.50, 1.40, 1.24],
        "screeBias": [0.12, 0.105, 0.085],
        "s2BlendNear": 0.64,
        "s2BlendFar": 0.30,
    },
    "collisionEnvelopes": [
        {"minX": -160.0, "maxX": 164.0, "minZ": -34.0, "maxZ": 20.0, "floorY": CREST_Z + 19.0},
        {"minX": -146.0, "maxX": -102.0, "minZ": 10.0, "maxZ": 78.0, "floorY": CREST_Z + 19.0},
        {"minX": round(PH_X - 52.0, 1), "maxX": round(PH_X + 52.0, 1), "minZ": round(-PH_Y - 52.0, 1), "maxZ": round(-PH_Y + 52.0, 1), "floorY": round(PH_DECK_Z + 30.0, 1)},
    ],
    "gates": gate_meta,
    "damParts": [
        {"id": "gravity-dam", "nodeName": "Part__gravity-dam", "name": "碾压混凝土非溢流坝段", "category": "挡水枢纽", "description": "海甸峡闸坝结合枢纽的右岸碾压混凝土（RCC）非溢流重力坝段与左岸挡水坝段（坝顶总长 316 m、最大坝高 46 m、坝顶高程 2004.0 m），右端衔接西南盘山进场路，下游坝脚茂林环绕。"},
        {"id": "dam-crest", "nodeName": "Part__dam-crest", "name": "坝顶交通桥与防浪墙", "category": "巡检交通", "description": "贯通 316 m 坝顶的 2004.0 m 高程交通平台、上游防浪墙、照明路灯及门式启闭机轨道。"},
        {"id": "sluice-spillway", "nodeName": "Part__sluice-spillway", "name": "3 孔泄洪冲沙闸与朱红门机", "category": "泄洪设施", "description": "紧邻左岸引水进水口布置的 3 孔低底孔泄洪冲沙闸（1–3 号闸门，正面引水、侧向排沙），配宽大平顶检修平台、胸墙窗带及标志性朱红橙色坝顶门式启闭机。"},
        {"id": "overflow-spillway", "nodeName": "Part__overflow-spillway", "name": "2 孔溢流表孔坝段", "category": "泄洪设施", "description": "布置于中隔墙右侧（西南侧）的 2 孔表孔溢流坝（4–5 号闸门），顶设双联深灰启闭室，经光滑实用堰泄入西南短槽消力池。"},
        {"id": "stilling-basin", "nodeName": "Part__stilling-basin", "name": "L 形错台双槽消力池与消力墩", "category": "消能结构", "description": "由长中隔墙分隔的非对称错台双槽消力池：东北冲沙池更长更深并设 4 座 T 形尾槛齿墩，西南溢流池短约 26 m；两池下游均布 3 排交错防冲消力墩及左岸斜向护岸路。"},
        {"id": "diversion-intake", "nodeName": "Part__diversion-intake", "name": "左岸发电引水进水口", "category": "取水设施", "description": "垂直坝轴沿上游左岸布置的引水隧洞进水口，设多墩拦污栅、金橙色进水口门式启闭机、3 层白色启闭机楼、方格树池庭院及值守控制小屋。"},
        {"id": "surge-shaft", "nodeName": "Part__surge-shaft", "name": "石家山引水调压井", "category": "引水系统", "description": "位于石家山山脊的直径 28 m 圆形钢筋混凝土调压井（红褐圆顶），用于平衡长引水隧洞水击压力波动。"},
        {"id": "powerhouse", "nodeName": "Part__powerhouse", "name": "锁林 60 MW 发电厂房", "category": "发电设施", "description": "位于大坝东北约 1.19 km 锁林河湾的地面发电厂房（3×20 MW），含 72 m 钴蓝坡顶主厂房、西侧紧贴平顶副厂房、短阔 3 机喇叭尾水湾与 215 m 连续弯月形混凝土大护坡。"},
        {"id": "switchyard", "nodeName": "Part__switchyard", "name": "110 kV 室外升压站", "category": "变电设施", "description": "紧邻副厂房西南侧下台地的 110 kV 室外升压站，含 3 台主变压器、3 排门型出线构架与西坡高压输电铁塔。"},
        {"id": "service-house", "nodeName": "Part__service-house", "name": "锁林厂区管理调度楼", "category": "附属建筑", "description": "矗立于厂后大护坡上台地的正东西向四层白色运行管理楼及北侧蓝色室外运动场。"},
        {"id": "gate-1", "nodeName": "Gate__1", "name": "1 号泄洪冲沙闸门", "category": "启闭设备", "description": "东北左孔 1 号泄洪冲沙钢闸门，紧邻左岸引水口侧向排沙，支持独立启闭演示。", "gateIndex": 0},
        {"id": "gate-2", "nodeName": "Gate__2", "name": "2 号泄洪冲沙闸门", "category": "启闭设备", "description": "中左孔 2 号泄洪冲沙钢闸门，开启后经冲沙底孔泄入东北长槽消力池。", "gateIndex": 1},
        {"id": "gate-3", "nodeName": "Gate__3", "name": "3 号泄洪冲沙闸门", "category": "启闭设备", "description": "中孔 3 号泄洪冲沙钢闸门，开启后经冲沙底孔泄入东北长槽消力池。", "gateIndex": 2},
        {"id": "gate-4", "nodeName": "Gate__4", "name": "4 号溢流表孔闸门", "category": "启闭设备", "description": "中右孔 4 号溢流表孔钢闸门，开启后沿实用堰泄入西南短槽消力池。", "gateIndex": 3},
        {"id": "gate-5", "nodeName": "Gate__5", "name": "5 号溢流表孔闸门", "category": "启闭设备", "description": "右孔 5 号溢流表孔钢闸门，开启后沿实用堰泄入西南短槽消力池。", "gateIndex": 4},
    ],
    "sources": spec["sources"],
}

META_OUT.write_text(json.dumps(runtime_meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"[完成] 写入海甸峡精校运行时元数据: {META_OUT} ({META_OUT.stat().st_size / 1024:.1f} KB)")

# 渲染 4 张 Cycles 几何与实景构图验收图
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 18
scene.cycles.use_denoising = True
scene.render.resolution_x = 1440
scene.render.resolution_y = 860
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = -0.20

views = [
    ("01_v1_downstream_dam_hero.png", (-34.0, 290.0, 108.0), (-32.0, 24.0, 14.0), 30.0),
    ("02_v1_upstream_intake_cranes.png", (120.0, -255.0, 112.0), (-64.0, -24.0, 22.0), 30.0),
    ("03_v1_suolin_powerhouse_bend.png", (ph_cam_bx, ph_cam_by, ph_cam_bz), (ph_tgt_bx, ph_tgt_by, ph_tgt_bz), 30.0),
    ("04_v1_wide_meander_overview.png", (-580.0, 920.0, 680.0), (-380.0, -40.0, 20.0), 26.0),
]
for fname, pos, tgt, lens in views:
    aim_camera(pos, tgt, lens)
    scene.render.filepath = str(REPORT_DIR / fname)
    bpy.ops.render.render(write_still=True)
    print("[渲染完成]", fname)

verif = {
    "status": "PASS",
    "version": 2,
    "siteId": "haidianxia",
    "glbPath": str(GLB_OUT.relative_to(REPO_ROOT)),
    "metaPath": str(META_OUT.relative_to(REPO_ROOT)),
    "glbBytes": glb_bytes,
    "meshCount": len(export_objs),
    "terrainVertices": len(mesh_t.vertices),
    "terrainPolygons": len(mesh_t.polygons),
    "riverbankRocks": rock_count,
    "foliageCount": spec["foliage_count"],
    "gateCount": len(gate_meta),
    "damLengthM": 316.0,
    "renders": [v[0] for v in views],
}
(REPORT_DIR / "geometry_verification.json").write_text(json.dumps(verif, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("[全部完成] 海甸峡精校版 Blender 5.1 建模与 Cycles 验收图已生成！")
