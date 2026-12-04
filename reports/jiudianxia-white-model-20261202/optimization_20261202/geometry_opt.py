"""Subdivide the existing downstream surface and mark a schematic switchback.

The actual connector alignment, stationing, grade and junctions are not known.
The 8 m existing horizontal berms remain as-is; a projected 8 m strip across
the slope only visualizes a hypothetical connection, not a real road platform.
No image-derived measurements are used. Outputs are isolated and never replaced.
"""
import bpy
import json
import math
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
out = root / 'geometry'
if out.exists() and any(out.iterdir()):
    raise FileExistsError(f'Refusing to replace existing geometry output: {out}')
out.mkdir(exist_ok=True)
source = root / 'jiudianxia_white_model.blend'
bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.context.scene
obj = bpy.data.objects['堆石坝壳_示意']
bpy.context.view_layer.update()
assert obj.matrix_world.is_identity
old_mesh = obj.data
old_mesh.calc_loop_triangles()
original_vertices = [v.co.copy() for v in old_mesh.vertices]
original_triangles = [tuple(t.vertices) for t in old_mesh.loop_triangles]
old_bvh = BVHTree.FromPolygons(original_vertices, original_triangles, all_triangles=True)
old_faces = [(list(p.vertices), p.material_index) for p in old_mesh.polygons]
assert len(old_faces) == 5 and len(old_mesh.materials) >= 2

# The two horizontal 8m berms span sections 1 and 3. Connect at invented,
# interior locations on section 2. The 8m refers only to projected strip width,
# and this marking does not add a physical road or claim actual switchbacks.
middle = [original_vertices[i] for i in old_faces[2][0]]
y0, y1 = min(v.y for v in middle), max(v.y for v in middle)
up = [v for v in middle if abs(v.y-y0)<1e-4]
down = [v for v in middle if abs(v.y-y1)<1e-4]
x0 = max(v.x for v in up)*0.65
x1 = min(v.x for v in down)*0.65
k = (x1-x0)/(y1-y0)
half_band_x = 4.0*math.sqrt(1+k*k)

def f(p):
    return p.x - (x0 + k*(p.y-y0))

def clip(points, threshold, greater):
    result = []
    for a,b in zip(points, points[1:]+points[:1]):
        da,db = f(a)-threshold,f(b)-threshold
        ina,inb = (da >= -1e-9,db >= -1e-9) if greater else (da <= 1e-9,db <= 1e-9)
        if ina: result.append(a)
        if ina != inb:
            result.append(a.lerp(b, da/(da-db)))
    return result

verts, faces, face_materials, keys = [], [], [], {}
def vertex_index(v):
    key = tuple(round(c, 6) for c in v)
    if key not in keys:
        keys[key] = len(verts)
        verts.append(tuple(v))
    return keys[key]

for index,(indices, original_material) in enumerate(old_faces):
    points = [original_vertices[i] for i in indices]
    pieces = [clip(points,-half_band_x,False),
              clip(clip(points,-half_band_x,True),half_band_x,False),
              clip(points,half_band_x,True)]
    for part,p in enumerate(pieces):
        if len(p) < 3: continue
        ids = [vertex_index(v) for v in p]
        if len(set(ids)) < 3: continue
        faces.append(ids)
        face_materials.append(1 if index == 2 and part == 1 else original_material)

mesh = bpy.data.meshes.new('下游坝坡_切分示意折返')
mesh.from_pydata(verts, [], faces)
mesh.update()
for mat in old_mesh.materials: mesh.materials.append(mat)
for poly,mat in zip(mesh.polygons,face_materials): poly.material_index=mat
obj.data = mesh
obj['switchback_connector'] = 'Schematic surface marking only; alignment, grade and junctions not verified.'
obj['connector_projected_width_m_schematic'] = 8.0
obj['berm_width_m_corroborated'] = 8.0
obj['overall_slope_schematic'] = '1:1.5; crest and toe boundary unchanged.'
bpy.context.view_layer.update()

def tree(o):
    m=o.data; m.calc_loop_triangles()
    return BVHTree.FromPolygons([o.matrix_world @ v.co for v in m.vertices],
        [tuple(t.vertices) for t in m.loop_triangles], all_triangles=True)
