"""Tests of base_periodes.py — a small base in memory: python3 -I <this file>.

The cases: a sheet's chain climbed from its territory to a sovereign; the effective before the homage; an end that
leaves a gap; an « unknown » period that reads nothing; a loop; the vassals of a territory; a later « unknown » that ends a reading, and one that yields; a base not
migrated, whose chains all end « unknown » and say it.
"""
import os
import sqlite3
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_periodes as B  # noqa: E402

SCHEMA = """
create table territories (id integer primary key, name text, wikidata text, deleted_at text);
create table places (id integer primary key, name text, wikidata text, location text, deleted_at text);
create table place_periods (id integer primary key, place_id int, date_start_year int, holder_name text, under_authority_of_id int, deleted_at text);
"""
PERIODS = """
create table authority_elements (id integer primary key, territory_id int, answers_to text, suzerain_id int, nature text,
  date_start_year numeric, date_end_year numeric, created_at text, updated_at text, deleted_at text);
create table authority_elements_lines (_parent_id int, source_id int, quotation text);
create table authority_elements_persons (_parent_id int, person_id int);
"""


def base(periods=True):
    db = sqlite3.connect(":memory:")
    db.executescript(SCHEMA + (PERIODS if periods else ""))
    db.executemany("insert into territories values (?,?,?,NULL)", [(1, "royaume de France", "Q70802"), (2, "duché de Bretagne", None),
                                                                    (3, "comté de Nevers", None), (4, "duché de Bourgogne", None),
                                                                    (5, "A", None), (6, "B", None), (7, "Angleterre", "Q179876")])
    db.execute("insert into places values (1, 'Nantes', 'Q12191', NULL, NULL)")
    db.execute("insert into place_periods values (10, 1, 1400, 'Jean V', 2, NULL)")
    if periods:
        db.executemany("insert into authority_elements values (?,?,?,?,?,?,?,'','',NULL)", [
            (1, 1, "sovereign", None, "effective", 987, None), (2, 2, "suzerain", 1, "homage", 1364, None),
            (3, 2, "sovereign", None, "effective", 1365, None), (4, 4, "suzerain", 1, "effective", 1363, None),
            (5, 3, "suzerain", 4, "effective", 1384, None), (6, 5, "suzerain", 6, "effective", 1300, None),
            (7, 6, "suzerain", 5, "effective", 1300, None), (8, 7, "sovereign", None, "effective", 1066, 1649),
            (9, 7, "unknown", None, "effective", 1650, None)])
        db.execute("insert into authority_elements_lines values (5, 1, 'q')")
    return db


class Chains(unittest.TestCase):
    def test_a_sheet_climbs_from_its_territory(self):
        db = base()
        c = B.Chains(db)
        (sheet,) = B.sheets_under(db, 1400)
        self.assertEqual((sheet["name"], sheet["territory"]), ("Nantes", 2))
        self.assertEqual([(p["names"], p["end"]) for p in c.paths(2, 1400)], [(["duché de Bretagne"], "sovereign")],
                         "the effective sovereignty before the homage")
        self.assertEqual(c.paths(3, 1400)[0]["names"], ["comté de Nevers", "duché de Bourgogne", "royaume de France"])
        self.assertEqual(c.paths(3, 1400)[0]["ids"][-1], 1)
        self.assertEqual(c.wikidata(1), "Q70802")
        self.assertEqual(c.lines(5), [(1, "q")])

    def test_a_gap_an_unknown_and_a_loop(self):
        c = B.Chains(base())
        self.assertEqual(c.in_force(7, 1655), [], "an end entered, then « unknown »: nothing in force")
        self.assertEqual(c.paths(7, 1655)[0]["end"], "unknown")
        self.assertEqual(c.in_force(7, 1400), [8])

    def test_a_later_unknown_ends_an_earlier_reading_and_yields_to_one_of_its_start(self):
        db = base()
        db.executemany("insert into authority_elements values (?,?,?,?,?,?,?,'','',NULL)", [
            (10, 4, "unknown", None, "effective", 1390, None), (11, 2, "unknown", None, "effective", 1365, None)])
        c = B.Chains(db)
        self.assertEqual(c.paths(3, 1400)[0]["names"], ["comté de Nevers", "duché de Bourgogne"], "Burgundy unknown since 1390")
        self.assertEqual(c.paths(3, 1400)[0]["end"], "unknown")
        self.assertEqual(c.paths(2, 1400)[0]["end"], "sovereign", "beside the sovereignty of the same start, the unknown yields")
        self.assertEqual(c.paths(5, 1400)[0]["end"], "loop")

    def test_vassals(self):
        c = B.Chains(base())
        self.assertEqual(B.vassals(c, 1, 1400), [4], "Brittany answers to France by homage only where nothing effective is in force")
        self.assertEqual(B.vassals(c, 4, 1400), [3])

    def test_a_base_not_migrated(self):
        c = B.Chains(base(periods=False))
        self.assertFalse(c.migrated)
        self.assertEqual(c.paths(2, 1400)[0]["end"], "unknown")
        db = base()
        db.execute("drop table authority_elements_persons")
        self.assertFalse(B.Chains(db).migrated, "every table of the migration, or none")


if __name__ == "__main__":
    unittest.main()
