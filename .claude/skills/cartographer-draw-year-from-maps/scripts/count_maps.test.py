"""Tests of count_maps: a small register in memory.

O=/Volumes/Acer/atlas-historien/outils; $O/py count_maps.test.py
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import count_maps  # noqa: E402


def row(zone, start, end, author='A', name='m'):
    return {'fichier': f'{zone}/{name}.jpg', 'zone': zone, 'debut': str(start), 'fin': str(end), 'auteur': author}


def full(year):
    rows = [row('europe', year, year, 'Shepherd'), row('europe', year, year, 'Droysen')]
    return rows + [row(region, year, year) for region in count_maps.REGIONS]


class CountMaps(unittest.TestCase):
    # happy path
    def test_passes_with_two_general_authors_and_a_map_a_region(self):
        result = count_maps.count(full(900), 900)
        self.assertTrue(result['enough'])
        self.assertEqual(result['missing'], [])
        self.assertEqual(result['general'], {'maps': 2, 'authors': 2})

    # variants
    def test_counts_a_map_whose_dates_end_within_the_window(self):
        rows = [r for r in full(900) if r['zone'] != 'rus'] + [row('rus', 850, 880)]
        self.assertTrue(count_maps.count(rows, 900, 30)['enough'])
        self.assertEqual(count_maps.count(rows, 900, 10)['missing'], ['rus'])

    # managed errors
    def test_names_the_region_left_without_a_map(self):
        rows = [r for r in full(900) if r['zone'] != 'maghreb']
        result = count_maps.count(rows, 900)
        self.assertFalse(result['enough'])
        self.assertEqual(result['missing'], ['maghreb'])

    def test_two_general_maps_of_one_author_are_not_enough(self):
        rows = [r for r in full(900) if r['zone'] != 'europe']
        rows += [row('europe', 900, 900, 'Shepherd', 'a'), row('europe', 900, 900, 'shepherd ', 'b')]
        self.assertEqual(count_maps.count(rows, 900)['missing'], ['europe'])

    # edge cases
    def test_skips_a_row_without_a_readable_date(self):
        rows = full(900) + [row('france', '—', '')]
        self.assertEqual(count_maps.count(rows, 900)['regions']['france'], 1)

    def test_an_empty_register_misses_everything(self):
        result = count_maps.count([], 900)
        self.assertEqual(result['missing'], ['europe', *count_maps.REGIONS])


if __name__ == '__main__':
    unittest.main()
