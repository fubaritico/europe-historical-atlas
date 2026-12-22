"""Check a calibration made by caler_grille.py against something that is NOT its graticule: today's coastline and the
Portugal–Spain border, drawn on the plate, then looked at in enlarged crops.

  O=/Volumes/Acer/atlas-historien/outils; $O/py verifier_calage.py <calage.json> <out dir> [lon,lat,name ...]

Writes <out dir>/verif-<name>.png for each named place (a 600 px crop of the plate, modern outline in red = Portugal,
blue = Spain), and prints where the plate's own graticule says each place is. The modern borders are Natural Earth
admin-1 (public domain) from the disk's geodata. The Portugal–Spain border has moved little since 1297 (Alcañices);
the coast has moved by kilometres in places (silting, polders): a gap of a few km there is the sea's, not the
calibration's. Draws nothing on the original image file.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import shape
from shapely.ops import unary_union

NE = f'{ARCHIVE}/outils/geodata/naturalearth/ne_10m_admin_1.geojson'
DEFAULT_PLACES = ['-8.9969,37.0225,cap-saint-vincent', '3.3157,42.3195,cap-de-creus', '-5.35,36.14,gibraltar',
                  '-9.2667,42.8833,finisterre', '-0.3763,39.4699,valence', '-7.0,38.1,frontiere-guadiana']


def lonlat_design(ll: np.ndarray, degree: int) -> np.ndarray:
    """Build the design matrix of the INVERSE polynomial, (lon, lat) to pixel.

    Args:
        ll (numpy.ndarray): (lon, lat) rows, shape (n, 2).
        degree (int): polynomial degree.

    Returns:
        numpy.ndarray: shape (n, terms); lon is centred on -3 and scaled by 6, lat centred on 40 and scaled by 4.
    """
    x, y = (ll[:, 0] + 3.0) / 6.0, (ll[:, 1] - 40.0) / 4.0
    return np.stack([x ** i * y ** j for i in range(degree + 1) for j in range(degree + 1 - i)], axis=1)


def inverse_model(cal: dict):
    """Fit the inverse of a calibration from its own control points.

    Args:
        cal (dict): a calibration written by caler_grille.py (needs 'controlPoints' and 'degree').

    Returns:
        Callable[[numpy.ndarray], numpy.ndarray]: maps (lon, lat) rows to pixel rows.
    """
    ll = np.array([[c['lon'], c['lat']] for c in cal['controlPoints']])
    px = np.array([c['px'] for c in cal['controlPoints']])
    degree = cal['degree']
    coef, *_ = np.linalg.lstsq(lonlat_design(ll, degree), px, rcond=None)
    return lambda pts: lonlat_design(np.atleast_2d(pts), degree) @ coef


def country_rings(adm0: str) -> list:
    """Read the outer rings of a country from Natural Earth admin-1 (public domain, on the disk).

    The country is the union of its admin-1 units; mainland and islands alike come back.

    Args:
        adm0 (str): Natural Earth adm0_a3 code, e.g. 'ESP', 'PRT', 'FRA'.

    Returns:
        list[numpy.ndarray]: one array of (lon, lat) per outer ring, shape (n, 2).
    """
    feats = [f for f in json.load(open(NE))['features'] if f['properties'].get('adm0_a3') == adm0]
    union = unary_union([shape(f['geometry']) for f in feats])
    polys = list(union.geoms) if union.geom_type == 'MultiPolygon' else [union]
    return [np.array(p.exterior.coords) for p in polys]


def main() -> None:
    """Draw today's coast and Portugal-Spain border on a calibrated plate and write enlarged crops to check it by eye.

    Usage: verifier_calage.py <calage.json> <out dir> [lon,lat,name ...]. Writes `<out dir>/verif-<name>.png` and prints each place's pixel.
    """
    cal = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    to_px = inverse_model(cal)
    im = Image.open(cal['image']).convert('RGB')
    draw = ImageDraw.Draw(im)
    for adm0, colour in (('PRT', (220, 0, 0)), ('ESP', (0, 60, 220))):
        for ring in country_rings(adm0):
            ring = ring[(ring[:, 0] > -12) & (ring[:, 0] < 6) & (ring[:, 1] > 35) & (ring[:, 1] < 45)]
            if len(ring) > 2:
                draw.line([tuple(p) for p in to_px(ring)], fill=colour, width=3)
    for spec in (sys.argv[3:] or DEFAULT_PLACES):
        lon, lat, name = spec.split(',')
        x, y = to_px(np.array([[float(lon), float(lat)]]))[0]
        box = (int(x) - 300, int(y) - 300, int(x) + 300, int(y) + 300)
        im.crop(box).save(os.path.join(out, 'verif-%s.png' % name))
        print('%-22s pixel (%.0f, %.0f)' % (name, x, y))


if __name__ == '__main__':
    main()
