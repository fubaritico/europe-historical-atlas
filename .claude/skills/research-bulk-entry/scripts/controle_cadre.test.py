"""Tests of controle_cadre.classify and climb (on the « sous l'autorité de » elements, REPO-783) — a square country and an in-memory database only:
  O=/Volumes/Acer/atlas-historien/outils; $O/py controle_cadre.test.py   (needs shapely)"""
import os
import sqlite3
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import controle_cadre as K  # noqa: E402

# a country of about 200 km x 200 km around (0, 40)
RING = [(-1.2, 39.1), (1.2, 39.1), (1.2, 40.9), (-1.2, 40.9)]


class Classify(unittest.TestCase):
    def setUp(self):
        self.poly = K.km_polygon(RING)

    def test_a_point_deep_inside_is_dedans(self):
        self.assertEqual(K.classify(0.0, 40.0, self.poly, 5), 'dedans')

    def test_a_point_far_outside_is_dehors(self):
        self.assertEqual(K.classify(3.0, 40.0, self.poly, 5), 'dehors')

    def test_a_point_one_km_inside_the_border_is_indetermine(self):
        self.assertEqual(K.classify(1.2 - 0.012, 40.0, self.poly, 5), 'indéterminé')

    def test_a_point_one_km_outside_the_border_is_indetermine_too(self):
        self.assertEqual(K.classify(1.2 + 0.012, 40.0, self.poly, 5), 'indéterminé')

    def test_a_self_crossing_ring_does_not_crash(self):
        bowtie = [(0, 40), (1, 41), (1, 40), (0, 41)]
        self.assertIn(K.classify(0.5, 40.5, K.km_polygon(bowtie), 1), ('dedans', 'dehors', 'indéterminé'))


def make_db():
    db = sqlite3.connect(':memory:')
    db.executescript("""
      create table territories(id integer primary key, name text, wikidata text, deleted_at text);
      create table authority_elements(id integer primary key, territory_id integer, answers_to text, suzerain_id integer,
        nature text, date_start_year integer, date_end_year integer, created_at text, updated_at text, deleted_at text);
      insert into territories values (1,'comté de Barcelone',null,null),(2,'Royaume d''Aragon',null,null),(3,'royaume de Portugal',null,null);
      insert into authority_elements values (1,1,'suzerain',2,'effective',1100,null,'','',null),
        (2,1,'suzerain',3,'homage',1100,null,'','',null),(3,2,'sovereign',null,'effective',1035,null,'','',null),
        (4,3,'sovereign',null,'effective',1139,null,'','',null);
    """)
    return K.base_periodes.Chains(db)


class Climb(unittest.TestCase):
    def test_the_effective_period_is_followed_to_the_sovereign(self):
        self.assertEqual(K.climb(make_db(), 1, 1400), ['comté de Barcelone', "Royaume d'Aragon"])

    def test_a_homage_is_not_followed_beside_an_effective_period(self):
        self.assertNotIn('royaume de Portugal', K.climb(make_db(), 1, 1400))

    def test_a_period_not_yet_started_is_not_followed(self):
        self.assertEqual(K.climb(make_db(), 1, 1000), ['comté de Barcelone'])

    def test_a_cycle_ends_the_climb(self):
        chains = make_db()
        chains.db.execute("update authority_elements set answers_to='suzerain', suzerain_id=1 where id = 3")
        self.assertEqual(K.climb(K.base_periodes.Chains(chains.db), 1, 1400), ['comté de Barcelone', "Royaume d'Aragon", 'comté de Barcelone'],
                         "the territory met again closes the loop")


if __name__ == '__main__':
    unittest.main()
