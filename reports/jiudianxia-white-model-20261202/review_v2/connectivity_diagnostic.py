import bpy
from collections import defaultdict
bpy.ops.wm.open_mainfile(filepath=r'D:/a_lp/ReservoirTwin/reports/jiudianxia-white-model-20261202/review_v2/jiudianxia_white_model.blend')
for name in ['上游库水_示意','下游河水_示意']:
    obj = bpy.data.objects[name]
    polygons=list(obj.data.polygons)
    lookup=defaultdict(list)
    for i,p in enumerate(polygons):
        for v in p.vertices:
            co=obj.data.vertices[v].co
            lookup[(round(co.x,3),round(co.y,3))].append(i)
    parent=list(range(len(polygons)))
    def find(i):
        while parent[i]!=i:
            parent[i]=parent[parent[i]]
            i=parent[i]
        return i
    for group in lookup.values():
        x=find(group[0])
        for other in group[1:]:
            parent[find(other)]=x
    groups=defaultdict(list)
    for i in range(len(polygons)): groups[find(i)].append(i)
    print(name,'components',len(groups),'areas',sorted([round(sum(polygons[i].area for i in inds),1) for inds in groups.values()],reverse=True)[:12])
