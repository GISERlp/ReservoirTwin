"""Read the finished Blender file and audit its switchback surface in world metres."""

import json
import math
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils.bvhtree import BVHTree


ROOT = Path(__file__).resolve().parent
Z_EPS = 0.0001
AREA_EPS = 0.00002


def edge_key(a, b):
    return (a, b) if a < b else (b, a)


def signed_area(poly):
    return sum(a[0] * b[1] - a[1] * b[0]
               for a, b in zip(poly, poly[1:] + poly[:1])) / 2


def overlapping_area(tri, other):
    """Area of the two triangles' intersection in XY, excluding shared edges."""
    subject = list(tri)
    clip = list(other) if signed_area(other) > 0 else list(reversed(other))
    for a, b in zip(clip, clip[1:] + clip[:1]):
        if not subject:
            return 0.0
        clipped = []
        for i, p in enumerate(subject):
            q = subject[(i + 1) % len(subject)]
            dp = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
            dq = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])
            if dp >= 0:
                clipped.append(p)
            if (dp < 0) != (dq < 0):
                t = dp / (dp - dq)
                clipped.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
        subject = clipped
    return abs(signed_area(subject)) if len(subject) >= 3 else 0.0


def overlap_check(mesh, coords, road_face_ids):
    """Test plan overlap of road triangles with the rest of the shell and each other."""
    mesh.calc_loop_triangles()
    bins = defaultdict(set)
    data = []
    for tri in mesh.loop_triangles:
        points = [tuple(coords[i][:2]) for i in tri.vertices]
        xx, yy = zip(*points)
        bounds = min(xx), max(xx), min(yy), max(yy)
        data.append((points, bounds, tri.polygon_index in road_face_ids))
        for x in range(math.floor(bounds[0] / 20), math.floor(bounds[1] / 20) + 1):
            for y in range(math.floor(bounds[2] / 20), math.floor(bounds[3] / 20) + 1):
                bins[x, y].add(len(data) - 1)
    examined = set()
    count = 0
    largest = 0.0
    for group in bins.values():
        for i in group:
            a, ba, is_road = data[i]
            if not is_road:
                continue
            for j in group:
                if i == j or edge_key(i, j) in examined:
                    continue
                examined.add(edge_key(i, j))
                b, bb, _ = data[j]
                if min(ba[1], bb[1]) <= max(ba[0], bb[0]) or min(ba[3], bb[3]) <= max(ba[2], bb[2]):
                    continue
                area = overlapping_area(a, b)
                largest = max(largest, area)
                count += area > AREA_EPS
    return count, largest


