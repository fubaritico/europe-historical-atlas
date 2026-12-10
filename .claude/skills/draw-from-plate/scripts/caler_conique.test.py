"""Tests of caler_conique.py on a SYNTHETIC conic plate (the graticule is drawn by the test from a known cone, so the answer is known):
  O=/Volumes/Acer/atlas-historien/outils; $O/py caler_conique.test.py
Needs numpy and pillow (the disk's python)."""
import os
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import caler_conique as C  # noqa: E402

TRUE = {'xp': 1000.0, 'yp': -900.0, 'n': 0.8, 'lon0': 15.0, 'rho50': 1500.0, 'b': 40.0}
MERIDIANS = list(range(-10, 41, 10))
PARALLELS = [30, 40, 50, 60]
FRAME = [50, 50, 1950, 1450]


def synthetic_plate(path, noise=False):
    """Draw the true graticule as hair lines on paper; with `noise`, add short strokes that are not on it (coasts)."""
    im = Image.new('RGB', (2000, 1500), (245, 240, 225))
    d = ImageDraw.Draw(im)
    for lon in MERIDIANS:
        d.line([tuple(q) for q in np.stack(C.project(TRUE, np.full(500, float(lon)), np.linspace(20, 72, 500)), axis=1)],
               fill=(30, 30, 30), width=2)
    for lat in PARALLELS:
        d.line([tuple(q) for q in np.stack(C.project(TRUE, np.linspace(-40, 80, 500), np.full(500, float(lat))), axis=1)],
               fill=(30, 30, 30), width=2)
    if noise:
        rng = np.random.default_rng(3)
        for _ in range(60):
            x, y = rng.uniform(100, 1900), rng.uniform(100, 1400)
            d.line([(x, y), (x + rng.uniform(-60, 60), y + rng.uniform(-60, 60))], fill=(30, 30, 30), width=2)
    im.save(path)


class Model(unittest.TestCase):
    def test_a_point_projected_then_read_comes_back(self):
        x, y = C.project(TRUE, 12.5, 47.0)
        lon, lat = C.unproject(TRUE, x, y)
        self.assertAlmostEqual(float(lon), 12.5, places=6)
        self.assertAlmostEqual(float(lat), 47.0, places=6)

    def test_the_central_meridian_is_vertical(self):
        x1, _ = C.project(TRUE, TRUE['lon0'], 40.0)
        x2, _ = C.project(TRUE, TRUE['lon0'], 60.0)
        self.assertAlmostEqual(float(x1), float(x2), places=6)

    def test_km_between_one_degree_of_latitude(self):
        self.assertAlmostEqual(C.km_between(0, 0, 0, 1), 111.19, delta=0.1)


class Fit(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.path = os.path.join(self.tmp, 'plate.png')

    def fit_from(self, start, noise=False):
        synthetic_plate(self.path, noise)
        ridge = C.ridge_map(self.path, 0.5)
        return C.fit(ridge, 0.5, start, (MERIDIANS, PARALLELS), FRAME)

    def test_the_cone_is_recovered_from_a_start_read_by_eye(self):
        start = dict(TRUE, xp=TRUE['xp'] + 70, yp=TRUE['yp'] - 60, n=0.77, lon0=16.5, rho50=1450.0, b=43.0)
        p, s0, s1 = self.fit_from(start)
        self.assertGreater(s1, s0)
        for lon, lat in [(0, 35), (30, 55), (15, 45)]:
            x, y = C.project(TRUE, lon, lat)
            lon2, lat2 = C.unproject(p, x, y)
            self.assertLess(C.km_between(float(lon2), float(lat2), lon, lat), 15.0)

    def test_strokes_that_are_not_the_graticule_do_not_pull_the_fit_away(self):
        start = dict(TRUE, xp=TRUE['xp'] - 50, yp=TRUE['yp'] + 50, lon0=14.0)
        p, _, _ = self.fit_from(start, noise=True)
        x, y = C.project(TRUE, 20, 50)
        lon2, lat2 = C.unproject(p, x, y)
        self.assertLess(C.km_between(float(lon2), float(lat2), 20, 50), 15.0)

    def test_a_blank_plate_has_no_ink_under_any_line(self):
        Image.new('RGB', (2000, 1500), (245, 240, 225)).save(self.path)
        self.assertEqual(C.score(C.ridge_map(self.path, 0.5), 0.5, TRUE, (MERIDIANS, PARALLELS), FRAME), 0.0)

    def test_lines_outside_the_frame_are_not_sampled(self):
        self.assertEqual(len(C.sample_lines(TRUE, [15], [], [5000, 5000, 6000, 6000])), 0)
        self.assertEqual(C.score(np.zeros((10, 10)), 1.0, TRUE, ([15], []), [5000, 5000, 6000, 6000]), 0.0)


class Landmarks(unittest.TestCase):
    def test_a_landmark_read_where_the_cone_puts_it_has_no_error(self):
        x, y = C.project(TRUE, 2.35, 48.85)
        self.assertAlmostEqual(C.landmark_errors(TRUE, [{'name': 'Paris', 'lon': 2.35, 'lat': 48.85, 'x': float(x), 'y': float(y)}])[0][1],
                               0.0, places=3)

    def test_a_landmark_read_100_px_off_has_a_large_error(self):
        x, y = C.project(TRUE, 2.35, 48.85)
        km = C.landmark_errors(TRUE, [{'name': 'Paris', 'lon': 2.35, 'lat': 48.85, 'x': float(x) + 100, 'y': float(y)}])[0][1]
        self.assertGreater(km, 100.0)


if __name__ == '__main__':
    unittest.main()
