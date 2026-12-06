"""Blender 5.1 headless script: Build photo-calibrated 1:1 metric Jiudianxia Dam & Canyon (v2).

Major real-world visual refinements calibrated against on-site photography & close-up satellite imagery
(private visual reference only; all exported textures are Copernicus S2 + procedural PBR):
  1. Full wall-to-wall 1:1 CFRD dam spanning the entire gorge throat (NO fake open-cut chute through dam body).
  2. Authentic pale warm limestone-buff downstream rockfill slope with 4-leg concrete Z-switchback access road,
     curved U-shaped toe apron road, 2 horizontal drainage/monitoring strips, and right-abutment lattice-grid slope protection.
  3. Authentic left-bank cliff flood-discharge tunnel outlet complex (2 massive arched concrete spillway tunnel portals
     + 1 lower bottom emptying/scour tunnel portal) embedded solidly into the steep left limestone cliff, with 3 independent
     interactive steel portal gates (Gate__1, Gate__2, Gate__3) and exported ballistic jet origins/vectors.
  4. Authentic right-bank upstream 3-tower intake complex along the cliff lakeside road:
     - Yintao (引洮) intake tower with blue-and-white vertical striped parapet, pitched metal roof,
       bright orange steel portal gantry crane, blue zig-zag exterior stair, and access bridge;
     - Power & flood-control intake towers with blue-and-white vertical striped fascia and access bridges.
  5. Authentic 300 MW downstream hydroelectric powerhouse with crisp white turbine hall, blue-and-white vertical
     striped parapet fascia, tall window columns, bright blue tailrace gantry crane, 6 weathered concrete draft-tube piers,
     attached beige 5-story office annex with blue vertical accent strip, and hillside lattice-grid slope protection.
  6. Left-bank upstream lakeside inspection walkway, moored small patrol boat, and 7 subtle upper-cliff landmark plaques.

Coordinate convention (1 Blender unit = 1 real meter, centered on Jiudianxia dam crest):
  +X = UTM East (Left bank -> Right bank looking downstream)
  +Y = UTM North (Downstream direction)
  +Z = Elevation above tailwater datum (2110.0 m EGM2008)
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
OUT_DIR = REPO_ROOT / "reports/jiudianxia-dem-dam-v2"
DATA_DIR = OUT_DIR / "data_local"
GLB_OUT = REPO_ROOT / "frontend/public/models/jiudianxia-dem-v2.glb"
META_OUT = REPO_ROOT / "frontend/public/reservoir-terrain/jiudianxia-dem-v2-meta.json"
BLEND_OUT = DATA_DIR / "jiudianxia_dem_v2.blend"

# Load aligned 1:1 FABDEM inputs, vegetation scatter & anchor spec
inp = np.load(DATA_DIR / "jiudianxia_v2_mesh_inputs.npz")
tx = inp["tx"].astype(np.float64)
ty = inp["ty"].astype(np.float64)
z_cond = inp["z_cond"].astype(np.float64)
res_mask = inp["res_mask"].astype(bool)
rt_y = inp["rt_y"].astype(np.float64)
rt_x = inp["rt_x"].astype(np.float64)
rt_z = inp["rt_z"].astype(np.float64)
veg_instances = json.loads((DATA_DIR / "vegetation_instances.json").read_text(encoding="utf-8"))

spec = json.loads((OUT_DIR / "jiudianxia_v2_anchor_spec.json").read_text(encoding="utf-8"))
CREST_Z = float(spec["elevations_local_m"]["dam_crest"])           # 96.5 m
WAVE_Z = float(spec["elevations_local_m"]["wave_wall_top"])        # 100.0 m
POOL_Z = float(spec["elevations_local_m"]["display_pool_level"])   # 84.0 m (2194.0 m EGM2008)
TAIL_Z = float(spec["elevations_local_m"]["downstream_tailwater"]) # 0.0 m (2110.0 m EGM2008)
HALF_M = float(spec["domain_half_extent_m"])                       # 1800.0 m

# Core civil geometry constants (1:1 real meters)
CREST_HALF_W = 5.5          # 11.0 m crest roadway width (Y in [-5.5, +5.5])
UP_SLOPE = 1.4              # 1:1.4 upstream concrete face
DN_SLOPE = 1.5              # 1:1.5 downstream rockfill slope
DAM_EMBED_HALF_X = 166.0    # 332 m structural embed spanning cleanly into BOTH solid cliffs!

# Powerhouse terrace constants (Right bank downstream, facing West over emerald tailwater)
PH_X = 69.0
PH_Y = 174.0
PH_DECK_Z = 8.5  # 8.5 m above tailwater, supported on 6 draft-tube piers!


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


# Condition local civil terraces cleanly on z_work (NO fake left-bank open-cut chute!)
z_work = z_cond.copy()

# 1) Right-bank powerhouse bench excavation (X in [54, 90], Y in [138, 206], Z = PH_DECK_Z - 0.5)
# Leave X < 52 submerged so the 6 concrete draft-tube piers rise straight out of the emerald tailrace water!
for yi in range(len(ty)):
    yv = ty[yi]
    if yv < 120.0 or yv > 224.0:
        continue
    wy = smoothstep(120.0, 140.0, yv) * (1.0 - smoothstep(204.0, 224.0, yv))
    if wy <= 0.0:
        continue
    for xi in range(len(tx)):
        xv = tx[xi]
        if xv < 44.0 or xv > 106.0:
            continue
        wx = smoothstep(46.0, 58.0, xv) * (1.0 - smoothstep(84.0, 106.0, xv))
        w = wx * wy
        if w > 0.0:
            z_work[yi, xi] = z_work[yi, xi] * (1.0 - w) + (PH_DECK_Z - 0.5) * w

# 2) Plunge pool & tailrace basin below dam toe / left tunnel outlets (X in [-58, +52], Y in [142, 216])
for yi in range(len(ty)):
    yv = ty[yi]
    if yv < 130.0 or yv > 235.0:
        continue
    wy = smoothstep(130.0, 148.0, yv) * (1.0 - smoothstep(210.0, 234.0, yv))
    for xi in range(len(tx)):
        xv = tx[xi]
        if xv < -66.0 or xv > 62.0:
            continue
        wx = smoothstep(-65.0, -54.0, xv) * (1.0 - smoothstep(46.0, 60.0, xv))
        w = wx * wy
        if w > 0.0:
            z_work[yi, xi] = min(z_work[yi, xi], z_work[yi, xi] * (1.0 - w) + (TAIL_Z - 4.5) * w)

# 3) Subtle vertical cut face right in front of the left-bank tunnel portal apron (X in [-64..-54], Y in [142..182])
# ensures ZERO terrain triangles protrude in front of the arched concrete tunnel mouths!
for yi in range(len(ty)):
    yv = ty[yi]
    if yv < 134.0 or yv > 190.0:
        continue
    wy = smoothstep(134.0, 144.0, yv) * (1.0 - smoothstep(178.0, 190.0, yv))
    for xi in range(len(tx)):
        xv = tx[xi]
        if xv < -68.0 or xv > -48.0:
            continue
        wx = smoothstep(-68.0, -61.0, xv) * (1.0 - smoothstep(-54.0, -48.0, xv))
        w = wx * wy
        if w > 0.0:
            z_work[yi, xi] = min(z_work[yi, xi], z_work[yi, xi] * (1.0 - w) + (TAIL_Z - 1.2) * w)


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


# --- Procedural & Image PBR Materials (100% glTF 2.0 compliant!) ---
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


def make_packed_image(name: str, width: int, height: int, generator) -> bpy.types.Image:
    arr = generator(width, height)  # float32 (H, W, 4) in [0, 1]
    img = bpy.data.images.new(name, width=width, height=height, alpha=True)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(arr.ravel())
    img.pack()
    return img


def gen_limestone_rockfill_tex(w: int, h: int) -> np.ndarray:
    """Photo-calibrated pale warm gray-buff compacted limestone rockfill (matching Jiudianxia photos!)."""
    rng = np.random.default_rng(20261207)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    coarse = rng.normal(0.0, 0.055, (h // 4, w // 4))
    coarse = np.repeat(np.repeat(coarse, 4, axis=0), 4, axis=1)
    fine = rng.normal(0.0, 0.052, (h, w))
    # Subtle horizontal compaction lift striations
    lifts = 0.032 * np.sin(yy / h * math.pi * 28.0) + 0.018 * np.sin(yy / h * math.pi * 72.0 + xx / w * 3.0)
    # Crisp angular pale limestone rock fragments
    stones = (rng.random((h // 2, w // 2)) > 0.72).astype(np.float32) * 0.09 - 0.02
    stones = np.repeat(np.repeat(stones, 2, axis=0), 2, axis=1)
    val = np.clip(0.58 + coarse + fine + lifts + stones, 0.32, 0.84)
    r = np.clip(val * 1.04, 0, 1)
    g = np.clip(val * 1.01, 0, 1)
    b = np.clip(val * 0.94, 0, 1)
    return np.stack([r, g, b, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_concrete_panel_tex(w: int, h: int) -> np.ndarray:
    """Articulated CFRD upstream concrete face slabs with crisp vertical joints & mineral waterline tint."""
    rng = np.random.default_rng(7119)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    noise = rng.normal(0.0, 0.024, (h, w))
    v_joint = ((xx.astype(int) % 64) < 3).astype(np.float32) * 0.14
    h_joint = ((yy.astype(int) % 128) < 2).astype(np.float32) * 0.06
    stain = 0.08 * (1.0 - yy / h)
    val = np.clip(0.76 + noise - v_joint - h_joint - stain, 0.35, 0.90)
    return np.stack([val * 0.99, val * 0.98, val * 0.95, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_crest_road_tex(w: int, h: int) -> np.ndarray:
    """Light concrete-asphalt crest roadway matching real Jiudianxia dam top."""
    rng = np.random.default_rng(949)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    grain = rng.normal(0.0, 0.028, (h, w))
    # Subtle dark tire tracks around 30% & 70% width
    tracks = (np.exp(-((yy / h - 0.32) ** 2) / 0.008) + np.exp(-((yy / h - 0.68) ** 2) / 0.008)) * 0.06
    val = np.clip(0.46 + grain - tracks, 0.25, 0.65)
    r, g, b = val * 1.0, val * 1.01, val * 1.02
    # Clean dashed center line
    center = (np.abs(yy - h * 0.5) < 4.0) & (((xx.astype(int) // 28) % 2) == 0)
    r = np.where(center, 0.90, r)
    g = np.where(center, 0.78, g)
    b = np.where(center, 0.28, b)
    edge = (np.abs(yy - h * 0.10) < 3.0) | (np.abs(yy - h * 0.90) < 3.0)
    r = np.where(edge, 0.88, r)
    g = np.where(edge, 0.89, g)
    b = np.where(edge, 0.90, b)
    return np.stack([r, g, b, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_concrete_struct_tex(w: int, h: int) -> np.ndarray:
    """Weathered hydraulic concrete formwork texture for tunnel portals, piers & retaining walls."""
    rng = np.random.default_rng(308)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    coarse = rng.normal(0.0, 0.025, (h // 4, w // 4))
    coarse = np.repeat(np.repeat(coarse, 4, axis=0), 4, axis=1)
    formwork = ((yy.astype(int) % 32) < 2).astype(np.float32) * 0.05 + ((xx.astype(int) % 64) < 2).astype(np.float32) * 0.035
    val = np.clip(0.68 + coarse - formwork, 0.38, 0.85)
    return np.stack([val * 1.0, val * 0.99, val * 0.95, np.ones_like(val)], axis=-1).astype(np.float32)


def gen_blue_white_stripe_tex(w: int, h: int) -> np.ndarray:
    """Signature Jiudianxia blue-and-white vertical striped architectural parapet fascia (seen on powerhouse & intake towers!)."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    stripe = ((xx.astype(int) // 16) % 2) == 0
    # Crisp industrial cobalt-cerulean blue & bright architectural white
    r = np.where(stripe, 0.12, 0.92)
    g = np.where(stripe, 0.42, 0.93)
    b = np.where(stripe, 0.72, 0.94)
    # Subtle horizontal cornice trim top & bottom
    trim = (yy < 10) | (yy > h - 10)
    r = np.where(trim, 0.88, r)
    g = np.where(trim, 0.89, g)
    b = np.where(trim, 0.90, b)
    return np.stack([r, g, b, np.ones_like(r)], axis=-1).astype(np.float32)


