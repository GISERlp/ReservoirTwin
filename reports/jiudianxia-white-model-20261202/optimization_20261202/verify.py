"""Reopen both scenes and the GLB; check unchanged meshes and visible triangles."""
import bpy
import json
import hashlib
from collections import Counter
from pathlib import Path
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
source = root.parent / 'evidence_increment_20261202' / 'jiudianxia_white_model.blend'
checks = {}

def mesh_snapshots():
    result = {}
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH': continue
        payload = {'vertices': [list(v.co) for v in obj.data.vertices],
                   'faces': [list(p.vertices) for p in obj.data.polygons],
                   'matrix': [list(row) for row in obj.matrix_world],
                   'materials': [m.name if m else None for m in obj.data.materials]}
        result[obj.name] = hashlib.sha256(json.dumps(payload,sort_keys=True).encode()).hexdigest()
    return result

def triangles():
    result = {}
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH': continue
        obj.data.calc_loop_triangles()
        counts = Counter()
        for tri in obj.data.loop_triangles:
            vertices = tuple(sorted(tuple(round(q, 3) for q in (obj.matrix_world @ obj.data.vertices[v].co)) for v in tri.vertices))
            mat = obj.data.materials[tri.material_index]
            counts[(vertices, mat.name if mat else None)] += 1
        result[obj.name] = counts
    return result

def bvh(obj):
    obj.data.calc_loop_triangles()
    verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    return BVHTree.FromPolygons(verts, [tuple(t.vertices) for t in obj.data.loop_triangles], all_triangles=True)

bpy.ops.wm.open_mainfile(filepath=str(source))
bpy.context.view_layer.update()
prior = mesh_snapshots()
bpy.ops.wm.open_mainfile(filepath=str(root / 'jiudianxia_white_model.blend'))
bpy.context.view_layer.update()
checks['all_10_meshes_unchanged'] = len(prior) == 10 and prior == mesh_snapshots()
checks['metric_units'] = bpy.context.scene.unit_settings.system == 'METRIC' and bpy.context.scene.unit_settings.scale_length == 1
crest = bpy.data.objects['坝顶_232x11m']
wall = bpy.data.objects['上游防浪墙_高度3.5m_长度示意']
checks['evidence_dimensions'] = abs(crest.dimensions.x-232)<0.0001 and abs(crest.dimensions.y-11)<0.0001 and abs(wall.dimensions.z-3.5)<0.0001
walltree = bvh(wall)
overlaps = {o.name: len(walltree.overlap(bvh(o))) for o in bpy.context.scene.objects if o.type == 'MESH' and o != wall}
checks['wall_bvh_no_penetrations'] = not any(overlaps.values())
expected = triangles()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / 'jiudianxia_white_model.glb'))
bpy.context.view_layer.update()
actual = triangles()
checks['glb_triangles_and_materials_match'] = expected == actual
checks['wall_material_double_sided'] = not bpy.data.materials['混凝土面板白模'].use_backface_culling
views = ['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']
checks['four_pngs_exist'] = all((root / (v+'.png')).is_file() and (root / (v+'.png')).stat().st_size > 10000 for v in views)
report = {'checks': checks, 'wall_bvh_overlap_triangle_pairs': overlaps,
          'glb_triangles_source': {k: sum(v.values()) for k,v in expected.items()},
          'glb_triangles_imported': {k: sum(v.values()) for k,v in actual.items()},
          'limits': 'Numerical comparison checks model data, not accuracy against the site. Zero-thickness wall extent and all alignment remain schematic.'}
(root / 'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2), encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2), flush=True)
if not all(checks.values()): raise RuntimeError('Verification failed')
