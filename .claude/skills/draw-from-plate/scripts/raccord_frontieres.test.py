"""Tests of raccord_frontieres.raccord on boxes in km (the answers are known by hand):
  O=/Volumes/Acer/atlas-historien/outils; $O/py raccord_frontieres.test.py   (needs shapely >= 2)"""
import os
import sys
import unittest

from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import raccord_frontieres as R  # noqa: E402


def join(polys, **kw):
    """Run the join with a coarse simplification so that the tests stay quick."""
    kw.setdefault('area_tol_pct', 100.0)
    return R.raccord(polys, spacing_km=0.5, **kw)


class Overlap(unittest.TestCase):
    A, B = box(0, 0, 24, 10), box(16, 0, 40, 10)           # they overlap on x in [16, 24]

    def test_the_border_is_the_median_line_of_an_overlap(self):
        out, _ = join({'A': self.A, 'B': self.B})
        self.assertTrue(out['A'].contains(Point(19, 5)))
        self.assertTrue(out['B'].contains(Point(21, 5)))

    def test_no_overlap_remains_and_the_land_is_the_same(self):
        out, _ = join({'A': self.A, 'B': self.B})
        self.assertLess(out['A'].intersection(out['B']).area, 1e-6)
        self.assertAlmostEqual(unary_union(list(out.values())).area, 400.0, places=4)

    def test_the_preferred_state_keeps_the_whole_overlap(self):
        out, _ = join({'A': self.A, 'B': self.B}, prefer=[('A', 'B')])
        self.assertAlmostEqual(out['A'].area, 240.0, places=3)      # A keeps x up to 24
        self.assertAlmostEqual(out['B'].area, 160.0, places=3)


class Neighbours(unittest.TestCase):
    FAR = {'A': box(0, 0, 24, 10), 'B': box(16, 0, 40, 10), 'C': box(5000, 0, 5024, 10), 'D': box(5016, 0, 5040, 10)}      # two overlaps, 4960 km apart

    def test_only_neighbouring_pairs_get_a_median_line(self):
        asked = []
        original = R.bisector
        R.bisector = lambda a, b, spacing: (asked.append((a.bounds, b.bounds)), original(a, b, spacing))[1]
        try:
            join(dict(self.FAR))
        finally:
            R.bisector = original
        self.assertEqual(len(asked), 2)         # A with B, and C with D: no pair across the 4960 km

    def test_each_overlap_is_still_cut_at_its_own_median(self):
        out, _ = join(dict(self.FAR))
        self.assertTrue(out['A'].contains(Point(19, 5)) and out['B'].contains(Point(21, 5)))
        self.assertTrue(out['C'].contains(Point(5019, 5)) and out['D'].contains(Point(5021, 5)))


class Strip(unittest.TestCase):
    A, B = box(0, 0, 18, 10), box(22, 0, 40, 10)           # a strip of 4 km between them

    def test_a_strip_between_two_states_is_shared_at_the_median(self):
        out, rep = join({'A': self.A, 'B': self.B})
        self.assertTrue(out['A'].contains(Point(19.5, 5)))
        self.assertTrue(out['B'].contains(Point(20.5, 5)))
        self.assertTrue(38.0 < rep['strips_km2'] <= 40.0)       # the closing rounds the strip's ends at the open coast

    def test_the_loser_receives_the_strip_so_the_border_follows_the_winners_trace(self):
        out, rep = join({'A': self.A, 'B': self.B}, prefer=[('A', 'B')])
        self.assertAlmostEqual(out['B'].area, 180.0 + rep['strips_km2'], places=3)     # B reaches A's line
        self.assertAlmostEqual(out['A'].area, 180.0, places=3)

    def test_a_strip_wider_than_the_limit_is_left_alone(self):
        out, rep = join({'A': box(0, 0, 10, 10), 'B': box(60, 0, 70, 10)}, gap_km=10.0)
        self.assertEqual(rep['strips_km2'], 0.0)
        self.assertAlmostEqual(out['A'].area, 100.0, places=4)


