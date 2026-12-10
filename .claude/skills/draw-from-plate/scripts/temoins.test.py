"""Tests of temoins on boxes in the plane and a small in-memory base:
  O=/Volumes/Acer/atlas-historien/outils; $O/py temoins.test.py"""
import json
import os
import sqlite3
import sys
import tempfile
import unittest

from shapely.geometry import Point, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import temoins as T  # noqa: E402

A, B = box(0, 0, 100, 100), box(100, 0, 200, 100)          # two states sharing x = 100
STATES = [{'code': 'ARA', 'name': "royaume d'Aragon"}, {'code': 'CAS', 'name': 'couronne de Castille'}, {'code': 'GRA', 'name': 'émirat de Grenade'}]


def witness(x, y, state, name='W'):
    """Build a witness."""
    return {'name': name, 'point': Point(x, y), 'state': state}


class Moving(unittest.TestCase):
    def test_a_city_in_the_wrong_state_ends_inside_the_state_chosen_with_its_margin(self):
        out, rep = T.apply({'A': A, 'B': B}, [witness(110, 50, 'A')], margin=10.0, max_bridge=50.0)
        self.assertTrue(out['A'].contains(Point(110, 50)))
        self.assertTrue(out['A'].contains(Point(118, 50)))             # its disc goes with it
        self.assertEqual((rep[0]['was'], rep[0]['state']), ('B', 'A'))

    def test_the_land_moved_is_the_land_lost_and_no_gap_or_overlap_opens(self):
        out, rep = T.apply({'A': A, 'B': B}, [witness(110, 50, 'A')], margin=10.0, max_bridge=50.0)
        self.assertAlmostEqual(unary_union(list(out.values())).area, 20000.0, delta=0.05)     # the rounding of the junction is not exact to the last digit
        self.assertLess(out['A'].intersection(out['B']).area, 1e-6)
        self.assertAlmostEqual(out['A'].area - 10000.0, rep[0]['moved'], delta=0.05)
        self.assertEqual(rep[0]['from'], ['B'])

    def test_the_patch_is_joined_to_its_state_not_an_enclave(self):
        out, _ = T.apply({'A': A, 'B': B}, [witness(130, 50, 'A')], margin=10.0, max_bridge=50.0)
        self.assertEqual(out['A'].geom_type, 'Polygon')                # one piece: the corridor joined it to A

    def test_a_city_already_deep_inside_its_state_moves_nothing(self):
        out, rep = T.apply({'A': A, 'B': B}, [witness(50, 50, 'A')], margin=10.0, max_bridge=50.0)
        self.assertEqual((out['A'].area, out['B'].area), (10000.0, 10000.0))
        self.assertEqual(rep[0]['moved'], 0.0)

    def test_a_city_inside_its_state_but_nearer_the_border_than_the_margin_gets_its_margin(self):
        out, rep = T.apply({'A': A, 'B': B}, [witness(96, 50, 'A')], margin=10.0, max_bridge=50.0)
        self.assertTrue(out['A'].contains(Point(104, 50)))
        self.assertGreater(rep[0]['moved'], 0.0)

    def test_the_other_borders_do_not_move(self):
        c = box(0, 100, 100, 200)
        out, _ = T.apply({'A': A, 'B': B, 'C': c}, [witness(110, 50, 'A')], margin=10.0, max_bridge=50.0)
        self.assertAlmostEqual(out['C'].area, 10000.0, places=6)

    def test_a_corridor_that_crosses_a_third_state_takes_its_land_and_says_so(self):
        c = box(100, 0, 140, 100)                                       # a strip of C between a witness in B-land and A
        b = box(140, 0, 240, 100)
        out, rep = T.apply({'A': A, 'B': b, 'C': c}, [witness(150, 50, 'A')], margin=5.0, max_bridge=80.0)
        self.assertTrue(out['A'].contains(Point(150, 50)))
        self.assertIn('C', rep[0]['from'])
        self.assertLess(out['C'].area, 4000.0)

    def test_two_witnesses_apply_in_turn(self):
        out, rep = T.apply({'A': A, 'B': B}, [witness(110, 20, 'A', 'one'), witness(110, 80, 'A', 'two')], margin=8.0, max_bridge=50.0)
        self.assertTrue(out['A'].contains(Point(110, 20)) and out['A'].contains(Point(110, 80)))
        self.assertEqual([r['name'] for r in rep], ['one', 'two'])


