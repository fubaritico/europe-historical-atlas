"""Put (lon, lat) on a calibrated plate, whichever way the plate was calibrated.

A calibration file is either a cone (`caler_conique.py`: `{'cone': {...}}`, a closed formula from (lon, lat) to pixels) or a
polynomial (`caler_grille.py`: `{'coef': [...], 'degree': n, 'controlPoints': [...]}`, a fit from pixels to (lon, lat)). Reprojecting a
plate needs the other direction, (lon, lat) -> pixel: the cone has it, the polynomial is inverted here by Newton's method, started from a
linear fit of the control points. `make_projector` hides the difference: it returns one function, whatever the file.
numpy only (the polynomial's own code is `caler_grille.py`).
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import caler_conique as C  # noqa: E402
import caler_grille as G  # noqa: E402

NEWTON_ROUNDS = 12      # a degree-3 polynomial of a near-linear map converges in 3-4; the rest is margin
STEP_PX = 0.5           # the finite difference that stands for the Jacobian, in pixels
CHUNK = 400_000         # points per evaluation, to keep the design matrix (10 terms x 8 bytes) under ~40 MB


def linear_start(control_points: list) -> np.ndarray:
    """Fit pixel = A . (lon, lat, 1) on the control points: the first guess of the inversion.

    Args:
        control_points (list): the `controlPoints` of a `caler_grille` file: dicts with `px` [x, y], `lon`, `lat`.

    Returns:
        numpy.ndarray: shape (3, 2); columns are the x and the y of the pixel.
    """
    ll = np.array([[c['lon'], c['lat'], 1.0] for c in control_points])
    px = np.array([c['px'] for c in control_points])
    a, *_ = np.linalg.lstsq(ll, px, rcond=None)
    return a


def invert_polynomial(coef: np.ndarray, degree: int, start: np.ndarray, lon: np.ndarray, lat: np.ndarray) -> tuple:
    """Find the pixels whose calibrated (lon, lat) are given.

    Args:
        coef (numpy.ndarray): the polynomial's coefficients, shape (terms, 2), from `caler_grille.fit`.
        degree (int): its degree.
        start (numpy.ndarray): the linear first guess from `linear_start`, shape (3, 2).
        lon (numpy.ndarray): longitudes in degrees, any shape.
        lat (numpy.ndarray): latitudes in degrees, same shape.

    Returns:
        tuple: (x, y) in pixels, same shape as the inputs.
    """
    shape = np.shape(lon)
    target = np.stack([np.ravel(lon), np.ravel(lat)], axis=1).astype(float)
    out = np.empty_like(target)
    for lo in range(0, len(target), CHUNK):
        t = target[lo:lo + CHUNK]
        p = np.column_stack([t, np.ones(len(t))]) @ start
        for _ in range(NEWTON_ROUNDS):
            f = G.apply(coef, p, degree) - t
            ex = G.apply(coef, p + (STEP_PX, 0.0), degree) - G.apply(coef, p, degree)
            ey = G.apply(coef, p + (0.0, STEP_PX), degree) - G.apply(coef, p, degree)
            j00, j10 = ex[:, 0] / STEP_PX, ex[:, 1] / STEP_PX      # d(lon, lat) / dx
            j01, j11 = ey[:, 0] / STEP_PX, ey[:, 1] / STEP_PX      # d(lon, lat) / dy
            det = j00 * j11 - j01 * j10
            p = p - np.stack([(j11 * f[:, 0] - j01 * f[:, 1]) / det, (-j10 * f[:, 0] + j00 * f[:, 1]) / det], axis=1)
        out[lo:lo + CHUNK] = p
    return out[:, 0].reshape(shape), out[:, 1].reshape(shape)


def make_projector(calibration: dict):
    """Build the (lon, lat) -> (x, y) function of a calibration file.

    Args:
        calibration (dict): a parsed `caler_conique.py` file (key `cone`) or `caler_grille.py` file (keys `coef`, `degree`,
            `controlPoints`).

    Returns:
        callable: `project(lon, lat) -> (x, y)`, on floats or arrays.

    Raises:
        ValueError: if the file has neither a `cone` nor a `coef`.
    """
    if 'cone' in calibration:
        cone = calibration['cone']
        return lambda lon, lat: C.project(cone, lon, lat)
    if 'coef' in calibration:
        coef = np.array(calibration['coef'])
        degree = calibration['degree']
        start = linear_start(calibration['controlPoints'])
        return lambda lon, lat: invert_polynomial(coef, degree, start, np.asarray(lon, dtype=float), np.asarray(lat, dtype=float))
    raise ValueError("a calibration has either a 'cone' or a 'coef': this one has neither (keys: %s)" % sorted(calibration))