class Coast(unittest.TestCase):
    def test_a_bay_touching_one_state_is_not_filled(self):
        a = box(0, 0, 30, 10).difference(box(10, 0, 14, 6))     # a bay cut into A's south side
        out, rep = join({'A': a, 'B': box(30, 0, 50, 10)})
        self.assertFalse(out['A'].contains(Point(12, 3)))
        self.assertEqual(rep['strips_km2'], 0.0)

    def test_the_coast_keeps_its_points(self):
        a = box(0, 0, 24, 10)
        b = box(16, 0, 40, 10)
        out, _ = join({'A': a, 'B': b})
        self.assertEqual(out['A'].bounds[:2], (0.0, 0.0))
        self.assertEqual(out['B'].bounds[2:], (40.0, 10.0))


class Borders(unittest.TestCase):
    def test_a_shared_border_is_one_line_with_the_same_points_on_both_sides(self):
        out, _ = join({'A': box(0, 0, 24, 10), 'B': box(16, 0, 40, 10)})
        shared = out['A'].boundary.intersection(out['B'].boundary)
        self.assertAlmostEqual(shared.length, 10.0, places=3)
        in_a = {(round(x, 9), round(y, 9)) for x, y in out['A'].exterior.coords if 19.9 < x < 20.1}
        in_b = {(round(x, 9), round(y, 9)) for x, y in out['B'].exterior.coords if 19.9 < x < 20.1}
        self.assertEqual(in_a, in_b)

    def test_a_saw_tooth_border_is_simplified_once_and_stays_one_line(self):
        right = [(20 + (0.1 if i % 2 else -0.1), i * 0.5) for i in range(21)]       # A's trace: a saw-tooth along x = 20
        left = [(20.4 + (0.1 if i % 2 else -0.1), i * 0.5) for i in range(21)]      # B's trace, 0.4 km to the east
        a = Polygon([(0, 0)] + right + [(0, 10)])
        b = Polygon(left + [(40, 10), (40, 0)])
        out, rep = join({'A': a, 'B': b}, simplify_km=0.4)
        self.assertGreater(rep['borders']['before'], 20)
        self.assertLessEqual(rep['borders']['after'], 4)
        self.assertGreater(out['A'].boundary.intersection(out['B'].boundary).length, 9.5)

    def test_three_states_meet_at_one_point_without_overlap(self):
        polys = {'A': box(0, 0, 22, 20), 'B': box(18, 0, 40, 10), 'C': box(18, 8, 40, 20)}
        out, _ = join(polys)
        for x, y in (('A', 'B'), ('A', 'C'), ('B', 'C')):
            self.assertLess(out[x].intersection(out[y]).area, 1e-6)
        self.assertAlmostEqual(unary_union(list(out.values())).area, unary_union(list(polys.values())).area, places=3)


class Preference(unittest.TestCase):
    def test_a_preference_leaves_the_other_borders_at_the_median(self):
        polys = {'A': box(0, 0, 22, 10), 'B': box(18, 0, 40, 10), 'C': box(38, 0, 60, 10)}      # A/B overlap 4 km, B/C overlap 2 km
        out, _ = join(polys, prefer=[('A', 'B')])
        self.assertTrue(out['A'].contains(Point(21.5, 5)))          # A's trace holds up to x = 22
        self.assertTrue(out['B'].contains(Point(38.5, 5)))          # B and C meet at the median, x = 39
        self.assertTrue(out['C'].contains(Point(39.5, 5)))

    def test_a_preference_naming_an_unknown_state_raises(self):
        with self.assertRaises(R.RaccordError):
            join({'A': box(0, 0, 24, 10), 'B': box(16, 0, 40, 10)}, prefer=[('A', 'Z')])