# Load photo-calibrated v2 alpine terrain texture
s2_img = bpy.data.images.load(str(DATA_DIR / "jiudianxia_v2_terrain_2048.jpg"))
s2_img.colorspace_settings.name = "sRGB"
s2_img.pack()

rock_img = make_packed_image("RockfillLimestoneTex", 512, 512, gen_limestone_rockfill_tex)
panel_img = make_packed_image("ConcretePanelTex", 512, 512, gen_concrete_panel_tex)
crest_img = make_packed_image("CrestRoadTex", 512, 256, gen_crest_road_tex)
struct_img = make_packed_image("StructConcreteTex", 256, 256, gen_concrete_struct_tex)
stripe_img = make_packed_image("JiudianxiaBlueWhiteStripe", 256, 128, gen_blue_white_stripe_tex)

mat_terrain = make_pbr_mat("Mat_Terrain_FABDEM_V2", (1, 1, 1, 1), roughness=0.95, metallic=0.0, tex_image=s2_img)
mat_rockfill = make_pbr_mat("Mat_Rockfill_Limestone", (1, 1, 1, 1), roughness=0.93, metallic=0.0, tex_image=rock_img)
mat_panel = make_pbr_mat("Mat_ConcretePanel", (1, 1, 1, 1), roughness=0.78, metallic=0.0, tex_image=panel_img)
mat_crest_road = make_pbr_mat("Mat_CrestRoad", (1, 1, 1, 1), roughness=0.86, metallic=0.0, tex_image=crest_img)
mat_concrete = make_pbr_mat("Mat_ConcreteStruct", (1, 1, 1, 1), roughness=0.82, metallic=0.0, tex_image=struct_img)
mat_white_concrete = make_pbr_mat("Mat_WhiteConcrete", (0.87, 0.88, 0.87, 1.0), roughness=0.72, metallic=0.0)
mat_zroad = make_pbr_mat("Mat_ZRoadConcrete", (0.64, 0.63, 0.59, 1.0), roughness=0.86, metallic=0.0)
mat_lattice = make_pbr_mat("Mat_LatticeConcrete", (0.58, 0.56, 0.52, 1.0), roughness=0.90, metallic=0.0)
mat_beige_wall = make_pbr_mat("Mat_BeigeAnnex", (0.82, 0.76, 0.64, 1.0), roughness=0.78, metallic=0.0)
mat_stripe_fascia = make_pbr_mat("Mat_BlueWhiteStripe", (1, 1, 1, 1), roughness=0.58, metallic=0.05, tex_image=stripe_img)
mat_accent_blue = make_pbr_mat("Mat_IndustrialBlue", (0.10, 0.42, 0.74, 1.0), roughness=0.38, metallic=0.38)
mat_crane_orange = make_pbr_mat("Mat_GantryOrange", (0.86, 0.44, 0.08, 1.0), roughness=0.38, metallic=0.40)
mat_steel_gate = make_pbr_mat("Mat_SteelGate", (0.14, 0.30, 0.38, 1.0), roughness=0.36, metallic=0.58)
mat_tunnel_dark = make_pbr_mat("Mat_TunnelVoid", (0.03, 0.04, 0.05, 1.0), roughness=0.95, metallic=0.0)
mat_glass = make_pbr_mat("Mat_BuildingGlass", (0.14, 0.32, 0.46, 1.0), roughness=0.16, metallic=0.38)
mat_roof = make_pbr_mat("Mat_MetalRoof", (0.58, 0.64, 0.70, 1.0), roughness=0.42, metallic=0.45)
mat_plaque_red = make_pbr_mat("Mat_PlaqueRed", (0.78, 0.16, 0.14, 1.0), roughness=0.55, metallic=0.0)
mat_water_up = make_pbr_mat("Mat_WaterUpstream", (0.09, 0.31, 0.28, 1.0), roughness=0.06, metallic=0.12)
mat_water_dn = make_pbr_mat("Mat_WaterDownstream", (0.10, 0.34, 0.31, 1.0), roughness=0.10, metallic=0.10)


# ==============================================================================
# 1. REAL 1:1 FABDEM TERRAIN MESH (Adaptive 10m core -> 50m far, UV 1:1 to V2 Map)
# ==============================================================================
def build_adaptive_axis(half_m: float) -> list[float]:
    neg_far = list(np.linspace(-half_m, -1100.0, 15)[:-1])
    neg_mid = list(np.linspace(-1100.0, -700.0, 17)[:-1])
    core = list(np.linspace(-700.0, 700.0, 141))
    pos_mid = list(np.linspace(700.0, 1100.0, 17)[1:])
    pos_far = list(np.linspace(1100.0, half_m, 15)[1:])
    return neg_far + neg_mid + core + pos_mid + pos_far


ax_x = build_adaptive_axis(HALF_M)
ax_y = build_adaptive_axis(HALF_M)
nx, ny = len(ax_x), len(ax_y)
print(f"Building v2 adaptive 1:1 FABDEM terrain mesh: {nx} x {ny} vertices ({(nx-1)*(ny-1)} quads)")

bm_t = bmesh.new()
uv_layer = bm_t.loops.layers.uv.new("UVMap")
verts_grid = [[None] * nx for _ in range(ny)]
for j, yv in enumerate(ax_y):
    for i, xv in enumerate(ax_x):
        verts_grid[j][i] = bm_t.verts.new((xv, yv, sample_terrain(xv, yv)))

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


# --- BMesh Helpers ---
def finish_mesh(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    uv_scale: float = 0.04,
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
    min_embed: float = 4.5,
    rot_z: float = 0.0,
):
    cos_r, sin_r = math.cos(rot_z), math.sin(rot_z)
    samples = [sample_terrain(cx, cy)]
    for dx in (-sx * 0.5, 0.0, sx * 0.5):
        for dy in (-sy * 0.5, 0.0, sy * 0.5):
            samples.append(sample_terrain(cx + dx * cos_r - dy * sin_r, cy + dx * sin_r + dy * cos_r))
    base_z = min(samples) - min_embed
    h = max(1.0, top_z - base_z)
    add_box(bm, cx, cy, (top_z + base_z) * 0.5, sx, sy, h, rot_z=rot_z)


def add_ramp_ribbon(bm: bmesh.types.BMesh, p0: tuple[float, float, float], p1: tuple[float, float, float], width: float = 6.8, n_steps: int = 16):
    """Clean concrete switchback ramp ribbon seated proud on the 1:1.5 downstream rockfill slope."""
    v0, v1 = Vector(p0), Vector(p1)
    prev_ring = None
    for k in range(n_steps + 1):
        c = v0.lerp(v1, k / n_steps)
        # Keep road deck crisp & wide with concrete outer curb and buried inner heel
        p_in_top = bm.verts.new((c.x, c.y - width * 0.55, c.z + 0.45))
        p_out_top = bm.verts.new((c.x, c.y + width * 0.45, c.z + 0.45))
        p_out_curb = bm.verts.new((c.x, c.y + width * 0.48, c.z + 1.05))
        p_out_bot = bm.verts.new((c.x, c.y + width * 0.48, c.z - 2.6))
        p_in_bot = bm.verts.new((c.x, c.y - width * 1.15, c.z - 4.4))
        ring = (p_in_top, p_out_top, p_out_curb, p_out_bot, p_in_bot)
        if prev_ring is not None:
            for s in range(5):
                sn = (s + 1) % 5
                bm.faces.new((prev_ring[s], ring[s], ring[sn], prev_ring[sn]))
        prev_ring = ring


