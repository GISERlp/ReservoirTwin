import json
import math
from dam_profile import downstream_profile, downstream_elevation


def smoothstep(t):
    t = min(1.0, max(0.0, t))
    return t*t*(3-2*t)


def stitch_water(vertices, faces, seam):
    """Split seam triangles at the union of both edge partitions, then weld."""
    cuts = sorted({round(x, 7) for x,y,z in vertices if abs(y-seam) < 1e-7})
    points, triangles, ids = [], [], {}

    def vertex(point):
        key = tuple(round(v, 7) for v in point)
        if key not in ids:
            ids[key] = len(points)
            points.append(key)
        return ids[key]

    def triangle(a,b,c):
        area = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
        if abs(area) > 1e-7:
            triangles.append(tuple(vertex(p) for p in ((a,b,c) if area>0 else (a,c,b))))

    for face in faces:
        p = [vertices[i] for i in face]
        for i in range(3):
            a,b,c = p[i],p[(i+1)%3],p[(i+2)%3]
            if abs(a[1]-seam)>1e-7 or abs(b[1]-seam)>1e-7 or abs(c[1]-seam)<1e-7:
                continue
            xs = [x for x in cuts if min(a[0],b[0])+1e-6 < x < max(a[0],b[0])-1e-6]
            if b[0]<a[0]:
                xs.reverse()
            chain = [a]+[(x,seam,a[2]) for x in xs]+[b]
            for start,end in zip(chain,chain[1:]):
                triangle(start,end,c)
            break
        else:
            triangle(*p)
    return points, triangles


