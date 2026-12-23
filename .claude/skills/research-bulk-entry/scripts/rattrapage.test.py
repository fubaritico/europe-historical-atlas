"""Tests of rattrapage.py on the territories (REPO-783) — a zone in a temporary folder, a small base, Wikidata never
read (its answer given): python3 -I <this file>.

The cases: a place with no holder read is put under the territory of its zone of influence, marked « source requise »,
no title written; a district's territory found by its QID, else created from the report; the person in bonus only
when the base knows it; read_places of influence.py climbs a sheet's territory by its periods to a sovereign.
"""
import json
import os
import sqlite3
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import influence  # noqa: E402
import rattrapage as R  # noqa: E402

SCHEMA = """
create table territories (id integer primary key, name text, wikidata text, deleted_at text);
create table territories_other_names (_parent_id int, language text, form text);
create table places_other_names (_parent_id int, language text, form text);
create table people (id integer primary key, name text, wikidata text, deleted_at text);
create table places (id integer primary key, name text, wikidata text, location text, deleted_at text);
create table sources (id integer primary key, title text, url text, deleted_at text);
create table place_periods (id integer primary key, place_id int, date_start_year int, under_authority_of_id int, deleted_at text);
create table place_periods_testimonies (_parent_id int, _order int, source_id int, "where" text, quotation text, holder_qid text, by_district int);
create table authority_elements (id integer primary key, territory_id int, answers_to text, suzerain_id int, nature text,
  date_start_year numeric, date_end_year numeric, created_at text, updated_at text, deleted_at text);
create table authority_elements_lines (_parent_id int, source_id int, quotation text);
create table authority_elements_persons (_parent_id int, person_id int);
insert into territories values (1, 'royaume de Portugal', 'Q45670', NULL), (2, 'évêché de Porto', 'Q672839', NULL);
insert into people values (1, 'Jean Ier', 'Q312', NULL);
insert into places values (1, 'Porto', 'Q36433', '{"type":"Point","coordinates":[-8.61,41.15]}', NULL);
insert into place_periods values (10, 1, 1400, 2, NULL);
insert into place_periods_testimonies values (10, 0, 7, 'p. 3', 'Porto relevait de son évêque.', 'Q672839', 0);
insert into authority_elements values (1, 1, 'sovereign', NULL, 'effective', 1139, NULL, '', '', NULL),
  (2, 2, 'suzerain', 1, 'effective', 1120, NULL, '', '', NULL);
"""


class Catchup(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.makedirs(os.path.join(self.tmp.name, "workspaces/find-sources/1400/z/travail"))
        self.root = R.ROOT
        R.ROOT = self.tmp.name
        self.db = sqlite3.connect(":memory:")
        self.db.executescript(SCHEMA)
        self.zone = R.Zone(1400, "z", self.db)
        self.zone.wikidata = lambda q: {"fr": "Vila Nova", "en": "Vila Nova"}

    def tearDown(self):
        R.ROOT = self.root
        self.tmp.cleanup()

    def test_read_places_climb_a_sheet_s_territory_to_its_sovereign(self):
        (p,) = influence.read_places(self.db, 1400)
        self.assertEqual((p["name"], p["territory"], p["n1"], p["country"]), ("Porto", 2, 2, 1))

    def test_a_place_without_a_holder_is_put_under_its_zone_of_influence(self):
        read = influence.read_places(self.db, 1400)
        self.assertIsNone(self.zone.build({"town": {"name": "Vila Nova", "lon": -8.6, "lat": 41.13}, "qid": "Q999"}, read,
                                          {"country": 50, "n1": 10}))
        sheet = next(o for o in self.zone.ops if o["collection"] == "place-periods")["data"]
        self.assertEqual((sheet["underAuthorityOf"], sheet["holderName"]), (2, "évêché de Porto"))
        self.assertNotIn("holderTitle", sheet)
        self.assertTrue(sheet["testimonies"][0]["where"].startswith("source requise — déduit de la zone d’influence de Porto"))
        self.assertFalse([o for o in self.zone.ops if o["collection"] in ("titles", "hierarchy-links")])

    def test_a_district_s_territory_found_or_created_the_person_a_bonus(self):
        self.assertEqual(self.zone.territory_of_district({"territoryQid": "Q672839"}, None), 2)
        made = self.zone.territory_of_district({"territory": "comté de Barcelos", "territoryKind": "county"}, None)
        self.assertEqual(made, {"$ref": "t-comté-de-barcelos"})
        self.assertEqual(self.zone.ops[-1]["data"]["kind"], "county")
        self.assertIsNone(self.zone.territory_of_district({}, None))
        # its own QID unknown to the base, the holder's known: under the holder's territory, said in the notes
        self.assertEqual(self.zone.territory_of_district({"territoryQid": "Q1", "territory": "comté inconnu"}, "Q45670"), 1)
        self.assertIn("territoire du district absent de la base", self.zone.notes[-1][0])
        self.assertEqual(self.zone.person_found("Q312", None), 1)
        self.assertIsNone(self.zone.person_found(None, "Inconnu"))


if __name__ == "__main__":
    unittest.main()