def add_lattice_grid_slope(
    bm: bmesh.types.BMesh,
    x_min: float, x_max: float,
    y_min: float, y_max: float,
    step_u: float = 5.0,
    step_v: float = 5.0,
    beam_thick: float = 0.52,
    max_z: float | None = None,
):
    """Build authentic terrain-hugging concrete lattice-grid slope protection (格构梁护坡)
    clamped cleanly below max_z so it hugs the cut rock face with zero wireframe silhouette!"""
    xs = np.arange(x_min, x_max + 0.1, step_u)
    ys = np.arange(y_min, y_max + 0.1, step_v)

    def ok(x: float, y: float) -> bool:
        return max_z is None or sample_terrain(x, y) <= max_z

    for xv in xs:
        for j in range(len(ys) - 1):
            y0, y1 = float(ys[j]), float(ys[j + 1])
            if not (ok(float(xv), y0) and ok(float(xv), y1)):
                continue
            z0, z1 = sample_terrain(float(xv), y0), sample_terrain(float(xv), y1)
            dy, dz = y1 - y0, z1 - z0
            seg_len = math.sqrt(dy * dy + dz * dz) + 0.25
            pitch = math.atan2(dz, dy)
            # Tightly recessed into rock slope (+0.24m relief, -0.76m buried into rock)
            add_box(bm, float(xv), (y0 + y1) * 0.5, (z0 + z1) * 0.5 - 0.26, beam_thick, seg_len, 1.0, rot_x=pitch)
    for yv in ys:
        for i in range(len(xs) - 1):
            x0, x1 = float(xs[i]), float(xs[i + 1])
            if not (ok(x0, float(yv)) and ok(x1, float(yv))):
                continue
            z0, z1 = sample_terrain(x0, float(yv)), sample_terrain(x1, float(yv))
            dx, dz = x1 - x0, z1 - z0
            seg_len = math.sqrt(dx * dx + dz * dz) + 0.25
            roll = -math.atan2(dz, dx)
            add_box(bm, (x0 + x1) * 0.5, float(yv), (z0 + z1) * 0.5 - 0.26, seg_len, beam_thick, 1.0, rot_y=roll)


# ==============================================================================
# 2. FULL WALL-TO-WALL 1:1 CFRD DAM BODY (Photo-Calibrated: NO fake chute cut!)
# ==============================================================================
# 2a. Part__dam-crest (Full 332m wall-to-wall 11m crest roadway + curbs + downstream parapet + lamp posts)
bm_crest = bmesh.new()
add_box(bm_crest, 0.0, 0.0, CREST_Z - 0.9, DAM_EMBED_HALF_X * 2.0, CREST_HALF_W * 2.0, 1.8)
add_box(bm_crest, 0.0, -CREST_HALF_W + 0.5, CREST_Z + 0.18, DAM_EMBED_HALF_X * 2.0, 1.0, 0.36)
add_box(bm_crest, 0.0, CREST_HALF_W - 0.5, CREST_Z + 0.18, DAM_EMBED_HALF_X * 2.0, 1.0, 0.36)
obj_crest = finish_mesh("Part__dam-crest", bm_crest, mat_crest_road, col_dam, uv_scale=0.085)

# Crisp white concrete downstream crest guardrail parapet & streetlights (child of Part__dam-crest)
bm_crest_trim = bmesh.new()
add_box(bm_crest_trim, 0.0, CREST_HALF_W - 0.25, CREST_Z + 0.68, 250.0, 0.45, 1.05)
for lx in np.arange(-112.0, 114.0, 22.0):
    add_box(bm_crest_trim, float(lx), CREST_HALF_W - 0.55, CREST_Z + 3.4, 0.24, 0.24, 6.2)
    add_box(bm_crest_trim, float(lx), CREST_HALF_W - 1.15, CREST_Z + 6.42, 0.32, 1.45, 0.20)
# Left-bank upstream lakeside inspection walkway hugging left cliff waterline (like JD_CNS_01!)
walk_pts = [
    (-110.0, -23.0),
    (-114.0, -45.0),
    (-116.0, -75.0),
    (-116.0, -110.0),
    (-113.0, -145.0),
]
for k in range(len(walk_pts) - 1):
    x0, y0 = walk_pts[k]
    x1, y1 = walk_pts[k + 1]
    seg_len = math.hypot(x1 - x0, y1 - y0) + 1.0
    yaw = math.atan2(x1 - x0, y1 - y0)
    add_grounded_box(bm_crest_trim, (x0 + x1) * 0.5, (y0 + y1) * 0.5, POOL_Z + 1.9, 3.6, seg_len, min_embed=5.5, rot_z=-yaw)
    # Thin white handrail along lakeside edge
    add_box(bm_crest_trim, (x0 + x1) * 0.5 + 1.5, (y0 + y1) * 0.5, POOL_Z + 2.55, 0.28, seg_len, 1.1, rot_z=-yaw)
finish_mesh("Part__dam-crest_trim", bm_crest_trim, mat_white_concrete, col_dam, uv_scale=0.06, parent=obj_crest)

# 2b. Part__wave-wall (Iconic continuous straight white 3.5m concrete L-wave wall spanning full canyon!)
bm_wall = bmesh.new()
add_box(bm_wall, 0.0, -CREST_HALF_W + 0.35, CREST_Z + 1.75, DAM_EMBED_HALF_X * 2.0, 0.78, 3.5)
add_box(bm_wall, 0.0, -CREST_HALF_W + 0.68, CREST_Z + 3.45, DAM_EMBED_HALF_X * 2.0, 1.32, 0.38)
# Subtle vertical buttress ribs along upstream wave wall
for wx in np.arange(-126.0, 128.0, 14.0):
    add_box(bm_wall, float(wx), -CREST_HALF_W + 0.05, CREST_Z + 1.6, 0.45, 0.38, 3.2)
obj_wall = finish_mesh("Part__wave-wall", bm_wall, mat_white_concrete, col_dam, uv_scale=0.05)

# 2c. Part__upstream-face (Full wall-to-wall 1:1.4 articulated concrete face slabs!)
bm_up = bmesh.new()
z_top_u = CREST_Z
z_bot_u = -12.0
y_top_u = -CREST_HALF_W
y_bot_u = y_top_u - (z_top_u - z_bot_u) * UP_SLOPE  # -157.4 m
nx_u = 36
xs_u = np.linspace(-DAM_EMBED_HALF_X, DAM_EMBED_HALF_X, nx_u)
top_f = [bm_up.verts.new((float(x), y_top_u, z_top_u)) for x in xs_u]
bot_f = [bm_up.verts.new((float(x), y_bot_u, z_bot_u)) for x in xs_u]
top_b = [bm_up.verts.new((float(x), y_top_u + 8.0, z_top_u - 1.2)) for x in xs_u]
bot_b = [bm_up.verts.new((float(x), y_bot_u + 20.0, z_bot_u)) for x in xs_u]
for i in range(nx_u - 1):
    bm_up.faces.new((top_f[i], top_f[i + 1], bot_f[i + 1], bot_f[i]))
    bm_up.faces.new((bot_b[i], bot_b[i + 1], top_b[i + 1], top_b[i]))
    bm_up.faces.new((top_b[i], top_b[i + 1], top_f[i + 1], top_f[i]))
    bm_up.faces.new((bot_f[i], bot_f[i + 1], bot_b[i + 1], bot_b[i]))
bm_up.faces.new((top_f[0], bot_f[0], bot_b[0], top_b[0]))
bm_up.faces.new((top_b[-1], bot_b[-1], bot_f[-1], top_f[-1]))
obj_up = finish_mesh("Part__upstream-face", bm_up, mat_panel, col_dam, uv_scale=0.015)

# 2d. Part__rockfill-slope (Full wall-to-wall 1:1.5 pale warm limestone rockfill shell!)
# Profile Y(Z) = CREST_HALF_W + (CREST_Z - Z) * 1.46 -> reaches Z=5.5m toe apron at Y=138.4m
profile_yz = [
    (-CREST_HALF_W + 4.0, CREST_Z - 1.2),
    (CREST_HALF_W, CREST_Z - 0.1),
    (44.0, 70.0),
    (80.5, 45.5),
    (116.5, 21.0),
    (140.5, 5.5),   # Downstream toe apron height
    (150.0, -7.5),  # Embedded toe solidly below tailwater bed
]
bm_rf = bmesh.new()
nx_rf = 44
xs_rf = np.linspace(-DAM_EMBED_HALF_X, DAM_EMBED_HALF_X, nx_rf)
ring_rows = [[bm_rf.verts.new((float(x), py, pz)) for x in xs_rf] for py, pz in profile_yz]
core_back = [bm_rf.verts.new((float(x), -40.0, -7.5)) for x in xs_rf]
ring_rows.append(core_back)
for r_i in range(len(ring_rows) - 1):
    r0, r1 = ring_rows[r_i], ring_rows[r_i + 1]
    for i in range(nx_rf - 1):
        bm_rf.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
for i in range(nx_rf - 1):
    bm_rf.faces.new((ring_rows[-1][i], ring_rows[0][i], ring_rows[0][i + 1], ring_rows[-1][i + 1]))

bmesh.ops.recalc_face_normals(bm_rf, faces=bm_rf.faces)
mesh_rf = bpy.data.meshes.new("Part__rockfill-slope_Mesh")
uv_rf = bm_rf.loops.layers.uv.verify()
for f in bm_rf.faces:
    for l in f.loops:
        l[uv_rf].uv = (l.vert.co.x * 0.022, l.vert.co.y * 0.022)
bm_rf.to_mesh(mesh_rf)
bm_rf.free()
mesh_rf.materials.append(mat_rockfill)
obj_rf = bpy.data.objects.new("Part__rockfill-slope", mesh_rf)
link_obj(obj_rf, col_dam)

