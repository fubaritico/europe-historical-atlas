"""Tests of pages_livre.py — literals, a temporary folder and a fake archive.org; nothing is fetched: python3 -I <this file>."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pages_livre as P  # noqa: E402

# Three leaves as archive.org's plain text gives them: no page break, the leaves one after the other.
TEXT = ("THE GOTHIC HISTORY\nOF JORDANES\n\n\nIn the northern part\nof the island the race of the Adogit live\n\n\n"
        "Plate of the island\n\n\n56 THE GOTHIC HISTORY\nThe Screrefennae do not seek grain for food\n")
LEAVES = [["THE", "GOTHIC", "HISTORY", "OF", "JORDANES"], ["In", "the", "northern", "part", "of", "the", "island"],
          [], ["Plate", "of", "the", "island"], ["56", "THE", "GOTHIC", "HISTORY", "The", "Screrefennae"]]
NUMBERS = {"pages": [{"leafNum": 1, "pageNumber": "iii"}, {"leafNum": 2, "pageNumber": "55"}, {"leafNum": 3, "pageNumber": ""},
                     {"leafNum": 4, "pageNumber": ""}, {"leafNum": 5, "pageNumber": "56"}]}


def djvu_xml(leaves):
    """A _djvu.xml with one OBJECT a leaf."""
    objects = "".join("<OBJECT><PARAGRAPH><LINE>%s</LINE></PARAGRAPH></OBJECT>" % "".join("<WORD>%s</WORD>" % w for w in leaf) for leaf in leaves)
    return ("<DjVuXML><BODY>%s</BODY></DjVuXML>" % objects).encode("utf-8")


def book(tmp, text=TEXT, fiche="| trouvé | archive.org gothichistoryofj00jorduoft, le 13/12/2026 |"):
    """A book folder: its texte.txt and its fiche."""
    folder = os.path.join(tmp, "jordanes")
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "texte.txt"), "w", encoding="utf-8", newline="") as f:
        f.write(text)
    with open(os.path.join(folder, "fiche.md"), "w", encoding="utf-8") as f:
        f.write("# Jordanes\n\n| | |\n| --- | --- |\n%s\n" % fiche)
    return folder


def fake_fetch(xml=djvu_xml(LEAVES), numbers=json.dumps(NUMBERS).encode(), stems=("2015.107407.New-History",)):
    """archive.org as the tests want it: the item's file list, its _djvu.xml files and _page_numbers.json."""
    names = [s + "_djvu.xml" for s in stems] + ([stems[-1] + "_page_numbers.json"] if numbers else []) if xml else []
    files = json.dumps({"result": [{"name": n} for n in names]}).encode()

    def fetch(url):
        if url.endswith("/files"):
            return files
        if url.endswith("_djvu.xml"):
            return xml if stems[-1].replace(".", "") in url.replace(".", "") or len(stems) == 1 else djvu_xml([["Another", "volume", "of", "the", "item"]])
        return numbers
    return fetch


class Marks(unittest.TestCase):
    def test_the_oracle_forms_and_this_scripts_forms_are_marks_and_a_citation_is_not(self):
        for line in ("=== page 12 ===", "=== page xiv ===", "=== page sans numéro (feuille 12) ===", "--- p. 14 ---", "[page 15]", "Page 7"):
            self.assertTrue(P.is_mark(line), line)
        for line in ("voir Rey, p. 12 et suivantes", "p. 12", "as said on page 12 of the book", "Chapter 12"):
            self.assertFalse(P.is_mark(line), line)

    def test_the_labels_are_the_printed_number_roman_or_the_leaf(self):
        self.assertEqual(P.page_labels(NUMBERS, 5), ["iii", "55", "sans numéro (feuille 3)", "sans numéro (feuille 4)", "56"])
        self.assertEqual(P.page_labels(None, 2), ["sans numéro (feuille 1)", "sans numéro (feuille 2)"])

    def test_a_number_with_a_superscript_is_no_page_number_and_breaks_nothing(self):
        numbers = {"pages": [{"leafNum": 1, "pageNumber": "7\u00b9"}, {"leafNum": 2, "pageNumber": "8"}]}
        self.assertEqual(P.page_labels(numbers, 2), ["sans numéro (feuille 1)", "8"])
        self.assertEqual(P.printed_numbers(["42\u2075", "text", "43"]), {43})
        self.assertEqual(P.infer_labels([["7\u00b9"], ["8"]], ["77\u00b9", "8"])[1], "8")

    def test_the_archive_identifier_is_read_from_the_fiche(self):
        self.assertEqual(P.archive_id("| trouvé | archive.org gothichistoryofj00jorduoft, le 13/12/2026 |"), "gothichistoryofj00jorduoft")
        self.assertEqual(P.archive_id("| trouvé | https://archive.org/details/hcip-3_20251216 (lot L1) |"), "hcip-3_20251216")
        self.assertIsNone(P.archive_id("| trouvé | dergipark, le 23/11/2026 |"))

    def test_the_free_forms_of_a_fiche_give_candidates_never_a_ticket_or_a_date(self):
        ids = lambda line: P.archive_ids("| trouvé | %s |" % line)
        self.assertEqual(ids("archive.org, `michael-angold-the-byzantine-empire`, le 23/11/2026"), ["michael-angold-the-byzantine-empire"])
        self.assertEqual(ids("archive.org, recherche « storia di cortona » (storiadicortona00unse), lot r3-centre"), ["storiadicortona00unse"])
        self.assertEqual(ids("Internet Archive, identifiant huber-geschichte-osterreichs-v-2, CARTO-653"), ["huber-geschichte-osterreichs-v-2"])
        self.assertEqual(ids("archive.org, title:(rôles gascons), id rlesgascons03mich, CARTO-575 sud-ouest"), ["rlesgascons03mich"])
        self.assertEqual(ids("archive.org, téléchargé par le lot oman-bahrein-barqa de CARTO-619, 02/12/2026"), [])