def build_surfaces(terrain, p, mesh, terrain_group, bank_group, reservoir_group, river_group, ground_mat, water_mat):
    """Clip the local display terrain at each waterline, with no submerged bed mesh."""
    n = terrain['size']
    values = terrain['heights']
    top = p['local_crest_elevation_m']
    bottom = top - p['visible_schematic_height_m']
    h = p['crest_width_m'] / 2
    half = p['crest_length_m'] / 2
    upstream_toe = -h - p['visible_schematic_height_m'] * p['upstream_slope_horizontal_per_vertical']
    downstream_toe = h + p['visible_schematic_height_m'] * p['downstream_slope_horizontal_per_vertical']
    profile = downstream_profile(p)
    river_start = downstream_toe + p['downstream_toe_to_water_gap_m_schematic']
    downstream_level = p['schematic_downstream_water_local_m']
    upstream_line = -h - top * p['upstream_slope_horizontal_per_vertical']
    # These stations match the two end corners of the schematic toe apron.
    xs = sorted(set(range(-600,601,20)) | {-35.0,35.0})
    ys = sorted(set(list(range(-600, 601, 20)) + [upstream_toe, -h, h, downstream_toe, upstream_line, river_start] + [y for y, z in profile]))

    def dem(x, y):
        fx = max(0, min(n - 1.001, (x + 600) / 20))
        fy = max(0, min(n - 1.001, (y + 600) / 20))
        i, j = int(fx), int(fy)
        a, b = fx - i, fy - j
        return ((1-a)*(1-b)*values[j*n+i] + a*(1-b)*values[j*n+i+1] +
                (1-a)*b*values[(j+1)*n+i] + a*b*values[(j+1)*n+i+1]) - 2202

    def base_height(x, y):
        raw = dem(x, y)
        # An illustrative near-dam corridor connects the regional DSM to the
        # schematic abutments. It is not a reconstruction of submerged terrain.
        side = abs(x)
        valley = -115 + max(0, side - 30) * 1.4
        # A shorter illustrative corridor gives way to the sampled DSM sooner.
        # Its placement is not surveyed and remains only a visual transition.
        longitudinal = smoothstep((500-abs(y))/200)
        if side <= 260:
            radial = smoothstep((260-side)/80)
            raw = raw * (1-radial*longitudinal) + valley * radial*longitudinal
        # The illustrative wider shoulder blends into DSM outside the dam.
        tie = smoothstep(1-abs(side-220)/100) * smoothstep((260-abs(y))/80)
        target = max(28, min(95, raw))
        return raw * (1-tie) + target * tie

    def land_height(x, y):
        raw = base_height(x, y)
        # Match each end of the abutment strip to the neighboring terrain,
        # then blend back to the DSM across 120 m along the valley.
        distance = min(abs(y + 160), abs(y - river_start))
        outside = y <= -160 or y >= river_start
        if outside and distance < 120 and abs(x) <= 220:
            end_y = -160 if y < 0 else river_start
            outer_z = base_height(220 if x >= 0 else -220, end_y)
            t = max(0.0, min(1.0, (abs(x)-35)/185))
            inner_z = bottom if y < 0 else downstream_level
            end_z = inner_z + (outer_z-inner_z)*t
            weight = smoothstep(1-distance/120)
            return raw*(1-weight) + end_z*weight
        # Omit an isolated wet depression outside the schematic upstream
        # corridor. This local transition is illustrative terrain.
        if x <= -220 and y <= upstream_line:
            raw = max(raw, 1.0)
        return raw

    def clip(poly, level, above):
        result = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            inside_a = a[2] >= level if above else a[2] <= level
            inside_b = b[2] >= level if above else b[2] <= level
            if inside_a:
                result.append(a)
            if inside_a != inside_b:
                t = (level-a[2])/(b[2]-a[2])
                result.append((a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]), level))
        return result

    land_v, land_f = [], []
    waters = {'up': ([], []), 'down': ([], [])}

    def add_poly(vertices, faces, poly, flat=None):
        poly = [(x,y,z if flat is None else flat) for x,y,z in poly]
        for i in range(1, len(poly)-1):
            a,b,c = poly[0],poly[i],poly[i+1]
            area = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
            if abs(area) < 1e-7:
                continue
            start = len(vertices)
            vertices.extend((a,b,c) if area>0 else (a,c,b))
            faces.append((start,start+1,start+2))

    def add_triangle(tri, zone=None):
        if not zone:
            add_poly(land_v, land_f, tri)
            return
        level = 0 if zone == 'up' else downstream_level
        add_poly(land_v, land_f, clip(tri, level, True))
        water_vertices, water_faces = waters[zone]
        add_poly(water_vertices, water_faces, clip(tri, level, False), level)

    def triangle_quad(a, b, c, d, zone=None):
        add_triangle([a, b, c], zone)
        add_triangle([a, c, d], zone)

    def zone_for(y):
        if y <= upstream_line:
            return 'up'
        if y >= river_start:
            return 'down'
        return None

    # Terrain tiles share the x=±220, y=-160/river_start rectangle with the tie-ins.
    for y0, y1 in zip(ys, ys[1:]):
        for x0, x1 in zip(xs, xs[1:]):
            if -220 <= x0 and x1 <= 220 and -160 <= y0 and y1 <= river_start:
                continue
            quad = [(x0,y0,land_height(x0,y0)), (x1,y0,land_height(x1,y0)),
                    (x1,y1,land_height(x1,y1)), (x0,y1,land_height(x0,y1))]
            zone = zone_for((y0+y1)/2) if -260 <= x0 and x1 <= 260 else None
            triangle_quad(*quad, zone)

    def inner_edge(y):
        if y <= upstream_toe:
            return 35.0, bottom
        if y < -h:
            t = (y-upstream_toe)/(-h-upstream_toe)
            return 35+(half-35)*t, bottom+(top-bottom)*t
        if y <= h:
            return half, top
        if y < downstream_toe:
            z = downstream_elevation(y, profile)
            return 35 + (half-35)*(z-bottom)/(top-bottom), z
        t = min(1.0, (y-downstream_toe)/(river_start-downstream_toe))
        return 35.0, bottom + (downstream_level-bottom)*t

    inner_ys = [y for y in ys if -160 <= y <= river_start]
    for side, label in [(-1, '左岸'), (1, '右岸')]:
        contact = []
        side_vertices, side_faces = [], []
        for y0, y1 in zip(inner_ys, inner_ys[1:]):
            w0, z0 = inner_edge(y0)
            w1, z1 = inner_edge(y1)
            inner0, inner1 = (side*w0, y0, z0), (side*w1, y1, z1)
            outer0, outer1 = (side*220, y0, land_height(side*220,y0)), (side*220,y1,land_height(side*220,y1))
            contact.append(inner0)
            # Subdivide the two banks with distinct illustrative slopes.
            level_zone = zone_for((y0+y1)/2)
            fractions = p['left_bank_transition_fractions_schematic'] if side == -1 else p['right_bank_transition_fractions_schematic']
            def between(inner, outer, t):
                blend = smoothstep(min((inner[1]+160)/40,(river_start-inner[1])/40))
                shaped = t ** (0.8 if side == -1 else 1.2)
                curved = shaped * shaped * (3-2*shaped)
                rise = t + blend * (curved-t)
                return (inner[0] + (outer[0]-inner[0])*t, inner[1], inner[2] + (outer[2]-inner[2])*rise)
            for f0, f1 in zip(fractions, fractions[1:]):
                a, b = between(inner0, outer0, f0), between(inner0, outer0, f1)
                c, d = between(inner1, outer1, f1), between(inner1, outer1, f0)
                for tri in ([a,b,c], [a,c,d]):
                    if level_zone:
                        level = 0 if level_zone == 'up' else downstream_level
                        add_poly(side_vertices, side_faces, clip(tri, level, True))
                        water_vertices, water_faces = waters[level_zone]
                        add_poly(water_vertices, water_faces, clip(tri, level, False), level)
                    else:
                        add_poly(side_vertices, side_faces, tri)
        contact.append((side*inner_edge(inner_ys[-1])[0],inner_ys[-1],inner_edge(inner_ys[-1])[1]))
        obj = mesh(label+'接岸_示意', bank_group, side_vertices, side_faces, ground_mat)
        obj['contact_points_json'] = json.dumps(contact)
        obj['status'] = '示意过渡岸坡，坝轴和地形高程待核'

    # Connect the wet inner area to the waterline on the two dam faces.
    for y0, y1 in zip(inner_ys, inner_ys[1:]):
        zone = zone_for((y0+y1)/2)
        if zone is None:
            continue
        w0, _ = inner_edge(y0)
        w1, _ = inner_edge(y1)
        water_vertices, water_faces = waters[zone]
        level = 0 if zone == 'up' else downstream_level
        add_poly(water_vertices, water_faces, [(-w0,y0,level),(w0,y0,level),
                                               (w1,y1,level),(-w1,y1,level)])

    # The exposed approach between the toe and water is only a visual transition.
    apron_v, apron_f = [], []
    for y0, y1 in zip(inner_ys, inner_ys[1:]):
        if y0 < downstream_toe:
            continue
        w0, z0 = inner_edge(y0)
        w1, z1 = inner_edge(y1)
        add_poly(apron_v, apron_f, [(-w0,y0,z0),(w0,y0,z0),(w1,y1,z1),(-w1,y1,z1)])
    apron = mesh('下游坝脚岸地_示意', terrain_group, apron_v, apron_f, ground_mat)
    apron['status'] = '示意露出岸地；非测绘河床或工程基础'

    obj = mesh('DSM_30m_局部接岸平滑示意', terrain_group, land_v, land_f, ground_mat)
    obj['note'] = 'Regional DSM and illustrative local tie-ins. Water-covered terrain has been clipped.'
    for zone, group, name in [('up', reservoir_group, '上游库水_示意'), ('down', river_group, '下游河水_示意')]:
        vertices, faces = waters[zone]
        vertices, faces = stitch_water(vertices, faces, -160.0 if zone=='up' else river_start)
        water = mesh(name, group, vertices, faces, water_mat)
        water['status'] = '示意水面，不含水下床面或实时水位'
