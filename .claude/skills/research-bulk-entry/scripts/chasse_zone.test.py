"""Tests of chasse_zone.py — a small archive in a temporary folder and a fake chasse.py (CHASSE_ZONE_CMD) that writes a
state and a report the lot asks for; no model, no oracle: python3 -I <this file>.

The cases: never more than three lots at once, every lot hunted once; a second run launches nothing finished, and gives
a stopped lot more rounds; the incoherences between lots (a title with two holders, a district under two sovereigns, a
power no neighbour knows, a territory of the list of the territories already researched for the year read two ways) become questions in their lots, once, and only those lots are hunted again; a lot of
correction without a frame is not launched; the model down stops new launches; a lock held stops a second run; the
cost measured, with its projection on 1100-1400.
"""
import json
import os
import sys
import tempfile
import unittest
import warnings
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chasse_zone as Z  # noqa: E402

FAKE = r'''
import json, os, sys, time
args = sys.argv[1:]
year, zone, lot = args[1], args[2], args[3]
opt = dict(zip(args[4::2], args[5::2]))
zdir = os.path.join(opt["--archive"], "workspaces/find-sources", year, zone)
spec = json.load(open(os.path.join(zdir, "travail/lots", lot + ".json")))
run = os.path.join(opt["--archive"], "running")
os.makedirs(run, exist_ok=True)
open(os.path.join(run, lot), "w").close()
with open(os.path.join(opt["--archive"], "calls.log"), "a") as f:
    f.write("%s %s %d\n" % (lot, opt["--tours"], len(os.listdir(run))))
time.sleep(0.25)
d = os.path.join(zdir, "travail/chasse", lot)
os.makedirs(d, exist_ok=True)
st = json.load(open(os.path.join(d, "etat.json"))) if os.path.exists(os.path.join(d, "etat.json")) else {"tour": 0, "externes": []}
ext = os.path.join(d, "questions-externes.json")
if os.path.exists(ext):
    st["externes"] = [x["id"] for x in json.load(open(ext))]
code = spec.get("_code", 0)
st["tour"] = st["tour"] + 2
st["statut"] = "fini" if code == 0 else "arrêté : questions ouvertes"
st["cout"] = {"total": {"lecteur": {"appels": 4, "secondes": 40.0, "dollars": 0.5, "jetons_entree": 1000, "jetons_sortie": 100}}}
json.dump(st, open(os.path.join(d, "etat.json"), "w"))
os.makedirs(os.path.join(zdir, "travail/reports"), exist_ok=True)
json.dump(spec.get("_report", {"towns": [], "districts": []}), open(os.path.join(zdir, "travail/reports", lot + "-chasse.json"), "w"))
os.remove(os.path.join(run, lot))
sys.exit(code)
'''


def town(name, district, holder, top, hq=None):
    return {"name": name, "districtRef": district, "holder": holder, "holderQid": hq}, {"district": district, "holder": holder, "holderQid": hq, "topTerritoryQid": top}


def lot(name, places, towns=(), code=0, mode=None):
    rep = {"towns": [t for t, d in towns], "districts": list({d["district"]: d for t, d in towns}.values())}
    data = {"lot": name, "places": places, "_report": rep, "_code": code}
    if mode:
        data["mode"] = mode
    return data


