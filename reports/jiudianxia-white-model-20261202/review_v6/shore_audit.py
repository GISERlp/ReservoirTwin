"""Sample the boundary of each schematic water surface against neighboring surfaces."""
import bpy
import json
import math
from collections import Counter
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
path = root / 'jiudianxia_white_model.blend'
if not path.exists(): path = root.parent/'review_v5'/'jiudianxia_white_model.blend'
bpy.ops.wm.open_mainfile(filepath=str(path))

def bvh(obj):
    mesh=obj.data
    mesh.calc_loop_triangles()
    return BVHTree.FromPolygons([obj.matrix_world @ v.co for v in mesh.vertices], [tuple(t.vertices) for t in mesh.loop_triangles],all_triangles=True)
others=['DSM_30m_局部接岸平滑示意','左岸接岸_示意','右岸接岸_示意','下游坝脚岸地_示意','上游混凝土面板_示意','堆石坝壳_示意','坝顶_232x11m']
trees=[bvh(bpy.data.objects[n]) for n in others]
report={}
for name in ['上游库水_示意','下游河水_示意']:
    obj=bpy.data.objects[name]
    water_tree=bvh(obj)
    coords=[obj.matrix_world @ v.co for v in obj.data.vertices]
    counter=Counter()
    for p in obj.data.polygons:
        for a,b in zip(p.vertices, list(p.vertices[1:])+[p.vertices[0]]):
            ka=tuple(round(float(v),4) for v in coords[a]); kb=tuple(round(float(v),4) for v in coords[b])
            if ka!=kb: counter[tuple(sorted((ka,kb)))] += 1
    samples=[]
    for (a,b),n in counter.items():
        if n!=1: continue
        a,b=Vector(a),Vector(b)
        if (abs(a.y)>=599.999 and abs(b.y)>=599.999) or (abs(a.x)>=599.999 and abs(b.x)>=599.999): continue
        d=b-a
        if d.length < 1e-6: continue
        normal=Vector((-d.y,d.x,0)).normalized()*0.05
        mid=(a+b)*0.5
        def covers(p): return water_tree.ray_cast(p+Vector((0,0,1)),Vector((0,0,-1)),2)[0] is not None
        if covers(mid+normal) and covers(mid-normal): continue  # T-junction inside the water sheet
        for i in range(max(1, math.ceil((a-b).length/5))+1):
            v=a.lerp(b,i/max(1,math.ceil((a-b).length/5)))
            distance=min((tree.find_nearest(v)[3] for tree in trees), default=1e9)
            samples.append((distance,list(v)))
    gaps=sorted(samples, key=lambda x:x[0],reverse=True)
    report[name]={'boundary_samples':len(samples),'over_0_03m':sum(x[0]>.03 for x in samples),'max_gap_m':gaps[0][0] if gaps else None,'largest_examples':gaps[:10]}
(root/'shore_audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False),flush=True)
