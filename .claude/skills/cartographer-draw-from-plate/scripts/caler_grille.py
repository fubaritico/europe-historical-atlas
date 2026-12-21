"""Calibrate a plate whose printed graticule is CONIC (meridians straight and leaning, parallels arcs) — Poole 1902,
Johnston and the like — and say how wrong the calibration is, in kilometres.

  O=/Volumes/Acer/atlas-historien/outils; $O/py caler_grille.py <spec.json> <out.json>

spec.json:
  {"image": "<path>", "meridians": [{"lon": -10, "x_top": 402}, ...],       # x where each meridian meets the top frame
   "parallels": [{"lat": 44, "y_left": 165}, ...],                         # y where each parallel meets the left frame
   "y_top": 130, "y_bottom": 2850, "x_left": 250, "x_right": 3750, "degree": 3,
   "x_window": 8, "slope_max": 0.12}                                          # optional: widen both for a leaning graticule
  optional too, copied to the output for reprojeter_planche.py: "frame" [x_left, y_top, x_right, y_bottom], "exclude" [[x0, y0, x1, y1], ...],
  "overflow" (false: nothing outside the frame is kept)

Each printed line is FOUND on the image by maximising the dark pixels along a straight line (meridian) or a parabola
(parallel), the intersections become control points, and a polynomial pixel -> (lon, lat) is fitted. The error is measured
by leave-one-out (each control point predicted by a fit that never saw it), in km, and written with the calibration: a
calibration without its error is not a calibration. Needs numpy and pillow (the disk's python). Nothing is drawn.
"""
import json
import math
import sys

import numpy as np
from PIL import Image

R_EARTH_KM = 6371.0


def darkness(path: str) -> np.ndarray:
    """Load a plate as a darkness map.

    Args:
        path (str): path of the plate's image file (any format Pillow reads).

    Returns:
        numpy.ndarray: float array of shape (height, width); 255.0 is black ink, 0.0 is white paper.
    """
    return 255.0 - np.asarray(Image.open(path).convert('L'), dtype=float)


def line_score(d: np.ndarray, xs: np.ndarray, ys: np.ndarray, thr: float = 90.0) -> float:
    """Score how well a candidate line follows printed ink.

    Args:
        d (numpy.ndarray): darkness map from `darkness`.
        xs (numpy.ndarray): x of the sample points along the candidate line, in pixels (floats).
        ys (numpy.ndarray): y of the same sample points, same length as `xs`.
        thr (float): darkness above which a pixel counts as ink (default 90.0).

    Returns:
        float: share, between 0 and 1, of sample points where the pixel or one of its four neighbours is ink.
    """
    h, w = d.shape
    xi, yi = np.clip(np.rint(xs).astype(int), 1, w - 2), np.clip(np.rint(ys).astype(int), 1, h - 2)
    best = np.maximum.reduce([d[yi, xi], d[yi, xi - 1], d[yi, xi + 1], d[yi - 1, xi], d[yi + 1, xi]])
    return float((best > thr).mean())


def find_meridian(d: np.ndarray, x_top: float, y_top: int, y_bottom: int, x_window: float = 8.0, slope_max: float = 0.12) -> dict:
    """Find the straight line x = x0 + s * (y - y_top) that follows a printed meridian best.

    Searches x0 within `x_window` px of `x_top` and the slope s within +-`slope_max` and keeps the best `line_score`. With the
    defaults (8 px, 0.12: a plate whose meridians are nearly vertical, Poole's Iberia) the search is one fine grid (steps 0.5 px
    and 0.0005). A wider window or slope (a whole-Europe plate: meridians leaning by 0.25) is searched coarse to fine: a first grid
    (steps 4 px and 0.004), then the fine grid around its best (+-4 px, +-0.004).

    Args:
        d (numpy.ndarray): darkness map from `darkness`.
        x_top (float): x, in pixels, where the meridian meets the top frame of the plate (read by eye, it only needs to be near).
        y_top (int): y of the top frame, where the line starts.
        y_bottom (int): y where the search ends.
        x_window (float): how far from `x_top` x0 is searched, in pixels (default 8.0).
        slope_max (float): the largest slope searched, either way (default 0.12).

    Returns:
        dict: {'score': float, 'x0': float, 's': float, 'y_top': int}; x(y) = x0 + s * (y - y_top).
    """
    ys = np.arange(y_top, y_bottom, 2.0)
    best = (-1.0, x_top, 0.0)

    def search(x_lo: float, x_hi: float, x_step: float, s_lo: float, s_hi: float, s_step: float) -> None:
        """Scan a grid of (x0, slope) and keep the best score seen so far in `best`.

        Args:
            x_lo (float): first x0 tried.
            x_hi (float): last x0 tried.
            x_step (float): step of x0.
            s_lo (float): first slope tried.
            s_hi (float): last slope tried.
            s_step (float): step of the slope.
        """
        nonlocal best
        for x0 in np.arange(x_lo, x_hi + 1e-9, x_step):
            for s in np.arange(s_lo, s_hi + 1e-9, s_step):
                sc = line_score(d, x0 + s * (ys - y_top), ys)
                if sc > best[0]:
                    best = (sc, x0, s)

    if x_window <= 8.0 and slope_max <= 0.12:
        search(x_top - x_window, x_top + x_window, 0.5, -slope_max, slope_max, 0.0005)
    else:
        search(x_top - x_window, x_top + x_window, 4.0, -slope_max, slope_max, 0.004)
        _, x_c, s_c = best
        search(x_c - 4.0, x_c + 4.0, 0.5, s_c - 0.004, s_c + 0.004, 0.0005)
    return {'score': best[0], 'x0': best[1], 's': best[2], 'y_top': y_top}


