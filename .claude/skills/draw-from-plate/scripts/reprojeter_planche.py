"""Reproject a calibrated plate into the working frame (Web Mercator, the Cartographer's), so it can be looked at under, or beside, a plan.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py reprojeter_planche.py <cone.json> <out.png> [--crop=-14,30,50,72] [--px 2600] [--under <plan.png>] [--mix 0.5]

`cone.json` is written by caler_conique.py (a cone) or by caler_grille.py (a polynomial: it is inverted by projection_planche.py). A
calibration file may also carry `frame` [x_left, y_top, x_right, y_bottom], `exclude` (rectangles of the plate left white: an inset, a legend)
and `overflow` (false: nothing outside the frame is kept, for a plate whose margins hold other maps). For every pixel of the output window the script asks where that (lon, lat) lies on the plate
(the fitted cone) and takes the colour there (bilinear). Pixels that fall outside the plate's printed frame are left white. The window is
the same as `rendre_plan.py --crop`, so the two pictures are the same size and line up. With `--under`, the plate is blended over a picture
made by rendre_plan.py of the same window and width (its 56-pixel header kept), `--mix` being the plate's share.
numpy, pillow.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import caler_conique as C  # noqa: E402
import projection_planche as P  # noqa: E402

HEADER = 56            # the header band rendre_plan.py puts above its picture


def merc_y(lat_deg):
    """Mercator ordinate of a latitude (radians of the projected sphere).

    Args:
        lat_deg (float | numpy.ndarray): latitude(s) in degrees.

    Returns:
        float | numpy.ndarray: ln(tan(45 deg + lat / 2)).
    """
    return np.log(np.tan(np.pi / 4 + np.radians(lat_deg) / 2))


def inv_merc_y(y):
    """Latitude of a Mercator ordinate: the inverse of `merc_y`.

    Args:
        y (float | numpy.ndarray): Mercator ordinate(s).

    Returns:
        float | numpy.ndarray: latitude(s) in degrees.
    """
    return np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)


def window_grid(crop: str, px_width: int) -> tuple:
    """Give the longitude and latitude of every pixel centre of a window.

    Args:
        crop (str): 'west,south,east,north' in degrees.
        px_width (int): width of the picture in pixels; the height follows from the Mercator aspect.

    Returns:
        tuple: (lon, lat), two arrays of shape (height, width).
    """
    w, s, e, n = [float(v) for v in crop.split(',')]
    height = int(round(px_width * (merc_y(n) - merc_y(s)) / math.radians(e - w)))
    lon = w + (np.arange(px_width) + 0.5) / px_width * (e - w)
    y = merc_y(n) - (np.arange(height) + 0.5) / height * (merc_y(n) - merc_y(s))
    return np.tile(lon, (height, 1)), np.tile(inv_merc_y(y)[:, None], (1, px_width))


TINT = 24        # a pixel whose channels differ by more than this is a colour of the map, not paper or ink


def sample(plate: np.ndarray, x: np.ndarray, y: np.ndarray, frame: list, exclude: tuple = (), overflow: bool = True) -> np.ndarray:
    """Read a plate at fractional pixels (bilinear). Inside the printed frame every pixel is kept; outside it only the tinted ones are
    (a map overflows its frame — Portugal and Norway on Poole's plate — and that overflow is the map), the paper and the frame lines
    are white.

    Args:
        plate (numpy.ndarray): the plate, shape (h, w, 3), uint8.
        x (numpy.ndarray): pixel x, any shape.
        y (numpy.ndarray): pixel y, same shape.
        frame (list): [x_left, y_top, x_right, y_bottom] — the inner frame.
        exclude (tuple): rectangles [x0, y0, x1, y1] of the plate that are never read (an inset, a legend): white.
        overflow (bool): keep the tinted pixels outside the frame (default True); False for a plate whose margins hold other maps.

    Returns:
        numpy.ndarray: shape x.shape + (3,), uint8.
    """
    h, w = plate.shape[:2]
    on_plate = (x >= 0) & (x <= w - 1.001) & (y >= 0) & (y <= h - 1.001)
    inside = (x >= frame[0]) & (x <= frame[2]) & (y >= frame[1]) & (y <= frame[3])
    xc, yc = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    x0, y0 = np.floor(xc).astype(int), np.floor(yc).astype(int)
    fx, fy = (xc - x0)[..., None], (yc - y0)[..., None]
    p = plate.astype(float)
    out = (p[y0, x0] * (1 - fx) * (1 - fy) + p[y0, x0 + 1] * fx * (1 - fy) + p[y0 + 1, x0] * (1 - fx) * fy + p[y0 + 1, x0 + 1] * fx * fy)
    tinted = (out.max(axis=-1) - out.min(axis=-1)) > TINT
    keep = on_plate & (inside | (tinted if overflow else False))
    for x0, y0, x1, y1 in exclude:
        keep &= ~((x >= x0) & (x <= x1) & (y >= y0) & (y <= y1))
    out[~keep] = 255.0
    return out.round().astype(np.uint8)


def reproject(cone, plate: np.ndarray, crop: str, px_width: int, frame: list, exclude: tuple = (), overflow: bool = True) -> np.ndarray:
    """Reproject a plate into the window.

    Args:
        cone (dict | callable): the six numbers from caler_conique.py, or a function (lon, lat) -> (x, y) from `projection_planche.make_projector`.
        plate (numpy.ndarray): the plate, (h, w, 3) uint8.
        crop (str): 'west,south,east,north' in degrees.
        px_width (int): width of the output in pixels.
        frame (list): the plate's inner frame [x_left, y_top, x_right, y_bottom].
        exclude (tuple): rectangles of the plate left white, as in `sample`.
        overflow (bool): as in `sample`.

    Returns:
        numpy.ndarray: the window's picture, (height, px_width, 3) uint8.
    """
    lon, lat = window_grid(crop, px_width)
    project = cone if callable(cone) else (lambda lo, la: C.project(cone, lo, la))
    x, y = project(lon, lat)
    return sample(plate, x, y, frame, exclude, overflow)


def main() -> None:
    """Command line: reproject a plate and, if asked, blend it under a plan picture.

    Raises:
        FileNotFoundError: if the cone file, the plate or the `--under` picture is missing.
        ValueError: if the `--under` picture does not have the window's size (same --crop and --px as rendre_plan.py are needed).
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('cone_json')
    ap.add_argument('out_png')
    ap.add_argument('--crop', default='-14,30,50,72')
    ap.add_argument('--px', type=int, default=2600)
    ap.add_argument('--under')
    ap.add_argument('--mix', type=float, default=0.5)
    a = ap.parse_args()
    spec = json.load(open(a.cone_json))
    Image.MAX_IMAGE_PIXELS = None
    plate = np.asarray(Image.open(spec['image']).convert('RGB'))
    frame = spec.get('frame', [262, 128, 3934, 2840])
    warped = reproject(P.make_projector(spec), plate, a.crop, a.px, frame, spec.get('exclude', ()), spec.get('overflow', True))
    if a.under:
        base = np.asarray(Image.open(a.under).convert('RGB')).astype(float)
        if base.shape[1] != warped.shape[1] or abs(base.shape[0] - HEADER - warped.shape[0]) > 2:
            raise ValueError('the picture under the plate is %dx%d, the window is %dx%d: same --crop and --px as rendre_plan.py' % (
                base.shape[1], base.shape[0] - HEADER, warped.shape[1], warped.shape[0]))
        top = base[HEADER:HEADER + warped.shape[0]]
        top[:] = (1 - a.mix) * top + a.mix * warped[:top.shape[0]]
        Image.fromarray(base.round().astype(np.uint8)).save(a.out_png)
    else:
        Image.fromarray(warped).save(a.out_png)
    print('écrit :', a.out_png, file=sys.stderr)


if __name__ == '__main__':
    main()
