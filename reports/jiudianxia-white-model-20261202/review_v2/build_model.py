import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
p = json.loads((root / 'parameters.json').read_text(encoding='utf-8'))
terrain = json.loads((root / 'terrain_grid.json').read_text(encoding='utf-8'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for collection in list(bpy.data.collections):
    if collection.name != bpy.context.scene.collection.name and collection.users == 0:
        bpy.data.collections.remove(collection)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
scene['reference'] = '示意白模；位置、方向和高程基准待复核'
scene['local_axes'] = 'X east, Y north, Z up; metres. Assumed upstream -Y.'
scene['local_origin'] = f"UTM48N {terrain['origin_easting']:.3f}, {terrain['origin_northing']:.3f}; Z=2202 m illustrative only"

def collection(name):
    item = bpy.data.collections.new(name)
    scene.collection.children.link(item)
    return item

def material(name, color):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = next((node for node in nodes if node.type == 'BSDF_PRINCIPLED'), None)
    if shader is None:
        shader = nodes.new('ShaderNodeBsdfPrincipled')
        output = next((node for node in nodes if node.type == 'OUTPUT_MATERIAL'), None) or nodes.new('ShaderNodeOutputMaterial')
        mat.node_tree.links.new(shader.outputs['BSDF'], output.inputs['Surface'])
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = 0.78
    return mat

ground_mat = material('地形白灰', (0.47, 0.49, 0.47))
rock_mat = material('堆石坡白模', (0.67, 0.67, 0.65))
concrete_mat = material('混凝土面板白模', (0.83, 0.84, 0.82))
water_mat = material('示意水面', (0.20, 0.42, 0.48))

def mesh(name, group, vertices, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    obj.data.materials.append(mat)
    return obj

terrain_group = collection('01_Copernicus_DSM_and_local_transition')
up_group = collection('02_Upstream_concrete_face')
down_group = collection('03_Downstream_rockfill')
crest_group = collection('04_Dam_crest')
bank_group = collection('05_Left_and_right_abutments_schematic')
reservoir_group = collection('06_Upstream_water_schematic')
river_group = collection('07_Downstream_water_schematic')
camera_group = collection('08_Cameras_and_light')

length = p['crest_length_m']
half = length / 2
top = p['local_crest_elevation_m']
height = p['visible_schematic_height_m']
bottom = top - height
half_width = p['crest_width_m'] / 2
up_toe = -half_width - height * p['upstream_slope_horizontal_per_vertical']
down_toe = half_width + height * p['downstream_slope_horizontal_per_vertical']
verts = [(-half, -half_width, top), (half, -half_width, top), (half, half_width, top), (-half, half_width, top),
         (-35, up_toe, bottom), (35, up_toe, bottom), (35, down_toe, bottom), (-35, down_toe, bottom)]
mesh('堆石坝壳_示意', down_group, verts, [(3,2,6,7)], rock_mat)
mesh('上游混凝土面板_示意', up_group, [verts[i] for i in (0,1,5,4)], [(0,1,2,3)], concrete_mat)
mesh('坝顶_232x11m', crest_group, [verts[i] for i in (0,1,2,3)], [(0,1,2,3)], concrete_mat)

from terrain_and_water import build_surfaces
build_surfaces(terrain, p, mesh, terrain_group, bank_group, reservoir_group, river_group, ground_mat, water_mat)

scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.render.resolution_x = 1600
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.world.color = (0.32, 0.32, 0.32)
light_data = bpy.data.lights.new('Sun', 'SUN')
light = bpy.data.objects.new('Sun', light_data)
camera_group.objects.link(light)
light.rotation_euler = (math.radians(28), math.radians(-25), math.radians(-30))
light_data.energy = 2.2

def camera(name, position, target, scale):
    data = bpy.data.cameras.new(name)
    obj = bpy.data.objects.new(name, data)
    camera_group.objects.link(obj)
    obj.location = position
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    data.type = 'ORTHO'
    data.ortho_scale = scale
    data.clip_end = 10000
    return obj

views = [
    ('01_reservoir_overview', (300,-900,850), (0,-140,0), 1350),
    ('02_upstream_oblique', (50,-410,270), (0,-15,-20), 680),
    ('03_downstream_toward_dam', (0,350,190), (0,0,-35), 620),
    ('04_abutment_side', (290,40,310), (0,0,-35), 680),
]
for name, pos, target, scale in views:
    camera(name, pos, target, scale)
scene.camera = bpy.data.objects[views[0][0]]
bpy.ops.export_scene.gltf(filepath=str(root / 'jiudianxia_white_model.glb'), export_format='GLB',
                          export_cameras=False, export_lights=False)
# A camera-attached label marks every view as an unverified local schematic.
for name, _, _, scale in views:
    cam = bpy.data.objects[name]
    data = bpy.data.curves.new(name + '_label', 'FONT')
    data.body = 'SCHEMATIC  /  ALIGNMENT UNVERIFIED'
    data.size = scale * 0.018
    label = bpy.data.objects.new(name + '_label', data)
    camera_group.objects.link(label)
    label.parent = cam
    label.location = (-scale * 0.46, scale * 0.265, -5)
    label.visible_shadow = False
    label.hide_render = name != views[0][0]
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'jiudianxia_white_model.blend'))
for name, _, _, _ in views:
    for candidate, _, _, _ in views:
        bpy.data.objects[candidate + '_label'].hide_render = candidate != name
    scene.camera = bpy.data.objects[name]
    scene.render.filepath = str(root / (name + '.png'))
    bpy.ops.render.render(write_still=True)
print('BUILD_DONE', flush=True)
