"""Tests of controle_cadre.classify and climb — a square country and an in-memory database only:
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
      create table territories(id integer primary key, name text);
      create table titles(id integer primary key, territory_id integer, sovereign integer);
      create table hierarchy_links(id integer primary key, vassal_id integer, suzerain_id integer, nature text,
        date_start_year integer, date_end_year integer, deleted_at text);
      insert into territories values (1,'comté de Barcelone'),(2,'Royaume d''Aragon'),(3,'royaume de Portugal');
      insert into titles values (10,1,0),(20,2,1),(30,3,1);
      insert into hierarchy_links values (1,10,20,'effective',1100,null,null),(2,10,30,'de_jure',1100,null,null);
    """)
    return db


class Climb(unittest.TestCase):
    def test_the_effective_link_is_followed_to_the_sovereign(self):
        self.assertEqual(K.climb(make_db(), 10, 1400), ['comté de Barcelone', "Royaume d'Aragon"])

    def test_a_de_jure_link_is_ignored(self):
        self.assertNotIn('royaume de Portugal', K.climb(make_db(), 10, 1400))

    def test_a_link_not_yet_started_is_ignored(self):
        self.assertEqual(K.climb(make_db(), 10, 1000), ['comté de Barcelone'])

    def test_a_cycle_ends_the_climb(self):
        db = make_db()
        db.execute("insert into hierarchy_links values (3,20,10,'effective',1100,null,null)")
        db.execute('update titles set sovereign = 0 where id = 20')
        self.assertLessEqual(len(K.climb(db, 10, 1400)), 2)


if __name__ == '__main__':
    unittest.main()