class ZoneRuns(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.arch = self.tmp.name
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.arch, "journal.log")
        prog = os.path.join(self.arch, "fake_chasse.py")
        with open(prog, "w") as f:
            f.write(FAKE)
        os.environ["CHASSE_ZONE_CMD"] = prog

    def tearDown(self):
        os.environ.pop("CHASSE_ZONE_CMD", None)
        self.tmp.cleanup()

    def make(self, lots, zone="z", year=500, frame=True):
        zdir = os.path.join(self.arch, "workspaces/find-sources/%d/%s" % (year, zone))
        os.makedirs(os.path.join(zdir, "travail", "lots"), exist_ok=True)
        os.makedirs(os.path.join(zdir, "resultats"), exist_ok=True)
        for data in lots:
            with open(os.path.join(zdir, "travail", "lots", data["lot"] + ".json"), "w") as f:
                json.dump(data, f)
        if frame:
            with open(os.path.join(zdir, "resultats", "cadre.tsv"), "w") as f:
                f.write("territory_qid\tterritory_name\tregions_or_districts\tsource_maps\n")
        return zdir

    def calls(self):
        path = os.path.join(self.arch, "calls.log")
        return [line.split() for line in open(path).read().splitlines()] if os.path.exists(path) else []

    def zmain(self, *args):
        return Z.main(list(args) + ["--archive", self.arch])

    def test_three_at_most_and_a_finished_lot_is_not_launched_again(self):
        self.make([lot("L%d" % i, []) for i in range(7)])
        self.assertEqual(self.zmain("lancer", "500", "z"), 0)
        calls = self.calls()
        self.assertEqual(sorted(c[0] for c in calls), ["L%d" % i for i in range(7)])
        self.assertLessEqual(max(int(c[2]) for c in calls), 3)
        self.assertGreaterEqual(max(int(c[2]) for c in calls), 2, "they did run side by side")
        self.assertEqual(self.zmain("lancer", "500", "z"), 0)
        self.assertEqual(len(self.calls()), 7, "nothing finished is hunted again")
        cost = open(os.path.join(self.arch, "workspaces/find-sources/500/z/travail/chasse-zone/cout.md")).read()
        self.assertIn("En tout : 7 lots", cost)
        self.assertIn("Par lot : 2.0 tours, 4 appels", cost)
        self.assertIn("1100 à 1400", cost)

    def test_a_stopped_lot_gets_more_rounds_at_the_next_run(self):
        self.make([lot("L1", [], code=1)])
        self.assertEqual(self.zmain("lancer", "500", "z", "--tours", "5", "--passes", "1"), 1)
        self.zmain("lancer", "500", "z", "--tours", "5", "--passes", "1")
        self.assertEqual([c[1] for c in self.calls()], ["5", "7"], "resumed: the rounds done plus five")

    def test_the_incoherences_between_lots_become_questions_once_and_only_those_lots_run_again(self):
        near = [{"name": "N%d" % i, "lon": 2.0 + i * 0.05, "lat": 48.0} for i in range(3)]
        lots = [
            lot("A", [{"name": "Balaguer", "lon": 1.0, "lat": 41.8}], [town("Balaguer", "comté d'Urgell", "Ermengol V", "Q1")]),
            lot("B", [{"name": "Agramunt", "lon": 1.1, "lat": 41.8}], [town("Agramunt", "comté d'Urgell", "Guerau", "Q2")]),
            lot("C", near, [town(p["name"], "royaume A", "Roi A", "Q30") for p in near]),
            lot("D", [{"name": "Seule", "lon": 2.05, "lat": 48.02}], [town("Seule", "comté X", "Comte X", "Q99")]),
            lot("E", [{"name": "Tranquille", "lon": 30.0, "lat": 60.0}], [town("Tranquille", "Tranquille (Roi T)", "Roi T", "Q50")]),
        ]
        self.make(lots)
        self.assertEqual(self.zmain("lancer", "500", "z"), 1, "incoherences left")
        relaunched = [c[0] for c in self.calls()[5:]]
        self.assertEqual(sorted(set(relaunched)), ["A", "B", "D"], "only the lots with new questions are hunted again")
        qa = json.load(open(os.path.join(self.arch, "workspaces/find-sources/500/z/travail/chasse/A/questions-externes.json")))
        checks = sorted(q["controle"] for q in qa)
        # Ermengol V and Guerau, two persons of one county, are asked nowhere: the county's two tops are (the dev, 2026-12-22)
        self.assertEqual(checks, ["district_deux_souverains"])
        self.assertNotIn("Guerau", " ".join(q["note"] for q in qa))
        qd = json.load(open(os.path.join(self.arch, "workspaces/find-sources/500/z/travail/chasse/D/questions-externes.json")))
        self.assertEqual([q["controle"] for q in qd], ["pouvoir_inconnu_des_voisins"])
        self.assertEqual(qd[0]["type"], "conflit")
        self.assertFalse(os.path.exists(os.path.join(self.arch, "workspaces/find-sources/500/z/travail/chasse/E/questions-externes.json")))
        self.zmain("controle", "500", "z")
        self.assertEqual(len(json.load(open(os.path.join(self.arch, "workspaces/find-sources/500/z/travail/chasse/A/questions-externes.json")))), 1, "not twice")
        md = open(os.path.join(self.arch, "workspaces/find-sources/500/z/travail/chasse-zone/controle.md")).read()
        self.assertNotIn("Guerau", md)

    def test_a_stop_asked_launches_no_second_pass(self):
        self.make([lot("A", [{"name": "Balaguer", "lon": 1.0, "lat": 41.8}], [town("Balaguer", "comté d'Urgell", "Ermengol V", "Q1")])])
        with mock.patch.object(Z, "run_lots", return_value=Z.STOPPED) as run, mock.patch.object(Z, "coherence") as control:
            self.assertEqual(self.zmain("lancer", "500", "z"), Z.STOPPED)
        self.assertEqual((run.call_count, control.call_count), (1, 0))

    def test_a_territory_read_two_ways_in_the_releve_is_asked_where_its_towns_are(self):
        with Z.releve.verrou(self.arch, 1400) as rel:
            Z.releve.ajoute(rel, "royaume d'Arles", Z.releve.periode("suzerain", "effective", 1378, suzerain="Saint-Empire", lot="A"))
            Z.releve.ajoute(rel, "royaume d'Arles", Z.releve.periode("suzerain", "effective", 1378, suzerain="royaume de France", lot="B"))
            Z.releve.ajoute(rel, "duché de Bretagne", Z.releve.periode("sovereign", "effective", 1365, lot="A"))
        self.make([lot("A", [{"name": "Arles"}, {"name": "Nantes"}],
                       [town("Arles", "royaume d'Arles", "", "Q1"), town("Nantes", "duché de Bretagne", "", "Q2")])], year=1400)
        self.zmain("lancer", "1400", "z")
        qa = json.load(open(os.path.join(self.arch, "workspaces/find-sources/1400/z/travail/chasse/A/questions-externes.json")))
        self.assertEqual([(q["controle"], q["lieu"]) for q in qa], [("territoire_deux_lectures", "Arles")])
        self.assertIn("Saint-Empire, royaume de France (lots A, B)", qa[0]["note"])
        md = open(os.path.join(self.arch, "workspaces/find-sources/1400/z/travail/chasse-zone/controle.md")).read()
        self.assertIn("Un territoire de la liste des territoires déjà recherchés pour l'année lu de deux façons (1)", md)
        self.assertIn("Liste des territoires déjà recherchés pour 1400 : 2 territoires, 2 avec un élément « sous l'autorité de » en vigueur cette année-là, 1 à deux lectures.", Z.status([Z.Zone(self.arch, 1400, "z")]))

    def test_a_sovereign_written_without_a_suzerain_key_does_not_stop_the_control(self):
        # REPO-798: Norway and Scotland, written by hand on 2026-12-23, stopped the control of a whole zone
        with Z.releve.verrou(self.arch, 1400) as rel:
            Z.releve.ajoute(rel, "royaume de Norvège", Z.releve.periode("sovereign", "effective", 1397, lot="A"))
            Z.releve.ajoute(rel, "royaume de Norvège", Z.releve.periode("suzerain", "effective", 1397, suzerain="royaume de Danemark", lot="B"))
            for one in rel["territoires"].values():
                for period in one["periods"]:
                    if period["answersTo"] == "sovereign":
                        del period["suzerain"]
        self.make([lot("A", [{"name": "Bergen"}], [town("Bergen", "royaume de Norvège", "", "Q1")])], year=1400)
        self.zmain("lancer", "1400", "z")
        qa = json.load(open(os.path.join(self.arch, "workspaces/find-sources/1400/z/travail/chasse/A/questions-externes.json")))
        self.assertEqual([q["controle"] for q in qa], ["territoire_deux_lectures"])
        self.assertIn("royaume de Danemark, souverain", qa[0]["note"])

    def test_a_lot_of_correction_without_a_frame_is_not_launched(self):
        self.make([lot("L1", [], mode="correction")], zone="correction", frame=False)
        self.zmain("lancer", "500", "correction")
        self.assertEqual(self.calls(), [])

    def test_the_model_down_stops_new_launches(self):
        self.make([lot("L%d" % i, [], code=3 if i == 0 else 0) for i in range(6)])
        self.assertEqual(self.zmain("lancer", "500", "z", "--paralleles", "1"), 3)
        self.assertEqual([c[0] for c in self.calls()], ["L0"])

    def test_a_lock_held_by_a_living_run_stops_a_second_one(self):
        zdir = self.make([lot("L1", [])])
        os.makedirs(os.path.join(zdir, "travail", "chasse-zone"))
        with open(os.path.join(zdir, "travail", "chasse-zone", "verrou"), "w") as f:
            json.dump({"pid": os.getppid()}, f)
        self.assertEqual(self.zmain("lancer", "500", "z"), 4)
        self.assertEqual(self.calls(), [])

    def test_a_year_takes_every_zone_with_lots(self):
        self.make([lot("L1", [])], zone="z1")
        self.make([lot("L2", [])], zone="z2")
        self.assertEqual(self.zmain("lancer", "500"), 0)
        self.assertEqual(sorted(c[0] for c in self.calls()), ["L1", "L2"])
        self.assertTrue(os.path.exists(os.path.join(self.arch, "workspaces/find-sources/500/toutes-zones/travail/chasse-zone/cout.md")))


if __name__ == "__main__":
    warnings.simplefilter("ignore", ResourceWarning)
    unittest.main()
