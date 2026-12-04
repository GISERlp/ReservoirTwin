"""Apply only the newly corroborated wave-wall height to the existing v3 scene."""
import bpy
from pathlib import Path

out = Path(__file__).resolve().parent
source = out.parent / 'review_v3' / 'jiudianxia_white_model.blend'
bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.context.scene
crest = bpy.data.objects['坝顶_232x11m']
bpy.context.view_layer.update()
assert abs(crest.dimensions.x - 232) < 1e-4 and abs(crest.dimensions.y - 11) < 1e-4
assert not any('防浪墙' in obj.name for obj in bpy.data.objects)

# Only height and upstream location are supported. Extent is illustrative;
# a single surface avoids implying a measured wall thickness or details.
z = max((crest.matrix_world @ v.co).z for v in crest.data.vertices)
y = min((crest.matrix_world @ v.co).y for v in crest.data.vertices)
x0 = min((crest.matrix_world @ v.co).x for v in crest.data.vertices)
x1 = max((crest.matrix_world @ v.co).x for v in crest.data.vertices)
mesh = bpy.data.meshes.new('防浪墙_无厚度示意面')
mesh.from_pydata([(x0,y,z), (x1,y,z), (x1,y,z+3.5), (x0,y,z+3.5)], [], [(0,1,2,3)])
mesh.update()
wall = bpy.data.objects.new('上游防浪墙_高度3.5m_长度示意', mesh)
group = bpy.data.collections.new('09_上游防浪墙_示意')
scene.collection.children.link(group)
group.objects.link(wall)
wall.data.materials.append(bpy.data.materials['混凝土面板白模'])
wall['height_m_corroborated'] = 3.5
wall['extent'] = 'Full crest extent illustrative; actual endpoints and thickness not verified.'
wall['reference'] = 'Delivery index section I: upstream wave wall height 3.5 m.'

bpy.ops.wm.save_as_mainfile(filepath=str(out / 'jiudianxia_white_model.blend'))
bpy.ops.object.select_all(action='DESELECT')
for obj in scene.objects:
    if obj.type == 'MESH':
        obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out / 'jiudianxia_white_model.glb'), export_format='GLB',
                          use_selection=True, export_cameras=False, export_lights=False, export_extras=True)
views = ['01_reservoir_overview', '02_upstream_oblique', '03_downstream_toward_dam', '04_abutment_side']
for name in views:
    for candidate in views:
        bpy.data.objects[candidate + '_label'].hide_render = candidate != name
    scene.camera = bpy.data.objects[name]
    scene.render.filepath = str(out / (name + '.png'))
    bpy.ops.render.render(write_still=True)
print('EVIDENCE_INCREMENT_DONE', flush=True)
