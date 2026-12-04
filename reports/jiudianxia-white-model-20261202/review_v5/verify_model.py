import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
from dam_profile import downstream_profile
blend = root / 'jiudianxia_white_model.blend'
glb = root / 'jiudianxia_white_model.glb'
parameters = json.loads((root / 'parameters.json').read_text(encoding='utf-8'))
TOL = 0.03
SAMPLE_STEP = 6
required_collections = [
    '01_Copernicus_DSM_and_local_transition', '02_Upstream_concrete_face',
    '03_Downstream_rockfill', '04_Dam_crest', '05_Left_and_right_abutments_schematic',
    '06_Upstream_water_schematic', '07_Downstream_water_schematic',
]
required_meshes = [
    'DSM_30m_局部接岸平滑示意', '上游混凝土面板_示意', '堆石坝壳_示意',
    '坝顶_232x11m', '左岸接岸_示意', '右岸接岸_示意', '上游库水_示意', '下游河水_示意',
    '下游坝脚岸地_示意',
]
dam_names = ['上游混凝土面板_示意', '堆石坝壳_示意', '坝顶_232x11m']
water_names = ['上游库水_示意', '下游河水_示意']


def world_vertices(obj):
    return [obj.matrix_world @ vertex.co for vertex in obj.data.vertices]


def bounds(obj):
    # glTF exporters discard unreferenced mesh vertices. Compare visible geometry only.
    used = {index for polygon in obj.data.polygons for index in polygon.vertices}
    vertices = world_vertices(obj)
    points = [vertices[index] for index in used]
    return [[min(point[i] for point in points), max(point[i] for point in points)] for i in range(3)]


