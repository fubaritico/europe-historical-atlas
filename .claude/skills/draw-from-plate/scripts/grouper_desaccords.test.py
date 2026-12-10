"""Tests of grouper_desaccords on literals and a temporary file:
  O=/Volumes/Acer/atlas-historien/outils; $O/py grouper_desaccords.test.py"""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import grouper_desaccords as G  # noqa: E402


def row(lieu, holder, cms, carte, verdict='CMS à vérifier', dist='40.0'):
    """Build one table row."""
    return {'lieu': lieu, 'lon': '0', 'lat': '0', 'carte': carte, 'cms': cms, 'distance_frontiere_km': dist, 'verdict': verdict,
            'chaine': '%s > Royaume X' % holder}


class Grouping(unittest.TestCase):
    ROWS = [row('A', 'ordre de Santiago', 'Castille', 'Portugal'), row('B', 'ordre de Santiago', 'Castille', 'Portugal'),
            row('C', 'comté de Barcelone', 'Aragon', 'Portugal'), row('D', 'ordre de Santiago', 'Castille', 'Portugal', G.NEAR, '4.0')]

    def test_places_sharing_a_holder_and_a_pair_of_states_make_one_series(self):
        series = G.group(self.ROWS)
        key = ('ordre de Santiago', 'Castille', 'Portugal', 'CMS à vérifier')
        self.assertEqual([r['lieu'] for r in series[key]], ['A', 'B'])

    def test_the_largest_series_comes_first(self):
        first = next(iter(G.group(self.ROWS)))
        self.assertEqual(first[0], 'ordre de Santiago')
        self.assertEqual(len(G.group(self.ROWS)[first]), 2)

    def test_a_place_near_the_border_is_kept_apart_from_the_same_holder_far_away(self):
        self.assertEqual(len(G.group(self.ROWS)), 3)

    def test_the_holder_is_the_foot_of_the_chain(self):
        self.assertEqual(G.holder_of('ordre de Santiago > royaume de Portugal'), 'ordre de Santiago')
        self.assertEqual(G.holder_of(''), '(aucun)')


class Brief(unittest.TestCase):
    def test_the_distance_to_the_state_the_cms_gives_is_said_when_the_table_has_it(self):
        far = dict(row('Arouca', 'comté de Barcelone', 'Aragon', 'Portugal'), distance_etat_cms_km='412.0')
        text = G.render([far], 'x.tsv')
        self.assertIn('jusqu\'à 412 km de l\'État que le CMS leur donne', text)
        self.assertIn('à 412.0 km de l\'État du CMS', text)

    def test_a_table_without_that_column_still_renders(self):
        self.assertNotIn('de l\'État que le CMS', G.render(Grouping.ROWS, 'x.tsv'))

    def test_the_page_says_how_many_places_series_and_near_ones(self):
        text = G.render(Grouping.ROWS, 'x.tsv')
        self.assertIn('4 lieux en désaccord, 3 séries, dont 1 lieux près de la frontière', text)

    def test_a_near_series_asks_whether_the_trace_or_the_cms_is_at_fault(self):
        text = G.render(Grouping.ROWS, 'x.tsv')
        self.assertIn('Le trait de la carte ou le CMS', text)

    def test_every_place_is_listed_with_its_chain(self):
        text = G.render(Grouping.ROWS, 'x.tsv')
        for name in ('A', 'B', 'C', 'D'):
            self.assertIn('- %s (à' % name, text)
        self.assertIn('chaîne : ordre de Santiago > Royaume X', text)

    def test_a_table_without_the_needed_columns_raises(self):
        with tempfile.NamedTemporaryFile('w', suffix='.tsv', delete=False, encoding='utf-8') as f:
            f.write('lieu\tcarte\nA\tPortugal\n')
        try:
            with self.assertRaises(ValueError):
                G.read_table(f.name)
        finally:
            os.unlink(f.name)


if __name__ == '__main__':
    unittest.main()
