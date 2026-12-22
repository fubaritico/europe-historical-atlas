"""Tests of chain_check.py and chain_fix.py on the « sous l'autorité de » elements (REPO-783) — a small base in a temporary folder,
the tables they read: python3 -I <this file>.

The cases: a period of Wikipedia alone, an alliance, a quotation copied onto two territories, a line naming another
territory of the same person; with --year, a suzerain without a period and a loop; a homage never checked; a period
without lines counted, not flagged; the register of periods read; chain_fix turns decisions into operations on the
periods, and refuses a decision without its reason.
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
import chain_check  # noqa: E402
import chain_fix  # noqa: E402

SCHEMA = """
create table territories (id integer primary key, name text, deleted_at text);
create table territories_other_names (_parent_id int, form text);
create table sources (id integer primary key, title text, url text, deleted_at text);
create table authority_elements (id integer primary key, label text, territory_id int, answers_to text, suzerain_id int,
  nature text, date_start_year numeric, date_end_year numeric, created_at text, updated_at text, deleted_at text);
create table authority_elements_lines (_parent_id int, source_id int, quotation text);
create table authority_elements_persons (_parent_id int, person_id int);
create table place_periods (id integer primary key, under_authority_of_id int);
"""


def base(tmp):
    path = os.path.join(tmp, "cms.db")
    db = sqlite3.connect(path)
    db.executescript(SCHEMA)
    db.executemany("insert into territories values (?,?,NULL)", [
        (1, "royaume de Bohême", ), (2, "duché de Pologne"), (3, "Saint-Empire"), (4, "comté A"), (5, "comté B"), (6, "comté C"),
        (7, "seigneurie X"), (8, "seigneurie Y")])
    db.executemany("insert into sources values (?,?,?,NULL)", [(1, "Wikipédia", "https://fr.wikipedia.org/x"), (2, "Un livre", "")])
    rows = [  # id, territory, answers, suzerain, nature, start, end
        (1, 1, "suzerain", 3, "effective", 1300, None), (2, 2, "suzerain", 3, "effective", 1300, None),
        (3, 3, "sovereign", None, "effective", 962, None), (4, 4, "suzerain", 3, "effective", 1300, None),
        (5, 5, "suzerain", 3, "homage", 1300, None), (6, 6, "suzerain", 99, "effective", 1300, None),
        (7, 7, "suzerain", 8, "effective", 1300, None), (8, 8, "suzerain", 7, "effective", 1300, None),
        (9, 4, "suzerain", 3, "effective", 1200, 1250)]
    db.executemany("insert into authority_elements values (?,NULL,?,?,?,?,?,?,'2026-12-22','2026-12-22',NULL)", rows)
    db.executemany("insert into authority_elements_lines values (?,?,?)", [
        (1, 2, "Wenceslas tenait la Bohême en fief de l'Empire, et la Pologne aussi."),
        (2, 2, "Wenceslas tenait la Bohême en fief de l'Empire, et la Pologne aussi."),
        (2, 2, "Wenceslas tenait la Bohême de l'Empire, ainsi parle la chronique."),
        (4, 1, "Le comté A relevait de l'Empire."),
        (5, 2, "Une alliance avec l'Empire."),
        (7, 2, "Une alliance par mariage avec Y.")])
    db.executemany("insert into authority_elements_persons values (?,?)", [(1, 1), (2, 1)])
    db.commit()
    db.close()
    return path


def check(*args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = chain_check.main(list(args))
    return code, out.getvalue()


class Check(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = base(self.tmp.name)
        self.relues = os.path.join(self.tmp.name, "relues.tsv")

    def tearDown(self):
        self.tmp.cleanup()

    def flags(self, text):
        return {int(line.split()[1]): line.split(" : ")[-1] for line in text.splitlines() if line.startswith("élément ")}

    def test_the_lines_of_a_period_are_checked(self):
        code, text = check("--db", self.db, "--relues", self.relues)
        self.assertEqual(code, 1)
        f = self.flags(text)
        self.assertIn("RECOPIÉ", f[1])
        self.assertIn("RECOPIÉ", f[2])
        self.assertIn("AUTRE TERRITOIRE", f[2], "Poland's line names Bohemia, which its person holds")
        self.assertEqual(f[4], "WIKIPEDIA SEUL")
        self.assertNotIn(5, f, "a homage is never checked")
        self.assertIn("ALLIANCE", f[7])
        self.assertNotIn(3, f, "a sovereign is no link")
        self.assertIn("sans ligne de source", text)
        self.assertNotIn("hierarchy", open(chain_check.__file__, encoding="utf-8").read().split('"""', 2)[2], "no title chain read")

    def test_the_structure_at_a_year(self):
        code, text = check("--db", self.db, "--relues", self.relues, "--year", "1400")
        f = self.flags(text)
        self.assertIn("SUZERAIN SANS ÉLÉMENT", f[6])
        self.assertIn("BOUCLE", f[7])
        self.assertIn("BOUCLE", f[8])
        self.assertNotIn(9, f, "a period ended before the year is not read at it")

    def test_a_period_read_and_kept_is_not_flagged_again(self):
        with open(self.relues, "w", encoding="utf-8") as fh:
            fh.write("periode\traison\n4\tUn livre, p. 3\n")
        _, text = check("--db", self.db, "--relues", self.relues)
        self.assertNotIn(4, self.flags(text))

    def test_chain_fix_turns_decisions_into_operations_on_the_periods(self):
        dec = os.path.join(self.tmp.name, "decisions.tsv")
        with open(dec, "w", encoding="utf-8") as fh:
            fh.write("periode\tdécision\traison\n4\tretirer\tWikipédia seul\n2\tsuzerain=1\tUn livre p. 2\n7\thommage\tune alliance\n1\tgarder\tUn livre p. 9\n")
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(chain_fix.main([dec, "--db", self.db, "--relues", self.relues]), 0)
        ops = json.load(open(os.path.join(self.tmp.name, "decisions.batch.json"), encoding="utf-8"))["operations"]
        self.assertEqual(ops, [{"op": "trash", "collection": "authority-elements", "id": 4},
                               {"op": "update", "collection": "authority-elements", "id": 2, "data": {"answersTo": "suzerain", "suzerain": 1}},
                               {"op": "update", "collection": "authority-elements", "id": 7, "data": {"nature": "homage"}}])
        self.assertIn("1\tUn livre p. 9", open(self.relues, encoding="utf-8").read())

    def test_chain_fix_refuses_an_old_file_of_links(self):
        dec = os.path.join(self.tmp.name, "old.tsv")
        with open(dec, "w", encoding="utf-8") as fh:
            fh.write("lien\tdécision\traison\n4\tretirer\tx\n")
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(chain_fix.main([dec, "--db", self.db, "--relues", self.relues]), 1)
        self.assertIn("la colonne « periode » manque", out.getvalue())

    def test_chain_fix_refuses_a_decision_without_its_reason_and_writes_nothing(self):
        dec = os.path.join(self.tmp.name, "decisions.tsv")
        with open(dec, "w", encoding="utf-8") as fh:
            fh.write("periode\tdécision\traison\n4\tretirer\t\n2\tsuzerain=77\tx\n")
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(chain_fix.main([dec, "--db", self.db, "--relues", self.relues]), 1)
        self.assertIn("n’a pas de raison", out.getvalue())
        self.assertIn("territoire suzerain « 77 »", out.getvalue())
        self.assertFalse(os.path.exists(os.path.join(self.tmp.name, "decisions.batch.json")))


if __name__ == "__main__":
    unittest.main()