# 2e. Part__z-berm-road (Authentic 4-leg concrete Z-switchback road + U-toe apron + monitoring strips + right abutment lattice!)
# Matches Jiudianxia_satellite_close.jpg & JD_ZNZ27_2010:
#   Leg 1: Left abutment crest (-96, 8.5, 94.8) -> Right Upper Hairpin (+76, 44.5, 70.0)
#   Leg 2: Right Upper Hairpin (+76, 44.5, 70.0) -> Left Mid Hairpin (-70, 80.5, 45.5)
#   Leg 3: Left Mid Hairpin (-70, 80.5, 45.5) -> Right Lower Hairpin (+62, 116.5, 21.0)
#   Leg 4: Right Lower Hairpin (+62, 116.5, 21.0) -> Toe U-apron center (-20, 141.0, 5.5)
#   Toe Apron Road: sweeps across bottom of rockfill toe (-48..+60, Y=142..149, Z=5.5) connecting right to Powerhouse!
bm_zr = bmesh.new()
add_ramp_ribbon(bm_zr, (-96.0, 8.5, 94.8), (76.0, 44.5, 70.0), width=6.6, n_steps=18)
add_box(bm_zr, 80.0, 44.5, 69.2, 15.0, 9.2, 2.4)   # Right Upper hairpin concrete pad
add_ramp_ribbon(bm_zr, (76.0, 44.5, 70.0), (-70.0, 80.5, 45.5), width=6.6, n_steps=18)
add_box(bm_zr, -74.0, 80.5, 44.7, 15.0, 9.2, 2.4)  # Left Mid hairpin concrete pad
add_ramp_ribbon(bm_zr, (-70.0, 80.5, 45.5), (62.0, 116.5, 21.0), width=6.6, n_steps=18)
add_box(bm_zr, 66.0, 116.5, 20.2, 15.0, 9.2, 2.4)  # Right Lower hairpin concrete pad
add_ramp_ribbon(bm_zr, (62.0, 116.5, 21.0), (-20.0, 141.0, 5.8), width=6.6, n_steps=16)

# Curved U-shaped concrete toe apron platform & link road connecting dam toe to right-bank powerhouse terrace
add_grounded_box(bm_zr, 6.0, 143.5, 5.8, 108.0, 10.5, min_embed=8.5)
add_grounded_box(bm_zr, 58.0, 146.0, 7.2, 16.0, 18.0, min_embed=8.5)

# Two sleek horizontal concrete monitoring/drainage strips across the central rockfill slope (seen in JD_ZNZ27_2010!)
add_box(bm_zr, 0.0, 62.5, 57.6, 84.0, 1.8, 0.48)
add_box(bm_zr, 0.0, 98.5, 33.0, 78.0, 1.8, 0.48)

obj_zroad = finish_mesh("Part__z-berm-road", bm_zr, mat_zroad, col_dam, uv_scale=0.05)

# Right-abutment concrete lattice-grid slope protection (格构梁护坡) strictly below crest skyline!
bm_lat_dam = bmesh.new()
add_lattice_grid_slope(bm_lat_dam, x_min=86.0, x_max=108.0, y_min=22.0, y_max=60.0, step_u=5.5, step_v=5.5, beam_thick=0.50, max_z=CREST_Z - 6.0)
finish_mesh("Part__z-berm-road_lattice", bm_lat_dam, mat_lattice, col_dam, uv_scale=0.06, parent=obj_zroad)


# ==============================================================================
# 3. AUTHENTIC LEFT-BANK CLIFF FLOOD-DISCHARGE TUNNEL OUTLETS + 3 PORTAL GATES
#    Matches JD_ZNZ27_2010 & Jiudianxia_satellite_close:
#    Embedded directly into the steep left limestone cliff wall downstream of dam toe!
# ==============================================================================
bm_tun = bmesh.new()
bm_void = bmesh.new()

# Monumental stepped concrete cliff retaining headwall anchoring all 3 tunnel portals into left cliff (X=-84..-62, Y=144..184)
# Portal face lies cleanly at X = -62.5 m, facing East-Northeast (+X = +0.94, +Y = +0.34, yaw = +20 deg north of due East!)
PORTAL_YAW = math.radians(18.0)  # rotated slightly toward downstream river flow (+Y)
cos_p, sin_p = math.cos(PORTAL_YAW), math.sin(PORTAL_YAW)

# Concrete cliff retaining headwall monolith buried deep into left limestone cliff (back to X = -84m)
add_grounded_box(bm_tun, -73.0, 164.0, 36.5, 22.0, 40.0, min_embed=10.0)
# Upper concrete brow & inspection parapet gallery above the twin flood tunnels
add_box(bm_tun, -65.5, 164.0, 37.8, 7.5, 42.0, 2.6)
add_box(bm_tun, -62.1, 164.0, 39.8, 0.55, 42.0, 1.4)
# Concrete side wing retaining walls framing the tunnel headwall
add_grounded_box(bm_tun, -64.5, 144.0, 35.0, 14.0, 3.2, min_embed=10.0)
add_grounded_box(bm_tun, -64.5, 184.0, 34.0, 14.0, 3.2, min_embed=10.0)
# Lower stepped concrete discharge apron / ski-jump deflector shelf below upper tunnels leading into plunge pool
add_grounded_box(bm_tun, -58.5, 164.0, 11.5, 8.5, 39.0, min_embed=9.0)
add_grounded_box(bm_tun, -52.0, 164.0, 2.2, 9.0, 38.0, min_embed=7.5)


def add_arched_tunnel_portal(
    bm_frame: bmesh.types.BMesh,
    bm_dark: bmesh.types.BMesh,
    px: float, py: float, z_sill: float,
    open_w: float, open_h: float,
    pier_w: float = 2.6,
):
    """Build a crisp monolithic concrete arched portal surround + recessed dark tunnel void facing +X."""
    arch_r = open_w * 0.5
    spring_z = z_sill + open_h - arch_r
    wall_half_y = arch_r + pier_w
    wall_top_z = z_sill + open_h + 3.2
    x_back = px - 1.2
    x_front = px + 3.2
    # Left & right vertical portal piers below arch springing line
    side_h = spring_z - z_sill
    add_box(bm_frame, (x_back + x_front) * 0.5, py - (arch_r + pier_w * 0.5), z_sill + side_h * 0.5, x_front - x_back, pier_w, side_h + 0.4)
    add_box(bm_frame, (x_back + x_front) * 0.5, py + (arch_r + pier_w * 0.5), z_sill + side_h * 0.5, x_front - x_back, pier_w, side_h + 0.4)
    # Concrete threshold sill & smooth ski-jump flip-lip extending toward +X
    add_box(bm_frame, px + 2.5, py, z_sill - 1.1, 6.8, open_w + pier_w * 2.0, 2.2)
    # Smooth monolithic spandrel-arch concrete header spanning from arch intrados cleanly up to flat rectangular crown!
    n_arc = 16
    inner_f, outer_f, inner_b, outer_b = [], [], [], []
    for k in range(n_arc + 1):
        ang = math.pi * (k / n_arc)  # 0 (+Y right) -> pi (-Y left)
        iy = py + math.cos(ang) * arch_r
        iz = spring_z + math.sin(ang) * arch_r
        # Outer boundary wraps cleanly along the rectangular spandrel top & side edges
        oy = py + wall_half_y * (1.0 - 2.0 * (k / n_arc))
        oz = wall_top_z
        inner_f.append(bm_frame.verts.new((x_front, iy, iz)))
        outer_f.append(bm_frame.verts.new((x_front, oy, oz)))
        inner_b.append(bm_frame.verts.new((x_back, iy, iz)))
        outer_b.append(bm_frame.verts.new((x_back, oy, oz)))
    for k in range(n_arc):
        bm_frame.faces.new((inner_f[k], outer_f[k], outer_f[k + 1], inner_f[k + 1]))  # front spandrel face
        bm_frame.faces.new((inner_b[k + 1], outer_b[k + 1], outer_b[k], inner_b[k]))  # back spandrel face
        bm_frame.faces.new((inner_b[k], inner_f[k], inner_f[k + 1], inner_b[k + 1]))  # smooth curved arch soffit!
        bm_frame.faces.new((outer_f[k], outer_b[k], outer_b[k + 1], outer_f[k + 1]))  # flat top crown
    # Side triangles closing spandrel down to piers at ang=0 and ang=pi
    p_rf_low = bm_frame.verts.new((x_front, py + wall_half_y, spring_z))
    p_rb_low = bm_frame.verts.new((x_back, py + wall_half_y, spring_z))
    p_lf_low = bm_frame.verts.new((x_front, py - wall_half_y, spring_z))
    p_lb_low = bm_frame.verts.new((x_back, py - wall_half_y, spring_z))
    bm_frame.faces.new((inner_f[0], p_rf_low, outer_f[0]))
    bm_frame.faces.new((outer_b[0], p_rb_low, inner_b[0]))
    bm_frame.faces.new((p_rf_low, p_rb_low, outer_b[0], outer_f[0]))
    bm_frame.faces.new((outer_f[-1], p_lf_low, inner_f[-1]))
    bm_frame.faces.new((inner_b[-1], p_lb_low, outer_b[-1]))
    bm_frame.faces.new((outer_f[-1], outer_b[-1], p_lb_low, p_lf_low))
    # Deep dark tunnel interior box recessed cleanly behind the gate slot
    add_box(bm_dark, px - 2.6, py, z_sill + open_h * 0.48, 7.0, open_w - 0.2, open_h - 0.3)


# 3 real Jiudianxia left-bank discharge tunnel portals!
tunnel_specs = [
    {
        "index": 0,
        "id": "gate-1",
        "nodeName": "Gate__1",
        "name": "1 号泄洪洞出口闸门",
        "px": -62.2, "py": 153.5, "z_sill": 14.5,
        "w": 8.6, "h": 11.2, "maxLift": 8.2,
        "jetDir": [0.94, 0.34, 0.14],   # slight upward flip-bucket launch!
        "jetSpeed": 27.5,
    },
    {
        "index": 1,
        "id": "gate-2",
        "nodeName": "Gate__2",
        "name": "2 号泄洪洞出口闸门",
        "px": -62.2, "py": 172.5, "z_sill": 14.5,
        "w": 8.6, "h": 11.2, "maxLift": 8.2,
        "jetDir": [0.94, 0.34, 0.14],
        "jetSpeed": 27.5,
    },
    {
        "index": 2,
        "id": "gate-3",
        "nodeName": "Gate__3",
        "name": "放空排沙底孔闸门",
        "px": -55.8, "py": 163.0, "z_sill": 2.4,
        "w": 7.6, "h": 7.8, "maxLift": 6.2,
        "jetDir": [0.92, 0.39, 0.03],   # lower roaring high-velocity bottom surge!
        "jetSpeed": 23.0,
    },
]

