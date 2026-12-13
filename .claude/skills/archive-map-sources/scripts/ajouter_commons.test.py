"""Tests of ajouter_commons.py: the pure parts (the name, the stem, the licence). Run: `outils/py ajouter_commons.test.py`."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ajouter_commons as A  # noqa: E402


class HappyPath(unittest.TestCase):
    def test_a_commons_page_link_gives_its_file_name(self):
        self.assertEqual(A.file_name("https://commons.wikimedia.org/wiki/File:RomanEmpire500AD.jpg"), "RomanEmpire500AD.jpg")

    def test_the_stem_is_lower_case_ascii_with_hyphens(self):
        self.assertEqual(A.stem("Eastern Roman Empire 476.png"), "commons-eastern-roman-empire-476")


class Variants(unittest.TestCase):
    def test_a_wikipedia_media_link_gives_its_file_name(self):
        self.assertEqual(A.file_name("https://en.wikipedia.org/wiki/Ostrogothic_Kingdom#/media/File:Ostrogoths.jpg"),
                         "Ostrogoths.jpg")

    def test_a_bare_name_with_underscores_reads_as_spaces(self):
        self.assertEqual(A.file_name("Europe_en_500.pdf"), "Europe en 500.pdf")

    def test_an_encoded_link_is_decoded(self):
        self.assertEqual(A.file_name("https://commons.wikimedia.org/wiki/File:Th%C3%A9odoric.png"), "Théodoric.png")

    def test_open_licences_are_traceable(self):
        for lic in ("CC BY-SA 4.0", "CC BY 2.5", "CC0", "Public domain"):
            self.assertEqual(A.calquable(lic), "oui", lic)


class ManagedErrors(unittest.TestCase):
    def test_nc_and_nd_licences_are_not_traceable(self):
        for lic in ("CC BY-NC-SA 3.0", "CC BY-ND 4.0", "CC BY-NC 2.0"):
            self.assertEqual(A.calquable(lic), "non", lic)

    def test_an_unknown_licence_is_not_traceable(self):
        self.assertEqual(A.calquable("inconnue"), "non")


class UnmanagedErrors(unittest.TestCase):
    def test_metadata_html_is_reduced_to_one_line_of_text(self):
        self.assertEqual(A.plain('<a href="x">Tataryn</a>\n et <b>al</b>'), "Tataryn et al")

    def test_missing_metadata_is_empty_text(self):
        self.assertEqual(A.plain(None), "")


class EdgeCases(unittest.TestCase):
    def test_accents_are_dropped_from_the_stem(self):
        self.assertEqual(A.stem("Théodoric à Ravenne.jpg"), "commons-thodoric-ravenne")

    def test_a_svg_keeps_its_name_without_extension_in_the_stem(self):
        self.assertEqual(A.stem("Alter Orient 0500AD.svg"), "commons-alter-orient-0500ad")


if __name__ == "__main__":
    unittest.main()
