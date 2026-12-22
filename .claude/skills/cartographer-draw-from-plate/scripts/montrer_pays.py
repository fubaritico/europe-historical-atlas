"""Show countries traced on a plate over the atlas's own relief, in the SAME Web Mercator frame (same north-west and
south-east corners as the atlas's heightmap), one country added at a time, one colour each.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py montrer_pays.py <out dir> <country.json> [<country.json> ...] [--crop w,s,e,n] [--scale 2]

Each country.json is what suivre_ligne.py writes (`country`, `ringLonLat`). Writes <out dir>/montrer-<n>-<name>.png for
each step (n countries drawn so far) and montrer-final.png. The frame is read from the atlas's heightmap json
(packages/atlas/public/heightmaps/europe-dem-z6-1920.json): width, height, bbox; its binary is int16 little-endian metres,
v linear in Mercator y (packages/core/src/geo/mercator.ts). --crop keeps the same projection and shows only that box.
numpy and pillow.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import REPO  # noqa: E402

import argparse
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw

HEIGHTMAPS = f'{REPO}/packages/atlas/public/heightmaps'
DEM = 'europe-dem-z6-1920'
COLOURS = [(220, 40, 40), (40, 90, 220), (240, 170, 20), (30, 160, 80), (150, 60, 190), (20, 170, 190), (230, 90, 150), (110, 110, 110)]


def merc_y(lat_deg: float) -> float:
    """Web Mercator y of a latitude, the same formula as packages/core/src/geo/mercator.ts.

    Args:
        lat_deg (float): latitude in degrees; clamped to +/-85.05112878.

    Returns:
        float: the projected y in radians of projected space, north positive.
    """
    lat = min(85.05112878, max(-85.05112878, lat_deg))
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


class Frame:
    """The atlas heightmap's frame: converts (lon, lat) to pixels of a picture that has the same north-west and south-east corners.

    Attributes:
        west, east, south, north (float): the heightmap's bounds in degrees.
        w, h (int): the picture's width and height in pixels (the grid's size times `scale`).
    """

    def __init__(self, meta: dict, scale: int):
        """Build the frame from a heightmap's metadata.

        Args:
            meta (dict): the heightmap json: 'width', 'height' and 'bbox' {west, south, east, north}.
            scale (int): picture pixels per grid pixel.
        """
        self.west, self.east = meta['bbox']['west'], meta['bbox']['east']
        self.south, self.north = meta['bbox']['south'], meta['bbox']['north']
        self.w, self.h = meta['width'] * scale, meta['height'] * scale
        self.y_north, self.y_south = merc_y(self.north), merc_y(self.south)

    def to_px(self, lon: float, lat: float):
        """Project a point into the frame.

        Args:
            lon (float): longitude in degrees.
            lat (float): latitude in degrees.

        Returns:
            tuple: (x, y) in pixels; (0, 0) is the north-west corner, (w, h) the south-east one; y is linear in Mercator y, not in latitude.
        """
        return ((lon - self.west) / (self.east - self.west) * self.w,
                (self.y_north - merc_y(lat)) / (self.y_north - self.y_south) * self.h)


def load_relief(scale: int):
    """Render the atlas's relief as a hillshaded picture.

    Reads the int16 little-endian metres grid, shades it (light from the north-west, vertical exaggeration 8) and paints land in beige-brown by altitude and sea (altitude <= 0) pale blue.

    Args:
        scale (int): picture pixels per grid pixel (1 gives the grid's own 1920 x 1745).

    Returns:
        tuple: (PIL.Image.Image in RGB, Frame).
    """
    meta = json.load(open(os.path.join(HEIGHTMAPS, DEM + '.json')))
    z = np.fromfile(os.path.join(HEIGHTMAPS, DEM + '.bin'), dtype='<i2').reshape(meta['height'], meta['width']).astype(float)
    lats = np.array([math.degrees(2 * math.atan(math.exp(merc_y(meta['bbox']['north']) -
                     (merc_y(meta['bbox']['north']) - merc_y(meta['bbox']['south'])) * (r + 0.5) / meta['height'])) - math.pi / 2)
                     for r in range(meta['height'])])
    metres_per_px = (meta['bbox']['east'] - meta['bbox']['west']) / meta['width'] * 111320.0 * np.cos(np.radians(lats))
    dzdy, dzdx = np.gradient(z)
    dzdx = dzdx / metres_per_px[:, None]
    dzdy = dzdy / metres_per_px[:, None]
    slope = np.arctan(8.0 * np.hypot(dzdx, dzdy))                      # vertical exaggeration 8
    aspect = np.arctan2(-dzdx, dzdy)
    az, zen = math.radians(315), math.radians(45)
    shade = np.clip(math.cos(zen) * np.cos(slope) + math.sin(zen) * np.sin(slope) * np.cos(az - aspect), 0, 1)
    land = np.clip(z / 2500.0, 0, 1)[..., None]
    base = (1 - land) * np.array([232, 226, 200.0]) + land * np.array([160, 130, 100.0])
    rgb = base * (0.55 + 0.45 * shade[..., None])
    rgb[z <= 0] = (205, 222, 235)
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    frame = Frame(meta, scale)
    return img.resize((frame.w, frame.h), Image.BICUBIC), frame


def draw_country(img: Image.Image, frame: Frame, name: str, ring_lonlat, colour) -> Image.Image:
    """Paint one country on a picture: translucent fill, solid outline, name at its centroid.

    Args:
        img (PIL.Image.Image): the picture to draw on.
        frame (Frame): converts (lon, lat) to the picture's pixels.
        name (str): label written at the centroid.
        ring_lonlat (Sequence): (lon, lat) vertices of the country's outline.
        colour (tuple): (r, g, b) of the country.

    Returns:
        PIL.Image.Image: a new RGB picture with the country painted.
    """
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    pts = [frame.to_px(lon, lat) for lon, lat in ring_lonlat]
    d.polygon(pts, fill=colour + (90,), outline=colour + (255,))
    d.line(pts + [pts[0]], fill=colour + (255,), width=max(2, frame.w // 1500))
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    d.text((cx, cy), name, fill=(0, 0, 0, 255))
    return Image.alpha_composite(img.convert('RGBA'), layer).convert('RGB')


def main() -> None:
    """Draw the relief, then each country in turn, writing one picture per step.

    Usage: see the module docstring. Writes montrer-<n>-<name>.png for each country and montrer-final.png.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('countries', nargs='+')
    ap.add_argument('--crop', help='w,s,e,n in degrees: show only this box (same projection)')
    ap.add_argument('--scale', type=int, default=2)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    img, frame = load_relief(a.scale)
    box = None
    if a.crop:
        w, s, e, n = [float(v) for v in a.crop.split(',')]
        x0, y0 = frame.to_px(w, n)
        x1, y1 = frame.to_px(e, s)
        box = (int(x0), int(y0), int(x1), int(y1))
    for i, path in enumerate(a.countries, 1):
        c = json.load(open(path))
        img = draw_country(img, frame, c['country'], c['ringLonLat'], COLOURS[(i - 1) % len(COLOURS)])
        out = img.crop(box) if box else img
        out.save(os.path.join(a.out, 'montrer-%02d-%s.png' % (i, c['country'])))
    (img.crop(box) if box else img).save(os.path.join(a.out, 'montrer-final.png'))
    print('%d pays dessinés dans %s (cadre %dx%d, coins %s %s → %s %s)' % (
        len(a.countries), a.out, frame.w, frame.h, frame.west, frame.north, frame.east, frame.south))


if __name__ == '__main__':
    main()
