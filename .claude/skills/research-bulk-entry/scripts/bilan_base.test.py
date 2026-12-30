"""Tests of bilan_base.py — a small base (the CMS tables it reads, a few sheets) and a small archive in a temporary
folder; the real base is never opened: python3 -I <this file>.

The cases: each weakness from what the sheet rests on (a line on the town, by the district, « source requise »,
Wikipedia only, no line, the existence, a homage, a link without a line, a top outside the frame, an isolated place, two
sheets for one place); only the sheets that START at the year; the lots never hold two places of the same name, the most
fragile first; the older lots' map tags kept, never the base's top as a frame; the frame's union written once, never over
the historian's; no frame: said, and written down; lots already there: refused without --refaire, a started hunt's lot kept; the lots of
territories (--territoires) first, the deepest first, cut by size.
"""
import csv
import json
import os
import sqlite3
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bilan_base as B  # noqa: E402

SCHEMA = """
create table places (id integer primary key, name text, wikidata text, location text, country_name text, region_name text, deleted_at text);
create table place_periods (id integer primary key, place_id int, date_start_year int, date_end_year int, holder_name text,
  holder_qid text, under_authority_of_id int, deleted_at text);
create table place_periods_testimonies (_parent_id int, subject text, source_id int, "where" text, quotation text,
  by_district int, holder_name text);
create table sources (id integer primary key, kind text, title text, author text);
create table people (id integer primary key, name text);
create table territories (id integer primary key, name text, wikidata text, deleted_at text);
create table authority_elements (id integer primary key, territory_id int, answers_to text, suzerain_id int, nature text,
  date_start_year numeric, date_end_year numeric, created_at text, updated_at text, deleted_at text);
create table authority_elements_lines (_parent_id int, source_id int, quotation text);
create table authority_elements_persons (_parent_id int, person_id int);
"""


