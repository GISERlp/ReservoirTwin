"""Produce local Upper Yellow River web layers and an offline SQLite catalog.

Python GIS dependencies: pyshp, shapely, pyproj. Raw downloads stay in --cache.
"""
from argparse import ArgumentParser
from collections import defaultdict
from contextlib import closing
from pathlib import Path
import json
import sqlite3
import tempfile
from urllib.request import urlretrieve

import shapefile
from pyproj import Transformer
from shapely import transform
from shapely.geometry import Point, mapping, shape
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[4]
WEB = ROOT / 'src/app/frontend/static-assets/basin-data'
REPORT = ROOT / 'reports/upper-yellow-river'
BBOX = (92, 30, 113, 44)
BASIN_ID = 4080448990
OUTLET_REACH = 40344825
OUTLET_COORD = (111.1645833333325, 40.2312499999994)
GDW_BASE = 'https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GDW/GDW_v1_delta_shp'
RAW_FILES = {
    'basins.zip': 'https://data.hydrosheds.org/file/hydrobasins/standard/hybas_as_lev08_v1c.zip',
    'rivers.zip': 'https://data.hydrosheds.org/file/HydroRIVERS/HydroRIVERS_v10_as_shp.zip',
    **{f'gdw.{ext}': f'{GDW_BASE}/GDW_barriers_v1_delta.{ext}' for ext in ('shp', 'dbf', 'shx')},
}
SOURCES = [
    {'id': 'scope', 'name': '靖远县水务局 · 黄河上游分段及梯级工程', 'url': 'https://www.jingyuan.gov.cn/zfxxgk/zc/zczxwdk/xswj/art/2024/art_245a31e3686d496196ad9282c50cceb0.html', 'license': '公开事实摘要'},
    {'id': 'hydrobasins', 'name': 'HydroBASINS v1c', 'url': 'https://www.hydrosheds.org/products/hydrobasins', 'license': 'HydroSHEDS v1 license; Lehner & Grill 2013'},
    {'id': 'hydrorivers', 'name': 'HydroRIVERS v1.0', 'url': 'https://www.hydrosheds.org/products/hydrorivers', 'license': 'HydroSHEDS v1 license; Lehner & Grill 2013'},
    {'id': 'gdw', 'name': 'Global Dam Watch v1 Delta', 'url': 'https://www.globaldamwatch.org/database', 'license': 'CC BY 4.0'},
    {'id': 'jiudianxia', 'name': '九甸峡工程资料 · 项目交付总表', 'url': 'https://docs.google.com/document/d/15T50V5IB9MgHlMtG-CKPO2nRFa8ipK0S6v8zdbJiHhw/edit', 'license': '用户提供的坐标及工程事实'},
    {'id': 'gauges', 'name': '国家冰川冻土沙漠科学数据中心 · 黄河流域水库水文资料', 'url': 'https://www.ncdc.ac.cn/portal/metadata/3ebc1722-dc0f-4114-82b7-34bfffb01816', 'license': '仅索引元数据，当前未导入观测'},
]
FACILITY_NAMES = [
    (7114, 'jiudianxia', '九甸峡水库', '洮河', '甘肃'),
    (302, 'longyangxia', '龙羊峡水库', '黄河干流', '青海'),
    (7242, 'laxiwa', '拉西瓦水电站', '黄河干流', '青海'),
    (1594, 'lijiaxia', '李家峡水库', '黄河干流', '青海'),
    (1598, 'gongboxia', '公伯峡水电站', '黄河干流', '青海'),
    (7113, 'jishixia', '积石峡水电站', '黄河干流', '青海'),
    (305, 'liujiaxia', '刘家峡水库', '黄河干流', '甘肃'),
    (1595, 'yanguoxia', '盐锅峡水电站', '黄河干流', '甘肃'),
    (4462, 'bapanxia', '八盘峡水电站', '黄河干流', '甘肃'),
    (4457, 'daxia', '大峡水电站', '黄河干流', '甘肃'),
    (1557, 'qingtongxia', '青铜峡水库', '黄河干流', '宁夏'),
    (1487, 'sanshenggong', '三盛公水利枢纽', '黄河干流', '内蒙古'),
    (4468, 'nina', '尼那水电站', '黄河干流', '青海'),
    (7370, 'maerdang', '玛尔挡水电站', '黄河干流', '青海'),
    (7157, 'nazixia', '纳子峡水电站', '大通河', '青海'),
    (7220, 'shitouxia', '石头峡水电站', '大通河', '青海'),
    (7033, 'heiquan', '黑泉水库', '宝库河', '青海'),
    (1568, 'changshantou', '长山头水库', '清水河', '宁夏'),
    (4408, 'shixiakou', '石峡口水库', '清水河支流', '宁夏'),
    (4447, 'sikousi', '寺口子水库', '清水河', '宁夏'),
    (4466, 'shenjiahe', '沈家河水库', '清水河', '宁夏'),
    (6187, 'dananchuan', '大南川水库', '大南川河', '青海'),
]


