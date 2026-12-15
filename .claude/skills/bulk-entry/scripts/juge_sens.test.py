"""Tests of juge_sens.py — literals and a temporary folder only, no model is called: python3 -I <this file>.

The cases are the ones the judge found in the lots of Gaul 500 (2026-12-15): Jahn's conditional on Basel, the council
of Agde (506) for 500, Aleth ruined in the fifth century, two partial witnesses of two works.
"""
import json
import os
import sys
import tempfile
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import juge_sens as J  # noqa: E402

JAHN = "Befanden sich die Civitas Basiliensium und das Castrum Rauracense in der Gewalt der Alamannen, so fragt es sich,"


def item(cid="T0.w0", ctype="detenteur", claim="En 500, Bâle est tenue de fait par Alamans.", fragile=False, work="Jahn", place="Bâle"):
    return {"id": cid, "type": ctype, "affirmation": claim, "citation": "…", "oeuvre": work, "kind": "scholarly",
            "ou": "p. 1", "drapeaux": [], "fragile": fragile, "lieu": place}


def verdict(cid="T0.w0", soutien="oui", date_lue="500", date_ok="oui", hypo=False, nature="controle"):
    return {"id": cid, "soutien": soutien, "date_lue": date_lue, "date_ok": date_ok, "hypothetique": hypo, "nature": nature, "raison": "r"}


def checks(group, verdicts, year=500):
    errors, warnings = J.decide(group, {v["id"]: v for v in verdicts}, year)
    return sorted(e["check"] for e in errors), sorted(w["check"] for w in warnings)


class Flags(unittest.TestCase):
    def test_a_german_conditional_is_flagged(self):
        f = J.flags_for(JAHN, "Jahn, 1874", "scholarly", "p. 367", 500)
        self.assertIn("conditionnel", f)
        self.assertIn("hedge:fragt es sich", f)

    def test_page_numbers_are_not_years(self):
        f = J.flags_for("Nevers (S. 112 ff.) in der Lugdunensis", "Jahn", "scholarly", "p. 4", 500)
        self.assertIn("sans_annee", f)

    def test_a_far_year_is_flagged(self):
        self.assertIn("annees:419 loin de 500", J.flags_for("En 419, on les vit revenir d'Espagne", "Duchesne, 1910", "scholarly", "p. 1", 500))

    def test_a_where_with_only_a_line_has_no_page(self):
        self.assertIn("ou_sans_page", J.flags_for("Boetius epifcopus", "Mansi", "primary", "texte.txt l. 377", 500))

    def test_an_old_work_declared_scholarly_is_flagged(self):
        self.assertIn("ouvrage_ancien:1851", J.flags_for("Gondebaud et Godeghisel", "Rougebief, 1851", "scholarly", "ch. 3", 500))


class Extraction(unittest.TestCase):
    def test_every_witness_becomes_one_claim(self):
        w = {"quote": "q", "work": "W", "kind": "scholarly", "where": "p. 1"}
        report = {"year": 500, "districts": [{"district": "D", "holder": "H", "chain": [{"lord": "H", "holdsOf": "K", "status": "sovereign", "witness": w}]}],
                  "towns": [{"name": "T", "holder": "H", "holderBasis": "district", "districtRef": "D", "witnesses": [w, w], "existence": {"witness": w}}]}
        c = J.extract_claims(report, 500)
        self.assertEqual([i["id"] for i in c], ["D0.c0", "T0.w0", "T0.w1", "T0.ex"])
        self.assertEqual([i["type"] for i in c], ["lien", "detenteur", "detenteur", "existence"])


