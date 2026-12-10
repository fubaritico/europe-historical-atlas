#!/usr/bin/env python3
"""Tests of rien_lu_check.py's pure parts — literals only: python3 -I <this file>."""
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("rien_lu_check", pathlib.Path(__file__).with_name("rien_lu_check.py"))
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)

OUT = """5 passages pour 1 termes.
1. pinho-leal-1873-portugal-antigo-moderno-11
   (absent du catalogue)
   ligne 17084
    … a villa de «Arouca» …
2. pinho-leal-1873-portugal-antigo-moderno-1
   ligne 32920
3. pinho-leal-1873-portugal-antigo-moderno-11
   ligne 2
Un passage n'est jamais une preuve : on le relit dans le livre."""


class RienLu(unittest.TestCase):
    def test_the_works_named_are_read_from_the_oracle_once_each(self):
        self.assertEqual(R.works_in(OUT), ['pinho-leal-1873-portugal-antigo-moderno-11',
                                           'pinho-leal-1873-portugal-antigo-moderno-1'])

    def test_a_passage_line_is_not_a_work(self):
        self.assertEqual(R.works_in("    1. a numbered sentence in a passage"), [])

    def test_a_town_with_every_work_opened_passes(self):
        checked = [{'work': 'a', 'why': 'names the village only in 1870'}, {'work': 'b', 'why': 'no date before 1500'}]
        self.assertEqual(R.unopened(['a', 'b'], checked), [])

    def test_a_town_with_a_work_unopened_is_refused(self):
        self.assertEqual(R.unopened(['a', 'b'], [{'work': 'a', 'why': 'x'}]), ['b'])

    def test_a_work_opened_without_saying_why_counts_as_unopened(self):
        self.assertEqual(R.unopened(['a'], [{'work': 'a', 'why': '  '}]), ['a'])

    def test_no_work_naming_the_town_lets_it_pass(self):
        self.assertEqual(R.unopened([], None), [])


if __name__ == '__main__':
    unittest.main()
