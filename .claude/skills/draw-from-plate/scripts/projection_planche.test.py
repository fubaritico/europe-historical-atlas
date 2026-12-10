"""Tests of projection_planche.py. Run: `outils/py projection_planche.test.py`. Needs numpy."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import projection_planche as P  # noqa: E402
import caler_grille as G  # noqa: E402

CONE = {'xp': 1000.0, 'yp': -900.0, 'n': 0.8, 'lon0': 15.0, 'rho50': 1500.0, 'b': 40.0}


def synthetic_grille(degree: int = 3) -> dict:
    """A `caler_grille`-like calibration fitted on a known mildly curved map, so the inversion can be checked against the truth."""
    rng = np.random.default_rng(3)
    px = np.column_stack([rng.uniform(200, 3800, 60), rng.uniform(150, 2800, 60)])
    lon = -3 + px[:, 0] / 330.0 + 0.00002 * (px[:, 1] - 1500)
    lat = 51 - px[:, 1] / 265.0 + 0.0000004 * (px[:, 0] - 2000) ** 2 / 10
    ll = np.column_stack([lon, lat])
    coef = G.fit(px, ll, degree)
    return {'coef': coef.tolist(), 'degree': degree,
            'controlPoints': [{'px': [float(a), float(b)], 'lon': float(c), 'lat': float(d)} for (a, b), (c, d) in zip(px, ll)]}


class Cone(unittest.TestCase):
    def test_a_cone_file_projects_like_the_cone(self):
        project = P.make_projector({'cone': CONE})
        x, y = project(12.0, 47.0)
        ex, ey = P.C.project(CONE, 12.0, 47.0)
        self.assertAlmostEqual(float(x), float(ex), places=9)
        self.assertAlmostEqual(float(y), float(ey), places=9)


class Polynomial(unittest.TestCase):
    def test_the_inverse_gives_the_pixel_back(self):
        cal = synthetic_grille()
        project = P.make_projector(cal)
        px = np.array([[500.0, 400.0], [2000.0, 1500.0], [3500.0, 2600.0]])
        ll = G.apply(np.array(cal['coef']), px, cal['degree'])
        x, y = project(ll[:, 0], ll[:, 1])
        self.assertTrue(np.allclose(x, px[:, 0], atol=0.05), x)
        self.assertTrue(np.allclose(y, px[:, 1], atol=0.05), y)

    def test_an_array_keeps_its_shape(self):
        project = P.make_projector(synthetic_grille())
        lon, lat = np.meshgrid(np.linspace(0, 5, 7), np.linspace(44, 50, 5))
        x, y = project(lon, lat)
        self.assertEqual(x.shape, (5, 7))
        self.assertEqual(y.shape, (5, 7))

    def test_more_points_than_one_chunk_are_all_inverted(self):
        cal = synthetic_grille()
        project = P.make_projector(cal)
        n = P.CHUNK + 50
        px = np.column_stack([np.linspace(300, 3700, n), np.linspace(300, 2700, n)])
        ll = G.apply(np.array(cal['coef']), px, cal['degree'])
        x, y = project(ll[:, 0], ll[:, 1])
        self.assertLess(float(np.abs(x - px[:, 0]).max()), 0.05)
        self.assertLess(float(np.abs(y - px[:, 1]).max()), 0.05)


class Refusal(unittest.TestCase):
    def test_a_file_without_cone_or_coef_is_refused_naming_its_keys(self):
        with self.assertRaises(ValueError) as ctx:
            P.make_projector({'image': 'x.png'})
        self.assertIn('image', str(ctx.exception))


if __name__ == '__main__':
    unittest.main()
