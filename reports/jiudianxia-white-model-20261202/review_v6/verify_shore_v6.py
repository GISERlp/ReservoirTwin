"""Check seam topology and the actual river contact along the apron end."""
from collections import defaultdict
import json
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(root/'jiudianxia_white_model.blend'))


def water_topology(obj):
    edges = defaultdict(list)
    faces = list(obj.data.polygons)
    for face in faces:
        ids = list(face.vertices)
        for a,b in zip(ids, ids[1:]+ids[:1]):
            edges[tuple(sorted((a,b)))].append(face.index)
    neighbors = defaultdict(set)
    for incidence in edges.values():
        for i in incidence:
            neighbors[i].update(incidence)
    remaining = set(range(len(faces)))
    components = []
    while remaining:
        queue = [remaining.pop()]
        size = 0
        while queue:
            linked = neighbors[queue.pop()] & remaining
            queue.extend(linked)
            remaining.difference_update(linked)
            size += 1
        components.append(size)
    return {
        'component_sizes_shared_edges': components,
        'degenerate_faces': sum(p.area<=1e-8 for p in faces),
        'bad_edge_multiplicity': sum(len(ids)>2 for ids in edges.values()),
        'non_upward_faces': sum(p.normal.z<=0 for p in faces)
    }


def tree(obj):
    m = obj.data
    m.calc_loop_triangles()
    return BVHTree.FromPolygons([obj.matrix_world @ v.co for v in m.vertices],
                                [tuple(t.vertices) for t in m.loop_triangles], all_triangles=True)


up = bpy.data.objects['上游库水_示意']
river = bpy.data.objects['下游河水_示意']
apron = bpy.data.objects['下游坝脚岸地_示意']
apron_vertices = [apron.matrix_world @ v.co for v in apron.data.vertices]
end_y = max(p.y for p in apron_vertices)
end_points = [p for p in apron_vertices if abs(p.y-end_y)<1e-5]
a = min(end_points, key=lambda p:p.x)
b = max(end_points, key=lambda p:p.x)
samples = [a.lerp(b,i/70) for i in range(71)]
river_tree = tree(river)
distances = [river_tree.find_nearest(point)[3] for point in samples]
topologies = {obj.name:water_topology(obj) for obj in (up,river)}
result = {
    'water_topology': topologies,
    'river_apron_contact': {'samples':len(samples), 'start':list(a), 'end':list(b),
                            'maximum_gap_m':max(distances)},
}
result['passed'] = (
    all(len(item['component_sizes_shared_edges'])==1 and not item['degenerate_faces']
        and not item['bad_edge_multiplicity'] and not item['non_upward_faces']
        for item in topologies.values())
    and max(distances)<0.03
)
(root/'verification_shore.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False))
if not result['passed']:
    raise RuntimeError('Water-to-apron contact or water topology check failed')