def upstream(records, outlet, include_virtual=True):
    reverse = defaultdict(list)
    for ident, (row, _) in records.items():
        if include_virtual or row.get('ENDO') != 2:
            reverse[row['NEXT_DOWN']].append(ident)
    connected = set()
    pending = [outlet]
    while pending:
        ident = pending.pop()
        if ident not in connected:
            connected.add(ident)
            pending.extend(reverse[ident])
    return connected, reverse


def round_coords(value):
    if isinstance(value, (tuple, list)):
        return [round_coords(v) for v in value]
    return round(value, 5)


def feature(geom, props):
    encoded = mapping(geom)
    return {'type': 'Feature', 'geometry': {**encoded, 'coordinates': round_coords(encoded['coordinates'])}, 'properties': props}


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def collection(path, features):
    write_json(path, {'type': 'FeatureCollection', 'features': features})


def records(path, key):
    with shapefile.Reader(str(path)) as source:
        return {sr.record[key]: (sr.record.as_dict(), sr.shape) for sr in source.iterShapeRecords(bbox=BBOX)}


def build_hydro(cache):
    basins = records(cache / 'basins.zip', 'HYBAS_ID')
    basin_keys, _ = upstream(basins, BASIN_ID)
    direct_keys, _ = upstream(basins, BASIN_ID, include_virtual=False)
    basin_geometries = {key: make_valid(shape(basins[key][1].__geo_interface__)) for key in basin_keys}
    merged = unary_union(list(basin_geometries.values()))
    geometry = merged.simplify(.009, preserve_topology=True)
    projection = Transformer.from_crs('EPSG:4326', '+proj=laea +lat_0=37 +lon_0=102 +datum=WGS84 +units=m', always_xy=True)
    spatial_area = round(transform(merged, projection.transform, interleaved=False).area / 1_000_000)
    metadata = {'name': '黄河上游集水区', 'scope': '河源至河口镇附近的地形汇水区',
                'source': 'HydroBASINS v1c L8 · Lehner & Grill 2013', 'outlet': OUTLET_COORD,
                'outletBasinId': BASIN_ID, 'outletReachId': OUTLET_REACH,
                'subbasinCount': len(basin_keys), 'areaKm2': spatial_area, 'geometryCrs': 'EPSG:4326',
                'directSubbasinCount': len(direct_keys), 'endorheicSubbasinCount': len(basin_keys - direct_keys),
                'datasetUpstreamAreaKm2': basins[BASIN_ID][0]['UP_AREA'],
                'note': '外轮廓含 HydroBASINS 虚拟归并的内流区。直接汇入黄河的面积另见 UP_AREA，二者均为数据集口径。'}
    collection(WEB / 'basin.geojson', [feature(geometry, metadata)])
    endorheic = unary_union([basin_geometries[key] for key in basin_keys - direct_keys])
    collection(WEB / 'endorheic.geojson', [feature(endorheic.simplify(.009, preserve_topology=True), {
        'name': 'HydroBASINS 归并内流区', 'source': 'HydroBASINS v1c L8 · Lehner & Grill 2013',
    })])
    rivers = records(cache / 'rivers.zip', 'HYRIV_ID')
    river_keys, reverse = upstream(rivers, OUTLET_REACH)
    main = set()
    current = OUTLET_REACH
    while current not in main:
        main.add(current)
        incoming = reverse[current]
        if not incoming:
            break
        # HydroRIVERS long-distance branch attribute controls the upstream trace.
        current = max(incoming, key=lambda key: (rivers[key][0]['DIST_UP_KM'], rivers[key][0]['UPLAND_SKM']))
    display = []
    for key in sorted(river_keys):
        attrs, geom = rivers[key]
        if key in main or attrs['ORD_STRA'] >= 3:
            display.append(feature(shape(geom.__geo_interface__).simplify(.003), {
                'id': key, 'order': attrs['ORD_STRA'], 'mainstem': key in main,
                'kind': 'main' if key in main else 'tributary',
            }))
    collection(WEB / 'rivers.geojson', display)
    metadata['displayReachCount'] = len(display)
    metadata['totalReachCount'] = len(river_keys)
    return metadata, basins, basin_geometries, rivers, river_keys, merged


