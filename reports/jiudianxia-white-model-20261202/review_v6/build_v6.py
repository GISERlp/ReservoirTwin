"""Build the V6 local review model from the last completed Blender scene."""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
from terrain_and_water import build_surfaces
from z_road import apply

p=json.loads((root/'parameters.json').read_text(encoding='utf-8'))
grid=json.loads((root/'terrain_grid.json').read_text(encoding='utf-8'))
bpy.ops.wm.open_mainfile(filepath=str(root.parent/'review_v5'/'jiudianxia_white_model.blend'))
scene=bpy.context.scene
spec=apply(bpy,p)
old_river=bpy.data.objects['下游河水_示意'].data.materials[0]
for name in ('下游坝脚岸地_示意','DSM_30m_局部接岸平滑示意','左岸接岸_示意','右岸接岸_示意','上游库水_示意','下游河水_示意'):
    bpy.data.objects.remove(bpy.data.objects[name],do_unlink=True)
groups=[bpy.data.collections[name] for name in ('01_Copernicus_DSM_and_local_transition','05_Left_and_right_abutments_schematic','06_Upstream_water_schematic','07_Downstream_water_schematic')]
def make_mesh(name,group,vertices,faces,mat):
    data=bpy.data.meshes.new(name+'_v6')
    data.from_pydata(vertices,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    group.objects.link(obj)
    data.materials.append(mat)
    return obj
for side in ('left','right'):
    p[side+'_bank_transition_fractions_schematic']=[i/8 for i in range(9)]
build_surfaces(grid,p,make_mesh,*groups,bpy.data.materials['地形白灰'],bpy.data.materials['示意水面'])
bpy.data.objects['下游河水_示意'].data.materials[0]=old_river
scene['review_v6']='Downstream Z road with three graded legs. Actual alignment, grade and turns are schematic. Bank and water levels are local review geometry.'
if 'review_v5_notes' in scene: del scene['review_v5_notes']
names=['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']
cam=bpy.data.objects[names[2]]
cam.location=(0,465,255)
cam.rotation_euler=(Vector((0,65,-48))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale=460
label=bpy.data.objects[names[2]+'_label']
label.data.size=cam.data.ortho_scale*.0135
label.data.body='DOWNSTREAM   /   Z-RAMP ALIGNMENT SCHEMATIC'
label.location=(-cam.data.ortho_scale*.46,cam.data.ortho_scale*.274,-5)
def camera(name):
    scene.camera=bpy.data.objects[name]
    for other in names:
        obj=bpy.data.objects[other+'_label']
        obj.hide_render=other!=name
        obj.hide_set(other!=name)
camera(names[2])
shell=bpy.data.objects['堆石坝壳_示意']
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=shell
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'jiudianxia_white_model.blend'))
for obj in scene.objects:
    if obj.type=='MESH': obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root/'jiudianxia_white_model.glb'),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_extras=True)
(root/'ramp_parameters.json').write_text(json.dumps(spec,indent=2),encoding='utf-8')
print('MODEL_SAVED',spec,flush=True)
for name in names:
    camera(name)
    scene.render.filepath=str(root/(name+'.png'))
    bpy.ops.render.render(write_still=True)
