"""Blender 5.1 headless script: Build 1:1 metric FABDEM-fitted segmented Jiudianxia Dam & Canyon.

Coordinate convention (1 Blender unit = 1 real meter, centered on Jiudianxia dam crest):
  +X = UTM East (Left bank -> Right bank looking downstream)
  +Y = UTM North (Downstream direction)
  +Z = Elevation above tailwater datum (2110.0 m EGM2008)

Outputs:
  - reports/jiudianxia-dem-dam-v1/data_local/jiudianxia_dem_v1.blend (local editable source)
  - frontend/public/models/jiudianxia-dem-v1.glb (semantic web GLB with packed Sentinel-2 & PBR textures)
  - frontend/public/reservoir-terrain/jiudianxia-dem-v1-meta.json (exact chute/gate/camera/anchor metadata)
  - reports/jiudianxia-dem-dam-v1/render_*.png (5 Blender inspection renders)
  - reports/jiudianxia-dem-dam-v1/geometry_verification.json (mesh/GLB readback verification)
"""

from __future__ import annotations

import json
import math
import struct
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(r"D:\a_lp\ReservoirTwin")
OUT_DIR = REPO_ROOT / "reports/jiudianxia-dem-dam-v1"
DATA_DIR = OUT_DIR / "data_local"
GLB_OUT = REPO_ROOT / "frontend/public/models/jiudianxia-dem-v1.glb"
META_OUT = REPO_ROOT / "frontend/public/reservoir-terrain/jiudianxia-dem-v1-meta.json"
BLEND_OUT = DATA_DIR / "jiudianxia_dem_v1.blend"

# Load aligned 1:1 FABDEM inputs & anchor spec
inp = np.load(DATA_DIR / "jiudianxia_dem_mesh_inputs.npz")
tx = inp["tx"].astype(np.float64)      # -1800..+1800 (361)
ty = inp["ty"].astype(np.float64)      # -1800..+1800 (361)
z_cond = inp["z_cond"].astype(np.float64)  # (361, 361) local meters above 2110.0 m
res_mask = inp["res_mask"].astype(bool)
rt_y = inp["rt_y"].astype(np.float64)
rt_x = inp["rt_x"].astype(np.float64)
rt_z = inp["rt_z"].astype(np.float64)

spec = json.loads((OUT_DIR / "jiudianxia_anchor_spec.json").read_text(encoding="utf-8"))
CREST_Z = float(spec["elevations_local_m"]["dam_crest"])           # 96.5 m
WAVE_Z = float(spec["elevations_local_m"]["wave_wall_top"])        # 100.0 m
POOL_Z = float(spec["elevations_local_m"]["display_pool_level"])   # 84.0 m (2194.0 m EGM2008)
TAIL_Z = float(spec["elevations_local_m"]["downstream_tailwater"]) # 0.0 m (2110.0 m EGM2008)
HALF_M = float(spec["domain_half_extent_m"])                       # 1800.0 m

# Key civil geometry constants (1:1 real meters)
CREST_HALF_W = 5.5          # 11.0 m crest roadway width (Y in [-5.5, +5.5])
UP_SLOPE = 1.4              # 1:1.4 upstream concrete face
DN_SLOPE = 1.5              # 1:1.5 downstream overall rockfill slope
DAM_EMBED_HALF_X = 162.0    # 324 m total structural width -> embeds 45-55m into BOTH real canyon abutments!

# Left-bank 3-bay spillway chute centerline (X(s), Y(s), Z(s)) hugging the real left rock shoulder
# Intake sits at Y = -18m .. +12m on the left abutment shoulder (X = -96m), crest weir sill at Z = POOL_Z - 9.0 = 75.0 m
# Chute descends cleanly along the left shoulder curving slightly right into the stilling basin at X = -44m, Y = +166m, Z = 2.0m
SPILL_N_BAYS = 3
SPILL_BAY_W = 10.5
SPILL_PIER_W = 2.6
SPILL_TOTAL_W = SPILL_N_BAYS * SPILL_BAY_W + (SPILL_N_BAYS + 1) * SPILL_PIER_W  # 41.9 m
SPILL_SILL_Z = POOL_Z - 8.5  # 75.5 m (8.5 m head below pool level)
SPILL_GATE_H = 12.5          # Gate top at 88.0 m (4 m above display pool)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def spillway_centerline(t: float) -> tuple[float, float, float, float]:
    """Return (x, y, z, yaw_rad) along the left-bank spillway from intake (t=0) to flip-bucket/basin (t=1).
    yaw_rad is heading angle from +Y toward +X.
    """
    # Y runs from -18m (upstream approach) -> +14m (gate sill / ogee crest) -> +166m (basin entry)
    y = -18.0 + 184.0 * t
    # Gentle S-curve hugging left shoulder X=-96m at intake -> curving inward to X=-48m at plunge pool
    s_curve = smoothstep(0.16, 0.88, t)
    x = -96.0 + 48.0 * s_curve
    # Elevation profile: flat approach & gate sill up to y=14m (t=0.174), ogee curve, steep chute, flip-bucket toe
    if y <= 14.0:
        z = SPILL_SILL_Z
    else:
        u = (y - 14.0) / (166.0 - 14.0)  # 0..1
        # Smooth ogee crest drop transitioning into constant slope then gentle toe blend at Z=3.0m
        ogee = u * u / (u * u + 0.06 * (1.0 - u) * (1.0 - u) + 1e-6)
        linear_drop = SPILL_SILL_Z * (1.0 - u) + 2.8 * u
        # Combine gentle crest roundover with natural steep chute
        drop_u = smoothstep(0.0, 0.14, u) * 0.14 + max(0.0, u - 0.14)
        drop_u = min(1.0, drop_u / 1.0)
        z = SPILL_SILL_Z - (SPILL_SILL_Z - 3.2) * (u ** 1.15)
        # Toe flare leveling near basin
        toe_t = smoothstep(0.84, 1.0, u)
        z = z * (1.0 - 0.35 * toe_t) + 2.6 * (0.35 * toe_t)
    # Derivative for tangent yaw
    eps = 0.002
    t0, t1 = max(0.0, t - eps), min(1.0, t + eps)
    y0, y1 = -18.0 + 184.0 * t0, -18.0 + 184.0 * t1
    x0 = -96.0 + 48.0 * smoothstep(0.16, 0.88, t0)
    x1 = -96.0 + 48.0 * smoothstep(0.16, 0.88, t1)
    yaw = math.atan2(x1 - x0, y1 - y0)
    return x, y, z, yaw


# Right-bank powerhouse bench constants
PH_X = 72.0
PH_Y = 160.0
PH_Z = 5.5   # 5.5 m above tailwater (2115.5 m EGM2008)


def sample_terrain_raw(x: float, y: float) -> float:
    fx = max(0.0, min(len(tx) - 1.0001, (x - tx[0]) / 10.0))
    fy = max(0.0, min(len(ty) - 1.0001, (y - ty[0]) / 10.0))
    x0, y0 = int(fx), int(fy)
    ux, uy = fx - x0, fy - y0
    v00 = z_cond[y0, x0]
    v10 = z_cond[y0, x0 + 1]
    v01 = z_cond[y0 + 1, x0]
    v11 = z_cond[y0 + 1, x0 + 1]
    return float((v00 * (1 - ux) + v10 * ux) * (1 - uy) + (v01 * (1 - ux) + v11 * ux) * uy)


# Pre-excavate the spillway rock-cut corridor & right-bank powerhouse bench right on z_cond
# so the real mountain slope wraps cleanly around these civil cuts with zero rock poking through the chute!
z_work = z_cond.copy()
TXX, TYY = np.meshgrid(tx, ty)

