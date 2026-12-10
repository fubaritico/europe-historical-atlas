"""Tests of rendre_plan.py: the pure parts (outline width, depth of a vassal). Run: `outils/py rendre_plan.test.py`."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rendre_plan as R  # noqa: E402


class Width(unittest.TestCase):
    def test_defaults_are_four_for_a_sovereign_and_two_for_a_vassal(self):
        self.assertEqual(R.outline_width(False, 0), 4)
        self.assertEqual(R.outline_width(True, 0), 2)

    def test_a_width_asked_for_applies_to_both(self):
        self.assertEqual(R.outline_width(False, 1), 1)
        self.assertEqual(R.outline_width(True, 1), 1)


class Depth(unittest.TestCase):
    def test_a_sovereign_has_depth_zero_and_its_vassal_one(self):
        reg = {'a': {'suzerain': None}, 'b': {'suzerain': 'a'}}
        self.assertEqual(R.depth(reg, 'a'), 0)
        self.assertEqual(R.depth(reg, 'b'), 1)


if __name__ == '__main__':
    unittest.main()