def find_parallel(d: np.ndarray, y_left: float, x_left: int, x_right: int, x_c: float) -> dict:
    """Find the parabola y = yc + k*u + q*u**2 (u = (x - x_c) / 1000) that follows a printed parallel best.

    A parallel of a conic projection is an arc, so a parabola is fitted. The search is coarse to fine: a first grid, then two finer passes around the best.

    Args:
        d (numpy.ndarray): darkness map from `darkness`.
        y_left (float): y, in pixels, where the parallel meets the left frame (read by eye; the search covers -20 to +140 px around it).
        x_left (int): first x of the search (keep it inside the frame).
        x_right (int): last x of the search.
        x_c (float): x of the reference column of the parabola (the mean of the meridians' top x is used).

    Returns:
        dict: {'score': float, 'yc': float, 'k': float, 'q': float, 'x_c': float}.
    """
    xs = np.arange(x_left, x_right, 2.0)
    u = (xs - x_c) / 1000.0
    # coarse to fine: the first guess of yc is the left end, lowered by the sag q*u0^2 for q in the search range
    best = (-1.0, y_left, 0.0, 0.0)
    for yc in np.arange(y_left - 20, y_left + 140, 4.0):
        for k in np.arange(-120, 120.1, 12.0):
            for q in np.arange(-60, 200.1, 12.0):
                sc = line_score(d, xs, yc + k * u + q * u * u)
                if sc > best[0]:
                    best = (sc, yc, k, q)
    for step_yc, step_k, step_q, span in ((1.0, 3.0, 3.0, 2), (0.25, 0.75, 0.75, 2)):
        _, yc0, k0, q0 = best
        for yc in np.arange(yc0 - span * 4 * step_yc, yc0 + span * 4 * step_yc + 1e-9, step_yc):
            for k in np.arange(k0 - span * 4 * step_k, k0 + span * 4 * step_k + 1e-9, step_k):
                for q in np.arange(q0 - span * 4 * step_q, q0 + span * 4 * step_q + 1e-9, step_q):
                    sc = line_score(d, xs, yc + k * u + q * u * u)
                    if sc > best[0]:
                        best = (sc, yc, k, q)
    return {'score': best[0], 'yc': best[1], 'k': best[2], 'q': best[3], 'x_c': x_c}


def intersect(mer: dict, par: dict) -> tuple:
    """Find the pixel where a meridian and a parallel cross.

    Fixed-point iteration (30 rounds), valid because the two lines are nearly orthogonal.

    Args:
        mer (dict): a meridian as returned by `find_meridian`.
        par (dict): a parallel as returned by `find_parallel`.

    Returns:
        tuple: (x, y) in pixels.
    """
    x = mer['x0']
    y = par['yc']
    for _ in range(30):
        u = (x - par['x_c']) / 1000.0
        y = par['yc'] + par['k'] * u + par['q'] * u * u
        x = mer['x0'] + mer['s'] * (y - mer['y_top'])
    return x, y


def design(px: np.ndarray, degree: int) -> np.ndarray:
    """Build the design matrix of a bivariate polynomial in pixel coordinates.

    Coordinates are centred on (2000, 1500) and scaled by 1000 for numerical stability; the columns are x**i * y**j for all i + j <= degree.

    Args:
        px (numpy.ndarray): pixels, shape (n, 2), columns x then y.
        degree (int): polynomial degree (3 is used for the plates).

    Returns:
        numpy.ndarray: shape (n, number of terms).
    """
    x, y = (px[:, 0] - 2000.0) / 1000.0, (px[:, 1] - 1500.0) / 1000.0
    return np.stack([x ** i * y ** j for i in range(degree + 1) for j in range(degree + 1 - i)], axis=1)


def fit(px: np.ndarray, ll: np.ndarray, degree: int) -> np.ndarray:
    """Fit by least squares a polynomial mapping pixels to (lon, lat).

    Args:
        px (numpy.ndarray): control pixels, shape (n, 2).
        ll (numpy.ndarray): the matching true (lon, lat), shape (n, 2).
        degree (int): polynomial degree.

    Returns:
        numpy.ndarray: coefficients, shape (terms, 2): one column for lon, one for lat.
    """
    coef, *_ = np.linalg.lstsq(design(px, degree), ll, rcond=None)
    return coef


