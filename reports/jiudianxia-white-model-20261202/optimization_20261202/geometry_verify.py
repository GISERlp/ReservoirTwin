"""Independently reopen the delivered .blend and import the delivered GLB."""
import bpy
import json
from pathlib import Path

out=Path(__file__).resolve().parent/'geometry'
report=out/'independent_check.json'
if report.exists(): raise FileExistsError(report)
bpy.ops.wm.open_mainfile(filepath=str(out/'jiudianxia_white_model.blend'))
bpy.context.view_layer.update()
scene=bpy.context.scene
wall=bpy.data.objects['上游防浪墙_高度3.5m_长度示意']
crest=bpy.data.objects['坝顶_232x11m']
slope=bpy.data.objects['堆石坝壳_示意']
def bounds(o):
    p=[o.matrix_world @ v.co for v in o.data.vertices]
    return [[min(q[i] for q in p),max(q[i] for q in p)] for i in range(3)]
objects={o.name:bounds(o) for o in scene.objects if o.type=='MESH'}
mid_sections=[p for p in slope.data.polygons if p.material_index==1 and min(slope.data.vertices[i].co.y for i in p.vertices)>58.77 and max(slope.data.vertices[i].co.y for i in p.vertices)<108.32]
r={
 'blend_reopened':True,
 'metric':scene.unit_settings.system=='METRIC' and scene.unit_settings.scale_length==1,
 'crest_232_by_11_m':abs(crest.dimensions.x-232)<0.001 and abs(crest.dimensions.y-11)<0.001,
 'upstream_wall_height_3_5_m':abs(wall.dimensions.z-3.5)<0.001,
 'schematic_connector_marking_present':len(mid_sections)>0,
 'connector_scope':'示意材质标识，非实际工程道路，位置与结构未核',
}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out/'jiudianxia_white_model.glb'))
bpy.context.view_layer.update()
imported={o.name:bounds(o) for o in bpy.context.scene.objects if o.type=='MESH'}
r['glb_mesh_names_match']=set(imported)==set(objects)
r['glb_max_bounds_difference_m']=max(abs(imported[n][i][j]-objects[n][i][j]) for n in imported for i in range(3) for j in range(2)) if r['glb_mesh_names_match'] else None
r['glb_materials_match']=len(bpy.data.objects['堆石坝壳_示意'].data.materials)==2
report.write_text(json.dumps(r,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(r,ensure_ascii=True),flush=True)
assert all(r[k] for k in ['metric','crest_232_by_11_m','upstream_wall_height_3_5_m','schematic_connector_marking_present','glb_mesh_names_match','glb_materials_match']) and r['glb_max_bounds_difference_m']<0.001
