"""Tests of reprojeter_planche.py on synthetic plates. Run: `outils/py reprojeter_planche.test.py`. Needs numpy and pillow."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import reprojeter_planche as R  # noqa: E402

CONE = {'xp': 1000.0, 'yp': -900.0, 'n': 0.8, 'lon0': 15.0, 'rho50': 1500.0, 'b': 40.0}
FRAME = [50, 50, 1950, 1450]


class Mercator(unittest.TestCase):
    def test_inverse_gives_the_latitude_back(self):
        self.assertAlmostEqual(float(R.inv_merc_y(R.merc_y(48.85))), 48.85, places=9)

    def test_the_window_has_the_mercator_aspect(self):
        lon, lat = R.window_grid('0,40,10,50', 1000)
        self.assertEqual(lon.shape, lat.shape)
        self.assertEqual(lon.shape[1], 1000)
        expected = 1000 * (R.merc_y(50) - R.merc_y(40)) / np.radians(10)
        self.assertAlmostEqual(lon.shape[0], expected, delta=1.0)

    def test_the_corners_are_inside_the_window(self):
        lon, lat = R.window_grid('-14,30,50,72', 500)
        self.assertTrue(-14 < lon.min() and lon.max() < 50)
        self.assertTrue(30 < lat.min() and lat.max() < 72)
        self.assertGreater(lat[0, 0], lat[-1, 0])       # north is up


class Sampling(unittest.TestCase):
    def test_inside_the_frame_the_colour_is_the_plate_s(self):
        plate = np.full((1500, 2000, 3), (10, 120, 200), dtype=np.uint8)
        out = R.sample(plate, np.array([[500.0]]), np.array([[500.0]]), FRAME)
        self.assertEqual(tuple(out[0, 0]), (10, 120, 200))

    def test_outside_the_frame_the_pixel_is_white(self):
        plate = np.zeros((1500, 2000, 3), dtype=np.uint8)
        out = R.sample(plate, np.array([[10.0]]), np.array([[500.0]]), FRAME)
        self.assertEqual(tuple(out[0, 0]), (255, 255, 255))

    def test_outside_the_frame_a_tinted_pixel_is_kept_because_the_map_overflows(self):
        plate = np.full((1500, 2000, 3), (245, 240, 225), dtype=np.uint8)
        plate[500, 10] = (200, 90, 90)
        out = R.sample(plate, np.array([[10.0, 11.0]]), np.array([[500.0, 500.0]]), FRAME)
        self.assertEqual(tuple(out[0, 0]), (200, 90, 90))
        self.assertEqual(tuple(out[0, 1]), (255, 255, 255))

    def test_beyond_the_sheet_the_pixel_is_white(self):
        plate = np.full((1500, 2000, 3), (200, 90, 90), dtype=np.uint8)
        out = R.sample(plate, np.array([[-50.0]]), np.array([[500.0]]), FRAME)
        self.assertEqual(tuple(out[0, 0]), (255, 255, 255))

    def test_a_pixel_between_two_columns_is_their_mean(self):
        plate = np.zeros((1500, 2000, 3), dtype=np.uint8)
        plate[:, 501:] = 200
        out = R.sample(plate, np.array([[500.5]]), np.array([[500.0]]), FRAME)
        self.assertAlmostEqual(int(out[0, 0, 0]), 100, delta=1)


class ExclusionAndOverflow(unittest.TestCase):
    def test_a_pixel_inside_an_excluded_rectangle_is_white(self):
        plate = np.full((1500, 2000, 3), (10, 120, 200), dtype=np.uint8)
        out = R.sample(plate, np.array([[500.0, 900.0]]), np.array([[500.0, 500.0]]), FRAME, exclude=[[400, 400, 600, 600]])
        self.assertEqual(tuple(out[0, 0]), (255, 255, 255))
        self.assertEqual(tuple(out[0, 1]), (10, 120, 200))

    def test_without_overflow_a_tinted_pixel_outside_the_frame_is_white(self):
        plate = np.full((1500, 2000, 3), (245, 240, 225), dtype=np.uint8)
        plate[500, 10] = (200, 90, 90)
        out = R.sample(plate, np.array([[10.0]]), np.array([[500.0]]), FRAME, overflow=False)
        self.assertEqual(tuple(out[0, 0]), (255, 255, 255))

    def test_without_overflow_the_inside_of_the_frame_is_still_read(self):
        plate = np.full((1500, 2000, 3), (10, 120, 200), dtype=np.uint8)
        out = R.sample(plate, np.array([[500.0]]), np.array([[500.0]]), FRAME, overflow=False)
        self.assertEqual(tuple(out[0, 0]), (10, 120, 200))


class Reprojection(unittest.TestCase):
    def test_a_projection_function_is_used_as_the_cone_is(self):
        plate = np.zeros((1500, 2000, 3), dtype=np.uint8)
        plate[:, 1000:] = (10, 120, 200)
        out = R.reproject(lambda lon, lat: (lon * 100.0 + 500.0, lat * 0.0 + 700.0), plate, '4,40,6,42', 200, FRAME)
        self.assertEqual(tuple(out[out.shape[0] // 2, 10]), (0, 0, 0))        # lon ~4.05 -> x 905: left of the colour
        self.assertEqual(tuple(out[out.shape[0] // 2, -10]), (10, 120, 200))  # lon ~5.95 -> x 1095: right of it


    def test_a_place_goes_where_the_cone_says(self):
        from_plate = np.zeros((1500, 2000, 3), dtype=np.uint8)
        x, y = R.C.project(CONE, 12.0, 47.0)
        from_plate[int(round(y)) - 3:int(round(y)) + 4, int(round(x)) - 3:int(round(x)) + 4] = (255, 0, 0)
        out = R.reproject(CONE, from_plate, '5,40,20,52', 600, FRAME)
        rows, cols = np.where((out[..., 0] == 255) & (out[..., 1] == 0))
        self.assertGreater(len(rows), 0)
        lon, lat = R.window_grid('5,40,20,52', 600)
        self.assertAlmostEqual(float(lon[int(rows.mean()), int(cols.mean())]), 12.0, delta=0.3)
        self.assertAlmostEqual(float(lat[int(rows.mean()), int(cols.mean())]), 47.0, delta=0.3)


if __name__ == '__main__':
    unittest.main()
