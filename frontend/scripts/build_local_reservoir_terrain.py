"""Export local Copernicus DSM samples in a Three.js dam's horizontal axes."""

import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform


def axis(start, stop, spacing):
    count, remainder = divmod(stop - start, spacing)
    if count < 1 or remainder:
        raise ValueError('Each extent must cover a whole number of grid steps')
    return np.linspace(start, stop, count + 1)


def sample_bilinear(raster, eastings, northings, projected_crs):
    longitude, latitude = transform(projected_crs, raster.crs, eastings.ravel(), northings.ravel())
    column, row = (~raster.transform) * (np.asarray(longitude), np.asarray(latitude))
    column -= .5
    row -= .5
    left = np.floor(column).astype(int)
    top = np.floor(row).astype(int)
    if min(left.min(), top.min()) < 0 or left.max() + 1 >= raster.width or top.max() + 1 >= raster.height:
        raise ValueError('Requested extent falls outside the input raster; supply larger DSM coverage or adjust the extent')
    band = raster.read(1, masked=True)
    u, v = column - left, row - top
    samples = ((1 - u) * (1 - v) * band[top, left] + u * (1 - v) * band[top, left + 1]
               + (1 - u) * v * band[top + 1, left] + u * v * band[top + 1, left + 1])
    if np.ma.getmaskarray(samples).any() or not np.isfinite(samples.data).all():
        raise ValueError('Requested extent includes missing elevations')
    return samples.data.reshape(eastings.shape)


def valley_corridor(xs, zs, heights, upstream_height):
    """Follow a connected low strip for display water placement, not a water mask."""
    pivot = np.abs(zs).argmin()
    trace = np.empty((len(zs), 3))
    for indices in (range(pivot, len(zs)), range(pivot - 1, -1, -1)):
        previous = 0.
        for row in indices:
            ground = heights[row]
            candidates = np.flatnonzero(np.abs(xs - previous) <= 170)
            within = xs[candidates] - previous
            low = candidates[np.argmin(ground[candidates] + 0.06 * np.abs(within))]
            limit = upstream_height + 1.4 if zs[row] < -330 and abs(ground[low] - upstream_height) < 1.4 else ground[low] + 10
            left = right = low
            while left > 0 and ground[left - 1] <= limit:
                left -= 1
            while right < len(xs) - 1 and ground[right + 1] <= limit:
                right += 1
            previous = float((xs[left] + xs[right]) / 2)
            trace[row] = (previous, (xs[right] - xs[left] + (xs[1] - xs[0])) / 2, ground[low])
    return [dict(z=float(z), center=round(float(center), 1), halfWidth=round(float(half), 1), lowElevation=round(float(low), 2))
            for z, (center, half, low) in zip(zs, trace)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path, help='Authorized Copernicus GLO-30 DSM GeoTIFF')
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--site-id', default='jiudianxia')
    parser.add_argument('--longitude', type=float, default=103.832538922)
    parser.add_argument('--latitude', type=float, default=34.922065544)
    parser.add_argument('--project-longitude', type=float, default=103.833888889)
    parser.add_argument('--project-latitude', type=float, default=34.924444444)
    parser.add_argument('--reference-label', default='Global Dam Watch GDW 7114 · approximate visual placement')
    parser.add_argument('--local-crs', default='EPSG:32648')
    parser.add_argument('--azimuth', type=float, default=350, help='Downstream direction, clockwise from projected grid north')
    parser.add_argument('--step', type=int, default=30)
    parser.add_argument('--extent', nargs=4, type=int, default=(-1800, 1800, -1890, 1800), metavar=('MIN_X', 'MAX_X', 'MIN_Z', 'MAX_Z'))
    parser.add_argument('--upstream-height', type=float, default=2186, help='DSM upstream display anchor in EGM2008 metres')
    parser.add_argument('--downstream-height', type=float, default=2118, help='DSM downstream display anchor in EGM2008 metres')
    args = parser.parse_args()
    if args.step < 1 or args.upstream_height <= args.downstream_height:
        parser.error('grid step must be positive and upstream reference must be above downstream reference')
    if args.source.resolve() == args.output.resolve():
        parser.error('source and output must be different files')

    xs, zs = axis(*args.extent[:2], args.step), axis(*args.extent[2:], args.step)
    x_grid, z_grid = np.meshgrid(xs, zs)
    anchor_xy, project_xy = np.asarray(transform('EPSG:4326', args.local_crs,
                                                [args.longitude, args.project_longitude],
                                                [args.latitude, args.project_latitude])).T
    azimuth = math.radians(args.azimuth)
    eastings = anchor_xy[0] + math.cos(azimuth) * x_grid + math.sin(azimuth) * z_grid
    northings = anchor_xy[1] - math.sin(azimuth) * x_grid + math.cos(azimuth) * z_grid
    with rasterio.open(args.source) as raster:
        heights = sample_bilinear(raster, eastings, northings, args.local_crs)
        source_crs = raster.crs.to_string()
        source_size = [raster.width, raster.height]
    with args.source.open('rb') as source:
        source_hash = hashlib.file_digest(source, 'sha256').hexdigest()
    sample = {
        'version': 1,
        'siteId': args.site_id,
        'width': len(xs), 'height': len(zs), 'minX': int(xs[0]), 'minZ': int(zs[0]), 'step': args.step,
        'heights': np.round(heights.astype('float64'), 2).ravel().tolist(),
        'reference': {
            'longitude': args.longitude, 'latitude': args.latitude, 'azimuth': args.azimuth,
            'projectLongitude': args.project_longitude, 'projectLatitude': args.project_latitude,
            'visualOriginSource': args.reference_label,
            'originOffsetEast': round(float(anchor_xy[0] - project_xy[0]), 2),
            'originOffsetNorth': round(float(anchor_xy[1] - project_xy[1]), 2),
            'localCrs': args.local_crs, 'verticalDatum': 'EGM2008 (EPSG:3855)',
            'axisConvention': '+X right of downstream bearing; +Z downstream; +Y up',
            'upstreamHeight': args.upstream_height, 'downstreamHeight': args.downstream_height,
            'channelMeaning': 'Approximate connected low strip for illustrative scene water; no observed shoreline or bathymetry',
        },
        'source': {
            'dataset': 'Copernicus GLO-30 DSM', 'file': args.source.name, 'sha256': source_hash,
            'crs': source_crs, 'size': source_size, 'resampling': 'Bilinear within the supplied raster, no extrapolation',
            'credit': ('Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space '
                       'GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.'),
            'license': 'https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf',
        },
        'channel': valley_corridor(xs, zs, heights, args.upstream_height),
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(sample, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{args.output}: {len(xs)} x {len(zs)} ({len(xs) * len(zs)} samples), '
          f'{heights.min():.2f}–{heights.max():.2f} m EGM2008')


if __name__ == '__main__':
    main()
