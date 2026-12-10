"""Tests of planches_candidates.py: what is a candidate plate. Run: `outils/py planches_candidates.test.py`."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import planches_candidates as P  # noqa: E402


def row(path='cartotheque/1400/france/1-souverains/x.jpg', debut='1360', fin='1360', ouvrage='Poole'):
    return {'fichier': path, 'debut': debut, 'fin': fin, 'ouvrage': ouvrage}


class Candidates(unittest.TestCase):
    def test_a_plate_about_1360_draws_1400(self):
        self.assertTrue(P.is_candidate(row(), 1400, 45))

    def test_an_overview_of_a_thousand_years_is_not_a_plate(self):
        self.assertFalse(P.is_candidate(row(debut='1000', fin='1453'), 1400, 45))

    def test_a_plate_with_no_date_is_refused_not_guessed(self):
        self.assertFalse(P.is_candidate(row(debut='', fin=''), 1400, 45))

    def test_a_detail_map_is_not_a_candidate(self):
        self.assertFalse(P.is_candidate(row(path='cartotheque/1400/france/3-detail/x.jpg'), 1400, 45))

    def test_the_level_is_the_folder_above_the_file_under_recul_too(self):
        self.assertEqual(P.level_of('cartotheque/recul/1263-1492/france/1-souverains/x.jpg'), '1-souverains')

    def test_level_of_a_short_path_is_empty(self):
        self.assertEqual(P.level_of('x.jpg'), '')

    def test_graticule_guess_follows_the_atlas(self):
        self.assertTrue(P.has_graticule(row(ouvrage='Reginald Poole, Historical Atlas')))
        self.assertFalse(P.has_graticule(row(ouvrage='Duby, Atlas historique mondial')))


class Overlap(unittest.TestCase):
    def test_a_long_map_that_shows_the_year_is_kept_only_with_overlap(self):
        r = row(debut='1180', fin='1461')
        self.assertFalse(P.is_candidate(r, 1400, 45))
        self.assertTrue(P.is_candidate(r, 1400, 45, overlap=True))

    def test_a_map_wholly_outside_the_window_is_refused_even_with_overlap(self):
        self.assertFalse(P.is_candidate(row(debut='1000', fin='1100'), 1400, 45, overlap=True))


class Zone(unittest.TestCase):
    def test_no_zone_asked_keeps_every_row(self):
        self.assertTrue(P.in_zone({'zone': 'france'}, ''))

    def test_a_zone_keeps_only_its_rows(self):
        self.assertTrue(P.in_zone({'zone': 'france'}, 'france'))
        self.assertFalse(P.in_zone({'zone': 'iberie'}, 'france'))


if __name__ == '__main__':
    unittest.main()