def build(tmp, frames=True):
    db = os.path.join(tmp, "cms.db")
    con = sqlite3.connect(db)
    con.executescript(SCHEMA)
    con.executemany("insert into sources values (?,?,?,?)", [(1, "scholarly", "Un livre", "Auteur"), (2, "encyclopaedia", "Wikipédia", ""), (3, "map", "Une carte", "")])
    con.executemany("insert into people values (?,?)", [(1, "Comte"), (2, "Duc"), (3, "Roi"), (4, "Roi B")])
    con.executemany("insert into territories values (?,?,?,NULL)", [(1, "comté", "Q10"), (2, "duché", "Q20"), (3, "royaume A", "Q30"), (4, "royaume B", "Q40")])
    # comté -> duché (homage, no line) -> royaume A (effective, sourced), sovereign; a period of a later year is ignored
    con.executemany("insert into authority_elements values (?,?,?,?,?,?,?,'','',NULL)", [
        (1, 1, "suzerain", 2, "homage", 1100, None), (2, 2, "suzerain", 3, "effective", 1100, 1110),
        (3, 1, "suzerain", 4, "effective", 1200, None), (4, 3, "sovereign", None, "effective", 1000, None),
        (5, 4, "sovereign", None, "effective", 1000, None)])
    con.execute("insert into authority_elements_lines values (2, 1, 'q')")
    pts = {  # name: (lon, lat)
        "Ville": (2.0, 48.0), "District": (2.1, 48.0), "Influence": (2.2, 48.0), "Wiki": (2.0, 48.1), "Rien": (2.1, 48.1),
        "Doublon": (2.2, 48.1), "Isolée": (2.15, 48.05), "Loin": (20.0, 40.0)}
    pid = 0
    for name, (lon, lat) in pts.items():
        pid += 1
        con.execute("insert into places values (?,?,?,?,?,?,?)", (pid, name, "Q%d" % (100 + pid), json.dumps({"type": "Point", "coordinates": [lon, lat]}), "France", "Île", None))
    sheets = [  # id, place, start, end, holder, territory
        (1, 1, 1100, None, "Comte", 1), (2, 2, 1100, None, "Comte", 1), (3, 3, 1100, None, "Comte", 1), (4, 4, 1100, None, "Comte", 1),
        (5, 5, 1100, None, "Comte", 1), (6, 6, 1100, None, "Comte", 1), (7, 6, 1100, None, "Comte", 1), (8, 7, 1100, None, "Roi B", 4),
        (9, 8, 1100, None, "Roi B", 4), (10, 1, 1050, 1150, "Autre", None)]
    con.executemany("insert into place_periods values (?,?,?,?,?,NULL,?,NULL)", sheets)
    con.executemany("insert into place_periods_testimonies values (?,?,?,?,?,?,?)", [
        (1, "holder", 1, "p. 3", "En 1100 Ville était au comte.", 0, "Comte"), (1, "importance", 1, "p. 4", "Ville, cité épiscopale.", 0, None),
        (2, "holder", 1, "p. 5", "Le comté tenait tout le district.", 1, "Comte"),
        (3, "holder", None, "", "source requise", 0, "Comte"),
        (4, "holder", 2, "", "Wiki dit le comte.", 0, "Comte"), (4, "population", 2, "", "Wiki dit 300 habitants.", 0, None),
        (8, "holder", 1, "p. 9", "Isolée au roi B.", 0, "Roi B"), (9, "holder", 1, "p. 9", "Loin au roi B.", 0, "Roi B")])
    con.commit()
    con.close()
    arch = os.path.join(tmp, "arch")
    if frames:
        d = os.path.join(arch, "workspaces/find-sources/1100/vieille-zone")
        os.makedirs(os.path.join(d, "resultats"))
        os.makedirs(os.path.join(d, "travail", "lots"))
        with open(os.path.join(d, "resultats", "cadre.tsv"), "w", encoding="utf-8") as f:
            f.write("territory_qid\tterritory_name\tregions_or_districts\tsource_maps\nQ30\troyaume A\tîle\tCarte 1\n")
        with open(os.path.join(d, "travail", "lots", "old.json"), "w", encoding="utf-8") as f:
            json.dump({"lot": "old", "places": [{"qid": "Q101", "name": "Ville", "region": "île", "expectedMacroQid": "Q30", "expectedMacroTerritory": "royaume A"}]}, f)
    os.makedirs(os.path.join(arch, "workspaces/bulk-entry/research-log"), exist_ok=True)
    return db, arch


