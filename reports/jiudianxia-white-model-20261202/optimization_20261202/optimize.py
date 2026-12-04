"""Improve review framing and evidence metadata; leave all geometry untouched."""
import bpy
from mathutils import Vector
from pathlib import Path

out = Path(__file__).resolve().parent
source = out.parent / 'evidence_increment_20261202' / 'jiudianxia_white_model.blend'
bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.context.scene
scene['evidence_crest'] = '232 m long x 11 m wide; corroborated in delivery index I.'
scene['evidence_wave_wall'] = 'Upstream wall height 3.5 m; its length and thickness are not verified.'
scene['height_records'] = 'Design maximum 136.5 m; asset-assessment 133 m; neither is visible-face height.'
scene['water_and_datum'] = '2202 m is normal pool level, not real-time level or ellipsoidal elevation; all local vertical references are schematic.'
scene['scope'] = 'Jiudianxia local review asset; orientation and georeferencing unverified; no formal Cesium placement.'

# Alternative camera framing is an observation aid, not a source of geometry.
views = [
    ('01_reservoir_overview', (460,-1000,540), (0,-130,-20), 1250, 'RESERVOIR OVERVIEW  /  SCHEMATIC'),
    ('02_upstream_oblique', (65,-530,110), (0,-10,-25), 500, 'UPSTREAM  /  SCHEMATIC'),
    ('03_downstream_toward_dam', (0,450,220), (0,0,-35), 560, 'DOWNSTREAM  /  SCHEMATIC'),
    ('04_abutment_side', (290,40,310), (0,0,-35), 680, 'ABUTMENT  /  SCHEMATIC'),
]
caption_mat = bpy.data.materials.new('Review label white emission')
caption_mat.use_nodes = True
nodes = caption_mat.node_tree.nodes
nodes.clear()
emission = nodes.new('ShaderNodeEmission')
emission.inputs['Color'].default_value = (0.95, 0.95, 0.95, 1)
emission.inputs['Strength'].default_value = 1
output = nodes.new('ShaderNodeOutputMaterial')
caption_mat.node_tree.links.new(emission.outputs[0], output.inputs['Surface'])
for name, position, target, scale, caption in views:
    camera = bpy.data.objects[name]
    camera.location = position
    camera.rotation_euler = (Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.ortho_scale = scale
    label = bpy.data.objects[name + '_label']
    label.data.body = caption + '  /  ALIGNMENT UNVERIFIED'
    label.data.materials.clear()
    label.data.materials.append(caption_mat)
    label.data.size = scale * 0.015
    label.location = (-scale * 0.46, scale * 0.265, -5)
scene.camera = bpy.data.objects[views[0][0]]
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'jiudianxia_white_model.blend'))
bpy.ops.object.select_all(action='DESELECT')
for obj in scene.objects:
    if obj.type == 'MESH': obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out / 'jiudianxia_white_model.glb'), export_format='GLB',
                          use_selection=True, export_cameras=False, export_lights=False, export_extras=True)
for name, _, _, _, _ in views:
    for candidate, _, _, _, _ in views:
        bpy.data.objects[candidate + '_label'].hide_render = candidate != name
    scene.camera = bpy.data.objects[name]
    scene.render.filepath = str(out / (name + '.png'))
    bpy.ops.render.render(write_still=True)
print('OPTIMIZATION_DONE', flush=True)
