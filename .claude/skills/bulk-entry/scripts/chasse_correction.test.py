"""Tests of chasse.py's correction mode (a lot written by bilan_base.py) and of its cost measure — the small archive and
the fake model of chasse.test.py; nothing is called on the network: python3 -I <this file>.

The cases: the base reaches the strategist and the leads, never the answers (the books win against it); a quotation
of the base that is in no passage is refused; the existence is asked only when the base does not attest it; a top
outside the frame asks a second work; a homage of the base's chain is noted on the link the climb asks; the questions
of chasse_zone.py are opened once, a finished hunt opening again; a lot of correction without a frame is refused; the
cost is counted by role, with the dollars claude -p gives.
"""
import importlib.util
import json
import os
import sys
import tempfile
import unittest
import warnings

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("chasse_test", os.path.join(HERE, "chasse.test.py"))
T = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(T)
import chasse  # noqa: E402
import juge_sens  # noqa: E402

AVIGNON = {"qid": "Q6397", "name": "Avignon", "expectedMacroQid": "Q13590051", "expectedMacroPolity": "royaume des Burgondes"}
FRAME = {"Q13590051": "royaume des Burgondes", "Q126936": "royaume wisigoth"}


def base(weak, holder="royaume wisigoth", chain=None, lines=None):
    return {"ficheId": 1, "detenteur": holder, "detenteurQid": "Q126936", "titre": None, "titreId": None,
            "appui": "Wikipédia ou carte seule", "chaine": chain or [], "sommet": {"qid": "Q126936", "nom": holder},
            "lignes": lines or [{"sujet": "holder", "kind": "encyclopaedia", "oeuvre": "Wikipédia",
                                 "citation": "Avignon appartenait aux Wisigoths en 500.", "ou": "", "par_district": False}],
            "faiblesses": weak}


def correction_archive(tmp, places, frame=FRAME, year=500):
    zone = T.build_archive(tmp, places, frame, year=year, zone="correction")
    path = os.path.join(zone, "travail", "lots", "L1.json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    data["mode"] = "correction"
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f)
    return zone


def burgundian_reader(questions, passages):
    """The reader of chasse.test.py's territory case: the books say the Burgundians."""
    out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": [], "notes": [], "marque_pages": []}
    terr = next((q["id"] for q in questions if "de quel royaume" in q["question"]), None)
    p = T.passage_with(passages, "Das Land zwischen Rhone und Durance")
    if p and terr:
        out["reponses"].append({"question": terr, "passage": p, "citation": "Das Land zwischen Rhone und Durance blieb im Jahre 500 in der Gewalt des burgundischen Königs Gundobad",
                                "sujet": "royaume des Burgondes", "titre": "royaume des Burgondes", "statut": "souverain",
                                "sujet_cadre_qid": "Q13590051", "date_lue": "500"})
    return out


