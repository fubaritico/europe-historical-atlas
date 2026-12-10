"""Calibrate a plate whose printed graticule is a CONIC projection (meridians straight lines meeting at one apex, parallels arcs
around it) by fitting ONE cone to ALL the printed lines at once — Poole 1902 whole-Europe plates and the like.

  O=/Volumes/Acer/atlas-historien/outils; $O/py caler_conique.py <spec.json> <out.json> [--overlay <png>]

Why not line by line (caler_grille.py): on a plate whose lines are hair-thin under the tints, a search for each line alone catches
coasts and rivers. A cone has six numbers; twenty printed lines vote for them together, and a stray stroke cannot vote for twenty.

The model (pixels, y downward): apex (xp, yp); a point (lon, lat) lies at distance rho = rho50 - b * (lat - 50) from the apex, along
the direction theta = n * (lon - lon0) (radians, 0 = straight down), so x = xp + rho sin(theta), y = yp + rho cos(theta).

spec.json:
  {"image": "<path>", "frame": [x_left, y_top, x_right, y_bottom],        # the inner frame: lines are only looked for inside
   "start": {"xp": 2053, "yp": -2512, "n": 0.795, "lon0": 21.6, "rho50": 3855, "b": 81},      # read by eye; it only has to be near
   "meridians": [-30, -20, ..., 70], "parallels": [30, 40, 50, 60, 70],     # the printed lines (every 10 degrees on Poole)
   "landmarks": [{"name": "Lisbon", "lon": -9.14, "lat": 38.72, "x": 168, "y": 1845}, ...]}    # optional, read by eye: only
                                                                                                # used to MEASURE the error
Output: the six numbers, the share of printed-line samples on ink before and after, and for each landmark its distance in km
between where the cone puts it and where it was read. A landmark never takes part in the fit: it is the proof, not the input.
"""
import argparse
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PARAMS = ('xp', 'yp', 'n', 'lon0', 'rho50', 'b')
STEPS = {'xp': 120.0, 'yp': 120.0, 'n': 0.02, 'lon0': 2.0, 'rho50': 120.0, 'b': 5.0}
R_EARTH_KM = 6371.0


def project(p: dict, lon, lat):
    """Put (lon, lat) on the plate with a cone.

    Args:
        p (dict): the six numbers (`PARAMS`).
        lon (float | numpy.ndarray): longitude(s) in degrees.
        lat (float | numpy.ndarray): latitude(s) in degrees.

    Returns:
        tuple: (x, y) in pixels, same shape as the inputs.
    """
    rho = p['rho50'] - p['b'] * (np.asarray(lat, dtype=float) - 50.0)
    theta = p['n'] * np.radians(np.asarray(lon, dtype=float) - p['lon0'])
    return p['xp'] + rho * np.sin(theta), p['yp'] + rho * np.cos(theta)


def unproject(p: dict, x, y):
    """Read (lon, lat) from a pixel of the plate: the inverse of `project`.

    Args:
        p (dict): the six numbers (`PARAMS`).
        x (float | numpy.ndarray): pixel x.
        y (float | numpy.ndarray): pixel y.

    Returns:
        tuple: (lon, lat) in degrees.
    """
    dx, dy = np.asarray(x, dtype=float) - p['xp'], np.asarray(y, dtype=float) - p['yp']
    rho, theta = np.hypot(dx, dy), np.arctan2(dx, dy)
    return p['lon0'] + np.degrees(theta / p['n']), 50.0 - (rho - p['rho50']) / p['b']


def ridge_map(path: str, scale: float) -> np.ndarray:
    """Load a plate as a map of thin dark strokes: darkness minus its surroundings, so a hair line stands out and a dark
    area (a label, a mountain) does not.

    Args:
        path (str): the plate's image.
        scale (float): the reduction factor (0.5 halves the plate: faster, and a line of 2 px stays a line).

    Returns:
        numpy.ndarray: float array (height * scale, width * scale), 0 where nothing thin and dark is printed.
    """
    Image.MAX_IMAGE_PIXELS = None
    im = Image.open(path).convert('L')
    im = im.resize((int(im.size[0] * scale), int(im.size[1] * scale)), Image.LANCZOS)
    near = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), dtype=float)
    far = np.asarray(im.filter(ImageFilter.GaussianBlur(9)), dtype=float)
    return np.clip(far - near, 0.0, None)


