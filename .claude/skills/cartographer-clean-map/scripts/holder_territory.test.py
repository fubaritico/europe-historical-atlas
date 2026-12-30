"""Tests of holder_territory.territory_of on literals: python3 -I holder_territory.test.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from holder_territory import territory_of  # noqa: E402

BY_TERRITORY, BY_WIKIDATA = {1: 'france', 2: 'bretagne'}, {'Q1': 'france'}


def city(holder, *territories):
    """A sheet with its holder and one reading of its chain."""
    return {'holder': holder, 'chain': [{'territories': [{'territory': t} for t in territories], 'end': 'sovereign'}] if territories else None}


class TerritoryOf(unittest.TestCase):
    def test_the_holder_drawn_is_the_territory(self):
        self.assertEqual(territory_of(city({'territory': 2}, 2, 1), BY_TERRITORY, BY_WIKIDATA), 'bretagne')

    def test_a_holder_without_a_drawn_territory_is_found_by_its_wikidata(self):
        self.assertEqual(territory_of(city({'territory': 9, 'wikidata': 'Q1'}), BY_TERRITORY, BY_WIKIDATA), 'france')

    def test_a_holder_not_drawn_climbs_to_the_nearest_drawn_above(self):
        self.assertEqual(territory_of(city({'territory': 9}, 9, 2, 1), BY_TERRITORY, BY_WIKIDATA), 'bretagne')

    def test_no_holder_and_no_chain_is_no_territory(self):
        self.assertIsNone(territory_of(city(None), BY_TERRITORY, BY_WIKIDATA))

    def test_a_chain_of_another_shape_is_an_error_never_a_silent_none(self):
        with self.assertRaises(KeyError):
            territory_of({'holder': None, 'chain': [{'titles': []}]}, BY_TERRITORY, BY_WIKIDATA)


if __name__ == '__main__':
    unittest.main()
