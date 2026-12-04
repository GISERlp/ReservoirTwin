"""Resample the authorized GLO-30 raster onto the local display grid."""
import json
from pathlib import Path
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, transform, Resampling

root = Path(__file__).resolve().parent
source = root.parent / 'JD_Copernicus_GLO30_DSM.tif'
lon, lat = 103.8338888889, 34.9244444444
with rasterio.open(str(source)) as ds:
    x0, y0 = transform('EPSG:4326', 'EPSG:32648', [lon], [lat])
    x0, y0 = x0[0], y0[0]
    # Destination cell centres are x0/y0 -600..600 m. Flip rows so the
    # serialized grid follows increasing local Y, as in the original model.
    destination = np.full((61, 61), np.nan, dtype='float32')
    reproject(source=rasterio.band(ds,1), destination=destination,
              src_transform=ds.transform, src_crs=ds.crs,
              dst_transform=from_origin(x0-610,y0+610,20,20), dst_crs='EPSG:32648',
              src_nodata=ds.nodata, dst_nodata=np.nan, resampling=Resampling.bilinear)
    if not np.isfinite(destination).all():
        raise RuntimeError('DSM does not cover entire display grid')
    values = destination[::-1,:].ravel().tolist()
    result = {'crs':'EPSG:32648','origin_easting':x0,'origin_northing':y0,
              'origin_lon':lon,'origin_lat':lat,'vertical_reference':'EGM2008 DSM; local 2202 m offset illustrative; datum relationship unverified',
              'step':20,'size':61,'source_resolution':'approximately 30 m',
              'sampling':'bilinear onto display grid; does not increase source resolution','heights':values}
    (root/'terrain_grid.json').write_text(json.dumps(result),encoding='utf-8')
    print('BILINEAR_DISPLAY_GRID', len(values), min(values), max(values), flush=True)