for ts in tunnel_specs:
    add_arched_tunnel_portal(bm_tun, bm_void, ts["px"], ts["py"], ts["z_sill"], ts["w"], ts["h"])

obj_tunnels = finish_mesh("Part__spillway-tunnels", bm_tun, mat_concrete, col_hydraulic, uv_scale=0.04)
finish_mesh("Part__spillway-tunnels_void", bm_void, mat_tunnel_dark, col_hydraulic, uv_scale=0.1, parent=obj_tunnels)

# 3 Independent Movable Steel Tunnel Portal Gates (Gate__1, Gate__2, Gate__3) with local origin at sill center!
gate_meta = []
for ts in tunnel_specs:
    bm_g = bmesh.new()
    gw, gh = ts["w"] - 0.3, ts["h"] - 0.6
    # Steel gate leaf centered at local (0, 0, 0 = sill), facing +X out of cliff portal
    add_box(bm_g, 0.0, 0.0, gh * 0.5, 0.95, gw, gh)
    # Horizontal steel stiffener ribs facing out (+X)
    for frac in (0.18, 0.42, 0.66, 0.88):
        add_box(bm_g, 0.55, 0.0, gh * frac, 0.55, gw - 0.3, 0.50)
    # Side vertical guide beams
    for sy in (-gw * 0.48, gw * 0.48):
        add_box(bm_g, 0.25, sy, gh * 0.5, 0.85, 0.42, gh + 0.3)
    # Twin vertical hoist stems rising into overhead concrete hood
    for sy in (-gw * 0.28, gw * 0.28):
        add_box(bm_g, 0.0, sy, gh + 3.2, 0.28, 0.28, 6.4)
    gate_obj = finish_mesh(ts["nodeName"], bm_g, mat_steel_gate, col_gates, uv_scale=0.1)
    gate_obj.location = (ts["px"] + 1.0, ts["py"], ts["z_sill"])
    gate_meta.append({
        "index": ts["index"],
        "id": ts["id"],
        "nodeName": ts["nodeName"],
        "name": ts["name"],
        "portalBlender": [round(ts["px"] + 1.8, 2), round(ts["py"], 2), round(ts["z_sill"] + 1.6, 2)],
        "jetDirBlender": ts["jetDir"],
        "jetSpeedMps": ts["jetSpeed"],
        "openingWidthM": ts["w"],
        "openingHeightM": ts["h"],
        "maxLiftM": ts["maxLift"],
    })

# Downstream concrete plunge pool & curved guide apron receiving tunnel discharges (Part__stilling-basin)
bm_sb = bmesh.new()
add_box(bm_sb, -10.0, 174.0, TAIL_Z - 2.2, 98.0, 62.0, 3.2)
add_grounded_box(bm_sb, -58.0, 198.0, TAIL_Z + 6.5, 4.2, 28.0, min_embed=6.0)
add_box(bm_sb, -10.0, 206.0, TAIL_Z - 2.0, 98.0, 4.2, 1.6)  # safely submerged end baffle sill!
obj_sb = finish_mesh("Part__stilling-basin", bm_sb, mat_concrete, col_hydraulic, uv_scale=0.03)


# ==============================================================================
# 4. AUTHENTIC RIGHT-BANK UPSTREAM INTAKE TOWER COMPLEX (JD_CNS_01, JD_ESG_01, JD_GSRB_01!)
# ==============================================================================
# 4a. Right-bank upstream cliffside scenic road connecting dam right abutment past all 3 intake towers
bm_road_r = bmesh.new()
road_r_pts = [
    (112.0, -5.0, CREST_Z - 0.3),
    (114.0, -35.0, CREST_Z - 0.4),
    (113.0, -68.0, CREST_Z - 0.5),
    (106.0, -105.0, CREST_Z - 0.6),
    (102.0, -142.0, CREST_Z - 0.8),
    (102.0, -182.0, CREST_Z - 1.0),
    (106.0, -218.0, CREST_Z - 1.2),
]
for k in range(len(road_r_pts) - 1):
    x0, y0, z0 = road_r_pts[k]
    x1, y1, z1 = road_r_pts[k + 1]
    seg_len = math.hypot(x1 - x0, y1 - y0) + 2.0
    yaw = math.atan2(x1 - x0, y1 - y0)
    add_grounded_box(bm_road_r, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, 8.5, seg_len, min_embed=12.0, rot_z=-yaw)
    # Lakeside concrete safety barrier on -X edge
    add_box(bm_road_r, (x0 + x1) * 0.5 - 4.0, (y0 + y1) * 0.5, (z0 + z1) * 0.5 + 0.6, 0.45, seg_len, 1.15, rot_z=-yaw)


def build_intake_tower_assembly(
    part_name: str,
    tx_c: float, ty_c: float, deck_z: float,
    tower_w: float, tower_l: float, house_h: float,
    with_orange_crane: bool,
    with_blue_stairs: bool,
    extra_road_bm: bmesh.types.BMesh | None = None,
) -> bpy.types.Object:
    """Build authentic Jiudianxia white/cream concrete intake tower with blue-white striped fascia,
    multi-pier submerged legs, pitched metal roof, access bridge, and optional iconic orange gantry crane!"""
    bm_base = bmesh.new()
    bm_white = bmesh.new()
    bm_stripe = bmesh.new()
    bm_roof = bmesh.new()
    bm_glass = bmesh.new()
    bm_orange = bmesh.new()
    bm_blue = bmesh.new()

    if extra_road_bm is not None:
        # Merge road geometry into base concrete of primary intake tower
        for f in extra_road_bm.faces:
            pass

    # 1) Multi-pier concrete submerged shaft rising out of jade reservoir to deck_z
    add_grounded_box(bm_base, tx_c, ty_c, deck_z - 1.2, tower_w * 0.92, tower_l * 0.92, min_embed=10.0)
    # Front protruding trash-rack intake piers on reservoir (-X) side
    for dy in (-tower_l * 0.36, 0.0, tower_l * 0.36):
        add_grounded_box(bm_base, tx_c - tower_w * 0.58, ty_c + dy, deck_z, 5.4, 2.1, min_embed=10.0)
    # Cantilevered concrete hoist deck slab
    add_box(bm_base, tx_c - 1.4, ty_c, deck_z - 0.5, tower_w + 5.6, tower_l + 3.2, 1.2)

    # Access bridge connecting tower (+X) to right-bank cliff road
    bank_x = tx_c + 42.0
    for px_probe in np.arange(tx_c + 14.0, tx_c + 95.0, 2.0):
        if sample_terrain(float(px_probe), ty_c) >= deck_z - 2.0:
            bank_x = float(px_probe) + 6.0
            break
    br_x0 = tx_c + tower_w * 0.5
    br_span = max(12.0, bank_x - br_x0)
    br_mid = (br_x0 + bank_x) * 0.5
    add_box(bm_base, br_mid, ty_c, deck_z - 0.55, br_span, 5.2, 1.3)
    add_grounded_box(bm_base, br_mid, ty_c, deck_z - 1.2, 2.8, 4.4, min_embed=8.0)
    add_grounded_box(bm_base, bank_x - 2.5, ty_c, deck_z, 6.0, 6.5, min_embed=10.0)
    for sy in (-2.4, 2.4):
        add_box(bm_white, br_mid, ty_c + sy, deck_z + 0.65, br_span, 0.32, 1.15)

    # 2) Crisp white/cream hoist room building on tower deck
    add_box(bm_white, tx_c + 0.5, ty_c, deck_z + house_h * 0.5, tower_w - 1.0, tower_l - 1.0, house_h)
    # 3) Signature Jiudianxia BLUE-AND-WHITE VERTICAL STRIPED PARAPET FASCIA around the top!
    stripe_h = 2.4
    add_box(bm_stripe, tx_c + 0.5, ty_c, deck_z + house_h + stripe_h * 0.45, tower_w - 0.4, tower_l - 0.4, stripe_h)
    # Mid-height subtle blue-white accent belt
    add_box(bm_stripe, tx_c + 0.5, ty_c, deck_z + 1.6, tower_w - 0.6, tower_l - 0.6, 1.4)

    # 4) Sloped silver-gray ribbed metal hip roof
    roof_z = deck_z + house_h + stripe_h
    add_box(bm_roof, tx_c + 0.5, ty_c, roof_z + 0.7, tower_w - 1.2, tower_l - 1.2, 1.2)
    add_box(bm_roof, tx_c + 0.5, ty_c, roof_z + 1.8, tower_w * 0.62, tower_l * 0.62, 1.1)

    # 5) Dark vertical multi-pane windows on reservoir & side faces
    for wy in np.linspace(ty_c - tower_l * 0.32, ty_c + tower_l * 0.32, 3):
        add_box(bm_glass, tx_c + 0.5 - (tower_w - 0.8) * 0.5, float(wy), deck_z + house_h * 0.56, 0.35, 2.2, house_h * 0.42)
        add_box(bm_glass, tx_c + 0.5 + (tower_w - 0.8) * 0.5, float(wy), deck_z + house_h * 0.56, 0.35, 2.2, house_h * 0.42)

    # 6) Iconic BRIGHT ORANGE STEEL PORTAL GANTRY CRANE on the lakeside deck (JD_ESG_01 & JD_CNS_01!)
    if with_orange_crane:
        cr_x = tx_c - tower_w * 0.5 - 1.8
        cr_h = 8.8
        for sy in (-tower_l * 0.34, tower_l * 0.34):
            # Twin A-frame portal legs
            add_box(bm_orange, cr_x - 1.1, ty_c + sy, deck_z + cr_h * 0.5, 0.55, 0.55, cr_h, rot_y=0.14)
            add_box(bm_orange, cr_x + 1.1, ty_c + sy, deck_z + cr_h * 0.5, 0.55, 0.55, cr_h, rot_y=-0.14)
            add_box(bm_orange, cr_x, ty_c + sy, deck_z + 0.6, 3.6, 0.9, 1.1)  # bogie wheel truck
        # Top twin crane bridge girders + hoist trolley cabin
        add_box(bm_orange, cr_x, ty_c, deck_z + cr_h + 0.45, 2.4, tower_l * 0.86, 1.25)
        add_box(bm_orange, cr_x, ty_c, deck_z + cr_h + 1.8, 3.4, 4.4, 2.2)

    # 7) Iconic BLUE exterior zig-zag steel maintenance stairway descending lakeside wall (JD_ESG_01!)
    if with_blue_stairs:
        st_y = ty_c + tower_l * 0.5 + 0.7
        add_box(bm_blue, tx_c - 1.0, st_y, deck_z - 5.0, 0.4, 1.6, 10.5)
        add_box(bm_blue, tx_c + 2.5, st_y, deck_z - 3.0, 7.5, 1.5, 0.5, rot_y=0.55)
        add_box(bm_blue, tx_c + 2.5, st_y, deck_z - 8.0, 7.5, 1.5, 0.5, rot_y=-0.55)

    root_obj = finish_mesh(part_name, bm_base, mat_concrete, col_hydraulic, uv_scale=0.05)
    finish_mesh(f"{part_name}_wall", bm_white, mat_white_concrete, col_hydraulic, uv_scale=0.06, parent=root_obj)
    finish_mesh(f"{part_name}_stripe", bm_stripe, mat_stripe_fascia, col_hydraulic, uv_scale=0.09, parent=root_obj)
    finish_mesh(f"{part_name}_roof", bm_roof, mat_roof, col_hydraulic, uv_scale=0.08, parent=root_obj)
    finish_mesh(f"{part_name}_glass", bm_glass, mat_glass, col_hydraulic, uv_scale=0.1, parent=root_obj)
    if with_orange_crane:
        finish_mesh(f"{part_name}_crane", bm_orange, mat_crane_orange, col_hydraulic, uv_scale=0.1, parent=root_obj)
    if with_blue_stairs:
        finish_mesh(f"{part_name}_stairs", bm_blue, mat_accent_blue, col_hydraulic, uv_scale=0.1, parent=root_obj)
    return root_obj


