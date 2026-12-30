"""Tests of exporter_plan on adjacent squares in km — shared anchors, T-junctions, a vassal over its suzerain:
  O=/Volumes/Acer/atlas-historien/outils; $O/py exporter_plan.test.py   (needs shapely >= 2)"""
import os
import sys
import unittest

from shapely.geometry import Polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import exporter_plan as X  # noqa: E402


def sq(x0, y0, x1, y1):
    """A rectangle polygon."""
    return Polygon([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def P(pid, geom, suz=None, rank='kingdom'):
    """A territory record."""
    return {'id': pid, 'name': pid, 'rank': rank, 'colour': '#000000', 'suzerain': suz, 'geometry': geom}


def ring_of(plan, pid):
    """The anchors of the first ring of a territory as coordinate tuples."""
    c = next(c for c in plan['claims'] if c['territory'] == pid)
    return [tuple(plan['anchors'][i]) for i in c['rings'][0]]


class Shared(unittest.TestCase):
    def test_two_neighbours_name_the_same_anchors_along_their_border(self):
        a, b = sq(0, 0, 10, 10), sq(10, 0, 20, 10)
        plan, _ = X.build([P('a', a), P('b', b)], 1400)
        ra, rb = set(ring_of(plan, 'a')), set(ring_of(plan, 'b'))
        self.assertGreaterEqual(len(ra & rb), 2)

    def test_a_t_junction_vertex_is_inserted_into_the_other_ring(self):
        # b's side has an extra vertex at (10, 5) that a's side lacks: a must receive it, or the border would be two lines
        a = sq(0, 0, 10, 10)
        b = Polygon([(10, 0), (20, 0), (20, 10), (10, 10), (10, 5)])
        plan, _ = X.build([P('a', a), P('b', b)], 1400)
        deg = X.to_deg((10, 5))
        self.assertTrue(any(abs(x - deg[0]) < 1e-8 and abs(y - deg[1]) < 1e-8 for x, y in ring_of(plan, 'a')))

    def test_the_anchor_table_has_no_duplicate_point(self):
        plan, _ = X.build([P('a', sq(0, 0, 10, 10)), P('b', sq(10, 0, 20, 10))], 1400)
        self.assertEqual(len(plan['anchors']), len({tuple(p) for p in plan['anchors']}))
        self.assertEqual(len(plan['anchors']), 6)

    def test_a_ring_does_not_repeat_its_first_anchor(self):
        plan, _ = X.build([P('a', sq(0, 0, 10, 10))], 1400)
        r = plan['claims'][0]['rings'][0]
        self.assertNotEqual(r[0], r[-1])


class Vassal(unittest.TestCase):
    def test_a_vassal_keeps_its_suzerain_whole_and_shares_its_border_anchors(self):
        king, vassal = sq(0, 0, 20, 20), sq(0, 0, 8, 8)
        plan, reg = X.build([P('king', king), P('vassal', vassal, suz='king', rank='county')], 1400)
        self.assertEqual({c['territory'] for c in plan['claims']}, {'king', 'vassal'})
        self.assertEqual({p['id']: p['suzerain'] for p in reg['territories']}, {'king': None, 'vassal': 'king'})
        self.assertGreaterEqual(len(set(ring_of(plan, 'king')) & set(ring_of(plan, 'vassal'))), 1)

    def test_the_registry_says_the_format_of_a_year(self):
        _, reg = X.build([P('a', sq(0, 0, 1, 1))], 1400)
        self.assertEqual(set(reg['territories'][0]), {'id', 'name', 'rank', 'status', 'suzerain', 'existsFrom', 'existsTo', 'colour', 'showName'})


class Uncovered(unittest.TestCase):
    def test_a_strip_between_two_states_is_reported_with_its_area(self):
        land = sq(0, 0, 30, 10)
        pieces = X.uncovered(land, [sq(0, 0, 14, 10), sq(16, 0, 30, 10)], min_km2=1)
        self.assertEqual(len(pieces), 1)
        self.assertAlmostEqual(pieces[0][0], 20.0, places=6)

    def test_nothing_is_reported_when_the_states_cover_the_land(self):
        self.assertEqual(X.uncovered(sq(0, 0, 20, 10), [sq(0, 0, 10, 10), sq(10, 0, 20, 10)], min_km2=1), [])

    def test_pieces_under_the_threshold_are_left_out(self):
        self.assertEqual(X.uncovered(sq(0, 0, 30, 10), [sq(0, 0, 14.9, 10), sq(15, 0, 30, 10)], min_km2=5), [])


class Slug(unittest.TestCase):
    def test_a_name_becomes_an_id(self):
        self.assertEqual(X.slug("comté de Barcelone"), 'comte-de-barcelone')
        self.assertEqual(X.slug("Royaume d'Aragon"), 'royaume-d-aragon')


if __name__ == '__main__':
    unittest.main()
