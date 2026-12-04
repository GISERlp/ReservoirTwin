"""Describe BVH contacts of the downstream toe and the schematic apron."""
import bpy
import json
from pathlib import Path
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parent
path=root/'jiudianxia_white_model.blend'
if not path.exists(): path=root.parent/'review_v5'/'jiudianxia_white_model.blend'
bpy.ops.wm.open_mainfile(filepath=str(path))
def geom(name):
    o=bpy.data.objects[name]; o.data.calc_loop_triangles()
    v=[o.matrix_world @ x.co for x in o.data.vertices]
    faces=[tuple(x.vertices) for x in o.data.loop_triangles]
    return v,faces,BVHTree.FromPolygons(v,faces,all_triangles=True)
av,af,at=geom('下游坝脚岸地_示意'); dv,df,dt=geom('堆石坝壳_示意')
pairs=at.overlap(dt)
out=[]
for ai,di in pairs:
    out.append({'apron_triangle':[list(av[i]) for i in af[ai]],'dam_triangle':[list(dv[i]) for i in df[di]]})
(root/'apron_audit.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(out,ensure_ascii=False),flush=True)
