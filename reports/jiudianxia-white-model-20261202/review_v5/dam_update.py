"""Alternative, schematic downstream switchback indication for the white model.

Call ``apply(bpy, parameters)`` on a COPY of the current scene; this module
does not open/save a scene, render or export, and does not run on import.

Engineering sources describe two 8 m zigzag berms. They do NOT supply an
alignment, grade, turn radius, junction or platform elevations here. This
script therefore preserves the existing two horizontal 8 m terraces, cuts the
same sloping surface into faces, and marks a compact four-segment zigzag near
one abutment. The highlighted stripe is a *plan-view* 8 m-wide illustration,
NOT an engineered horizontal road, surveyed route or measured turn geometry.
Its side, bends and positions are assumptions. No image was measured.

The scene's existing five-section downstream profile and its two terrace
elevations are used unchanged. Outer boundaries, crest and toe stay fixed.
The function intentionally leaves terrain, banks, water and wave wall alone;
the caller must independently check abutment contacts, intersections, GLB
round-trip and renders before accepting or distributing the result.
"""
import json
import math
from pathlib import Path


def apply(bpy, parameters=None):
    """Update the existing dam shell mesh and return explicit assumptions.

    ``parameters`` may be the existing v3 parameters dictionary. If omitted,
    read the stage's existing review_v3/parameters.json without modifying it.
    """
    if parameters is None:
        path = Path(__file__).resolve().parent.parent / 'review_v3' / 'parameters.json'
        parameters = json.loads(path.read_text(encoding='utf-8'))
    p = parameters
    shell = bpy.data.objects['堆石坝壳_示意']
    if not shell.matrix_world.is_identity:
        raise ValueError('Shell transform must be identity in the local metre frame')
    if len(shell.data.materials) < 2:
        raise ValueError('Existing shell and berm materials are required')

    height = float(p['visible_schematic_height_m'])
    top = float(p['local_crest_elevation_m'])
    crest_y = float(p['crest_width_m']) / 2
    half_crest = float(p['crest_length_m']) / 2
    overall_run = height * float(p['downstream_slope_horizontal_per_vertical'])
    width = float(p['downstream_berm_width_m'])
    fractions = list(p['berm_depth_fractions_schematic'])
    if (height <= 0 or len(fractions) != 2 or not 0 < fractions[0] < fractions[1] < 1
            or abs(width - 8.0) > 1e-6 or overall_run <= 2*width):
        raise ValueError('Unexpected input profile or berm width')
    ramp_run = overall_run - 2*width
    y_upper = crest_y + ramp_run*fractions[0]
    y_middle_start = y_upper + width
    y_middle_end = crest_y + ramp_run*fractions[1] + width
    y_lower_end = y_middle_end + width
    y_toe = crest_y + overall_run
    bottom = top - height
    z_upper = top - height*fractions[0]
    z_lower = top - height*fractions[1]

    def edge_width(z):
        # 35 m is the pre-existing, explicitly schematic toe half-width;
        # it is kept, not presented as an engineering-source dimension.
        return 35.0 + (half_crest-35.0)*(z-bottom)/height

    # Four compact alternating segments use equal-magnitude x/y slope. Their
    # parallel-boundary separation in XY is 8 m; the hard turns remain symbolic.
    middle_width = min(edge_width(z_upper), edge_width(z_lower))
    x_hi, x_lo = middle_width*0.70, middle_width*0.40
    step = (y_middle_end-y_middle_start)/4
    if step <= 0:
        raise ValueError('Invalid middle slope interval')
    half_strip_x = (width/2)*math.sqrt(1+((x_hi-x_lo)/step)**2)
    if x_hi + half_strip_x >= middle_width:
        raise ValueError('Schematic connector would reach the bank boundary')

    # Each row contains the original outer vertices plus two internal stripe
    # vertices. Shared rows make adjacent quads topologically connected.
    rows = [(crest_y, top, x_hi), (y_upper, z_upper, x_hi)]
    for i in range(5):
        t = i/4
        rows.append((y_middle_start + t*(y_middle_end-y_middle_start),
                     z_upper + t*(z_lower-z_upper), x_hi if i%2 == 0 else x_lo))
    rows.extend([(y_lower_end, z_lower, x_hi), (y_toe, bottom, x_hi)])
    vertices = []
    for y,z,center in rows:
        edge = edge_width(z)
        # The non-marked rows outside the middle slope only split existing
        # faces; clamp their inner control lines inside the toe boundary.
        local_half = min(half_strip_x, edge*0.20)
        center = max(-edge+local_half+1e-4, min(edge-local_half-1e-4,center))
        vertices.extend([(-edge,y,z),(center-local_half,y,z),
                         (center+local_half,y,z),(edge,y,z)])

    faces, materials = [], []
    for row in range(len(rows)-1):
        ya,yb = rows[row][0],rows[row+1][0]
        on_upper = abs(ya-y_upper)<1e-6 and abs(yb-y_middle_start)<1e-6
        on_lower = abs(ya-y_middle_end)<1e-6 and abs(yb-y_lower_end)<1e-6
        on_middle = ya>=y_middle_start-1e-6 and yb<=y_middle_end+1e-6
        for col in range(3):
            a = row*4+col
            faces.append((a,a+1,a+5,a+4))
            materials.append(1 if on_upper or on_lower or (on_middle and col==1) else 0)

    old_mesh = shell.data
    new_mesh = bpy.data.meshes.new('下游坝坡_紧凑折返_示意')
    new_mesh.from_pydata(vertices, [], faces)
    new_mesh.update()
    for material in old_mesh.materials:
        new_mesh.materials.append(material)
    for face,material in zip(new_mesh.polygons,materials):
        face.material_index = material
    shell.data = new_mesh
    shell['switchback_status'] = 'Illustrative surface marking only; actual alignment, grade and turns not verified.'
    shell['switchback_plan_width_m_schematic'] = width
    shell['existing_berm_width_m'] = width
    shell['profile_and_dam_edges'] = 'Existing schematic crest, toe, profile, banks and 1:1.5 overall slope retained.'
    bpy.context.view_layer.update()
    return {
        'scope': 'compact 4-segment surface marking between existing horizontal terraces; not a physical horizontal roadway',
        'plan_width_m_schematic': width,
        'original_horizontal_berm_width_m': width,
        'side_turns_positions_grade': 'NOT_VERIFIED',
        'source_profile': 'existing v3 schematic; overall 1:1.5',
        'middle_centerline_xy_schematic': [(row[2],row[0]) for row in rows[2:7]],
        'water_ground_and_abutment_verification': 'REQUIRED_BY_CALLER',
    }
