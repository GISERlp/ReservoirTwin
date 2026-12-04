"""Verify unchanged surrounding meshes and actual exported triangle/material data."""
import bpy
import hashlib
import json
from collections import Counter
from pathlib import Path
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
down = '堆石坝壳_示意'
wall_name = '上游防浪墙_高度3.5m_长度示意'

def snapshot():
    result = {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        raw = {'v': [list(v.co) for v in o.data.vertices], 'p': [list(p.vertices) for p in o.data.polygons],
               'm': [list(row) for row in o.matrix_world], 'materials': [m.name for m in o.data.materials]}
        result[o.name] = hashlib.sha256(json.dumps(raw,sort_keys=True).encode()).hexdigest()
    return result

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

bpy.ops.wm.open_mainfile(filepath=str(root.parent / 'jiudianxia_white_model.blend'))
bpy.context.view_layer.update()
before = snapshot()
bpy.ops.wm.open_mainfile(filepath=str(root / 'jiudianxia_white_model.blend'))
bpy.context.view_layer.update()
after = snapshot()
checks = {'only_downstream_mesh_changed': set(before)==set(after) and before[down]!=after[down] and all(after[k]==v for k,v in before.items() if k!=down)}
crest = bpy.data.objects['坝顶_232x11m']
wall = bpy.data.objects[wall_name]
checks['metric_and_evidence_dimensions'] = bpy.context.scene.unit_settings.system=='METRIC' and bpy.context.scene.unit_settings.scale_length==1 and abs(crest.dimensions.x-232)<1e-4 and abs(crest.dimensions.y-11)<1e-4 and abs(wall.dimensions.z-3.5)<1e-4
walltree = tree(wall)
checks['wall_no_bvh_intersections'] = all(not walltree.overlap(tree(o)) for o in bpy.context.scene.objects if o.type=='MESH' and o!=wall)
expected = triangles()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / 'jiudianxia_white_model.glb'))
bpy.context.view_layer.update()
actual = triangles()
checks['glb_triangle_positions_and_materials'] = expected==actual
checks['wall_material_double_sided'] = not bpy.data.materials['混凝土面板白模'].use_backface_culling
views = ['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']
checks['four_renders_exist'] = all((root / (v+'.png')).is_file() and (root / (v+'.png')).stat().st_size > 10000 for v in views)
(root / 'verification_final.json').write_text(json.dumps({'checks':checks,'triangle_counts':{k:sum(v.values()) for k,v in actual.items()},'details':'See geometry_checks.json for surface, contact, water and terrain comparisons. Road connector is a schematic material marking, not a verified built surface.'},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(checks,ensure_ascii=False,indent=2), flush=True)
if not all(checks.values()): raise RuntimeError('Final verification failed')
