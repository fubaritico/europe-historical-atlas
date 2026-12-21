"""Extract the outline of a state from a reprojected plate, when the plate prints that outline as a line of one colour (Poole's red
line round the Holy Roman Empire).

  O=/Volumes/Acer/atlas-historien/outils
  $O/py extraire_contour.py <picture.png> <out.json> --seed=10.5,51.0 --cone <cone.json> [--colour 220,30,40] [--tol 90] [--close 0] [--png <proof.png>]
  $O/py extraire_contour.py <warped.png> <out.json> --seed=10.5,51.0 --crop=-14,30,50,72 [...]

Preferably on the PLATE itself (`--cone`, from caler_conique.py): there the printed line is whole and sharp, and each vertex of the outline is
turned into (lon, lat) by the fitted cone. On a reprojected picture (`--crop`) the resampling breaks the thin line into pieces. The pixels near the colour are the line; the area inside it is found by
filling from a seed place given in (lon, lat) — a place known to lie inside the state; the filled area plus the line's half width is the state.
If the fill leaks (the line has a gap), the script STOPS with an error and says where: it never hands back a shape that is not closed.
Output: the ring in (lon, lat), its geodesic area in km2, and the line's width in pixels. numpy, pillow, shapely.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import reprojeter_planche as R  # noqa: E402
import caler_conique as C  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402


class OutlineNotClosed(Exception):
    """The line has a gap: filling from the seed reached the edge of the picture."""


def line_mask(rgb: np.ndarray, colour: tuple, tol: float) -> np.ndarray:
    """Find the pixels of the printed line.

    Args:
        rgb (numpy.ndarray): picture, (h, w, 3) uint8.
        colour (tuple): the line's (r, g, b).
        tol (float): the largest Euclidean colour distance still counted as the line.

    Returns:
        numpy.ndarray: boolean array (h, w), True on the line.
    """
    return np.linalg.norm(rgb.astype(float) - np.array(colour, dtype=float), axis=-1) <= tol


def close_gaps(mask: np.ndarray, k: int) -> np.ndarray:
    """Thicken the line by `k` pixels each side so a small gap (a word printed over the line) closes.

    Args:
        mask (numpy.ndarray): boolean (h, w), True on the line.
        k (int): pixels added on each side; 0 returns the mask unchanged. A gap of up to 2 * k pixels closes.

    Returns:
        numpy.ndarray: the thickened mask.
    """
    if k <= 0:
        return mask
    return np.asarray(Image.fromarray((mask * 255).astype(np.uint8), 'L').filter(ImageFilter.MaxFilter(2 * k + 1))) > 0


def free_runs(mask: np.ndarray) -> list:
    """Cut every row of the picture into runs of free pixels (not on the line).

    Args:
        mask (numpy.ndarray): boolean (h, w), True on the line.

    Returns:
        list: for each row, a list of (x_start, x_end) with x_end exclusive.
    """
    rows = []
    for y in range(mask.shape[0]):
        edges = np.diff(np.concatenate([[1], mask[y].astype(np.int8), [1]]))
        rows.append(list(zip(np.where(edges == -1)[0].tolist(), np.where(edges == 1)[0].tolist())))
    return rows


def fill_inside(mask: np.ndarray, seed_px: tuple, border_error: bool = True) -> np.ndarray:
    """Fill the area round a seed, bounded by the line: the runs of free pixels connected to the seed's run, row to row.

    Args:
        mask (numpy.ndarray): boolean (h, w), True on the line.
        seed_px (tuple): (x, y) of a pixel inside the outline, not on the line.
        border_error (bool): True (default) raises when the fill reaches the picture's border (an outline with a gap); False returns the
            connected area as it is (used to take a region of one tint, which may well touch the border).

    Returns:
        numpy.ndarray: boolean (h, w), True on the filled area (the line itself excluded).

    Raises:
        ValueError: if the seed is outside the picture or on the line.
        OutlineNotClosed: if `border_error` and the fill reaches the picture's border.
    """
    h, w = mask.shape
    x, y = seed_px
    if not (0 <= x < w and 0 <= y < h):
        raise ValueError('the seed (%s, %s) is outside the picture' % (x, y))
    if mask[y, x]:
        raise ValueError('the seed (%s, %s) is on the line, not inside it' % (x, y))
    rows = free_runs(mask)
    start = next(r for r in rows[y] if r[0] <= x < r[1])
    seen = {(y, start)}
    stack = [(y, start)]
    while stack:
        yy, (x0, x1) = stack.pop()
        if border_error and (yy in (0, h - 1) or x0 == 0 or x1 == w):
            raise OutlineNotClosed('the fill from the seed reached the picture border at row %d (columns %d-%d): the line has a gap' % (yy, x0, x1))
        for ny in (yy - 1, yy + 1):
            if not 0 <= ny < h:
                continue
            for r in rows[ny]:
                if r[0] < x1 and x0 < r[1] and (ny, r) not in seen:
                    seen.add((ny, r))
                    stack.append((ny, r))
    filled = np.zeros((h, w), dtype=bool)
    for yy, (x0, x1) in seen:
        filled[yy, x0:x1] = True
    return filled


def mask_to_polygon(filled: np.ndarray, grow: int) -> Polygon:
    """Vectorise a filled area into its outline, grown by the half width of the line.

    Args:
        filled (numpy.ndarray): boolean (h, w).
        grow (int): how many pixels to grow the area (half the line's width); 0 keeps it as is.

    Returns:
        shapely.geometry.Polygon: the largest outline (holes kept), in pixel coordinates.
    """
    if grow > 0:
        img = Image.fromarray((filled * 255).astype(np.uint8), 'L').filter(ImageFilter.MaxFilter(2 * grow + 1))
        filled = np.asarray(img) > 0
    boxes = []
    for y in range(filled.shape[0]):
        row = filled[y]
        if not row.any():
            continue
        edges = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
        for x0, x1 in zip(np.where(edges == 1)[0], np.where(edges == -1)[0]):
            boxes.append(box(x0, y, x1, y + 1))
    union = unary_union(boxes)
    return max(union.geoms, key=lambda g: g.area) if union.geom_type == 'MultiPolygon' else union


def pixel_to_lonlat(x: float, y: float, crop: str, width: int, height: int) -> tuple:
    """Convert a pixel of a reprojected window to (lon, lat).

    Args:
        x (float): pixel x (a pixel's left edge is its integer coordinate).
        y (float): pixel y.
        crop (str): 'west,south,east,north' of the window.
        width (int): the picture's width in pixels.
        height (int): the picture's height in pixels.

    Returns:
        tuple: (lon, lat) in degrees.
    """
    w, s, e, n = [float(v) for v in crop.split(',')]
    lon = w + x / width * (e - w)
    lat = float(R.inv_merc_y(R.merc_y(n) - y / height * (R.merc_y(n) - R.merc_y(s))))
    return lon, lat


def lonlat_to_pixel(lon: float, lat: float, crop: str, width: int, height: int) -> tuple:
    """Convert (lon, lat) to a pixel of a reprojected window (the inverse of `pixel_to_lonlat`).

    Args:
        lon (float): longitude in degrees.
        lat (float): latitude in degrees.
        crop (str): 'west,south,east,north' of the window.
        width (int): the picture's width in pixels.
        height (int): the picture's height in pixels.

    Returns:
        tuple: (x, y) integer pixel.
    """
    w, s, e, n = [float(v) for v in crop.split(',')]
    x = (lon - w) / (e - w) * width
    y = (R.merc_y(n) - R.merc_y(lat)) / (R.merc_y(n) - R.merc_y(s)) * height
    return int(x), int(y)


def main() -> None:
    """Command line: extract one state's outline, write it, print its area, and draw the proof.

    Raises:
        OutlineNotClosed: when the printed line has a gap.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('warped')
    ap.add_argument('out_json')
    ap.add_argument('--crop', default='-14,30,50,72')
    ap.add_argument('--cone', help='cone.json of the plate (caler_conique.py): the picture is then the plate itself')
    ap.add_argument('--seed', required=True)
    ap.add_argument('--colour', default='220,30,40')
    ap.add_argument('--tol', type=float, default=90.0)
    ap.add_argument('--close', type=int, default=0, help='pixels added each side of the line to close small gaps (0: none)')
    ap.add_argument('--png')
    a = ap.parse_args()
    rgb = np.asarray(Image.open(a.warped).convert('RGB'))
    h, w = rgb.shape[:2]
    mask = line_mask(rgb, tuple(float(v) for v in a.colour.split(',')), a.tol)
    lon, lat = [float(v) for v in a.seed.split(',')]
    if a.cone:
        cone = json.load(open(a.cone))['cone']
        sx, sy = C.project(cone, lon, lat)
        seed_px = (int(sx), int(sy))
        to_lonlat = lambda x, y: tuple(float(v) for v in C.unproject(cone, x, y))
    else:
        seed_px = lonlat_to_pixel(lon, lat, a.crop, w, h)
        to_lonlat = lambda x, y: pixel_to_lonlat(x, y, a.crop, w, h)
    filled = fill_inside(close_gaps(mask, a.close), seed_px)
    poly = mask_to_polygon(filled, 2 + a.close).simplify(1.0)
    ring = [to_lonlat(x, y) for x, y in poly.exterior.coords]
    area = PG.true_area_km2(PG.polygon(ring))
    json.dump({'crop': a.crop if not a.cone else None, 'ring': ring, 'areaKm2': area, 'points': len(ring)}, open(a.out_json, 'w'), indent=1)
    print('contour : %d points, %.0f km2' % (len(ring), area))
    if a.png:
        img = Image.fromarray(rgb)
        ImageDraw.Draw(img).line([tuple(p) for p in poly.exterior.coords], fill=(0, 160, 0), width=2)
        img.save(a.png)


if __name__ == '__main__':
    main()
