"""Generate the dock data in real-quays.js from the extract_hiiumaa.py output.

Usage: python tools/make_quays.py /path/to/geojson
© OpenStreetMap contributors, ODbL 1.0, via Protomaps Basemap 2026-12-23.
"""
import json
from pathlib import Path
import sys

import shapely as geo
from shapely.geometry import shape


def features(layer):
    path = Path(sys.argv[1]) / (layer + '.geojson')
    for item in json.loads(path.read_text(encoding='utf-8'))['features']:
        p = item['properties']
        kind = p.get('kind_detail') or p.get('kind')
        if layer != 'land' and kind not in ('pier', 'breakwater', 'quay', 'industrial'):
            continue
        yield kind, geo.transform(shape(item['geometry']), lambda lon, lat:
            ((lon - 22.74703) * 57470, (58.9975 - lat) * 111400), interleaved=False)


def encode(p):
    p = p.simplify(.08)
    return [[round(n, 2) for pt in ring.coords[:-1] for n in pt]
            for ring in [p.exterior, *p.interiors]]


def generate():
    piers, harbour = [], []
    for kind, geom in features('landuse'):
        if kind == 'industrial':
            # Only Heltermaa's mapped port apron, excluding other industrial sites.
            if geom.intersects(geo.Point(17276, 14600)):
                harbour.append(geom)
        else:
            piers.append(geom)

    # Some closed paths are outlines of the same pier polygons. Only the
    # centre lines need a width estimate, matching the game's 3 m walkways.
    lines = [g for kind, g in features('roads') if kind == 'pier' and not g.is_ring]
    decks = geo.union_all(piers + [line.buffer(1.5, cap_style='square') for line in lines])

    # The breakwaters at these ports are part of the coastline, with no
    # separate pier tag. Clip the *land* to approximate inland paving limits.
    # This never covers a harbour basin or extends ground along a ferry route.
    limits = [
        (-12980, 33945, -12880, 34190),  # Sõru ferry ramp and outer mole
        (-12926, 33760, -12815, 33945),  # Sõru marina
        (17075, 14554, 17191, 14685),    # Heltermaa marina
        (17205, 14520, 17394, 14645),    # Heltermaa ferry apron
        (254, -1440, 448, -1170),        # Kärdla
        (1336, 23140, 1539, 23310),      # Orjaku
        (-39692, 8475, -39413, 8712),    # Kalana
        (4135, -276, 4229, -192),        # Roograhu
        (9200, 2374, 9279, 2438),        # Suursadam
    ]
    footprint = geo.union_all(harbour + [geo.box(*box) for box in limits])
    land = geo.union_all([g for _, g in features('land')])
    paving = land.intersection(footprint).difference(decks)
    data = [[encode(p) for p in geo.get_parts(g) if p.area > 1] for g in (paving, decks)]
    print(f'{len(piers)} mapped polygons, {len(lines)} linear piers, '
          f'{len(data[0])} paved land sections, {len(data[1])} merged decks')
    return json.dumps(data, separators=(',', ':'), allow_nan=False)


if __name__ == '__main__':
    target = Path(__file__).resolve().parents[1] / 'src/real-quays.js'
    prefix, suffix = target.read_text(encoding='utf-8').split('  const surfaces = ')
    suffix = suffix.split(';', 1)[1]
    target.write_text(prefix + '  const surfaces = ' + generate() + ';' + suffix, encoding='utf-8')