new_bvh=tree(obj)
def dist(tree, point):
    hit=tree.find_nearest(point)
    return hit[3] if hit[0] is not None else float('inf')

# Every new vertex and triangle centroid lies on the original surface; every
# original vertex and face centroid lies on the new surface. In addition the
# subdivision is constructed entirely by linear clipping of original faces.
new_points=[v.co.copy() for v in mesh.vertices]+[p.center.copy() for p in mesh.polygons]
old_points=original_vertices+[sum((original_vertices[i] for i in idx),Vector())/len(idx) for idx,_ in old_faces]
new_gap=max(dist(old_bvh,p) for p in new_points)
old_gap=max(dist(new_bvh,p) for p in old_points)
overlaps={}
for name in ['DSM_30m_局部接岸平滑示意','上游库水_示意','下游河水_示意']:
    overlaps[name] = len(new_bvh.overlap(tree(bpy.data.objects[name])))
contacts={}
for name in ['左岸接岸_示意','右岸接岸_示意']:
    raw=json.loads(bpy.data.objects[name]['contact_points_json'])
    samples=[]
    for a,b in zip(raw,raw[1:]):
        if a[1]<5.5-0.001 or b[1]>163.0+0.001: continue
        a,b=Vector(a),Vector(b)
        for i in range(11): samples.append(a.lerp(b,i/10))
    contacts[name]={'samples':len(samples),'maximum_gap_m':max(dist(new_bvh,p) for p in samples)}

result={
 'note':'The new connector is only a hypothetical planar surface marking; width in plan is illustrative, not verified as actual road width.',
 'source_blend':str(source), 'new_vertices_max_distance_to_original_m':new_gap,
 'original_points_max_distance_to_new_m':old_gap, 'dam_ground_and_water_bvh_overlaps':overlaps,
 'downstream_abutment_gaps':contacts,
 'preserved_crest_to_toe_run_m':163.0-5.5, 'preserved_schematic_height_m':105,
 'existing_horizontal_berm_widths_m':[8.0,8.0],
 'connector_plan_width_m_schematic':8.0,
 'surface_equivalence_tolerance_m':0.001,
 'previous_full_verification':str(root/'verification.json'),
 'real_road_location_grade_and_connectivity':'NOT_VERIFIED',
}
print(json.dumps(result,ensure_ascii=True,indent=2),flush=True)
assert new_gap<0.001 and old_gap<0.001 and all(v==0 for v in overlaps.values())
assert all(v['samples'] and v['maximum_gap_m']<0.03 for v in contacts.values())
(out/'geometry_checks.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'jiudianxia_white_model.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:
    if o.type=='MESH': o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'jiudianxia_white_model.glb'),export_format='GLB',
                          use_selection=True,export_cameras=False,export_lights=False,export_extras=True)
views=['01_reservoir_overview','02_upstream_oblique','03_downstream_toward_dam','04_abutment_side']
for name in views:
    for candidate in views:
        label=bpy.data.objects.get(candidate+'_label')
        if label: label.hide_render = candidate != name
    scene.camera=bpy.data.objects[name]
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
def bounds(o):
    points=[o.matrix_world @ v.co for v in o.data.vertices]
    return [[min(p[i] for p in points),max(p[i] for p in points)] for i in range(3)]
expected={o.name:bounds(o) for o in scene.objects if o.type=='MESH'}
expected_materials=len(obj.data.materials)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out/'jiudianxia_white_model.glb'))
bpy.context.view_layer.update()
actual={o.name:bounds(o) for o in bpy.context.scene.objects if o.type=='MESH'}
maxdelta=max(abs(actual[n][i][j]-expected[n][i][j]) for n in expected for i in range(3) for j in range(2)) if set(actual)==set(expected) else None
result['glb_reimport_meshes']=len(actual)
result['glb_mesh_names_match']=set(actual)==set(expected)
result['glb_maximum_bounds_delta_m']=maxdelta
result['glb_downstream_material_slots']=len(bpy.data.objects['堆石坝壳_示意'].data.materials)
(out/'geometry_checks.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
assert set(actual)==set(expected) and maxdelta is not None and maxdelta<0.001
assert result['glb_downstream_material_slots']==expected_materials
print('GEOMETRY_OPT_DONE',flush=True)