def build_bvh(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()
    return BVHTree.FromPolygons(world_vertices(obj), [tuple(tri.vertices) for tri in mesh.loop_triangles], all_triangles=True, epsilon=0)


def sample_triangle(a, b, c, resolution):
    # Strictly interior points keep shared boundary contact distinct from penetration.
    for i in range(1, resolution):
        for j in range(1, resolution - i):
            yield a + (b - a) * (i / resolution) + (c - a) * (j / resolution)


def triangle_samples(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()
    vertices = world_vertices(obj)
    for tri in mesh.loop_triangles:
        a, b, c = (vertices[i] for i in tri.vertices)
        if abs((b-a).cross(c-a).z) < 1e-7:
            continue
        longest = max((a-b).length, (b-c).length, (c-a).length)
        count = max(4, min(100, math.ceil(longest / SAMPLE_STEP)))
        for point in sample_triangle(a, b, c, count):
            yield point


def overlying_ground(obj, ground):
    tested = 0
    exposed = []
    # Ground is a heightfield on land only. A ray upward from the tested surface
    # detects terrain physically protruding above it. Open water stays unsampled.
    for point in triangle_samples(obj):
        tested += 1
        hit, _, _, _ = ground.ray_cast(point + Vector((0, 0, TOL)), Vector((0, 0, 1)), 5000)
        if hit is not None:
            exposed.append([round(point.x, 3), round(point.y, 3), round(point.z, 3), round(hit.z-point.z, 3)])
    return {'samples': tested, 'intrusions': len(exposed), 'examples': exposed[:8],
            'max_height_m': max((p[3] for p in exposed), default=0)}


def distance_to_nearest(point, trees):
    distances = []
    for tree in trees:
        nearest = tree.find_nearest(point)
        if nearest[0] is not None:
            distances.append(nearest[3])
    return min(distances) if distances else math.inf


def sample_segment(start, end):
    steps = max(1, math.ceil((end - start).length / SAMPLE_STEP))
    return [start.lerp(end, i / steps) for i in range(steps + 1)]


def abutment_contact(obj, dam_trees, ground):
    raw = obj.get('contact_points_json')
    if raw is None:
        return {'status': 'FAIL', 'reason': 'contact_points_json missing'}
    try:
        coords = json.loads(raw) if isinstance(raw, str) else raw
        contacts = [obj.matrix_world @ Vector(coordinate) for coordinate in coords]
    except (ValueError, TypeError):
        return {'status': 'FAIL', 'reason': 'invalid contact_points_json'}
    if len(contacts) < 2:
        return {'status': 'FAIL', 'reason': 'at least two contact points are required'}
    top = parameters['local_crest_elevation_m']
    half_width = parameters['crest_width_m'] / 2
    upstream_limit = -half_width - top * parameters['upstream_slope_horizontal_per_vertical']
    # Include the visible slope all the way to its toe.  A berm makes the old
    # straight-slope waterline formula inapplicable.
    downstream_limit = downstream_profile(parameters)[-1][0]
    # The metadata also includes submerged and beyond-toe points. Only the exposed
    # inner edge can touch the rendered dam surfaces and the clipped abutment.
    samples = []
    for a, b in zip(contacts, contacts[1:]):
        if b.y < upstream_limit or a.y > downstream_limit:
            continue
        a2, b2 = a.copy(), b.copy()
        if a2.y < upstream_limit:
            a2 = a.lerp(b, (upstream_limit-a.y) / (b.y-a.y))
        if b2.y > downstream_limit:
            b2 = a.lerp(b, (downstream_limit-a.y) / (b.y-a.y))
        samples.extend(sample_segment(a2, b2))
    dam_distances = [distance_to_nearest(point, dam_trees) for point in samples]
    abutment_tree = build_bvh(obj)
    surface_distances = [distance_to_nearest(point, [abutment_tree]) for point in samples]
    vertices = world_vertices(obj)
    outer_x = max(abs(vertex.x) for vertex in vertices)
    outer_indices = {i for i, vertex in enumerate(vertices) if abs(abs(vertex.x) - outer_x) < 0.001}
    outer_samples = []
    for edge in obj.data.edges:
        if all(index in outer_indices for index in edge.vertices):
            outer_samples.extend(sample_segment(vertices[edge.vertices[0]], vertices[edge.vertices[1]]))
    ground_distances = [distance_to_nearest(point, [ground]) for point in outer_samples]
    result = {
        'contact_points': len(contacts), 'dam_edge_samples': len(samples),
        'max_dam_gap_m': max(dam_distances), 'max_contact_to_abutment_m': max(surface_distances),
        'outer_ground_edge_samples': len(outer_samples),
        'max_outer_ground_gap_m': max(ground_distances) if ground_distances else None,
    }
    result['status'] = 'PASS' if (outer_samples and result['max_dam_gap_m'] <= TOL and
        result['max_contact_to_abutment_m'] <= TOL and result['max_outer_ground_gap_m'] <= TOL) else 'FAIL'
    return result


def note(condition):
    return 'PASS' if condition else 'FAIL'

def water_components(obj):
    # Imported triangulation may duplicate vertices, so merge by spatial key.
    points = world_vertices(obj)
    polygons = list(obj.data.polygons)
    owner = {}
    parents = list(range(len(polygons)))
    def find(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i
    for index, poly in enumerate(polygons):
        for vertex in poly.vertices:
            v = points[vertex]
            key = (round(v.x, 4), round(v.y, 4), round(v.z, 4))
            if key in owner:
                parents[find(index)] = find(owner[key])
            else:
                owner[key] = index
    return len({find(i) for i in range(len(polygons))})

def check_downstream_profile(obj):
    expected = downstream_profile(parameters)
    coords = world_vertices(obj)
    half = parameters['crest_length_m'] / 2
    height = parameters['visible_schematic_height_m']
    bottom = parameters['local_crest_elevation_m'] - height
    expected_points = []
    for y, z in expected:
        width = 35 + (half-35)*(z-bottom)/height
        expected_points.extend([Vector((-width, y, z)), Vector((width, y, z))])
    max_vertex_delta = max(min((actual-p).length for actual in coords) for p in expected_points)
    berm_sections = {}
    slope_faces = 0
    for polygon in obj.data.polygons:
        corners = [coords[i] for i in polygon.vertices]
        z_extent = max(p.z for p in corners)-min(p.z for p in corners)
        if z_extent < TOL:
            key = round(sum(p.z for p in corners)/len(corners), 3)
            section = berm_sections.setdefault(key, [])
            section.extend(p.y for p in corners)
        else:
            slope_faces += 1
    berm_widths = [max(v)-min(v) for v in berm_sections.values()]
    return {
        'expected_profile': expected,
        'max_profile_vertex_gap_m': max_vertex_delta,
        'horizontal_berm_widths_m': berm_widths,
        'slope_segments': slope_faces,
        'status': note(max_vertex_delta <= TOL and len(berm_widths) == 2 and slope_faces >= 3 and
                       all(abs(w-parameters['downstream_berm_width_m']) <= TOL for w in berm_widths)),
    }

def apron_boundaries(apron, bank_trees):
    profile = downstream_profile(parameters)
    toe_y, toe_z = profile[-1]
    end_y = toe_y + parameters['downstream_toe_to_water_gap_m_schematic']
    water_z = parameters['schematic_downstream_water_local_m']
    apron_tree = build_bvh(apron)
    ends = {
        'toe': (Vector((-35, toe_y, toe_z)), Vector((35, toe_y, toe_z))),
        'waterline': (Vector((-35, end_y, water_z)), Vector((35, end_y, water_z))),
    }
    boundary_gaps = {
        name: max(distance_to_nearest(pt, [apron_tree]) for pt in sample_segment(a, b))
        for name, (a, b) in ends.items()
    }
    side_gaps = []
    # The apron is a straight, planar ramp between its toe and its waterline.
    for side in (-1, 1):
        start = Vector((side * 35, toe_y, toe_z))
        end = Vector((side * 35, end_y, water_z))
        bank = bank_trees[0 if side == -1 else 1]
        side_gaps.append(max(distance_to_nearest(pt, [bank]) for pt in sample_segment(start, end)))
    return {'toe_and_waterline_gap_m': boundary_gaps, 'bank_side_gap_m': side_gaps,
            'status': note(max(*boundary_gaps.values(), *side_gaps) <= TOL)}


bpy.ops.wm.open_mainfile(filepath=str(blend))
scene = bpy.context.scene
missing_collections = [name for name in required_collections if bpy.data.collections.get(name) is None]
missing_objects = [name for name in required_meshes if bpy.data.objects.get(name) is None]
if missing_collections or missing_objects:
    raise RuntimeError(f'Missing collections {missing_collections} or objects {missing_objects}')

objects = {name: bpy.data.objects[name] for name in required_meshes}
original_bounds = {name: bounds(obj) for name, obj in objects.items()}
ground = build_bvh(objects[required_meshes[0]])
dam_trees = [build_bvh(objects[name]) for name in dam_names]
terrain_clearance = {name: overlying_ground(objects[name], ground) for name in dam_names}
water_shore = {name: overlying_ground(objects[name], ground) for name in water_names}
terrain_overlaps = {name: len(ground.overlap(build_bvh(objects[name]))) for name in dam_names}
contacts = {name: abutment_contact(objects[name], dam_trees, ground) for name in ['左岸接岸_示意', '右岸接岸_示意']}
profile_check = check_downstream_profile(objects['堆石坝壳_示意'])
apron = objects['下游坝脚岸地_示意']
apron_check = apron_boundaries(
    apron, [build_bvh(objects['左岸接岸_示意']), build_bvh(objects['右岸接岸_示意'])],
)
apron_terrain = overlying_ground(apron, ground)
apron_dam_overlaps = {name: len(build_bvh(apron).overlap(build_bvh(objects[name]))) for name in dam_names}
water_bounds = {name: original_bounds[name] for name in water_names}
up = water_bounds[water_names[0]]
down = water_bounds[water_names[1]]
top = parameters['local_crest_elevation_m']
half_width = parameters['crest_width_m'] / 2
upstream_limit = -half_width - (top - up[2][0]) * parameters['upstream_slope_horizontal_per_vertical']
toe_y = downstream_profile(parameters)[-1][0]
downstream_limit = toe_y + parameters['downstream_toe_to_water_gap_m_schematic']
water_connectivity = {name: water_components(objects[name]) for name in water_names}
water_dam_overlap = {
    water_name: {dam_name: len(build_bvh(objects[water_name]).overlap(build_bvh(objects[dam_name])))
                 for dam_name in dam_names}
    for water_name in water_names
}
result = {
    'blend_reopened': True,
    'unit_system': scene.unit_settings.system,
    'unit_scale': scene.unit_settings.scale_length,
    'collections_missing': missing_collections,
    'objects_missing': missing_objects,
    'crest_dimensions_m': list(objects['坝顶_232x11m'].dimensions),
    'sampling_step_m': SAMPLE_STEP,
    'surface_tolerance_m': TOL,
    'dam_interior_ground_protrusion': terrain_clearance,
    'dam_ground_bvh_triangle_overlap_pairs_including_contacts': terrain_overlaps,
    'downstream_berm_profile': profile_check,
    'toe_apron_boundaries': apron_check,
    'apron_ground_protrusion': apron_terrain,
    'apron_dam_surface_overlap_pairs_including_contacts': apron_dam_overlaps,
    'water_interior_ground_protrusion': water_shore,
    'abutment_contact': contacts,
    'water_bounds_m': water_bounds,
    'water_separated_by_y': up[1][1] < down[1][0],
    'water_connected_components': water_connectivity,
    'toe_to_downstream_water_gap_m': down[1][0] - toe_y,
    'water_dam_side_limits': {
        'upstream_limit_y': upstream_limit,
        'upstream_max_y': up[1][1],
        'downstream_limit_y': downstream_limit,
        'downstream_min_y': down[1][0],
        'tolerance_m': TOL,
    },
    'water_dam_surface_overlap_pairs': water_dam_overlap,
    'dam_toe_support_under_water': 'NOT_VERIFIED: underwater bed and foundation are not supplied',
    'geographic_alignment': 'NOT_VERIFIED',
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
imported = {name: bpy.data.objects.get(name) for name in required_meshes}
missing_glb = [name for name, obj in imported.items() if obj is None]
differences = {}
for name, obj in imported.items():
    if obj is None:
        continue
    actual = bounds(obj)
    expected = original_bounds[name]
    differences[name] = max(abs(actual[i][j] - expected[i][j]) for i in range(3) for j in range(2))
result['glb_reimported'] = True
result['glb_missing_meshes'] = missing_glb
result['glb_bounds_difference_m'] = differences
result['status'] = {
    'units': note(result['unit_system'] == 'METRIC' and result['unit_scale'] == 1.0),
    'dam_ground_clearance': note(all(r['samples'] > 0 and r['intrusions'] == 0 for r in terrain_clearance.values()) and
                                  all(count == 0 for count in terrain_overlaps.values())),
    'downstream_berms': profile_check['status'],
    'toe_apron_continuity': note(apron_check['status'] == 'PASS' and
                                  apron_terrain['samples'] > 0 and apron_terrain['intrusions'] == 0),
    'water_shore_clearance': note(all(r['samples'] > 0 and r['intrusions'] == 0 for r in water_shore.values())),
    'abutment_continuity': note(all(r['status'] == 'PASS' for r in contacts.values())),
    'water_separation': note(result['water_separated_by_y'] and
        up[1][1] <= upstream_limit + TOL and abs(down[1][0] - downstream_limit) <= TOL and
        all(count == 1 for count in water_connectivity.values()) and
        all(count == 0 for overlaps in water_dam_overlap.values() for count in overlaps.values())),
    'glb_world_coordinates': note(not missing_glb and all(delta < 0.01 for delta in differences.values())),
}
(root / 'verification.json').write_text(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False), encoding='utf-8')
print(json.dumps(result, ensure_ascii=False), flush=True)
if 'FAIL' in result['status'].values():
    raise RuntimeError('Geometric verification failed; see verification.json')
