"""Tests of saisie_periodes.py — a small base in memory and a list of the territories already researched built in the test: python3 -I <this file>.

The cases: Nantes and Rennes under the duchy of Brittany, the kingdom of France first, then the duchy, then the two
sheets; a territory of the base found by its QID, then by its one name; a territory the base lacks created when its name
says its kind, else listed; a start not read entered « vers » at the year read; a person the base lacks left out; what
the base already holds said (confirmer, another reading); a base not migrated; a town without a territory or a sheet.
"""
import os
import sqlite3
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import releve as R  # noqa: E402
import saisie_periodes as S  # noqa: E402

SCHEMA = """
create table territories (id integer primary key, name text, wikidata text, deleted_at text);
create table territories_other_names (_parent_id int, language text, form text);
create table places_other_names (_parent_id int, language text, form text);
create table places (id integer primary key, name text, deleted_at text);
create table people (id integer primary key, name text, wikidata text);
create table sources (id integer primary key, meta_path text, deleted_at text);
create table authority_elements (id integer primary key, territory_id int, answers_to text, suzerain_id int, nature text,
  date_start_year numeric, date_end_year numeric, deleted_at text);
"""


def base(periods=True):
    db = sqlite3.connect(":memory:")
    db.executescript(SCHEMA if periods else SCHEMA.split("create table authority_elements")[0])
    db.executemany("insert into territories values (?,?,?,NULL)", [(1, "royaume de France", "Q70802"), (2, "duché de Bretagne", None),
                                                                    (3, "Calvi", None), (4, "Calvi", None)])
    db.execute("insert into people values (1, 'Jean V', 'Q312')")
    if periods:
        db.execute("insert into authority_elements values (1, 1, 'sovereign', NULL, 'effective', 987, NULL, NULL)")
    return S.Base(db)


def brittany():
    rel = R.vide(1400)
    w = {"work": "Un livre", "kind": "scholarly", "where": "p. 3", "quote": "q", "file": "/x.txt"}
    R.ajoute(rel, "duché de Bretagne", R.periode("suzerain", "homage", 1364, suzerain="royaume de France", witnesses=[w],
                                                 persons=[{"name": "Jean V", "qid": "Q312", "from": None}], lot="L1"))
    R.ajoute(rel, "royaume de France", R.periode("sovereign", "effective", 987, lot="L1"), qid="Q70802")
    return rel


