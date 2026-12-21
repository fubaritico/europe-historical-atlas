"""Tests of build_saisie.py's link operations (REPO-764) — the script run on a small archive in a temporary folder,
the CMS's base read-only as it always is: python3 -I <this file>.

The cases: a territory's links become operations (créer when the base holds no title for it), one the judge holds back
is « à décider », and a lot of towns alone writes no liens.json — its saisie.json unchanged by the territories.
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


def small_base(tmp, suzerain="ducs d'Autriche", suzerain_qid="Q131964", nature="effective", top=None):
    """A CMS base of the columns the script reads: title 1 (Pazin) under title 2 (the suzerain) in 1400."""
    path = os.path.join(tmp, "cms.db")
    db = sqlite3.connect(path)
    db.executescript("""
      create table people (id integer primary key, name text, wikidata text);
      create table territories (id integer primary key, name text, wikidata text);
      create table titles (id integer primary key, label text, person_id integer, territory_id integer,
                           date_start_year numeric, date_end_year numeric);
      create table hierarchy_links (vassal_id integer, suzerain_id integer, date_start_year numeric,
                                    date_end_year numeric, deleted_at text, nature text);
      create table places (id integer primary key, wikidata text, deleted_at text);
      create table place_periods (id integer primary key, place_id integer, holder_title_id integer, holder_name text,
                                  holder_qid text, date_start_year numeric, deleted_at text);""")
    db.executemany("insert into people values (?, ?, ?)", [(1, "les Habsbourg", None), (2, "Albert IV", None)])
    db.executemany("insert into territories values (?, ?, ?)", [(1, "comté de Pazin", None), (2, suzerain, suzerain_qid)])
    db.executemany("insert into titles values (?, ?, ?, ?, ?, ?)", [(1, "Pazin", 1, 1, 1374, None), (2, "Autriche", 2, 2, 1395, None)])
    db.execute("insert into hierarchy_links values (1, 2, 1374, null, null, ?)", (nature,))
    if top:
        # the base's chain goes on: title 2 under title 3, the top
        db.execute("insert into people values (3, 'roi', null)")
        db.execute("insert into territories values (3, ?, ?)", top)
        db.execute("insert into titles values (3, 'top', 3, 3, 1300, null)")
        db.execute("insert into hierarchy_links values (2, 3, 1300, null, null, 'effective')")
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


class Links(unittest.TestCase):
    def test_a_territory_s_link_becomes_an_operation_with_its_line(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [json.loads(json.dumps(PAZIN))])
            res = run(tmp)
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([(l["vassal"], l["suzerain"], l["nature"], l["action"], l["date"]) for l in links],
                             [("comté de Pazin", "ducs d'Autriche", "de fait", "créer", "1400")])
            self.assertEqual(links[0]["lines"][0]["quote"], QUOTE)
            self.assertIn("Liens entre territoires (1)", open(os.path.join(zone, "resultats/saisie.md"), encoding="utf-8").read())

    def test_a_link_the_judge_holds_back_is_to_decide(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [json.loads(json.dumps(PAZIN))],
                           judge_errors=[{"place": "comté de Pazin [R0.c0]", "check": "semantic_unsupported"}])
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([(l["action"], l["blocages"]) for l in links], [("à décider", ["semantic_unsupported"])])

    def test_an_independent_territory_says_it_answers_to_no_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [{"territory": "Raguse", "titleId": None, "date": "1400", "topPolityQid": "Q154849",
                                  "expectedMacroQid": "Q154849", "chain": [
                {"lord": "Raguse", "holdsOf": None, "status": "independent"}]}])
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([(l["vassal"], l["suzerain"], l["action"]) for l in links], [("Raguse", None, "créer")])

    def links_against(self, base_suzerain, base_qid, read_qid="Q131964", nature="effective", chain=None, top=None):
        with tempfile.TemporaryDirectory() as tmp:
            terr = json.loads(json.dumps(PAZIN))
            terr["titleId"] = 1
            terr["chain"] = chain or terr["chain"]
            terr["chain"][0]["holdsOfQid"] = read_qid
            zone = archive(tmp, [terr])
            res = run(tmp, small_base(tmp, base_suzerain, base_qid, nature, top))
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            return json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))

    def test_the_base_s_same_suzerain_is_confirmed_by_its_qid(self):
        [link] = self.links_against("ducs d'Autriche", "Q131964")
        self.assertEqual([link["action"], link["previous"]], ["confirmer", None])

    def test_another_suzerain_in_the_base_is_corrected_and_kept_as_the_previous_reading(self):
        [link] = self.links_against("royaume de Hongrie", "Q171150")
        self.assertEqual([link["action"], link["previous"]["qid"]], ["corriger", "Q171150"])

    def test_a_name_inside_another_s_is_not_the_same_suzerain(self):
        # Review QUAL-002: « ducs d'Autriche » is not « ducs d'Autriche-Este » — no QID read, the names compared whole.
        [link] = self.links_against("ducs d'Autriche-Este", None, read_qid=None)
        self.assertEqual(link["action"], "corriger")

    def test_a_homage_in_the_base_is_corrected_to_an_effective_link(self):
        [link] = self.links_against("ducs d'Autriche", "Q131964", nature="homage")
        self.assertEqual([link["action"], link["previous"]["nature"]], ["corriger", "homage"])

    def test_past_a_divergence_the_base_is_no_longer_compared(self):
        # CMS Pazin → B → D, research Pazin → C → D: C → D is created, never confirmed by B's link (Copilot, PR #12).
        chain = [{"lord": "comté de Pazin", "holdsOf": "C", "status": "vassal"},
                 {"lord": "C", "holdsOf": "D", "holdsOfQid": "QD", "status": "vassal"},
                 {"lord": "D", "holdsOf": None, "status": "sovereign"}]
        links = self.links_against("B", "QB", read_qid="QC", chain=chain, top=("D", "QD"))
        self.assertEqual([(l["vassal"], l["action"]) for l in links], [("comté de Pazin", "corriger"), ("C", "créer")])

    def test_a_territory_of_the_frame_says_it_answers_to_no_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [{"territory": "royaume de Bohême", "titleId": None, "date": "1400", "topPolityQid": "Q42585",
                                  "expectedMacroQid": "Q42585", "chain": [
                                      {"lord": "royaume de Bohême", "holdsOf": None, "status": "sovereign"}]}])
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([(l["vassal"], l["suzerain"]) for l in links], [("royaume de Bohême", None)])

    def test_a_link_no_work_states_is_to_read(self):
        with tempfile.TemporaryDirectory() as tmp:
            terr = json.loads(json.dumps(PAZIN))
            for link in terr["chain"]:
                link["witness"] = {"work": "Wikipédia", "kind": "encyclopaedia", "where": "", "quote": QUOTE,
                                   "file": os.path.join(tmp, "book.txt")}
            zone = archive(tmp, [terr])
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            # the audit refuses an encyclopaedia alone: held back, never entered
            self.assertEqual([l["action"] for l in links], ["à décider"])

    def test_links_of_an_earlier_run_are_kept_aside_never_left_stale(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [])
            with open(os.path.join(zone, "resultats/liens.json"), "w", encoding="utf-8") as f:
                f.write("[]\n")
            self.assertEqual(run(tmp).returncode, 0)
            kept = [f for f in os.listdir(os.path.join(zone, "resultats")) if f.startswith("liens-avant-")]
            self.assertEqual([os.path.exists(os.path.join(zone, "resultats/liens.json")), len(kept)], [False, 1])

    def test_a_report_with_no_territory_writes_no_links(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [])
            self.assertEqual(run(tmp).returncode, 0)
            self.assertFalse(os.path.exists(os.path.join(zone, "resultats/liens.json")))
            self.assertNotIn("Liens entre territoires", open(os.path.join(zone, "resultats/saisie.md"), encoding="utf-8").read())


if __name__ == "__main__":
    unittest.main()