class Holes(unittest.TestCase):
    def test_a_hole_no_state_holds_is_given_back(self):
        a = box(0, 0, 20, 20).difference(box(5, 5, 8, 8))                 # a 9 km2 loop in A
        out, rep = R.fill_holes({'A': a, 'B': box(30, 0, 50, 20)})
        self.assertAlmostEqual(out['A'].area, 400.0, places=4)
        self.assertEqual(out['A'].geom_type, 'Polygon')
        self.assertEqual(len(out['A'].interiors), 0)
        self.assertEqual(rep['A']['holes'], 1)
        self.assertAlmostEqual(rep['A']['km2'], 9.0, places=4)

    def test_a_hole_held_by_another_state_stays_an_enclave(self):
        a = box(0, 0, 20, 20).difference(box(5, 5, 8, 8))
        out, rep = R.fill_holes({'A': a, 'B': box(5, 5, 8, 8)})
        self.assertAlmostEqual(out['A'].area, 391.0, places=4)
        self.assertEqual(rep['A']['holes'], 0)

    def test_a_hole_larger_than_the_limit_raises(self):
        a = box(0, 0, 40, 40).difference(box(5, 5, 25, 25))                # a 400 km2 hole
        with self.assertRaises(R.RaccordError):
            R.fill_holes({'A': a}, max_km2=300.0)

    def test_an_island_inside_a_hole_is_kept(self):
        a = box(0, 0, 20, 20).difference(box(5, 5, 12, 12)).union(box(8, 8, 9, 9))      # a hole of 49 km2 with an island in it
        out, _ = R.fill_holes({'A': a})
        self.assertAlmostEqual(out['A'].area, 400.0, places=4)


class Coast(unittest.TestCase):
    A, B = box(0, 0, 20, 20), box(20, 0, 40, 20)

    def test_a_spike_thinner_than_the_limit_is_cut(self):
        a = self.A.union(box(20 - 8, 20, 20 - 7, 26))                    # a 1 km wide spike, 6 km long, on A's north coast
        out, rep = R.smooth_coast({'A': a, 'B': self.B}, radius_km=1.5)
        self.assertFalse(out['A'].contains(Point(12.5, 24)))
        self.assertAlmostEqual(out["A"].area, 400.0, delta=3.0)      # the opening rounds each convex corner: about 0.7 km2 apiece (coarse arcs)
        self.assertGreater(rep['removed_km2'], 5.0)

    def test_a_slit_narrower_than_the_limit_is_filled_by_the_state_around_it(self):
        a = self.A.difference(box(9.5, 0, 10.5, 6))                      # a 1 km wide, 6 km deep notch from the south coast
        out, rep = R.smooth_coast({'A': a, 'B': self.B}, radius_km=1.5)
        self.assertTrue(out['A'].contains(Point(10, 3)))
        self.assertAlmostEqual(out["A"].area, 400.0, delta=3.0)      # the opening rounds each convex corner: about 0.7 km2 apiece (coarse arcs)
        self.assertEqual(rep['unplaced_km2'], 0.0)

    def test_a_wide_bay_is_kept(self):
        a = self.A.difference(box(5, 0, 12, 6))                          # a 7 km wide bay
        out, _ = R.smooth_coast({'A': a, 'B': self.B}, radius_km=1.5)
        self.assertFalse(out['A'].contains(Point(8, 3)))

    def test_a_pocket_enclosed_between_two_states_is_filled_and_given_to_one(self):
        a = self.A.difference(box(18, 8, 20, 12))                        # a 4 x 4 km pocket straddling the border, a hole of neither state
        b = self.B.difference(box(20, 8, 22, 12))
        out, rep = R.smooth_coast({'A': a, 'B': b}, radius_km=1.5)
        self.assertAlmostEqual(unary_union(list(out.values())).area, 800.0, delta=3.0)
        self.assertEqual(len(unary_union(list(out.values())).interiors) if unary_union(list(out.values())).geom_type == 'Polygon' else 0, 0)
        self.assertGreater(rep['added_km2'], 15.0)

    def test_a_pocket_larger_than_the_limit_raises(self):
        a = self.A.difference(box(14, 4, 20, 16))
        b = self.B.difference(box(20, 4, 26, 16))                        # a 12 x 12 km pocket: 144 km2
        with self.assertRaises(R.RaccordError):
            R.smooth_coast({'A': a, 'B': b}, radius_km=1.5, hole_km2=100.0)

    def test_the_border_between_two_states_does_not_move_and_no_gap_opens(self):
        a = self.A.union(box(5, 20, 6, 26))
        out, _ = R.smooth_coast({'A': a, 'B': self.B}, radius_km=1.5)
        self.assertAlmostEqual(out['A'].boundary.intersection(out['B'].boundary).length, 20.0, places=3)
        self.assertLess(out['A'].intersection(out['B']).area, 1e-6)
        self.assertAlmostEqual(unary_union(list(out.values())).area, 800.0, delta=3.0)