class Correction(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")

    def tearDown(self):
        self.tmp.cleanup()

    def hunt(self, model, **kw):
        return chasse.Hunt(500, "correction", "L1", archive=self.tmp.name, oracle=T.offline_oracle(self.tmp.name), model_fn=model, **kw)

    def test_the_base_is_a_lead_for_the_strategist_never_an_answer(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))])
        seen = []
        model = T.FakeModel(burgundian_reader, plan=lambda rows: seen.extend(rows) or [])
        hunt = self.hunt(model)
        types = sorted(q["type"] for q in hunt.s["questions"].values())
        self.assertEqual(types, ["territoire"], "the existence is attested by the base's own criterion: not asked")
        q = next(iter(hunt.s["questions"].values()))
        self.assertIn("la base dit : royaume wisigoth", q["note"])
        self.assertIn("aucune ligne d'un ouvrage", q["note"])
        self.assertIn("royaume wisigoth", [c["nom"] for c in hunt.s["indices"].values()])
        self.assertEqual(hunt.s["reponses"], {}, "nothing is answered before a book is read")
        code = hunt.run(max_rounds=4)
        self.assertEqual(code, 0, hunt.summary())
        self.assertTrue(any("la base (hypothèse, jamais une preuve) : royaume wisigoth" in r["fiche_du_lieu"] for r in seen) or hunt.s["tour"] == 1)
        report = json.load(open(os.path.join(self.tmp.name, "workspaces/find-sources/500/correction/travail/reports/L1-chasse.json"), encoding="utf-8"))
        self.assertEqual(report["towns"][0]["holder"], "royaume des Burgondes", "the books win against the base")
        cards = [f for f in os.listdir(os.path.join(hunt.dir, "fiches")) if f != "index.md"]
        card = open(os.path.join(hunt.dir, "fiches", cards[0]), encoding="utf-8").read()
        self.assertIn("Ce que dit la base (une hypothèse, jamais une preuve)", card)

    def test_the_strategist_reads_the_base_on_the_card(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))])
        seen = []
        hunt = self.hunt(T.FakeModel(lambda q, p: {}, plan=lambda rows: seen.extend(rows) or []))
        hunt.round()
        hunt.round()
        self.assertTrue(seen, "the strategist was called in round 2")
        self.assertTrue(seen[0]["fiche_du_lieu"].startswith("la base (hypothèse, jamais une preuve) : royaume wisigoth"))
        self.assertIn("sans_ligne", seen[0]["fiche_du_lieu"])

    def test_a_quotation_of_the_base_found_in_no_passage_is_refused(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))])

        def reader(questions, passages):
            terr = next((q["id"] for q in questions if "de quel royaume" in q["question"]), None)
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": [], "notes": [], "marque_pages": []}
            if terr and passages:
                out["reponses"].append({"question": terr, "passage": passages[0]["passage"], "citation": "Avignon appartenait aux Wisigoths en 500.",
                                        "sujet": "royaume wisigoth", "statut": "souverain", "sujet_cadre_qid": "Q126936"})
            return out
        hunt = self.hunt(T.FakeModel(reader))
        hunt.round()
        self.assertIn("citation introuvable", " | ".join(r["raison"] for r in hunt.s["rejets"]))
        self.assertEqual(hunt.s["reponses"], {})
        self.assertIsNone(hunt.build_report()["towns"][0]["holder"])

    def test_the_existence_is_asked_when_the_base_does_not_attest_it(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne", "existence_non_attestee"]))])
        hunt = self.hunt(T.FakeModel(burgundian_reader))
        self.assertEqual(sorted(q["type"] for q in hunt.s["questions"].values()), ["existence", "territoire"])

    def test_a_top_outside_the_frame_asks_a_second_work(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sommet_hors_cadre"]))])
        hunt = self.hunt(T.FakeModel(burgundian_reader))
        hunt.round()
        conf = [q for q in hunt.s["questions"].values() if q["type"] == "confirmation"]
        self.assertEqual(len(conf), 1, hunt.summary())
        self.assertEqual(conf[0]["etat"], "ouverte")
        self.assertIn("sommet de la base hors du cadre", conf[0]["note"])
        self.assertEqual(conf[0]["exclure"], ["jahn-1874-burgundionen"])
        self.assertNotEqual(hunt.run(max_rounds=2), 0, "one work is not enough")

    def test_a_homage_of_the_bases_chain_is_noted_on_the_link_the_climb_asks(self):
        chain = [{"titre": "Ermengol V — comté d'Urgell, 1092–1102", "lien": "Pierre Ier — royaume d'Aragon, 1094–1104",
                  "nature": "homage", "lignes": 0, "lectures": 1}]
        place = {"qid": "Q1", "name": "Balaguer", "base": base(["hommage", "lien_sans_source"], holder="Ermengol V", chain=chain)}
        T.build_archive(self.tmp.name, [place], {"Q199442": "royaume d'Aragon"}, year=1100, zone="correction")
        path = os.path.join(self.tmp.name, "workspaces/find-sources/1100/correction/travail/lots/L1.json")
        data = json.load(open(path, encoding="utf-8"))
        data["mode"] = "correction"
        json.dump(data, open(path, "w", encoding="utf-8"))
        hunt = chasse.Hunt(1100, "correction", "L1", archive=self.tmp.name, oracle=T.offline_oracle(self.tmp.name), model_fn=T.FakeModel(lambda q, p: {}))
        self.assertEqual(hunt.mode, "feodal")
        qid = hunt.add_question("lien", "comté d'Urgell", place=place, level=1)
        note = hunt.s["questions"][qid]["note"]
        self.assertIn("hommage (de jure)", note)
        self.assertIn("sans aucune source", note)
        self.assertEqual(chasse.split_title("Ermengol V — comté d'Urgell, 1092–1102"), ("Ermengol V", "comté d'Urgell"))

    def test_the_questions_between_lots_are_opened_once_and_reopen_a_finished_hunt(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))])
        hunt = self.hunt(T.FakeModel(burgundian_reader))
        self.assertEqual(hunt.run(max_rounds=4), 0)
        with open(os.path.join(hunt.dir, "questions-externes.json"), "w", encoding="utf-8") as f:
            json.dump([{"id": "X1", "type": "conflit", "lieu": "Avignon", "note": "le lot L2 met Arles, à 30 km, aux Wisigoths",
                        "termes": ["Arelate"]}], f)
        again = self.hunt(T.FakeModel(burgundian_reader))
        conflicts = [q for q in again.s["questions"].values() if q["type"] == "conflit"]
        self.assertEqual(len(conflicts), 1)
        self.assertEqual(conflicts[0]["etat"], "ouverte")
        self.assertIn("contrôle entre les lots", conflicts[0]["note"])
        self.assertEqual(again.s["statut"], "en cours")
        third = self.hunt(T.FakeModel(burgundian_reader))
        self.assertEqual(len([q for q in third.s["questions"].values() if q["type"] == "conflit"]), 1)

    def test_a_lot_of_correction_without_a_frame_is_refused(self):
        zone = correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))])
        os.remove(os.path.join(zone, "resultats", "cadre.tsv"))
        model = T.FakeModel(burgundian_reader)
        self.assertEqual(self.hunt(model).run(max_rounds=2), 1)
        self.assertEqual(model.calls, [])

    def test_the_cost_is_counted_by_role_with_the_dollars(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))])
        fake = T.FakeModel(burgundian_reader)

        def paid(prompt, model):
            text = fake(prompt, model)
            juge_sens.LAST_CALL.update({"total_cost_usd": 0.25, "input_tokens": 1000, "output_tokens": 100})
            return text
        hunt = self.hunt(paid)
        hunt.run(max_rounds=4)
        total = hunt.s["cout"]["total"]
        self.assertIn("lecteur", total)
        self.assertIn("juge", total)
        calls = sum(c["appels"] for c in total.values())
        self.assertEqual(calls, len(fake.calls))
        self.assertAlmostEqual(sum(c["dollars"] for c in total.values()), 0.25 * calls)
        self.assertIn("Coût :", hunt.summary())


