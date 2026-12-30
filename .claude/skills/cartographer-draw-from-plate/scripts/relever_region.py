"""Read a region off a CALIBRATED plate by the colour of its boundary line, and say its area in km2.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py relever_region.py <calage.json> <out.json> --name Portugal --colour green --box x0,y0,x1,y1 [--close 3] [--scale 2]

How: the boundary line is isolated by colour, the gaps of the line are closed by a dilation, the plate is cut into
regions by that line, and the regions inside --box that are not the big outside one are the wanted region (a territory
drawn with inner province lines gives several regions: they are joined). The region is then grown back by the
dilation, vectorised, converted to (lon, lat) by the calibration, and its area is computed on the sphere — the one
number that can be set against what is known (a leak into the neighbour shows at once as a doubled area). Output:
the polygon, the area, the km per working pixel. It does NOT decide the region is right: look at overlay.png and the area.
Colours: green (Poole's Portugal and coasts). Add a rule to COLOURS for another line. numpy, pillow, shapely, pyproj.

STATE (2026-12-10): EXPERIMENTAL, NOT USABLE YET, NO TESTS. On Poole 1902 plate 60, Portugal by its green line gives
83 404 km2 (--close 9) against about 89 000 expected, with whole areas of the east and the Alentejo missing: the line
has gaps wider than the closing can bridge, and the eastern border is drawn in yellow, not green. What it needs: every
boundary colour of the plate (green AND yellow), and the modern coast as the closing on the sea side.
"""
import argparse
import json
import sys
from collections import deque

import numpy as np
from PIL import Image
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import caler_grille as C  # noqa: E402

def hue_sat_val(r, g, b):
    """Convert channel arrays to hue, saturation and value.

    Args:
        r (numpy.ndarray): red channel, 0-255.
        g (numpy.ndarray): green channel, 0-255.
        b (numpy.ndarray): blue channel, 0-255.

    Returns:
        tuple: (hue in degrees 0-360, saturation 0-1, value 0-1), three arrays of the input's shape.
    """
    r, g, b = r / 255.0, g / 255.0, b / 255.0
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    d = mx - mn + 1e-9
    hue = np.where(mx == r, (60 * ((g - b) / d)) % 360, np.where(mx == g, 60 * ((b - r) / d) + 120, 60 * ((r - g) / d) + 240))
    return hue, (mx - mn) / (mx + 1e-9), mx


def _by_hue(lo, hi, smin, vmin):
    """Build a colour rule from a hue window.

    Args:
        lo (float): lower hue bound in degrees; if greater than `hi` the window wraps through 0 (reds and pinks).
        hi (float): upper hue bound (exclusive).
        smin (float): minimum saturation, 0-1.
        vmin (float): minimum value (brightness), 0-1.

    Returns:
        Callable[[ndarray, ndarray, ndarray], ndarray]: a function (r, g, b) -> boolean mask.
    """
    def rule(r, g, b):
        """Apply the hue window to channel arrays.

        Args:
            r (numpy.ndarray): red channel, 0-255.
            g (numpy.ndarray): green channel, 0-255.
            b (numpy.ndarray): blue channel, 0-255.

        Returns:
            numpy.ndarray: boolean mask of the pixels inside the hue window, above the saturation and value floors.
        """
        h, s, v = hue_sat_val(r, g, b)
        inside = (h >= lo) & (h < hi) if lo <= hi else (h >= lo) | (h < hi)
        return inside & (s >= smin) & (v >= vmin)
    return rule


COLOURS = {
    'green': lambda r, g, b: (g > r + 35) & (g > b + 25) & (g < 190),
    'yellow': _by_hue(45, 70, 0.30, 0.8),         # Poole's Castile outline and coast
    'orange': _by_hue(12, 38, 0.35, 0.7),         # Poole's Granada outline
    'pink': _by_hue(320, 12, 0.30, 0.6),          # Poole's Aragon lines (broken: not enough alone)
}


