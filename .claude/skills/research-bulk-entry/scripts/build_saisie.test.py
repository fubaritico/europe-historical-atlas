"""Tests of build_saisie.py — the script run on a small archive in a temporary folder, the CMS's base read-only as it
always is: python3 -I <this file>.

The cases: the entry by periods (REPO-783) — a territory's chain from the list of the territories already researched for the year becomes its periods, top down,
their lines beside; a town under the authority of its chain's first territory, the person a bonus; an old liens.json
kept aside; no list of the territories already researched for the year, nothing invented; an unjudged report entered. The towns: an open question and the judge's error
are notes, a holder not read keeps the base's.
"""
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
QUOTE = "Pazin was held of the dukes of Austria in 1400"


def archive(tmp, territories, judge_errors=None):
    """A zone with one report of territories, judged; returns the zone's folder."""
    zone = os.path.join(tmp, "workspaces", "find-sources", "1400", "z")
    for d in ("travail/lots", "travail/reports", "travail/audits", "resultats"):
        os.makedirs(os.path.join(zone, d))
    src = os.path.join(tmp, "book.txt")
    with open(src, "w", encoding="utf-8") as f:
        f.write("In that year %s, as the charters say." % QUOTE)
    w = {"work": "Ein Werk", "kind": "scholarly", "where": "p. 1", "quote": QUOTE, "file": src}
    for t in territories:
        for link in t["chain"]:
            link.setdefault("witness", w)
    with open(os.path.join(zone, "travail/lots/L.json"), "w", encoding="utf-8") as f:
        json.dump({"lot": "L", "places": []}, f)
    with open(os.path.join(zone, "travail/reports/L-chasse.json"), "w", encoding="utf-8") as f:
        json.dump({"lot": "L", "year": 1400, "districts": [], "towns": [], "territories": territories}, f)
    time.sleep(0.01)
    with open(os.path.join(zone, "travail/audits/L-chasse-juge-c1.json"), "w", encoding="utf-8") as f:
        json.dump({"status": "REJECT" if judge_errors else "PASS", "errors": judge_errors or []}, f)
    return zone


def small_base(tmp, suzerain="ducs d'Autriche", suzerain_qid="Q131964", nature="effective", top=None, lines=0, more=""):
    """A CMS base of the columns the script reads: title 1 (Pazin) under title 2 (the suzerain) in 1400, its link with
    this many lines of a source; 'more' is SQL run after."""
    path = os.path.join(tmp, "cms.db")
    db = sqlite3.connect(path)
    db.executescript("""
      create table people (id integer primary key, name text, wikidata text);
      create table sources (id integer primary key, meta_path text, deleted_at text);
      create table territories (id integer primary key, name text, wikidata text, deleted_at text);
      create table titles (id integer primary key, label text, person_id integer, territory_id integer,
                           date_start_year numeric, date_end_year numeric, sovereign integer default 0);
      create table hierarchy_links (id integer primary key, vassal_id integer, suzerain_id integer,
                                    date_start_year numeric, date_end_year numeric, deleted_at text, nature text);
      create table hierarchy_links_lines (_parent_id integer, source_id integer);
      create table places (id integer primary key, wikidata text, deleted_at text);
      create table place_periods (id integer primary key, place_id integer, holder_title_id integer, holder_name text,
                                  holder_qid text, date_start_year numeric, deleted_at text, under_authority_of_id integer);
      create table authority_elements (id integer primary key, territory_id int, answers_to text, suzerain_id int, nature text,
        date_start_year numeric, date_end_year numeric, created_at text, updated_at text, deleted_at text);
      create table authority_elements_lines (_parent_id int, source_id int, quotation text);
      create table authority_elements_persons (_parent_id int, person_id int);""")
    db.executemany("insert into people values (?, ?, ?)", [(1, "les Habsbourg", None), (2, "Albert IV", None)])
    db.executemany("insert into territories values (?, ?, ?, null)", [(1, "comté de Pazin", None), (2, suzerain, suzerain_qid)])
    db.executemany("insert into titles values (?, ?, ?, ?, ?, ?, 0)", [(1, "Pazin", 1, 1, 1374, None), (2, "Autriche", 2, 2, 1395, None)])
    db.execute("insert into hierarchy_links values (1, 1, 2, 1374, null, null, ?)", (nature,))
    db.executemany("insert into hierarchy_links_lines values (1, 1)", [()] * lines)
    if top:
        # the base's chain goes on: title 2 under title 3, the top
        db.execute("insert into people values (3, 'roi', null)")
        db.execute("insert into territories values (3, ?, ?, null)", top)
        db.execute("insert into titles values (3, 'top', 3, 3, 1300, null, 0)")
        db.execute("insert into hierarchy_links values (2, 2, 3, 1300, null, null, 'effective')")
    db.executescript(more)
    db.commit()
    db.close()
    return path


