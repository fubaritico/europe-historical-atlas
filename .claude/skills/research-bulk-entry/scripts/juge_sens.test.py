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


def item(cid="T0.w0", ctype="detenteur", claim="En 500, Bâle dépend des Alamans.", fragile=False, work="Jahn", place="Bâle"):
    return {"id": cid, "type": ctype, "affirmation": claim, "citation": "…", "oeuvre": work, "kind": "scholarly",
            "ou": "p. 1", "drapeaux": [], "fragile": fragile, "lieu": place}


def verdict(cid="T0.w0", soutien="oui", date_lue="500", date_ok="oui", hypo=False, nature=None, sujet=None, disparition=None,
            detenteur=None):
    v = {"id": cid, "soutien": soutien, "date_lue": date_lue, "date_ok": date_ok, "hypothetique": hypo, "nature": nature,
         "detenteur": detenteur, "raison": "r"}
    if sujet:
        v["sujet"] = sujet
    if disparition:
        v["disparition"] = disparition
    return v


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

    def test_peoples_and_limits_become_claims_one_per_witness(self):
        w = {"quote": "q", "work": "W", "where": "p. 1"}
        report = {"peoples": [{"people": "Gupta", "roi_500": "Budhagupta", "capitale": "à lire", "witnesses": [w, w]}],
                  "limits": [{"between": ["Huns", "royaumes indiens"], "feature": "l'Indus", "witnesses": [w], "status": "contesté"},
                             {"between": ["A", "B"], "limit": "Oxus", "witness": w, "status": "lu"}]}
        c = J.extract_claims(report, 500)
        self.assertEqual([i["id"] for i in c], ["P0.w0", "P0.w1", "L0.w0", "L1.w0"])
        self.assertEqual([i["type"] for i in c], ["peuple", "peuple", "limite", "limite"])
        self.assertIn("roi : Budhagupta", c[0]["affirmation"])
        self.assertEqual(c[2]["affirmation"], "En 500, la limite entre Huns et royaumes indiens passe par l'Indus.")
        self.assertEqual(c[2]["lieu"], "limite Huns et royaumes indiens")
        self.assertIn("passe par Oxus", c[3]["affirmation"])
        self.assertEqual([i["fragile"] for i in c], [False, False, True, False])

    def test_findings_become_claims_one_per_witness_in_every_form(self):
        w = {"quote": "q", "work": "W", "where": "p. 1", "file": "/f"}
        report = {"findings": [{"name": "Adogit", "asWritten": "Adogit", "location": "Scandza", "quote": "q", "file": "/f",
                                "otherWitnesses": [w]},
                               {"name": "Huns", "quote": "résumé", "witnesses": [w], "fragile": True},
                               {"question": "Tolbiac ?", "event": "Battle of Tolbiac", "wood": {"witnesses": [w]}}]}
        c = J.extract_claims(report, 500)
        self.assertEqual([i["id"] for i in c], ["F0.w0", "F0.w1", "F1.w0", "F2.w0"])
        self.assertEqual({i["type"] for i in c}, {"trouvaille"})
        self.assertIn("le peuple « Adogit » existe — écrit : Adogit ; lieu : Scandza", c[0]["affirmation"])
        self.assertIn("l'événement « Battle of Tolbiac »", c[3]["affirmation"])
        self.assertEqual(c[0]["lieu"], "trouvaille Adogit")
        self.assertEqual([i["fragile"] for i in c], [False, False, True, False])

    def test_each_link_of_a_territory_becomes_one_claim(self):
        # REPO-764: a territory with no town, judged link by link as a district's chain.
        w = {"quote": "q", "work": "W", "kind": "scholarly", "where": "p. 1"}
        report = {"territories": [{"territory": "comté de Pazin", "fragile": True, "chain": [
            {"lord": "comté de Pazin", "holdsOf": "ducs d'Autriche", "status": "vassal", "witness": w},
            {"lord": "ducs d'Autriche", "holdsOf": None, "status": "sovereign", "witness": w},
            {"lord": "Raguse", "holdsOf": None, "status": "independent", "witness": w}]}]}
        c = J.extract_claims(report, 1400)
        self.assertEqual([(i["id"], i["type"], i["sujet"], i["lieu"], i["fragile"]) for i in c], [
            ("R0.c0", "lien", "comté de Pazin", "comté de Pazin", True),
            ("R0.c1", "lien", "ducs d'Autriche", "comté de Pazin", True),
            ("R0.c2", "lien", "Raguse", "comté de Pazin", True)])
        self.assertEqual([i["affirmation"] for i in c], [
            "En 1400, comté de Pazin dépend de ducs d'Autriche.",
            "En 1400, ducs d'Autriche est au sommet de la chaîne de « comté de Pazin » (sovereign).",
            "En 1400, Raguse ne dépend de personne (indépendant)."])

    def test_a_territory_s_second_witness_is_judged_on_the_same_link(self):
        w = {"quote": "q", "work": "W", "kind": "scholarly", "where": "p. 1"}
        report = {"territories": [{"territory": "Pazin", "witnesses": [dict(w, work="V")], "chain": [
            {"lord": "Pazin", "holdsOf": "Autriche", "status": "vassal", "witness": w}]}]}
        c = J.extract_claims(report, 1400)
        self.assertEqual([i["id"] for i in c], ["R0.c0", "R0.w0"])
        self.assertEqual(len(J.group_claims(c)), 1, "the two works corroborate one same claim")

    def test_a_fragile_people_is_judged_fragile(self):
        c = J.extract_claims({"peoples": [{"people": "Vascons", "fragile": True, "witnesses": [{"quote": "q"}]}]}, 500)
        self.assertTrue(c[0]["fragile"])


