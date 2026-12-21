"""Tests of classer_teintes.py on synthetic pictures. Run: `outils/py classer_teintes.test.py`. Needs numpy, pillow, shapely."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import classer_teintes as T  # noqa: E402

GREEN, PEACH, SEA = (200, 222, 194), (225, 191, 153), (254, 250, 231)


def picture():
    """Left half green, right half peach, a white sea strip at the top."""
    img = np.zeros((100, 200, 3), dtype=np.uint8)
    img[:] = SEA
    img[20:, :100] = GREEN
    img[20:, 100:] = PEACH
    return img


class Region(unittest.TestCase):
    def test_the_region_is_the_tint_connected_to_the_seed(self):
        limit = np.ones((100, 200), bool)
        region, centre = T.tint_region(picture(), (50, 50), 20.0, limit)
        self.assertTrue(region[50, 10] and not region[50, 150] and not region[5, 50])
        self.assertEqual(centre, GREEN)

    def test_a_limit_cuts_the_region(self):
        limit = np.zeros((100, 200), bool)
        limit[:, :60] = True
        region, _ = T.tint_region(picture(), (30, 50), 20.0, limit)
        self.assertFalse(region[50, 80])
        self.assertTrue(region[50, 30])

    def test_a_seed_outside_the_limit_is_refused(self):
        limit = np.zeros((100, 200), bool)
        with self.assertRaises(ValueError):
            T.tint_region(picture(), (50, 50), 20.0, limit)

    def test_a_tint_far_from_the_seed_is_not_taken_even_if_close_in_colour(self):
        img = picture()
        img[20:30, 150:160] = GREEN                      # a green patch over there, not connected
        region, _ = T.tint_region(img, (50, 50), 20.0, np.ones((100, 200), bool))
        self.assertFalse(region[25, 155])


class Green(unittest.TestCase):
    def test_green_is_kept_and_peach_and_white_are_not(self):
        mask = T.green_mask(picture(), 8)
        self.assertTrue(mask[50, 10])
        self.assertFalse(mask[50, 150])
        self.assertFalse(mask[5, 50])

    def test_a_darker_green_is_still_green(self):
        img = picture()
        img[50, 10] = (170, 200, 165)
        self.assertTrue(T.green_mask(img, 8)[50, 10])

    def test_ink_is_not_green(self):
        img = picture()
        img[50, 10] = (60, 90, 55)
        self.assertFalse(T.green_mask(img, 8)[50, 10])

    def test_the_region_by_green_ignores_a_darker_shade_inside(self):
        img = picture()
        img[40:60, 30:40] = (170, 200, 165)
        region, _ = T.tint_region(img, (50, 50), 5.0, np.ones((100, 200), bool), green_margin=8)
        self.assertTrue(region[50, 35])


class Peach(unittest.TestCase):
    def test_peach_is_kept_and_green_yellow_and_white_are_not(self):
        img = picture()
        img[50, 5] = (240, 235, 170)                    # Castile's yellow
        mask = T.peach_mask(img)
        self.assertTrue(mask[50, 150])
        self.assertFalse(mask[50, 10] or mask[50, 5] or mask[5, 50])

    def test_a_region_with_peach_reaches_across_a_green_peach_border(self):
        region, _ = T.tint_region(picture(), (50, 50), 5.0, np.ones((100, 200), bool), green_margin=8, with_peach=True)
        self.assertTrue(region[50, 150])

    def test_without_peach_the_region_stops_at_the_border(self):
        region, _ = T.tint_region(picture(), (50, 50), 5.0, np.ones((100, 200), bool), green_margin=8)
        self.assertFalse(region[50, 150])


class Close(unittest.TestCase):
    def u_shape(self, gap):
        return T.Polygon([(0, 0), (40, 0), (40, 40), (20 + gap / 2, 40), (20 + gap / 2, 10), (20 - gap / 2, 10), (20 - gap / 2, 40), (0, 40)])

    def test_a_narrow_notch_is_filled(self):
        closed = T.close_polygon(self.u_shape(3), 3)
        self.assertGreater(closed.area, self.u_shape(3).area + 3 * 25)

    def test_a_wide_gap_stays_open(self):
        shape = self.u_shape(16)
        self.assertAlmostEqual(T.close_polygon(shape, 3).area, shape.area, delta=0.03 * shape.area)

    def test_zero_radius_changes_nothing(self):
        shape = self.u_shape(3)
        self.assertEqual(T.close_polygon(shape, 0).area, shape.area)


class Limit(unittest.TestCase):
    def test_the_rings_are_filled_and_widened(self):
        ring = [(40, 40), (60, 40), (60, 60), (40, 60)]
        narrow = T.limit_mask((100, 100), [ring], 0)
        wide = T.limit_mask((100, 100), [ring], 5.0)
        self.assertTrue(narrow[50, 50] and not narrow[50, 66])
        self.assertTrue(wide[50, 64])
        self.assertFalse(wide[35, 35])                  # round, not square: 7 px from the corner, outside a 5 px buffer
        self.assertTrue(wide[37, 37])

    def test_no_ring_gives_an_empty_limit(self):
        self.assertFalse(T.limit_mask((10, 10), [], 3).any())


if __name__ == '__main__':
    unittest.main()