class Slivers(unittest.TestCase):
    def test_a_thin_finger_of_one_state_inside_another_goes_to_the_other(self):
        a = box(0, 0, 40, 40)
        b = box(40, 0, 60, 40).union(box(20, 19, 40, 20.5))                # a 1.5 km wide, 20 km long finger of B running into A
        a = a.difference(box(20, 19, 40, 20.5))
        out, rep = R.absorb_slivers({'A': a, 'B': b}, radius_km=1.5)
        self.assertTrue(out['A'].contains(Point(30, 19.75)))
        self.assertEqual(rep['moved'], 1)
        self.assertAlmostEqual(out['A'].area + out['B'].area, 40 * 40 + 20 * 40, places=3)
        self.assertLess(out['A'].intersection(out['B']).area, 1e-6)

    def test_a_wide_part_is_not_moved(self):
        out, rep = R.absorb_slivers({'A': box(0, 0, 20, 20), 'B': box(20, 0, 40, 20)}, radius_km=1.5)
        self.assertEqual(rep['moved'], 0)
        self.assertAlmostEqual(out['A'].area, 400.0, places=3)

    def test_a_thin_spike_on_the_coast_touching_no_other_state_stays(self):
        a = box(0, 0, 20, 20).union(box(8, 20, 9, 26))
        out, rep = R.absorb_slivers({'A': a, 'B': box(20, 0, 40, 20)}, radius_km=1.5)
        self.assertEqual(rep['moved'], 0)
        self.assertTrue(out['A'].contains(Point(8.5, 24)))


class Enclaves(unittest.TestCase):
    def test_a_small_part_wholly_inside_another_state_goes_to_it(self):
        b = box(0, 0, 40, 40).difference(box(10, 10, 15, 15))
        a = box(10, 10, 15, 15).union(box(40, 0, 80, 40))                 # A: its body on the east, and a 25 km2 enclave in B
        out, moves = R.absorb_enclaves({'A': a, 'B': b}, max_km2=40.0)
        self.assertTrue(out['B'].contains(Point(12, 12)))
        self.assertAlmostEqual(out['A'].area, 1600.0, places=3)
        self.assertEqual([(m['from'], m['to']) for m in moves], [('A', 'B')])
        self.assertAlmostEqual(moves[0]['km2'], 25.0, places=3)

    def test_an_enclave_larger_than_the_limit_stays(self):
        b = box(0, 0, 40, 40).difference(box(10, 10, 20, 20))
        a = box(10, 10, 20, 20).union(box(40, 0, 80, 40))                 # 100 km2
        _, moves = R.absorb_enclaves({'A': a, 'B': b}, max_km2=40.0)
        self.assertEqual(moves, [])

    def test_a_small_island_touching_the_sea_stays(self):
        a = box(0, 0, 40, 40).union(box(50, 0, 53, 3))                    # a 9 km2 island in the sea
        _, moves = R.absorb_enclaves({'A': a, 'B': box(-40, 0, 0, 40)}, max_km2=40.0)
        self.assertEqual(moves, [])

    def test_the_largest_part_of_a_state_is_never_moved(self):
        b = box(0, 0, 40, 40).difference(box(10, 10, 15, 15))
        a = box(10, 10, 15, 15)                                           # A is only that 25 km2 part, inside B
        _, moves = R.absorb_enclaves({'A': a, 'B': b}, max_km2=40.0)
        self.assertEqual(moves, [])