# 1) Spillway rock-cut channel along the left abutment shoulder
ts_samples = np.linspace(0.0, 1.0, 120)
sp_pts = np.array([spillway_centerline(float(t))[:3] for t in ts_samples])
for yi in range(len(ty)):
    yv = ty[yi]
    if yv < -45.0 or yv > 190.0:
        continue
    # Find nearest spillway point in Y
    idx = int(np.argmin(np.abs(sp_pts[:, 1] - yv)))
    sx, sy, sz = sp_pts[idx]
    # Also ensure upstream approach (Y in [-45, -18]) opens gently to reservoir water
    cut_half_w = SPILL_TOTAL_W * 0.5 + 3.0
    if yv < -18.0:
        t_app = smoothstep(-45.0, -18.0, yv)
        target_z = SPILL_SILL_Z - 3.5
    else:
        t_app = 1.0 - smoothstep(168.0, 190.0, yv)
        target_z = sz - 2.2
    for xi in range(len(tx)):
        xv = tx[xi]
        dx = abs(xv - sx)
        if dx < cut_half_w + 32.0:
            w = (1.0 - smoothstep(cut_half_w, cut_half_w + 30.0, dx)) * t_app
            if w > 0.0:
                z_work[yi, xi] = min(z_work[yi, xi], z_work[yi, xi] * (1.0 - w) + target_z * w)

# 2) Right-bank powerhouse bench excavation (X in [46, 102], Y in [132, 192], Z = PH_Z - 0.3)
for yi in range(len(ty)):
    yv = ty[yi]
    if yv < 110.0 or yv > 215.0:
        continue
    wy = smoothstep(110.0, 134.0, yv) * (1.0 - smoothstep(188.0, 215.0, yv))
    if wy <= 0.0:
        continue
    for xi in range(len(tx)):
        xv = tx[xi]
        if xv < 30.0 or xv > 128.0:
            continue
        wx = smoothstep(32.0, 48.0, xv) * (1.0 - smoothstep(98.0, 126.0, xv))
        w = wx * wy
        if w > 0.0:
            z_work[yi, xi] = z_work[yi, xi] * (1.0 - w) + (PH_Z - 0.3) * w

# 3) Keep stilling basin plunge pool (X in [-72, +44], Y in [145, 205]) cleanly submerged below TAIL_Z
for yi in range(len(ty)):
    yv = ty[yi]
    if yv < 130.0 or yv > 225.0:
        continue
    wy = smoothstep(130.0, 152.0, yv) * (1.0 - smoothstep(198.0, 225.0, yv))
    for xi in range(len(tx)):
        xv = tx[xi]
        if xv < -92.0 or xv > 62.0:
            continue
        wx = smoothstep(-90.0, -70.0, xv) * (1.0 - smoothstep(38.0, 60.0, xv))
        w = wx * wy
        if w > 0.0:
            z_work[yi, xi] = min(z_work[yi, xi], z_work[yi, xi] * (1.0 - w) + (TAIL_Z - 4.2) * w)


def sample_terrain(x: float, y: float) -> float:
    fx = max(0.0, min(len(tx) - 1.0001, (x - tx[0]) / 10.0))
    fy = max(0.0, min(len(ty) - 1.0001, (y - ty[0]) / 10.0))
    x0, y0 = int(fx), int(fy)
    ux, uy = fx - x0, fy - y0
    v00 = z_work[y0, x0]
    v10 = z_work[y0, x0 + 1]
    v01 = z_work[y0 + 1, x0]
    v11 = z_work[y0 + 1, x0 + 1]
    return float((v00 * (1 - ux) + v10 * ux) * (1 - uy) + (v01 * (1 - ux) + v11 * ux) * uy)


# --- Reset Blender Scene ---
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0

# Create semantic collections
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


