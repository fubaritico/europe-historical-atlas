"""Tests of suivre_trait.py on synthetic plates. Run: `outils/py suivre_trait.test.py`. Needs numpy, pillow and shapely."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import suivre_trait as S  # noqa: E402


def plate_with_line(h: int = 200, w: int = 400, y: int = 100) -> np.ndarray:
    """An empty plate with one horizontal ink line at row `y`."""
    ink = np.zeros((h, w), dtype=bool)
    ink[y, 20:w - 20] = True
    return ink


class Corridor(unittest.TestCase):
    def test_a_pixel_within_the_radius_is_in_and_one_beyond_is_out(self):
        m = S.corridor_mask((100, 200), [(10, 50), (190, 50)], 5)
        self.assertTrue(m[50, 100])
        self.assertTrue(m[54, 100])
        self.assertFalse(m[60, 100])


class Following(unittest.TestCase):
    def test_the_path_runs_on_the_line_when_the_guide_is_a_few_pixels_off(self):
        ink = plate_with_line(y=100)
        path, coverage = S.follow(ink, [(30, 106), (370, 106)], radius=12, step=20)
        self.assertGreater(len(path), 300)
        self.assertGreater(sum(1 for x, y in path if ink[y, x]) / len(path), 0.95)
        self.assertTrue(all(c > 0.9 for _, c in coverage))

    def test_a_parallel_line_outside_the_corridor_is_not_taken(self):
        ink = plate_with_line(y=100)
        ink[130, 20:380] = True                       # a decoy, 30 px from the guide
        path, _ = S.follow(ink, [(30, 102), (370, 102)], radius=10, step=20)
        self.assertTrue(all(abs(y - 100) <= 3 for _, y in path[10:-10]))

    def test_a_gap_is_reported_with_a_low_coverage(self):
        ink = plate_with_line(y=100)
        ink[100, 150:250] = False
        _, coverage = S.follow(ink, [(30, 100), (370, 100)], radius=8, step=20)
        self.assertTrue(any(c < 0.5 for _, c in coverage))
        self.assertTrue(any(c > 0.9 for _, c in coverage))

    def test_the_path_starts_and_ends_at_the_guide_ends_snapped_to_ink(self):
        ink = plate_with_line(y=100)
        path, _ = S.follow(ink, [(30, 103), (370, 98)], radius=10, step=20)
        self.assertEqual(path[0], (30, 100))
        self.assertEqual(path[-1], (370, 100))


class Edges(unittest.TestCase):
    def test_a_guide_point_with_no_ink_near_is_not_snapped(self):
        ink = np.zeros((50, 50), dtype=bool)
        usable = np.ones((50, 50), dtype=bool)
        self.assertIsNone(S.snap_to_ink(ink, usable, (20.4, 30.6), 5))

    def test_an_interior_guide_point_far_from_ink_does_not_drag_the_path(self):
        ink = plate_with_line(y=100)
        path, _ = S.follow(ink, [(30, 100), (150, 100), (200, 140), (250, 100), (370, 100)], radius=12, step=25)
        self.assertTrue(all(abs(y - 100) <= 1 for _, y in path[5:-5]))

    def test_an_unreachable_end_falls_back_to_a_straight_stretch(self):
        cost = np.full((20, 20), np.inf)
        cost[5, 5] = 1.0
        self.assertIsNone(S.cheapest_path(cost, (5, 5), (15, 15), (0, 0, 20, 20)))

    def test_resample_keeps_both_ends(self):
        pts = S.resample([(0, 0), (100, 0)], 30)
        self.assertEqual(pts[0], (0.0, 0.0))
        self.assertAlmostEqual(pts[-1][0], 100.0)


class Straightening(unittest.TestCase):
    def test_a_noisy_straight_run_becomes_one_segment(self):
        path = [(x, (x % 2) * 0.5) for x in range(0, 100)]
        self.assertEqual(len(S.straighten(path, 1.0)), 2)

    def test_a_corner_is_kept(self):
        path = [(x, 0) for x in range(0, 50)] + [(50, y) for y in range(1, 50)]
        self.assertEqual(len(S.straighten(path, 1.0)), 3)


if __name__ == '__main__':
    unittest.main()