class Decide(unittest.TestCase):
    def test_a_conditional_alone_is_unsupported(self):
        e, _ = checks([item(ctype="lien")], [verdict(soutien="non", hypo=True)])
        self.assertEqual(e, ["semantic_unsupported"])

    def test_one_good_witness_carries_the_claim_and_the_useless_one_is_said(self):
        g = [item("T0.w0"), item("T0.w1")]
        e, w = checks(g, [verdict("T0.w0", "oui"), verdict("T0.w1", "non")])
        self.assertEqual(e, [])
        self.assertEqual(w, ["temoin_inutile"])

    def test_a_lone_partial_witness_needs_fragile(self):
        self.assertEqual(checks([item()], [verdict(soutien="partiel")])[0], ["partial_support_not_fragile"])
        self.assertEqual(checks([item(fragile=True)], [verdict(soutien="partiel")])[0], [])

    def test_two_partial_witnesses_of_two_works_corroborate(self):
        g = [item("T0.w0", work="Mansi"), item("T0.w1", work="Duchesne")]
        e, w = checks(g, [verdict("T0.w0", "partiel"), verdict("T0.w1", "partiel")])
        self.assertEqual(e, [])
        self.assertIn("partial_corroborated", w)

    def test_a_hypothesis_is_not_a_fact_unless_fragile(self):
        self.assertEqual(checks([item()], [verdict(hypo=True)])[0], ["hypothetical_witness"])
        self.assertEqual(checks([item(fragile=True)], [verdict(hypo=True)])[0], [])

    def test_a_homage_is_not_a_chain_link(self):
        self.assertEqual(checks([item(ctype="lien")], [verdict(nature="hommage")])[0], ["homage_not_control"])

    def test_another_year_is_a_date_mismatch_unless_fragile(self):
        self.assertEqual(checks([item()], [verdict(date_lue="419", date_ok="non")])[0], ["date_mismatch"])
        e, w = checks([item(fragile=True)], [verdict(date_lue="419", date_ok="non")])
        self.assertEqual((e, w), ([], ["date_far_fragile"]))

    def test_agde_506_for_500_is_a_near_date_warning(self):
        e, w = checks([item()], [verdict(date_lue="506", date_ok="proche")])
        self.assertEqual((e, w), ([], ["date_proche"]))

    def test_an_existence_attested_long_after_the_year_is_refused(self):
        claim = "Le Puy existe en 500 (ou avant, sans disparition connue)."
        self.assertEqual(checks([item(ctype="existence", claim=claim)], [verdict(date_lue="590", date_ok="non", nature="existence")])[0], ["existence_after_year"])
        e, w = checks([item(ctype="existence", claim=claim)], [verdict(date_lue="506", date_ok="proche", nature="existence")])
        self.assertEqual((e, w), ([], ["existence_attestee_apres"]))

    def test_a_ruined_place_does_not_prove_its_existence(self):
        claim = "Saint-Malo existe en 500 (ou avant, sans disparition connue)."
        e, _ = checks([item(ctype="existence", claim=claim)], [verdict(soutien="non", date_lue="Ve siècle", date_ok="non", nature="existence")])
        self.assertEqual(e, ["semantic_unsupported"])

    def test_a_missing_verdict_is_an_error_never_a_pass(self):
        self.assertEqual(checks([item()], [])[0], ["juge_sans_verdict"])


class Files(unittest.TestCase):
    def test_a_judgment_is_never_overwritten_and_goes_stale_when_the_report_changes(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "reports"))
            rep = os.path.join(tmp, "reports", "L1.json")
            w = {"quote": JAHN, "work": "Jahn", "kind": "scholarly", "where": "p. 367"}
            with open(rep, "w", encoding="utf-8") as f:
                json.dump({"year": 500, "districts": [], "towns": [{"name": "Bâle", "holder": "Alamans", "witnesses": [w]}]}, f)
            given = os.path.join(tmp, "v.json")
            with open(given, "w", encoding="utf-8") as f:
                json.dump({"verdicts": [verdict("T0.w0", "non", hypo=True)], "coherence": [], "juge": "test"}, f)
            first = J.judge_report(rep, verdicts_file=given)
            second = J.judge_report(rep, verdicts_file=given)
            self.assertEqual(first["status"], "REJECT")
            self.assertTrue(first["path"].endswith("L1-juge-c1.json"))
            self.assertTrue(second["path"].endswith("L1-juge-c2.json"))
            self.assertEqual(J.latest_judgment(rep)["path"], second["path"])
            later = time.time() + 5
            os.utime(rep, (later, later))
            self.assertIsNone(J.latest_judgment(rep))

    def test_a_calendar_conflict_rejects(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "reports"))
            rep = os.path.join(tmp, "reports", "G2.json")
            w = {"quote": "q", "work": "W", "kind": "primary", "where": "p. 1"}
            with open(rep, "w", encoding="utf-8") as f:
                json.dump({"year": 500, "districts": [{"district": "Genève", "holder": "Godégisel", "chain": [{"lord": "Godégisel", "status": "sovereign", "witness": w}]}], "towns": []}, f)
            given = os.path.join(tmp, "v.json")
            with open(given, "w", encoding="utf-8") as f:
                json.dump({"verdicts": [verdict("D0.c0")], "coherence": [{"ids": ["D0.c0"], "raison": "tué en 500"}]}, f)
            self.assertEqual([e["check"] for e in J.judge_report(rep, verdicts_file=given)["errors"]], ["calendar_conflict"])


if __name__ == "__main__":
    unittest.main()