class Plain(unittest.TestCase):
    def test_a_lot_without_the_correction_mode_keeps_its_two_questions_per_place(self):
        tmp = tempfile.TemporaryDirectory()
        try:
            os.environ["ATLAS_JOURNAL"] = os.path.join(tmp.name, "journal.log")
            T.build_archive(tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))], FRAME)
            hunt = chasse.Hunt(500, "test", "L1", archive=tmp.name, oracle=T.offline_oracle(tmp.name), model_fn=T.FakeModel(burgundian_reader))
            self.assertFalse(hunt.correction)
            self.assertEqual(sorted(q["type"] for q in hunt.s["questions"].values()), ["existence", "territoire"])
            self.assertNotIn("la base", hunt.card_summary("Avignon"))
        finally:
            tmp.cleanup()



def territory_archive(tmp, territories, places=None):
    """An archive whose lot carries territories (REPO-764), its places the given ones (none by default)."""
    zone = correction_archive(tmp, places or [])
    path = os.path.join(zone, "travail", "lots", "L1.json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    data["territories"] = territories
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f)
    return zone


PAZIN = {"territory": "comté de Pazin", "titleId": 2771, "qid": None, "holder": "les Habsbourg",
         "expectedMacroQid": "Q13590051", "expectedMacroPolity": "royaume des Burgondes"}


