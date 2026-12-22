"""Tests of count_chains.py and direct_vassals.py on the « sous l'autorité de » elements (REPO-783) — the small base of
base_periodes.test.py with sheets and sources: python3 -I <this file>.

The cases: a chain complete, open, in a loop; a sheet under no territory; an excluded box; the periods without lines
counted; the page of a sovereign's direct vassals with their works; what stays open.
"""
import importlib.util
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("base_periodes_test", os.path.join(HERE, "base_periodes.test.py"))
T = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(T)
import count_chains  # noqa: E402
import direct_vassals  # noqa: E402


def db():
    d = T.base()
    d.executescript("""
      create table sources (id integer primary key, title text, author text, edition_year int);
      insert into sources values (1, 'Histoire de Bourgogne', 'Petit', 1885);
      insert into places values (2, 'Nevers', NULL, '{"type":"Point","coordinates":[3.16,46.99]}', NULL),
        (3, 'Loin', NULL, '{"type":"Point","coordinates":[30,60]}', NULL), (4, 'X', NULL, NULL, NULL), (5, 'Brest', NULL, NULL, NULL);
      insert into place_periods values (11, 2, 1400, NULL, 3, NULL), (12, 3, 1400, NULL, 3, NULL), (13, 4, 1400, NULL, 5, NULL),
        (14, 5, 1400, NULL, NULL, NULL), (15, 5, 1400, NULL, 7, NULL);""")
    return d


class Measures(unittest.TestCase):
    def test_the_states_of_the_year(self):
        m = count_chains.measure(db(), 1400, ((25.0, 50.0, 40.0, 70.0),))
        self.assertEqual((m["sheets"], m["excluded"], m["without"]), (5, 1, 1))
        self.assertEqual({v["name"]: v["state"] for v in m["chains"].values()},
                         {"duché de Bretagne": "complete", "comté de Nevers": "complete", "A": "boucle", "Angleterre": "complete"})
        self.assertEqual(m["chains"][3]["path"], ["comté de Nevers", "duché de Bourgogne", "royaume de France"])
        self.assertEqual(m["periodsWithoutLines"], 6, "every period read but Nevers', which has its line")
        md = count_chains.markdown(m)
        self.assertIn("| boucle | 1 | 1 |", md)
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "cms.db")
            src = db()
            src.commit()
            import sqlite3
            out = sqlite3.connect(path)
            src.backup(out)
            out.close()
            self.assertEqual(count_chains.main(["1400", tmp, "--db", path]), 0)
            self.assertEqual(json.load(open(os.path.join(tmp, "chaines-1400.json")))["sheets"], 6)

    def test_a_base_not_migrated_stops_both(self):
        d = T.base(periods=False)
        with self.assertRaises(SystemExit):
            count_chains.measure(d, 1400)
        with self.assertRaises(SystemExit):
            direct_vassals.page(d, 1400)

    def test_the_page_of_the_direct_vassals(self):
        page = direct_vassals.page(db(), 1400)
        self.assertIn("## royaume de France — 0 fiche(s)", page)
        self.assertIn("- **duché de Bourgogne** — de fait depuis 1363 — 0 fiche(s) — sans ligne de source", page)
        self.assertNotIn("## duché de Bourgogne", page, "a vassal is no sovereign")
        self.assertIn("## Angleterre — 1 fiche(s)", page)
        self.assertIn("Ce qui reste ouvert : 0 territoire(s)", page)


if __name__ == "__main__":
    unittest.main()