class Answer(unittest.TestCase):
    def test_the_first_complete_array_is_read_whatever_follows_or_precedes_it(self):
        self.assertEqual(J.parse_json_array('[{"id": "a"}]\n\nNote : voir [1].'), [{"id": "a"}])
        self.assertEqual(J.parse_json_array('Voici [mon avis] :\n```json\n[{"id": "b"}]\n```'), [{"id": "b"}])
        self.assertEqual(J.parse_json_array('[{"id": "c"}]\n[{"id": "d"}]'), [{"id": "c"}])

    def test_the_first_complete_object_is_read_for_the_hunt(self):
        self.assertEqual(J.first_json('{"a": {"b": 1}}\nEt aussi {"c": 2}', dict), {"a": {"b": 1}})

    def test_an_answer_without_an_array_stops_the_judge(self):
        with self.assertRaises(ValueError):
            J.parse_json_array('{"id": "a"} et rien d\'autre')


class Year(unittest.TestCase):
    def test_the_report_year_wins_then_the_environment_then_the_path(self):
        path = "/x/find-sources/500/inde/travail/reports/L1.json"
        self.assertEqual(J.report_year({"year": 1100}, path), 1100)
        os.environ["YEAR"] = "1200"
        try:
            self.assertEqual(J.report_year({}, path), 1200)
        finally:
            del os.environ["YEAR"]
        self.assertEqual(J.report_year({}, path), 500)

    def test_no_year_anywhere_is_zero(self):
        os.environ.pop("YEAR", None)
        self.assertEqual(J.report_year({}, "/tmp/reports/L1.json"), 0)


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

    def test_a_homage_is_a_dependence_never_an_error(self):
        # the dev, 2026-12-21: the nature of the bond is a bonus — a homage says the dependence as well
        self.assertEqual(checks([item(ctype="lien")], [verdict(nature="hommage")]), ([], []))

    def test_the_persons_named_reinforce_a_partial_support(self):
        e, w = checks([item()], [verdict(soutien="partiel", detenteur="Gondebaud")])
        self.assertEqual((e, w), ([], ["renforce_par_les_personnes"]))
        e, w = checks([item(ctype="lien")], [verdict(soutien="partiel", nature="hommage")])
        self.assertEqual((e, w), ([], ["renforce_par_les_personnes"]))
        # an alliance is no link at all (the dev, 2026-12-04): it reinforces nothing
        self.assertEqual(checks([item(ctype="lien")], [verdict(soutien="partiel", nature="alliance")])[0], ["partial_support_not_fragile"])

    def test_no_person_named_withdraws_nothing_from_a_full_support(self):
        self.assertEqual(checks([item()], [verdict(soutien="oui", detenteur=None, nature=None)]), ([], []))

    def test_the_judge_is_told_the_support_is_the_territory_s_alone_and_the_persons_a_bonus(self):
        self.assertIn("Le soutien juge le territoire seul", J.PROMPT_HEAD)
        self.assertIn('"detenteur" (bonus)', J.PROMPT_HEAD)
        self.assertIn('"nature" (bonus)', J.PROMPT_HEAD)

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

    def test_a_limit_read_at_another_year_is_a_date_mismatch_unless_disputed(self):
        lim = "En 500, la limite entre Huns / royaumes indiens passe par l'Indus."
        self.assertEqual(checks([item(ctype="limite", claim=lim)], [verdict(date_lue="525-535", date_ok="non", nature="autre")])[0], ["date_mismatch"])
        e, w = checks([item(ctype="limite", claim=lim, fragile=True)], [verdict(date_lue="525-535", date_ok="non", nature="autre")])
        self.assertEqual((e, w), ([], ["date_far_fragile"]))

    def test_a_people_is_never_refused_as_a_homage(self):
        self.assertEqual(checks([item(ctype="peuple")], [verdict(nature="hommage")])[0], [])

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

    def test_a_conflict_between_readings_of_peoples_is_a_kept_divergence_not_a_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "reports"))
            rep = os.path.join(tmp, "reports", "L1.json")
            w = {"quote": "q", "work": "W", "where": "p. 1"}
            with open(rep, "w", encoding="utf-8") as f:
                json.dump({"year": 500, "peoples": [{"people": "Huns", "witnesses": [w, w]}],
                           "towns": [{"name": "Eran", "holder": "Huns", "witnesses": [w]}]}, f)
            given = os.path.join(tmp, "v.json")
            with open(given, "w", encoding="utf-8") as f:
                json.dump({"verdicts": [verdict("P0.w0"), verdict("P0.w1"), verdict("T0.w0")],
                           "coherence": [{"ids": ["P0.w0", "P0.w1"], "raison": "Toramana mort en 502 ou en 515"},
                                         {"ids": ["P0.w0", "T0.w0"], "raison": "Eran à deux maîtres"}]}, f)
            res = J.judge_report(rep, verdicts_file=given)
            self.assertEqual([e["check"] for e in res["errors"]], ["calendar_conflict"])
            self.assertIn("Eran", res["errors"][0]["place"])
            self.assertEqual([w["check"] for w in res["warnings"]], ["divergence_gardee"])

    def test_a_report_with_nothing_to_judge_is_refused_and_its_year_comes_from_its_path(self):
        with tempfile.TemporaryDirectory() as tmp:
            rdir = os.path.join(tmp, "find-sources", "500", "z", "travail", "reports")
            os.makedirs(rdir)
            rep = os.path.join(rdir, "N1.json")
            with open(rep, "w", encoding="utf-8") as f:
                json.dump({"findings": [{"name": "Gepides"}]}, f)
            given = os.path.join(tmp, "v.json")
            with open(given, "w", encoding="utf-8") as f:
                json.dump({"verdicts": [], "coherence": []}, f)
            res = J.judge_report(rep, verdicts_file=given)
            self.assertEqual((res["year"], res["status"], res["checkedCount"]), (500, "REJECT", 0))
            self.assertEqual([e["check"] for e in res["errors"]], ["nothing_judged"])

    def test_a_report_without_any_year_stops_the_judge(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.environ.pop("YEAR", None)
            rep = os.path.join(tmp, "L1.json")
            with open(rep, "w", encoding="utf-8") as f:
                json.dump({"towns": []}, f)
            with self.assertRaises(ValueError):
                J.judge_report(rep, verdicts_file=rep)



class BlindSpots(unittest.TestCase):
    """The four blind spots of the plan (2026-12-17)."""
    AVIGNON = "mit seinem Gebiete ist kurz vor 463 mit der übrigen Viennensis an die Burgundionen gekommen"

    def test_the_subject_missing_from_the_quotation_is_flagged(self):
        self.assertIn("nom_absent:Avignon", J.flags_for(self.AVIGNON, "Jahn", "scholarly", "p. 4", 500, "Avignon"))
        self.assertNotIn("nom_absent:Avignon", " ".join(J.flags_for("Cavaillon undAvignon bildeten", "Binding", "scholarly", "p. 4", 500, "Avignon")))
        self.assertNotIn("nom_absent", " ".join(J.flags_for("Genevensium civitas", "X", "primary", "p. 4", 500, "Genève")))
        self.assertNotIn("nom_absent", " ".join(J.flags_for("Binding bezeichnet Nevcrs richtig", "Jahn", "scholarly", "p. 4", 500, "Nevers")), "an OCR'd letter")
        self.assertNotIn("nom_absent", " ".join(J.flags_for("q", "X", "primary", "p. 4", 500, "Royaume")), "generic words alone: nothing to look for")

    def test_every_claim_carries_its_subject(self):
        w = {"quote": "q", "work": "W", "kind": "scholarly", "where": "p. 1"}
        report = {"year": 500, "districts": [{"district": "D", "holder": "H", "chain": [{"lord": "L", "holdsOf": "K", "status": "sovereign", "witness": w}]}],
                  "towns": [{"name": "T", "holder": "H", "witnesses": [w], "existence": {"witness": w}}],
                  "limits": [{"between": ["A", "B"], "feature": "le Rhin", "witnesses": [w]}]}
        c = J.extract_claims(report, 500)
        self.assertEqual([i["sujet"] for i in c], ["L", "T", "T"] + [None] * (len(c) - 3))
        self.assertIn("sujet", J.judge_row(c[0]))
        self.assertIn("sujet", J.PROMPT_HEAD)

    def test_a_quotation_that_does_not_name_its_subject_proves_nothing_unless_fragile(self):
        it = dict(item(), sujet="Bâle")
        self.assertEqual(checks([it], [verdict(sujet="absent")])[0], ["subject_not_named"])
        e, w = checks([dict(it, fragile=True)], [verdict(sujet="absent")])
        self.assertEqual((e, w), ([], ["subject_not_named"]))
        g = [dict(it, id="T0.w0"), dict(it, id="T0.w1")]
        self.assertEqual(checks(g, [verdict("T0.w0", sujet="absent"), verdict("T0.w1", sujet="nomme")])[0], [], "one that names it is enough")

    def test_an_identification_made_by_the_report_is_a_lead_not_a_proof(self):
        it = dict(item(), sujet="Bâle")
        self.assertEqual(checks([it], [verdict(sujet="identifie")])[0], ["identification_du_chercheur"])
        self.assertEqual(checks([dict(it, fragile=True)], [verdict(sujet="identifie")])[0], [])

    def test_an_older_verdict_without_subject_is_judged_as_before(self):
        self.assertEqual(checks([item()], [verdict()]), ([], []))

    def test_a_deduction_is_flagged_and_a_caution_judged_a_fact_is_said(self):
        f = J.flags_for("The bishopric must have been founded before 500", "X", "scholarly", "p. 4", 500)
        self.assertIn("hedge:must have", f)
        self.assertIn("déduction", J.PROMPT_HEAD)
        it = dict(item(), drapeaux=["hedge:must have"])
        e, w = checks([it], [verdict(hypo=False)])
        self.assertEqual((e, w), ([], ["prudence_non_retenue"]))
        self.assertEqual(checks([it], [verdict(hypo=True)])[0], ["hypothetical_witness"])

    def test_a_place_a_witness_says_destroyed_does_not_exist_after(self):
        claim = "Aleth existe en 500 (ou avant, sans disparition connue)."
        it = item(ctype="existence", claim=claim)
        self.assertEqual(checks([it], [verdict(date_lue="400", date_ok="non", nature="existence", disparition="Ve siècle")])[0],
                         ["existence_contredite", "existence_non_suivie"])
        self.assertEqual(checks([it], [verdict(date_lue="490", date_ok="oui", nature="existence", disparition="451")])[0], ["existence_contredite"])
        self.assertEqual(checks([it], [verdict(date_lue="490", date_ok="oui", nature="existence", disparition="620")])[0], [], "it ends after the year")

    def test_a_name_last_seen_long_before_the_year_needs_a_later_witness_or_fragile(self):
        claim = "Vindonissa existe en 500 (ou avant, sans disparition connue)."
        it = item(ctype="existence", claim=claim)
        self.assertEqual(checks([it], [verdict(date_lue="300", date_ok="non", nature="existence")])[0], ["existence_non_suivie"])
        e, w = checks([dict(it, fragile=True)], [verdict(date_lue="300", date_ok="non", nature="existence")])
        self.assertEqual((e, w), ([], ["existence_far"]))
        e, w = checks([it], [verdict(date_lue=None, date_ok="absente", nature="existence")])
        self.assertEqual((e, w), ([], ["existence_far"]), "undated: said, not refused")
        self.assertEqual(checks([it], [verdict(date_lue="490", date_ok="oui", nature="existence")]), ([], []))


if __name__ == "__main__":
    unittest.main()