class Bilan(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")

    def tearDown(self):
        self.tmp.cleanup()

    def run_bilan(self, *extra, frames=True):
        db, arch = getattr(self, "built", None) or build(self.tmp.name, frames)
        self.built = (db, arch)
        code = B.main(["1100", "--db", db, "--archive", arch, "--taille", "3"] + list(extra))
        return code, os.path.join(arch, "workspaces/find-sources/1100/correction")

    def weaknesses(self, zone):
        with open(os.path.join(zone, "resultats", "bilan.tsv"), encoding="utf-8") as f:
            rows = list(csv.DictReader(f, delimiter="\t"))
        return {(r["lieu"], r["fiche"]): r["faiblesses"].split(",") for r in rows}

    def test_each_sheet_is_classed_by_what_it_rests_on(self):
        code, zone = self.run_bilan("--toutes")
        self.assertEqual(code, 0)
        w = self.weaknesses(zone)
        self.assertEqual(len(w), 9, "only the sheets that start in 1100 (sheet 10 runs from 1050)")
        self.assertEqual(w[("Ville", "1")], ["hommage", "lien_sans_source"])
        self.assertEqual(w[("District", "2")], ["hommage", "lien_sans_source", "par_district", "existence_non_attestee"])
        self.assertIn("zone_influence", w[("Influence", "3")])
        self.assertIn("sans_ligne", w[("Wiki", "4")])
        self.assertIn("existence_non_attestee", w[("Wiki", "4")], "an encyclopaedia does not attest the existence")
        self.assertIn("sans_ligne", w[("Rien", "5")])
        self.assertIn("doublon", w[("Doublon", "6")])
        self.assertIn("sommet_hors_cadre", w[("Loin", "9")], "royaume B is not in the frame")
        self.assertIn("isole", w[("Isolée", "8")], "royaume B among neighbours under royaume A")
        self.assertNotIn("isole", w[("Loin", "9")], "no neighbour: not isolated")
        md = open(os.path.join(zone, "resultats", "bilan.md"), encoding="utf-8").read()
        self.assertIn("| par le district | 1 |", md)
        self.assertIn("royaume B : 2 fiches", md)

    def test_the_lots_the_base_and_the_frame(self):
        code, zone = self.run_bilan("--toutes")
        lots = {}
        for f in sorted(os.listdir(os.path.join(zone, "travail", "lots"))):
            lots[f[:-5]] = json.load(open(os.path.join(zone, "travail", "lots", f), encoding="utf-8"))
        places = [p for lot in lots.values() for p in lot["places"]]
        self.assertEqual(len(places), 8, "one place per place of the base: the two sheets of Doublon together")
        for lot in lots.values():
            self.assertEqual(lot["mode"], "correction")
            self.assertLessEqual(len(lot["places"]), 3)
            self.assertEqual(len({p["name"] for p in lot["places"]}), len(lot["places"]))
        ville = next(p for p in places if p["name"] == "Ville")
        self.assertEqual((ville["expectedMacroQid"], ville["region"]), ("Q30", "île"), "the older lot's map tag")
        self.assertIn("ce que dit la base : une hypothèse", ville["base"]["avertissement"])
        self.assertEqual([x["nature"] for x in ville["base"]["chaine"]], ["homage", "effective"])
        self.assertEqual(ville["base"]["sommet"]["qid"], "Q30")
        loin = next(p for p in places if p["name"] == "Loin")
        self.assertNotIn("expectedMacroQid", loin, "the base's top is never the frame")
        doublon = next(p for p in places if p["name"] == "Doublon")
        self.assertEqual(len(doublon["base"]["autres_fiches"]), 1)
        with open(os.path.join(zone, "resultats", "lots-ordre.tsv"), encoding="utf-8") as f:
            order = [r["faiblesse"] for r in csv.DictReader(f, delimiter="\t")]
        self.assertEqual(order, sorted(order, key=B.ORDER.index), "the most fragile first")
        cadre = open(os.path.join(zone, "resultats", "cadre.tsv"), encoding="utf-8").read()
        self.assertIn("Q30\troyaume A", cadre)
        self.assertIn("cadres de : vieille-zone", cadre)

    def test_the_lots_of_territories_come_first_the_deepest_first(self):
        code, zone = self.run_bilan("--toutes", "--territoires")
        self.assertEqual(code, 0)
        with open(os.path.join(zone, "resultats", "lots-ordre.tsv"), encoding="utf-8") as f:
            order = list(csv.DictReader(f, delimiter="\t"))
        self.assertEqual([r["lot"] for r in order[:2]], ["t-royaume-a-france-01", "t-royaume-b-france-01"])
        self.assertTrue(all(not r["lot"].startswith("t-") for r in order[2:]), "then the lots of towns")
        first = json.load(open(os.path.join(zone, "travail", "lots", "t-royaume-a-france-01.json"), encoding="utf-8"))
        self.assertEqual(first["places"], [])
        (comte,) = first["territories"]
        self.assertEqual((comte["territory"], comte["territoryId"], comte["qid"], comte["holder"]), ("comté", 1, "Q10", "Comte"))
        self.assertEqual(comte["expectedMacroQid"], "Q30", "the maps' tag of one of its towns")
        self.assertIn("6 ville(s) sous lui", comte["note"])
        self.assertIn("2 cran(s) au-dessus", comte["note"])
        second = json.load(open(os.path.join(zone, "travail", "lots", "t-royaume-b-france-01.json"), encoding="utf-8"))
        self.assertEqual([t["territory"] for t in second["territories"]], ["royaume B"])
        self.assertIsNone(second["territories"][0]["expectedMacroQid"])

    def test_the_lots_of_territories_are_cut_by_size(self):
        sheets = [{"territory": "t%d" % i, "territoryId": i, "territoryQid": None, "holder": None, "chain": [{}] * (i % 3),
                   "top": {"qid": "Q1", "nom": "royaume"}, "country": "France", "qid": None, "name": "v%d" % i} for i in range(7)]
        lots = B.territory_lots(sheets, 3)
        self.assertEqual([len(l["territories"]) for l in lots], [3, 3, 1])
        depths = [int(t["note"].split(" cran")[0].rsplit(" ", 1)[1]) for l in lots for t in l["territories"]]
        self.assertEqual(depths, sorted(depths, reverse=True), "the deepest first")
        self.assertEqual(B.territory_lots([dict(sheets[0], territory=None)], 3), [], "a sheet without a title holds no territory")

    def test_the_historians_frame_is_never_overwritten_and_lots_are_not_rewritten_by_accident(self):
        code, zone = self.run_bilan("--toutes")
        with open(os.path.join(zone, "resultats", "cadre.tsv"), "w", encoding="utf-8") as f:
            f.write("territory_qid\tterritory_name\tregions_or_districts\tsource_maps\nQ30\troyaume A\tîle\tl'historien\n")
        self.assertEqual(self.run_bilan("--toutes")[0], 1, "lots already there")
        first = sorted(os.listdir(os.path.join(zone, "travail", "lots")))[0][:-5]
        os.makedirs(os.path.join(zone, "travail", "chasse", first))
        with open(os.path.join(zone, "travail", "chasse", first, "etat.json"), "w") as f:
            f.write("{}")
        path = os.path.join(zone, "travail", "lots", first + ".json")
        with open(path, "w", encoding="utf-8") as f:
            f.write('{"lot": "gardé", "places": []}')
        self.assertEqual(self.run_bilan("--toutes", "--refaire")[0], 0)
        self.assertIn("gardé", open(path, encoding="utf-8").read(), "a started hunt keeps its lot")
        self.assertIn("l'historien", open(os.path.join(zone, "resultats", "cadre.tsv"), encoding="utf-8").read())

    def test_without_toutes_only_the_weak_sheets_and_no_frame_is_said(self):
        code, zone = self.run_bilan(frames=False)
        self.assertEqual(code, 0)
        self.assertTrue(os.path.exists(os.path.join(zone, "resultats", "CADRE-A-ECRIRE.md")))
        self.assertFalse(os.path.exists(os.path.join(zone, "resultats", "cadre.tsv")))
        self.assertIn("Cadre absent", open(os.path.join(zone, "resultats", "bilan.md"), encoding="utf-8").read())
        w = self.weaknesses(zone)
        self.assertNotIn("sommet_hors_cadre", sum(w.values(), []), "not measured without a frame")

    def test_a_trial_writes_only_under_tmp(self):
        code, zone = self.run_bilan("--toutes", "--essai")
        self.assertEqual(code, 0)
        self.assertFalse(os.path.exists(zone))
        self.assertTrue(os.path.exists(os.path.join(self.built[1], "TMP", "bilan-essai", "1100", "correction", "resultats", "bilan.md")))



def place(name, top, lon, lat, pays="", weak="sans_ligne", expected=None):
    p = {"name": name, "lon": lon, "lat": lat, "pays": pays,
         "base": {"sommet": {"qid": "Q" + str(abs(hash(top)) % 1000), "nom": top}, "detenteur": top, "faiblesses": [weak]}}
    if expected:
        p["expectedMacroQid"], p["expectedMacroTerritory"] = expected
    return p


class Lots(unittest.TestCase):
    """The lots of correction (the verification of 2026-12-15: lots by modern country mixed Ctesiphon, Tipaza and Castulo)."""

    def test_a_lot_holds_one_power_whatever_the_country(self):
        ps = [place("Ctésiphon", "Empire sassanide", 44.6, 33.1), place("Séleucie", "Empire sassanide", 44.5, 33.1),
              place("Hira", "Empire sassanide", 44.4, 31.9), place("Sarpol", "Empire sassanide", 45.8, 34.4),
              place("Tipaza", "royaume vandale", 2.4, 36.6), place("Carthage", "royaume vandale", 10.3, 36.8),
              place("Hippone", "royaume vandale", 7.7, 36.9), place("Thélepte", "royaume vandale", 8.6, 35.0),
              place("Castulo", "royaume wisigoth", -3.6, 38.0), place("Tolède", "royaume wisigoth", -4.0, 39.9),
              place("Mérida", "royaume wisigoth", -6.3, 38.9), place("Séville", "royaume wisigoth", -6.0, 37.4)]
        lots = B.make_lots(ps, 13)
        self.assertEqual(len(lots), 3)
        for lot in lots:
            self.assertEqual(len({p["base"]["sommet"]["nom"] for p in lot["places"]}), 1, lot["lot"])
            self.assertEqual(lot["pays"], "sans-pays", "the modern country only names the lot")
        self.assertEqual(sorted(l["pouvoir"] for l in lots), ["Empire sassanide", "royaume vandale", "royaume wisigoth"])

    def test_a_power_is_cut_in_even_lots_of_near_places(self):
        west = [place("O%d" % i, "royaume A", -5.0 + i * 0.1, 40.0) for i in range(7)]
        east = [place("E%d" % i, "royaume A", 20.0 + i * 0.1, 40.0) for i in range(7)]
        lots = B.make_lots(west + east, 13)
        self.assertEqual(sorted(len(l["places"]) for l in lots), [7, 7], "14 places: two lots of seven, not 13 and 1")
        for lot in lots:
            self.assertEqual(len({p["name"][0] for p in lot["places"]}), 1, "the west together, the east together")

    def test_a_rare_power_joins_the_nearest_lot_with_room_and_says_it(self):
        ps = [place("F%d" % i, "royaume des Francs", 2.0 + i * 0.1, 48.0) for i in range(5)]
        ps += [place("B%d" % i, "royaume des Burgondes", 5.0 + i * 0.1, 46.0) for i in range(5)]
        ps.append(place("Cologne", "Francs rhénans", 6.9, 50.9))
        lots = B.make_lots(ps, 13)
        self.assertEqual(len(lots), 2)
        home = next(l for l in lots if any(p["name"] == "Cologne" for p in l["places"]))
        cologne = next(p for p in home["places"] if p["name"] == "Cologne")
        self.assertIn("pouvoir rare dans la base (Francs rhénans)", cologne["note"])
        self.assertEqual(home["pouvoir"], "royaume des Francs", "the nearer lot (about 450 km against 560)")

    def test_the_frames_expected_power_comes_before_the_base(self):
        ps = [place("Bâle", "Alamans", 7.6, 47.6, expected=("Q1", "royaume des Burgondes"))]
        ps += [place("B%d" % i, "royaume des Burgondes", 5.0 + i * 0.1, 46.0, expected=("Q1", "royaume des Burgondes")) for i in range(4)]
        lots = B.make_lots(ps, 13)
        self.assertEqual([l["pouvoir"] for l in lots], ["royaume des Burgondes"])

    def test_the_lots_are_ranked_by_their_most_fragile_place(self):
        ps = [place("A%d" % i, "royaume A", i * 0.1, 40.0, weak="par_district") for i in range(4)]
        ps += [place("Z%d" % i, "royaume Z", 30 + i * 0.1, 40.0, weak="par_district") for i in range(3)]
        ps.append(place("Z9", "royaume Z", 30.5, 40.0, weak="zone_influence"))
        lots = B.make_lots(ps, 13)
        self.assertEqual([l["pouvoir"] for l in lots], ["royaume Z", "royaume A"])
        self.assertEqual(lots[0]["faiblesse"], "zone_influence")


if __name__ == "__main__":
    unittest.main()