def source_url(ident):
    return next(entry['url'] for entry in SOURCES if entry['id'] == ident)


def catalog(cache, metadata, extent):
    nearest = prep(extent.buffer(.012))
    barriers = {}
    with shapefile.Reader(str(cache / 'gdw.shp'), encodingErrors='replace') as source:
        for sr in source.iterShapeRecords(bbox=extent.bounds):
            point = sr.shape.points[0]
            if not nearest.covers(Point(point)):
                continue
            row = sr.record.as_dict()
            barriers[row['GDW_ID']] = (point, row)
    facilities = []
    for gdw_id, ident, name, river, region in FACILITY_NAMES:
        point, raw = barriers[gdw_id]
        source = 'gdw'
        note = f"GDW {gdw_id} 河网定位点，数据质量 {raw['QUALITY']}。精确坝轴及工程状态待核。"
        if ident == 'jiudianxia':
            point = (103 + 50 / 60 + 2 / 3600, 34 + 55 / 60 + 28 / 3600)
            source = 'jiudianxia'
            note = '项目提供的坝址；坐标基准待核。'
        facilities.append(dict(id=ident, name=name, longitude=round(point[0], 5), latitude=round(point[1], 5),
                               kind='水库' if name.endswith('水库') else '水利枢纽' if name.endswith('枢纽') else '水电站',
                               river=river, region=region, sourceUrl=source_url(source), sourceId=source,
                               note=note, gdwId=gdw_id))
    # 海甸峡尚无可验证坝址时，只给用户资料原范围及其中心。
    facilities.insert(1, dict(id='haidianxia', name='海甸峡水电站', longitude=103 + 48.5/60, latitude=35 + 5.916667/60,
                              bounds=[103.75, 35 + 5/60, 103 + 52/60, 35 + 6/60 + 50/3600],
                              kind='资料范围', river='洮河', region='甘肃', sourceId='jiudianxia',
                              sourceUrl=source_url('jiudianxia'), note='地图标注为资料范围中心，坝址待核。'))
    metadata['gdwBarrierCount'] = len(barriers)
    write_json(WEB / 'catalog.json', {'basin': metadata, 'facilities': facilities, 'sources': SOURCES})
    return facilities, barriers


