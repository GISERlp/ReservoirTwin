"""Reimport GLB and compare the full triangle geometry and material slots."""
import bpy
import json
from collections import Counter
from pathlib import Path
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
def triangles():
    result = {}
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH': continue
        obj.data.calc_loop_triangles()
        result[obj.name] = Counter((tuple(sorted(tuple(round(q,3) for q in (obj.matrix_world @ obj.data.vertices[i].co)) for i in t.vertices)), obj.data.materials[t.material_index].name) for t in obj.data.loop_triangles)
    return result
def tree(obj):
    obj.data.calc_loop_triangles()
    return BVHTree.FromPolygons([obj.matrix_world @ v.co for v in obj.data.vertices], [tuple(t.vertices) for t in obj.data.loop_triangles], all_triangles=True)

bpy.ops.wm.open_mainfile(filepath=str(root/'jiudianxia_white_model.blend'))
bpy.context.view_layer.update()
crest=bpy.data.objects['坝顶_232x11m']
wall=bpy.data.objects['上游防浪墙_高度3.5m_长度示意']
wall_bvh=tree(wall)
checks={'wall_no_bvh_intersections':all(not wall_bvh.overlap(tree(o)) for o in bpy.context.scene.objects if o.type=='MESH' and o!=wall),
        'metric_and_corroborated_dimensions':bpy.context.scene.unit_settings.system=='METRIC' and bpy.context.scene.unit_settings.scale_length==1 and abs(crest.dimensions.x-232)<1e-4 and abs(crest.dimensions.y-11)<1e-4 and abs(wall.dimensions.z-3.5)<1e-4,
        'water_color_distinguishes_surfaces':bpy.data.objects['上游库水_示意'].data.materials[0].name != bpy.data.objects['下游河水_示意'].data.materials[0].name}
expected=triangles()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'jiudianxia_white_model.glb'))
bpy.context.view_layer.update()
actual=triangles()
checks['glb_triangle_geometry_and_materials']=expected==actual
checks['wall_material_double_sided']=not bpy.data.materials['混凝土面板白模'].use_backface_culling
result={'checks':checks,'triangles_source':{k:sum(v.values()) for k,v in expected.items()},'triangles_imported':{k:sum(v.values()) for k,v in actual.items()},'limitation':'Digital model consistency only; actual datum, site alignment, bed and foundations unverified.'}
(root/'export_verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False,indent=2),flush=True)
if not all(checks.values()): raise RuntimeError('Export verification failed')