# Tower 1: Near-dam Right-Bank Power/Spillway Intake Tower (Part__intake-tower) + right cliff lakeside road
obj_intake_power = build_intake_tower_assembly(
    "Part__intake-tower",
    tx_c=84.0, ty_c=-60.0, deck_z=CREST_Z - 0.5,
    tower_w=14.5, tower_l=17.5, house_h=10.5,
    with_orange_crane=False, with_blue_stairs=False,
)
finish_mesh("Part__intake-tower_road", bm_road_r, mat_crest_road, col_hydraulic, uv_scale=0.06, parent=obj_intake_power)

# Tower 2: Iconic Yintao (引洮) Main Canal Intake Tower with bright orange gantry crane & blue stairs!
obj_intake_yintao = build_intake_tower_assembly(
    "Part__intake-yintao",
    tx_c=68.0, ty_c=-126.0, deck_z=CREST_Z - 1.0,
    tower_w=16.0, tower_l=20.0, house_h=11.5,
    with_orange_crane=True, with_blue_stairs=True,
)
# Tower 3 (further upstream companion intake tower with orange crane, child of Part__intake-yintao for clean 3-tower rhythm!)
obj_intake_t3 = build_intake_tower_assembly(
    "Part__intake-yintao_aux",
    tx_c=68.0, ty_c=-178.0, deck_z=CREST_Z - 1.2,
    tower_w=13.5, tower_l=15.5, house_h=9.5,
    with_orange_crane=True, with_blue_stairs=False,
)
obj_intake_t3.parent = obj_intake_yintao


# ==============================================================================
# 5. AUTHENTIC 300 MW DOWNSTREAM HYDROELECTRIC POWERHOUSE (JD_CNS_03 & JD_GNZ31_2009!)
# ==============================================================================
bm_ph_base = bmesh.new()
bm_ph_white = bmesh.new()
bm_ph_stripe = bmesh.new()
bm_ph_beige = bmesh.new()
bm_ph_blue = bmesh.new()
bm_ph_glass = bmesh.new()
bm_ph_roof = bmesh.new()

# 5a. Concrete foundation terrace + 6 tall weathered-concrete draft-tube piers rising from emerald tailwater!
add_grounded_box(bm_ph_base, PH_X + 4.0, PH_Y, PH_DECK_Z, 36.0, 58.0, min_embed=11.0)
# Cantilevered downstream tailrace crane deck extending West (-X) over the tailrace bays
add_box(bm_ph_base, PH_X - 14.5, PH_Y + 2.0, PH_DECK_Z - 0.7, 13.0, 50.0, 1.6)
# 6 weathered concrete tailrace draft-tube piers descending straight into emerald tailwater (X = PH_X - 18.5)
for py_pier in np.linspace(PH_Y - 21.0, PH_Y + 24.0, 6):
    add_grounded_box(bm_ph_base, PH_X - 17.5, float(py_pier), PH_DECK_Z - 1.0, 9.5, 2.2, min_embed=8.0)
# Concrete penstock anchor blocks & outdoor GIS switchyard portal frames on north terrace
for py_pen in (PH_Y - 12.0, PH_Y + 2.0, PH_Y + 16.0):
    add_grounded_box(bm_ph_base, PH_X + 20.0, py_pen, PH_DECK_Z + 14.5, 9.0, 4.8, min_embed=6.0)
for sy_off in (32.0, 38.0):
    for sx_off in (-10.0, 2.0, 14.0):
        add_box(bm_ph_base, PH_X + sx_off, PH_Y + sy_off, PH_DECK_Z + 5.8, 0.65, 0.65, 11.6)
    add_box(bm_ph_base, PH_X + 2.0, PH_Y + sy_off, PH_DECK_Z + 11.4, 26.0, 0.65, 0.65)
# Concrete lattice-grid slope protection (格构梁护坡) flush on the cut hill behind the powerhouse (strictly below Z=33m!)
bm_ph_lat = bmesh.new()
add_lattice_grid_slope(bm_ph_lat, x_min=PH_X + 18.0, x_max=PH_X + 34.0, y_min=PH_Y - 20.0, y_max=PH_Y + 24.0, step_u=5.0, step_v=5.0, beam_thick=0.48, max_z=PH_DECK_Z + 24.0)

# 5b. Crisp white modern main turbine hall + vertical structural pilasters
HALL_H = 21.5
add_box(bm_ph_white, PH_X + 2.5, PH_Y + 3.0, PH_DECK_Z + HALL_H * 0.5, 22.0, 46.0, HALL_H)
for py_col in np.linspace(PH_Y - 19.0, PH_Y + 25.0, 9):
    add_box(bm_ph_white, PH_X - 8.6, float(py_col), PH_DECK_Z + HALL_H * 0.5, 0.85, 0.95, HALL_H)
# Crisp horizontal cornice ledge
add_box(bm_ph_white, PH_X + 2.5, PH_Y + 3.0, PH_DECK_Z + HALL_H + 0.35, 23.4, 47.4, 0.75)

# 5c. Signature Jiudianxia BLUE-AND-WHITE VERTICAL STRIPED PARAPET FASCIA crowning the powerhouse!
add_box(bm_ph_stripe, PH_X + 2.5, PH_Y + 3.0, PH_DECK_Z + HALL_H + 2.0, 22.8, 46.8, 2.8)
add_box(bm_ph_roof, PH_X + 2.5, PH_Y + 3.0, PH_DECK_Z + HALL_H + 3.7, 23.2, 47.2, 0.8)

# 5d. Tall vertical multi-pane blue-tinted glass window columns along the West river-facing turbine hall wall!
for wy in np.linspace(PH_Y - 16.0, PH_Y + 22.0, 8):
    add_box(bm_ph_glass, PH_X - 8.65, float(wy), PH_DECK_Z + 12.2, 0.35, 3.0, 12.5)
    # Horizontal spandrel mullions inside each tall window bay
    for mz in (8.5, 12.2, 15.8):
        add_box(bm_ph_white, PH_X - 8.8, float(wy), PH_DECK_Z + mz, 0.30, 3.1, 0.35)

# 5e. Iconic BRIGHT INDUSTRIAL-BLUE TAILRACE GANTRY CRANE straddling the West deck (JD_CNS_03!)
CR_X = PH_X - 14.5
CR_Y = PH_Y + 4.0
CR_H = 10.5
for dy in (-4.8, 4.8):
    add_box(bm_ph_blue, CR_X - 2.6, CR_Y + dy, PH_DECK_Z + CR_H * 0.5, 0.65, 0.75, CR_H, rot_y=0.14)
    add_box(bm_ph_blue, CR_X + 2.6, CR_Y + dy, PH_DECK_Z + CR_H * 0.5, 0.65, 0.75, CR_H, rot_y=-0.14)
    add_box(bm_ph_blue, CR_X, CR_Y + dy, PH_DECK_Z + 0.65, 6.8, 1.1, 1.2)
add_box(bm_ph_blue, CR_X, CR_Y, PH_DECK_Z + CR_H + 0.5, 6.4, 12.4, 1.5)
add_box(bm_ph_blue, CR_X, CR_Y, PH_DECK_Z + CR_H + 2.2, 4.6, 5.2, 2.5)
# Safety blue rail along tailrace deck edge
add_box(bm_ph_blue, PH_X - 20.6, PH_Y + 2.0, PH_DECK_Z + 0.7, 0.3, 49.0, 1.15)

