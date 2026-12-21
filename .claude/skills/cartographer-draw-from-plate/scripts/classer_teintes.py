"""Take the area of one tint on a calibrated plate, for a state the plate shows only by a flat colour (no printed outline).

  O=/Volumes/Acer/atlas-historien/outils
  $O/py classer_teintes.py <plate.jpg> <cone.json> <out.json> --seed=2.4,47.08 --country FRA [--tol 28] [--median 5] [--sea-km 40] [--png <proof.png>]

The plate is reduced by half and median-filtered (the stipple of a tint, the rivers and the labels vanish), the colour at the seed
(a place known to be in the state) is the tint, and the pixels within `tol` of it, connected to the seed, are the state. A tint
is shared with the coastal sea (the wash round a coast is the same green), so the area is limited to the land of `--country`
(Natural Earth) widened by `--sea-km`: the outline goes out to sea a little and the atlas cuts it on its land mask (the coasts are never
followed). Output: the ring in (lon, lat) like extraire_contour.py, so assembler_plan.py takes it. numpy, pillow, shapely, pyproj.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import Polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import caler_conique as C  # noqa: E402
import extraire_contour as X  # noqa: E402
import verifier_calage as V  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402


def tint_mask(rgb: np.ndarray, centre: tuple, tol: float) -> np.ndarray:
    """Find the pixels whose colour is close to a tint.

    Args:
        rgb (numpy.ndarray): picture (h, w, 3) uint8.
        centre (tuple): the tint's (r, g, b).
        tol (float): the largest Euclidean colour distance counted as the tint.

    Returns:
        numpy.ndarray: boolean (h, w).
    """
    return np.linalg.norm(rgb.astype(float) - np.array(centre, dtype=float), axis=-1) <= tol


def green_mask(rgb: np.ndarray, margin: int) -> np.ndarray:
    """Find the greenish pixels: green above both red and blue by at least `margin`, and bright enough not to be ink.

    A distance to one green is too tight for hills and rivers and, widened, leaks into a peach tint that lies between; "green dominates" keeps
    every shade of green and refuses peach (red above green), white paper (no dominance) and ink (dark).

    Args:
        rgb (numpy.ndarray): picture (h, w, 3) uint8.
        margin (int): how far green must exceed red and blue, on the 0-255 scale.

    Returns:
        numpy.ndarray: boolean (h, w).
    """
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    return (g - r >= margin) & (g - b >= margin) & (g > 150)


def peach_mask(rgb: np.ndarray) -> np.ndarray:
    """Find the peach pixels (Poole's tint for England and for the English Aquitaine of 1360): red above green above blue by a middling
    margin, which keeps out the yellows (Castile, Brabant: blue far below green), the greens and the white paper.

    Args:
        rgb (numpy.ndarray): picture (h, w, 3) uint8.

    Returns:
        numpy.ndarray: boolean (h, w).
    """
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    return (r > 190) & (r - g >= 4) & (g - b >= 25) & (g - b <= 50)


def limit_mask(shape: tuple, rings_px: list, grow_px: float) -> np.ndarray:
    """Rasterise rings (in picture pixels) after widening them by a ROUND buffer (a square one would make a stair on every coast).

    Args:
        shape (tuple): (h, w) of the picture.
        rings_px (list): rings as lists of (x, y) pixels.
        grow_px (float): how many pixels to widen the rings; 0 keeps them as they are.

    Returns:
        numpy.ndarray: boolean (h, w), True inside the (widened) rings.
    """
    img = Image.new('L', (shape[1], shape[0]), 0)
    d = ImageDraw.Draw(img)
    for ring in rings_px:
        poly = Polygon(ring)
        if grow_px > 0:
            poly = poly.buffer(grow_px)
        for g in (poly.geoms if poly.geom_type == 'MultiPolygon' else [poly]):
            d.polygon(list(g.exterior.coords), fill=255)
    return np.asarray(img) > 0


def close_polygon(poly: Polygon, radius: float) -> Polygon:
    """Close the pockets of an outline with a ROUND tool: widen it by `radius` then narrow it by the same, so a notch narrower than twice
    the radius is filled and nothing else moves (hills drawn in ink make a darker tint that the green test refuses; they are inside the state).

    Args:
        poly (shapely.geometry.Polygon): the outline, in pixels.
        radius (float): pixels; 0 or less returns the outline unchanged.

    Returns:
        shapely.geometry.Polygon: the closed outline (its largest part if closing split it).
    """
    if radius <= 0:
        return poly
    closed = poly.buffer(radius, 16).buffer(-radius, 16)
    return max(closed.geoms, key=lambda g: g.area) if closed.geom_type == 'MultiPolygon' else closed


def tint_region(rgb: np.ndarray, seed_px: tuple, tol: float, limit: np.ndarray, green_margin: int = 0, with_peach: bool = False) -> tuple:
    """Take the connected area of the seed's tint inside the limit.

    Args:
        rgb (numpy.ndarray): the (reduced, filtered) picture.
        seed_px (tuple): (x, y) of the seed in that picture.
        tol (float): colour tolerance.
        limit (numpy.ndarray): boolean (h, w), the area the state may occupy.
        green_margin (int): when above 0, the tint is every green (see `green_mask`) and `tol` is ignored.
        with_peach (bool): also take the peach pixels (see `peach_mask`) when `green_margin` is on.

    Returns:
        tuple: (boolean region (h, w), the tint's (r, g, b) read at the seed).

    Raises:
        ValueError: if the seed lies outside the limit.
    """
    x, y = seed_px
    if not limit[y, x]:
        raise ValueError('the seed (%d, %d) is outside the limit area' % (x, y))
    centre = tuple(int(v) for v in rgb[y, x])
    base = green_mask(rgb, green_margin) if green_margin > 0 else tint_mask(rgb, centre, tol)
    free = (base | peach_mask(rgb) if with_peach and green_margin > 0 else base) & limit
    if not free[y, x]:
        raise ValueError('the seed pixel is not its own tint')
    return X.fill_inside(~free, seed_px, border_error=False), centre


def main() -> None:
    """Command line: take one state's tint area, write its ring and draw the proof.

    Raises:
        ValueError: when the seed lies outside the limit area.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('plate')
    ap.add_argument('cone_json')
    ap.add_argument('out_json')
    ap.add_argument('--seed', required=True)
    ap.add_argument('--country', required=True)
    ap.add_argument('--tol', type=float, default=28.0)
    ap.add_argument('--median', type=int, default=5)
    ap.add_argument('--green-margin', type=int, default=0, help='take every green (green above red and blue by this much) instead of a distance')
    ap.add_argument('--sea-km', type=float, default=40.0)
    ap.add_argument('--with-peach', action='store_true', help='also take the peach tint (with --green-margin)')
    ap.add_argument('--close', type=int, default=0, help='close the pockets narrower than twice this many pixels with a round tool (half-size picture)')
    ap.add_argument('--png')
    a = ap.parse_args()
    cone = json.load(open(a.cone_json))['cone']
    Image.MAX_IMAGE_PIXELS = None
    full = Image.open(a.plate).convert('RGB')
    half = full.resize((full.width // 2, full.height // 2), Image.LANCZOS).filter(ImageFilter.MedianFilter(a.median))
    rgb = np.asarray(half)
    rings = []
    for r in V.country_rings(a.country):
        xs, ys = C.project(cone, r[:, 0], r[:, 1])
        rings.append(list(zip((xs / 2).tolist(), (ys / 2).tolist())))
    px_per_km = (cone['b'] / 111.2) / 2
    limit = limit_mask(rgb.shape[:2], rings, a.sea_km * px_per_km)
    lon, lat = [float(v) for v in a.seed.split(',')]
    sx, sy = C.project(cone, lon, lat)
    region, centre = tint_region(rgb, (int(sx / 2), int(sy / 2)), a.tol, limit, a.green_margin, a.with_peach)
    poly = close_polygon(X.mask_to_polygon(region, 0), a.close).simplify(1.0)
    ring = [tuple(float(v) for v in C.unproject(cone, 2 * x, 2 * y)) for x, y in poly.exterior.coords]
    area = PG.true_area_km2(PG.polygon(ring))
    json.dump({'crop': None, 'ring': ring, 'areaKm2': area, 'points': len(ring), 'tint': centre}, open(a.out_json, 'w'), indent=1)
    print('teinte %s : %d points, %.0f km2' % (centre, len(ring), area))
    if a.png:
        img = full.copy()
        ImageDraw.Draw(img).line([(2 * x, 2 * y) for x, y in poly.exterior.coords], fill=(0, 0, 255), width=3)
        img.save(a.png)


if __name__ == '__main__':
    main()