def line_mask(path: str, colour: str, scale: int) -> np.ndarray:
    """Isolate the pixels of one line colour on a plate.

    Args:
        path (str): the plate's image file.
        colour (str): a key of COLOURS ('green', 'yellow', 'orange', 'pink').
        scale (int): reduction factor of the result; a reduced pixel is on if ANY of its source pixels is.

    Returns:
        numpy.ndarray: boolean mask, shape (height // scale, width // scale).
    """
    im = np.asarray(Image.open(path).convert('RGB')).astype(int)
    m = COLOURS[colour](im[..., 0], im[..., 1], im[..., 2])
    h, w = (m.shape[0] // scale) * scale, (m.shape[1] // scale) * scale
    return m[:h, :w].reshape(h // scale, scale, w // scale, scale).max(axis=(1, 3))


def dilate(m: np.ndarray, r: int) -> np.ndarray:
    """Grow a boolean mask by a square structuring element (shifts, no scipy).

    Args:
        m (numpy.ndarray): boolean mask.
        r (int): radius in pixels; the element is (2r + 1) square.

    Returns:
        numpy.ndarray: the dilated mask, a new array.
    """
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out |= np.roll(np.roll(m, dy, axis=0), dx, axis=1)
    return out


def label_regions(blocked: np.ndarray) -> np.ndarray:
    """Label the connected free regions of a mask (4-connectivity, breadth-first).

    Args:
        blocked (numpy.ndarray): boolean mask; True pixels are walls.

    Returns:
        numpy.ndarray: int32 array, 0 on walls, region ids from 1 on free pixels.
    """
    h, w = blocked.shape
    lab = np.zeros((h, w), dtype=np.int32)
    n = 0
    for sy in range(h):
        for sx in range(w):
            if blocked[sy, sx] or lab[sy, sx]:
                continue
            n += 1
            lab[sy, sx] = n
            q = deque([(sy, sx)])
            while q:
                y, x = q.popleft()
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not blocked[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = n
                        q.append((ny, nx))
    return lab


def vectorise(mask: np.ndarray, scale: int):
    """Turn a boolean mask into a polygon by uniting its horizontal runs.

    Args:
        mask (numpy.ndarray): boolean mask in working pixels.
        scale (int): working pixel to ORIGINAL pixel factor; the polygon is in original pixels.

    Returns:
        shapely.geometry.base.BaseGeometry: union of one rectangle per run.
    """
    rects = []
    for y in range(mask.shape[0]):
        row = mask[y]
        xs = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(int), [0]])))
        for a, b in zip(xs[0::2], xs[1::2]):
            rects.append(box(a * scale, y * scale, b * scale, (y + 1) * scale))
    return unary_union(rects)


def area_km2(ring_lonlat: np.ndarray) -> float:
    """Area of a ring on the WGS84 ellipsoid.

    Args:
        ring_lonlat (numpy.ndarray): (lon, lat) vertices, shape (n, 2); need not be closed.

    Returns:
        float: area in square kilometres (absolute value).
    """
    from pyproj import Geod
    return abs(Geod(ellps='WGS84').polygon_area_perimeter(ring_lonlat[:, 0], ring_lonlat[:, 1])[0]) / 1e6


def main() -> None:
    """Read one region off a calibrated plate by the colour of its line (EXPERIMENTAL, see the module docstring).

    Usage: relever_region.py <calage.json> <out.json> --name N --colour C --box x0,y0,x1,y1 [--close R] [--scale S].
    Writes the rings in (lon, lat) and in pixels, the area, and `<out>-overlay.png`; exits 1 when no closed region lies in the box.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('calage')
    ap.add_argument('out')
    ap.add_argument('--name', required=True)
    ap.add_argument('--colour', required=True, choices=sorted(COLOURS))
    ap.add_argument('--box', required=True, help='x0,y0,x1,y1 in ORIGINAL plate pixels: where the wanted region lies')
    ap.add_argument('--close', type=int, default=3, help='dilation (working pixels) that closes the gaps of the line')
    ap.add_argument('--scale', type=int, default=2, help='reduction factor of the working image')
    a = ap.parse_args()
    cal = json.load(open(a.calage))
    x0, y0, x1, y1 = [float(v) for v in a.box.split(',')]
    mask = dilate(line_mask(cal['image'], a.colour, a.scale), a.close)
    lab = label_regions(mask)
    sizes = np.bincount(lab.ravel())
    outside = int(np.argmax(sizes[1:]) + 1)
    ys, xs = np.nonzero(lab)
    keep = []
    for rid in range(1, lab.max() + 1):
        if rid == outside:
            continue
        yy, xx = np.nonzero(lab == rid)
        cx, cy = xx.mean() * a.scale, yy.mean() * a.scale
        if x0 <= cx <= x1 and y0 <= cy <= y1 and len(yy) > 50:
            keep.append(rid)
    if not keep:
        print('ERREUR : aucune région fermée dans la boîte — la ligne a des trous trop grands (augmenter --close) ou la boîte est mauvaise',
              file=sys.stderr)
        sys.exit(1)
    region = np.isin(lab, keep)
    region = dilate(region, a.close)
    geom = vectorise(region, a.scale).buffer(0)
    parts = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]      # every part: none is dropped
    parts = [p.simplify(1.0) for p in parts if p.area > 0]
    coef = np.array(cal['coef'])
    rings_px = [np.array(p.exterior.coords) for p in parts]
    rings_ll = [C.apply(coef, r, cal['degree']) for r in rings_px]
    area = sum(area_km2(r) for r in rings_ll)
    json.dump({'name': a.name, 'plate': cal['image'], 'areaKm2': area, 'kmPerWorkingPixel': 0.4 * a.scale,
               'regionsJoined': len(keep), 'parts': len(parts),
               'ringsLonLat': [r.tolist() for r in rings_ll], 'ringsPixels': [r.tolist() for r in rings_px]}, open(a.out, 'w'), indent=1)
    im = Image.open(cal['image']).convert('RGB')
    from PIL import ImageDraw
    for r in rings_px:
        ImageDraw.Draw(im).line([tuple(p) for p in r], fill=(255, 0, 255), width=4)
    im.resize((im.width // 2, im.height // 2)).save(a.out.rsplit('.', 1)[0] + '-overlay.png')
    print('%s : %d région(s) jointe(s) en %d partie(s), surface %.0f km2' % (a.name, len(keep), len(parts), area))


if __name__ == '__main__':
    main()
