"""Tests of year_check.py and undo_duplicates.py on the « sous l'autorité de » elements (REPO-783) — a small base in a temporary
folder: python3 -I <this file>.

The cases: a year whose territories all answer to a suzerain or are sovereign passes; a territory without a suzerain,
the kingdom of Germany said sovereign, a sheet under a territory with no period fail; a base not migrated is said; the
duplicates of a re-run — the sheets and the periods moved to the territory kept, the period twice binned.
"""
import contextlib
import io
import json
import os
import sqlite3
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import undo_duplicates  # noqa: E402
import year_check  # noqa: E402

SCHEMA = """
create table territories (id integer primary key, name text, wikidata text, created_at text, deleted_at text);
create table people (id integer primary key, name text, created_at text, deleted_at text);
create table places (id integer primary key, name text, wikidata text, location text, deleted_at text);
create table place_periods (id integer primary key, place_id int, date_start_year int, holder_name text,
  under_authority_of_id int, holder_person_id int, deleted_at text);
create table authority_elements (id integer primary key, territory_id int, answers_to text, suzerain_id int, nature text,
  date_start_year numeric, date_end_year numeric, created_at text, updated_at text, deleted_at text);
create table authority_elements_lines (_parent_id int, source_id int, quotation text);
create table authority_elements_persons (_parent_id int, _order int, person_id int);
"""


def base(tmp, extra=""):
    path = os.path.join(tmp, "cms.db")
    db = sqlite3.connect(path)
    db.executescript(SCHEMA)
    db.executemany("insert into territories values (?,?,NULL,?,NULL)", [(1, "royaume de France", "2026-01-01"), (2, "duché de Bretagne", "2026-01-01")])
    db.executemany("insert into authority_elements values (?,?,?,?,?,?,NULL,'','',NULL)", [(1, 1, "sovereign", None, "effective", 987),
                                                                                         (2, 2, "suzerain", 1, "effective", 1364)])
    db.execute("insert into places values (1, 'Nantes', NULL, NULL, NULL)")
    db.execute("insert into place_periods values (10, 1, 1400, NULL, 2, NULL, NULL)")
    db.executescript(extra)
    db.commit()
    db.close()
    return path


def run_check(path, year="1400"):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = year_check.main(["year_check.py", year, "--db", path])
    return code, out.getvalue()


class YearCheck(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.tmp.cleanup()

    def test_a_year_whose_chains_all_close_passes(self):
        code, text = run_check(base(self.tmp.name))
        self.assertEqual(code, 0, text)
        self.assertIn("sovereign: royaume de France", text)

    def test_what_fails_a_year(self):
        path = base(self.tmp.name, """
          insert into territories values (3, 'royaume de Germanie', NULL, '', NULL), (4, 'comté de Léon', NULL, '', NULL),
            (5, 'Pays de Retz', NULL, '', NULL);
          insert into authority_elements values (3, 3, 'sovereign', NULL, 'effective', 1300, NULL, '', '', NULL),
            (4, 5, 'unknown', NULL, 'effective', 1300, NULL, '', '', NULL);
          insert into place_periods values (11, 1, 1400, NULL, 4, NULL, NULL), (12, 1, 1400, NULL, 5, NULL, NULL);""")
        code, text = run_check(path)
        self.assertEqual(code, 1)
        self.assertIn("WRONGLY SOVEREIGN  royaume de Germanie", text)
        self.assertIn("NO PERIOD          comté de Léon", text)
        self.assertIn("NO PERIOD          Pays de Retz", text, "« unknown » is no reading")

    def test_a_base_not_migrated_is_said(self):
        path = os.path.join(self.tmp.name, "old.db")
        db = sqlite3.connect(path)
        db.executescript("create table territories (id integer primary key, name text, wikidata text, deleted_at text);")
        db.close()
        code, text = run_check(path)
        self.assertEqual(code, 1)
        self.assertIn("migration de CMS-775", text)


class Duplicates(unittest.TestCase):
    def test_the_duplicates_of_a_re_run_are_merged_on_the_periods(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = base(tmp, """
              insert into territories values (6, 'duché de Bretagne', NULL, '2026-12-20', NULL), (7, 'duché de Bretagne', NULL, '2026-12-21', NULL);
              insert into people values (1, 'Jean V', '2026-12-20', NULL), (2, 'Jean V', '2026-12-21', NULL);
              insert into authority_elements values (5, 6, 'suzerain', 1, 'effective', 1364, NULL, '', '', NULL),
                (6, 7, 'suzerain', 1, 'effective', 1364, NULL, '', '', NULL);
              insert into place_periods values (13, 1, 1400, NULL, 7, 2, NULL);
              insert into authority_elements_persons values (2, 1, 2), (2, 2, 1);""")
            db = sqlite3.connect("file:%s?mode=ro" % path, uri=True)
            ops, terr, ppl = undo_duplicates.plan(db, "2026-12-19")
            self.assertEqual((terr, ppl), ({7: 6}, {2: 1}))
            self.assertIn({"op": "update", "collection": "place-periods", "id": 13, "data": {"underAuthorityOf": 6, "holderPerson": 1}}, ops)
            self.assertIn({"op": "trash", "collection": "authority-elements", "id": 6}, ops)
            self.assertIn({"op": "update", "collection": "authority-elements", "id": 2, "data": {"persons": [{"person": 1}]}}, ops,
                          "a period's persons moved to the person kept, once")
            self.assertNotIn({"op": "update", "collection": "authority-elements", "id": 6, "data": {"territory": 6}}, ops,
                             "a period binned is not moved")
            out = os.path.join(tmp, "out.json")
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(undo_duplicates.main(["u", "2026-12-19", out, "--db", path]), 0)
            self.assertEqual(json.load(open(out))["operations"], ops)


if __name__ == "__main__":
    unittest.main()
