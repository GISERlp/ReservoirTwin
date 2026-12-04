"""Locally adjust the white model's illustrative downstream berm geometry.

The engineering source records two 8 m zigzag berms.  Their actual alignment,
elevation and connection are unavailable.  The gentle meanders and connection
below are illustrative only; they are not traced or measured from imagery.
The two platform surfaces remain horizontal, with 8 m separation along the
local y axis at any cross-section. A hypothetical sloping connector traverses
between opposite ends and alters the slope mesh; its cross-fall, alignment,
grade, and grading are assumptions, not a constructed road or a design. The
outside edges, crest, toe and existing overall profile remain fixed.

Call ``apply(bpy, parameters)`` on a copied scene.  It does not open, save,
export or render anything.  Caller must independently recheck contacts and
intersections and must state the assumptions in the acceptance report.
"""
import math


def apply(bpy, parameters):
    p = parameters
    shell = bpy.data.objects['堆石坝壳_示意']
    if not shell.matrix_world.is_identity or len(shell.data.materials) < 2:
        raise ValueError('Expected an identity transformed shell with berm material')

    h = float(p['visible_schematic_height_m'])
    top = float(p['local_crest_elevation_m'])
    bottom = top-h
    half = float(p['crest_length_m'])/2
    ycrest = float(p['crest_width_m'])/2
    run = h*float(p['downstream_slope_horizontal_per_vertical'])
    width = float(p['downstream_berm_width_m'])
    f1, f2 = p['berm_depth_fractions_schematic']
    if not (h > 0 and abs(width-8)<1e-6 and 0 < f1 < f2 < 1 and run > 2*width):
        raise ValueError('Unexpected schematic profile or engineering width')
    ramp = run-2*width
    y1 = ycrest+ramp*f1
    y2 = y1+width
    y3 = ycrest+ramp*f2+width
    y4 = y3+width
    ytoe = ycrest+run
    z1 = top-h*f1
    z2 = top-h*f2

    def edge_width(z):
        return 35 + (half-35)*(z-bottom)/h

    # Amplitudes are purely illustrative (not measured); paired platform rows
    # use the same amplitude to preserve their exact 8 m y-direction width.
    upper_bend, lower_bend = 5.0, -4.0
    x_upper = edge_width(z1)*0.72
    x_lower = -edge_width(z2)*0.68
    connector_plan_width = 8.0
    connector_slope = (x_lower-x_upper)/(y3-y2)
    # For a straight plan path with x=k*y, this x half-width approximates a
    # perpendicular 8m width; curvature introduced by the terrain is schematic.
    connector_half_x = (connector_plan_width/2)*math.sqrt(1+connector_slope**2)
    n_mid = 16
    rows = [(ycrest,top,0.0,x_upper,None), (y1,z1,upper_bend,x_upper,None)]
    for i in range(n_mid+1):
        t=i/n_mid
        # Straight diagonal between the two horizontal layers gives a legible
        # Z-shaped alternative, not an inferred alignment from the images.
        center = x_upper+(x_lower-x_upper)*t
        amp = upper_bend+(lower_bend-upper_bend)*t
        rows.append((y2+(y3-y2)*t, z1+(z2-z1)*t, amp, center,t))
    rows += [(y4,z2,lower_bend,x_lower,None),(ytoe,bottom,0.0,x_lower,None)]

    vertices=[]
    cols_left, cols_right = 8, 8
    num_cols=cols_left+2+cols_right
    for y,z,amp,center,t in rows:
        edge=edge_width(z)
        halfstrip=connector_half_x
        if abs(center)+halfstrip >= edge:
            raise ValueError('Schematic connector exceeds the dam edge')
        center=max(-edge+halfstrip+0.0001,min(edge-halfstrip-0.0001,center))
        lo,hi=center-halfstrip,center+halfstrip
        # Uniformly subdivide panels on either side of the connector so the
        # curved platform lines are readable from close and distant views.
        xs=[-edge+(lo+edge)*i/cols_left for i in range(cols_left)]
        xs += [lo,hi]
        xs += [hi+(edge-hi)*i/cols_right for i in range(1,cols_right+1)]
        assert len(xs)==num_cols and all(a<b for a,b in zip(xs,xs[1:]))
        for x in xs:
            s=x/edge
            displacement=amp*(1-s*s)*math.sin(math.pi*s)
            # Grade the mid-slope surface around the connector.  The correction
            # is faded to zero at the platform joins and dam sides, making the
            # route an actual (still hypothetical) surface, not a decal.
            grade_delta=0.0
            if t is not None:
                if x < lo:
                    influence=(x+edge)/(lo+edge)
                elif x > hi:
                    influence=(edge-x)/(edge-hi)
                else:
                    influence=1.0
                slope_y=(z2-z1)/(y3-y2)
                grade_delta=(slope_y*connector_slope/(1+connector_slope**2)
                             *(x-center)*math.sin(math.pi*t)*influence)
            vertices.append((x,y+displacement,z+grade_delta))

    faces=[]
    material_indices=[]
    for row in range(len(rows)-1):
        ya,yb=rows[row][0],rows[row+1][0]
        upper=abs(ya-y1)<1e-6 and abs(yb-y2)<1e-6
        lower=abs(ya-y3)<1e-6 and abs(yb-y4)<1e-6
        middle=ya>=y2-1e-6 and yb<=y3+1e-6
        for col in range(num_cols-1):
            a=row*num_cols+col
            faces.append((a,a+1,a+1+num_cols,a+num_cols))
            material_indices.append(1 if upper or lower or (middle and col==cols_left) else 0)

    old_mesh=shell.data
    mesh=bpy.data.meshes.new('下游坝坡_两层弯折_示意')
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    for material in old_mesh.materials:
        mesh.materials.append(material)
    for poly,mat in zip(mesh.polygons,material_indices):
        poly.material_index=mat
    shell.data=mesh
    shell['switchback_status']='Illustrative curved berms and graded connector surface; actual positions, alignment, grade, cut/fill and turns not verified.'
    shell['existing_berm_y_width_m']=width
    shell['upper_bend_amplitude_m_schematic']=upper_bend
    shell['lower_bend_amplitude_m_schematic']=lower_bend
    shell['connector_plan_width_m_schematic']=connector_plan_width
    shell['profile_and_dam_edges']='Existing schematic crest, toe, both dam-side edges and overall 1:1.5 retained.'
    bpy.context.view_layer.update()
    return {'berms':'Two horizontal schematic meandering bands, 8 m width along local y; actual alignment and elevation unverified.',
            'bend_amplitudes_m_schematic':[upper_bend,lower_bend],
            'connector':'Hypothetical graded surface, 8m plan width schematic; alignment, grade and grading unverified, not a constructed roadway.',
            'original_side_edges_and_toe_crest':'Preserved',
            'water_ground_and_abutment_verification':'REQUIRED_BY_CALLER'}
