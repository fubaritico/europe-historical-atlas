"""Tests of jonction_europe.py on boxes in the working plane. Run: `outils/py jonction_europe.test.py`. Needs shapely >= 2."""
import json
import os
import sys
import tempfile
import unittest

from shapely.geometry import Point, Polygon, box

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import jonction_europe as J  # noqa: E402
import plan_geo as PG  # noqa: E402

PLANE = PG.Plane(47.0)


def state(code: str, geom) -> dict:
    """A state record as `assembler_plan.territories_of_plan` returns it, reduced to what the join reads."""
    return {'id': code, 'geometry': geom}


class RingFiles(unittest.TestCase):
    def write(self, data: dict) -> str:
        f = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False)
        json.dump(data, f)
        f.close()
        self.addCleanup(os.unlink, f.name)
        return f.name

    def test_a_ring_key_is_read(self):
        self.assertEqual(J.ring_of(self.write({'ring': [[0, 0], [1, 0], [1, 1]]})), [[0, 0], [1, 0], [1, 1]])

    def test_a_ringlonlat_key_is_read(self):
        self.assertEqual(J.ring_of(self.write({'ringLonLat': [[2, 2], [3, 2], [3, 3]]})), [[2, 2], [3, 2], [3, 3]])

    def test_a_file_with_neither_key_raises(self):
        with self.assertRaises(KeyError):
            J.ring_of(self.write({'points': []}))


class Repair(unittest.TestCase):
    BOW_TIE = Polygon([(0, 0), (10, 10), (10, 0), (0, 10)])          # self-intersecting: two triangles meeting at a point

    def test_a_valid_polygon_comes_back_as_it_is(self):
        b = box(0, 0, 5, 5)
        self.assertIs(J.valid_polygons(b), b)

    def test_a_bow_tie_becomes_a_valid_multipolygon_with_both_lobes(self):
        fixed = J.valid_polygons(self.BOW_TIE)
        self.assertTrue(fixed.is_valid)
        self.assertAlmostEqual(fixed.area, 50.0, places=6)


class Joining(unittest.TestCase):
    def overlapping(self):
        return [state('A', box(0, 0, 24, 10)), state('B', box(16, 0, 40, 10))]

    def test_the_preferred_state_keeps_the_whole_overlap(self):
        out, _ = J.join_states(self.overlapping(), [('A', 'B')], PLANE)
        a, b = {p['id']: p['geometry'] for p in out}['A'], {p['id']: p['geometry'] for p in out}['B']
        self.assertAlmostEqual(a.area, 240.0, delta=2.0)
        self.assertLess(a.intersection(b).area, 1e-6)

    def test_without_preference_the_border_is_the_median(self):
        out, _ = J.join_states(self.overlapping(), [], PLANE)
        geoms = {p['id']: p['geometry'] for p in out}
        self.assertTrue(geoms['A'].contains(Point(19, 5)) and geoms['B'].contains(Point(21, 5)))

    def test_a_state_far_from_the_others_is_untouched(self):
        far = box(9000, 0, 9010, 10)
        out, report = J.join_states(self.overlapping() + [state('C', far)], [], PLANE)
        self.assertTrue({p['id']: p['geometry'] for p in out}['C'].equals(far))
        self.assertTrue(all('C' not in pair[:2] for pair in report['pairs']))

    def test_an_invalid_state_is_repaired_and_named_in_the_report(self):
        _, report = J.join_states([state('A', Repair.BOW_TIE), state('B', box(9000, 0, 9010, 10))], [], PLANE)
        self.assertEqual(report['repaired'], ['A'])

    def test_a_valid_set_reports_nothing_repaired(self):
        _, report = J.join_states(self.overlapping(), [], PLANE)
        self.assertEqual(report['repaired'], [])

    def test_a_preference_naming_an_unknown_state_raises_naming_it(self):
        with self.assertRaises(ValueError) as ctx:
            J.join_states(self.overlapping(), [('A', 'Z')], PLANE)
        self.assertIn('Z', str(ctx.exception))

    def test_the_result_keeps_every_state_in_the_input_order(self):
        out, _ = J.join_states(self.overlapping(), [], PLANE)
        self.assertEqual([p['id'] for p in out], ['A', 'B'])


if __name__ == '__main__':
    unittest.main()