def check():
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'jiudianxia_white_model.blend'))
    bpy.context.view_layer.update()
    obj = bpy.data.objects['堆石坝壳_示意']
    mesh = obj.data
    coords = [obj.matrix_world @ vertex.co for vertex in mesh.vertices]
    road_slots = {i for i, m in enumerate(mesh.materials) if m and 'Z_RAMP' in m.name}
    ids = {p.index for p in mesh.polygons if p.material_index in road_slots}
    if not ids:
        raise ValueError('No ramp faces with material containing Z_RAMP')

    edge_faces = defaultdict(list)
    road_vertices = set()
    for face in mesh.polygons:
        verts = list(face.vertices)
        for a, b in zip(verts, verts[1:] + verts[:1]):
            edge_faces[edge_key(a, b)].append(face.index)
        if face.index in ids:
            road_vertices.update(verts)
    adjacency = defaultdict(set)
    border_errors = []
    non_manifold = []
    border = set()
    for edge, owners in edge_faces.items():
        ramp = [f for f in owners if f in ids]
        if not ramp:
            continue
        if len(owners) != 2:
            non_manifold.append(edge)
        if len(ramp) == 2:
            adjacency[ramp[0]].add(ramp[1])
            adjacency[ramp[1]].add(ramp[0])
        elif len(ramp) == 1:
            border.add(edge)
            if len(owners) != 2 or all(f in ids for f in owners):
                border_errors.append(edge)
    pending = [next(iter(ids))]
    seen = set(pending)
    while pending:
        new = adjacency[pending.pop()] - seen
        pending.extend(new)
        seen.update(new)

    # The authoring contract is a strip of level-across-width sections. Recover
    # these from the actual road mesh and separately verify their shared edges.
    levels = []
    for vid in sorted(road_vertices, key=lambda i: -coords[i].z):
        if not levels or coords[levels[-1][0]].z - coords[vid].z > Z_EPS:
            levels.append([vid])
        else:
            levels[-1].append(vid)
    if any(len(group) != 2 for group in levels):
        raise ValueError(f'Unexpected section vertex counts: {[len(g) for g in levels]}')
    widths = []
    crossfalls = []
    centers = []
    sections_are_edges = True
    for a, b in levels:
        diff = coords[b] - coords[a]
        width = math.hypot(diff.x, diff.y)
        widths.append(width)
        crossfalls.append(abs(diff.z) / max(width, Z_EPS))
        centers.append((coords[a] + coords[b]) / 2)
        sections_are_edges &= any(f in ids for f in edge_faces[edge_key(a, b)])
    level_for_vertex = {v: i for i, group in enumerate(levels) for v in group}
    spans = defaultdict(list)
    for f in ids:
        indexes = [level_for_vertex[v] for v in mesh.polygons[f].vertices]
        spans[min(indexes), max(indexes)].append(f)
    descending_by_edges = set(spans) == {(i, i+1) for i in range(len(levels)-1)}
    # Two terminal sections are on the outside boundary of the shell at the
    # abutments. Verify those edges against the corresponding real bank meshes.
    bank_trees = []
    for name in ('左岸接岸_示意', '右岸接岸_示意'):
        bank = bpy.data.objects[name]
        bank.data.calc_loop_triangles()
        bank_trees.append(BVHTree.FromPolygons(
            [bank.matrix_world @ v.co for v in bank.data.vertices],
            [tuple(t.vertices) for t in bank.data.loop_triangles], all_triangles=True))
    cap_gaps = []
    caps = {edge_key(*levels[0]), edge_key(*levels[-1])}
    for a, b in caps:
        distances = []
        for i in range(17):
            point = coords[a].lerp(coords[b], i/16)
            distances.append(min(tree.find_nearest(point)[3] for tree in bank_trees))
        cap_gaps.append(max(distances))
    xy_runs = []
    grades = []
    for a, b in zip(centers, centers[1:]):
        dx, dy = b.x-a.x, b.y-a.y
        run = math.hypot(dx, dy)
        grades.append((a.z-b.z)/max(run, Z_EPS))
        if abs(dx) < 0.0001:
            continue
        sign = 1 if dx > 0 else -1
        if not xy_runs or xy_runs[-1][0] != sign:
            xy_runs.append([sign, abs(dx)])
        else:
            xy_runs[-1][1] += abs(dx)

    overlaps, max_area = overlap_check(mesh, coords, ids)
    min_area = min(abs(signed_area([tuple(coords[v][:2]) for v in t.vertices]))
                   for t in mesh.loop_triangles if t.polygon_index in ids)
    checks = {
        'road_single_shared_edge_component': seen == ids,
        'both_shoulders_fully_share_shell_edges': bool(border) and set(border_errors) == caps
            and set(non_manifold) == caps and all(len(edge_faces[edge]) == 1 for edge in caps),
        'both_open_ends_join_abutments': max(cap_gaps) < 0.001,
        'width_approximately_eight_metres': max(abs(w-8.0) for w in widths) < 0.05,
        'cross_sections_level': max(crossfalls) < 0.001,
        'successive_sections_share_road_faces': bool(sections_are_edges and descending_by_edges),
        'continuous_descent': min(grades) > 0,
        'three_alternating_traverses': len(xy_runs) == 3 and min(r[1] for r in xy_runs) > 8,
        'road_triangles_positive_area': min_area > AREA_EPS,
        'no_stacked_or_duplicate_road_triangles_on_shell': overlaps == 0,
    }
    return {'checks': checks, 'road_faces': len(ids), 'section_count': len(levels),
            'section_width_range_m': [min(widths), max(widths)], 'max_crossfall': max(crossfalls),
            'three_traverses_signed_x_m': [s * r for s, r in xy_runs],
            'centre_elevation_span_m': centers[0].z - centers[-1].z,
            'model_longitudinal_grade_range': [min(grades), max(grades)],
            'boundary_edges': len(border), 'unjoined_shoulder_edges': len(set(border_errors) - caps),
            'terminal_cap_gap_m': cap_gaps,
            'overlapping_triangles': overlaps, 'maximum_xy_overlap_m2': max_area,
            'xy_overlap_tolerance_m2': AREA_EPS, 'min_road_triangle_xy_area_m2': min_area,
            'scope': 'Visible model geometry. Coordinates, turn positions and gradients are schematic.'}


if __name__ == '__main__':
    try:
        report = check()
        passed = all(report['checks'].values())
    except Exception as error:
        report, passed = {'error': repr(error)}, False
    report['passed'] = passed
    (ROOT / 'ramp_verification.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report), flush=True)
    if not passed:
        raise RuntimeError('Ramp verification failed; see ramp_verification.json')
