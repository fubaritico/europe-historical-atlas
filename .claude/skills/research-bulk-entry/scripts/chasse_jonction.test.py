"""Tests of chasse.py's climb by territories and of the junction with the list of the territories already researched for the year (REPO-782) — the small archive
of chasse.test.py, the answers laid as the loop leaves them; nothing is called on the network: python3 -I <this file>.

The cases (the ticket's criteria): two lots that pass by the duchy of Brittany in 1400 — its chain researched once,
the second lot joining at the first rung, the junction in its state and journal; two towns of counties of the same
duchy — the junction at the second rung; a territory of a lot already in the list of the territories already researched for the year asks nothing; a reading whose top
is not in the list of the territories already researched for the year goes on climbing from where the list of the territories already researched for the year stops; an answer that names a person without a territory
climbs nothing; a territory's answer carries its suzerain, start, end, nature and the person as a bonus; a trial writes
nothing in the list of the territories already researched for the year.
"""
import importlib.util
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("chasse_test", os.path.join(HERE, "chasse.test.py"))
T = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(T)
import chasse  # noqa: E402
import releve  # noqa: E402

FRANCE = "Q70802"
FRAME = {FRANCE: "royaume de France"}


def town(name):
    return {"qid": None, "name": name, "expectedMacroQid": FRANCE, "expectedMacroTerritory": "royaume de France"}


