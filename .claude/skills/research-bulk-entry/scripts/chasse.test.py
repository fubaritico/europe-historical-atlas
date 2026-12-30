"""Tests of chasse.py, chasse_noms.py and chasse_oracle.py — a small archive in a temporary folder (books, an oracle
index, a lot, a frame) and a fake model; nothing is called on the network: python3 -I <this file>.

The cases: a place found under another spelling, a quotation cut by an OCR hyphen, a chain climbed to the frame in
two rounds, a county said sovereign outside the frame (one work is not enough), a quotation the reader invented, a
hypothesis, a book cited and absent (queued), a book cited and present (read next round), a resumed hunt, the model down,
a book without an index opened by its table of contents then searched in its text (no rung for a book with no text).
"""
import json
import os
import re
import sqlite3
import sys
import tempfile
import unittest
import warnings

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chasse
import releve  # noqa: E402
import chasse_noms as N  # noqa: E402
import chasse_oracle  # noqa: E402
from chasse_oracle import Oracle  # noqa: E402

BOOKS = {
    "notitia-galliarum": ("primary", "Notitia Galliarum, éd. Mommsen", [
        "Provincia Viennensis", "12 civitas Avennicorum", "13 civitas Arelatensium", "", "Provincia Maxima Sequanorum",
        "4 civitas Basiliensium"]),
    "jahn-1874-burgundionen": ("scholarly", "Albert Jahn, Die Geschichte der Burgundionen, 1874", [
        "Gundobad, in der Schlacht bei Dijon geschlagen, zog sich nach Avignon zu-",
        "rück und barg sich hinter den Mauern dieser Feste.",
        "Das Land zwischen Rhone und Durance blieb im Jahre 500 in der Gewalt",
        "des burgundischen Königs Gundobad, wie Marius bezeugt (vgl. Favrod, Histoire politique du royaume burgonde, 1997).",
        "", "Befanden sich die Civitas Basiliensium in der Gewalt der Alamannen, so fragt es sich,",
        "ob die Grenze an der Aare lag."]),
    "miret-1904-urgell": ("scholarly (local history)", "Miret i Sans, Investigación histórica, 1904", [
        "En 1100 Balaguer estava en poder d'Ermengol V,", "comte d'Urgell, que el tenia directament.",
        "", "Lo comtat d'Urgell en 1100 era tengut per Ermengol V", "en feu del rei d'Aragó, segons les convinences.",
        "", "El comtat de Pallars en 1100 no reconeixia cap senyor."]),
    "wiki-like": ("encyclopaedia", "Une encyclopédie", ["Balaguer appartenait au comté d'Urgell en 1100."]),
    "albanes-1899-aix": ("scholarly", "Albanès, Gallia christiana novissima, 1899", [
        "Le concile d'Épaone montre que l'évêque d'Apt", "relevait alors du roi des Burgondes ; en l'an 500 déjà,",
        "Apt était dans le royaume burgonde de Gondebaud."]),
    "monfar-1853-condes-urgel": ("scholarly", "Monfar y Sors, Historia de los condes de Urgel, 1853",
        ["Capítol %d, dels comtes, any %d." % (i, 1000 + i) for i in range(21)]
        + ["Ermengol V tenia lo comtat d'Urgell", "per lo rei d'Aragó en 1100,", "segons les convinences."]
        + ["Capítol %d, de les rendes." % i for i in range(66)]
        + ["Nom %s, %d." % ("abcdefghijklmnopqrstuvwxyz"[i % 26] * 2, 11 + i % 20) for i in range(40)]
        + ["Urgell (comtat d'), 17 ; voir Urgel.", "Ermengol V, 17, 19."]
        + ["Lloc %s, %d." % ("abcdefghijklmnopqrstuvwxyz"[i % 26] * 3, 12 + i % 15) for i in range(28)]),
    "jahn-apt": ("scholarly", "Albert Jahn, Die Geschichte der Burgundionen, 1874, II", [
        "Apt, Gap und Sisteron gehörten im Jahre 500 zu Burgundien,", "nördlich der Durance.", ""]),
    # no index; an analytical table of contents at the front, each item with its pages (as in Jahn's second volume);
    # one passage every three lines is one page in this oracle: line L is on page 10 + L // 3, the text from page 20
    "jahn-1874-band-zwei": ("scholarly", "Albert Jahn, Die Geschichte der Burgundionen, 1874, Band II", [
        "Die Geschichte der Burgundionen, zweiter Band.", "",
        "INHALTSVERZEICHNISS.",
        "Einleitung S. 20 — 21: Quellen S. 20. — Die Listen der Städte S. 21.",
        "I. Provincia Lugdunensis prima S. 22 — 23. — Lugdunum S. 22. —",
        "Cabillonum S. 23. — II. Provincia Viennensis S. 24 — 27. — Vienna",
        "S. 24. — Vasio, Stadt der Vocontier, S. 25 — 26. — Valentia S. 27."]
        + ["Vorrede, Zeile %d ohne Bedeutung." % i for i in range(23)]
        + ["Einleitung, die Quellen sind spärlich.", "", "", "Die Listen nennen die Städte.", "", "",
           "Lugdunum war die Hauptstadt.", "", "", "Cabillonum am Arar.", "", "", "Vienna, die alte Metropole.", "", "",
           "Vasio blieb im Jahre 500 bei dem burgundischen Reich,", "wie die Unterschrift seines Bischofs zeigt.", "",
           "Der Bischof von Vasio unterschrieb zu Epao.", "", "", "Valentia an der Rhone.", "", ""]
        + ["Schluss, Zeile %d ohne Bedeutung." % i for i in range(26)]),
    # no index; a table of contents at the end, a title on two lines, the years in the titles
    "lagrange-1891-comtat": ("scholarly", "Lagrange, Le Comtat avant les papes, 1891",
        ["Avant-propos, ligne %d sans objet." % i for i in range(30)]
        + ["Introduction, le pays entre Rhône et Durance.", "", "", "Les premiers siècles.", "", "",
           "En 500, Carpentras dépendait encore des rois", "établis à Lyon, selon les signatures du concile.", "",
           "L'évêque de Carpentras siégea au concile.", "", "", "Les Francs prennent le pays.", "", "",
           "Les comtes.", "", "", "L'Église au moyen âge.", "", "", "Conclusion.", "", ""]
        + ["Notes, ligne %d sans objet." % i for i in range(16)]
        + ["TABLE DES MATIÈRES", "Introduction .......... 20", "CHAPITRE I. Les premiers siècles .......... 21",
           "CHAPITRE II. Le pays sous les rois de Lyon", "et de Vienne (473-534) .......... 22",
           "CHAPITRE III. Les Francs .......... 24", "CHAPITRE IV. Les comtes (879-1125) .......... 25",
           "CHAPITRE V. L'Église .......... 26", "Conclusion .......... 27", ""]),
    # no index, no table: the name is only in the text
    "notes-carpentras": ("scholarly", "Notes sur le Comtat, 1900",
        ["Remarque %d sans objet." % i for i in range(12)] + ["Carpentras, ville épiscopale, est nommée en 500 dans une lettre.", "", ""]),
}


