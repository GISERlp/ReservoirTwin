"""Update only schematic dam markings and DSM-derived display surfaces."""
import bpy
import json
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
from dam_update import apply
from terrain_and_water import build_surfaces

scene_source = root.parent / 'optimization_20261202' / 'geometry' / 'jiudianxia_white_model.blend'
p = json.loads((root/'parameters.json').read_text(encoding='utf-8'))
terrain = json.loads((root/'terrain_grid.json').read_text(encoding='utf-8'))
bpy.ops.wm.open_mainfile(filepath=str(scene_source))
scene = bpy.context.scene
meta = apply(bpy, p)
scene['review_v5_notes'] = 'Bilinear DSM display samples; local valley and waterlines schematic, not georeferenced. Dam switchback markings hypothetical.'
scene['local_datum'] = 'EGM2008 DSM to engineering datum is NOT verified; 2202 local offset is only illustrative.'

surface_names = ['下游坝脚岸地_示意','DSM_30m_局部接岸平滑示意','左岸接岸_示意','右岸接岸_示意','上游库水_示意','下游河水_示意']
for name in surface_names:
    obj = bpy.data.objects.get(name)
    if obj is None: raise RuntimeError('Missing source object: '+name)
    bpy.data.objects.remove(obj, do_unlink=True)

def mesh(name, group, vertices, faces, mat):
    data = bpy.data.meshes.new(name+'_v5')
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    obj.data.materials.append(mat)
    return obj

# More intermediate cross-sections reduce abrupt illustrative bank facets.
p['left_bank_transition_fractions_schematic'] = [0,.125,.25,.375,.5,.625,.75,.875,1]
p['right_bank_transition_fractions_schematic'] = [0,.125,.25,.375,.5,.625,.75,.875,1]
groups = [bpy.data.collections[n] for n in ['01_Copernicus_DSM_and_local_transition','05_Left_and_right_abutments_schematic','06_Upstream_water_schematic','07_Downstream_water_schematic']]
build_surfaces(terrain,p,mesh,*groups,bpy.data.materials['地形白灰'],bpy.data.materials['示意水面'])
river_mat = bpy.data.materials.new('下游水面_颜色区分_示意')
river_mat.diffuse_color = (0.15,0.31,0.38,1)
river_mat.use_nodes = True
shader = next(n for n in river_mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
shader.inputs['Base Color'].default_value = river_mat.diffuse_color
shader.inputs['Roughness'].default_value = 0.78
bpy.data.objects['下游河水_示意'].data.materials.clear()
bpy.data.objects['下游河水_示意'].data.materials.append(river_mat)
scene['water_color_note'] = 'Upstream and downstream colors are illustrative, used to distinguish surfaces, not measured water quality.'

cam = bpy.data.objects['01_reservoir_overview']
cam.location = (300,-900,1150)
cam.rotation_euler = (Vector((0,-140,-10))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale = 1350
label = bpy.data.objects['01_reservoir_overview_label']
label.data.size = 1350*0.015
label.location = (-1350*0.46,1350*0.265,-5)
cam = bpy.data.objects['02_upstream_oblique']
cam.location = (0,-530,280)
cam.rotation_euler = (Vector((0,-10,-20))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale = 650
label = bpy.data.objects['02_upstream_oblique_label']
label.data.size = 650*0.015
label.location = (-650*0.46,650*0.265,-5)
cam = bpy.data.objects['03_downstream_toward_dam']
cam.location = (0,480,220)
cam.rotation_euler = (Vector((0,40,-43))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale = 650
label = bpy.data.objects['03_downstream_toward_dam_label']
label.data.size = 650*0.015
label.location = (-650*0.46,650*0.265,-5)
scene.camera = bpy.data.objects['01_reservoir_overview']
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'jiudianxia_white_model.blend'))
bpy.ops.object.select_all(action='DESELECT')
for obj in scene.objects:
    if obj.type == 'MESH': obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root/'jiudianxia_white_model.glb'), export_format='GLB',use_selection=True, export_cameras=False, export_lights=False,export_extras=True)
views = ['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']
for name in views:
    for candidate in views:
        bpy.data.objects[candidate+'_label'].hide_render = candidate != name
    scene.camera = bpy.data.objects[name]
    scene.render.filepath = str(root/(name+'.png'))
    bpy.ops.render.render(write_still=True)
print('BUILD_V5_DONE',json.dumps(meta,ensure_ascii=False),flush=True)