def apply(coef: np.ndarray, px: np.ndarray, degree: int) -> np.ndarray:
    """Convert pixels to (lon, lat) with a fitted calibration.

    Args:
        coef (numpy.ndarray): coefficients from `fit`.
        px (numpy.ndarray): one pixel (x, y) or an array of them, shape (n, 2).
        degree (int): the degree `coef` was fitted with.

    Returns:
        numpy.ndarray: (lon, lat) rows, shape (n, 2).
    """
    return design(np.atleast_2d(px), degree) @ coef


def km_between(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Distance in km between matching rows of two (lon, lat) arrays.

    Equirectangular approximation, accurate to well under a percent over a few degrees.

    Args:
        a (numpy.ndarray): shape (n, 2), (lon, lat) in degrees.
        b (numpy.ndarray): shape (n, 2), same layout.

    Returns:
        numpy.ndarray: shape (n,), kilometres.
    """
    lat = np.radians((a[:, 1] + b[:, 1]) / 2.0)
    dx = np.radians(a[:, 0] - b[:, 0]) * np.cos(lat)
    dy = np.radians(a[:, 1] - b[:, 1])
    return R_EARTH_KM * np.hypot(dx, dy)


def leave_one_out_km(px: np.ndarray, ll: np.ndarray, degree: int) -> np.ndarray:
    """Measure the honest error of a calibration by leave-one-out validation.

    Each control point is predicted by a fit that never saw it.

    Args:
        px (numpy.ndarray): control pixels, shape (n, 2).
        ll (numpy.ndarray): true (lon, lat), shape (n, 2).
        degree (int): polynomial degree.

    Returns:
        numpy.ndarray: shape (n,), the km between each point's true position and its prediction.
    """
    errors = []
    for i in range(len(px)):
        keep = np.arange(len(px)) != i
        errors.append(km_between(apply(fit(px[keep], ll[keep], degree), px[i], degree), ll[i:i + 1])[0])
    return np.array(errors)


def main() -> None:
    """Calibrate one plate from a spec file and write the result with its measured error.

    Usage: caler_grille.py <spec.json> <out.json>. See the module docstring for the spec's keys.
    Prints the lines found and the error in km; writes `out.json` (coefficients, control points, lines, errorKm, weakLines).

    Raises:
        FileNotFoundError: if the spec or the plate's image is missing.
    """
    spec = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    d = darkness(spec['image'])
    degree = spec.get('degree', 3)
    mers = [dict(find_meridian(d, m['x_top'], spec['y_top'], spec['y_bottom'], spec.get('x_window', 8.0), spec.get('slope_max', 0.12)),
                 lon=m['lon']) for m in spec['meridians']]
    x_c = float(np.mean([m['x_top'] for m in spec['meridians']]))
    pars = [dict(find_parallel(d, p['y_left'], spec['x_left'], spec['x_right'], x_c), lat=p['lat']) for p in spec['parallels']]
    weak = [('méridien %s' % m['lon'], round(m['score'], 2)) for m in mers if m['score'] < 0.5] + \
           [('parallèle %s' % p['lat'], round(p['score'], 2)) for p in pars if p['score'] < 0.5]
    px, ll = [], []
    for m in mers:
        for p in pars:
            x, y = intersect(m, p)
            px.append((x, y))
            ll.append((m['lon'], p['lat']))
    px, ll = np.array(px), np.array(ll)
    coef = fit(px, ll, degree)
    fitted = km_between(apply(coef, px, degree), ll)
    loo = leave_one_out_km(px, ll, degree)
    result = {'image': spec['image'], 'degree': degree, 'coef': coef.tolist(), 'size': list(Image.open(spec['image']).size),
              'controlPoints': [{'px': [round(float(a), 1), round(float(b), 1)], 'lon': float(c), 'lat': float(e)}
                                for (a, b), (c, e) in zip(px, ll)],
              'lines': {'meridians': mers, 'parallels': pars},
              'errorKm': {'fit_mean': float(fitted.mean()), 'fit_max': float(fitted.max()),
                          'leave_one_out_mean': float(loo.mean()), 'leave_one_out_max': float(loo.max())},
              'weakLines': weak}
    result.update({k: spec[k] for k in ('frame', 'exclude', 'overflow') if k in spec})
    json.dump(result, open(out, 'w'), ensure_ascii=False, indent=1)
    print('lignes trouvées : %d méridiens, %d parallèles ; faibles : %s' % (len(mers), len(pars), weak or 'aucune'))
    print('erreur (km) : ajustement moyen %.2f max %.2f ; validation croisée moyenne %.2f max %.2f' % (
        fitted.mean(), fitted.max(), loo.mean(), loo.max()))


if __name__ == '__main__':
    main()
