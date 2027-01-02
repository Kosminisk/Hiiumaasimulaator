"""Pack the Hiiumaa part of the Maa- ja Ruumiamet 25 m terrain GeoTIFF.

The output samples share the local metre grid from pack_real_map.py.
Only the compact generated JavaScript is included in the offline game.
"""

import argparse
import base64
import gzip
import json
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import Affine
from rasterio.warp import reproject, Resampling


ORIGIN_LON, ORIGIN_LAT = 22.74703, 58.9975
METRES_LON, METRES_LAT = 57470, 111400
STEP = 50
X0, Z0, X1, Z1 = -41500, -11500, 25000, 35500
NODATA = -32768


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("geotiff", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "src/real-elevation-data.js")
    args = parser.parse_args()
    width, height = (X1 - X0) // STEP + 1, (Z1 - Z0) // STEP + 1
    grid = np.empty((height, width), dtype=np.float32)
    transform = Affine(
        STEP / METRES_LON, 0, ORIGIN_LON + (X0 - STEP / 2) / METRES_LON,
        0, -STEP / METRES_LAT, ORIGIN_LAT - (Z0 - STEP / 2) / METRES_LAT,
    )
    with rasterio.open(args.geotiff) as source:
        if source.crs.to_epsg() != 3301 or source.res != (25, 25):
            raise ValueError("Expected the EPSG:3301, 25 m Estonian terrain model")
        reproject(
            rasterio.band(source, 1), grid,
            dst_crs="EPSG:4326", dst_transform=transform,
            src_nodata=source.nodata, dst_nodata=np.nan,
            resampling=Resampling.bilinear,
        )
    valid = np.isfinite(grid)
    if not valid.any() or not (60 < grid[valid].max() < 80):
        raise ValueError("Unexpected elevation range in the Hiiumaa crop")
    samples = np.full(grid.shape, NODATA, dtype="<i2")
    samples[valid] = np.rint(grid[valid] * 10).astype("<i2")
    header = dict(x=X0, z=Z0, step=STEP, width=width, height=height)
    payload = base64.b64encode(gzip.compress(samples.tobytes(), mtime=0)).decode("ascii")
    args.output.write_text(
        "// Maapinna kõrgusmudel 25 m, Maa- ja Ruumiamet (2021–2024).\n"
        "// https://geoportaal.maaruum.ee/opendata-licence\n"
        f"const realElevationGrid = {json.dumps(header)};\n"
        f'const realElevationData = "{payload}";\n',
        encoding="utf-8", newline="\n",
    )
    print(f"{width} × {height}, {valid.sum():,} valid samples, {len(payload):,} encoded bytes")


if __name__ == "__main__":
    main()
