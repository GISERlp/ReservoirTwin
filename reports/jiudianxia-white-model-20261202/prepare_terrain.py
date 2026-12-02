import json
import math
from pathlib import Path

import rasterio
from rasterio.warp import transform

root = Path(__file__).resolve().parent
source = root / 'JD_Copernicus_GLO30_DSM.tif'
lon, lat = 103.8338888889, 34.9244444444
with rasterio.open(source) as ds:
    x0, y0 = transform('EPSG:4326', 'EPSG:32648', [lon], [lat])
    x0, y0 = x0[0], y0[0]
    points = [(x0 + x, y0 + y) for y in range(-600, 601, 20) for x in range(-600, 601, 20)]
    lon_grid, lat_grid = transform('EPSG:32648', ds.crs, [x for x, y in points], [y for x, y in points])
    heights = [float(v[0]) for v in ds.sample(zip(lon_grid, lat_grid))]
    result = {
        'crs': 'EPSG:32648', 'origin_easting': x0, 'origin_northing': y0,
        'origin_lon': lon, 'origin_lat': lat, 'vertical_reference': 'EGM2008 DSM, local origin 2202 m',
        'step': 20, 'size': 61, 'heights': heights,
    }
    (root / 'terrain_grid.json').write_text(json.dumps(result), encoding='utf-8')
    print('DSM', ds.crs, ds.bounds, 'sample count', len(heights), 'range', min(heights), max(heights))