def build_archive(tmp, places, cadre, lot="L1", year=500, zone="test"):
    """A small archive: books, an oracle index (one passage every three lines), a catalogue, a lot, a frame."""
    con = sqlite3.connect(os.path.join(tmp, "oracle.sqlite"))
    con.execute("create table passages (id integer primary key, work text, start_line integer, page integer, embedded integer default 0, ocr integer default 0)")
    con.execute('create virtual table passages_fts using fts5(text, tokenize = "unicode61 remove_diacritics 2")')
    con.execute("create table works (folder text primary key, size integer, mtime_ms integer, passages integer)")
    works, pid = [], 0
    for folder, (kind, title, lines) in BOOKS.items():
        d = os.path.join(tmp, "atlas et livres", "livres", folder)
        os.makedirs(d)
        with open(os.path.join(d, "texte.txt"), "w", encoding="utf-8") as f:
            f.write("\n".join(lines))
        for start in range(0, len(lines), 3):
            pid += 1
            con.execute("insert into passages (id, work, start_line, page, ocr) values (?,?,?,?,?)", (pid, folder, start + 1, 10 + start // 3, 0))
            con.execute("insert into passages_fts (rowid, text) values (?, ?)", (pid, "\n".join(lines[start:start + 3])))
        con.execute("insert into works values (?,?,?,?)", (folder, 1, 1, 1))
        works.append({"folder": folder, "author": title.split(",")[0], "title": title, "kind": kind})
    con.commit()
    os.makedirs(os.path.join(tmp, "oracle", "data", "wikidata-cache"))
    os.replace(os.path.join(tmp, "oracle.sqlite"), os.path.join(tmp, "oracle", "data", "oracle.sqlite"))
    with open(os.path.join(tmp, "oracle", "data", "catalogue.json"), "w", encoding="utf-8") as f:
        json.dump({"works": works}, f)
    with open(os.path.join(tmp, "oracle", "data", "wikidata-cache", "Q6397.json"), "w", encoding="utf-8") as f:
        json.dump(["Avignon", "Avenio", "Avennio"], f)
    zone_dir = os.path.join(tmp, "workspaces", "find-sources", str(year), zone)
    os.makedirs(os.path.join(zone_dir, "travail", "lots"))
    os.makedirs(os.path.join(zone_dir, "resultats"))
    with open(os.path.join(zone_dir, "travail", "lots", lot + ".json"), "w", encoding="utf-8") as f:
        json.dump({"lot": lot, "places": places}, f)
    with open(os.path.join(zone_dir, "resultats", "cadre.tsv"), "w", encoding="utf-8") as f:
        f.write("territory_qid\tterritory_name\tregions_or_districts\tsource_maps\n")
        for q, name in cadre.items():
            f.write("%s\t%s\t-\t-\n" % (q, name))
    return zone_dir


def offline_oracle(tmp):
    return Oracle(db_path=os.path.join(tmp, "oracle", "data", "oracle.sqlite"), catalogue_path=os.path.join(tmp, "oracle", "data", "catalogue.json"),
                  book_dirs=[os.path.join(tmp, "atlas et livres", "livres")], wikidata_cache=os.path.join(tmp, "oracle", "data", "wikidata-cache"),
                  fetch=lambda url: {})


class FakeModel(object):
    """A model for the tests: a reader function decides the answers; the judge says yes unless told otherwise."""

    def __init__(self, reader, judge=None, plan=None):
        self.reader, self.judge, self.plan, self.calls = reader, judge or (lambda item: {}), plan or (lambda rows: []), []

    def __call__(self, prompt, model):
        self.calls.append(prompt[:40])
        if prompt.startswith("Tu es le stratège"):
            rows = json.loads(prompt[prompt.rindex("Les questions :") + len("Les questions :"):])
            return json.dumps({"recherches": self.plan(rows)})
        if prompt.startswith("Tu es le lecteur"):
            data = json.loads(prompt[prompt.index('{\n "questions"'):])
            return json.dumps(self.reader(data["questions"], data["passages"]))
        if prompt.startswith("Tu es le juge du sens"):
            items = json.loads(prompt[prompt.rindex("Affirmations :") + len("Affirmations :"):])
            out = []
            for it in items:
                v = {"id": it["id"], "soutien": "oui", "date_lue": "500", "date_ok": "oui", "hypothetique": False,
                     "nature": "existence" if it["type"] == "existence" else "controle", "raison": "test"}
                v.update(self.judge(it))
                out.append(v)
            return json.dumps(out)
        if prompt.startswith("Tu es le juge de cohérence"):
            return "[]"
        raise AssertionError("prompt inconnu : " + prompt[:60])


def qid_of(questions, qtype, lieu=None):
    for q in questions:
        if q["question"].startswith(qtype) or (lieu and q["lieu"] == lieu and qtype in q["question"]):
            return q["id"]
    return None


def passage_with(passages, words):
    for p in passages:
        if words in re.sub(r"\s+", " ", p["texte"]):
            return p["passage"]
    return None


class Names(unittest.TestCase):
    def test_a_name_gets_its_ocr_forms_labels_and_stem(self):
        forms = N.search_forms("Godegisel", ["Godegisil", "Годегизел"])
        self.assertEqual(forms[0], "Godegisel")
        self.assertIn("Godegisil", forms)
        self.assertNotIn("Годегизел", forms)
        self.assertIn("Godegis*", forms)

    def test_a_quotation_cut_by_an_ocr_hyphen_is_found_and_given_back_as_the_book_has_it(self):
        text = "Gundobad zog sich nach Avig-\nnon zurück und barg sich"
        self.assertEqual(N.find_quote(text, "zog sich nach Avignon zurück"), "zog sich nach Avig- non zurück")
        self.assertIsNone(N.find_quote(text, "zog sich nach Lyon zurück"))

    def test_a_territory_gives_stems_in_every_language(self):
        self.assertEqual(N.key_stems(["royaume wisigoth", "Westgotenreich"]), ["wisig*", "Westgo*"])


class Territory(unittest.TestCase):
    """500, territory mode: Avignon, expected Burgundian."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")
        self.zone = build_archive(self.tmp.name, [{"qid": "Q6397", "name": "Avignon", "expectedMacroQid": "Q13590051", "expectedMacroTerritory": "royaume des Burgondes"}],
                                  {"Q13590051": "royaume des Burgondes", "Q126936": "royaume wisigoth"})

    def tearDown(self):
        self.tmp.cleanup()

    def reader(self, questions, passages):
        out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
        ex = next((q["id"] for q in questions if q["question"].startswith("Avignon existait")), None)
        terr = next((q["id"] for q in questions if "de quel royaume" in q["question"]), None)
        p1 = passage_with(passages, "civitas Avennicorum")
        if p1 and ex:
            out["reponses"].append({"question": ex, "passage": p1, "citation": "12 civitas Avennicorum", "sujet": "Avignon", "existe": True, "date_lue": "vers 400"})
        p2 = passage_with(passages, "zog sich nach Avignon zu- rück")
        if p2 and terr:
            out["noms"].append({"nom": "Gundobad", "type": "personne", "passage": p2, "question": terr, "pourquoi": "le roi qui tient Avignon"})
            out["variantes"].append({"de": "Avignon", "variante": "Avenio", "passage": p2})
        p3 = passage_with(passages, "Das Land zwischen Rhone und Durance")
        if p3 and terr:
            out["reponses"].append({"question": terr, "passage": p3, "citation": "Das Land zwischen Rhone und Durance blieb im Jahre 500 in der Gewalt des burgundischen Königs Gundobad",
                                    "sujet": "royaume des Burgondes", "territoire": "royaume des Burgondes", "statut": "souverain", "sujet_cadre_qid": "Q13590051", "date_lue": "500"})
            out["oeuvres"].append({"auteur": "Favrod", "titre": "Histoire politique du royaume burgonde", "annee": "1997", "passage": p3, "question": terr, "pourquoi": "le partage de 500"})
        return out

    def test_one_place_is_found_answered_judged_and_reported_pass(self):
        model = FakeModel(self.reader)
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=model)
        self.assertEqual(hunt.mode, "territoire")
        code = hunt.run(max_rounds=4)
        self.assertEqual(code, 0, hunt.summary() + "\n" + open(os.path.join(hunt.dir, "journal.md"), encoding="utf-8").read())
        report = json.load(open(os.path.join(self.zone, "travail", "reports", "L1-chasse.json"), encoding="utf-8"))
        town = report["towns"][0]
        self.assertEqual((town["existedAtYear"], town["holder"], town["districtRef"]), ("existed", "royaume des Burgondes", "royaume des Burgondes"))
        self.assertEqual(report["districts"][0]["topTerritoryQid"], "Q13590051")
        self.assertEqual(report["districts"][0]["chain"][-1]["status"], "sovereign")
        # the work cited and absent is queued for the historian
        queued = open(os.path.join(self.zone, "travail", "a-lire.jsonl"), encoding="utf-8").read()
        self.assertIn("Favrod", queued)
        # the name met is a clue, with its passage
        self.assertIn("gundobad", hunt.s["indices"])
        # the oracle queries are logged where reporter_tentatives.py reads them
        self.assertTrue(os.path.exists(os.path.join(self.zone, "travail", "work", "L1", "attempts.jsonl")))
        # the judgment file exists and passes, so build_saisie.py takes the report
        import juge_sens
        self.assertEqual(juge_sens.latest_judgment(os.path.join(self.zone, "travail", "reports", "L1-chasse.json"))["status"], "PASS")

    def test_an_invented_quotation_is_dropped_and_a_hypothesis_kept_with_the_judge_s_remark(self):
        def reader(questions, passages):
            terr = next((q["id"] for q in questions if "de quel royaume" in q["question"]), None)
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
            p = passage_with(passages, "zog sich nach Avignon")
            if p and terr:
                out["reponses"].append({"question": terr, "passage": p, "citation": "Avignon gehörte den Burgundern", "sujet": "royaume des Burgondes"})
                out["reponses"].append({"question": terr, "passage": p, "citation": "zog sich nach Avignon zurück und barg sich hinter den Mauern dieser Feste", "sujet": "royaume des Burgondes"})
            return out
        model = FakeModel(reader, judge=lambda it: {"hypothetique": True} if it["type"] == "detenteur" else {})
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=model)
        hunt.round()
        # the quotation is not in the book: the one answer dropped; the hypothesis is a remark, never a refusal
        self.assertEqual([r["raison"] for r in hunt.s["rejets"]], ["citation introuvable mot pour mot dans le passage"])
        terr = next(q for q in hunt.s["questions"].values() if q["type"] == "territoire")
        kept = [hunt.s["reponses"][r] for r in terr["reponses"] + terr["partiels"]]
        self.assertEqual(len(kept), 1)
        self.assertTrue(any(m.startswith("hypothetical_witness") for m in kept[0]["remarques_du_juge"]))
        self.assertEqual(terr["etat"], "resolue")

    def test_a_hunt_resumes_where_it_stopped_and_stops_when_the_model_is_down(self):
        def down(prompt, model):
            raise RuntimeError("claude introuvable")
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(self.reader))
        hunt.round()
        self.assertEqual(hunt.s["tour"], 1)
        again = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=down)
        self.assertEqual(again.s["tour"], 1)
        with self.assertRaises(chasse.ModelDown):
            again.round()
        third = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=down)
        self.assertEqual(third.s["tour"], 1, "a round the model could not finish is not counted")

    def test_a_trial_writes_nothing_in_the_research(self):
        tmp_state = os.path.join(self.tmp.name, "TMP", "essai")
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), state_dir=tmp_state, dry=True)
        self.assertTrue(hunt.round(with_model=False))
        self.assertFalse(os.path.exists(os.path.join(self.zone, "travail", "work")))
        self.assertFalse(os.path.exists(os.path.join(self.zone, "travail", "chasse")))


class Feudal(unittest.TestCase):
    """1100, feudal mode: Balaguer, held by Ermengol V through the county of Urgell, held of the king of Aragon."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")
        self.zone = build_archive(self.tmp.name, [
            {"qid": "Q1", "name": "Balaguer", "expectedMacroQid": "Q173065", "expectedMacroTerritory": "Royaume d'Aragon"}],
            {"Q173065": "Royaume d'Aragon"}, year=1100)

    def tearDown(self):
        self.tmp.cleanup()

    def test_the_chain_is_climbed_to_the_frame_in_two_rounds(self):
        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
            for q in questions:
                if q["question"].startswith("Balaguer existait"):
                    p = passage_with(passages, "Balaguer estava")
                    if p:
                        out["reponses"].append({"question": q["id"], "passage": p, "citation": "En 1100 Balaguer estava en poder d'Ermengol V", "existe": True, "date_lue": "1100"})
                elif q["question"].startswith("Sous l'autorité de quel territoire Balaguer"):
                    p = passage_with(passages, "Balaguer estava")
                    if p:
                        out["reponses"].append({"question": q["id"], "passage": p, "citation": "En 1100 Balaguer estava en poder d'Ermengol V, comte d'Urgell",
                                                "sujet": "Ermengol V", "territoire": "comté d'Urgell", "statut": "inconnu", "date_lue": "1100"})
                        out["noms"].append({"nom": "comtat d'Urgell", "type": "lieu", "passage": p, "question": q["id"], "pourquoi": "le comté"})
                elif "territoire comté d'Urgell était" in q["question"]:
                    p = passage_with(passages, "Lo comtat d'Urgell")
                    if p:
                        out["reponses"].append({"question": q["id"], "passage": p, "citation": "Lo comtat d'Urgell en 1100 era tengut per Ermengol V en feu del rei d'Aragó",
                                                "sujet": "Ermengol V", "territoire": "comté d'Urgell", "au_dessus": "Royaume d'Aragon", "au_dessus_cadre_qid": "Q173065", "statut": "vassal", "date_lue": "1100"})
                elif q["question"].startswith("Depuis quelle année comté d'Urgell"):
                    p = passage_with(passages, "Lo comtat d'Urgell")
                    if p:
                        out["reponses"].append({"question": q["id"], "passage": p, "citation": "Lo comtat d'Urgell en 1100 era tengut per Ermengol V en feu del rei d'Aragó",
                                                "territoire": "comté d'Urgell", "au_dessus": "Royaume d'Aragon", "statut": "vassal", "debut": 1100, "date_lue": "1100"})
            return out

        def plan(rows):
            return [{"question": r["id"], "termes": ["comtat d'Urgell"], "echelon": "autres_noms", "pourquoi": "le nom catalan"} for r in rows if "Urgell" in r["question"]]
        model = FakeModel(reader, judge=lambda it: {"date_lue": "1100"}, plan=plan)
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=model)
        self.assertEqual(hunt.mode, "feodal")
        code = hunt.run(max_rounds=5)
        self.assertEqual(code, 0, hunt.summary() + open(os.path.join(hunt.dir, "journal.md"), encoding="utf-8").read())
        report = json.load(open(os.path.join(self.zone, "travail", "reports", "L1-chasse.json"), encoding="utf-8"))
        chain = report["districts"][0]["chain"]
        self.assertEqual([(l["lord"], l["holdsOf"], l["status"]) for l in chain],
                         [("comté d'Urgell", "Royaume d'Aragon", "vassal"), ("Royaume d'Aragon", None, "sovereign")])
        self.assertEqual(report["districts"][0]["topTerritoryQid"], "Q173065")
        self.assertGreaterEqual(hunt.s["tour"], 2)
        # the element was read without its dates: they were asked, and the start the work gives is the element's
        dates = [q for q in hunt.s["questions"].values() if q["type"] == "dates"]
        self.assertEqual([(q["sujet"], q["dessus"], q["etat"]) for q in dates], [("comté d'Urgell", "Royaume d'Aragon", "resolue")])
        periods = releve.lire(self.tmp.name, 1100)["territoires"][releve.fold("comté d'Urgell")]["periods"]
        self.assertEqual([(p["suzerain"], p["start"]) for p in periods], [("Royaume d'Aragon", 1100)])

    def test_wikidata_dates_an_element_before_any_question_of_dates(self):
        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
            for q in questions:
                p = passage_with(passages, "Lo comtat d'Urgell")
                if p and "territoire comté d'Urgell était" in q["question"]:
                    out["reponses"].append({"question": q["id"], "passage": p, "citation": "Lo comtat d'Urgell en 1100 era tengut per Ermengol V en feu del rei d'Aragó",
                                            "territoire": "comté d'Urgell", "au_dessus": "Royaume d'Aragon", "au_dessus_cadre_qid": "Q173065", "statut": "vassal", "date_lue": "1100"})
                elif q["question"].startswith("Sous l'autorité de quel territoire Balaguer"):
                    b = passage_with(passages, "Balaguer estava")
                    if b:
                        out["reponses"].append({"question": q["id"], "passage": b, "citation": "En 1100 Balaguer estava en poder d'Ermengol V, comte d'Urgell",
                                                "sujet": "Ermengol V", "territoire": "comté d'Urgell", "statut": "inconnu", "date_lue": "1100"})
            return out

        def plan(rows):
            return [{"question": r["id"], "termes": ["comtat d'Urgell"], "echelon": "autres_noms", "pourquoi": "le nom catalan"} for r in rows if "Urgell" in r["question"]]
        asked = []

        def dates_fn(territory, suzerain, **kw):
            asked.append((territory, suzerain, kw.get("suzerain_qid")))
            return {"qid": "Q1131", "exists": (870, 1413), "element": {"start": 1066, "end": None, "property": "P17"},
                    "witness": {"work": "Wikidata, Q1131", "kind": "crowd-database", "wikidata": "Q1131", "where": "P17 Q173065, P580 1066",
                                "quote": "comté d'Urgell (Q1131) P17 Royaume d'Aragon (Q173065) : début 1066", "file": "https://www.wikidata.org/wiki/Q1131"}}
        model = FakeModel(reader, judge=lambda it: {"date_lue": "1100"}, plan=plan)
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=model, dates_fn=dates_fn)
        hunt.run(max_rounds=5)
        self.assertEqual(asked, [("comté d'Urgell", "Royaume d'Aragon", "Q173065")])
        self.assertEqual([q for q in hunt.s["questions"].values() if q["type"] == "dates"], [], "no question: Wikidata dated it")
        entry = releve.lire(self.tmp.name, 1100)["territoires"][releve.fold("comté d'Urgell")]
        self.assertEqual([(p["suzerain"], p["start"], p["witnesses"][-1]["wikidata"]) for p in entry["periods"]], [("Royaume d'Aragon", 1066, "Q1131")])
        self.assertEqual((entry["exists"]["from"], entry["exists"]["to"]), (870, 1413))

    def test_an_element_read_without_its_dates_keeps_its_question_of_dates_open(self):
        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
            for q in questions:
                p = passage_with(passages, "Lo comtat d'Urgell")
                if p and ("territoire comté d'Urgell était" in q["question"] or q["question"].startswith("Depuis quelle année")):
                    out["reponses"].append({"question": q["id"], "passage": p, "citation": "Lo comtat d'Urgell en 1100 era tengut per Ermengol V en feu del rei d'Aragó",
                                            "territoire": "comté d'Urgell", "au_dessus": "Royaume d'Aragon", "au_dessus_cadre_qid": "Q173065", "statut": "vassal", "date_lue": "1100"})
                elif q["question"].startswith("Sous l'autorité de quel territoire Balaguer"):
                    b = passage_with(passages, "Balaguer estava")
                    if b:
                        out["reponses"].append({"question": q["id"], "passage": b, "citation": "En 1100 Balaguer estava en poder d'Ermengol V, comte d'Urgell",
                                                "sujet": "Ermengol V", "territoire": "comté d'Urgell", "statut": "inconnu", "date_lue": "1100"})
            return out
        def plan(rows):
            return [{"question": r["id"], "termes": ["comtat d'Urgell"], "echelon": "autres_noms", "pourquoi": "le nom catalan"} for r in rows if "Urgell" in r["question"]]
        model = FakeModel(reader, judge=lambda it: {"date_lue": "1100"}, plan=plan)
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=model)
        hunt.run(max_rounds=5)
        dates = [q for q in hunt.s["questions"].values() if q["type"] == "dates"]
        self.assertEqual([q["etat"] for q in dates], ["ouverte"], "an answer that dates nothing never closes it")
        self.assertIn("ne date pas le lien", dates[0]["note"])
        periods = releve.lire(self.tmp.name, 1100)["territoires"][releve.fold("comté d'Urgell")]["periods"]
        self.assertEqual([(p["suzerain"], p["start"], p["readAt"]) for p in periods], [("Royaume d'Aragon", None, 1100)])

    def test_a_county_said_sovereign_outside_the_frame_is_kept_as_read_and_marked(self):
        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
            for q in questions:
                if q["question"].startswith("Sous l'autorité de quel territoire Balaguer"):
                    p = passage_with(passages, "Balaguer estava")
                    if p:
                        out["reponses"].append({"question": q["id"], "passage": p, "citation": "En 1100 Balaguer estava en poder d'Ermengol V, comte d'Urgell, que el tenia directament",
                                                "sujet": "Ermengol V", "territoire": "comté d'Urgell", "statut": "independant", "date_lue": "1100"})
            return out
        model = FakeModel(reader, judge=lambda it: {"date_lue": "1100"})
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=model)
        hunt.round()
        # the dev, 2026-12-21: no second work asked, the top kept as read
        self.assertEqual([q for q in hunt.s["questions"].values() if q["type"] == "second_temoin"], [])
        answer = hunt.s["reponses"][hunt.s["questions"]["Q2"]["reponses"][0]]
        self.assertEqual((answer["sommet"], answer["hors_cadre"]), ("hors-cadre:comté d'Urgell", True))

    def test_the_judge_reads_territories_the_holder_never_in_the_claim(self):
        # the dev, 2026-12-21: the chain is the territories', the persons a bonus the judge notes beside
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(lambda q, p: {}))
        c = {"titre": "comté d'Urgell", "sujet": "Ermengol V", "statut": "vassal", "au_dessus": "royaume d'Aragon"}
        self.assertEqual(hunt.claim_of({"type": "detenteur", "lieu": "Balaguer"}, c), ("detenteur", "En 1100, Balaguer dépend de comté d'Urgell."))
        self.assertEqual(hunt.claim_of({"type": "lien", "sujet": "comté d'Urgell"}, c), ("lien", "En 1100, comté d'Urgell dépend de royaume d'Aragon."))
        self.assertEqual(hunt.claim_of({"type": "lien", "sujet": "royaume d'Aragon"}, dict(c, statut="souverain", au_dessus="")),
                         ("lien", "En 1100, royaume d'Aragon ne dépend de personne (souverain ou indépendant)."))
        self.assertNotIn("Ermengol", hunt.claim_of({"type": "detenteur", "lieu": "Balaguer"}, c)[1])

    def test_an_encyclopaedia_is_an_answer_its_kind_kept(self):
        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
            p = passage_with(passages, "Balaguer appartenait")
            q = next((q["id"] for q in questions if q["question"].startswith("Sous l'autorité")), None)
            if p and q:
                out["reponses"].append({"question": q, "passage": p, "citation": "Balaguer appartenait au comté d'Urgell en 1100", "territoire": "comté d'Urgell"})
            return out
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(reader))
        hunt.round()
        self.assertEqual(hunt.s["rejets"], [])
        self.assertEqual([a["kind"] for a in hunt.s["reponses"].values()], ["encyclopaedia"])

    def test_a_question_is_said_unknown_only_after_the_whole_ladder(self):
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(lambda q, p: {}))
        q = hunt.s["questions"]["Q2"]
        q["sans_neuf"], q["echelons"] = 3, ["autres_noms", "district", "dates_autour", "autre_temoin"]
        hunt.exhaust()
        self.assertEqual(q["etat"], "ouverte")
        q["echelons"].append("livre_suivant")
        hunt.exhaust()
        self.assertEqual(q["etat"], "epuisee")