class Cleaning(unittest.TestCase):
    def messy(self):
        """Two states with a hole, a slit, a spike, a thin finger and a small enclave: everything the cleaning removes."""
        a = box(0, 0, 40, 40).difference(box(5, 5, 8, 8)).difference(box(20, 0, 21, 6)).union(box(30, 40, 31, 46))
        a = a.difference(box(30, 19, 40, 20.5))                                           # a hole of A's coast side is the finger's room
        b = box(40, 0, 80, 40).union(box(30, 19, 40, 20.5)).difference(box(60, 10, 63, 13)).union(box(60, 10, 63, 13))
        return {'A': a, 'B': b}

    def test_every_parasite_goes_and_the_land_stays_one_partition(self):
        out, rep = R.clean_partition(self.messy())
        self.assertEqual(len(out['A'].interiors), 0)
        self.assertFalse(out['A'].contains(Point(30.5, 44)))                              # the spike
        self.assertTrue(out['A'].contains(Point(20.5, 3)))                                # the slit
        self.assertTrue(out['A'].contains(Point(35, 19.75)))                              # the finger of B went back to A
        self.assertLess(out['A'].intersection(out['B']).area, 1e-6)
        self.assertGreaterEqual(rep['passes'], 1)

    def test_a_clean_partition_settles_at_the_first_pass(self):
        _, rep = R.clean_partition({'A': box(0, 0, 20, 20), 'B': box(20, 0, 40, 20)})
        self.assertEqual(rep['passes'], 1)
        self.assertEqual(rep['slivers']['moved'], 0)
        self.assertEqual(rep['enclaves'], [])

    def test_a_partition_that_does_not_settle_raises(self):
        with self.assertRaises(R.RaccordError):
            R.clean_partition(self.messy(), max_passes=1)

    def test_the_report_names_every_enclave_and_says_where(self):
        b = box(0, 0, 40, 40).difference(box(10, 10, 15, 15))
        a = box(10, 10, 15, 15).union(box(40, 0, 80, 40))
        _, rep = R.clean_partition({'A': a, 'B': b})
        text = '\n'.join(R.describe_cleaning(rep, 1.5, 40.0, lambda p: (p[0] / 100.0, p[1] / 100.0)))
        self.assertIn('A -> B, 25.0 km2', text)
        self.assertIn('petites enclaves', text)


class Checks(unittest.TestCase):
    NONE = box(0, 0, 0, 0)

    def test_a_simplification_that_moves_an_area_raises(self):
        a, b = box(0, 0, 20, 10), box(20, 0, 40, 10)
        with self.assertRaises(R.RaccordError):
            R.check({'A': a, 'B': b}, {'A': a, 'B': b}, {'A': box(0, 0, 19, 10), 'B': box(19, 0, 40, 10)}, self.NONE, 0.5)

    def test_a_state_losing_more_than_its_overlaps_raises(self):
        a, b = box(0, 0, 20, 10), box(20, 0, 40, 10)             # they do not overlap: nothing may be lost
        with self.assertRaises(R.RaccordError):
            R.check({'A': a, 'B': b}, {'A': box(0, 0, 18, 10), 'B': box(18, 0, 40, 10)}, {'A': box(0, 0, 18, 10), 'B': box(18, 0, 40, 10)}, self.NONE, 100.0)

    def test_a_state_gaining_more_than_the_strips_it_touches_raises(self):
        a, b = box(0, 0, 20, 10), box(20, 0, 40, 10)             # no strip: nothing may be gained
        with self.assertRaises(R.RaccordError):
            R.check({'A': a, 'B': b}, {'A': box(0, 0, 22, 10), 'B': b}, {'A': box(0, 0, 22, 10), 'B': b}, self.NONE, 100.0)

    def test_a_lost_state_raises(self):
        a = box(0, 0, 1, 1)
        with self.assertRaises(R.RaccordError):
            R.check({'A': a, 'B': box(1, 0, 2, 1)}, {'A': a}, {'A': a}, self.NONE, 100.0)

    def test_a_remaining_overlap_raises(self):
        a, b = box(0, 0, 2, 1), box(1, 0, 3, 1)
        with self.assertRaises(R.RaccordError):
            R.check({'A': a, 'B': b}, {'A': a, 'B': b}, {'A': a, 'B': b}, self.NONE, 100.0)

    def test_the_report_is_readable(self):
        _, rep = join({'A': box(0, 0, 24, 10), 'B': box(16, 0, 40, 10)})
        text = '\n'.join(R.describe(rep))
        self.assertIn('Raccord des frontières', text)
        self.assertIn('A', text)


if __name__ == '__main__':
    unittest.main()