class Entry(unittest.TestCase):
    def test_the_sovereign_first_then_its_vassal_then_the_sheets(self):
        e = S.operations(base(), brittany(), 1400, [{"sheet": 10, "name": "Nantes", "territory": "duché de Bretagne", "person": "Jean V", "personQid": "Q312"},
                                                   {"sheet": 11, "name": "Rennes", "territory": "duché de Bretagne"}])
        all_ops = e.batch()["operations"]
        self.assertEqual([o["collection"] for o in all_ops[:1]], ["sources"], "the source of its line first")
        ops = all_ops[1:]
        self.assertEqual([(o["collection"], o["data"].get("territory"), o["data"].get("answersTo")) for o in ops[:2]],
                         [("authority-elements", 1, "sovereign"), ("authority-elements", 2, "suzerain")])
        duchy = ops[1]["data"]
        self.assertEqual((duchy["suzerain"], duchy["nature"], duchy["date"], duchy["persons"]),
                         (1, "homage", {"start": {"year": 1364}}, [{"person": 1}]))
        self.assertEqual(ops[2], {"op": "update", "collection": "place-periods", "id": 10, "data": {"underAuthorityOf": 2, "holderPerson": 1}})
        self.assertEqual(ops[3]["data"], {"underAuthorityOf": 2})
        records = {r["territory"]: r for r in e.records if r["kind"] == "élément"}
        self.assertEqual(records["royaume de France"]["action"], "confirmer", "the base already holds it")
        self.assertEqual(records["duché de Bretagne"]["action"], "créer")
        self.assertEqual(records["duché de Bretagne"]["lines"][0]["where"], "p. 3", "its witnesses beside the operation")

    def test_a_period_carries_its_lines_its_source_found_or_created(self):
        b = base()
        b.db.execute("insert into sources values (5, '/livres/a/texte.txt', NULL)")
        rel = R.vide(1400)
        ws = [{"work": "A", "kind": "scholarly", "where": "p. 1", "quote": "qa", "file": "/livres/a/texte.txt"},
              {"work": "Un livre neuf", "kind": "primary", "where": "", "quote": "qb", "file": "/livres/b/texte.txt"},
              {"work": "Wikipédia", "kind": "encyclopaedia", "where": "", "quote": "qc", "file": "/w.txt"},
              {"work": "B bis", "kind": "scholarly", "where": "p. 9", "quote": "qd", "file": "/livres/b/texte.txt"}]
        R.ajoute(rel, "duché de Bretagne", R.periode("sovereign", "effective", 1365, witnesses=ws))
        ops = S.operations(b, rel, 1400, [{"sheet": None, "name": "Nantes", "territory": "duché de Bretagne"}]).batch()["operations"]
        self.assertEqual(ops[0], {"op": "create", "collection": "sources", "ref": "s-un-livre-neuf",
                                  "data": {"title": "Un livre neuf", "kind": "primary", "citation": "Un livre neuf", "meta": {"path": "/livres/b/texte.txt"}}})
        self.assertEqual(len([o for o in ops if o["collection"] == "sources"]), 1, "one source a file")
        self.assertEqual(ops[1]["data"]["lines"], [{"source": 5, "quotation": "qa", "where": "p. 1"}, {"source": {"$ref": "s-un-livre-neuf"}, "quotation": "qb"},
                                                   {"source": {"$ref": "s-un-livre-neuf"}, "quotation": "qd", "where": "p. 9"}])

    def test_a_territory_the_base_lacks_is_created_when_its_name_says_its_kind(self):
        rel = R.vide(1400)
        R.ajoute(rel, "comté de Penthièvre", R.periode("suzerain", "effective", 1380, suzerain="duché de Bretagne"))
        R.ajoute(rel, "Pays de Retz", R.periode("suzerain", "effective", 1380, suzerain="duché de Bretagne"))
        e = S.operations(base(), rel, 1400, [{"sheet": 12, "name": "Lamballe", "territory": "comté de Penthièvre"},
                                            {"sheet": 13, "name": "Machecoul", "territory": "Pays de Retz"}])
        ops = e.batch()["operations"]
        self.assertEqual(ops[0], {"op": "create", "collection": "territories", "ref": "t-comte-de-penthievre",
                                  "data": {"name": "comté de Penthièvre", "kind": "county",
                                           "otherNames": [{"language": "en", "form": "County of Penthièvre"}]}})
        period = next(o for o in ops if o["collection"] == "authority-elements")
        self.assertEqual(period["data"]["territory"], {"$ref": "t-comte-de-penthievre"})
        self.assertEqual(e.unknown_territories, ["Pays de Retz"])
        self.assertIn("territoire à créer", [r["action"] for r in e.records if r.get("town") == "Machecoul"])

    def test_a_date_of_wikidata_and_a_territory_s_existence_enter_with_the_item_as_source(self):
        rel = R.vide(1400)
        w = {"work": "Wikidata, Q157070", "kind": "crowd-database", "wikidata": "Q157070", "where": "P17 Q70802, P580 864, P582 1529",
             "quote": "comté de Flandre (Q157070) P17 royaume de France (Q70802) : début 864, fin 1529", "file": "https://www.wikidata.org/wiki/Q157070"}
        R.ajoute(rel, "comté de Flandre", R.periode("suzerain", "effective", 864, end=1529, suzerain="royaume de France", witnesses=[w]))
        R.existe(rel, "comté de Flandre", 866, 1797, qid="Q157070")
        ops = S.operations(base(), rel, 1400, [{"sheet": 20, "name": "Gand", "territory": "comté de Flandre"}]).batch()["operations"]
        territory = next(o for o in ops if o["collection"] == "territories")
        self.assertEqual((territory["data"]["existsFrom"], territory["data"]["existsTo"], territory["data"]["wikidata"]),
                         ({"year": 866}, {"year": 1797}, "Q157070"))
        source = next(o for o in ops if o["collection"] == "sources")
        self.assertEqual((source["data"]["kind"], source["data"]["url"]), ("crowd-database", "https://www.wikidata.org/wiki/Q157070"))
        element = next(o for o in ops if o["collection"] == "authority-elements")
        self.assertEqual(element["data"]["date"], {"start": {"year": 864}, "end": {"year": 1529}})
        self.assertEqual(element["data"]["lines"][0]["where"], "P17 Q70802, P580 864, P582 1529")

    def test_a_start_not_read_is_entered_circa_at_the_year_read(self):
        rel = R.vide(1400)
        R.ajoute(rel, "duché de Bretagne", R.periode("sovereign", "effective", None, read_at=1400, nature_said=False))
        e = S.operations(base(), rel, 1400, [{"sheet": 10, "name": "Nantes", "territory": "duché de Bretagne", "person": "Inconnu"}])
        period = e.batch()["operations"][0]["data"]
        self.assertEqual(period["date"], {"start": {"year": 1400, "circa": True}})
        rec = next(r for r in e.records if r.get("territory") == "duché de Bretagne" and r["kind"] == "élément")
        self.assertIn("début non trouvé par la recherche : entré à l'année de la lecture, « vers »", rec["remarks"])
        self.assertIn("nature non dite par la lecture : « de fait »", rec["remarks"])
        town = next(r for r in e.records if r.get("town") == "Nantes")
        self.assertIn("personne absente de la base, laissée (le bonus)", town["remarks"])
        self.assertNotIn("holderPerson", e.batch()["operations"][-1]["data"])

    def test_another_reading_in_the_base_is_said(self):
        b = base()
        b.db.execute("insert into authority_elements values (2, 2, 'sovereign', NULL, 'homage', 1365, NULL, NULL)")
        e = S.operations(b, brittany(), 1400, [{"sheet": 10, "name": "Nantes", "territory": "duché de Bretagne"}])
        self.assertEqual(next(r for r in e.records if r.get("territory") == "duché de Bretagne")["action"], "créer (autre lecture en base)")

    def test_a_lot_of_territories_enters_their_chains_and_every_ref_is_unique(self):
        rel = brittany()
        R.ajoute(rel, "duché de Bretagne", R.periode("suzerain", "effective", 1364, suzerain="royaume de France"))
        e = S.operations(base(), rel, 1400, [], ["duché de Bretagne"])
        ops = e.batch()["operations"]
        refs = [o["ref"] for o in ops]
        self.assertEqual(len(refs), len(set(refs)))
        self.assertIn("p-duche-de-bretagne-royaume-de-france-effective-1364", refs, "the nature is in the name")
        self.assertNotIn("p-duche-de-bretagne-royaume-de-france-homage-1364", refs, "the homage yields to the effective period in force")
        self.assertEqual(e._ref("t-x"), "t-x")
        self.assertEqual(e._ref("t-x"), "t-x-2")
        self.assertIn("## Les éléments « sous l'autorité de » (2)", "\n".join(S.markdown(e, 1400)))

    def test_a_base_not_migrated_and_a_name_two_territories_bear(self):
        b = base(periods=False)
        self.assertEqual(b.periods(1), [])
        self.assertIsNone(b.territory("Calvi"))
        self.assertEqual(b.territory("anything", "Q70802"), 1)
        b.db.execute("drop table territories")
        with self.assertRaises(sqlite3.OperationalError):
            b.territory("royaume de France")

    def test_a_town_without_a_territory_or_a_sheet_and_a_territory_without_a_period(self):
        e = S.operations(base(), brittany(), 1400, [{"sheet": 10, "name": "Nantes", "territory": None},
                                                   {"sheet": None, "name": "Neuve", "territory": "duché de Bretagne"},
                                                   {"sheet": 14, "name": "Brest", "territory": "comté de Léon"}])
        actions = {r["town"]: r for r in e.records if r["kind"] == "ville"}
        self.assertEqual((actions["Nantes"]["action"], actions["Neuve"]["action"]), ("sans territoire lu", "fiche à créer"))
        self.assertEqual(actions["Brest"]["action"], "rattacher")
        self.assertIn("aucun élément « sous l'autorité de » connu de comté de Léon en 1400 : la fiche sera refusée", actions["Brest"]["remarks"])
        self.assertEqual(S.kind_of("Pays de Retz"), None)
        self.assertEqual(S.kind_of("royaume d'Aragon"), "kingdom")


if __name__ == "__main__":
    unittest.main()