class Enclave(unittest.TestCase):
    """500: Apt, expected Visigothic by the maps, read Burgundian: a second work is asked before the report."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")
        self.zone = build_archive(self.tmp.name, [{"qid": "Q1", "name": "Apt", "region": "narbonensis secunda",
                                                   "expectedMacroQid": "Q126936", "expectedMacroTerritory": "royaume wisigoth"}],
                                  {"Q126936": "royaume wisigoth", "Q13590051": "royaume des Burgondes"})

    def tearDown(self):
        self.tmp.cleanup()

    def test_a_place_outside_its_expected_territory_needs_a_second_work(self):
        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": []}
            for q in questions:
                if q["question"].startswith("Apt existait"):
                    p = passage_with(passages, "Apt, Gap und Sisteron")
                    if p:
                        out["reponses"].append({"question": q["id"], "passage": p, "citation": "Apt, Gap und Sisteron gehörten im Jahre 500 zu Burgundien", "existe": True, "date_lue": "500"})
                elif "de quel royaume" in q["question"] or q["question"].startswith("Un second ouvrage"):
                    for words, cit in (("Apt, Gap und Sisteron", "Apt, Gap und Sisteron gehörten im Jahre 500 zu Burgundien"),
                                       ("Apt était dans le royaume burgonde", "en l'an 500 déjà, Apt était dans le royaume burgonde de Gondebaud")):
                        p = passage_with(passages, words)
                        if p:
                            out["reponses"].append({"question": q["id"], "passage": p, "citation": cit, "sujet": "royaume des Burgondes",
                                                    "territoire": "royaume des Burgondes", "statut": "souverain", "sujet_cadre_qid": "Q13590051", "date_lue": "500"})
            return out
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(reader))
        hunt.round()
        conf = [q for q in hunt.s["questions"].values() if q["type"] == "confirmation"]
        terr = next(q for q in hunt.s["questions"].values() if q["type"] == "territoire")
        works = {hunt.s["reponses"][r]["work"] for r in terr["reponses"]}
        if len(works) < 2:
            self.assertEqual(len(conf), 1, hunt.summary())
        code = hunt.run(max_rounds=5)
        self.assertEqual(code, 0, hunt.summary() + open(os.path.join(hunt.dir, "journal.md"), encoding="utf-8").read())
        report = json.load(open(os.path.join(self.zone, "travail", "reports", "L1-chasse.json"), encoding="utf-8"))
        town = report["towns"][0]
        self.assertTrue(town["borderConflict"])
        self.assertEqual(len({w["work"] for w in town["witnesses"]}), 2)


class OpenIndex(unittest.TestCase):
    """The Mac's Python cannot read the oracle's WAL index on the exFAT disk with its usual locks (15/12): the next way is tried."""

    def test_the_first_way_that_reads_the_index_is_kept_and_said(self):
        with tempfile.TemporaryDirectory() as tmp:
            build_archive(tmp, [{"qid": "Q1", "name": "X"}], {})
            path = os.path.join(tmp, "oracle", "data", "oracle.sqlite")
            with open(path + "-wal", "wb") as f:
                f.write(b"x" * 10)
            tried = []

            def connect(target, **kw):
                tried.append(target.split("?")[1])
                if "immutable" not in target:
                    raise sqlite3.OperationalError("disk I/O error")
                return sqlite3.connect(target, **kw)
            o = Oracle.__new__(Oracle)
            o.open_mode, o.warning = None, None
            con = o._open(path, connect=connect)
            self.assertEqual(tried, ["mode=ro", "mode=ro&vfs=unix-posix", "mode=ro&immutable=1"])
            self.assertEqual(o.open_mode, "sans verrou (le fichier tel quel)")
            self.assertIn("écritures récentes", o.warning)
            self.assertGreater(con.execute("select count(*) from passages").fetchone()[0], 0)

    def test_no_way_at_all_stops_the_hunt(self):
        from chasse_oracle import OracleDown
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "oracle.sqlite")
            open(path, "w").close()
            o = Oracle.__new__(Oracle)

            def connect(target, **kw):
                raise sqlite3.OperationalError("disk I/O error")
            with self.assertRaises(OracleDown):
                o._open(path, connect=connect)


class Gestures(unittest.TestCase):
    """The reader's gestures: a note on every passage, a bookmark tied to a name, the book's index, the place's card."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")

    def tearDown(self):
        self.tmp.cleanup()

    def feudal(self):
        self.zone = build_archive(self.tmp.name, [{"qid": "Q1", "name": "Balaguer", "expectedMacroQid": "Q173065", "expectedMacroTerritory": "Royaume d'Aragon"}],
                                  {"Q173065": "Royaume d'Aragon"}, year=1100)

    def test_every_passage_gets_a_margin_note_and_a_crossed_out_one_never_comes_back(self):
        self.feudal()

        def reader(questions, passages):
            notes = []
            for p in passages:
                if "Pallars" in p["texte"]:
                    notes.append({"passage": p["passage"], "utile": False, "note": "parle du Pallars, pas de Balaguer"})
            return {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": [], "notes": notes, "marque_pages": []}

        def plan(rows):
            return [{"question": r["id"], "termes": ["Pallars"], "echelon": "district", "pourquoi": "le comté voisin"} for r in rows]
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(reader, plan=plan))
        hunt.round()
        hunt.round()
        read = set()
        for ids in hunt.s["lus"].values():
            read.update(ids)
        self.assertTrue(read)
        self.assertTrue(all(str(pid) in hunt.s["annotations"] for pid in read), "a passage read without its note")
        crossed = [int(pid) for pid, ns in hunt.s["annotations"].items() if any(n["utile"] is False for n in ns)]
        self.assertTrue(crossed)
        for q in hunt.open_questions():
            if q["lieu"] == "Balaguer":
                self.assertTrue(set(crossed) <= set(hunt.s["lus"].get(q["id"], [])), "a crossed-out passage would be read again")
        auto = [n for ns in hunt.s["annotations"].values() for n in ns if n["utile"] is None]
        self.assertTrue(auto and "rien noté" in auto[0]["note"])

    def test_a_bookmark_tied_to_a_name_brings_the_page_back_when_that_name_is_looked_for(self):
        self.feudal()

        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": [], "notes": [], "marque_pages": []}
            q = next((x["id"] for x in questions if x["question"].startswith("Sous l'autorité de quel territoire Balaguer")), None)
            p = passage_with(passages, "Balaguer estava")
            if q and p:
                out["reponses"].append({"question": q, "passage": p, "citation": "En 1100 Balaguer estava en poder d'Ermengol V, comte d'Urgell",
                                        "sujet": "Ermengol V", "territoire": "comté d'Urgell", "statut": "inconnu", "date_lue": "1100"})
                out["marque_pages"].append({"passage": p, "nom": "comté d'Urgell", "pourquoi": "la suite parle du comte"})
            return out
        hunt = chasse.Hunt(1100, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(reader, judge=lambda it: {"date_lue": "1100"}))
        hunt.round()
        link = next(q for q in hunt.s["questions"].values() if q["type"] == "lien")
        self.assertEqual(link["sujet"], "comté d'Urgell")
        mark = hunt.s["marque_pages"][0]
        wanted = hunt.choose_searches([link], [])[link["id"]]
        rereads = [s for s in wanted if s["kind"] == "reread" and s["label"].startswith("marque-pages")]
        self.assertEqual(rereads and rereads[0]["ids"], [mark["passage"]])

    def test_the_books_own_index_gives_the_pages_of_a_name_and_its_other_spelling(self):
        self.feudal()
        o = offline_oracle(self.tmp.name)
        pages, entries, see = o.index_lookup("monfar-1853-condes-urgel", ["comté d'Urgell"])
        self.assertIn(17, pages)
        self.assertIn("Urgel", see)
        ps = o.passages_on_pages("monfar-1853-condes-urgel", pages)
        self.assertTrue(any("Ermengol V tenia lo comtat" in p.text for p in ps))

    def test_a_contradiction_is_on_the_card_at_once_and_asked(self):
        build_archive(self.tmp.name, [{"qid": "Q6397", "name": "Avignon", "expectedMacroQid": "Q13590051", "expectedMacroTerritory": "royaume des Burgondes"}],
                      {"Q13590051": "royaume des Burgondes"})

        def reader(questions, passages):
            out = {"reponses": [], "noms": [], "variantes": [], "oeuvres": [], "pistes": [], "notes": [], "marque_pages": []}
            q = next((x["id"] for x in questions if "de quel royaume" in x["question"]), None)
            p1, p2 = passage_with(passages, "zog sich nach Avignon"), passage_with(passages, "12 civitas Avennicorum")
            if q and p1 and p2:
                out["reponses"].append({"question": q, "passage": p1, "citation": "zog sich nach Avignon zu- rück", "sujet": "royaume des Burgondes", "sujet_cadre_qid": "Q13590051", "date_lue": "500"})
                out["reponses"].append({"question": q, "passage": p2, "citation": "12 civitas Avennicorum", "sujet": "royaume des Ostrogoths", "date_lue": "500"})
            return out
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(reader))
        hunt.round()
        self.assertEqual(len(hunt.s["contradictions"]), 1)
        self.assertTrue(any(q["type"] == "conflit" and q["etat"] == "ouverte" for q in hunt.s["questions"].values()))
        card = open(os.path.join(hunt.dir, "fiches", "avignon.md"), encoding="utf-8").read()
        self.assertIn("## Contradictions", card)
        self.assertIn("royaume des Ostrogoths", card)

    def test_the_card_keeps_highlights_notes_and_books_to_find(self):
        build_archive(self.tmp.name, [{"qid": "Q6397", "name": "Avignon", "expectedMacroQid": "Q13590051", "expectedMacroTerritory": "royaume des Burgondes"}],
                      {"Q13590051": "royaume des Burgondes"})
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=offline_oracle(self.tmp.name), model_fn=FakeModel(Territory.reader.__get__(self)))
        hunt.run(max_rounds=4)
        card = open(os.path.join(hunt.dir, "fiches", "avignon.md"), encoding="utf-8").read()
        for words in ("## Établi (surligné)", "12 civitas Avennicorum", "Gundobad", "Favrod", "à trouver", "## Chaîne", "cadre ✓"):
            self.assertIn(words, card)
        self.assertIn("| [Avignon](avignon.md) |", open(os.path.join(hunt.dir, "fiches", "index.md"), encoding="utf-8").read())


