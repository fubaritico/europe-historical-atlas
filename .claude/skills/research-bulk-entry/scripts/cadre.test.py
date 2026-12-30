"""Tests of cadre.py's pure parts — literals only: python3 -I <this file>."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cadre  # noqa: E402

FRAME = [
    {'qid': 'Q142', 'name': 'France', 'keys': ['france', 'bretagne'], 'maps': ''},
    {'qid': 'Q183', 'name': 'Empire', 'keys': ['bavière', 'ile-de-france-empire'], 'maps': ''},
]


class Keys(unittest.TestCase):
    def test_a_whole_word_matches(self):
        self.assertTrue(cadre.key_in('france', 'comté en france du nord'))

    def test_a_substring_of_a_longer_word_does_not(self):
        self.assertFalse(cadre.key_in('mark', 'denmark'))

    def test_a_hyphen_bounds_a_word(self):
        self.assertTrue(cadre.key_in('france', 'ile-de-france'))


class Tagging(unittest.TestCase):
    def test_one_match_tags_the_place(self):
        lot = {'district': '', 'places': [{'name': 'Rennes', 'region': 'Bretagne'}]}
        self.assertEqual(cadre.tag_lot(lot, FRAME), (1, [], []))
        self.assertEqual((lot['places'][0]['expectedMacroQid'], lot['places'][0]['expectedMacroTerritory']), ('Q142', 'France'))

    def test_no_match_is_reported_and_left_untagged(self):
        lot = {'places': [{'name': 'Lund', 'region': 'Scanie'}]}
        self.assertEqual(cadre.tag_lot(lot, FRAME), (0, ['Lund'], []))
        self.assertNotIn('expectedMacroQid', lot['places'][0])

    def test_two_territories_for_one_place_is_ambiguous_not_first_wins(self):
        lot = {'places': [{'name': 'Landshut', 'region': 'Bavière', 'district': 'marche de France'}]}
        tagged, untagged, ambiguous = cadre.tag_lot(lot, FRAME)
        self.assertEqual((tagged, untagged, len(ambiguous)), (0, [], 1))
        self.assertNotIn('expectedMacroQid', lot['places'][0])


if __name__ == '__main__':
    unittest.main()