def sample_lines(p: dict, meridians: list, parallels: list, frame: list, step_px: float = 6.0) -> np.ndarray:
    """Sample the printed lines of a cone: points along each meridian and each parallel, inside the frame.

    Args:
        p (dict): the six numbers.
        meridians (list): longitudes of the printed meridians.
        parallels (list): latitudes of the printed parallels.
        frame (list): [x_left, y_top, x_right, y_bottom] in pixels.
        step_px (float): distance between samples, in pixels.

    Returns:
        numpy.ndarray: shape (n, 2), the (x, y) pixels; empty when no line falls inside the frame.
    """
    pts = []
    lat_grid = np.arange(0.0, 80.0, 0.05)
    lon_grid = np.arange(-60.0, 100.0, 0.05)
    for lon in meridians:
        pts.append(np.stack(project(p, np.full_like(lat_grid, lon), lat_grid), axis=1))
    for lat in parallels:
        pts.append(np.stack(project(p, lon_grid, np.full_like(lon_grid, lat)), axis=1))
    out = []
    for line in pts:
        seg = np.hypot(*np.diff(line, axis=0).T)
        keep = np.concatenate([[True], np.cumsum(seg) % step_px < np.maximum(seg, 1e-9)])
        line = line[keep]
        inside = (line[:, 0] > frame[0]) & (line[:, 0] < frame[2]) & (line[:, 1] > frame[1]) & (line[:, 1] < frame[3])
        out.append(line[inside])
    return np.concatenate(out) if out else np.zeros((0, 2))


def score(ridge: np.ndarray, scale: float, p: dict, lines: tuple, frame: list) -> float:
    """Mean stroke strength under the cone's printed lines: high when the cone lies on the printed graticule.

    Args:
        ridge (numpy.ndarray): from `ridge_map`.
        scale (float): the reduction `ridge` was made with.
        p (dict): the six numbers.
        lines (tuple): (meridians, parallels), as in the spec.
        frame (list): [x_left, y_top, x_right, y_bottom] in full-size pixels.

    Returns:
        float: the mean ridge value over the samples; 0.0 when no line falls inside the frame.
    """
    pts = sample_lines(p, lines[0], lines[1], frame)
    if len(pts) == 0:
        return 0.0
    xi = np.clip(np.rint(pts[:, 0] * scale).astype(int), 0, ridge.shape[1] - 1)
    yi = np.clip(np.rint(pts[:, 1] * scale).astype(int), 0, ridge.shape[0] - 1)
    # a sample counts for the best of its 3x3 neighbours: the line is 2 px wide and the cone is never exact
    best = np.max([ridge[np.clip(yi + dy, 0, ridge.shape[0] - 1), np.clip(xi + dx, 0, ridge.shape[1] - 1)]
                   for dy in (-1, 0, 1) for dx in (-1, 0, 1)], axis=0)
    return float(best.mean())


def blur(a: np.ndarray, sigma: float) -> np.ndarray:
    """Blur an array with a Gaussian (separable, edge values repeated).

    Args:
        a (numpy.ndarray): a 2-D float array.
        sigma (float): the Gaussian's spread in array pixels; 0 returns the array unchanged.

    Returns:
        numpy.ndarray: the blurred array, same shape.
    """
    if sigma <= 0:
        return a
    r = int(3 * sigma) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    out = np.pad(a, r, mode='edge')
    out = np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), 0, out)
    return np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), 1, out)


def fit(ridge: np.ndarray, scale: float, start: dict, lines: tuple, frame: list, sigmas: tuple = (12.0, 6.0, 2.5, 0.0)) -> tuple:
    """Fit the cone coarse to fine. A 2 px line gives a search nothing to climb while the cone is 70 px off, so the first passes
    look at the plate blurred (a wide basin), and each next pass at a sharper one; in each, a pattern search tries every number up
    and down, keeps what raises the score, and halves its steps twice.

    Args:
        ridge (numpy.ndarray): from `ridge_map`.
        scale (float): the reduction `ridge` was made with.
        start (dict): the six numbers read by eye.
        lines (tuple): (meridians, parallels).
        frame (list): [x_left, y_top, x_right, y_bottom].
        sigmas (tuple): the blur of each pass, in reduced pixels, from the widest basin to the sharpest plate.

    Returns:
        tuple: (the six numbers fitted, the score at the start on the sharpest plate, the score at the end on it).
    """
    p = dict(start)
    rng = np.random.default_rng(7)        # fixed: the same plate gives the same cone
    s0 = score(ridge, scale, p, lines, frame)
    for level, sigma in enumerate(sigmas):
        r = blur(ridge, sigma)
        best = score(r, scale, p, lines, frame)
        steps = {k: v / (2.0 ** level) for k, v in STEPS.items()}
        for _ in range(4):
            improved = True
            while improved:
                improved = False
                for k in PARAMS:
                    for sign in (1.0, -1.0):
                        q = dict(p)
                        q[k] = p[k] + sign * steps[k]
                        sc = score(r, scale, q, lines, frame)
                        if sc > best + 1e-9:
                            p, best, improved = q, sc, True
                # the six numbers compensate one another (apex, radius, spread): moving them together gets past a ridge
                # that moving them one by one cannot
                for _ in range(60):
                    q = {k: p[k] + steps[k] * float(rng.normal()) * 0.5 for k in PARAMS}
                    sc = score(r, scale, q, lines, frame)
                    if sc > best + 1e-9:
                        p, best, improved = q, sc, True
            steps = {k: v / 2.0 for k, v in steps.items()}
    return p, s0, score(ridge, scale, p, lines, frame)


