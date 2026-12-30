"""Tests of chasse_noms.py's cleaning of Wikidata's labels (the verification of 2026-12-15, on the labels the hunt of
G2-burgondes had cached): a label's disambiguation cut, a territory named in a language of no book left out, the words for
« kingdom » never a stem, a stem only in the books' script: python3 -I <this file>.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chasse_noms as N  # noqa: E402

BURGUNDIANS = ["Kingdom of the Burgundians", "Kraljevstvo Burgunda", "Regne de Borgonya", "Rouantelezh Kentañ ar Vurgonded",
               "Burgundische Königreiche", "Regno dei Burgundi", "royaume des Burgondes", "Burgundska kraljevina",
               "Burgundiarren Erresuma", "Kerajaan Burgundian", "Koninkrijk der Bourgondiërs", "Βασίλειο των Βουργουνδών"]
VISIGOTHS = ["Westgotenreich", "Visigothic Kingdom", "Reĝlando de la Visigotoj", "reino visigodo", "Läänegootide kuningriik",
             "Bisigodoen Erresuma", "Visigoottien valtakunta", "royaume des Wisigoths", "Fisigoatyske Ryk", "Kerajaan Visigoth"]


class Labels(unittest.TestCase):
    def test_a_labels_disambiguation_is_cut(self):
        for label, name in (("Sion i Sveits", "Sion"), ("Sion, Uswisi", "Sion"), ("Apt (France)", "Apt"),
                            ("Valence, France", "Valence"), ("Die, Drôme", "Die"), ("Belley vald", "Belley"),
                            ("Nevers (stad)", "Nevers")):
            self.assertEqual(N.clean_label(label), name)

    def test_a_real_name_is_kept_whole(self):
        for label in ("Sant Pere i Sant Pau", "Dea Augusta Vocontiorum", "royaume des Burgondes", "Regne de Borgonya",
                      "Saint-Martin-des-Vignes"):
            self.assertEqual(N.clean_label(label), label)

    def test_a_territory_named_in_a_language_of_no_book_is_left_out(self):
        for label in ("Kraljevstvo Burgunda", "Burgundska kraljevina", "Läänegootide kuningriik", "Visigoottien valtakunta",
                      "Fisigoatyske Ryk", "Kerajaan Burgundian", "Koninkrijk der Bourgondiërs", "Reĝlando de la Visigotoj",
                      "Burgundiarren Erresuma"):
            self.assertIsNone(N.clean_label(label), label)

    def test_the_search_forms_hold_no_disambiguation_and_no_foreign_kingdom(self):
        forms = N.search_forms("Sion", ["Sion i Sveits", "Sion, Uswisi", "Sitten", "Sedunum"])
        self.assertEqual(forms[:3], ["Sion", "Sitten", "Sedunum"])
        self.assertFalse([f for f in forms if " i " in f or "," in f])
        forms = N.search_forms("royaume des Burgondes", BURGUNDIANS)
        self.assertFalse([f for f in forms if "ralj" in f or "Kerajaan" in f or "Koninkrijk" in f])
        self.assertIn("Regno dei Burgundi", forms, "Italian is a language of the books")


class Stems(unittest.TestCase):
    def test_the_word_for_kingdom_is_never_a_stem_in_any_language(self):
        stems = N.key_stems(BURGUNDIANS)
        for bad in ("Kraljevs*", "Regne*", "Rouantel*", "Kerajaa*", "Konink*"):
            self.assertNotIn(bad, stems)
        self.assertEqual(stems[0], "Burgundi*")

    def test_a_letter_beyond_latin_one_does_not_cut_a_word(self):
        stems = N.key_stems(VISIGOTHS)
        self.assertNotIn("lando*", stems, "« Reĝlando » was cut at « ĝ »")
        self.assertNotIn("reino*", stems)
        self.assertEqual(stems[:2], ["Westgo*", "Visigot*"])

    def test_a_stem_is_only_in_the_books_script(self):
        stems = N.key_stems(["Grenoble", "Γκρενόμπλ", "그르노블", "გრენობლი"])
        self.assertEqual(stems, ["Greno*"])


if __name__ == "__main__":
    unittest.main()
