"""Tests of cote_france.py's pure part (the cut of an outline into coasts). Run: `outils/py cote_france.test.py`. Needs numpy and shapely."""
import os
import sys
import unittest

import numpy as np
from shapely.geometry import Polygon, box

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cote_france as F  # noqa: E402


class CoastCut(unittest.TestCase):
    def test_a_square_with_one_land_neighbour_keeps_its_three_other_sides_as_one_coast(self):
        coasts = F.coast_lines(box(0, 0, 10, 10), [box(10, 0, 20, 10)], margin_deg=0.05)
        self.assertEqual(len(coasts), 1)
        self.assertAlmostEqual(F.length_km(coasts[0]), 3310, delta=40)    # west and south sides 1112 km, north side 1095 km (the cos of 10 degrees)

    def test_the_border_side_is_not_in_the_coast(self):
        coasts = F.coast_lines(box(0, 0, 10, 10), [box(10, 0, 20, 10)], margin_deg=0.05)
        self.assertFalse(any(abs(x - 10.0) < 0.01 and 0.5 < y < 9.5 for x, y in coasts[0]))

    def test_two_neighbours_on_opposite_sides_leave_two_coasts_longest_first(self):
        coasts = F.coast_lines(box(0, 0, 10, 10), [box(4, 10, 6, 20), box(4, -10, 6, 0)], margin_deg=0.05)
        self.assertEqual(len(coasts), 2)
        self.assertGreaterEqual(F.length_km(coasts[0]), F.length_km(coasts[1]))

    def test_a_stretch_shorter_than_half_a_degree_is_dropped(self):
        coasts = F.coast_lines(box(0, 0, 10, 10), [box(0.3, -5, 9.9, 15)], margin_deg=0.05)
        self.assertTrue(all(len(c) < 2 or F.length_km(c) >= 0.5 * 111 * 0.9 for c in coasts))
        self.assertEqual(len(coasts), 2)          # the two short ends (0.3 and 0.1 degree) are dropped, the long sides stay

    def test_no_neighbour_keeps_the_whole_outline(self):
        coasts = F.coast_lines(box(0, 0, 10, 10), [], margin_deg=0.05)
        self.assertEqual(len(coasts), 1)
        self.assertEqual(len(coasts[0]), 5)


class Length(unittest.TestCase):
    def test_one_degree_of_latitude_is_about_111_km(self):
        self.assertAlmostEqual(F.length_km(np.array([[0.0, 45.0], [0.0, 46.0]])), 111.2, delta=0.5)


if __name__ == '__main__':
    unittest.main()