class Junction(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")
        self.zone = T.build_archive(self.tmp.name, [town("Nantes")], FRAME, lot="L1", year=1400, zone="france")
        self.n = 0

    def tearDown(self):
        self.tmp.cleanup()

    def lot(self, name, places, territories=None):
        with open(os.path.join(self.zone, "travail", "lots", name + ".json"), "w", encoding="utf-8") as f:
            json.dump({"lot": name, "places": places, "territories": territories or []}, f)

    def hunt(self, lot="L1", **kw):
        return chasse.Hunt(1400, "france", lot, archive=self.tmp.name, oracle=T.offline_oracle(self.tmp.name),
                           model_fn=T.FakeModel(lambda q, p: {}), **kw)

    def answer(self, hunt, q, **kw):
        """Resolve a question with one answer, as the reader and the judge leave it, then climb."""
        self.n += 1
        rid = "R%d" % self.n
        a = {"id": rid, "question": q["id"], "oeuvre": "Un ouvrage", "work": "ouvrage", "kind": "scholarly", "where": "p. %d" % self.n,
             "citation": "citation %d" % self.n, "file": "/x.txt", "sujet": "", "sujet_qid": None, "titre": "", "au_dessus": "",
             "sujet_cadre": None, "au_dessus_cadre": None, "statut": "inconnu", "nature": "effective", "debut": None, "fin": None,
             "date_lue": "1400"}
        a.update(kw)
        hunt.s["reponses"][rid] = a
        q["reponses"].append(rid)
        hunt.climb()
        return a

    def question(self, hunt, qtype, subject):
        return next(q for q in hunt.s["questions"].values() if q["type"] == qtype and (q["sujet"] == subject or q["lieu"] == subject))

    def brittany_by_nantes(self):
        hunt = self.hunt()
        self.answer(hunt, self.question(hunt, "detenteur", "Nantes"), titre="duché de Bretagne", sujet="Jean V")
        self.answer(hunt, self.question(hunt, "lien", "duché de Bretagne"), au_dessus="royaume de France", au_dessus_cadre=FRANCE,
                    statut="vassal", nature="homage", debut=1364, sujet="Jean V")
        return hunt

    def test_the_duchy_of_brittany_is_researched_once_for_two_lots(self):
        first = self.brittany_by_nantes()
        rel = releve.lire(self.tmp.name, 1400)
        period = rel["territoires"]["duche de bretagne"]["periods"][0]
        self.assertEqual((period["answersTo"], period["suzerain"], period["nature"], period["start"]), ("suzerain", "royaume de France", "homage", 1364))
        self.assertEqual(period["persons"], [{"name": "Jean V", "qid": None, "from": None}])
        self.assertEqual(period["lot"], "L1")
        self.assertEqual(first.s.get("jonctions", []), [])
        self.lot("L2", [town("Rennes")])
        second = self.hunt("L2")
        a = self.answer(second, self.question(second, "detenteur", "Rennes"), titre="duché de Bretagne", sujet="Jean V")
        self.assertEqual([q for q in second.s["questions"].values() if q["type"] == "lien"], [])
        self.assertEqual(a["sommet"], FRANCE)
        self.assertEqual(second.s["jonctions"][0]["territoire"], "duché de Bretagne")
        self.assertEqual(second.s["jonctions"][0]["crans"], 2)
        self.assertIn("Jonction : Rennes", open(os.path.join(second.dir, "journal.md"), encoding="utf-8").read())
        report = second.build_report()
        chain = report["districts"][0]["chain"]
        self.assertEqual([(l["lord"], l["holdsOf"], l["status"]) for l in chain],
                         [("duché de Bretagne", "royaume de France", "vassal"), ("royaume de France", None, "sovereign")])
        self.assertTrue(all(l["fromReleve"] for l in chain))
        self.assertEqual(chain[0]["witness"]["where"], "p. 2")  # the witness the first lot read
        self.assertEqual(report["districts"][0]["topTerritoryQid"], FRANCE)

    def test_two_counties_of_one_duchy_join_at_the_second_rung(self):
        self.lot("L1", [town("Clamecy")])
        hunt = self.hunt()
        self.answer(hunt, self.question(hunt, "detenteur", "Clamecy"), titre="comté de Nevers")
        self.answer(hunt, self.question(hunt, "lien", "comté de Nevers"), au_dessus="duché de Bourgogne", statut="vassal", debut=1384)
        self.answer(hunt, self.question(hunt, "lien", "duché de Bourgogne"), au_dessus="royaume de France", au_dessus_cadre=FRANCE,
                    statut="vassal", debut=1363, sujet="Philippe le Hardi")
        # a town of the same county: the junction at the first rung
        self.lot("L2", [town("Nevers")])
        same = self.hunt("L2")
        self.answer(same, self.question(same, "detenteur", "Nevers"), titre="comté de Nevers")
        self.assertEqual(same.s["jonctions"][0]["territoire"], "comté de Nevers")
        self.assertEqual(same.s["jonctions"][0]["crans"], 3)
        # a town of another county of the same duchy: its county asked, the junction at the second rung
        self.lot("L3", [town("Mâcon")])
        other = self.hunt("L3")
        self.answer(other, self.question(other, "detenteur", "Mâcon"), titre="comté de Mâcon")
        self.answer(other, self.question(other, "lien", "comté de Mâcon"), au_dessus="duché de Bourgogne", statut="vassal")
        self.assertEqual(other.s["jonctions"][0]["territoire"], "duché de Bourgogne")
        self.assertEqual([q["sujet"] for q in other.s["questions"].values() if q["type"] == "lien"], ["comté de Mâcon"])
        chain = other.build_report()["districts"][0]["chain"]
        self.assertEqual([(l["lord"], l["holdsOf"]) for l in chain],
                         [("comté de Mâcon", "duché de Bourgogne"), ("duché de Bourgogne", "royaume de France"), ("royaume de France", None)])
        self.assertNotIn("fromReleve", chain[0])
        self.assertTrue(chain[1]["fromReleve"])

    def test_a_territory_of_the_lot_already_established_asks_nothing(self):
        self.brittany_by_nantes()
        self.lot("L2", [], territories=[{"territory": "duché de Bretagne"}])
        hunt = self.hunt("L2")
        self.assertEqual(hunt.open_questions(), [])
        terr = hunt.territories_of_report()
        self.assertEqual(terr[0]["topTerritoryQid"], FRANCE)
        self.assertEqual([l["lord"] for l in terr[0]["chain"]], ["duché de Bretagne", "royaume de France"])

    def test_the_climb_goes_on_where_the_releve_stops(self):
        with releve.verrou(self.tmp.name, 1400) as rel:
            releve.ajoute(rel, "seigneurie de Donzy", releve.periode("suzerain", "effective", 1390, suzerain="comté d'Auxerre"))
        self.lot("L1", [town("Donzy")])
        hunt = self.hunt()
        self.answer(hunt, self.question(hunt, "detenteur", "Donzy"), titre="seigneurie de Donzy")
        q = self.question(hunt, "lien", "comté d'Auxerre")
        self.assertEqual(q["niveau"], 2)
        self.answer(hunt, q, au_dessus="royaume de France", au_dessus_cadre=FRANCE, statut="vassal")
        chain = hunt.build_report()["districts"][0]["chain"]
        self.assertEqual([(l["lord"], l["holdsOf"], l["status"]) for l in chain],
                         [("seigneurie de Donzy", "comté d'Auxerre", "vassal"), ("comté d'Auxerre", "royaume de France", "vassal"),
                          ("royaume de France", None, "sovereign")])

    def test_a_territory_of_the_lot_follows_the_climb_beyond_the_releve(self):
        with releve.verrou(self.tmp.name, 1400) as rel:
            releve.ajoute(rel, "seigneurie de Donzy", releve.periode("suzerain", "effective", 1390, suzerain="comté d'Auxerre",
                                                                    witnesses=[{"work": "w", "kind": "scholarly", "where": "p. 9", "quote": "q", "file": "/x.txt"}]))
        self.lot("L2", [], territories=[{"territory": "seigneurie de Donzy"}])
        hunt = self.hunt("L2")
        q = self.question(hunt, "lien", "comté d'Auxerre")
        self.answer(hunt, q, au_dessus="royaume de France", au_dessus_cadre=FRANCE, statut="vassal")
        (terr,) = hunt.territories_of_report()
        self.assertEqual([(l["lord"], l["holdsOf"], l["status"]) for l in terr["chain"]],
                         [("seigneurie de Donzy", "comté d'Auxerre", "vassal"), ("comté d'Auxerre", "royaume de France", "vassal"),
                          ("royaume de France", None, "sovereign")])
        self.assertEqual(terr["topTerritoryQid"], FRANCE)
        self.assertEqual(terr["chain"][0]["witness"]["where"], "p. 9")

    def test_a_divided_junction_is_said(self):
        with releve.verrou(self.tmp.name, 1400) as rel:
            releve.ajoute(rel, "royaume d'Arles", releve.periode("suzerain", "effective", 1378, suzerain="Saint-Empire"))
            releve.ajoute(rel, "royaume d'Arles", releve.periode("suzerain", "effective", 1378, suzerain="royaume de France"))
        self.lot("L1", [town("Arles")])
        hunt = self.hunt()
        q = self.question(hunt, "detenteur", "Arles")
        self.answer(hunt, q, titre="royaume d'Arles")
        self.assertIn("2 lectures au-dessus de royaume d'Arles", q["note"])
        self.assertIn("Jonction divisée", open(os.path.join(hunt.dir, "journal.md"), encoding="utf-8").read())
        chain = hunt.build_report()["districts"][0]["chain"]
        self.assertEqual(chain[0]["lectures"], 2)

    def test_a_malformed_answer_is_read_without_its_bad_fields(self):
        hunt = self.hunt()
        qid = hunt.add_question("lien", "comté d'Urgell", level=1)
        passage = next(p for p in map(hunt.oracle.get, range(1, 200)) if p and "Lo comtat" in p.text)
        c = hunt._candidate({"question": qid, "passage": passage.id, "citation": "Lo comtat d'Urgell en 1100 era tengut per Ermengol V",
                             "territoire": ["comté"], "au_dessus": 12}, {passage.id: passage})
        self.assertEqual((c["titre"], c["au_dessus"]), ("comté d'Urgell", ""))
        self.assertIn("Réponse mal formée", open(os.path.join(hunt.dir, "journal.md"), encoding="utf-8").read())

    def test_a_reading_with_nothing_above_writes_nothing_and_says_so(self):
        hunt = self.hunt()
        self.answer(hunt, self.question(hunt, "detenteur", "Nantes"), titre="duché de Bretagne")
        self.answer(hunt, self.question(hunt, "lien", "duché de Bretagne"), titre="duché de Bretagne", au_dessus="royaume de France",
                    au_dessus_cadre=FRANCE, statut="souverain")
        journal = open(os.path.join(hunt.dir, "journal.md"), encoding="utf-8").read()
        self.assertIn("dit souverain et sous royaume de France à la fois", journal)
        self.assertEqual(releve.lire(self.tmp.name, 1400)["territoires"]["duche de bretagne"]["periods"][0]["answersTo"], "suzerain")

    def test_a_person_without_a_territory_climbs_nothing(self):
        hunt = self.hunt()
        q = self.question(hunt, "detenteur", "Nantes")
        self.answer(hunt, q, sujet="Jean V")
        self.assertEqual(q["etat"], "ouverte")
        self.assertIn("sans territoire", q["note"])
        self.assertEqual([x for x in hunt.s["questions"].values() if x["type"] == "lien"], [])
        self.assertEqual(releve.lire(self.tmp.name, 1400)["territoires"], {})

    def test_a_nature_not_said_is_written_de_fait_and_marked(self):
        hunt = self.hunt()
        self.answer(hunt, self.question(hunt, "detenteur", "Nantes"), titre="duché de Bretagne")
        self.answer(hunt, self.question(hunt, "lien", "duché de Bretagne"), au_dessus="royaume de France", au_dessus_cadre=FRANCE,
                    statut="vassal", nature_dite=False)
        p = releve.lire(self.tmp.name, 1400)["territoires"]["duche de bretagne"]["periods"][0]
        self.assertEqual((p["nature"], p["natureNotSaid"]), ("effective", True))
        self.assertIn("nature non dite", open(os.path.join(hunt.dir, "journal.md"), encoding="utf-8").read())
        with releve.verrou(self.tmp.name, 1400) as rel:
            releve.ajoute(rel, "duché de Bretagne", releve.periode("suzerain", "effective", None, suzerain="royaume de France", read_at=1400))
        p = releve.lire(self.tmp.name, 1400)["territoires"]["duche de bretagne"]["periods"][0]
        self.assertFalse(p["natureNotSaid"], "a second work that says it lifts the mark")

    def test_a_sovereign_territory_and_an_end_read(self):
        hunt = self.hunt()
        self.answer(hunt, self.question(hunt, "detenteur", "Nantes"), titre="duché de Bretagne")
        self.answer(hunt, self.question(hunt, "lien", "duché de Bretagne"), statut="souverain", debut=1365, fin=1491, sujet="Jean V")
        p = releve.lire(self.tmp.name, 1400)["territoires"]["duche de bretagne"]["periods"][0]
        self.assertEqual((p["answersTo"], p["start"], p["end"]), ("sovereign", 1365, 1491))

    def test_a_trial_writes_nothing(self):
        hunt = self.hunt(dry=True)
        self.answer(hunt, self.question(hunt, "detenteur", "Nantes"), titre="duché de Bretagne")
        self.answer(hunt, self.question(hunt, "lien", "duché de Bretagne"), statut="souverain")
        self.assertFalse(os.path.exists(releve.chemin(self.tmp.name, 1400)))


class Reader(unittest.TestCase):
    def test_the_reader_s_answer_carries_the_period(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        os.environ["ATLAS_JOURNAL"] = os.path.join(tmp.name, "journal.log")
        T.build_archive(tmp.name, [town("Balaguer")], FRAME, year=1400, zone="france")
        hunt = chasse.Hunt(1400, "france", "L1", archive=tmp.name, oracle=T.offline_oracle(tmp.name), model_fn=T.FakeModel(lambda q, p: {}))
        self.assertIn("Sous l'autorité de quel territoire", hunt.question_text("detenteur", "Balaguer"))
        self.assertIn("depuis quand, jusqu'à quand, de fait ou par hommage", hunt.question_text("lien", "comté d'Urgell"))
        qid = hunt.add_question("lien", "comté d'Urgell", level=1)
        passage = next(p for p in map(hunt.oracle.get, range(1, 200)) if p and "Lo comtat" in p.text)
        c = hunt._candidate({"question": qid, "passage": passage.id, "citation": "Lo comtat d'Urgell en 1100 era tengut per Ermengol V",
                             "au_dessus": "royaume d'Aragon", "nature": "hommage", "debut": "1068", "fin": None, "sujet": "Ermengol V",
                             "statut": "vassal"}, {passage.id: passage})
        # a territory's answer: its suzerain, its start, its end (unknown allowed), its nature, the person as a bonus
        self.assertEqual((c["titre"], c["au_dessus"], c["debut"], c["fin"], c["nature"], c["sujet"]),
                         ("comté d'Urgell", "royaume d'Aragon", 1068, None, "homage", "Ermengol V"))
        c = hunt._candidate({"question": qid, "passage": passage.id, "citation": "Lo comtat d'Urgell en 1100 era tengut per Ermengol V",
                             "au_dessus": "royaume d'Aragon"}, {passage.id: passage})
        self.assertEqual((c["nature"], c["nature_dite"]), ("effective", False), "not said: de fait, marked")


if __name__ == "__main__":
    unittest.main()