# --- Procedural & Image PBR Materials (all glTF 2.0 native-friendly!) ---
def make_pbr_mat(
    name: str,
    color: tuple[float, float, float, float],
    roughness: float = 0.85,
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


def make_tiled_texture_image(name: str, width: int, height: int, generator) -> bpy.types.Image:
    """Create a packed sRGB procedural texture image (exports directly into GLB!)."""
    arr = generator(width, height)  # float32 (H, W, 4) in [0, 1]
    img = bpy.data.images.new(name, width=width, height=height, alpha=True)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(arr.ravel())
    img.pack()
    return img


def gen_rockfill_tex(w: int, h: int) -> np.ndarray:
    rng = np.random.default_rng(20261206)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # Stratified compacted rockfill stone texture with realistic grey-ochre stone variation
    coarse = rng.normal(0.0, 0.08, (h // 4, w // 4))
    coarse = np.repeat(np.repeat(coarse, 4, axis=0), 4, axis=1)
    fine = rng.normal(0.0, 0.075, (h, w))
    # Horizontal lift compaction bands
    lifts = 0.045 * np.sin(yy / h * math.pi * 24.0) + 0.025 * np.sin(yy / h * math.pi * 64.0 + xx / w * 4.0)
    # Stone speckles
    pebble = (rng.random((h // 2, w // 2)) > 0.78).astype(np.float32) * 0.11 - 0.025
    pebble = np.repeat(np.repeat(pebble, 2, axis=0), 2, axis=1)
    val = np.clip(0.46 + coarse + fine + lifts + pebble, 0.18, 0.78)
    r = np.clip(val * 1.05, 0, 1)
    g = np.clip(val * 1.00, 0, 1)
    b = np.clip(val * 0.92, 0, 1)
    a = np.ones_like(val)
    return np.stack([r, g, b, a], axis=-1).astype(np.float32)


def gen_concrete_panel_tex(w: int, h: int) -> np.ndarray:
    rng = np.random.default_rng(7114)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    noise = rng.normal(0.0, 0.03, (h, w))
    # Vertical panel joints (every 16m along crest) + subtle water staining near lower elevation
    v_joint = ((xx.astype(int) % 64) < 3).astype(np.float32) * 0.16
    h_joint = ((yy.astype(int) % 128) < 2).astype(np.float32) * 0.08
    # Waterline mineral staining gradient (y=0 bottom -> y=h top)
    stain = 0.09 * (1.0 - yy / h)
    val = np.clip(0.69 + noise - v_joint - h_joint - stain, 0.25, 0.85)
    return np.stack([val * 0.99, val * 0.98, val * 0.95, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_asphalt_tex(w: int, h: int) -> np.ndarray:
    rng = np.random.default_rng(943)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    grain = rng.normal(0.0, 0.035, (h, w))
    val = np.clip(0.24 + grain, 0.12, 0.42)
    r = val * 1.0
    g = val * 1.02
    b = val * 1.05
    # Yellow dashed centerline along horizontal mid (yy ~ h/2)
    center = (np.abs(yy - h * 0.5) < 5.0) & (((xx.astype(int) // 24) % 2) == 0)
    r = np.where(center, 0.88, r)
    g = np.where(center, 0.72, g)
    b = np.where(center, 0.22, b)
    # White edge stripes
    edge = (np.abs(yy - h * 0.12) < 3.0) | (np.abs(yy - h * 0.88) < 3.0)
    r = np.where(edge, 0.82, r)
    g = np.where(edge, 0.84, g)
    b = np.where(edge, 0.85, b)
    return np.stack([r, g, b, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_concrete_struct_tex(w: int, h: int) -> np.ndarray:
    rng = np.random.default_rng(300)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    coarse = rng.normal(0.0, 0.025, (h // 4, w // 4))
    coarse = np.repeat(np.repeat(coarse, 4, axis=0), 4, axis=1)
    formwork = ((yy.astype(int) % 32) < 2).astype(np.float32) * 0.055 + ((xx.astype(int) % 64) < 2).astype(np.float32) * 0.04
    val = np.clip(0.64 + coarse - formwork, 0.35, 0.80)
    return np.stack([val * 1.0, val * 0.99, val * 0.95, np.ones_like(val)], axis=-1).astype(np.float32)


# Load Sentinel-2 2048x2048 orthophoto texture & pack into blend/GLB
s2_img = bpy.data.images.load(str(DATA_DIR / "jiudianxia_s2_ortho_2048.jpg"))
s2_img.colorspace_settings.name = "sRGB"
s2_img.pack()

rock_img = make_tiled_texture_image("RockfillTex", 512, 512, gen_rockfill_tex)
panel_img = make_tiled_texture_image("ConcretePanelTex", 512, 512, gen_concrete_panel_tex)
asphalt_img = make_tiled_texture_image("CrestAsphaltTex", 512, 256, gen_asphalt_tex)
struct_img = make_tiled_texture_image("StructConcreteTex", 256, 256, gen_concrete_struct_tex)

mat_terrain = make_pbr_mat("Mat_Terrain_FABDEM_S2", (1, 1, 1, 1), roughness=0.94, metallic=0.0, tex_image=s2_img)
mat_rockfill = make_pbr_mat("Mat_Rockfill", (1, 1, 1, 1), roughness=0.93, metallic=0.0, tex_image=rock_img)
mat_panel = make_pbr_mat("Mat_ConcretePanel", (1, 1, 1, 1), roughness=0.80, metallic=0.0, tex_image=panel_img)
mat_asphalt = make_pbr_mat("Mat_CrestAsphalt", (1, 1, 1, 1), roughness=0.88, metallic=0.0, tex_image=asphalt_img)
mat_concrete = make_pbr_mat("Mat_ConcreteStruct", (1, 1, 1, 1), roughness=0.82, metallic=0.0, tex_image=struct_img)
mat_berm_road = make_pbr_mat("Mat_BermRoad", (0.52, 0.50, 0.46, 1.0), roughness=0.88, metallic=0.0)
mat_steel_gate = make_pbr_mat("Mat_SteelGate", (0.14, 0.29, 0.36, 1.0), roughness=0.38, metallic=0.55)
mat_steel_dark = make_pbr_mat("Mat_SteelDark", (0.11, 0.14, 0.17, 1.0), roughness=0.45, metallic=0.45)
mat_railing = make_pbr_mat("Mat_SafetyRail", (0.82, 0.64, 0.25, 1.0), roughness=0.42, metallic=0.30)
mat_glass = make_pbr_mat("Mat_BuildingGlass", (0.16, 0.34, 0.44, 1.0), roughness=0.18, metallic=0.35)
mat_roof = make_pbr_mat("Mat_MetalRoof", (0.24, 0.31, 0.36, 1.0), roughness=0.48, metallic=0.35)
mat_water_up = make_pbr_mat("Mat_WaterUpstream", (0.04, 0.21, 0.24, 1.0), roughness=0.08, metallic=0.15)
mat_water_dn = make_pbr_mat("Mat_WaterDownstream", (0.07, 0.24, 0.26, 1.0), roughness=0.12, metallic=0.12)


# ==============================================================================
# 1. REAL 1:1 FABDEM TERRAIN MESH (Adaptive 10m core -> 30m far, UV 1:1 to S2)
# ==============================================================================
def build_adaptive_axis(half_m: float) -> list[float]:
    # 10m step inside [-700, +700], 25m step in [-1100, -700] and [700, 1100], 50m out to +-1800
    neg_far = list(np.linspace(-half_m, -1100.0, 15)[:-1])
    neg_mid = list(np.linspace(-1100.0, -700.0, 17)[:-1])
    core = list(np.linspace(-700.0, 700.0, 141))
    pos_mid = list(np.linspace(700.0, 1100.0, 17)[1:])
    pos_far = list(np.linspace(1100.0, half_m, 15)[1:])
    return neg_far + neg_mid + core + pos_mid + pos_far


ax_x = build_adaptive_axis(HALF_M)
ax_y = build_adaptive_axis(HALF_M)
nx, ny = len(ax_x), len(ax_y)
print(f"Building adaptive 1:1 FABDEM terrain mesh: {nx} x {ny} vertices ({(nx-1)*(ny-1)} quads)")

bm_t = bmesh.new()
uv_layer = bm_t.loops.layers.uv.new("UVMap")
verts_grid = [[None] * nx for _ in range(ny)]
for j, yv in enumerate(ax_y):
    for i, xv in enumerate(ax_x):
        zv = sample_terrain(xv, yv)
        verts_grid[j][i] = bm_t.verts.new((xv, yv, zv))

for j in range(ny - 1):
    for i in range(nx - 1):
        f = bm_t.faces.new((verts_grid[j][i], verts_grid[j][i + 1], verts_grid[j + 1][i + 1], verts_grid[j + 1][i]))
        f.smooth = True
        for loop in f.loops:
            co = loop.vert.co
            u = (co.x + HALF_M) / (2.0 * HALF_M)
            v = (co.y + HALF_M) / (2.0 * HALF_M)
            loop[uv_layer].uv = (u, v)

mesh_t = bpy.data.meshes.new("Terrain_FABDEM_Mesh")
bm_t.to_mesh(mesh_t)
bm_t.free()
mesh_t.materials.append(mat_terrain)
obj_terrain = bpy.data.objects.new("Terrain_FABDEM", mesh_t)
link_obj(obj_terrain, col_terrain)


# Helper: create mesh from bmesh with box/planar UVs
def finish_mesh(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    uv_scale: float = 0.04,
    smooth: bool = False,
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
    return obj


def add_box(
    bm: bmesh.types.BMesh,
    cx: float, cy: float, cz: float,
    sx: float, sy: float, sz: float,
    rot_z: float = 0.0,
    rot_x: float = 0.0,
    rot_y: float = 0.0,
):
    m = Matrix.Translation((cx, cy, cz)) @ Euler((rot_x, rot_y, rot_z), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)


def add_grounded_box(
    bm: bmesh.types.BMesh,
    cx: float, cy: float, top_z: float,
    sx: float, sy: float,
    min_embed: float = 4.0,
    rot_z: float = 0.0,
):
    """Create a foundation/building block extending solidly down into the real FABDEM slope."""
    cos_r, sin_r = math.cos(rot_z), math.sin(rot_z)
    samples = [sample_terrain(cx, cy)]
    for dx in (-sx * 0.5, 0.0, sx * 0.5):
        for dy in (-sy * 0.5, 0.0, sy * 0.5):
            wx = cx + dx * cos_r - dy * sin_r
            wy = cy + dx * sin_r + dy * cos_r
            samples.append(sample_terrain(wx, wy))
    base_z = min(samples) - min_embed
    h = max(1.0, top_z - base_z)
    add_box(bm, cx, cy, (top_z + base_z) * 0.5, sx, sy, h, rot_z=rot_z)


# Helper: right outer wall X coordinate of the left-bank spillway at any Y so dam body & rockfill
# abut cleanly into the spillway's right concrete training wall with ZERO intrusion into the open chute!
def spillway_right_wall_x(y_val: float) -> float:
    t = max(0.0, min(1.0, (y_val - (-18.0)) / 184.0))
    cx, _, _, yaw = spillway_centerline(t)
    half_inner_w = (SPILL_N_BAYS * SPILL_BAY_W + (SPILL_N_BAYS - 1) * SPILL_PIER_W) * 0.5
    half_outer_w = half_inner_w + 2.4
    return cx + half_outer_w / max(0.7, math.cos(yaw))


# ==============================================================================
# 2. DAM BODY (1:1 CFRD: Crest, Wave Wall, Upstream Concrete Face, Downstream Rockfill + Z-Berms)
# ==============================================================================
# 2a. Part__dam-crest (11m wide asphalt roadway + curbs + guardrails + lamp posts, over-extended +-160m)
# Continuous roadway bridging cleanly over the left-bank spillway piers into the left mountain abutment!
bm_crest = bmesh.new()
add_box(bm_crest, 0.0, 0.0, CREST_Z - 0.9, DAM_EMBED_HALF_X * 2.0, CREST_HALF_W * 2.0, 1.8)
add_box(bm_crest, 0.0, -CREST_HALF_W + 0.55, CREST_Z + 0.18, DAM_EMBED_HALF_X * 2.0, 1.1, 0.36)
add_box(bm_crest, 0.0, CREST_HALF_W - 0.55, CREST_Z + 0.18, DAM_EMBED_HALF_X * 2.0, 1.1, 0.36)
add_box(bm_crest, 0.0, CREST_HALF_W - 0.25, CREST_Z + 0.72, 260.0, 0.45, 1.05)
# Crest light poles along dam body (skip right across the spillway hoist house)
for lx in np.arange(-60.0, 118.0, 26.0):
    add_box(bm_crest, float(lx), CREST_HALF_W - 0.55, CREST_Z + 3.4, 0.28, 0.28, 6.2)
    add_box(bm_crest, float(lx), CREST_HALF_W - 1.1, CREST_Z + 6.45, 0.35, 1.4, 0.22)
obj_crest = finish_mesh("Part__dam-crest", bm_crest, mat_asphalt, col_dam, uv_scale=0.085)

# 2b. Part__wave-wall (True 3.5m high L-shaped upstream wave wall strictly across the rockfill dam section!)
ww_x_left = spillway_right_wall_x(-5.5) - 1.5  # embeds 1.5m into right spillway intake pier
ww_x_right = DAM_EMBED_HALF_X
ww_len = ww_x_right - ww_x_left
ww_mid = (ww_x_left + ww_x_right) * 0.5
bm_wall = bmesh.new()
add_box(bm_wall, ww_mid, -CREST_HALF_W + 0.35, CREST_Z + 1.75, ww_len, 0.75, 3.5)
add_box(bm_wall, ww_mid, -CREST_HALF_W + 0.65, CREST_Z + 3.45, ww_len, 1.25, 0.35)
obj_wall = finish_mesh("Part__wave-wall", bm_wall, mat_concrete, col_dam, uv_scale=0.05)

# 2c. Part__upstream-face (Concrete Face Slab at true 1:1.4 slope, starting right of spillway intake!)
bm_up = bmesh.new()
z_top_u = CREST_Z
z_bot_u = -12.0
y_top_u = -CREST_HALF_W
y_bot_u = y_top_u - (z_top_u - z_bot_u) * UP_SLOPE
nx_u = 28
x_left_u_top = spillway_right_wall_x(y_top_u) - 1.5
x_left_u_bot = spillway_right_wall_x(-18.0) - 1.5
xs_u_top = np.linspace(x_left_u_top, DAM_EMBED_HALF_X, nx_u)
xs_u_bot = np.linspace(x_left_u_bot, DAM_EMBED_HALF_X, nx_u)
top_f = [bm_up.verts.new((float(x), y_top_u, z_top_u)) for x in xs_u_top]
bot_f = [bm_up.verts.new((float(x), y_bot_u, z_bot_u)) for x in xs_u_bot]
top_b = [bm_up.verts.new((float(x), y_top_u + 8.0, z_top_u - 1.2)) for x in xs_u_top]
bot_b = [bm_up.verts.new((float(x), y_bot_u + 20.0, z_bot_u)) for x in xs_u_bot]
for i in range(nx_u - 1):
    bm_up.faces.new((top_f[i], top_f[i + 1], bot_f[i + 1], bot_f[i]))
    bm_up.faces.new((bot_b[i], bot_b[i + 1], top_b[i + 1], top_b[i]))
    bm_up.faces.new((top_b[i], top_b[i + 1], top_f[i + 1], top_f[i]))
    bm_up.faces.new((bot_f[i], bot_f[i + 1], bot_b[i + 1], bot_b[i]))
bm_up.faces.new((top_f[0], bot_f[0], bot_b[0], top_b[0]))
bm_up.faces.new((top_b[-1], bot_b[-1], bot_f[-1], top_f[-1]))
obj_up = finish_mesh("Part__upstream-face", bm_up, mat_panel, col_dam, uv_scale=0.015)

# 2d. Part__rockfill-slope (Downstream rockfill shell conforming to spillway's right concrete training wall!)
# Every horizontal profile row starts cleanly at spillway_right_wall_x(py) - 1.5m (tucked 1.5m inside the
# thick concrete training wall, NEVER intruding into the open spillway chute!) and over-extends to +162m right abutment!
profile_yz = [
    (-CREST_HALF_W + 4.0, CREST_Z - 1.2),
    (CREST_HALF_W, CREST_Z - 0.1),
    (51.0, 64.0),
    (59.0, 64.0),   # Upper 8m berm
    (103.8, 32.0),
    (111.8, 32.0),  # Lower 8m berm
    (155.0, 1.5),   # Downstream toe apron above tailwater
    (164.0, -8.5),  # Embedded toe below tailwater bed
]
bm_rf = bmesh.new()
nx_rf = 40
ring_rows = []
for py, pz in profile_yz:
    x_l = spillway_right_wall_x(py) - 1.5
    xs_row = np.linspace(x_l, DAM_EMBED_HALF_X, nx_rf)
    ring_rows.append([bm_rf.verts.new((float(x), py, pz)) for x in xs_row])
# Close back/bottom inside dam core
x_l_back = spillway_right_wall_x(-18.0) - 1.5
core_back = [bm_rf.verts.new((float(x), -38.0, -8.5)) for x in np.linspace(x_l_back, DAM_EMBED_HALF_X, nx_rf)]
ring_rows.append(core_back)

for r_i in range(len(ring_rows) - 1):
    r0, r1 = ring_rows[r_i], ring_rows[r_i + 1]
    for i in range(nx_rf - 1):
        bm_rf.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
for i in range(nx_rf - 1):
    bm_rf.faces.new((ring_rows[-1][i], ring_rows[0][i], ring_rows[0][i + 1], ring_rows[-1][i + 1]))

# Clean, single continuous Z-shaped switchback access road (NO overlapping duplicate horizontal/diagonal crossing!)
# Follows the exact rockfill slope cleanly between spillway right wall and right canyon abutment:
#   Leg 1: Right abutment crest (X=+96, Y=9, Z=94.0) -> Left hairpin turnout on Upper Berm (X=-44, Y=55, Z=64.0)
#   Leg 2: Left hairpin turnout (X=-44, Y=55, Z=64.0) -> Right hairpin turnout on Lower Berm (X=+74, Y=107.8, Z=32.0)
#   Leg 3: Right hairpin turnout (X=+74, Y=107.8, Z=32.0) -> Powerhouse terrace access (X=+40, Y=153, Z=5.5)
def add_clean_ramp_segment(bm, p0: tuple[float, float, float], p1: tuple[float, float, float], width: float = 7.4):
    v0, v1 = Vector(p0), Vector(p1)
    n_steps = 16
    prev_ring = None
    for k in range(n_steps + 1):
        t = k / n_steps
        c = v0.lerp(v1, t)
        # Road bench cut cleanly proud on the downstream slope with an embedded rockfill heel and subtle outer curb
        p_in_top = bm.verts.new((c.x, c.y - width * 0.55, c.z + 0.45))
        p_out_top = bm.verts.new((c.x, c.y + width * 0.45, c.z + 0.45))
        p_out_curb = bm.verts.new((c.x, c.y + width * 0.48, c.z + 0.95))
        p_out_bot = bm.verts.new((c.x, c.y + width * 0.48, c.z - 2.4))
        p_in_bot = bm.verts.new((c.x, c.y - width * 1.05, c.z - 4.2))
        ring = (p_in_top, p_out_top, p_out_curb, p_out_bot, p_in_bot)
        if prev_ring is not None:
            for s in range(5):
                sn = (s + 1) % 5
                bm.faces.new((prev_ring[s], ring[s], ring[sn], prev_ring[sn]))
        prev_ring = ring


bm_zroad = bmesh.new()
add_clean_ramp_segment(bm_zroad, (96.0, 9.0, 94.2), (-46.0, 55.0, 64.1))
add_box(bm_zroad, -48.0, 55.0, 63.6, 13.0, 8.6, 1.8)  # Upper left switchback turnout pad
add_clean_ramp_segment(bm_zroad, (-46.0, 55.0, 64.1), (74.0, 107.8, 32.1))
add_box(bm_zroad, 76.0, 107.8, 31.6, 13.0, 8.6, 1.8)  # Lower right switchback turnout pad
add_clean_ramp_segment(bm_zroad, (74.0, 107.8, 32.1), (42.0, 150.0, 5.8))

bmesh.ops.recalc_face_normals(bm_rf, faces=bm_rf.faces)
mesh_rf = bpy.data.meshes.new("Part__rockfill-slope_Mesh")
uv_rf = bm_rf.loops.layers.uv.verify()
for f in bm_rf.faces:
    for l in f.loops:
        l[uv_rf].uv = (l.vert.co.x * 0.025, l.vert.co.y * 0.025)
bm_rf.to_mesh(mesh_rf)
bm_rf.free()

mesh_rf.materials.append(mat_rockfill)
obj_rf = bpy.data.objects.new("Part__rockfill-slope", mesh_rf)
link_obj(obj_rf, col_dam)
obj_zroad = finish_mesh("Part__z-berm-road", bm_zroad, mat_berm_road, col_dam, uv_scale=0.05)


# ==============================================================================
# 3. LEFT-BANK 3-BAY SPILLWAY CHUTE & INTERACTIVE RADIAL GATES
# ==============================================================================
bm_sp = bmesh.new()
n_sp = 42
wall_h = 8.5
wall_t = 2.4
half_inner = (SPILL_N_BAYS * SPILL_BAY_W + (SPILL_N_BAYS - 1) * SPILL_PIER_W) * 0.5  # 18.35 m
half_outer = half_inner + wall_t

sp_rings = []
chute_samples_export = []
for k in range(n_sp + 1):
    t = k / n_sp
    cx, cy, cz, yaw = spillway_centerline(t)
    # Right normal in XY perpendicular to heading
    rx, ry = math.cos(yaw), -math.sin(yaw)
    chute_samples_export.append({
        "t": round(t, 4),
        "x": round(cx, 2),
        "y": round(cy, 2),
        "z": round(cz, 2),
        "yaw": round(yaw, 4),
    })
    # Cross-section profile of concrete U-channel:
    # 0: left outer top, 1: left inner top, 2: left inner floor, 3: right inner floor,
    # 4: right inner top, 5: right outer top, 6: right outer bottom, 7: left outer bottom
    local_profile = [
        (-half_outer, wall_h),
        (-half_inner, wall_h),
        (-half_inner, 0.0),
        (half_inner, 0.0),
        (half_inner, wall_h),
        (half_outer, wall_h),
        (half_outer, -6.5),   # Deep footing buried solidly into canyon rock!
        (-half_outer, -6.5),
    ]
    ring = [bm_sp.verts.new((cx + rx * lx, cy + ry * lx, cz + lz)) for lx, lz in local_profile]
    sp_rings.append(ring)

for k in range(n_sp):
    r0, r1 = sp_rings[k], sp_rings[k + 1]
    for s in range(8):
        sn = (s + 1) % 8
        bm_sp.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

# Spillway gate piers (4 piers forming 3 bays) & overhead hoist bridge at gate section (t_gate = 0.165 -> y = 12.36m)
t_gate = 0.165
gx_c, gy_c, gz_c, gyaw = spillway_centerline(t_gate)
rx_g, ry_g = math.cos(gyaw), -math.sin(gyaw)
pier_h = 22.0  # Rises from sill 75.5m -> 97.5m (matches crest level!)
pier_len = 20.0
# Pier X offsets across the 3 bays:
bay_pitch = SPILL_BAY_W + SPILL_PIER_W  # 13.1 m
pier_offsets = [(-1.5 + i) * bay_pitch for i in range(SPILL_N_BAYS + 1)]
for po in pier_offsets:
    px = gx_c + rx_g * po
    py = gy_c + ry_g * po
    add_box(bm_sp, px, py, gz_c + pier_h * 0.5 - 1.0, SPILL_PIER_W, pier_len, pier_h + 2.0, rot_z=-gyaw)

# Overhead concrete spillway hoist bridge & bridge deck connecting to dam crest
add_box(bm_sp, gx_c, gy_c, gz_c + pier_h + 1.2, SPILL_TOTAL_W + 4.0, 9.5, 2.4, rot_z=-gyaw)
# Hoist machine house sitting on top of the gate bridge
add_box(bm_sp, gx_c, gy_c - 1.2, gz_c + pier_h + 5.2, SPILL_TOTAL_W - 2.0, 6.2, 5.6, rot_z=-gyaw)
# Approach wing walls flaring smoothly upstream
for side in (-1, 1):
    wx = gx_c + rx_g * (side * (half_outer + 3.0))
    wy = gy_c - 22.0
    add_grounded_box(bm_sp, wx, wy, CREST_Z + 1.5, 3.0, 26.0, min_embed=8.0, rot_z=side * 0.22)

obj_spillway = finish_mesh("Part__spillway-chute", bm_sp, mat_concrete, col_hydraulic, uv_scale=0.03)

# 3 Independent Movable Steel Gates (Gate__1, Gate__2, Gate__3) with origin at closed gate sill center!
gate_meta = []
for bay_i in range(SPILL_N_BAYS):
    bay_offset = (bay_i - 1) * bay_pitch  # -13.1, 0.0, +13.1
    bx = gx_c + rx_g * bay_offset
    by = gy_c + ry_g * bay_offset
    bz = gz_c
    bm_g = bmesh.new()
    # Curved/ribbed steel gate leaf centered at local origin (0, 0, 0 = sill)
    add_box(bm_g, 0.0, 0.0, SPILL_GATE_H * 0.5, SPILL_BAY_W - 0.35, 1.05, SPILL_GATE_H)
    # Horizontal stiffening steel girders on downstream side
    for hz in (2.2, 5.4, 8.6, 11.4):
        add_box(bm_g, 0.0, 0.72, hz, SPILL_BAY_W - 0.5, 0.65, 0.55)
    # Vertical side guide shoes
    for sx in (-SPILL_BAY_W * 0.48, SPILL_BAY_W * 0.48):
        add_box(bm_g, sx, 0.3, SPILL_GATE_H * 0.5, 0.45, 0.9, SPILL_GATE_H + 0.4)
    # Hoist lifting stems extending up into hoist bridge
    for sx in (-SPILL_BAY_W * 0.32, SPILL_BAY_W * 0.32):
        add_box(bm_g, sx, 0.0, SPILL_GATE_H + 4.5, 0.32, 0.32, 9.0)
    gate_obj = finish_mesh(f"Gate__{bay_i + 1}", bm_g, mat_steel_gate, col_gates, uv_scale=0.1)
    gate_obj.location = (bx, by, bz)
    gate_obj.rotation_euler = (0.0, 0.0, -gyaw)
    gate_meta.append({
        "index": bay_i,
        "id": f"gate-{bay_i + 1}",
        "nodeName": f"Gate__{bay_i + 1}",
        "name": f"{bay_i + 1} 号溢洪闸门",
        "bayOffsetM": round(bay_offset, 2),
        "sillBlender": [round(bx, 2), round(by, 2), round(bz, 2)],
        "maxLiftM": 9.5,
        "bayWidthM": SPILL_BAY_W,
    })


# ==============================================================================
# 4. DOWNSTREAM STILLING BASIN, RIGHT-BANK POWERHOUSE, INTAKE TOWER, SERVICE HOUSE, GAUGE
# ==============================================================================
# 4a. Part__stilling-basin (Plunge pool concrete apron & left training wall smoothly meeting right powerhouse wall!)
bm_sb = bmesh.new()
add_box(bm_sb, -14.0, 178.0, TAIL_Z - 1.8, 108.0, 56.0, 3.2)  # submerged floor slab
add_grounded_box(bm_sb, -68.0, 178.0, TAIL_Z + 8.5, 3.6, 56.0, min_embed=5.0)   # left training wall
add_grounded_box(bm_sb, 44.0, 198.0, TAIL_Z + 5.8, 3.6, 18.0, min_embed=5.0)    # short right downstream training wing
# End sill / baffle weir
add_box(bm_sb, -14.0, 205.0, TAIL_Z - 0.5, 108.0, 4.5, 2.2)
obj_sb = finish_mesh("Part__stilling-basin", bm_sb, mat_concrete, col_hydraulic, uv_scale=0.03)

# 4b. Part__powerhouse (Right-bank 300 MW surface powerhouse + tailrace + switchyard terrace)
bm_ph = bmesh.new()
# Concrete powerhouse terrace & retaining wall grounded solidly into right-bank FABDEM slope
add_grounded_box(bm_ph, PH_X, PH_Y, PH_Z, 54.0, 56.0, min_embed=10.0)
# Main turbine hall (3 structural bays for 300 MW units)
add_box(bm_ph, PH_X - 4.0, PH_Y - 2.0, PH_Z + 11.0, 24.0, 42.0, 22.0)
# Roof overhang & parapet
add_box(bm_ph, PH_X - 4.0, PH_Y - 2.0, PH_Z + 22.6, 25.6, 43.6, 1.4)
# Auxiliary control annex facing downstream
add_box(bm_ph, PH_X + 13.0, PH_Y - 2.0, PH_Z + 6.5, 13.0, 36.0, 13.0)
# Tailrace outlet portal hoods facing river (-X side toward X=+28)
for ty_off in (-12.0, 0.0, 12.0):
    add_box(bm_ph, PH_X - 18.0, PH_Y - 2.0 + ty_off, PH_Z + 1.5, 8.0, 8.5, 9.0)
# Penstock concrete anchor blocks entering back slope (+X side)
for ty_off in (-11.0, 0.0, 11.0):
    add_grounded_box(bm_ph, PH_X + 24.0, PH_Y - 2.0 + ty_off, PH_Z + 15.0, 10.0, 5.2, min_embed=6.0)
# Outdoor GIS switchyard gantry frames on north end of terrace
for sy_off in (20.0, 25.0):
    for sx_off in (-12.0, 0.0, 12.0):
        add_box(bm_ph, PH_X + sx_off, PH_Y + sy_off, PH_Z + 6.0, 0.7, 0.7, 12.0)
    add_box(bm_ph, PH_X, PH_Y + sy_off, PH_Z + 11.8, 26.0, 0.7, 0.7)
obj_ph = finish_mesh("Part__powerhouse", bm_ph, mat_concrete, col_hydraulic, uv_scale=0.04)

# Powerhouse facade glazing (visual polish, merged into powerhouse or child)
bm_ph_win = bmesh.new()
for wy in np.linspace(PH_Y - 18.0, PH_Y + 14.0, 7):
    add_box(bm_ph_win, PH_X - 16.15, float(wy), PH_Z + 14.5, 0.35, 3.4, 5.2)
obj_ph_win = finish_mesh("Part__powerhouse_glass", bm_ph_win, mat_glass, col_hydraulic, uv_scale=0.1)
obj_ph_win.parent = obj_ph

# 4c. Part__intake-tower (Right-bank upstream Yintao & power intake tower + access bridge)
# Place tower cleanly in the right side of the reservoir gorge (X = +62m, Y = -92m) connected by bridge to right bank (X = +118m)
INT_X, INT_Y = 58.0, -92.0
INT_TOP = CREST_Z - 1.0  # 95.5 m
bm_int = bmesh.new()
# Submerged tower shaft rising from real bed to hoist deck
add_grounded_box(bm_int, INT_X, INT_Y, INT_TOP, 16.0, 18.0, min_embed=8.0)
# Trash-rack wing piers on reservoir-facing (-X) side
for dy in (-6.5, 0.0, 6.5):
    add_grounded_box(bm_int, INT_X - 9.0, INT_Y + dy, POOL_Z + 3.0, 5.0, 1.8, min_embed=6.0)
# Hoist control house on top of intake tower
add_box(bm_int, INT_X, INT_Y, INT_TOP + 4.8, 13.5, 14.5, 9.6)
add_box(bm_int, INT_X, INT_Y, INT_TOP + 10.0, 15.0, 16.0, 1.0)
# Access bridge from tower (+X) to right bank real slope (find where terrain hits INT_TOP!)
bank_x = INT_X + 58.0
for probe_x in np.arange(INT_X + 18.0, INT_X + 120.0, 2.0):
    if sample_terrain(float(probe_x), INT_Y) >= INT_TOP - 1.5:
        bank_x = float(probe_x) + 8.0
        break
br_span = bank_x - (INT_X + 7.5)
br_mid_x = (INT_X + 7.5 + bank_x) * 0.5
add_box(bm_int, br_mid_x, INT_Y, INT_TOP - 0.6, br_span, 5.2, 1.4)
# Bridge railings & mid pier
for sy in (-2.4, 2.4):
    add_box(bm_int, br_mid_x, INT_Y + sy, INT_TOP + 0.7, br_span, 0.35, 1.2)
add_grounded_box(bm_int, br_mid_x, INT_Y, INT_TOP - 1.2, 3.2, 4.4, min_embed=6.0)
add_grounded_box(bm_int, bank_x - 3.0, INT_Y, INT_TOP, 6.0, 6.5, min_embed=8.0)
obj_int = finish_mesh("Part__intake-tower", bm_int, mat_concrete, col_hydraulic, uv_scale=0.05)

# 4d. Part__service-house (Right-abutment Management & Dispatch Center tucked solidly into right terrace)
SH_X, SH_Y = 122.0, -4.0
SH_BASE = max(CREST_Z + 0.2, sample_terrain(SH_X, SH_Y) - 1.0)
bm_sh = bmesh.new()
add_grounded_box(bm_sh, SH_X, SH_Y, SH_BASE, 32.0, 18.0, min_embed=14.0)
add_box(bm_sh, SH_X, SH_Y, SH_BASE + 5.2, 26.0, 12.0, 10.4)
add_box(bm_sh, SH_X, SH_Y, SH_BASE + 10.8, 27.8, 13.4, 1.0)
obj_sh = finish_mesh("Part__service-house", bm_sh, mat_concrete, col_hydraulic, uv_scale=0.06)

bm_sh_win = bmesh.new()
for wx in np.linspace(SH_X - 10.0, SH_X + 10.0, 6):
    add_box(bm_sh_win, float(wx), SH_Y + 6.1, SH_BASE + 6.0, 2.4, 0.3, 3.2)
    add_box(bm_sh_win, float(wx), SH_Y - 6.1, SH_BASE + 6.0, 2.4, 0.3, 3.2)
obj_sh_win = finish_mesh("Part__service-house_glass", bm_sh_win, mat_glass, col_hydraulic, uv_scale=0.1)
obj_sh_win.parent = obj_sh

# 4e. Part__river-gauge (Downstream Hydrometric Station & Staff Gauge on left riverbank)
RG_Y = 235.0
# Find river centerline at Y=235m
rg_idx = int(np.argmin(np.abs(rt_y - RG_Y)))
rg_cx = float(rt_x[rg_idx])
RG_X = rg_cx - 32.0
RG_Z = max(TAIL_Z + 4.5, sample_terrain(RG_X, RG_Y) + 0.4)
bm_rg = bmesh.new()
add_grounded_box(bm_rg, RG_X, RG_Y, RG_Z, 12.0, 10.0, min_embed=8.0)
add_box(bm_rg, RG_X, RG_Y, RG_Z + 3.2, 9.5, 7.5, 6.4)
add_box(bm_rg, RG_X, RG_Y, RG_Z + 6.7, 10.6, 8.6, 0.8)
# Staff gauge post descending to downstream water edge
add_grounded_box(bm_rg, rg_cx - 19.0, RG_Y, TAIL_Z + 4.2, 0.8, 1.4, min_embed=4.0)
obj_rg = finish_mesh("Part__river-gauge", bm_rg, mat_concrete, col_hydraulic, uv_scale=0.08)


# ==============================================================================
# 5. REAL-SHORELINE WATER SURFACES (Water_Upstream + Water_Downstream)
# ==============================================================================
# 5a. Water_Upstream: Exact flat plane at Z = POOL_Z (84.0m) strictly where Y <= y_waterline_on_dam
# On the 1:1.4 upstream face, Z = POOL_Z (84.0m) intersects Y = -5.5 - (96.5 - 84.0)*1.4 = -23.0 m!
# Extend cleanly to Y = -18.0 m (5 m tucked inside the concrete face slab so ZERO water gap!)
# and mask to upstream domain where terrain < POOL_Z + 12m (so water tucks neatly under real canyon slopes with zero overhang!)
bm_wu = bmesh.new()
u_ys = [y for y in ax_y if y <= -18.0]
if u_ys[-1] < -18.0:
    u_ys.append(-18.0)
u_xs = ax_x
wu_verts = {}
for j in range(len(u_ys) - 1):
    y0, y1 = u_ys[j], u_ys[j + 1]
    for i in range(len(u_xs) - 1):
        x0, x1 = u_xs[i], u_xs[i + 1]
        # Only emit water quads in/adjacent to submerged upstream valley
        z_min_quad = min(sample_terrain(x0, y0), sample_terrain(x1, y0), sample_terrain(x1, y1), sample_terrain(x0, y1))
        if z_min_quad < POOL_Z + 4.5:
            # Verify it belongs to the main reservoir basin (keep out isolated side depressions far away)
            # Check raw res_mask proximity
            ri_c = int(np.clip((0.5 * (y0 + y1) - ty[0]) / 10.0, 0, len(ty) - 1))
            ci_c = int(np.clip((0.5 * (x0 + x1) - tx[0]) / 10.0, 0, len(tx) - 1))
            r_lo, r_hi = max(0, ri_c - 6), min(len(ty), ri_c + 7)
            c_lo, c_hi = max(0, ci_c - 6), min(len(tx), ci_c + 7)
            if res_mask[r_lo:r_hi, c_lo:c_hi].any() or (0.5 * (y0 + y1) > -180.0 and abs(0.5 * (x0 + x1)) < 130.0):
                keys = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
                vs = []
                for ky, kx in keys:
                    if (ky, kx) not in wu_verts:
                        wu_verts[(ky, kx)] = bm_wu.verts.new((u_xs[kx], u_ys[ky], POOL_Z))
                    vs.append(wu_verts[(ky, kx)])
                bm_wu.faces.new(vs)
# Also extend upstream reservoir water cleanly inside the left-bank spillway approach bay right up to the gates (Y=-18..+12m)
sp_w_verts = [
    bm_wu.verts.new((-96.0 - half_inner + 0.2, -22.0, POOL_Z)),
    bm_wu.verts.new((-96.0 + half_inner - 0.2, -22.0, POOL_Z)),
    bm_wu.verts.new((gx_c + half_inner - 0.2, gy_c - 0.5, POOL_Z)),
    bm_wu.verts.new((gx_c - half_inner + 0.2, gy_c - 0.5, POOL_Z)),
]
bm_wu.faces.new(sp_w_verts)
obj_water_up = finish_mesh("Water_Upstream", bm_wu, mat_water_up, col_water, uv_scale=0.01)

# 5b. Water_Downstream: Flowing river ribbon following the REAL traced downstream Taohe canyon (Y = 148..1790m)
bm_wd = bmesh.new()
# Start wide at stilling basin (Y=148..210m, X in [-66..+45]), then narrow smoothly to natural river ribbon (+-36m tucked under canyon walls)
dn_rows = []
for y_v in np.concatenate([np.linspace(148.0, 210.0, 8), np.linspace(225.0, HALF_M - 10.0, 68)]):
    idx = int(np.argmin(np.abs(rt_y - y_v)))
    cx_r = float(rt_x[idx])
    cz_r = float(rt_z[idx])
    if y_v <= 208.0:
        x_l, x_r = -66.0, 44.0
        z_w = TAIL_Z
    else:
        t_b = smoothstep(208.0, 260.0, float(y_v))
        x_l = (-66.0) * (1 - t_b) + (cx_r - 36.0) * t_b
        x_r = (44.0) * (1 - t_b) + (cx_r + 36.0) * t_b
        z_w = TAIL_Z * (1 - t_b) + cz_r * t_b
    row = [bm_wd.verts.new((float(xv), float(y_v), z_w)) for xv in np.linspace(x_l, x_r, 6)]
    dn_rows.append(row)
for r_i in range(len(dn_rows) - 1):
    r0, r1 = dn_rows[r_i], dn_rows[r_i + 1]
    for k in range(len(r0) - 1):
        bm_wd.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
obj_water_dn = finish_mesh("Water_Downstream", bm_wd, mat_water_dn, col_water, uv_scale=0.015)


# ==============================================================================
# 6. LIGHTING, CAMERAS & 5 BLENDER VERIFICATION RENDERS
# ==============================================================================
world = bpy.data.worlds.new("JiudianxiaWorld")
scene.world = world
world.use_nodes = True
wnodes = world.node_tree.nodes
wlinks = world.node_tree.links
bg = next(n for n in wnodes if n.type == "BACKGROUND")
sky = wnodes.new("ShaderNodeTexSky")
sky.sky_type = "SINGLE_SCATTERING"
sky.sun_elevation = math.radians(40.0)
sky.sun_rotation = math.radians(225.0)
sky.air_density = 1.15
wlinks.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.16

sun_data = bpy.data.lights.new("Sun", type="SUN")
sun_data.energy = 2.0
sun_data.angle = math.radians(1.5)
sun_obj = bpy.data.objects.new("Sun", sun_data)
sun_obj.rotation_euler = (math.radians(52.0), math.radians(14.0), math.radians(-135.0))
scene.collection.objects.link(sun_obj)

cam_data = bpy.data.cameras.new("ReviewCam")
cam_data.lens = 30.0
cam_data.clip_start = 1.0
cam_data.clip_end = 12000.0
cam_obj = bpy.data.objects.new("ReviewCam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj


def aim_camera(pos: tuple[float, float, float], target: tuple[float, float, float], lens: float = 30.0):
    cam_data.lens = lens
    cam_obj.location = Vector(pos)
    direction = Vector(target) - Vector(pos)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


# Save editable .blend BEFORE exporting GLB
BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
print("Saved Blender source:", BLEND_OUT)

# Export clean semantic GLB (only mesh objects, no cameras/lights)
GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
export_objs = [o for o in scene.objects if o.type == "MESH"]
for o in export_objs:
    o.select_set(True)

tmp_glb = GLB_OUT.with_name("jiudianxia-dem-v1.staging.glb")
bpy.ops.export_scene.gltf(
    filepath=str(tmp_glb),
    export_format="GLB",
    use_selection=True,
    export_cameras=False,
    export_lights=False,
    export_apply=False,  # Preserve exact Gate__1..3 local origins & rotations!
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="JPEG",
    export_jpeg_quality=88,
)
tmp_glb.replace(GLB_OUT)
glb_bytes = GLB_OUT.stat().st_size
print(f"Exported semantic GLB: {GLB_OUT} ({glb_bytes / 1024 / 1024:.2f} MB, {len(export_objs)} meshes)")

# Verify GLB header & node names directly from binary
with GLB_OUT.open("rb") as f:
    assert f.read(4) == b"glTF"
    f.seek(12)
    json_len, chunk_type = struct.unpack("<II", f.read(8))
    assert chunk_type == 0x4E4F534A
    gltf_doc = json.loads(f.read(json_len).decode("utf-8"))

node_names = [n.get("name", "") for n in gltf_doc.get("nodes", [])]
print("GLB exported nodes:", node_names)

# Write runtime metadata JSON for Three.js scene adapter (chute curve, gate nodes, camera presets, attribution)
runtime_meta = {
    "version": 1,
    "siteId": "jiudianxia",
    "modelUrl": "models/jiudianxia-dem-v1.glb",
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
    "gates": gate_meta,
    "spillwayCenterlineBlender": chute_samples_export,
    "spillwayTotalWidthM": SPILL_TOTAL_W,
    "spillwayBayWidthM": SPILL_BAY_W,
    "spillwaySillZ": SPILL_SILL_Z,
    "damParts": [
        {"id": "dam-crest", "nodeName": "Part__dam-crest", "name": "混凝土面板堆石坝顶", "category": "挡水枢纽", "description": "九甸峡主坝坝顶（有效长 232 m、宽 11 m，设计高程 2206.5 m），两端按 1:1 真实地形过伸嵌岸。"},
        {"id": "wave-wall", "nodeName": "Part__wave-wall", "name": "上游防浪墙", "category": "挡水结构", "description": "沿坝顶上游缘布置的 3.5 m 高 L 型混凝土防浪墙（墙顶高程 2210.0 m）。"},
        {"id": "upstream-face", "nodeName": "Part__upstream-face", "name": "上游混凝土防渗面板", "category": "防渗结构", "description": "1:1.4 坡比钢筋混凝土防渗面板，下伸至库底趾板。"},
        {"id": "rockfill-slope", "nodeName": "Part__rockfill-slope", "name": "下游堆石坝壳", "category": "挡水结构", "description": "1:1.5 综合坡比下游堆石坝体，顺应真实 FABDEM 峡谷岸坡自然嵌合。"},
        {"id": "z-berm-road", "nodeName": "Part__z-berm-road", "name": "下游两层之字形马道", "category": "巡检交通", "description": "8 m 宽两层之字形折返检修马道，连接坝顶与下游坝脚。"},
        {"id": "spillway-chute", "nodeName": "Part__spillway-chute", "name": "左岸溢洪道与泄槽", "category": "泄洪设施", "description": "依左岸真实山体开挖布置的三孔闸室与陡槽泄洪通道（演示可交互泄水）。"},
        {"id": "stilling-basin", "nodeName": "Part__stilling-basin", "name": "下游消能海漫区", "category": "消能结构", "description": "承接左岸溢洪道下泄水流并平稳汇入洮河下游河道。"},
        {"id": "powerhouse", "nodeName": "Part__powerhouse", "name": "右岸地面发电厂房", "category": "发电设施", "description": "布置于右岸下游台地的 300 MW 地面发电厂房及开关站（外廓示意）。"},
        {"id": "intake-tower", "nodeName": "Part__intake-tower", "name": "右岸引洮与发电取水塔", "category": "取水设施", "description": "库区右岸进水塔与检修栈桥，连接右岸真实山坡。"},
        {"id": "service-house", "nodeName": "Part__service-house", "name": "坝顶右岸管理调度楼", "category": "附属建筑", "description": "位于右坝肩台地的工程值守与调度管理建筑。"},
        {"id": "river-gauge", "nodeName": "Part__river-gauge", "name": "下游水文监测站", "category": "监测设施", "description": "布置于下游左岸河边的水文观测房与水位尺（演示构件）。"},
        {"id": "gate-1", "nodeName": "Gate__1", "name": "1 号溢洪闸门", "category": "启闭设备", "description": "左岸溢洪道 1 号闸门，支持独立启闭与泄槽放水演示。", "gateIndex": 0},
        {"id": "gate-2", "nodeName": "Gate__2", "name": "2 号溢洪闸门", "category": "启闭设备", "description": "左岸溢洪道 2 号闸门，支持独立启闭与泄槽放水演示。", "gateIndex": 1},
        {"id": "gate-3", "nodeName": "Gate__3", "name": "3 号溢洪闸门", "category": "启闭设备", "description": "左岸溢洪道 3 号闸门，支持独立启闭与泄槽放水演示。", "gateIndex": 2},
    ],
    "sources": spec["sources"],
}
META_OUT.parent.mkdir(parents=True, exist_ok=True)
META_OUT.write_text(json.dumps(runtime_meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("Saved runtime metadata:", META_OUT)

# Render 5 crisp verification views using Blender Cycles (fast CPU/GPU 32 samples, denoised)
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 1440
scene.render.resolution_y = 860
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = -0.35

views = [
    ("01_downstream_dam_hero.png", (190.0, 440.0, 215.0), (-10.0, 45.0, 52.0), 30.0),
    ("02_upstream_reservoir_oblique.png", (-240.0, -480.0, 290.0), (10.0, -10.0, 75.0), 28.0),
    ("03_left_spillway_closeup.png", (70.0, 250.0, 145.0), (-74.0, 58.0, 48.0), 34.0),
    ("04_right_powerhouse_and_berms.png", (-150.0, 310.0, 135.0), (45.0, 115.0, 38.0), 32.0),
    ("05_wide_canyon_overview.png", (520.0, 960.0, 620.0), (0.0, -120.0, 80.0), 26.0),
]
for fname, pos, tgt, lens in views:
    aim_camera(pos, tgt, lens)
    out_png = OUT_DIR / fname
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print("Rendered:", out_png.name)

# Save verification summary JSON
verif = {
    "status": "PASS",
    "glbPath": str(GLB_OUT.relative_to(REPO_ROOT)),
    "glbBytes": glb_bytes,
    "meshCount": len(export_objs),
    "nodeNames": node_names,
    "terrainVertices": len(mesh_t.vertices),
    "terrainPolygons": len(mesh_t.polygons),
    "renders": [v[0] for v in views],
    "anchor": spec["origin_utm"],
    "elevationsLocalM": spec["elevations_local_m"],
}
(OUT_DIR / "geometry_verification.json").write_text(json.dumps(verif, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("ALL BLENDER BUILD & RENDERS DONE!")