def run(tmp, base=None):
    # Always a small base of the test's own, never the CMS's real one (Copilot, PR #12).
    env = dict(os.environ, ATLAS_ARCHIVE=tmp, ATLAS_JOURNAL=os.path.join(tmp, "journal.log"), ATLAS_WHO="test",
               ATLAS_CMS_DB=base or small_base(tmp))
    return subprocess.run([sys.executable, "-I", os.path.join(HERE, "build_saisie.py"), "1400", "z"], env=env,
                          capture_output=True, text=True)


PAZIN = {"territory": "comté de Pazin", "titleId": None, "date": "1400", "topPolityQid": "Q131964",
         "expectedMacroQid": "Q131964", "chain": [
    {"lord": "comté de Pazin", "holdsOf": "ducs d'Autriche", "holdsOfQid": None, "status": "vassal"},
    {"lord": "ducs d'Autriche", "holdsOf": None, "status": "sovereign"}]}


def with_releve(tmp, periods=True):
    """The list of the territories already researched for the year of the archive: the county of Pazin under the dukes of Austria, they sovereign."""
    sys.path.insert(0, HERE)
    import releve
    with releve.verrou(tmp, 1400) as rel:
        if periods:
            releve.ajoute(rel, "comté de Pazin", releve.periode("suzerain", "effective", 1374, suzerain="ducs d'Autriche", lot="L",
                                                               witnesses=[{"work": "Ein Werk", "kind": "scholarly", "where": "p. 1", "quote": QUOTE, "file": "/x"}],
                                                               persons=[{"name": "les Habsbourg", "qid": None, "from": None}]))
            releve.ajoute(rel, "ducs d'Autriche", releve.periode("sovereign", "effective", 1379, lot="L"))


