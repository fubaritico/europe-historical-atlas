"""Tests of what chasse.py holds against what (the dev, 2026-12-22: « c'est basé sur les territoires » ; « une personne
compte, mais elle renforce, c'est tout ») and of the existence it no longer asks when the base attests it — the small
archive of chasse.test.py, the answers laid as the judge leaves them, nothing on the network: python3 -I <this file>.
"""
import importlib.util
import os
import sqlite3
import sys
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("chasse_jonction_test", os.path.join(HERE, "chasse_jonction.test.py"))
J = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(J)
import chasse  # noqa: E402


class Against(J.Junction):
    """Two readings of Nantes in 1400, laid one after the other."""

    def two(self, first, second):
        hunt = self.hunt()
        q = self.question(hunt, "detenteur", "Nantes")
        self.answer(hunt, q, **first)
        hunt._contradiction(q, self.answer(hunt, q, **second))
        return hunt

    def asked(self, hunt):
        return [q["texte"] for q in hunt.s["questions"].values() if q["type"] == "conflit"]

    def test_two_persons_of_one_territory_contradict_nothing(self):
        hunt = self.two({"titre": "duché de Bretagne", "sujet": "Jean V"}, {"titre": "duché de Bretagne", "sujet": "Olivier de Clisson"})
        self.assertEqual((hunt.s["contradictions"], self.asked(hunt)), ([], []))

    def test_a_person_without_a_territory_contradicts_nothing(self):
        self.assertEqual(self.two({"titre": "duché de Bretagne", "sujet": "Jean V"}, {"sujet": "le roi"}).s["contradictions"], [])

    def test_two_territories_the_same_year_are_asked_by_territory(self):
        hunt = self.two({"titre": "duché de Bretagne", "sujet": "Jean V"}, {"titre": "comté d'Anjou", "sujet": "Louis"})
        self.assertEqual(len(hunt.s["contradictions"]), 1)
        self.assertEqual(self.asked(hunt), ["Sous l'autorité de quel territoire Nantes était-il la plus longue partie de 1400 ? (deux lectures nomment deux territoires)"])

    def test_the_same_person_strengthens_two_names_of_the_territory(self):
        self.assertEqual(self.two({"titre": "duché de Bretagne", "sujet": "Jean V"}, {"titre": "pays nantais", "sujet": "Jean V"}).s["contradictions"], [])

    def test_a_territory_above_the_other_is_the_same_chain(self):
        hunt = self.two({"titre": "duché de Bretagne", "au_dessus": "royaume de France"}, {"titre": "royaume de France"})
        self.assertEqual(hunt.s["contradictions"], [])

    def test_a_territory_above_by_the_chain_already_established_is_no_contradiction(self):
        self.brittany_by_nantes()
        hunt = self.hunt()
        self.assertTrue(hunt._agree({"titre": "duché de Bretagne", "sujet": "x"}, {"titre": "royaume de France", "sujet": "y"}, "titre"))

    def test_a_reading_of_another_time_contradicts_nothing(self):
        hunt = self.two({"titre": "duché de Bretagne"}, {"titre": "comté d'Anjou", "remarques_du_juge": ["date_mismatch : 1067"]})
        self.assertEqual(hunt.s["contradictions"], [])


class Best(J.Junction):
    """The answer the chain follows is the best one, never the first read."""

    def laid(self, *answers):
        """Lay several answers of one round, then climb once, as a round does."""
        hunt = self.hunt()
        q = self.question(hunt, "detenteur", "Nantes")
        with mock.patch.object(hunt, "climb"):
            for a in answers:
                self.answer(hunt, q, **a)
        hunt.climb()
        return hunt, q

    def test_a_person_read_first_does_not_keep_the_question_open(self):
        hunt, q = self.laid({"sujet": "le roi"}, {"titre": "duché de Bretagne"})
        self.assertEqual(q["etat"], "resolue")
        self.assertTrue(self.question(hunt, "lien", "duché de Bretagne"))

    def test_a_person_alone_still_leaves_it_open(self):
        self.assertEqual(self.laid({"sujet": "le roi"})[1]["etat"], "ouverte")

    def test_the_reading_closest_to_the_year_is_followed(self):
        hunt, q = self.laid({"titre": "comté de Nantes", "date_lue": "1067"}, {"titre": "pays nantais", "date_lue": None},
                            {"titre": "duché de Bretagne", "date_lue": "1395-1402"})
        self.assertEqual([a["titre"] for a in hunt._answers(q)], ["duché de Bretagne", "pays nantais", "comté de Nantes"])

    def test_the_nearest_territory_comes_before_the_kingdom_at_the_top(self):
        hunt, q = self.laid({"titre": "royaume de France", "date_lue": "1400"}, {"titre": "duché de Bretagne", "date_lue": "1420"})
        self.assertEqual(hunt._answers(q)[0]["titre"], "duché de Bretagne")

    def test_the_reader_is_told_where_the_place_is(self):
        self.lot("L3", [dict(J.town("Tournay"), lon=0.25, lat=43.18), dict(J.town("Plaisance"), lon=0.05, lat=43.61), dict(J.town("Albi"), lon=2.15, lat=43.93),
                        dict(J.town("Auch"), lon=0.59, lat=43.65)])
        hunt = self.hunt("L3")
        self.assertEqual(hunt._where("Tournay"), "latitude 43.18, longitude 0.25 ; près de Plaisance et de Auch")
        self.assertEqual(self.hunt()._where("Nantes"), "")

    def test_a_reading_of_another_time_comes_after(self):
        hunt, q = self.laid({"titre": "comté d'Anjou", "remarques_du_juge": ["date_mismatch : 1390"], "date_lue": "1390"},
                            {"titre": "duché de Bretagne", "date_lue": "1350"})
        self.assertEqual(hunt._answers(q)[0]["titre"], "duché de Bretagne")


