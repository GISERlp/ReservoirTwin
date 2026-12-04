def downstream_profile(parameters):
    """Crest-to-toe section. Two horizontal berms fit the overall 1:1.5 slope."""
    p = parameters
    height = p['visible_schematic_height_m']
    top = p['local_crest_elevation_m']
    crest_y = p['crest_width_m'] / 2
    extent = height * p['downstream_slope_horizontal_per_vertical']
    berm_width = p['downstream_berm_width_m']
    fractions = p['berm_depth_fractions_schematic']
    ramp_run = extent - len(fractions) * berm_width
    if height <= 0 or ramp_run <= 0 or len(fractions) != 2 or not 0 < fractions[0] < fractions[1] < 1:
        raise ValueError('Invalid illustrative downstream berm parameters')
    profile = [(crest_y, top)]
    for index, fraction in enumerate(fractions):
        y = crest_y + ramp_run * fraction + index * berm_width
        z = top - height * fraction
        profile.extend([(y, z), (y + berm_width, z)])
    profile.append((crest_y + extent, top - height))
    return profile


def downstream_elevation(y, profile):
    for (y0, z0), (y1, z1) in zip(profile, profile[1:]):
        if y0 <= y <= y1:
            return z0 + (z1-z0) * (y-y0) / (y1-y0)
    return profile[0][1] if y < profile[0][0] else profile[-1][1]
