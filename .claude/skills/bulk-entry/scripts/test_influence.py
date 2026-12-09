"""Tests of influence.py — literals only, no base: python3 -I -m unittest test_influence (from this folder) or
python3 -I <this file>."""
import math
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import influence  # noqa: E402


def place(i, lon, lat, country, n1, name=None):
    return {'place': i, 'qid': 'Q%d' % i, 'name': name or 'p%d' % i, 'lonlat': (lon, lat), 'title': n1,
            'country': country, 'n1': n1, 'line': {'source': i, 'where': 'p. %d' % i, 'quotation': 'q%d' % i}}


# 0.01° of latitude is 1.11 km
KM = 0.009


class Km(unittest.TestCase):
    def test_one_degree_of_latitude(self):
        self.assertAlmostEqual(influence.km((3.0, 50.0), (3.0, 51.0)), 111.2, delta=0.2)

    def test_same_point(self):
        self.assertEqual(influence.km((3.0, 50.0), (3.0, 50.0)), 0)


class Chain(unittest.TestCase):
    def test_climbs_to_the_top_preferring_the_effective_bond(self):
        links = {1: [(1, 9), (0, 2)], 2: [(0, 3)]}
        self.assertEqual(influence.chain_of(1, links), [1, 2, 3])

    def test_a_cycle_stops(self):
        self.assertEqual(influence.chain_of(1, {1: [(0, 2)], 2: [(0, 1)]}), [1, 2])

    def test_a_title_with_no_link_is_its_own_top(self):
        self.assertEqual(influence.chain_of(7, {}), [7])


class Deduce(unittest.TestCase):
    limits = {'country': 15, 'n1': 5}

    def test_close_neighbour_gives_its_n1(self):
        pts = [place(1, 3.0, 50.0, 'FR', 'Flandre')]
        r = influence.deduce((3.0, 50.0 + 3 * KM), pts, self.limits)
        self.assertEqual((r['rank'], r['title']), ('n-1', 'Flandre'))
        self.assertEqual(r['line']['source'], 1)

    def test_between_the_two_distances_gives_the_country_only(self):
        pts = [place(1, 3.0, 50.0, 'FR', 'Flandre')]
        r = influence.deduce((3.0, 50.0 + 10 * KM), pts, self.limits)
        self.assertEqual((r['rank'], r['title']), ('country', 'FR'))

    def test_beyond_the_country_distance_is_uncertain(self):
        pts = [place(1, 3.0, 50.0, 'FR', 'Flandre')]
        r = influence.deduce((3.0, 50.0 + 30 * KM), pts, self.limits)
        self.assertEqual((r['rank'], r['title']), ('uncertain', 'FR'))

    def test_a_rival_country_nearly_as_close_is_a_border_case(self):
        pts = [place(1, 3.0, 50.0, 'FR', 'Flandre', 'Menin'), place(2, 3.0, 50.0 + 6.5 * KM, 'HRE', 'Hainaut', 'Mouscron')]
        r = influence.deduce((3.0, 50.0 + 3 * KM), pts, self.limits)
        self.assertEqual(r['rank'], 'uncertain')
        self.assertEqual(r['rival']['name'], 'Mouscron')

    def test_a_rival_much_farther_does_not_make_a_border(self):
        pts = [place(1, 3.0, 50.0, 'FR', 'Flandre'), place(2, 3.0, 50.0 + 40 * KM, 'HRE', 'Hainaut')]
        r = influence.deduce((3.0, 50.0 + 2 * KM), pts, self.limits)
        self.assertEqual(r['rank'], 'n-1')

    def test_the_place_itself_is_never_its_own_neighbour(self):
        pts = [place(1, 3.0, 50.0, 'FR', 'Flandre'), place(2, 3.0, 50.0 + 10 * KM, 'FR', 'Artois')]
        r = influence.deduce((3.0, 50.0), pts, self.limits, exclude=1)
        self.assertEqual(r['neighbour']['place'], 2)

    def test_no_read_place_at_all(self):
        self.assertIsNone(influence.deduce((3.0, 50.0), [], self.limits))


class Thresholds(unittest.TestCase):
    def row(self, band, n, c, v):
        return {'band': band, 'places': n, 'country': c, 'n1': v}

    def test_walks_out_while_every_band_agrees(self):
        t = [self.row(5, 100, .98, .9), self.row(10, 100, .94, .7), self.row(15, 100, .91, .6),
             self.row(20, 100, .88, .7), self.row(30, 100, .95, .7), self.row(math.inf, 50, .7, .5)]
        self.assertEqual(influence.thresholds(t), {'country': 15, 'n1': 5})

    def test_a_band_too_small_measures_nothing(self):
        t = [self.row(5, 10, 1, 1), self.row(10, 100, .95, .95)]
        self.assertEqual(influence.thresholds(t), {'country': 0, 'n1': 0})


class Agreement(unittest.TestCase):
    def test_counts_by_band_of_the_nearest(self):
        pts = [place(1, 3.0, 50.0, 'FR', 'A'), place(2, 3.0, 50.0 + 3 * KM, 'FR', 'B')]
        five = influence.agreement(pts)[0]
        self.assertEqual((five['band'], five['places'], five['country'], five['n1']), (5, 2, 1.0, 0.0))


if __name__ == '__main__':
    unittest.main()