class Clue(Best):
    """A sentence of another time is a clue, never a proof (Lyon under the Empire, 2026-12-22)."""

    def test_a_reading_two_centuries_away_leaves_the_question_open(self):
        hunt, q = self.laid({"titre": "comté de Nantes", "date_lue": "1204"})
        self.assertEqual(q["etat"], "ouverte")
        self.assertFalse([x for x in hunt.s["questions"].values() if x["type"] == "lien"])
        town = hunt.build_report()["towns"][0]
        self.assertEqual((town["districtRef"], [c["territory"] for c in town["clues"]]), (None, ["comté de Nantes"]))

    def test_a_reading_within_fifty_years_closes_it_and_alone_is_its_witness(self):
        hunt, q = self.laid({"titre": "comté de Nantes", "date_lue": "1204"}, {"titre": "duché de Bretagne", "date_lue": "1350"})
        self.assertEqual(q["etat"], "resolue")
        town = hunt.build_report()["towns"][0]
        self.assertEqual((town["districtRef"], len(town["witnesses"])), ("duché de Bretagne", 1))

    def test_an_undated_reading_still_closes_it(self):
        self.assertEqual(self.laid({"titre": "duché de Bretagne"})[1]["etat"], "resolue")

    def test_a_bond_that_spans_the_year_is_a_proof(self):
        self.assertEqual(self.laid({"titre": "duché de Bretagne", "date_lue": "1297", "debut": 1297, "fin": 1532})[1]["etat"], "resolue")

    def test_a_hunt_taken_up_opens_again_what_clues_had_closed(self):
        hunt, q = self.laid({"titre": "comté de Nantes", "date_lue": "1204"})
        q["etat"] = "resolue"
        self.assertEqual((hunt.reopen_clues(), q["etat"]), (1, "ouverte"))


class Existence(J.Junction):
    def base(self, quotation, source=1):
        path = os.path.join(self.tmp.name, "cms.db")
        db = sqlite3.connect(path)
        db.executescript("create table place_periods (id integer primary key, date_start_year integer, deleted_at text);"
                         "create table place_periods_testimonies (_parent_id integer, source_id integer, quotation text);"
                         "insert into place_periods values (7, 1400, null);")
        db.execute("insert into place_periods_testimonies values (7, ?, ?)", (source, quotation))
        db.commit()
        db.close()
        return mock.patch.object(chasse, "CMS_DB", path)

    def types(self):
        self.lot("L2", [dict(J.town("Nantes"), sheet=7)])
        self.s = self.hunt("L2")
        return sorted(q["type"] for q in self.s.s["questions"].values())

    def test_a_place_the_base_attests_is_not_asked_whether_it_existed(self):
        with self.base("Nantes, ville du duc"):
            self.assertEqual(self.types(), ["detenteur"])
        self.assertEqual(self.s.build_report()["towns"][0]["existedAtYear"], "existed")

    def test_a_source_required_attests_nothing(self):
        with self.base("Source requise"):
            self.assertEqual(self.types(), ["detenteur", "existence"])

    def test_a_lot_that_names_no_sheet_asks_as_before(self):
        with mock.patch.object(chasse, "CMS_DB", "/nowhere"):
            self.assertEqual(sorted(q["type"] for q in self.hunt().s["questions"].values()), ["detenteur", "existence"])


del J.Junction  # its own tests run in its own file
if __name__ == "__main__":
    unittest.main()
