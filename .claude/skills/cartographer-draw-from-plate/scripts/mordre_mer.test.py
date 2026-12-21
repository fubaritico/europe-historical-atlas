"""Tests of mordre_mer.bite_sea on a strip of land with two states, in km:
  O=/Volumes/Acer/atlas-historien/outils; $O/py mordre_mer.test.py   (needs shapely >= 2)"""
import os
import sys
import unittest

from shapely.geometry import Point, box

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mordre_mer as M  # noqa: E402

LAND = box(0, 0, 40, 10)                      # a strip of land; everything else is sea
A, B = box(0, 0, 20, 10), box(20, 0, 40, 10)  # two states sharing x = 20


def bite(sea_km=5.0):
    """Run bite_sea on the two states."""
    return M.bite_sea({'A': A, 'B': B}, LAND, sea_km, spacing_km=1.0)


class Bite(unittest.TestCase):
    def test_a_state_takes_the_sea_next_to_its_coast(self):
        out = bite()
        self.assertTrue(out['A'].contains(Point(10, 12)))         # sea north of A
        self.assertTrue(out['A'].contains(Point(10, -3)))         # sea south of A
        self.assertTrue(out['A'].contains(Point(-3, 5)))          # sea west of A

    def test_it_never_goes_farther_than_the_margin(self):
        out = bite(5.0)
        self.assertFalse(out['A'].contains(Point(10, 16)))
        self.assertLessEqual(M.reach_km(A, out['A']), 5.0 + 0.1)

    def test_the_sea_between_two_neighbours_is_shared_at_the_middle(self):
        out = bite()
        self.assertTrue(out['A'].contains(Point(18, 12)))
        self.assertFalse(out['A'].contains(Point(22, 12)))
        self.assertTrue(out['B'].contains(Point(22, 12)))
        self.assertFalse(out['B'].contains(Point(18, 12)))

    def test_the_land_of_a_state_is_left_unchanged(self):
        out = bite()
        self.assertAlmostEqual(out['A'].intersection(LAND).area, A.area, delta=0.01)
        self.assertAlmostEqual(out['B'].intersection(LAND).area, B.area, delta=0.01)

    def test_a_state_never_bites_into_land_that_is_not_sea(self):
        other_land = box(0, 12, 40, 20)                          # a second strip of land 2 km north of the first
        out = M.bite_sea({'A': A, 'B': B}, LAND.union(other_land), 5.0, spacing_km=1.0)
        self.assertEqual(out['A'].intersection(other_land).area, 0.0)

    def test_the_two_states_do_not_overlap_after_the_bite(self):
        out = bite()
        self.assertLess(out['A'].intersection(out['B']).area, 0.01)

    def test_added_km2_measures_the_sea_taken(self):
        out = bite()
        gain = M.added_km2({'A': A, 'B': B}, out)
        self.assertGreater(gain['A'], 100.0)
        self.assertAlmostEqual(gain['A'], gain['B'], delta=5.0)


if __name__ == '__main__':
    unittest.main()
