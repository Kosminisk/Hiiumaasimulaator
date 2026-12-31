"""Convert z15 MVT tiles to WGS84 GeoJSON, offline.
Source © OpenStreetMap contributors ODbL 1.0 via Protomaps Basemap / SurvKit.
https://github.com/just1984/survkit-maps/releases/download/v6/estonia_20261223.pmtiles
Python 3.12 with pmtiles==3.8.2 mapbox-vector-tile==2.3.0 shapely==2.2.0 numpy==2.6.0
Run in an empty output directory: python extract_hiiumaa.py /path/to/estonia_20261223.pmtiles
"""

from pmtiles.reader import MmapSource, Reader
import mapbox_vector_tile as mvt, gzip, math, json, sys
import shapely as S, numpy as np
from shapely.geometry import shape, mapping
from collections import defaultdict
import argparse, hashlib

args = argparse.ArgumentParser(
    description="Extract Hiiumaa from the 23 Dec 2026 Protomaps Estonia archive"
)
args.add_argument("archive", help="Path to estonia_20261223.pmtiles")
file = open(args.parse_args().archive, "rb")
if (
    hashlib.file_digest(file, "sha256").hexdigest()
    != "d8dc0331dd86c6aabe3e7d144738395b4651cd059177adab95483af315b8f861"
):
    raise ValueError("Wrong archive or incomplete download")
file.seek(0)
src = Reader(MmapSource(file))
n = 1 << 15


def tile(lon, lat):
    return (lon + 180) / 360 * n, (
        1 - math.asinh(math.tan(math.radians(lat))) / math.pi
    ) * n / 2


def geographic(g):
    def conv(xy):
        xy = xy / (n * 4096)
        return np.stack(
            (
                xy[:, 0] * 360 - 180,
                np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * xy[:, 1])))),
            ),
            axis=1,
        ).round(8)

    return S.transform(g, conv)


def write(stem, items):
    feats = []
    for k, i, p, g in items:
        feats.append(
            dict(
                type="Feature",
                id=i,
                properties=dict(p, source_layer=k),
                geometry=mapping(geographic(g)),
            )
        )
    print(stem, len(feats), flush=True)
    with open(stem + ".geojson", "w") as f:
        json.dump(
            dict(
                type="FeatureCollection",
                copyright="© OpenStreetMap contributors, ODbL 1.0, via Protomaps 2026-12-23",
                features=feats,
            ),
            f,
            ensure_ascii=False,
            separators=(",", ":"),
        )


def read(x, y):
    b = src.get(15, x, y)
    if not b:
        return
    for k, l in mvt.decode(
        gzip.decompress(b), default_options={"y_coord_down": True}
    ).items():
        assert l["extent"] == 4096
        for f in l["features"]:
            g = shape(f["geometry"])
            if not g.is_valid:
                g = S.make_valid(g)
            yield k, f["id"], f["properties"], S.transform(
                g, lambda xy: xy + [x * 4096, y * 4096]
            )


# Selection polygon offshore, including small islets in the SE archipelago.
outline = [
    (21.99, 59.02),
    (22.44, 59.15),
    (22.82, 59.15),
    (23.10, 58.98),
    (23.17, 58.85),
    (23.17, 58.73),
    (22.80, 58.684),
    (22.43, 58.666),
    (22.20, 58.79),
    (21.99, 58.88),
]
clip = S.Polygon(np.array([tile(*p) for p in outline]) * 4096)


def records():
    S.prepare(clip)
    l, b, r, t = (int(c // 4096) for c in clip.bounds)
    for x in range(l, r + 1):
        if x % 10 == 0:
            print(x, r, flush=True)
        for y in range(b, t + 1):
            bounds = S.box(x * 4096, y * 4096, (x + 1) * 4096, (y + 1) * 4096)
            if clip.intersects(bounds):
                yield x, y, read(x, y)


def pieces(g, typ):
    if g.is_empty:
        return
    if g.geom_type == typ:
        yield g
    elif hasattr(g, "geoms"):
        for part in g.geoms:
            yield from pieces(part, typ)


def process():
    polygons = defaultdict(list)
    lines = defaultdict(list)
    points = {}
    land = []
    S.prepare(clip)
    for x, y, items in records():
        bounds = S.box(x * 4096, y * 4096, (x + 1) * 4096, (y + 1) * 4096)
        if not clip.contains(bounds):
            bounds = bounds.intersection(clip)
        for k, i, p, g in items:
            if k == "earth":
                land.append(g)
                continue
            if k == "water" and p.get("kind") == "ocean":
                continue
            if not g.intersects(bounds):
                continue
            sig = tuple(sorted(p.items()))
            if g.geom_type == "Point":
                if k in ("pois", "places", "water"):
                    points[k, i] = (k, i, p, g)
            elif k == "buildings" or (k in ("water", "landuse") and g.area):
                polygons[k, i, sig].append(g)
            elif k in ("roads", "water"):
                if not bounds.contains(g):
                    g = bounds.intersection(g)
                lines[k, sig].extend(pieces(g, "LineString"))
    write("pois", (a for a in points.values() if a[0] != "places"))
    write("places", (a for a in points.values() if a[0] == "places"))
    out = defaultdict(list)
    for (k, i, sig), parts in polygons.items():
        g = max(parts, key=lambda p: p.area)
        # A tile extends beyond its boundary. Prefer one complete copy over merging
        # tiny clipped fragments when their only difference is quantization.
        if len(parts) > 1 and (
            k != "buildings" or not all(g.buffer(1).covers(a) for a in parts)
        ):
            g = S.union_all(parts, grid_size=1)
        for j, part in enumerate(pieces(g, "Polygon")):
            if part.area >= 2:
                out[k].append((k, str(i) + "-" + str(j), dict(sig, source_id=i), part))
    write("buildings", out["buildings"])
    for (k, sig), parts in lines.items():
        # Match endpoints within the MVT rounding error (0.46 m) at tile seams.
        ends = {}

        def snap(a):
            x, y = a
            for axis, (u, v) in enumerate(((x, y), (y, x))):
                if u % 4096:
                    continue
                for dv in (0, -1, 1, -2, 2, -3, 3):
                    if (axis, u, int(v) + dv) in ends:
                        return ends[axis, u, int(v) + dv]
                ends[axis, u, int(v)] = a
            return a

        segs = []
        for line in parts:
            c = list(line.coords)
            c[0] = snap(c[0])
            c[-1] = snap(c[-1])
            if len(c) > 2 or c[0] != c[-1]:
                segs.append(S.LineString(c))
        merged = S.line_merge(S.union_all(segs))
        for part in pieces(merged, "LineString"):
            if part.length >= 1:
                out[k].append((k, len(out[k]), dict(sig), part))
    out["water"] = list({a[3].normalize().wkb: a for a in out["water"]}.values())
    for k in ["roads", "water", "landuse"]:
        write(k, out[k])
    write(
        "forest", (a for a in out["landuse"] if a[2].get("kind") in ("forest", "wood"))
    )
    merged = S.union_all(land, grid_size=1).intersection(clip)
    islands = sorted(pieces(merged, "Polygon"), key=lambda g: -g.area)
    write(
        "land",
        (
            ("earth", i, {"kind": "earth"}, g)
            for i, g in enumerate(islands)
            if g.area >= 3
        ),
    )


if __name__ == "__main__":
    process()