class Inferred(unittest.TestCase):
    def test_the_printed_numbers_fill_the_leaves_archive_left_unnumbered_and_a_plate_stays_unnumbered(self):
        leaves = [["%d" % (10 + i), "text", "of", "the", "page"] for i in range(8)]
        leaves[4] = ["Plate", "of", "the", "island"]
        leaves[6] = ["a", "page", "whose", "number", "was", "not", "read"]
        labels = P.infer_labels(leaves, P.page_labels(None, 8))
        self.assertEqual(labels[:4], ["10", "11", "12", "13"])
        self.assertEqual(labels[4], "14")  # between two numbered leaves of the same run: the plate is page 14 of the run
        self.assertEqual(labels[6], "16")
        self.assertEqual(labels[7], "17")

    def test_archive_org_wrong_by_one_through_the_book_is_shifted_by_the_printed_numbers(self):
        leaves = [["WARS", "AND", "CONQUESTS", str(105 + i), "text"] for i in range(12)]
        archive = [str(106 + i) for i in range(12)]  # wrong by one, as on Thakur 1967
        self.assertEqual(P.infer_labels(leaves, archive), [str(105 + i) for i in range(12)])

    def test_archive_org_is_kept_when_the_pages_mostly_confirm_it_section_numbers_do_not_move_it(self):
        leaves = [["THE", "GOTHIC", "HISTORY", str(50 + i), "%d." % (14 + i), "text"] for i in range(12)]
        archive = [str(50 + i) for i in range(12)]
        self.assertEqual(P.infer_labels(leaves, archive), archive)

    def test_a_leaf_archive_left_unnumbered_inside_a_run_is_filled_a_plate_breaking_it_is_not(self):
        leaves = [["text"]] * 6
        archive = ["10", "", "12", "13", "", "16"]
        labels = P.infer_labels(leaves, P.page_labels({"pages": [{"leafNum": i + 1, "pageNumber": n} for i, n in enumerate(archive)]}, 6))
        self.assertEqual(labels[:4], ["10", "11", "12", "13"])
        self.assertEqual(labels[4], "sans numéro (feuille 5)")

    def test_a_book_archive_numbers_on_less_than_half_its_leaves_is_completed_from_its_heads(self):
        leaves = [["GANGAS", str(40 + i), "text"] for i in range(10)]
        archive = P.page_labels({"pages": [{"leafNum": 1, "pageNumber": "40"}, {"leafNum": 2, "pageNumber": "41"}]}, 10)
        self.assertEqual(P.infer_labels(leaves, archive), [str(40 + i) for i in range(10)])

    def test_a_shifting_plate_stays_unnumbered_when_the_pages_are_read_on_their_heads(self):
        leaves = [["WARS", str(115 + i), "text"] for i in range(4)] + [["Plate", "II"]] + [["WARS", str(119 + i), "text"] for i in range(3)]
        labels = P.infer_labels(leaves, P.page_labels(None, 8))
        self.assertEqual(labels[:4], ["115", "116", "117", "118"])
        self.assertEqual(labels[4], "sans numéro (feuille 5)")
        self.assertEqual(labels[5:], ["119", "120", "121"])

    def test_a_lone_number_is_not_a_page_number_and_a_roman_label_is_kept(self):
        leaves = [["Preface"], ["1.", "Fleet,", "JA,", "vol.", "xviii,", "1889,", "p.", "229"], ["14", "text"], ["15", "text"]]
        labels = P.infer_labels(leaves, ["xiii", "xiv", "", ""])
        self.assertEqual(labels, ["xiii", "xiv", "14", "15"])

    def test_too_few_numbers_read_leave_the_leaves_unnumbered(self):
        leaves = [["12", "text"], ["no", "number"], ["no", "number"], ["no", "number"]]
        self.assertTrue(all(l.startswith("sans numéro") for l in P.infer_labels(leaves, P.page_labels(None, 4))))


