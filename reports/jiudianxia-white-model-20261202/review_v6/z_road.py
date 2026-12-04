"""Build one graded, cross-level road in the dam skin. The alignment is schematic."""
import math
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from dam_profile import downstream_profile, downstream_elevation


def alignment(profile, width, half_span):
    upper_y = (profile[1][0] + profile[2][0]) / 2
    lower_y = (profile[3][0] + profile[4][0]) / 2
    upper_z, lower_z = profile[1][1], profile[3][1]
    angle = math.radians(167)
    radius = 9.0
    x, y, heading, station = -half_span(upper_z), upper_y, 0., 0.
    marks = [(x, y, heading, station)]

    def line(length):
        nonlocal x, y, station
        pieces = math.ceil(length / 5)
        for _ in range(pieces):
            ds = length / pieces
            x += ds * math.cos(heading)
            y += ds * math.sin(heading)
            station += ds
            marks.append((x,y,heading,station))

    def bend(change):
        nonlocal x, y, heading, station
        pieces = math.ceil(abs(change) / math.radians(8))
        sign = math.copysign(1, change)
        for _ in range(pieces):
            next_angle = heading + change / pieces
            x += sign * radius * (math.sin(next_angle)-math.sin(heading))
            y += sign * radius * (math.cos(heading)-math.cos(next_angle))
            station += radius * abs(change / pieces)
            heading = next_angle
            marks.append((x,y,heading,station))

    line(half_span(upper_z)+55)
    bend(angle)
    line((lower_y-upper_y-2*radius*(1-math.cos(angle))) / math.sin(angle))
    bend(-angle)
    line(half_span(lower_z)-x)
    sections=[]
    for x,y,a,s in marks:
        t=s/station
        # Equal heights across every section, continuous descent end to end.
        z=upper_z+(lower_z-upper_z)*t
        nx,ny=math.sin(a), math.cos(a)
        sections.append([(-x+side*width/2*nx,y+side*width/2*ny,z) for side in (-1,1)])
    return sections


def apply(bpy, p):
    profile=downstream_profile(p)
    top,bottom=profile[0][1],profile[-1][1]
    def half_span(z):
        return 35+(p['crest_length_m']/2-35)*(z-bottom)/(top-bottom)
    def elevation(y):
        return downstream_elevation(y,profile)
    width=p['downstream_berm_width_m']
    sections=alignment(profile,width,half_span)
    points=[]; heights=[]; keys={}
    def vertex(x,y,z):
        key=(round(x,5),round(y,5))
        if key not in keys:
            keys[key]=len(points)
            points.append(Vector((x,y)))
            heights.append(z)
        elif abs(heights[keys[key]]-z)>.0001:
            raise ValueError('Conflicting road/face heights')
        return keys[key]

    boundary=[vertex(-half_span(z),y,z) for y,z in profile]
    boundary += [vertex(half_span(z),y,z) for y,z in reversed(profile)]
    rails=[tuple(vertex(*point) for point in section) for section in sections]
    strips=[(a,b,d,c) for (a,b),(c,d) in zip(rails,rails[1:])]
    centers=[((a[0]+b[0])/2,(a[1]+b[1])/2,a[2]) for a,b in sections]

    def nearest(x,y):
        best=(float('inf'),0.)
        for a,b in zip(centers,centers[1:]):
            dx,dy=b[0]-a[0],b[1]-a[1]
            t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
            best=min(best,(math.hypot(x-a[0]-dx*t,y-a[1]-dy*t),a[2]+t*(b[2]-a[2])))
        return best

    # Regrade the neighboring rockfill into the shoulders while holding the
    # original surveyed-status-independent abutment edges in place.
    for y in range(8,163,5):
        z=elevation(y)
        span=half_span(z)
        for x in range(-115,116,5):
            if abs(x)>=span-1: continue
            dist,road_z=nearest(x,y)
            if dist<width/2+1.5: continue
            w=max(0,1-(dist-width/2)/16)
            w=w*w*(3-2*w)*min(1,(span-abs(x))/10)
            vertex(x,y,z+w*(road_z-z))
    constraints=set()
    for loop in [boundary,*strips]:
        for a,b in zip(loop,loop[1:]+loop[:1]):
            constraints.add(tuple(sorted((a,b))))
    coords,edges,faces,src_points,_,_=delaunay_2d_cdt(points,sorted(constraints),[],0,0.00001,True)
    if any(not ids for ids in src_points):
        raise ValueError('Unexpected intersection in the ramp footprint')
    xyz=[(v.x,v.y,heights[ids[0]]) for v,ids in zip(coords,src_points)]
    footprint=[set(strip) for strip in strips]
    kept=[]
    for tri in faces:
        x=sum(coords[i].x for i in tri)/3
        y=sum(coords[i].y for i in tri)/3
        if abs(x)>half_span(elevation(y))+1e-5: continue
        ids={src_points[i][0] for i in tri}
        kept.append((tri,any(ids<=quad for quad in footprint)))
    if sum(road for _,road in kept)!=2*len(strips):
        raise ValueError('Road face reconstruction failed')
    # Relax the rockfill between the three passes. Taking only the nearest
    # pass creates artificial ridges where two passes are equally distant.
    fixed=set(boundary).union(*footprint)
    neighbors=[set() for _ in xyz]
    for face,_ in kept:
        for a,b in zip(face,face[1:]+face[:1]):
            neighbors[a].add(b)
            neighbors[b].add(a)
    weights={i:[(j,1/max((coords[i]-coords[j]).length_squared,.001)) for j in js]
             for i,js in enumerate(neighbors) if js and src_points[i][0] not in fixed}
    reference=[v[2] for v in xyz]
    levels=reference.copy()
    for _ in range(65):
        next_levels=levels.copy()
        for i,ws in weights.items():
            avg=sum(levels[j]*w for j,w in ws)/sum(w for _,w in ws)
            next_levels[i]=.48*levels[i]+.5*avg+.02*reference[i]
        levels=next_levels
    xyz=[(x,y,levels[i]) for i,(x,y,_) in enumerate(xyz)]
    shell=bpy.data.objects['堆石坝壳_示意']
    data=bpy.data.meshes.new('坝坡与连续Z字马道路面')
    data.from_pydata(xyz,[],[tri for tri,_ in kept])
    data.update()
    rock=shell.data.materials[0].copy()
    rock.name='堆石坝面_中灰白模'
    road=bpy.data.materials.new('Z_RAMP_两层马道_线位示意')
    for mat,color in ((rock,(.39,.38,.36,1)),(road,(.85,.82,.72,1))):
        mat.diffuse_color=color
        mat.use_nodes=True
        bsdf=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value=color
        bsdf.inputs['Roughness'].default_value=.90
        data.materials.append(mat)
    for poly,(_,on_road) in zip(data.polygons,kept):
        poly.material_index=int(on_road)
        poly.use_smooth=not on_road
    shell.data=data
    for key in list(shell.keys()):
        if key.startswith(('switchback','berm','connector','existing_berm','profile_','overall_slope')): del shell[key]
    shell['route_evidence']='Two levels of zigzag berms; documented width 8 m. Local alignment, radius, levels and grade schematic.'
    shell['route_geometry']='Continuous graded road surface joined to the rockfill by both shoulders.'
    shell['route_width_m']=width
    shell['route_radius_m_schematic']=9.
    return {'sections':len(sections),'width_m':width,'schematic_radius_m':9.,'road_triangles':sum(flag for _,flag in kept)}