class Periods(unittest.TestCase):
    """The entry by periods (REPO-783): one cms:batch file, the periods top down, then the sheets."""

    def test_a_territory_s_chain_becomes_its_periods_top_down_with_their_lines(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [json.loads(json.dumps(PAZIN))])
            with_releve(tmp)
            res = run(tmp)
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            ops = json.load(open(os.path.join(zone, "resultats/saisie-cms.json"), encoding="utf-8"))["operations"]
            self.assertEqual([o["collection"] for o in ops[:1]], ["sources"], "the work of its line, created")
            ops = ops[1:]
            self.assertEqual([(o["collection"], o["data"]["territory"], o["data"]["answersTo"]) for o in ops],
                             [("authority-elements", 2, "sovereign"), ("authority-elements", 1, "suzerain")])
            self.assertEqual((ops[1]["data"]["suzerain"], ops[1]["data"]["date"], ops[1]["data"]["persons"]),
                             (2, {"start": {"year": 1374}}, [{"person": 1}]))
            lines = json.load(open(os.path.join(zone, "resultats/saisie-cms-lignes.json"), encoding="utf-8"))
            self.assertEqual(next(x for x in lines if x["territory"] == "comté de Pazin")["lines"][0]["quote"], QUOTE)
            md = open(os.path.join(zone, "resultats/saisie.md"), encoding="utf-8").read()
            self.assertIn("Les éléments « sous l'autorité de » (2)", md)
            self.assertFalse(os.path.exists(os.path.join(zone, "resultats/liens.json")))

    def test_a_town_is_put_under_the_authority_of_its_chain_s_first_territory(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [])
            with_releve(tmp)
            with open(os.path.join(zone, "travail/lots/L.json"), "w", encoding="utf-8") as f:
                json.dump({"lot": "L", "places": [{"qid": "Q900", "name": "Pazin", "sheet": 7}]}, f)
            w = {"work": "Ein Werk", "kind": "scholarly", "where": "p. 1", "quote": QUOTE, "file": os.path.join(tmp, "book.txt")}
            report = {"lot": "L", "year": 1400, "territories": [], "districts": [{"district": "comté de Pazin", "holder": "les Habsbourg",
                      "chain": [{"lord": "comté de Pazin", "holdsOf": "ducs d'Autriche", "status": "vassal", "witness": w},
                                {"lord": "ducs d'Autriche", "status": "sovereign", "witness": w}]}],
                      "towns": [{"qid": "Q900", "name": "Pazin", "existedAtYear": "existed", "holder": "les Habsbourg",
                                 "districtRef": "comté de Pazin", "witnesses": [w]}]}
            with open(os.path.join(zone, "travail/reports/L-chasse.json"), "w", encoding="utf-8") as f:
                json.dump(report, f)
            base = small_base(tmp, more="""
              insert into places values (1, 'Q900', null);
              insert into place_periods values (7, 1, 1, null, null, 1400, null, null);""")
            res = run(tmp, base)
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            ops = json.load(open(os.path.join(zone, "resultats/saisie-cms.json"), encoding="utf-8"))["operations"]
            self.assertEqual(ops[-1], {"op": "update", "collection": "place-periods", "id": 7, "data": {"underAuthorityOf": 1, "holderPerson": 1}})
            self.assertEqual(len([o for o in ops if o["collection"] == "authority-elements"]), 2)
            saisie = json.load(open(os.path.join(zone, "resultats/saisie.json"), encoding="utf-8"))
            self.assertEqual(saisie[0]["underAuthorityOf"], "comté de Pazin")

    def test_on_a_migrated_base_the_town_s_territory_is_confirmed_and_the_base_chain_read_by_its_periods(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [])
            with_releve(tmp)
            with open(os.path.join(zone, "travail/lots/L.json"), "w", encoding="utf-8") as f:
                json.dump({"lot": "L", "places": [{"qid": "Q900", "name": "Pazin", "sheet": 7}]}, f)
            w = {"work": "Ein Werk", "kind": "scholarly", "where": "p. 1", "quote": QUOTE, "file": os.path.join(tmp, "book.txt")}
            report = {"lot": "L", "year": 1400, "territories": [], "districts": [{"district": "comté de Pazin",
                      "chain": [{"lord": "comté de Pazin", "holdsOf": "ducs d'Autriche", "status": "vassal", "witness": w}]}],
                      "towns": [{"qid": "Q900", "name": "Pazin", "existedAtYear": "existed", "holder": "les Habsbourg",
                                 "districtRef": "comté de Pazin", "witnesses": [w]}]}
            with open(os.path.join(zone, "travail/reports/L-chasse.json"), "w", encoding="utf-8") as f:
                json.dump(report, f)
            base = small_base(tmp, more="""
              insert into authority_elements values (1, 1, 'suzerain', 2, 'effective', 1374, null, '', '', null),
                (2, 2, 'sovereign', null, 'effective', 1379, null, '', '', null);
              insert into places values (1, 'Q900', null);
              insert into place_periods values (7, 1, 1, null, null, 1400, null, 1);""")
            res = run(tmp, base)
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            (rec,) = json.load(open(os.path.join(zone, "resultats/saisie.json"), encoding="utf-8"))
            self.assertEqual(rec["action"], "confirmer")

            self.assertEqual([c["name"] for c in rec["cmsChain"]], ["comté de Pazin", "ducs d'Autriche"])
            self.assertEqual(rec["cmsChain"][-1]["qid"], "Q131964")
            # the sheet under another territory: corrected; under none: attached
            db = sqlite3.connect(base)
            db.execute("update place_periods set under_authority_of_id = 2 where id = 7")
            db.commit()
            self.assertEqual(run(tmp, base).returncode, 0)
            (rec,) = json.load(open(os.path.join(zone, "resultats/saisie.json"), encoding="utf-8"))
            self.assertEqual(rec["action"], "corriger")
            db.execute("update place_periods set under_authority_of_id = null where id = 7")
            db.commit()
            db.close()
            self.assertEqual(run(tmp, base).returncode, 0)
            (rec,) = json.load(open(os.path.join(zone, "resultats/saisie.json"), encoding="utf-8"))
            self.assertEqual(rec["action"], "rattacher")

    def test_a_base_not_migrated_stops_the_entry_and_says_it(self):
        with tempfile.TemporaryDirectory() as tmp:
            archive(tmp, [])
            path = os.path.join(tmp, "old.db")
            db = sqlite3.connect(path)
            db.executescript("""create table territories (id integer primary key, name text, wikidata text, deleted_at text);
              create table place_periods (id integer primary key, date_start_year numeric);""")
            db.close()
            res = run(tmp, path)
            self.assertEqual(res.returncode, 1)
            self.assertIn("SAISIE IMPOSSIBLE", res.stdout)

    def test_links_of_an_earlier_run_are_kept_aside(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [])
            with open(os.path.join(zone, "resultats/liens.json"), "w", encoding="utf-8") as f:
                f.write("[]\n")
            res = run(tmp)
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            kept = [f for f in os.listdir(os.path.join(zone, "resultats")) if f.startswith("liens-avant-")]
            self.assertEqual([os.path.exists(os.path.join(zone, "resultats/liens.json")), len(kept)], [False, 1])

    def test_without_a_releve_nothing_is_invented_and_an_unjudged_report_enters(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [json.loads(json.dumps(PAZIN))])
            os.remove(os.path.join(zone, "travail/audits/L-chasse-juge-c1.json"))
            base = small_base(tmp)
            res = run(tmp, base)
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            self.assertIn("PAS JUGÉ", res.stdout)
            self.assertEqual(json.load(open(os.path.join(zone, "resultats/saisie-cms.json"), encoding="utf-8")), {"operations": []})
            # a second run writes the same file: nothing kept aside
            self.assertEqual(run(tmp, base).returncode, 0)
            self.assertEqual([f for f in os.listdir(os.path.join(zone, "resultats")) if f.startswith("saisie-cms-avant")], [])


