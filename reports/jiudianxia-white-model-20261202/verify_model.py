import bpy
import json
from pathlib import Path
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
blend = root / 'jiudianxia_white_model.blend'
glb = root / 'jiudianxia_white_model.glb'
bpy.ops.wm.open_mainfile(filepath=str(blend))
scene = bpy.context.scene
required = [
    '01_Copernicus_DSM_and_local_transition', '02_Upstream_concrete_face',
    '03_Downstream_rockfill', '04_Dam_crest', '05_Left_and_right_abutments_schematic',
    '06_Upstream_water_schematic', '07_Downstream_water_schematic',
]
missing = [name for name in required if bpy.data.collections.get(name) is None]
crest = bpy.data.objects['坝顶_232x11m']
up = bpy.data.objects['上游库水_示意']
down = bpy.data.objects['下游河水_示意']
depsgraph = bpy.context.evaluated_depsgraph_get()
terrain_bvh = BVHTree.FromObject(bpy.data.objects['DSM_30m_局部接岸平滑示意'], depsgraph, epsilon=0.001)
dam_names = ['上游混凝土面板_示意', '堆石坝壳_示意', '坝顶_232x11m']
overlaps = {
    name: len(terrain_bvh.overlap(BVHTree.FromObject(bpy.data.objects[name], depsgraph, epsilon=0.001)))
    for name in dam_names
}
up_y = [v.co.y for v in up.data.vertices]
down_y = [v.co.y for v in down.data.vertices]
results = {
    'blend_reopened': True,
    'unit_system': scene.unit_settings.system,
    'unit_scale': scene.unit_settings.scale_length,
    'collections_missing': missing,
    'crest_dimensions_m': list(crest.dimensions),
    'upstream_y_bounds_m': [min(up_y), max(up_y)],
    'downstream_y_bounds_m': [min(down_y), max(down_y)],
    'water_separated_along_y': max(up_y) < min(down_y),
    'axis_geographic_accuracy': 'NOT_VERIFIED',
    'terrain_surface_intersection_triangles': overlaps,
    'dam_ground_support': 'NOT_VERIFIED',
}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
names = [o.name for o in bpy.data.objects if o.type == 'MESH']
results['glb_reimported'] = True
results['glb_meshes'] = names
results['glb_mesh_count'] = len(names)
(root / 'verification.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(results, ensure_ascii=False), flush=True)
