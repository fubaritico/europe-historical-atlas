"""Tests of releve.py — the list of the territories already researched for the year in a temporary folder: python3 -I <this file>.

The cases: a period written once and joined by the same reading again; core's rule of a period in force (the next of its
nature ends it, an end entered leaves a gap, the effective before the homage, two readings of one start); a start the
book did not give, in force at its year only; the chains of Nantes and of a lordship meeting the kingdom of France at two
depths; a loop; the lock against three writers at once; a file of another version refused.
"""
import json
import multiprocessing
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import releve as R  # noqa: E402


def _writer(args):
    archive, i = args
    with R.verrou(archive, 1400) as rel:
        R.ajoute(rel, "seigneurie %d" % i, R.periode("suzerain", "effective", 1390, suzerain="comté de Nevers"))
    return i


class ReleveTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.archive = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    def brittany(self):
        rel = R.vide(1400)
        R.ajoute(rel, "duché de Bretagne", R.periode("sovereign", "effective", 1365))
        R.ajoute(rel, "duché de Bretagne", R.periode("suzerain", "homage", 1365, suzerain="royaume de France"))
        R.ajoute(rel, "royaume de France", R.periode("sovereign", "effective", 987))
        R.ajoute(rel, "duché de Bourgogne", R.periode("suzerain", "effective", 1363, suzerain="royaume de France"))
        R.ajoute(rel, "comté de Nevers", R.periode("suzerain", "effective", 1384, suzerain="duché de Bourgogne"))
        return rel

    def test_same_reading_joins_the_period(self):
        rel = R.vide(1400)
        w1 = {"work": "A", "quote": "a"}
        w2 = {"work": "B", "quote": "b"}
        self.assertTrue(R.ajoute(rel, "Comté de Nevers", R.periode("suzerain", "effective", 1384, suzerain="duché de Bourgogne", witnesses=[w1])))
        self.assertFalse(R.ajoute(rel, "comté de nevers", R.periode("suzerain", "effective", 1384, end=1404, suzerain="Duché de Bourgogne",
                                                                    witnesses=[w2], persons=[{"name": "Jean sans Peur"}])))
        periods = rel["territoires"]["comte de nevers"]["periods"]
        self.assertEqual(len(periods), 1)
        self.assertEqual(periods[0]["end"], 1404)
        self.assertEqual(periods[0]["witnesses"], [w1, w2])
        self.assertEqual(periods[0]["persons"], [{"name": "Jean sans Peur"}])

    def test_a_second_end_for_one_reading_is_kept_beside(self):
        rel = R.vide(1400)
        R.ajoute(rel, "Nevers", R.periode("suzerain", "effective", 1384, end=1404, suzerain="Bourgogne"))
        self.assertFalse(R.ajoute(rel, "Nevers", R.periode("suzerain", "effective", 1384, end=1415, suzerain="Bourgogne")))
        period = rel["territoires"]["nevers"]["periods"][0]
        self.assertEqual((period["end"], period["otherEnds"]), (1404, [1415]))

    def test_in_force_follows_core(self):
        rel = R.vide(1400)
        R.ajoute(rel, "Angleterre", R.periode("sovereign", "effective", 1066, end=1649))
        R.ajoute(rel, "Angleterre", R.periode("sovereign", "effective", 1660))
        self.assertEqual(len(R.en_vigueur(rel, "Angleterre", 1400)), 1)
        self.assertEqual(R.en_vigueur(rel, "Angleterre", 1655), [])  # the interregnum: a gap
        self.assertEqual(R.en_vigueur(rel, "Angleterre", 1000), [])  # before the first
        # without an end, a period lasts until the next of its nature: the next ends it
        R.ajoute(rel, "Bretagne", R.periode("suzerain", "effective", 1200, suzerain="France"))
        R.ajoute(rel, "Bretagne", R.periode("sovereign", "effective", 1365))
        self.assertEqual(R.en_vigueur(rel, "Bretagne", 1300)[0]["answersTo"], "suzerain")
        self.assertEqual(R.en_vigueur(rel, "Bretagne", 1400)[0]["answersTo"], "sovereign")
        # the effective before the homage; the homage alone where nothing effective is in force
        R.ajoute(rel, "Bretagne", R.periode("suzerain", "homage", 1365, suzerain="France"))
        self.assertEqual([p["nature"] for p in R.en_vigueur(rel, "Bretagne", 1400)], ["effective"])
        R.ajoute(rel, "Gascogne", R.periode("suzerain", "homage", 1259, suzerain="France"))
        self.assertEqual([p["nature"] for p in R.en_vigueur(rel, "Gascogne", 1300)], ["homage"])
        # two readings of one start: both kept
        R.ajoute(rel, "Arles", R.periode("suzerain", "effective", 1378, suzerain="Empire"))
        R.ajoute(rel, "Arles", R.periode("suzerain", "effective", 1378, suzerain="France"))
        self.assertEqual(len(R.en_vigueur(rel, "Arles", 1400)), 2)
        self.assertFalse(R.etabli(rel, "Inconnu", 1400))

    def test_a_start_not_given_holds_at_its_year_only(self):
        rel = R.vide(1400)
        R.ajoute(rel, "comté de Foix", R.periode("sovereign", "effective", None, read_at=1400))
        self.assertTrue(R.etabli(rel, "comté de Foix", 1400))
        self.assertFalse(R.etabli(rel, "comté de Foix", 1401))
        self.assertFalse(R.etabli(rel, "comté de Foix", 1399))
        with self.assertRaises(ValueError):
            R.periode("sovereign", "effective", None)

    def test_a_reading_dated_later_gives_its_start_to_the_same_bond_read_undated(self):
        rel = R.vide(1400)
        w1, w2 = {"work": "A"}, {"work": "B"}
        R.ajoute(rel, "comté", R.periode("suzerain", "effective", None, suzerain="duché", read_at=1400, witnesses=[w1]))
        self.assertFalse(R.ajoute(rel, "comté", R.periode("suzerain", "effective", 1363, end=1404, suzerain="Duché", read_at=1400, witnesses=[w2])))
        periods = rel["territoires"]["comte"]["periods"]
        self.assertEqual([(p["start"], p["end"], p["witnesses"]) for p in periods], [(1363, 1404, [w1, w2])])
        # another bond, or the same one read for another year, stays a reading of its own
        self.assertTrue(R.ajoute(rel, "comté", R.periode("suzerain", "homage", 1350, suzerain="duché", read_at=1400)))

    def test_a_territory_s_existence_is_noted_once(self):
        rel = R.vide(1400)
        self.assertTrue(R.existe(rel, "comté de Flandre", 866, 1797, qid="Q157070"))
        self.assertFalse(R.existe(rel, "Comté de Flandre", 900, None))
        t = rel["territoires"][R.fold("comté de Flandre")]
        self.assertEqual((t["exists"]["from"], t["exists"]["to"], t["qid"]), (866, 1797, "Q157070"))

    def test_an_undated_reading_never_hides_a_dated_period(self):
        rel = R.vide(1400)
        R.ajoute(rel, "comté", R.periode("suzerain", "effective", 1300, suzerain="duché"))
        R.ajoute(rel, "comté", R.periode("suzerain", "effective", None, suzerain="royaume", read_at=1350))
        self.assertEqual([p["suzerain"] for p in R.en_vigueur(rel, "comté", 1400)], ["duché"])
        self.assertEqual([p["suzerain"] for p in R.en_vigueur(rel, "comté", 1350)], ["royaume"], "at its year, the latest start")

    def test_chains_meet_at_two_depths(self):
        rel = self.brittany()
        brittany = R.chemins(rel, "duché de Bretagne", 1400)
        self.assertEqual([(p["territories"], p["end"]) for p in brittany], [(["duché de Bretagne"], "sovereign")])
        nevers = R.chemins(rel, "comté de Nevers", 1400)
        self.assertEqual(nevers[0]["territories"], ["comté de Nevers", "duché de Bourgogne", "royaume de France"])
        self.assertEqual(nevers[0]["end"], "sovereign")
        self.assertEqual(len(nevers[0]["periods"]), 3)
        # a territory the list of the territories already researched for the year knows nothing above: the path ends « unknown », the climb goes on from it
        R.ajoute(rel, "seigneurie de Donzy", R.periode("suzerain", "effective", 1390, suzerain="comté d'Auxerre"))
        self.assertEqual(R.chemins(rel, "seigneurie de Donzy", 1400)[0]["end"], "unknown")
        self.assertEqual(R.chemins(rel, "seigneurie de Donzy", 1400)[0]["territories"][-1], "comté d'Auxerre")

    def test_a_joined_name_finds_the_territory_it_was_joined_into(self):
        rel = R.vide(1400)
        above = dict(answers_to="suzerain", nature="effective", start=None, suzerain="royaume de France", read_at=1400)
        R.ajoute(rel, "duché de Bretagne", R.periode(**above))
        rel["territoires"]["duche de bretagne"]["reunis"] = ["Bretagne", "comté de Bretagne"]
        self.assertTrue(R.etabli(rel, "Bretagne", 1400))
        self.assertFalse(R.ajoute(rel, "comté de Bretagne", R.periode(**above)))
        self.assertEqual(list(rel["territoires"]), ["duche de bretagne"])
        self.assertEqual(R.chemins(rel, "Bretagne", 1400)[0]["territories"][0], "duché de Bretagne")

    def test_loop(self):
        rel = R.vide(1400)
        R.ajoute(rel, "A", R.periode("suzerain", "effective", 1300, suzerain="B"))
        R.ajoute(rel, "B", R.periode("suzerain", "effective", 1300, suzerain="A"))
        self.assertEqual(R.chemins(rel, "A", 1400)[0]["end"], "loop")

    def test_refuses_what_the_model_has_no_place_for(self):
        for bad in (("unknown", "effective", 1400), ("suzerain", "effective", 1400), ("sovereign", "de jure", 1400)):
            with self.assertRaises(ValueError):
                R.periode(*bad)

    def test_lock_keeps_every_writer(self):
        with multiprocessing.Pool(3) as pool:
            pool.map(_writer, [(self.archive, i) for i in range(12)])
        rel = R.lire(self.archive, 1400)
        self.assertEqual(len(rel["territoires"]), 12)
        self.assertTrue(os.path.exists(os.path.join(self.archive, "workspaces/find-sources/1400/releve.lock")))

    def test_an_exception_leaves_the_file_as_it_was(self):
        with R.verrou(self.archive, 1400) as rel:
            R.ajoute(rel, "A", R.periode("sovereign", "effective", 1300))
        with self.assertRaises(RuntimeError):
            with R.verrou(self.archive, 1400) as rel:
                R.ajoute(rel, "B", R.periode("sovereign", "effective", 1300))
                raise RuntimeError("boom")
        self.assertEqual(list(R.lire(self.archive, 1400)["territoires"]), ["a"])

    def test_another_version_is_refused(self):
        path = R.chemin(self.archive, 1400)
        os.makedirs(os.path.dirname(path))
        with open(path, "w", encoding="utf-8") as f:
            json.dump({"year": 1400, "version": 0, "territoires": {}}, f)
        with self.assertRaises(ValueError):
            R.lire(self.archive, 1400)
        self.assertEqual(R.lire(self.archive, 1300)["territoires"], {})


if __name__ == "__main__":
    unittest.main()
