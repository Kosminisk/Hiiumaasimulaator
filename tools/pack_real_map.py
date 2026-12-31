"""Pack the Hiiumaa extract. Run only on a data update (see docs/kaart.md)."""
import base64
import gzip
import json
from pathlib import Path
import sys
from collections import defaultdict
from statistics import median
from shapely.geometry import shape
from shapely import transform

directory = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'src/real-data.js'


def features(name):
    for item in json.loads((directory / f'{name}.geojson').read_text())['features']:
        geom = transform(shape(item['geometry']), lambda lon, lat: (
            (lon - 22.74703)*57470, (58.9975 - lat)*111400), interleaved=False)
        if not geom.is_empty:
            yield item.get('id', 0), item['properties'], geom


def line(points):
    return [round(c, 2) for pt in points for c in pt]


def rings(polygon):
    return [line(r.coords[:-1]) for r in [polygon.exterior, *polygon.interiors]]


def polygons(name, precision):
    return [rings(g.simplify(precision)) for _, p, g in features(name) if g.geom_type == 'Polygon' and p.get('kind') != 'reef']


def main():
    buildings, roads, names = [], [], {}
    # Negative values identify estimates. Prefer the median for comparable
    # footprints in the same 2 km cell, then use the island-wide size class.
    measured = defaultdict(list)
    classes = []
    for fid, props, g in features('buildings'):
        assert g.geom_type == 'Polygon'
        height = props.get('height') or 0
        area_class = sum(g.area > size for size in (20, 40, 65, 110, 180, 300, 600, 1200))
        key = (area_class, int(g.centroid.x // 2000), int(g.centroid.y // 2000))
        classes.append(key)
        if height > 0:
            measured[key].append(height)
            measured[area_class].append(height)
        buildings.append([int(props.get('source_id', fid)) % (1 << 44), height, *rings(g)])
    estimates = {key: median(group) for key, group in measured.items() if len(group) >= 5}
    for key, row in zip(classes, buildings):
        if not row[1]:
            row[1] = -estimates.get(key, estimates[key[0]])
    for layer in ('roads', 'water'):
        for _, p, g in features(layer):
            if g.geom_type != 'LineString' or p.get('kind') in ('rail', 'ferry'):
                continue
            roads.append([p.get('kind_detail') or p.get('kind'), *line(g.simplify(.18).coords)])
    marinas = []
    for layer in ('places', 'pois'):
        for _, p, g in features(layer):
            name = p.get('name:et') or p.get('name')
            if name and len(name) < 70:
                pt = g.representative_point()
                point = [round(pt.x, 1), round(pt.y, 1)]
                if p.get('kind') in ('harbour', 'marina'):
                    names[name] = point  # Prefer the berth over the bus stop.
                    if p.get('kind') == 'marina' and 'ehitamisel' not in name:
                        marinas.append(name)
                else:
                    names.setdefault(name, point)
    areas = defaultdict(list)
    kinds = {'beach','grass','grassland','pitch','park','commercial','industrial',
             'village_green','cemetery','farmland','meadow','scrub','sand','allotments'}
    for _, props, geom in features('landuse'):
        kind = props.get('kind')
        if kind in kinds and geom.geom_type == 'Polygon':
            areas[kind].append(rings(geom.simplify(.35)))
    data = dict(areas=areas, marinas=marinas, buildings=buildings, roads=roads, names=names, water=polygons('water', .25),
                land=polygons('land', .25), woods=polygons('forest', 2))
    print({k:len(v) for k,v in data.items()})
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
    encoded = base64.b64encode(gzip.compress(payload, compresslevel=7, mtime=0)).decode()
    output.write_text('// © OpenStreetMap contributors, ODbL 1.0 via Protomaps. See docs/kaart.md.\n'
                      f'const realMapData = "{encoded}";\n')


if __name__ == '__main__':
    main()
