"""Tests of caler_grille.py on a SYNTHETIC plate (lines drawn by the test, so the true answer is known):
  O=/Volumes/Acer/atlas-historien/outils; $O/py caler_grille.test.py
Needs numpy and pillow (the disk's python)."""
import os
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import caler_grille as C  # noqa: E402

W, H = 1200, 1000


def synthetic_plate(path):
    """A paper-white plate with 3 leaning meridians and 3 sagging parallels; returns the true lines."""
    im = Image.new('RGB', (W, H), (245, 240, 225))
    d = ImageDraw.Draw(im)
    meridians = [(200 + 400 * i, -0.05 + 0.05 * i) for i in range(3)]       # x_top, slope
    for x0, s in meridians:
        d.line([(x0 + s * (y - 50), y) for y in range(50, 950)], fill=(20, 20, 20), width=2)
    parallels = [(150 + 300 * j, -3.0, 40.0) for j in range(3)]              # yc, k, q  (u = (x - 600)/1000)
    for yc, k, q in parallels:
        pts = []
        for x in range(100, 1100):
            u = (x - 600) / 1000.0
            pts.append((x, yc + k * u + q * u * u))
        d.line(pts, fill=(20, 20, 20), width=2)
    im.save(path)
    return meridians, parallels


class Detection(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.path = os.path.join(self.tmp, 'plate.png')
        self.meridians, self.parallels = synthetic_plate(self.path)
        self.dark = C.darkness(self.path)

    def test_a_meridian_is_found_with_its_slope(self):
        x0, s = self.meridians[2]
        found = C.find_meridian(self.dark, x0 + 3, 50, 950)       # started 3 px off
        self.assertAlmostEqual(found['x0'], x0, delta=1.0)
        self.assertAlmostEqual(found['s'], s, delta=0.002)
        self.assertGreater(found['score'], 0.9)

    def test_a_meridian_leaning_by_a_quarter_is_found_when_the_search_is_widened(self):
        path = os.path.join(self.tmp, 'leaning.png')
        im = Image.new('RGB', (W, H), (245, 240, 225))
        ImageDraw.Draw(im).line([(300 + 0.25 * (y - 50), y) for y in range(50, 950)], fill=(20, 20, 20), width=2)
        im.save(path)
        found = C.find_meridian(C.darkness(path), 340, 50, 950, x_window=60, slope_max=0.35)      # read 40 px off
        self.assertAlmostEqual(found['x0'], 300, delta=1.0)
        self.assertAlmostEqual(found['s'], 0.25, delta=0.002)
        self.assertGreater(found['score'], 0.9)

    def test_the_default_search_cannot_reach_a_meridian_leaning_by_a_quarter(self):
        path = os.path.join(self.tmp, 'leaning2.png')
        im = Image.new('RGB', (W, H), (245, 240, 225))
        ImageDraw.Draw(im).line([(300 + 0.25 * (y - 50), y) for y in range(50, 950)], fill=(20, 20, 20), width=2)
        im.save(path)
        self.assertLess(C.find_meridian(C.darkness(path), 300, 50, 950)['score'], 0.5)

    def test_a_parallel_is_found_with_its_sag(self):
        yc, k, q = self.parallels[1]
        found = C.find_parallel(self.dark, yc + 10, 100, 1100, 600.0)
        self.assertAlmostEqual(found['yc'], yc, delta=1.5)
        self.assertAlmostEqual(found['q'], q, delta=4.0)
        self.assertGreater(found['score'], 0.9)

    def test_where_nothing_is_printed_the_score_is_low(self):
        blank = np.zeros((H, W))
        self.assertLess(C.line_score(blank, np.arange(100, 900.0), np.full(800, 500.0)), 0.05)


class Fit(unittest.TestCase):
    def test_a_known_polynomial_is_recovered_and_its_error_is_zero(self):
        rng = np.random.default_rng(1)
        px = rng.uniform(100, 3900, size=(40, 2))
        ll = np.stack([-10 + px[:, 0] / 400.0 + 1e-6 * px[:, 1] * px[:, 0], 44 - px[:, 1] / 300.0], axis=1)
        coef = C.fit(px, ll, 3)
        self.assertLess(C.km_between(C.apply(coef, px, 3), ll).max(), 0.01)

    def test_leave_one_out_reports_a_real_error_for_a_noisy_plate(self):
        rng = np.random.default_rng(2)
        px = rng.uniform(100, 3900, size=(40, 2))
        ll = np.stack([-10 + px[:, 0] / 400.0, 44 - px[:, 1] / 300.0], axis=1) + rng.normal(0, 0.02, (40, 2))
        self.assertGreater(C.leave_one_out_km(px, ll, 3).mean(), 1.0)

    def test_km_between_one_degree_of_latitude_is_about_111_km(self):
        self.assertAlmostEqual(C.km_between(np.array([[0.0, 40.0]]), np.array([[0.0, 41.0]]))[0], 111.2, delta=0.3)


if __name__ == '__main__':
    unittest.main()
