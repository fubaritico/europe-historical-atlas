"""Tests of montrer_pays.Frame: the frame must be the atlas's own — corners and Mercator spacing:
  O=/Volumes/Acer/atlas-historien/outils; $O/py montrer_pays.test.py"""
import math
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import montrer_pays as M  # noqa: E402

META = {'width': 1920, 'height': 1745, 'bbox': {'west': -45, 'south': 11.178401873711783, 'east': 78.75, 'north': 76.84081641443098}}


class FrameTest(unittest.TestCase):
    def setUp(self):
        self.f = M.Frame(META, 1)

    def test_north_west_corner_is_the_origin(self):
        x, y = self.f.to_px(-45, 76.84081641443098)
        self.assertAlmostEqual(x, 0, places=6)
        self.assertAlmostEqual(y, 0, places=6)

    def test_south_east_corner_is_the_far_corner(self):
        x, y = self.f.to_px(78.75, 11.178401873711783)
        self.assertAlmostEqual(x, 1920, places=6)
        self.assertAlmostEqual(y, 1745, places=6)

    def test_x_is_linear_in_longitude(self):
        self.assertAlmostEqual(self.f.to_px(16.875, 50)[0], 960, places=6)           # the middle of -45..78.75

    def test_y_is_mercator_not_linear_in_latitude(self):
        # the middle row is the Mercator middle, which is NOT the latitude middle
        mid_lat = math.degrees(2 * math.atan(math.exp((M.merc_y(76.84081641443098) + M.merc_y(11.178401873711783)) / 2)) - math.pi / 2)
        self.assertAlmostEqual(self.f.to_px(0, mid_lat)[1], 1745 / 2, places=4)
        self.assertGreater(abs(mid_lat - (76.84081641443098 + 11.178401873711783) / 2), 3.0)

    def test_scale_multiplies_the_frame(self):
        x, y = M.Frame(META, 2).to_px(78.75, 11.178401873711783)
        self.assertEqual((round(x), round(y)), (3840, 3490))


if __name__ == '__main__':
    unittest.main()