class Refusals(unittest.TestCase):
    def test_a_city_too_far_from_its_state_stops_the_run_and_names_it(self):
        with self.assertRaises(T.WitnessError) as cm:
            T.apply({'A': A, 'B': B}, [witness(190, 50, 'A', 'Faraway')], margin=5.0, max_bridge=40.0)
        self.assertIn('Faraway', str(cm.exception))

    def test_a_state_the_plan_does_not_have_is_refused(self):
        with self.assertRaises(T.WitnessError):
            T.apply({'A': A}, [witness(10, 10, 'Z')], margin=5.0, max_bridge=40.0)


class Reading(unittest.TestCase):
    def test_a_decision_line_is_read_whole(self):
        with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8') as f:
            f.write("Orihuela : la carte dit Castille, le choix du dev Aragon\n\nLaguardia - Guardia : la carte dit Castille, le choix du dev Navarre\n")
        try:
            self.assertEqual(T.read_decisions(f.name), [('Orihuela', 'Castille', 'Aragon'), ('Laguardia - Guardia', 'Castille', 'Navarre')])
        finally:
            os.unlink(f.name)

    def test_a_line_that_is_no_decision_is_refused_not_guessed(self):
        with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8') as f:
            f.write('Orihuela peut-être Aragon\n')
        try:
            with self.assertRaises(T.WitnessError):
                T.read_decisions(f.name)
        finally:
            os.unlink(f.name)

    def test_a_state_word_matches_exactly_one_state_of_the_spec(self):
        self.assertEqual(T.state_code('Castille', STATES), 'CAS')
        self.assertEqual(T.state_code('grenade', STATES), 'GRA')
        with self.assertRaises(T.WitnessError):
            T.state_code('Navarre', STATES)
        with self.assertRaises(T.WitnessError):
            T.state_code('a', STATES)                                   # matches several

    def test_a_place_is_located_by_its_name_when_exactly_one_has_that_name(self):
        db = sqlite3.connect(':memory:')
        db.executescript('''
            create table places (id integer primary key, name text, location text, deleted_at text);
            create table place_periods (id integer primary key, place_id integer, date_start_year integer, deleted_at text);
            insert into places values (1, 'Orihuela', '{"coordinates": [-0.94, 38.08]}', null), (2, 'Castillo', '{"coordinates": [1, 1]}', null),
                                      (3, 'Castillo', '{"coordinates": [2, 2]}', null);
            insert into place_periods values (1, 1, 1400, null), (2, 2, 1400, null), (3, 3, 1400, null);
        ''')
        self.assertEqual(T.locate(db, 'Orihuela', 1400), (-0.94, 38.08))
        with self.assertRaises(T.WitnessError):
            T.locate(db, 'Castillo', 1400)                              # two places by that name
        with self.assertRaises(T.WitnessError):
            T.locate(db, 'Nowhere', 1400)
        with self.assertRaises(T.WitnessError):
            T.locate(db, 'Orihuela', 1300)


class Report(unittest.TestCase):
    def test_the_report_says_who_moved_a_border_and_who_did_not(self):
        _, rep = T.apply({'A': A, 'B': B}, [witness(110, 50, 'A', 'Moved'), witness(50, 50, 'A', 'Stayed')], margin=10.0, max_bridge=50.0)
        text = '\n'.join(T.describe(rep))
        self.assertIn('2, dont 1 ont déplacé un trait', text)
        self.assertIn('Moved', text)
        self.assertIn('Stayed', text)
        self.assertIn('déjà dans A', text)


if __name__ == '__main__':
    unittest.main()
