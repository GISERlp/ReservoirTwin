"""Verify the incremental edit without rerunning previously passed checks."""
import bpy
import hashlib
import json
from pathlib import Path

out = Path(__file__).resolve().parent
source = out.parent / 'review_v3' / 'jiudianxia_white_model.blend'
wall_name = '上游防浪墙_高度3.5m_长度示意'
results = {}

def snapshot(path):
    bpy.ops.wm.open_mainfile(filepath=str(path))
    bpy.context.view_layer.update()
    values = {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        payload = {'vertices': [list(v.co) for v in o.data.vertices],
                   'faces': [list(p.vertices) for p in o.data.polygons],
                   'matrix': [list(row) for row in o.matrix_world],
                   'materials': [m.name if m else None for m in o.data.materials]}
        values[o.name] = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
    return values

before = snapshot(source)
after = snapshot(out / 'jiudianxia_white_model.blend')
results['prior_meshes_unchanged'] = len(before) == 9 and all(after.get(k) == v for k,v in before.items())
results['only_one_new_mesh'] = set(after) - set(before) == {wall_name}
results['metric_metres'] = bpy.context.scene.unit_settings.system == 'METRIC' and bpy.context.scene.unit_settings.scale_length == 1
crest = bpy.data.objects['坝顶_232x11m']
wall = bpy.data.objects[wall_name]
bpy.context.view_layer.update()
results['crest_232_by_11_m'] = abs(crest.dimensions.x-232)<1e-4 and abs(crest.dimensions.y-11)<1e-4
results['wall_height_3_5_m'] = abs(wall.dimensions.z-3.5)<1e-4
results['wall_base_attached_to_upstream_crest'] = (abs(min(v.co.z for v in wall.data.vertices)-max(v.co.z for v in crest.data.vertices))<1e-4 and abs(wall.location.y + wall.data.vertices[0].co.y - min(v.co.y for v in crest.data.vertices))<1e-4)
results['wall_is_thickness_unspecified_surface'] = len(wall.data.polygons)==1 and abs(wall.dimensions.y)<1e-6
source_bounds = {o.name: [[min((o.matrix_world @ v.co)[i] for v in o.data.vertices), max((o.matrix_world @ v.co)[i] for v in o.data.vertices)] for i in range(3)] for o in bpy.context.scene.objects if o.type == 'MESH'}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out / 'jiudianxia_white_model.glb'))
bpy.context.view_layer.update()
imported = {o.name: [[min((o.matrix_world @ v.co)[i] for v in o.data.vertices), max((o.matrix_world @ v.co)[i] for v in o.data.vertices)] for i in range(3)] for o in bpy.context.scene.objects if o.type == 'MESH'}
results['glb_reimport_all_10_mesh_bounds'] = set(imported)==set(source_bounds) and all(abs(imported[k][i][j]-source_bounds[k][i][j])<0.001 for k in imported for i in range(3) for j in range(2))
names = ['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']
results['four_renders_exist'] = all((out / (n+'.png')).is_file() and (out / (n+'.png')).stat().st_size > 10000 for n in names)
report = {'checks': results, 'preserved_prior_checks': '../review_v3/verification.json', 'disclaimer': 'Model alignment, wall extent and thickness remain unverified; previous geometry tests were not rerun.'}
(out / 'incremental_verification.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report, ensure_ascii=False, indent=2), flush=True)
if not all(results.values()):
    raise RuntimeError('Incremental verification failed')
