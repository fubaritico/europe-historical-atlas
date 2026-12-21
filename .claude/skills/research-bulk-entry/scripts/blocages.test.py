"""Tests of blocages.py — literals only: python3 -I <this file>."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blocages as B  # noqa: E402

TOWNS = [{"name": "Valence", "districtRef": "royaume des Burgondes"}, {"name": "Carpentras", "districtRef": "royaume des Ostrogoths"},
         {"name": "Die", "districtRef": "royaume des Burgondes"}, {"name": "Avignon", "districtRef": "royaume des Burgondes"}]


class Errors(unittest.TestCase):
    """The errors of G2-burgondes (2026-12-15), tied to their towns."""

    def test_the_names_of_an_errors_place(self):
        self.assertEqual(B.names_in("royaume des Ostrogoths [D1.c0] / Valence [T2.w0]"), ["royaume des Ostrogoths", "Valence"])
        self.assertEqual(B.names_in("Grenoble [T3.w0,T3.w1]"), ["Grenoble"])
        self.assertEqual(B.names_in("Lyon -> Gundobad"), ["Lyon"])

    def test_a_district_brings_its_towns_a_town_itself(self):
        hit = B.towns_of_error({"place": "royaume des Ostrogoths [D1.c0] / Valence [T2.w0]"}, TOWNS)
        self.assertEqual(sorted(hit), ["Carpentras", "Valence"])
        self.assertEqual(B.towns_of_error({"place": "Carpentras [T5.w0] / Die [T4.w0]"}, TOWNS), ["Carpentras", "Die"])

    def test_an_error_on_a_territory_holds_back_its_links_never_the_towns(self):
        # REPO-764: a report mixing towns and territories — a territory's error stays on the territory.
        towns = [{"name": "Pola", "districtRef": "Istrie"}, {"name": "Trieste"}]
        territories = [{"territory": "comté de Pazin"}]
        e = {"place": "comté de Pazin -> ducs d'Autriche", "check": "weak_chain_source"}
        self.assertEqual(B.towns_of_error(e, towns, territories), [])
        self.assertEqual(B.territories_of_error(e, territories), ["comté de Pazin"])
        unplaced = {"place": "quelque chose", "check": "x"}
        self.assertEqual(B.towns_of_error(unplaced, towns, territories), ["Pola", "Trieste"],
                         "an error that names nothing known still holds back the whole report")
        # a name both a town's and a territory's stays the town's (Copilot, PR #12)
        both = {"place": "Pola [T0.w0]", "check": "semantic_unsupported"}
        self.assertEqual(B.towns_of_error(both, towns, [{"territory": "Pola"}]), ["Pola"])
        report = {"towns": towns, "territories": territories}
        self.assertEqual(B.blockers(report, {"status": "REJECT", "errors": [e]}, None), {})

    def test_an_error_on_a_people_or_a_limit_holds_back_no_town(self):
        self.assertEqual(B.towns_of_error({"place": "limite Huns et royaumes indiens [L0.w0]"}, TOWNS), [])
        self.assertEqual(B.towns_of_error({"place": "peuple Gupta"}, TOWNS), [])

    def test_the_audits_own_places_of_peoples_and_limits_hold_back_no_town(self):
        import audit_lot
        for place in (audit_lot.people_place("Francs / Alamans"), audit_lot.limit_place(["Burgondes", "Wisigoths / Ostrogoths"]),
                      audit_lot.finding_place({"name": "Adogit / Halogit"})):
            self.assertEqual(B.towns_of_error({"place": place + " [P0.w0]"}, TOWNS), [], place)

    def test_a_refusal_that_holds_back_no_town_is_said_never_silent(self):
        audit = {"status": "REJECT", "errors": [{"check": "people_without_witness", "place": "peuple Powys"}]}
        self.assertEqual(B.refusal_without_town(audit, {"status": "PASS", "errors": []}),
                         "audit REJECT, juge PASS — people_without_witness")
        self.assertIsNone(B.refusal_without_town({"status": "PASS", "errors": []}, {"status": "PASS", "errors": []}))

    def test_a_conflict_between_a_people_and_a_town_holds_back_the_town(self):
        self.assertEqual(B.towns_of_error({"place": "peuple Burgondes [P0.w0] / Valence [T2.w0]"}, TOWNS), ["Valence"])

    def test_an_error_placed_nowhere_holds_back_every_town_never_none(self):
        self.assertEqual(len(B.towns_of_error({"place": "le rapport"}, TOWNS)), 4)

    def test_a_report_that_passes_holds_nothing_back(self):
        self.assertEqual(B.blockers({"towns": TOWNS}, {"status": "PASS", "errors": []}, {"status": "PASS", "errors": []}), {})

    def test_a_rejected_report_holds_back_only_its_towns_in_plain_words(self):
        judgment = {"status": "REJECT", "errors": [{"place": "Cavaillon [T6.w0] / Valence [T6.w2]", "check": "calendar_conflict", "detail": "x"}]}
        held = B.blockers({"towns": TOWNS}, {"status": "PASS", "errors": []}, judgment)
        self.assertEqual(list(held), ["Valence"])
        self.assertEqual(held["Valence"][0]["label"], "deux affirmations ne tiennent pas ensemble à cette date")
        self.assertNotIn("Avignon", held)


class Hunt(unittest.TestCase):
    def test_the_open_questions_of_a_town(self):
        t = {"chasse": {"Q11": "existence : resolue", "Q12": "territoire : ouverte", "Q141": "lien : ouverte"}}
        self.assertEqual([o["label"] for o in B.open_questions(t)], ["pouvoir dont la ville relève", "lien au-dessus"])

    def test_partial_only_concerns_a_hunts_fragile_holder_not_an_older_report(self):
        self.assertEqual(len(B.partial_only({"name": "Apt", "holder": "Burgondes", "fragile": True, "chasse": {}})), 1)
        self.assertEqual(B.partial_only({"name": "Apt", "holder": "Burgondes", "fragile": True}), [], "an older report")
        self.assertEqual(B.partial_only({"name": "Apt", "holder": "Burgondes", "fragile": False, "chasse": {}}), [])

    def test_what_was_read_full_first_each_quotation_once_and_the_cost(self):
        state = {"tour": 3, "cout": {"total": {"lecteur": {"appels": 4, "secondes": 30.0, "jetons_cache": 9}}},
                 "questions": {"Q1": {"lieu": "Carpentras", "type": "territoire", "reponses": ["R2"], "partiels": ["R1"]},
                               "Q2": {"lieu": "Carpentras", "type": "conflit", "reponses": [], "partiels": ["R1b"]},
                               "Q3": {"lieu": "Die", "type": "territoire", "reponses": ["R3"], "partiels": []}},
                 "reponses": {"R1": {"citation": "seitdem gehörten Carpentras", "sujet": "Goths", "date_lue": "523"},
                              "R1b": {"citation": "seitdem gehörten Carpentras", "sujet": "Goths"},
                              "R2": {"citation": "Carpentras burgonde", "sujet": "Burgondes", "verdict": {"raison": "dit"}},
                              "R3": {"citation": "Die"}}}
        read = B.what_was_read(state, "Carpentras")
        self.assertEqual([x["citation"] for x in read], ["Carpentras burgonde", "seitdem gehörten Carpentras"])
        self.assertEqual(read[1]["question"], "pouvoir dont la ville relève, deux lectures s'opposent")
        self.assertEqual(B.cost_of(state), {"tours": 3, "roles": {"lecteur": {"appels": 4, "echecs": 0, "secondes": 30.0,
                                                                           "jetons_entree": 0, "jetons_cache": 9, "jetons_sortie": 0}}})
        self.assertEqual(B.cost_of(None), {"tours": 0, "roles": {}})

    def test_a_lot_not_hunted_has_no_state(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertIsNone(B.read_hunt(d, "L1"))
            os.makedirs(os.path.join(d, "chasse", "L1"))
            json.dump({"tour": 1}, open(os.path.join(d, "chasse", "L1", "etat.json"), "w"))
            self.assertEqual(B.read_hunt(d, "L1"), {"tour": 1})


if __name__ == "__main__":
    unittest.main()