class Towns(unittest.TestCase):
    """No rule holds a town back (the dev, 2026-12-21): an open question and the judge's errors are notes, a holder a bonus."""

    def run_towns(self, tmp, towns, judge_errors=None):
        zone = archive(tmp, [], judge_errors)
        with open(os.path.join(zone, "travail/lots/L.json"), "w", encoding="utf-8") as f:
            json.dump({"lot": "L", "places": [{"qid": "Q900", "name": "Pazin", "sheet": 7}, {"qid": "Q901", "name": "Buzet", "sheet": 8}]}, f)
        report = os.path.join(zone, "travail/reports/L-chasse.json")
        with open(report, "w", encoding="utf-8") as f:
            json.dump({"lot": "L", "year": 1400, "districts": [], "towns": towns, "territories": []}, f)
        judged = os.path.join(zone, "travail/audits/L-chasse-juge-c1.json")
        later = os.path.getmtime(report) + 1
        os.utime(judged, (later, later))
        base = small_base(tmp, more="""
          insert into places values (1, 'Q900', null), (2, 'Q901', null);
          insert into place_periods values (7, 1, 1, null, null, 1400, null, null), (8, 2, 1, null, null, 1400, null, null);""")
        res = run(tmp, base)
        self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
        return {r["name"]: r for r in json.load(open(os.path.join(zone, "resultats/saisie.json"), encoding="utf-8"))}

    def test_an_open_question_and_the_judge_s_error_are_notes_the_town_entered(self):
        src_note = {"work": "Ein Werk", "kind": "scholarly", "where": "p. 1", "quote": QUOTE}
        with tempfile.TemporaryDirectory() as tmp:
            src_note["file"] = os.path.join(tmp, "book.txt")
            towns = [{"qid": "Q901", "name": "Buzet", "existedAtYear": "existed", "holder": "ducs d'Autriche",
                      "witnesses": [src_note], "chasse": {"Q3": "lien : ouverte"}}]
            out = self.run_towns(tmp, towns, judge_errors=[{"place": "Buzet [T0.w0]", "check": "semantic_unsupported", "detail": "d"}])
            self.assertEqual(out["Buzet"]["action"], "rattacher")
            self.assertEqual([o["id"] for o in out["Buzet"]["ouvertes"]], ["Q3"])
            self.assertIn("semantic_unsupported", [b["check"] for b in out["Buzet"]["blocages"]])

    def test_no_holder_read_keeps_the_base_never_emptied(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = self.run_towns(tmp, [{"qid": "Q900", "name": "Pazin", "existedAtYear": "existed", "holder": None, "witnesses": []}])
            self.assertEqual(out["Pazin"]["action"], "rien")


if __name__ == "__main__":
    unittest.main()
