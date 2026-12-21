"""Tests of extraire_contour.py on synthetic pictures. Run: `outils/py extraire_contour.test.py`. Needs numpy, pillow, shapely."""
import os
import sys
import unittest

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import extraire_contour as X  # noqa: E402

RED = (220, 30, 40)


def picture(gap=False):
    """A white picture with a closed red square outline (x and y from 100 to 300, 4 px thick), optionally opened by a gap of 5 px along the line."""
    im = Image.new('RGB', (400, 400), (255, 255, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([100, 100, 300, 300], outline=RED, width=4)
    if gap:
        d.rectangle([198, 98, 202, 104], fill=(255, 255, 255))
    return np.asarray(im)


class Mask(unittest.TestCase):
    def test_the_line_is_found_by_its_colour(self):
        mask = X.line_mask(picture(), RED, 60)
        self.assertTrue(mask[100, 150])
        self.assertFalse(mask[200, 200])

    def test_white_paper_is_not_the_line(self):
        self.assertFalse(X.line_mask(picture(), RED, 60)[10, 10])


class Fill(unittest.TestCase):
    def test_the_inside_is_filled_and_the_outside_is_not(self):
        filled = X.fill_inside(X.line_mask(picture(), RED, 60), (200, 200))
        self.assertTrue(filled[200, 200])
        self.assertFalse(filled[50, 50])

    def test_a_gap_in_the_line_stops_with_an_error(self):
        with self.assertRaises(X.OutlineNotClosed):
            X.fill_inside(X.line_mask(picture(gap=True), RED, 60), (200, 200))

    def test_a_seed_on_the_line_is_refused(self):
        with self.assertRaises(ValueError):
            X.fill_inside(X.line_mask(picture(), RED, 60), (100, 150))

    def test_a_seed_outside_the_picture_is_refused(self):
        with self.assertRaises(ValueError):
            X.fill_inside(X.line_mask(picture(), RED, 60), (900, 900))


class CloseGaps(unittest.TestCase):
    def test_a_gap_of_five_pixels_closes_when_the_line_is_thickened_by_four(self):
        mask = X.line_mask(picture(gap=True), RED, 60)
        filled = X.fill_inside(X.close_gaps(mask, 4), (200, 200))
        self.assertTrue(filled[200, 200])

    def test_zero_leaves_the_mask_unchanged(self):
        mask = X.line_mask(picture(), RED, 60)
        self.assertTrue((X.close_gaps(mask, 0) == mask).all())

    def test_a_gap_wider_than_twice_the_thickening_stays_open_with_one(self):
        with self.assertRaises(X.OutlineNotClosed):
            X.fill_inside(X.close_gaps(X.line_mask(picture(gap=True), RED, 60), 1), (200, 200))


class Polygon(unittest.TestCase):
    def test_the_outline_has_the_square_s_area_to_within_the_line_width(self):
        filled = X.fill_inside(X.line_mask(picture(), RED, 60), (200, 200))
        poly = X.mask_to_polygon(filled, 2)
        self.assertAlmostEqual(poly.area, 200 * 200, delta=0.05 * 200 * 200)

    def test_pixel_and_lonlat_are_inverse(self):
        lon, lat = X.pixel_to_lonlat(1300, 1500, '-14,30,50,72', 2600, 3011)
        x, y = X.lonlat_to_pixel(lon, lat, '-14,30,50,72', 2600, 3011)
        self.assertAlmostEqual(x, 1300, delta=1)
        self.assertAlmostEqual(y, 1500, delta=1)


if __name__ == '__main__':
    unittest.main()
