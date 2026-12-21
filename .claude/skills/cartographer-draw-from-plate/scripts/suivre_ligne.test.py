"""Tests of suivre_ligne.follow_ring on a SYNTHETIC line (a square with a gap), so the true answer is known:
  O=/Volumes/Acer/atlas-historien/outils; $O/py suivre_ligne.test.py"""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import suivre_ligne as S  # noqa: E402


def square_mask(gap=False):
    """A 200 x 200 mask with a square line (x, y in 50..150, 2 px thick); optionally a 10 px gap in the top side."""
    m = np.zeros((200, 200), bool)
    m[50:52, 50:150] = True
    m[148:150, 50:150] = True
    m[50:150, 50:52] = True
    m[50:150, 148:150] = True
    if gap:
        m[50:52, 95:105] = False
    return m


GUESS = [(46, 46), (154, 46), (154, 154), (46, 154)]        # 4 px outside the true square on every side


class Follow(unittest.TestCase):
    def test_the_path_lands_on_the_line_not_on_the_guess(self):
        path, _ = S.follow_ring(square_mask(), GUESS, radius=10, step=10)
        on = np.mean([square_mask()[y, x] for x, y in path])
        self.assertGreater(on, 0.9)

    def test_a_gap_is_reported_as_a_stretch_with_low_coverage(self):
        _, coverage = S.follow_ring(square_mask(gap=True), GUESS, radius=10, step=10)
        self.assertLess(min(c for _, c in coverage), 0.95)
        self.assertGreater(np.mean([c for _, c in coverage]), 0.8)

    def test_the_path_does_not_shortcut_through_a_line_outside_the_corridor(self):
        # a gap in the top side, and an inner line 6 px below it: crossing the gap by that inner line is CHEAPER than straight,
        # so without the corridor the path dips onto it; with the corridor (radius 6 around the guess) it must stay up
        m = square_mask(gap=True)
        m[56:58, 80:120] = True
        path, _ = S.follow_ring(m, GUESS, radius=6, step=10)
        self.assertTrue(all(y <= 53 for x, y in path if 85 <= x <= 115 and y < 100))

    def test_the_path_closes_the_ring_around_the_whole_square(self):
        path, _ = S.follow_ring(square_mask(), GUESS, radius=10, step=10)
        xs, ys = [p[0] for p in path], [p[1] for p in path]
        self.assertTrue(min(xs) <= 52 and max(xs) >= 148 and min(ys) <= 52 and max(ys) >= 148)


if __name__ == '__main__':
    unittest.main()
