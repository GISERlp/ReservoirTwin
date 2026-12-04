import json
import math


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
    downstream_level = p['schematic_downstream_water_local_m']
    upstream_line = -h - top * p['upstream_slope_horizontal_per_vertical']
    downstream_line = h + (top - downstream_level) * p['downstream_slope_horizontal_per_vertical']
    xs = list(range(-600, 601, 20))
    ys = sorted(set(list(range(-600, 601, 20)) + [upstream_toe, -h, h, downstream_toe, upstream_line, downstream_line]))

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
        longitudinal = max(0.0, min(1.0, (650-abs(y))/180))
        if side <= 260:
            radial = min(1.0, max(0.0, (260-side)/80))
            raw = raw * (1-radial*longitudinal) + valley * radial*longitudinal
        # The illustrative wider shoulder blends into DSM outside the dam.
        tie = max(0.0, 1-abs(side-220)/100) * max(0.0, min(1.0, (260-abs(y))/80))
        target = max(28, min(95, raw))
        return raw * (1-tie) + target * tie

    def land_height(x, y):
        raw = base_height(x, y)
        # Match each end of the abutment strip to the neighboring terrain,
        # then blend back to the DSM across 120 m along the valley.
        distance = min(abs(y + 160), abs(y - 180))
        outside = y <= -160 or y >= 180
        if outside and distance < 120 and abs(x) <= 220:
            end_y = -160 if y < 0 else 180
            outer_z = base_height(220 if x >= 0 else -220, end_y)
            t = max(0.0, min(1.0, (abs(x)-35)/185))
            end_z = bottom + (outer_z-bottom)*t
            weight = 1-distance/120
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
        if len(poly) < 3:
            return
        start = len(vertices)
        vertices.extend((x, y, flat if flat is not None else z) for x, y, z in poly)
        for i in range(1, len(poly)-1):
            faces.append((start, start+i, start+i+1))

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
        if y >= downstream_line:
            return 'down'
        return None

    # Terrain tiles share the x=±220, y=-160/180 rectangle with the local tie-ins.
    for y0, y1 in zip(ys, ys[1:]):
        for x0, x1 in zip(xs, xs[1:]):
            if -220 <= x0 and x1 <= 220 and -160 <= y0 and y1 <= 180:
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
            t = (y-h)/(downstream_toe-h)
            return half-(half-35)*t, top-(top-bottom)*t
        return 35.0, bottom

    inner_ys = [y for y in ys if -160 <= y <= 180]
    for side, label in [(-1, '左岸'), (1, '右岸')]:
        contact = []
        side_vertices, side_faces = [], []
        for y0, y1 in zip(inner_ys, inner_ys[1:]):
            w0, z0 = inner_edge(y0)
            w1, z1 = inner_edge(y1)
            inner0, inner1 = (side*w0, y0, z0), (side*w1, y1, z1)
            outer0, outer1 = (side*220, y0, land_height(side*220,y0)), (side*220,y1,land_height(side*220,y1))
            contact.append(inner0)
            # Clip tie-in triangles against water so each shoreline is shared.
            level_zone = zone_for((y0+y1)/2)
            for tri in ([inner0,outer0,outer1], [inner0,outer1,inner1]):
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

    obj = mesh('DSM_30m_局部接岸平滑示意', terrain_group, land_v, land_f, ground_mat)
    obj['note'] = 'Regional DSM and illustrative local tie-ins. Water-covered terrain has been clipped.'
    for zone, group, name in [('up', reservoir_group, '上游库水_示意'), ('down', river_group, '下游河水_示意')]:
        vertices, faces = waters[zone]
        water = mesh(name, group, vertices, faces, water_mat)
        water['status'] = '示意水面，不含水下床面或实时水位'