def km_between(lon1, lat1, lon2, lat2) -> float:
    """Distance in km between two (lon, lat) points (great circle).

    Args:
        lon1 (float): longitude of the first point, degrees.
        lat1 (float): latitude of the first point, degrees.
        lon2 (float): longitude of the second point, degrees.
        lat2 (float): latitude of the second point, degrees.

    Returns:
        float: kilometres.
    """
    a = math.sin(math.radians(lat2 - lat1) / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * \
        math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * R_EARTH_KM * math.asin(math.sqrt(a))


def landmark_errors(p: dict, landmarks: list) -> list:
    """Measure the cone against landmarks read by eye on the plate.

    Args:
        p (dict): the six numbers.
        landmarks (list): dicts with name, lon, lat, x, y (the pixel where the place was read on the plate).

    Returns:
        list: (name, km) for each landmark: the distance between the place and the point the cone reads at the pixel.
    """
    out = []
    for m in landmarks:
        lon, lat = unproject(p, m['x'], m['y'])
        out.append((m['name'], km_between(float(lon), float(lat), m['lon'], m['lat'])))
    return out


def draw_overlay(spec: dict, p: dict, path: str) -> None:
    """Draw the fitted graticule and the landmarks on the plate, so the dev can see what the cone is.

    Args:
        spec (dict): the spec (image, meridians, parallels, landmarks).
        p (dict): the six numbers.
        path (str): where the PNG goes.
    """
    Image.MAX_IMAGE_PIXELS = None
    im = Image.open(spec['image']).convert('RGB')
    d = ImageDraw.Draw(im)
    for lon in spec['meridians']:
        line = np.stack(project(p, np.full(800, float(lon)), np.linspace(20, 72, 800)), axis=1)
        d.line([tuple(q) for q in line], fill=(255, 0, 0), width=4)
        d.text((line[400][0] + 6, line[400][1]), '%d E' % lon, fill=(255, 0, 0))
    for lat in spec['parallels']:
        line = np.stack(project(p, np.linspace(-40, 80, 800), np.full(800, float(lat))), axis=1)
        d.line([tuple(q) for q in line], fill=(0, 0, 255), width=4)
        d.text((line[300][0], line[300][1] - 14), '%d N' % lat, fill=(0, 0, 255))
    for m in spec.get('landmarks', []):
        d.ellipse([m['x'] - 9, m['y'] - 9, m['x'] + 9, m['y'] + 9], outline=(0, 140, 0), width=4)
        d.text((m['x'] + 12, m['y'] - 6), m['name'], fill=(0, 110, 0))
    im.resize((2400, int(2400 * im.size[1] / im.size[0]))).save(path)


def main() -> None:
    """Fit the cone of one plate from a spec file, write the numbers and print the measured error.

    Raises:
        FileNotFoundError: if the spec or the plate's image is missing.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('spec')
    ap.add_argument('out')
    ap.add_argument('--overlay')
    a = ap.parse_args()
    spec = json.load(open(a.spec))
    scale = 0.5
    ridge = ridge_map(spec['image'], scale)
    p, s0, s1 = fit(ridge, scale, spec['start'], (spec['meridians'], spec['parallels']), spec['frame'])
    errs = landmark_errors(p, spec.get('landmarks', []))
    json.dump({'image': spec['image'], 'frame': spec['frame'], 'cone': p, 'scoreStart': s0, 'scoreEnd': s1,
               'landmarkErrorsKm': errs}, open(a.out, 'w'), ensure_ascii=False, indent=1)
    print('cône :', {k: round(v, 4) for k, v in p.items()})
    print('encre sous les lignes : %.2f au départ, %.2f à la fin' % (s0, s1))
    if errs:
        km = np.array([e for _, e in errs])
        print('repères lus à la main : %d, écart moyen %.0f km, médian %.0f km, pire %.0f km (%s)' % (
            len(km), km.mean(), np.median(km), km.max(), errs[int(km.argmax())][0]))
    if a.overlay:
        draw_overlay(spec, p, a.overlay)
        print('image :', a.overlay, file=sys.stderr)


if __name__ == '__main__':
    main()