class Territories(unittest.TestCase):
    """A lot of territories with no town (REPO-764): each asks its link above, and the report lists its chain."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")

    def tearDown(self):
        self.tmp.cleanup()

    def hunt(self):
        return chasse.Hunt(500, "correction", "L1", archive=self.tmp.name, oracle=T.offline_oracle(self.tmp.name),
                           model_fn=T.FakeModel(lambda q, p: {}))

    def resolve(self, hunt, answer):
        """The territory's question resolved with this answer, as the loop leaves it."""
        q = next(q for q in hunt.s["questions"].values() if q["type"] == "lien")
        answer = dict({"id": "R1", "question": q["id"], "oeuvre": "Ein Werk", "work": "werk", "kind": "scholarly",
                       "where": "p. 1", "citation": "Pazin gehörte den Herzögen von Österreich.", "file": "/x.txt",
                       "sujet": "comté de Pazin", "titre": "comté de Pazin", "date_lue": "1400"}, **answer)
        hunt.s["reponses"]["R1"] = answer
        q["reponses"] = ["R1"]
        q["etat"] = "resolue"
        return q

    def test_a_territory_of_the_lot_asks_its_link_above_at_once(self):
        territory_archive(self.tmp.name, [PAZIN])
        hunt = self.hunt()
        qs = list(hunt.s["questions"].values())
        self.assertEqual([(q["type"], q["sujet"], q["attendu"]["qid"]) for q in qs],
                         [("lien", "comté de Pazin", "Q13590051")])
        self.assertEqual([t["titleId"] for t in hunt.s["territoires"].values()], [2771])

    def test_an_open_territory_is_not_in_the_report(self):
        territory_archive(self.tmp.name, [PAZIN])
        report = self.hunt().build_report()
        self.assertEqual([report["territories"], report["towns"], report["districts"]], [[], [], []])
        self.assertEqual(len(report["notFound"]), 1)

    def test_a_read_territory_carries_its_chain_to_the_frame(self):
        territory_archive(self.tmp.name, [PAZIN])
        hunt = self.hunt()
        self.resolve(hunt, {"au_dessus": "ducs d'Autriche", "sommet": "Q13590051"})
        [t] = hunt.build_report()["territories"]
        self.assertEqual([t["territory"], t["titleId"], t["topPolityQid"], t["date"], t["expectedMacroQid"]],
                         ["comté de Pazin", 2771, "Q13590051", "1400", "Q13590051"])
        self.assertEqual([(l["lord"], l["holdsOf"], l["status"]) for l in t["chain"]],
                         [("comté de Pazin", "ducs d'Autriche", "vassal"), ("ducs d'Autriche", None, "sovereign")])
        self.assertEqual(t["chain"][0]["witness"]["quote"], "Pazin gehörte den Herzögen von Österreich.")

    def test_a_link_from_outside_with_no_town_becomes_a_territory_with_its_title(self):
        territory_archive(self.tmp.name, [])
        hunt = self.hunt()
        with open(os.path.join(hunt.dir, "questions-externes.json"), "w", encoding="utf-8") as f:
            json.dump([{"id": "titre-2521", "type": "lien", "sujet": "république de Raguse", "note": "aucun lien"}], f)
        self.assertEqual(hunt.import_external(), 1)
        self.assertEqual([t["titleId"] for t in hunt.s["territoires"].values()], [2521])
        self.assertEqual([q["type"] for q in hunt.s["questions"].values()], ["lien"])

    def test_a_territory_with_no_frame_asks_a_second_work(self):
        # Review QUAL-005: the audit asks two independent works of a territory with no frame — the hunt asks for them.
        territory_archive(self.tmp.name, [])
        hunt = self.hunt()
        hunt.add_territory({"territory": "république de Raguse", "titleId": 2521})
        hunt._questions_from_errors([{"check": "missing_macro_frame", "place": "république de Raguse", "detail": "x"}])
        self.assertEqual(sorted(q["type"] for q in hunt.s["questions"].values()), ["lien", "second_temoin"])

    def test_a_link_already_read_is_confirmed_by_a_second_work_not_asked_as_an_independence(self):
        territory_archive(self.tmp.name, [PAZIN])
        hunt = self.hunt()
        self.resolve(hunt, {"au_dessus": "ducs d'Autriche"})
        hunt._questions_from_errors([{"check": "missing_macro_frame", "place": "comté de Pazin", "detail": "x"}])
        conf = [q for q in hunt.s["questions"].values() if q["type"] == "confirmation"]
        self.assertEqual([(q["cherche_avec"], q["exclure"]) for q in conf], [("ducs d'Autriche", ["werk"])])
        self.assertFalse([q for q in hunt.s["questions"].values() if q["type"] == "second_temoin"])

    def test_a_confirmation_s_witness_is_in_the_report(self):
        territory_archive(self.tmp.name, [PAZIN])
        hunt = self.hunt()
        root = self.resolve(hunt, {"au_dessus": "ducs d'Autriche", "sommet": "Q13590051"})
        hunt._open_confirmation(root, "ducs d'Autriche", {"werk"}, "x")
        conf = next(q for q in hunt.s["questions"].values() if q["type"] == "confirmation")
        hunt.s["reponses"]["R2"] = dict(hunt.s["reponses"]["R1"], id="R2", question=conf["id"], work="anderes", oeuvre="Ein anderes Werk")
        conf["reponses"], conf["etat"] = ["R2"], "resolue"
        [t] = hunt.build_report()["territories"]
        self.assertEqual([w["work"] for w in t["witnesses"]], ["Ein anderes Werk"])

    def test_a_lot_of_towns_alone_has_no_territory(self):
        correction_archive(self.tmp.name, [dict(AVIGNON, base=base(["sans_ligne"]))])
        report = self.hunt().build_report()
        self.assertEqual([report["territories"], len(report["towns"])], [[], 1])

if __name__ == "__main__":
    warnings.simplefilter("ignore", ResourceWarning)
    unittest.main()