def build_database(metadata, facilities, barriers, basins, basin_geometries, rivers, river_keys):
    directory = REPORT / 'data-local'
    directory.mkdir(parents=True, exist_ok=True)
    final = directory / 'upper-yellow-river.sqlite3'
    temporary = final.with_suffix('.sqlite3.building')
    if temporary.exists():
        raise FileExistsError(f'Prior incomplete database exists: {temporary}')
    with closing(sqlite3.connect(temporary)) as db, db:
        db.executescript("""
            CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE sources (id TEXT PRIMARY KEY, name TEXT, url TEXT, license TEXT);
            CREATE TABLE facilities (id TEXT PRIMARY KEY, name TEXT, longitude REAL, latitude REAL,
                kind TEXT, river TEXT, region TEXT, source_id TEXT REFERENCES sources(id), gdw_id INTEGER,
                note TEXT, bounds_json TEXT);
            CREATE TABLE barrier_inventory (gdw_id INTEGER PRIMARY KEY, longitude REAL, latitude REAL,
                dam_name TEXT, reservoir_name TEXT, river TEXT, quality TEXT, source_fields TEXT);
            CREATE TABLE subbasins (hybas_id INTEGER PRIMARY KEY, next_down INTEGER, endo INTEGER,
                area_km2 REAL, upstream_area_km2 REAL, geometry_wkb BLOB);
            CREATE TABLE river_reaches (hyriv_id INTEGER PRIMARY KEY, next_down INTEGER, strahler INTEGER,
                length_km REAL, upstream_area_km2 REAL, geometry_wkb BLOB);
            CREATE INDEX subbasins_next ON subbasins(next_down);
            CREATE INDEX reaches_next ON river_reaches(next_down);
            CREATE INDEX facilities_river ON facilities(river);
        """)
        db.execute('PRAGMA foreign_keys=ON')
        db.executemany('INSERT INTO metadata VALUES(?,?)', [(k, json.dumps(v, ensure_ascii=False)) for k,v in metadata.items()])
        db.executemany('INSERT INTO sources VALUES(:id,:name,:url,:license)', SOURCES)
        db.executemany('INSERT INTO facilities VALUES(?,?,?,?,?,?,?,?,?,?,?)',
                       [(s['id'], s['name'], s['longitude'], s['latitude'], s['kind'], s['river'], s['region'],
                         s['sourceId'], s.get('gdwId'), s['note'], json.dumps(s['bounds']) if 'bounds' in s else None)
                        for s in facilities])
        db.executemany('INSERT INTO barrier_inventory VALUES(?,?,?,?,?,?,?,?)',
                       [(k,*p,r['DAM_NAME'],r['RES_NAME'],r['RIVER'],r['QUALITY'],json.dumps(r, ensure_ascii=False)) for k,(p,r) in barriers.items()])
        db.executemany('INSERT INTO subbasins VALUES(?,?,?,?,?,?)', [
            (k,basins[k][0]['NEXT_DOWN'],basins[k][0]['ENDO'],basins[k][0]['SUB_AREA'],basins[k][0]['UP_AREA'],g.wkb)
            for k,g in sorted(basin_geometries.items())])
        db.executemany('INSERT INTO river_reaches VALUES(?,?,?,?,?,?)', [
            (k,r['NEXT_DOWN'],r['ORD_STRA'],r['LENGTH_KM'],r['UPLAND_SKM'],shape(g.__geo_interface__).wkb)
            for k in sorted(river_keys) for r,g in (rivers[k],)])
        assert db.execute('PRAGMA integrity_check').fetchone() == ('ok',)
        assert not db.execute('PRAGMA foreign_key_check').fetchall()
    temporary.replace(final)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path(tempfile.gettempdir()) / 'reservoir-twin-hydro-v1')
    parser.add_argument('--download', action='store_true', help='Fetch missing source files from publishers')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    for name, url in RAW_FILES.items():
        path = args.cache / name
        if not path.is_file() or path.stat().st_size == 0:
            if not args.download:
                raise FileNotFoundError(f'Missing {path}. Pass --download to fetch publisher files.')
            temp = path.with_suffix(path.suffix + '.partial')
            urlretrieve(url, temp)
            temp.replace(path)
    metadata, basins, basin_geometries, rivers, river_keys, merged = build_hydro(args.cache)
    facilities, barriers = catalog(args.cache, metadata, merged)
    build_database(metadata, facilities, barriers, basins, basin_geometries, rivers, river_keys)
    print(json.dumps(metadata, ensure_ascii=False))


if __name__ == '__main__':
    main()
