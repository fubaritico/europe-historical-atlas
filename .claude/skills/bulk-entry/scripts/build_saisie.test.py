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


def small_base(tmp, suzerain="ducs d'Autriche", suzerain_qid="Q131964", nature="effective", top=None, lines=0, more=""):
    """A CMS base of the columns the script reads: title 1 (Pazin) under title 2 (the suzerain) in 1400, its link with
    this many lines of a source; 'more' is SQL run after."""
    path = os.path.join(tmp, "cms.db")
    db = sqlite3.connect(path)
    db.executescript("""
      create table people (id integer primary key, name text, wikidata text);
      create table territories (id integer primary key, name text, wikidata text, deleted_at text);
      create table titles (id integer primary key, label text, person_id integer, territory_id integer,
                           date_start_year numeric, date_end_year numeric, sovereign integer default 0);
      create table hierarchy_links (id integer primary key, vassal_id integer, suzerain_id integer,
                                    date_start_year numeric, date_end_year numeric, deleted_at text, nature text);
      create table hierarchy_links_lines (_parent_id integer, source_id integer);
      create table places (id integer primary key, wikidata text, deleted_at text);
      create table place_periods (id integer primary key, place_id integer, holder_title_id integer, holder_name text,
                                  holder_qid text, date_start_year numeric, deleted_at text);""")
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

    def test_a_link_the_judge_doubts_is_entered_with_its_remark(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [json.loads(json.dumps(PAZIN))],
                           judge_errors=[{"place": "comté de Pazin [R0.c0]", "check": "semantic_unsupported"}])
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([(l["action"], l["blocages"]) for l in links], [("créer", ["semantic_unsupported"])])

    def test_an_independent_territory_says_it_answers_to_no_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [{"territory": "Raguse", "titleId": None, "date": "1400", "topPolityQid": "Q154849",
                                  "expectedMacroQid": "Q154849", "chain": [
                {"lord": "Raguse", "holdsOf": None, "status": "independent"}]}])
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([(l["vassal"], l["suzerain"], l["action"]) for l in links], [("Raguse", None, "créer")])

    def links_against(self, base_suzerain, base_qid, read_qid="Q131964", nature="effective", chain=None, top=None,
                      lines=0, more="", read=None, terr_more=None):
        with tempfile.TemporaryDirectory() as tmp:
            terr = json.loads(json.dumps(PAZIN))
            terr["titleId"] = 1
            terr["chain"] = chain or terr["chain"]
            terr["chain"][0]["holdsOfQid"] = read_qid
            terr["chain"][0].update(read or {})
            terr.update(terr_more or {})
            zone = archive(tmp, [terr])
            res = run(tmp, small_base(tmp, base_suzerain, base_qid, nature, top, lines, more))
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            return json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))

    def test_the_base_s_same_suzerain_is_confirmed_by_its_qid(self):
        [link] = self.links_against("ducs d'Autriche", "Q131964")
        self.assertEqual([link["action"], link["previous"]], ["confirmer", None])

    def test_another_suzerain_of_a_link_without_source_is_replaced(self):
        # point D: a link of the base with no line of a source is replaced
        [link] = self.links_against("royaume de Hongrie", "Q171150")
        self.assertEqual([link["action"], link["previous"]["qid"], link["previousKept"]], ["corriger", "Q171150", False])

    def test_another_suzerain_of_a_sourced_link_is_created_beside_and_the_base_s_kept(self):
        # point D: a link of the base with a line of a source is never replaced, kept as a contrary reading
        [link] = self.links_against("royaume de Hongrie", "Q171150", lines=2)
        self.assertEqual([link["action"], link["previous"]["lineCount"], link["previousKept"]], ["créer", 2, True])

    def test_a_name_inside_another_s_is_not_the_same_suzerain(self):
        # Review QUAL-002: « ducs d'Autriche » is not « ducs d'Autriche-Este »; no territory of the base bears the name
        # read, so nothing settles it (point E).
        [link] = self.links_against("ducs d'Autriche-Este", None, read_qid=None)
        self.assertEqual([link["action"], link["blocages"]], ["créer", ["suzerain_non_identifie"]])

    def test_the_base_s_one_territory_of_the_name_read_is_confirmed_by_its_id(self):
        [link] = self.links_against("ducs d'Autriche", None, read_qid=None)
        self.assertEqual(link["action"], "confirmer")

    def test_a_name_two_territories_bear_settles_nothing_the_base_kept_beside(self):
        # point E: comté de Catanzaro ×2 in the base — the name read is no proof of either
        [link] = self.links_against("comté de Catanzaro", None, read_qid=None, read={"holdsOf": "comté de Catanzaro"},
                                    more="insert into territories values (9, 'comté de Catanzaro', null, null);")
        self.assertEqual((link["action"], link["previousKept"]), ("créer", True))

    def test_a_qid_read_is_compared_with_the_territory_of_that_qid_in_the_base(self):
        # the base's suzerain has no QID on its territory row read, another territory carries the QID read
        [link] = self.links_against("ducs d'Autriche", None, read_qid="Q999",
                                    more="insert into territories values (9, 'ailleurs', 'Q999', null);")
        self.assertEqual(link["action"], "corriger")

    def test_a_homage_in_the_base_stays_and_the_effective_link_is_created_beside(self):
        # point C: Aquitaine's homage to France is never replaced by the effective link read
        [link] = self.links_against("ducs d'Autriche", "Q131964", nature="homage")
        self.assertEqual([link["action"], link["previous"], link["nature"]], ["créer", None, "de fait"])

    def test_a_homage_read_against_the_same_homage_is_confirmed(self):
        [link] = self.links_against("ducs d'Autriche", "Q131964", nature="homage", read={"nature": "homage"})
        self.assertEqual([link["action"], link["nature"]], ["confirmer", "hommage"])

    def test_the_base_s_chain_climbs_by_the_effective_link_before_a_homage(self):
        # point A: Bar in 1400, homage to France and effective to Germany — the effective one is compared
        more = ("insert into people values (5, 'Charles VI', null);"
                "insert into territories values (5, 'royaume de France', 'Q70972', null);"
                "insert into titles values (5, 'France', 5, 5, 1380, null, 1);"
                "insert into hierarchy_links values (0, 1, 5, 1400, null, null, 'homage');")
        [link] = self.links_against("royaume de Germanie", "Q1", read_qid="Q1", more=more)
        self.assertEqual(link["action"], "confirmer")

    def test_a_pledge_or_a_tribute_is_entered_with_its_nature_and_the_remark(self):
        # point F: the base has no nature for them
        for bond in ("pledge", "tribute", "personal_union"):
            [link] = self.links_against("ducs d'Autriche", "Q131964", read={"nature": bond})
            self.assertEqual([link["action"], link["nature"], link["blocages"]], ["créer", bond, ["nature_absente_de_la_base"]])

    def test_a_link_read_at_another_year_is_entered_with_the_remark(self):
        # point G
        [link] = self.links_against("ducs d'Autriche", "Q131964", terr_more={"date": "1395"})
        self.assertEqual([link["action"], link["blocages"]], ["confirmer", ["date_hors_annee"]])
        [link] = self.links_against("ducs d'Autriche", "Q131964", terr_more={"date": "1395", "coversYear": True})
        self.assertEqual(link["action"], "confirmer")
        [link] = self.links_against("ducs d'Autriche", "Q131964", terr_more={"date": "1390-1410"})
        self.assertEqual(link["action"], "confirmer")

    def sovereign_given_a_suzerain(self, witnesses):
        with tempfile.TemporaryDirectory() as tmp:
            terr = {"territory": "Valachie", "titleId": 1, "date": "1400", "topPolityQid": "Q12560",
                    "expectedMacroQid": "Q12560", "witnesses": witnesses,
                    "chain": [{"lord": "Valachie", "holdsOf": "Empire ottoman", "holdsOfQid": "Q12560", "status": "vassal"},
                              {"lord": "Empire ottoman", "holdsOf": None, "status": "sovereign"}]}
            zone = archive(tmp, [terr])
            base = small_base(tmp, more="delete from hierarchy_links; update titles set sovereign=1 where id=1;")
            self.assertEqual(run(tmp, base).returncode, 0)
            return json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))

    def test_a_sovereign_of_the_base_given_a_suzerain_by_one_work_is_entered_with_the_remark(self):
        # point H: Valachie, Bosnie, Achaïe are sovereigns in the base; a reading that contradicts it needs two works
        [link] = self.sovereign_given_a_suzerain([])
        self.assertEqual([link["action"], link["blocages"]], ["créer", ["souverain_sans_deux_temoins"]])

    def test_a_sovereign_of_the_base_given_a_suzerain_by_two_works_is_created(self):
        other = {"work": "Ein anderes Werk", "kind": "scholarly", "where": "p. 2", "quote": QUOTE}
        [link] = self.sovereign_given_a_suzerain([other])
        self.assertEqual(link["action"], "créer")

    def test_a_held_link_reading_another_suzerain_stops_the_comparison(self):
        # review ARCH-001: Pazin -> C held back (another year), C -> D never compared with the base's B -> D
        chain = [{"lord": "comté de Pazin", "holdsOf": "C", "status": "vassal", "date": "1395"},
                 {"lord": "C", "holdsOf": "D", "holdsOfQid": "QD", "status": "vassal"},
                 {"lord": "D", "holdsOf": None, "status": "sovereign"}]
        links = self.links_against("B", "QB", read_qid="QC", chain=chain, top=("D", "QD"))
        self.assertEqual([(l["vassal"], l["action"]) for l in links], [("comté de Pazin", "corriger"), ("C", "créer")])

    def test_independence_read_against_a_base_title_with_no_one_above_is_confirmed(self):
        # review ARCH-002
        [link] = self.links_against("ducs d'Autriche", "Q131964", more="delete from hierarchy_links;", chain=[
            {"lord": "comté de Pazin", "holdsOf": None, "status": "independent"}])
        self.assertEqual([link["action"], link["suzerain"]], ["confirmer", None])

    def test_a_title_that_no_longer_exists_is_closed_never_linked(self):
        # point I
        [link] = self.links_against("ducs d'Autriche", "Q131964", chain=[
            {"lord": "comté de Pazin", "holdsOf": None, "status": "ended"}])
        self.assertEqual([link["action"], link["suzerain"], link["titleId"]], ["clore le titre", None, 1])

    def two_suzerains(self, months):
        with tempfile.TemporaryDirectory() as tmp:
            terrs = []
            for (sz, m) in zip(("A", "B"), months):
                terrs.append({"territory": "comté de Pazin", "titleId": None, "date": "1400", "topPolityQid": "Q" + sz,
                              "expectedMacroQid": "Q" + sz, "chain": [
                                  {"lord": "comté de Pazin", "holdsOf": sz, "status": "vassal", "monthsHeld": m},
                                  {"lord": sz, "holdsOf": None, "status": "sovereign"}]})
            zone = archive(tmp, terrs)
            self.assertEqual(run(tmp).returncode, 0)
            return json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))

    def test_two_suzerains_the_same_year_are_both_kept_the_longest_shown(self):
        # cases 1 and 6: two suzerains de fait in the year, or one that changed in it
        links = self.two_suzerains([8, 4])
        self.assertEqual([(l["suzerain"], l["action"], l["shown"]) for l in links], [("A", "créer", True), ("B", "créer", False)])

    def test_two_suzerains_replace_an_unsourced_base_link_once_by_the_one_shown(self):
        # review QUAL-001: the base's Pazin -> ducs d'Autriche, no line; read A for 8 months, B for 4
        with tempfile.TemporaryDirectory() as tmp:
            terrs = [{"territory": "comté de Pazin", "titleId": 1, "date": "1400", "topPolityQid": "Q" + sz,
                      "expectedMacroQid": "Q" + sz, "chain": [
                          {"lord": "comté de Pazin", "holdsOf": sz, "holdsOfQid": "Q" + sz, "status": "vassal", "monthsHeld": m},
                          {"lord": sz, "holdsOf": None, "status": "sovereign"}]} for sz, m in (("A", 8), ("B", 4))]
            zone = archive(tmp, terrs)
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([(l["suzerain"], l["action"], l["shown"], bool(l["previous"])) for l in links],
                             [("A", "corriger", True, True), ("B", "créer", False, False)])

    def test_two_suzerains_without_how_long_each_held_are_both_entered_neither_shown(self):
        links = self.two_suzerains([None, 4])
        self.assertEqual([(l["action"], l["shown"]) for l in links], [("créer", False), ("créer", False)])

    def test_past_a_divergence_the_base_is_no_longer_compared(self):
        # CMS Pazin → B → D, research Pazin → C → D: C → D is created, never confirmed by B's link (Copilot, PR #12).
        chain = [{"lord": "comté de Pazin", "holdsOf": "C", "status": "vassal"},
                 {"lord": "C", "holdsOf": "D", "holdsOfQid": "QD", "status": "vassal"},
                 {"lord": "D", "holdsOf": None, "status": "sovereign"}]
        links = self.links_against("B", "QB", read_qid="QC", chain=chain, top=("D", "QD"))
        self.assertEqual([(l["vassal"], l["action"]) for l in links], [("comté de Pazin", "corriger"), ("C", "créer")])

    def test_a_territory_the_frame_stopped_on_is_not_entered_independent(self):
        # point H: the frame stops the chain on a witness; it is no proof that the territory answers to no one
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [{"territory": "royaume de Bohême", "titleId": None, "date": "1400", "topPolityQid": "Q42585",
                                  "expectedMacroQid": "Q42585", "chain": [
                                      {"lord": "royaume de Bohême", "holdsOf": None, "status": "sovereign"}]}])
            self.assertEqual(run(tmp).returncode, 0)
            self.assertFalse(os.path.exists(os.path.join(zone, "resultats/liens.json")))

    def test_a_link_an_encyclopaedia_alone_states_is_entered_with_the_audit_s_remark(self):
        with tempfile.TemporaryDirectory() as tmp:
            terr = json.loads(json.dumps(PAZIN))
            for link in terr["chain"]:
                link["witness"] = {"work": "Wikipédia", "kind": "encyclopaedia", "where": "", "quote": QUOTE,
                                   "file": os.path.join(tmp, "book.txt")}
            zone = archive(tmp, [terr])
            self.assertEqual(run(tmp).returncode, 0)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            # the audit's remark on an encyclopaedia alone is kept; the link is entered (the dev, 2026-12-21)
            self.assertEqual([l["action"] for l in links], ["à lire"])

    def test_links_of_an_earlier_run_are_kept_aside_never_left_stale(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [])
            with open(os.path.join(zone, "resultats/liens.json"), "w", encoding="utf-8") as f:
                f.write("[]\n")
            self.assertEqual(run(tmp).returncode, 0)
            kept = [f for f in os.listdir(os.path.join(zone, "resultats")) if f.startswith("liens-avant-")]
            self.assertEqual([os.path.exists(os.path.join(zone, "resultats/liens.json")), len(kept)], [False, 1])

    def test_a_report_with_territories_and_no_judgment_enters_its_links(self):
        # review QUAL-001: an unjudged report enters (the dev, 2026-12-21) — its territories too, never a crash
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [json.loads(json.dumps(PAZIN))])
            os.remove(os.path.join(zone, "travail/audits/L-chasse-juge-c1.json"))
            res = run(tmp)
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            self.assertIn("PAS JUGÉ", res.stdout)
            links = json.load(open(os.path.join(zone, "resultats/liens.json"), encoding="utf-8"))
            self.assertEqual([l["vassal"] for l in links], ["comté de Pazin"])

    def test_a_report_with_no_territory_writes_no_links(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone = archive(tmp, [])
            self.assertEqual(run(tmp).returncode, 0)
            self.assertFalse(os.path.exists(os.path.join(zone, "resultats/liens.json")))
            self.assertNotIn("Liens entre territoires", open(os.path.join(zone, "resultats/saisie.md"), encoding="utf-8").read())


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
          insert into place_periods values (7, 1, 1, null, null, 1400, null), (8, 2, 1, null, null, 1400, null);""")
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
