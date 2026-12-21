"""Tests of sync_cms.py: what a map of the cartothèque becomes in the CMS (CMS-711 fields). Run: `outils/py sync_cms.test.py`."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sync_cms as S  # noqa: E402


def row(**k):
    r = {"fichier": "cartotheque/100/europe/mcevedy-ancient-p0079.jpg", "titre": "A.D. 14",
         "auteur": "Colin McEvedy", "ouvrage": "The Penguin Atlas of Ancient History (Penguin Books, 1967)",
         "page": "p. 79", "debut": "14", "fin": "14", "licence": "sous droit — lue, jamais calquée",
         "calquable": "non", "source": "/Volumes/Acer/atlas-historien/atlas et livres/atlases/PDFs/penguin.pdf, page 79",
         "trouvee_par": "B1"}
    r.update(k)
    return r


def base_of(r):
    """The base's record of a row, as read_base returns it."""
    return {S.key_of(r): (8237, S.flat(S.data_of(r)))}


class HappyPath(unittest.TestCase):
    def test_the_reader_sees_the_work_and_the_page(self):
        self.assertEqual(S.data_of(row())["citation"], "The Penguin Atlas of Ancient History (Penguin Books, 1967), p. 79")

    def test_the_path_of_the_disk_goes_in_meta_only(self):
        d = S.data_of(row())
        self.assertEqual(d["meta"]["path"], "/Volumes/Acer/atlas-historien/atlas et livres/atlases/PDFs/penguin.pdf, page 79")
        self.assertNotIn("/Volumes", d["citation"])

    def test_meta_provenance_starts_with_the_cartotheque_key(self):
        self.assertTrue(S.data_of(row())["meta"]["provenance"].startswith(S.key_of(row())))


class Variants(unittest.TestCase):
    def test_the_reader_link_is_the_address_alone(self):
        self.assertEqual(S.public_url("https://commons.wikimedia.org/wiki/File:X.svg (copie de /Volumes/Acer/x.png)"),
                         "https://commons.wikimedia.org/wiki/File:X.svg")

    def test_a_path_of_the_disk_gives_no_reader_link(self):
        self.assertIsNone(S.data_of(row())["url"])

    def test_licences_are_read_with_their_version(self):
        self.assertEqual(S.licence_of("CC BY-NC-SA 3.0 (David Rumsey Map Collection)"), ("cc-by-nc-sa", "3.0"))
        self.assertEqual(S.licence_of("CC BY 2.5"), ("cc-by", "2.5"))
        self.assertEqual(S.licence_of("sous droit — lue, jamais calquée"), ("all-rights-reserved", ""))
        self.assertEqual(S.licence_of("Public domain"), ("public-domain", ""))
        self.assertEqual(S.licence_of("CC0"), ("cc0", ""))

    def test_a_map_over_several_years_has_its_end_year(self):
        self.assertEqual(S.data_of(row(debut="1361", fin="1404"))["depictsTo"], 1404)

    def test_a_work_without_page_is_cited_alone(self):
        self.assertEqual(S.citation(row(page="—")), "The Penguin Atlas of Ancient History (Penguin Books, 1967)")


class ManagedErrors(unittest.TestCase):
    def test_an_unknown_licence_stops_with_its_text(self):
        with self.assertRaisesRegex(ValueError, "licence illisible"):
            S.licence_of("inconnue")

    def test_a_year_zero_is_refused(self):
        with self.assertRaisesRegex(ValueError, "année zéro"):
            S.data_of(row(debut="0", fin="0"))


class UnmanagedErrors(unittest.TestCase):
    def test_a_non_numeric_year_raises(self):
        with self.assertRaises(ValueError):
            S.data_of(row(debut="vers 1400"))


class EdgeCases(unittest.TestCase):
    def test_a_map_the_base_lacks_is_created_with_its_key_as_match(self):
        ops = S.build([row()], {})
        self.assertEqual((ops[0]["op"], ops[0]["match"]), ("create", {"meta.provenance": {"contains": S.key_of(row())}}))

    def test_a_map_equal_to_the_base_sends_nothing(self):
        self.assertEqual(S.build([row()], base_of(row())), [])

    def test_a_map_that_differs_is_updated_by_its_id(self):
        base = base_of(row())
        base[S.key_of(row())][1]["citation"] = "/Volumes/Acer/…"
        ops = S.build([row()], base)
        self.assertEqual((ops[0]["op"], ops[0]["id"]), ("update", 8237))

    def test_a_map_entered_by_hand_is_neither_created_nor_overwritten(self):
        r = row(source="https://commons.wikimedia.org/wiki/File:HRR_1400.png")
        self.assertEqual(S.build([r], {}, frozenset({r["source"]})), [])

    def test_none_and_empty_are_the_same(self):
        self.assertFalse(S.differs({"depictsTo": None}, {"depictsTo": ""}))

    def test_two_maps_of_one_page_are_two_sources(self):
        self.assertEqual(len(S.build([row(page="carte 28"), row(page="carte 29")], {})), 2)

    def test_before_our_era_the_year_is_negative(self):
        self.assertEqual(S.data_of(row(debut="-431", fin="-404"))["depictsFrom"], -431)


if __name__ == "__main__":
    unittest.main()