class BookWithoutIndex(unittest.TestCase):
    """Six books in ten have no index the script can read (the Acer, 15/12): a person opens the table of contents, then
    looks through the text; a rung is climbed only when something was looked through."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["ATLAS_JOURNAL"] = os.path.join(self.tmp.name, "journal.log")
        build_archive(self.tmp.name, [{"qid": "Q1", "name": "Carpentras", "expectedMacroQid": "Q13590051", "expectedMacroTerritory": "royaume des Burgondes"}],
                      {"Q13590051": "royaume des Burgondes"})
        self.o = offline_oracle(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def test_an_analytical_table_at_the_front_gives_each_item_its_pages(self):
        toc = self.o.book_toc("jahn-1874-band-zwei")
        self.assertEqual(toc["how"], "sous son titre")
        self.assertIn(["Vasio, Stadt der Vocontier", 25, 26], toc["entries"])
        self.assertIn(["Lugdunum", 22, 22], toc["entries"])
        pages, chapters = self.o.toc_lookup("jahn-1874-band-zwei", ["Vasio"], year=500)
        self.assertEqual(pages, [25, 26])
        ps = self.o.passages_on_pages("jahn-1874-band-zwei", pages, forms=["Vasio"], strict=True)
        self.assertTrue(ps and all("Vasio" in p.text for p in ps))
        self.assertTrue(any("im Jahre 500" in p.text for p in ps))

    def test_a_book_in_a_subfolder_has_its_index_and_its_table_kept(self):
        # REPO-799: « bibliotheque-texte/scan-… » stopped two lots of the Iberia of 1400, its cache's folder missing
        books = os.path.join(self.tmp.name, "atlas et livres", "livres")
        os.makedirs(os.path.join(books, "bibliotheque-texte"))
        os.rename(os.path.join(books, "jahn-1874-band-zwei"), os.path.join(books, "bibliotheque-texte", "jahn"))
        for read, kept in (("book_index", "jahn.json"), ("book_toc", "jahn.table.json")):
            cache = os.path.join(self.tmp.name, "lot-" + read, "index")
            first = getattr(self.o, read)("bibliotheque-texte/jahn", cache)
            self.assertTrue(os.path.exists(os.path.join(cache, "bibliotheque-texte", kept)))
            again = getattr(offline_oracle(self.tmp.name), read)("bibliotheque-texte/jahn", cache)
            self.assertEqual(json.loads(json.dumps(first)), again)
        self.assertIn(["Lugdunum", 22, 22], first["entries"])

    def test_a_table_at_the_end_gives_the_chapter_of_the_year_when_the_place_is_not_in_its_titles(self):
        toc = self.o.book_toc("lagrange-1891-comtat")
        self.assertIn("CHAPITRE II. Le pays sous les rois de Lyon et de Vienne (473-534)", [e[0] for e in toc["entries"]])
        self.assertIsNone(self.o.book_index("lagrange-1891-comtat")["kind"])
        pages, chapters = self.o.toc_lookup("lagrange-1891-comtat", ["Carpentras"], year=500)
        self.assertEqual(pages, [22, 23])
        self.assertIn("pour l'année", chapters[0])
        self.assertEqual(len(self.o.passages_on_pages("lagrange-1891-comtat", pages, forms=["Carpentras"], strict=True)), 2)
        self.assertEqual(self.o.toc_lookup("lagrange-1891-comtat", ["Carpentras"], year=1300), ([], []))

    def test_a_name_on_the_last_pages_of_a_long_chapter_is_still_found(self):
        ps = self.o.passages_on_pages("lagrange-1891-comtat", list(range(10, 30)), limit=3, forms=["Carpentras"], strict=True)
        self.assertEqual([p.page for p in ps], [22, 23])
        self.assertEqual(self.o.passages_on_pages("lagrange-1891-comtat", [24, 25], forms=["Carpentras"], strict=True), [])
        self.assertEqual(len(self.o.passages_on_pages("lagrange-1891-comtat", [24, 25], forms=["Carpentras"])), 2)  # an index's page is read even so

    def test_the_table_stops_where_the_index_begins_and_a_table_printed_as_an_index_is_told_apart(self):
        lines = ["Texte %d." % i for i in range(60)] + ["TABLE DES MATIÈRES"] \
            + ["Chapitre %s, les comtes .......... %d" % (r, 10 + 5 * i) for i, r in enumerate("I II III IV V VI".split())] \
            + ["TABLE ALPHABÉTIQUE", "Arles, 12.", "Avignon, 14, 15.", "Carpentras, 22."]
        toc = chasse_oracle.parse_toc(lines)
        self.assertEqual(len(toc["entries"]), 6)
        self.assertEqual(toc["entries"][0], ["Chapitre I, les comtes", 10, 14])
        self.assertEqual(chasse_oracle.index_kind([["Arles", [12], []], ["Avignon", [3], []], ["Carpentras", [22], []], ["Die", [5], []]]), "index")
        self.assertEqual(chasse_oracle.index_kind([["Chapitre premier", [10], []], ["Les comtes", [15], []], ["Avignon", [20], []], ["Le pays", [25], []]]), "table")

    def test_a_short_name_is_a_whole_word_and_a_long_one_survives_an_ocr_hyphen(self):
        self.assertTrue(chasse_oracle.names_in("Der Bischof von Die unterschrieb.", ["Die"]))
        self.assertFalse(chasse_oracle.names_in("die Bischöfe unterschrieben.", ["Die"]))
        self.assertTrue(chasse_oracle.names_in("Gun-\ndobad zog nach Süden.", ["Gundobad"]))
        self.assertTrue(chasse_oracle.names_in("die Burgundionen", ["Burgund*"]))
        self.assertTrue(chasse_oracle.years_cover("Les rois de Lyon (473-534)", 500))
        self.assertTrue(chasse_oracle.years_cover("Le comté de 1099 à 1135", 1100))
        self.assertTrue(chasse_oracle.years_cover("Guerre de 1135-38", 1137))
        self.assertFalse(chasse_oracle.years_cover("Les comtes (879-1125)", 500))

    def test_the_book_is_opened_by_its_table_then_its_text_and_a_rung_counts_only_when_something_was_looked_through(self):
        hunt = chasse.Hunt(500, "test", "L1", archive=self.tmp.name, oracle=self.o, model_fn=FakeModel(lambda qs, ps: {}))
        q1, q2 = [q for q in hunt.s["questions"].values() if q["lieu"] == "Carpentras"][:2]

        def step(folder):
            return {"kind": "index", "label": "#" + folder, "work": folder, "forms": ["Carpentras"], "rung": "livre_suivant"}
        absent = step("livre-absent")
        self.assertEqual(hunt.search({q1["id"]: [absent]})[q1["id"]], [])
        self.assertFalse(absent["fait"])
        self.assertNotIn("livre_suivant", q1["echelons"], "a book with nothing to look through climbed the rung")
        table = step("lagrange-1891-comtat")
        found = hunt.search({q1["id"]: [table]})[q1["id"]]
        self.assertTrue(any("Carpentras dépendait" in p.text for p in found))
        self.assertIn("livre_suivant", q1["echelons"])
        self.assertIn("pas d'index", table["comment"])
        self.assertIn("(473-534)", table["comment"])
        short = dict(step("jahn-1874-band-zwei"), forms=["Die"])
        self.assertEqual(hunt.search({q2["id"]: [short]})[q2["id"]], [])
        self.assertFalse(short["fait"])
        self.assertNotIn("livre_suivant", q2["echelons"], "« Die » alone was looked for in a German book")
        text = step("notes-carpentras")
        found = hunt.search({q2["id"]: [text]})[q2["id"]]
        self.assertTrue(any("ville épiscopale" in p.text for p in found))
        self.assertIn("pas de table des matières lisible ; texte du livre : 1 passages", text["comment"])
        with open(os.path.join(hunt.work_dir, "work", "L1", "attempts.jsonl"), encoding="utf-8") as f:
            self.assertEqual([json.loads(line)["tool"] for line in f], ["book-index"] * 4)
        self.assertIn("livre_suivant", q2["echelons"])


class Kinds(unittest.TestCase):
    def test_the_catalogue_kinds_become_the_reports_kinds(self):
        self.assertEqual(chasse.norm_kind("primary (charters)"), "primary")
        self.assertEqual(chasse.norm_kind("scholarly (in copyright)"), "scholarly")
        self.assertEqual(chasse.norm_kind("dev-atlas"), "historian-atlas")
        self.assertEqual(chasse.norm_kind("encyclopaedia"), "encyclopaedia")
        self.assertEqual(chasse.norm_kind("encyclopaedia (signed scholarly article)"), "scholarly")
        self.assertEqual(chasse.norm_kind("website timeline (no sources cited)"), "other")
        self.assertEqual(chasse.norm_kind(None), "other")


if __name__ == "__main__":
    warnings.simplefilter("ignore", ResourceWarning)  # the temporary archives' files and index, closed with their folder
    unittest.main()