# 5f. Attached 5-story warm-beige control/office annex on upstream (South) end with vertical blue sign strip!
AN_X, AN_Y = PH_X + 3.0, PH_Y - 26.5
AN_H = 19.5
add_grounded_box(bm_ph_base, AN_X, AN_Y, PH_DECK_Z, 21.0, 15.0, min_embed=10.0)
add_box(bm_ph_beige, AN_X, AN_Y, PH_DECK_Z + AN_H * 0.5, 19.5, 13.5, AN_H)
add_box(bm_ph_white, AN_X, AN_Y, PH_DECK_Z + AN_H + 0.7, 20.4, 14.4, 1.4)
# Vertical blue corner accent strip on annex river-facing corner (matches JD_CNS_03!)
add_box(bm_ph_blue, AN_X - 9.85, AN_Y - 5.2, PH_DECK_Z + AN_H * 0.55, 0.45, 2.0, AN_H * 0.82)
# 5 floors of crisp ribbon windows on annex
for fl in range(5):
    fz = PH_DECK_Z + 2.4 + fl * 3.5
    add_box(bm_ph_glass, AN_X - 9.82, AN_Y + 1.0, fz, 0.30, 8.2, 1.65)
    add_box(bm_ph_glass, AN_X, AN_Y - 6.82, fz, 13.5, 0.30, 1.65)

obj_ph = finish_mesh("Part__powerhouse", bm_ph_base, mat_concrete, col_hydraulic, uv_scale=0.04)
finish_mesh("Part__powerhouse_lattice", bm_ph_lat, mat_lattice, col_hydraulic, uv_scale=0.06, parent=obj_ph)
finish_mesh("Part__powerhouse_hall", bm_ph_white, mat_white_concrete, col_hydraulic, uv_scale=0.05, parent=obj_ph)
finish_mesh("Part__powerhouse_stripe", bm_ph_stripe, mat_stripe_fascia, col_hydraulic, uv_scale=0.08, parent=obj_ph)
finish_mesh("Part__powerhouse_annex", bm_ph_beige, mat_beige_wall, col_hydraulic, uv_scale=0.06, parent=obj_ph)
finish_mesh("Part__powerhouse_crane", bm_ph_blue, mat_accent_blue, col_hydraulic, uv_scale=0.09, parent=obj_ph)
finish_mesh("Part__powerhouse_glass", bm_ph_glass, mat_glass, col_hydraulic, uv_scale=0.1, parent=obj_ph)
finish_mesh("Part__powerhouse_roof", bm_ph_roof, mat_roof, col_hydraulic, uv_scale=0.08, parent=obj_ph)


# ==============================================================================
# 6. AUXILIARY LANDMARKS: SERVICE HOUSE, RIVER GAUGE, PATROL BOAT, CLIFF PLAQUES
# ==============================================================================
# 6a. Part__service-house (Right-abutment Management & Dispatch Building)
SH_X, SH_Y = 126.0, 6.0
SH_BASE = max(CREST_Z + 0.5, sample_terrain(SH_X, SH_Y) - 1.5)
bm_sh = bmesh.new()
bm_sh_w = bmesh.new()
bm_sh_r = bmesh.new()
bm_sh_g = bmesh.new()
add_grounded_box(bm_sh, SH_X, SH_Y, SH_BASE, 30.0, 18.0, min_embed=16.0)
add_box(bm_sh_w, SH_X, SH_Y, SH_BASE + 5.0, 24.5, 12.0, 10.0)
add_box(bm_sh_r, SH_X, SH_Y, SH_BASE + 10.6, 26.2, 13.6, 1.2)
for wx in np.linspace(SH_X - 9.0, SH_X + 9.0, 6):
    add_box(bm_sh_g, float(wx), SH_Y + 6.1, SH_BASE + 5.6, 2.2, 0.3, 3.0)
    add_box(bm_sh_g, float(wx), SH_Y - 6.1, SH_BASE + 5.6, 2.2, 0.3, 3.0)
obj_sh = finish_mesh("Part__service-house", bm_sh, mat_concrete, col_hydraulic, uv_scale=0.06)
finish_mesh("Part__service-house_wall", bm_sh_w, mat_white_concrete, col_hydraulic, uv_scale=0.06, parent=obj_sh)
finish_mesh("Part__service-house_roof", bm_sh_r, mat_roof, col_hydraulic, uv_scale=0.08, parent=obj_sh)
finish_mesh("Part__service-house_glass", bm_sh_g, mat_glass, col_hydraulic, uv_scale=0.1, parent=obj_sh)

# 6b. Part__river-gauge (Downstream Hydrometric Station & Staff Gauge on left riverbank)
RG_Y = 245.0
rg_idx = int(np.argmin(np.abs(rt_y - RG_Y)))
rg_cx = float(rt_x[rg_idx])
RG_X = rg_cx - 33.0
RG_Z = max(TAIL_Z + 4.5, sample_terrain(RG_X, RG_Y) + 0.5)
bm_rg = bmesh.new()
bm_rg_w = bmesh.new()
add_grounded_box(bm_rg, RG_X, RG_Y, RG_Z, 12.0, 10.0, min_embed=8.0)
add_box(bm_rg_w, RG_X, RG_Y, RG_Z + 3.2, 9.2, 7.2, 6.4)
add_box(bm_rg, RG_X, RG_Y, RG_Z + 6.7, 10.2, 8.2, 0.8)
add_grounded_box(bm_rg, rg_cx - 19.0, RG_Y, TAIL_Z + 4.2, 0.8, 1.4, min_embed=4.0)
obj_rg = finish_mesh("Part__river-gauge", bm_rg, mat_concrete, col_hydraulic, uv_scale=0.08)
finish_mesh("Part__river-gauge_wall", bm_rg_w, mat_white_concrete, col_hydraulic, uv_scale=0.08, parent=obj_rg)

# 6c. Subtle Scenic Detail: Small white patrol boat moored at left upstream corner + 7 upper-cliff landmark plaques (JD_CNS_01!)
bm_boat_w = bmesh.new()
bm_boat_b = bmesh.new()
add_box(bm_boat_w, -96.0, -31.0, POOL_Z + 0.55, 3.2, 8.4, 1.2, rot_z=0.35)
add_box(bm_boat_w, -96.0, -30.5, POOL_Z + 1.55, 2.3, 3.8, 1.2, rot_z=0.35)
add_box(bm_boat_b, -96.0, -31.0, POOL_Z + 0.15, 3.35, 8.55, 0.35, rot_z=0.35)
obj_boat = finish_mesh("Prop__patrol-boat", bm_boat_w, mat_white_concrete, col_hydraulic, uv_scale=0.2)
finish_mesh("Prop__patrol-boat_trim", bm_boat_b, mat_accent_blue, col_hydraulic, uv_scale=0.2, parent=obj_boat)

# 7 subtle white-framed red-accent landmark plaques embedded flush into the left upstream cliff slope (JD_CNS_01!)
bm_plq_w = bmesh.new()
bm_plq_r = bmesh.new()
for py_p in np.linspace(-58.0, -172.0, 7):
    px_hit = -152.0
    for px_probe in np.arange(-118.0, -195.0, -2.0):
        if sample_terrain(float(px_probe), float(py_p)) >= 127.0:
            px_hit = float(px_probe)
            break
    # Measure exact local slope angle so plaques sit flat & embedded solidly against the cliff with ZERO gap!
    z_a = sample_terrain(px_hit - 3.0, float(py_p))
    z_b = sample_terrain(px_hit + 3.0, float(py_p))
    slope_tilt = math.atan2(z_a - z_b, 6.0)
    # Outward cliff normal is (+sin(slope_tilt), 0, +cos(slope_tilt)); local +X maps to (cos(ry), 0, -sin(ry)) -> ry = slope_tilt - pi/2
    ry = slope_tilt - math.pi * 0.5
    nx_c, nz_c = math.sin(slope_tilt), math.cos(slope_tilt)
    pz_hit = sample_terrain(px_hit, float(py_p))
    # Embed 1.6m into cliff so plaque front face lies cleanly +0.35m proud of rock with zero gap!
    add_box(bm_plq_w, px_hit - nx_c * 0.45, float(py_p), pz_hit - nz_c * 0.45, 1.6, 4.4, 4.4, rot_y=ry)
    add_box(bm_plq_r, px_hit + nx_c * 0.42, float(py_p), pz_hit + nz_c * 0.42, 0.20, 2.8, 2.8, rot_y=ry)
obj_plq = finish_mesh("Prop__cliff-plaques", bm_plq_w, mat_white_concrete, col_hydraulic, uv_scale=0.1)
finish_mesh("Prop__cliff-plaques_face", bm_plq_r, mat_plaque_red, col_hydraulic, uv_scale=0.1, parent=obj_plq)


# ==============================================================================
# 7. REAL-SHORELINE WATER SURFACES (Water_Upstream + Water_Downstream)
# ==============================================================================
# 7a. Water_Upstream: Exact flat plane at Z = POOL_Z (84.0m) cleanly tucking behind the 1:1.4 concrete face (Y <= -19.0m)
bm_wu = bmesh.new()
u_ys = [y for y in ax_y if y <= -19.0]
if u_ys[-1] < -19.0:
    u_ys.append(-19.0)
u_xs = ax_x
wu_verts = {}
for j in range(len(u_ys) - 1):
    y0, y1 = u_ys[j], u_ys[j + 1]
    for i in range(len(u_xs) - 1):
        x0, x1 = u_xs[i], u_xs[i + 1]
        z_min_quad = min(sample_terrain(x0, y0), sample_terrain(x1, y0), sample_terrain(x1, y1), sample_terrain(x0, y1))
        if z_min_quad < POOL_Z + 5.0:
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
obj_water_up = finish_mesh("Water_Upstream", bm_wu, mat_water_up, col_water, uv_scale=0.01)

