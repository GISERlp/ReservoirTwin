"""Refine the existing local material study. All appearance scales are illustrative."""
from pathlib import Path
from collections import defaultdict
import hashlib
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(out.parent/'material_study'/'jiudianxia_material.blend'))
def geometry():
    digest = hashlib.sha256()
    for obj in sorted((o for o in bpy.context.scene.objects if o.type=='MESH'),key=lambda o:o.name):
        for v in obj.data.vertices: digest.update(bytes(v.co))
        for p in obj.data.polygons: digest.update(str(tuple(p.vertices)).encode())
    return digest.hexdigest()
original = geometry()
banks = [o for o in bpy.context.scene.objects if o.type=='MESH' and ('DSM' in o.name or '接岸' in o.name)]
normals = defaultdict(lambda: Vector((0,0,0)))
def key(v): return tuple(round(x,4) for x in v.co)
for o in banks:
    assert o.matrix_world.is_identity
    for face in o.data.polygons:
        for i in face.vertices:
            normals[key(o.data.vertices[i])] += face.area*face.normal
for o in banks:
    mesh=o.data
    for face in mesh.polygons: face.use_smooth=True
    mesh.normals_split_custom_set([normals[key(mesh.vertices[l.vertex_index])].normalized() for l in mesh.loops])
bank=banks[0].data.materials[0]
nodes=bank.node_tree.nodes
bank.node_tree.links.new(next(n for n in nodes if n.type=='NEW_GEOMETRY').outputs['Normal'],
                         next(n for n in nodes if n.type=='SEPXYZ').inputs[0])
rock=bpy.data.materials['下游堆石']
nodes=rock.node_tree.nodes
tones=next(n for n in nodes if n.type=='VALTORGB').color_ramp.elements
for e,c in zip(tones,[(.16,.145,.12),(.23,.21,.18),(.31,.29,.25)]):
    e.color=(*c,1)
grain=nodes.new('ShaderNodeTexVoronoi')
grain.feature='DISTANCE_TO_EDGE'
grain.inputs['Scale'].default_value=2.6
links=rock.node_tree.links
links.new(next(n for n in nodes if n.type=='NEW_GEOMETRY').outputs['Position'],grain.inputs['Vector'])
bump=next(n for n in nodes if n.type=='BUMP')
links.new(grain.outputs['Distance'],bump.inputs['Height'])
bump.inputs['Strength'].default_value=.25
bump.inputs['Distance'].default_value=.10
dest=out/'jiudianxia_material_refined.blend'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest))
bpy.ops.wm.open_mainfile(filepath=str(dest))
assert geometry()==original
scene=bpy.context.scene
views=['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']
for view in views:
    scene.camera=bpy.data.objects[view]
    for name in views:
        label=bpy.data.objects[name+'_label']
        label.hide_render=name!=view
        label.hide_set(name!=view)
    scene.render.filepath=str(out/(view+'.png'))
    bpy.ops.render.render(write_still=True)
print('GEOMETRY VERIFIED',original)
