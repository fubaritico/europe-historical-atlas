"""Tests of check_dropped.py's pure parts — literals only: python3 -I <this file>."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_dropped  # noqa: E402


class RoundOf(unittest.TestCase):
    def test_names(self):
        self.assertEqual([check_dropped.round_of(n) for n in ('bretagne.json', 'r2-nord.json', 'r3-sud.json')], [1, 2, 3])


class Merge(unittest.TestCase):
    def test_a_later_round_without_holder_keeps_the_earlier_holder(self):
        a = {'holder': 'comté', 'holderQid': 'Q1', 'fragile': True, 'witnesses': ['w'], 'existed1100': 'existed'}
        b = {'holder': None, 'existed1100': 'unknown'}
        m = check_dropped.merge(a, b)
        self.assertEqual((m['holder'], m['existed1100']), ('comté', 'existed'))

    def test_a_solid_earlier_holder_beats_a_fragile_later_one(self):
        a = {'holder': 'A', 'fragile': False}
        b = {'holder': 'B', 'fragile': True}
        self.assertEqual(check_dropped.merge(a, b)['holder'], 'A')

    def test_a_later_solid_holder_wins(self):
        a = {'holder': 'A', 'fragile': True}
        b = {'holder': 'B', 'fragile': False}
        self.assertEqual(check_dropped.merge(a, b)['holder'], 'B')

    def test_first_reading(self):
        self.assertEqual(check_dropped.merge(None, {'holder': 'A'}), {'holder': 'A'})


class Arbitrations(unittest.TestCase):
    def test_reads_the_literal_of_the_preparer(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'travail', 'scripts'))
            with open(os.path.join(d, 'travail', 'scripts', 'saisie.py'), 'w') as f:
                f.write("import os\nARB_REMOVE = {'Q5': 'doublon', 12: 'hors de 1400'}\n")
            self.assertEqual(check_dropped.arbitrations(d), {'Q5', 12})

    def test_no_preparer(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(check_dropped.arbitrations(d), set())


if __name__ == '__main__':
    unittest.main()