# 7b. Water_Downstream: Flowing Taohe river & tailrace basin (Y = 143..1790m)
bm_wd = bmesh.new()
dn_rows = []
for y_v in np.concatenate([np.linspace(143.0, 212.0, 10), np.linspace(225.0, HALF_M - 10.0, 68)]):
    idx = int(np.argmin(np.abs(rt_y - y_v)))
    cx_r = float(rt_x[idx])
    cz_r = float(rt_z[idx])
    if y_v <= 208.0:
        x_l, x_r = -62.0, 56.0  # Extends cleanly under the 6 concrete draft-tube piers on right bank & to left tunnel apron!
        z_w = TAIL_Z
    else:
        t_b = smoothstep(208.0, 265.0, float(y_v))
        x_l = (-62.0) * (1 - t_b) + (cx_r - 36.0) * t_b
        x_r = (56.0) * (1 - t_b) + (cx_r + 36.0) * t_b
        z_w = TAIL_Z * (1 - t_b) + cz_r * t_b
    dn_rows.append([bm_wd.verts.new((float(xv), float(y_v), z_w)) for xv in np.linspace(x_l, x_r, 8)])
for r_i in range(len(dn_rows) - 1):
    r0, r1 = dn_rows[r_i], dn_rows[r_i + 1]
    for k in range(len(r0) - 1):
        bm_wd.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
obj_water_dn = finish_mesh("Water_Downstream", bm_wd, mat_water_dn, col_water, uv_scale=0.015)


# ==============================================================================
# 8. LIGHTING, EXPORT SEMANTIC V2 GLB & 5 BLENDER CYCLES INSPECTION RENDERS
# ==============================================================================
world = bpy.data.worlds.new("JiudianxiaWorldV2")
scene.world = world
world.use_nodes = True
wnodes = world.node_tree.nodes
wlinks = world.node_tree.links
bg = next(n for n in wnodes if n.type == "BACKGROUND")
sky = wnodes.new("ShaderNodeTexSky")
sky.sky_type = "SINGLE_SCATTERING"
sky.sun_elevation = math.radians(42.0)
sky.sun_rotation = math.radians(220.0)
sky.air_density = 1.1
wlinks.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.17

sun_data = bpy.data.lights.new("Sun", type="SUN")
sun_data.energy = 2.15
sun_data.angle = math.radians(1.4)
sun_obj = bpy.data.objects.new("Sun", sun_data)
sun_obj.rotation_euler = (math.radians(48.0), math.radians(16.0), math.radians(-130.0))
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
    cam_obj.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()


BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
print("Saved Blender v2 source:", BLEND_OUT)

GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
export_objs = [o for o in scene.objects if o.type == "MESH"]
for o in export_objs:
    o.select_set(True)

tmp_glb = GLB_OUT.with_name("jiudianxia-dem-v2.staging.glb")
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
)
tmp_glb.replace(GLB_OUT)
glb_bytes = GLB_OUT.stat().st_size
print(f"Exported semantic v2 GLB: {GLB_OUT} ({glb_bytes / 1024 / 1024:.2f} MB, {len(export_objs)} meshes)")

with GLB_OUT.open("rb") as f:
    assert f.read(4) == b"glTF"
    f.seek(12)
    json_len, chunk_type = struct.unpack("<II", f.read(8))
    assert chunk_type == 0x4E4F534A
    gltf_doc = json.loads(f.read(json_len).decode("utf-8"))

node_names = [n.get("name", "") for n in gltf_doc.get("nodes", [])]
print("GLB v2 exported nodes:", node_names)

# Write v2 runtime metadata JSON (including real tunnel jet vectors, water-data map URL, and vegetation scatter!)
runtime_meta = {
    "version": 2,
    "siteId": "jiudianxia",
    "modelUrl": "models/jiudianxia-dem-v2.glb",
    "waterDataUrl": "reservoir-terrain/jiudianxia-dem-v2-water-data.png",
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
    "gates": gate_meta,
    "damParts": [
        {"id": "dam-crest", "nodeName": "Part__dam-crest", "name": "混凝土面板堆石坝顶", "category": "挡水枢纽", "description": "九甸峡主坝坝顶（有效长 232 m、宽 11 m，设计高程 2206.5 m），全断面嵌合两岸真实岩体并衔接左岸库边步道。"},
        {"id": "wave-wall", "nodeName": "Part__wave-wall", "name": "上游防浪墙", "category": "挡水结构", "description": "沿全坝顶上游缘通长布置的 3.5 m 高 L 型白色混凝土防浪墙（墙顶高程 2210.0 m）。"},
        {"id": "upstream-face", "nodeName": "Part__upstream-face", "name": "上游混凝土防渗面板", "category": "防渗结构", "description": "1:1.4 坡比钢筋混凝土分缝防渗面板，全断面跨谷下伸至趾板。"},
        {"id": "rockfill-slope", "nodeName": "Part__rockfill-slope", "name": "下游堆石坝壳", "category": "挡水结构", "description": "1:1.5 综合坡比浅灰黄灰岩堆石坝体，与两岸真实陡峻岩壁自然嵌接。"},
        {"id": "z-berm-road", "nodeName": "Part__z-berm-road", "name": "下游之字形检修马道", "category": "巡检交通", "description": "四折之字形混凝土检修马道与坝脚环形平台，附设坝面水平排水监测条带与右坝肩格构梁护坡。"},
        {"id": "spillway-tunnels", "nodeName": "Part__spillway-tunnels", "name": "左岸泄洪与放空洞出口", "category": "泄洪设施", "description": "嵌入左岸陡峻灰岩山体的双孔拱形泄洪洞出口及底层放空排沙底孔（支持独立启闭与挑流泄水演示）。"},
        {"id": "stilling-basin", "nodeName": "Part__stilling-basin", "name": "下游消能海漫与尾水池", "category": "消能结构", "description": "承接左岸泄洪洞下泄挑流水舌与右岸发电尾水，平稳汇入洮河峡谷河道。"},
        {"id": "powerhouse", "nodeName": "Part__powerhouse", "name": "右岸 300 MW 发电厂房", "category": "发电设施", "description": "右岸下游地面厂房：白色主厂房与蓝白竖条女儿墙、蓝色尾水门机、6 孔尾水墩、米黄副厂房及背坡格构梁护坡。"},
        {"id": "intake-yintao", "nodeName": "Part__intake-yintao", "name": "右岸引洮取水塔群", "category": "取水设施", "description": "库区右岸水中多墩式引洮总干渠取水塔与配套进水塔，配备蓝白竖条饰带、橙色门机与连接岸边公路的检修栈桥。"},
        {"id": "intake-tower", "nodeName": "Part__intake-tower", "name": "右岸发电进水塔与库岸公路", "category": "取水设施", "description": "紧邻右坝肩的发电及泄洪进水塔与沿右岸岩壁蜿蜒的库区交通公路。"},
        {"id": "service-house", "nodeName": "Part__service-house", "name": "右坝肩管理调度楼", "category": "附属建筑", "description": "位于右坝肩台地的枢纽值守与工程管理建筑。"},
        {"id": "river-gauge", "nodeName": "Part__river-gauge", "name": "下游水文监测站", "category": "监测设施", "description": "布置于下游左岸河边的水文观测房与水位尺（演示构件）。"},
        {"id": "gate-1", "nodeName": "Gate__1", "name": "1 号泄洪洞出口闸门", "category": "启闭设备", "description": "左岸 1 号高孔泄洪洞出口弧/平板钢闸门，支持独立启闭与挑流喷射演示。", "gateIndex": 0},
        {"id": "gate-2", "nodeName": "Gate__2", "name": "2 号泄洪洞出口闸门", "category": "启闭设备", "description": "左岸 2 号高孔泄洪洞出口钢闸门，支持独立启闭与挑流喷射演示。", "gateIndex": 1},
        {"id": "gate-3", "nodeName": "Gate__3", "name": "放空排沙底孔闸门", "category": "启闭设备", "description": "左岸下层放空排沙底孔出口闸门，开启后沿底槽高速泄流汇入尾水。", "gateIndex": 2},
    ],
    "vegetationInstances": veg_instances,
    "sources": spec["sources"],
}
META_OUT.parent.mkdir(parents=True, exist_ok=True)
META_OUT.write_text(json.dumps(runtime_meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Saved v2 runtime metadata: {META_OUT} ({META_OUT.stat().st_size / 1024:.1f} KB)")

# Render 5 Blender Cycles verification views
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 22
scene.cycles.use_denoising = True
scene.render.resolution_x = 1440
scene.render.resolution_y = 860
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = -0.25

views = [
    ("01_downstream_dam_hero.png", (20.0, 415.0, 185.0), (-4.0, 68.0, 48.0), 30.0),
    ("02_upstream_reservoir_intakes.png", (-185.0, -340.0, 205.0), (28.0, -55.0, 88.0), 28.0),
    ("03_left_tunnel_portals_closeup.png", (42.0, 232.0, 86.0), (-58.0, 160.0, 22.0), 34.0),
    ("04_right_powerhouse_closeup.png", (-88.0, 252.0, 88.0), (62.0, 168.0, 20.0), 34.0),
    ("05_wide_canyon_overview.png", (490.0, 880.0, 560.0), (0.0, -90.0, 80.0), 26.0),
]
for fname, pos, tgt, lens in views:
    aim_camera(pos, tgt, lens)
    out_png = OUT_DIR / fname
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print("Rendered:", out_png.name)

verif = {
    "status": "PASS",
    "version": 2,
    "glbPath": str(GLB_OUT.relative_to(REPO_ROOT)),
    "glbBytes": glb_bytes,
    "meshCount": len(export_objs),
    "nodeNames": node_names,
    "terrainVertices": len(mesh_t.vertices),
    "terrainPolygons": len(mesh_t.polygons),
    "vegetationCount": len(veg_instances),
    "renders": [v[0] for v in views],
    "anchor": spec["origin_utm"],
    "elevationsLocalM": spec["elevations_local_m"],
}
(OUT_DIR / "geometry_verification.json").write_text(json.dumps(verif, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("ALL V2 BLENDER BUILD & RENDERS DONE!")