class Laying(unittest.TestCase):
    def test_a_mark_goes_before_each_leaf_and_nothing_else_changes(self):
        marked, missing = P.lay_marks(TEXT, LEAVES, P.page_labels(NUMBERS, 5))
        self.assertEqual(missing, [])
        self.assertEqual(P.strip_marks(marked), TEXT)
        self.assertIn("=== page iii ===\nTHE GOTHIC HISTORY", marked)
        self.assertIn("=== page 55 ===\nIn the northern part", marked)
        self.assertIn("=== page sans numéro (feuille 4) ===\nPlate of the island", marked)
        self.assertIn("=== page 56 ===\n56 THE GOTHIC HISTORY", marked)
        self.assertNotIn("feuille 3", marked)

    def test_a_leaf_not_found_in_the_text_refuses_the_book(self):
        leaves = LEAVES[:2] + [["Words", "this", "book", "never", "had"]] + LEAVES[3:]
        marked, missing = P.lay_marks(TEXT, leaves, P.page_labels(NUMBERS, 5))
        self.assertIsNone(marked)
        self.assertEqual(missing, [3])


class Book(unittest.TestCase):
    def test_an_archive_book_gets_its_pages_and_is_skipped_the_second_time(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = book(tmp)
            res = P.add_pages(folder, fetch_fn=fake_fetch())
            self.assertEqual((res["etat"], res["pages"]), ("fait", 4))
            text = P.read_text(os.path.join(folder, "texte.txt"))
            self.assertEqual(P.strip_marks(text), TEXT)
            self.assertEqual(P.add_pages(folder, fetch_fn=fake_fetch())["etat"], "deja")

    def test_a_trial_writes_nothing_in_the_book(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = book(tmp)
            old = P.ESSAI
            P.ESSAI = os.path.join(tmp, "essai")
            try:
                self.assertEqual(P.add_pages(folder, trial=True, fetch_fn=fake_fetch())["etat"], "fait")
            finally:
                P.ESSAI = old
            self.assertEqual(P.read_text(os.path.join(folder, "texte.txt")), TEXT)
            self.assertTrue(P.has_pages(P.read_text(os.path.join(tmp, "essai", "jordanes", "texte.txt"))))

    def test_a_refused_book_is_left_as_it_was(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = book(tmp)
            res = P.add_pages(folder, fetch_fn=fake_fetch(xml=djvu_xml([["Words", "this", "book", "never", "had"]])))
            self.assertEqual(res["etat"], "refuse")
            self.assertEqual(P.read_text(os.path.join(folder, "texte.txt")), TEXT)

    def test_of_several_volumes_the_one_whose_leaves_are_in_the_text_is_taken(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = book(tmp)
            res = P.add_pages(folder, fetch_fn=fake_fetch(stems=("vol1-other", "vol2-jordanes")))
            self.assertEqual(res["etat"], "fait")

    def test_the_identifier_the_historian_found_is_used_when_the_fiche_has_none(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = book(tmp, fiche="| trouvé | archive.org, téléchargé par un lot |")
            self.assertEqual(P.add_pages(folder, fetch_fn=fake_fetch())["etat"], "pas-archive")
            self.assertEqual(P.add_pages(folder, fetch_fn=fake_fetch(), ident="gothichistoryofj00jorduoft")["etat"], "fait")

    def test_a_book_not_from_archive_or_without_xml_is_said_not_guessed(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(P.add_pages(book(tmp, fiche="| trouvé | dergipark |"), fetch_fn=fake_fetch())["etat"], "pas-archive")
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(P.add_pages(book(tmp), fetch_fn=fake_fetch(xml=None))["etat"], "sans-xml")


class Fetching(unittest.TestCase):
    """archive.org cutting a download half-way (IncompleteRead, 2026-12-16): retried, and a book that fails says so."""

    def setUp(self):
        self.urlopen, self.sleep = P.urllib.request.urlopen, P.time.sleep
        P.time.sleep = lambda seconds: None

    def tearDown(self):
        P.urllib.request.urlopen, P.time.sleep = self.urlopen, self.sleep

    def test_a_download_cut_half_way_is_tried_again(self):
        calls = []

        class Answer:
            def __enter__(self):
                return self

            def __exit__(self, *exc):
                return False

            def read(self):
                calls.append(1)
                if len(calls) == 1:
                    raise P.http.client.IncompleteRead(b"half")
                return b"whole"

        P.urllib.request.urlopen = lambda request, timeout: Answer()
        self.assertEqual(P.fetch("https://archive.org/download/x/x_djvu.xml"), b"whole")
        self.assertEqual(len(calls), 2)

    def test_a_book_whose_download_keeps_failing_is_said_and_the_next_one_goes_on(self):
        def cut(request, timeout):
            raise P.http.client.IncompleteRead(b"half")

        P.urllib.request.urlopen = cut
        with tempfile.TemporaryDirectory() as tmp:
            folder = book(tmp)
            self.assertEqual(P.main(["ajouter", folder, folder]), 1)


if __name__ == "__main__":
    unittest.main()
