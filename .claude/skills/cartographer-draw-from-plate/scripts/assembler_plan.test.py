"""Tests of assembler_plan.py on small synthetic plans. Run: `outils/py assembler_plan.test.py`. Needs shapely."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import assembler_plan as A  # noqa: E402
import exporter_plan as X  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402


def square(lon, lat, size=1.0):
    return PG.polygon([(lon, lat), (lon + size, lat), (lon + size, lat + size), (lon, lat + size), (lon, lat)])


def state(pid, geom, suzerain=None):
    return {'id': pid, 'name': pid, 'rank': 'kingdom', 'colour': '#112233', 'suzerain': suzerain, 'geometry': geom}


class Overlap(unittest.TestCase):
    def test_two_distant_states_pass(self):
        A.check_no_overlap([state('a', square(0, 40)), state('b', square(5, 40))], 50.0)

    def test_two_overlapping_states_stop_the_assembly(self):
        with self.assertRaises(A.StatesOverlap):
            A.check_no_overlap([state('a', square(0, 40)), state('b', square(0.5, 40))], 50.0)

    def test_a_vassal_over_its_suzerain_is_not_an_overlap(self):
        A.check_no_overlap([state('a', square(0, 40)), state('b', square(0.2, 40.2, 0.3), suzerain='a')], 50.0)

    def test_an_overlap_inside_the_base_is_not_checked_when_only_new_states_are(self):
        A.check_no_overlap([state('a', square(0, 40)), state('b', square(0.5, 40)), state('c', square(9, 40))], 50.0, {'c'})

    def test_an_added_state_overlapping_a_base_state_stops(self):
        with self.assertRaises(A.StatesOverlap):
            A.check_no_overlap([state('a', square(0, 40)), state('c', square(0.5, 40))], 50.0, {'c'})

    def test_a_small_overlap_under_the_limit_passes(self):
        A.check_no_overlap([state('a', square(0, 40)), state('b', square(0.999, 40))], 5000.0)


class Added(unittest.TestCase):
    def ring_file(self, name, geom):
        path = os.path.join(self.tmp, name + '.json')
        json.dump({'ring': [list(PG.to_deg(x, y)) for x, y in geom.exterior.coords]}, open(path, 'w'))
        return path

    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def test_the_zones_given_up_are_taken_out(self):
        big, hole = self.ring_file('big', square(0, 40, 4.0)), self.ring_file('hole', square(1, 41, 1.0))
        geom = A.added_geometry({'id': 'x', 'contour': big, 'minus': [hole]})
        self.assertAlmostEqual(PG.true_area_km2(geom), PG.true_area_km2(square(0, 40, 4.0)) - PG.true_area_km2(square(1, 41, 1.0)),
                               delta=0.02 * PG.true_area_km2(square(0, 40, 4.0)))

    def test_two_contours_make_one_state_in_two_parts(self):
        a, b = self.ring_file('a', square(0, 40)), self.ring_file('b', square(10, 40))
        self.assertEqual(len(A.added_geometry({'id': 'x', 'contours': [a, b]}).geoms), 2)

    def test_a_state_with_no_contour_is_refused(self):
        with self.assertRaises(ValueError):
            A.added_geometry({'id': 'x'})

    def test_a_state_emptied_by_its_zones_is_refused(self):
        a = self.ring_file('a', square(0, 40))
        with self.assertRaises(ValueError):
            A.added_geometry({'id': 'x', 'contour': a, 'minus': [self.ring_file('big', square(-1, 39, 4.0))]})


class RoundTrip(unittest.TestCase):
    def test_a_plan_read_back_gives_the_same_states_and_areas(self):
        plan, reg = X.build([state('a', square(0, 40)), state('b', square(5, 40, 2.0))], 1400)
        back = A.territories_of_plan(plan, reg)
        self.assertEqual([p['id'] for p in back], ['a', 'b'])
        self.assertAlmostEqual(PG.true_area_km2(back[1]['geometry']), PG.true_area_km2(square(5, 40, 2.0)), delta=50.0)

    def test_an_added_state_is_written_beside_the_others(self):
        plan, reg = X.build([state('a', square(0, 40))], 1400)
        territories = A.territories_of_plan(plan, reg) + [state('c', square(10, 50))]
        new_plan, new_reg = X.build(territories, 1400)
        self.assertEqual([c['territory'] for c in new_plan['claims']], ['a', 'c'])
        self.assertEqual(len(new_reg['territories']), 2)


if __name__ == '__main__':
    unittest.main()
