"""Tests of montrer_vassaux.label_of and partition — literals only:
  O=/Volumes/Acer/atlas-historien/outils; $O/py montrer_vassaux.test.py   (needs shapely >= 2)"""
import os
import sys
import unittest

from shapely.geometry import Polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import montrer_vassaux as V  # noqa: E402


class Label(unittest.TestCase):
    def test_the_vassal_is_the_territory_just_under_the_sovereign(self):
        self.assertEqual(V.label_of(['seigneurie de X', 'comté de Barcelone', "Royaume d'Aragon"]), 'comté de Barcelone')

    def test_a_place_held_by_the_sovereign_himself_has_no_vassal(self):
        self.assertEqual(V.label_of(["Royaume d'Aragon"]), V.DIRECT)

    def test_a_direct_vassal_holding_a_place_itself_is_its_own_label(self):
        self.assertEqual(V.label_of(['comté de Barcelone', "Royaume d'Aragon"]), 'comté de Barcelone')


class Partition(unittest.TestCase):
    def setUp(self):
        self.square = Polygon([(0, 0), (100, 0), (100, 100), (0, 100)])

    def test_two_sites_split_the_square_in_two_halves(self):
        cells = V.partition([(25, 50), (75, 50)], ['A', 'B'], self.square)
        self.assertAlmostEqual(cells['A'].area, 5000, delta=5)
        self.assertAlmostEqual(cells['B'].area, 5000, delta=5)

    def test_the_cells_never_leave_the_outline(self):
        cells = V.partition([(25, 50), (75, 50)], ['A', 'B'], self.square)
        self.assertTrue(all(self.square.buffer(0.01).contains(g) for g in cells.values()))

    def test_two_sites_of_one_label_join_into_one_territory(self):
        cells = V.partition([(20, 50), (80, 50), (50, 10)], ['A', 'A', 'B'], self.square)
        self.assertEqual(set(cells), {'A', 'B'})
        self.assertAlmostEqual(cells['A'].area + cells['B'].area, 10000, delta=5)


if __name__ == '__main__':
    unittest.main()
