"""Tests of plan_geo on known Web Mercator values:
  O=/Volumes/Acer/atlas-historien/outils; $O/py plan_geo.test.py"""
import math
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan_geo as G  # noqa: E402


class Projection(unittest.TestCase):
    def test_the_origin_is_the_origin(self):
        x, y = G.to_plane(0.0, 0.0)
        self.assertAlmostEqual(x, 0.0, places=9)
        self.assertAlmostEqual(y, 0.0, places=9)

    def test_longitude_is_linear_at_the_equator_radius(self):
        x, _ = G.to_plane(90.0, 0.0)
        self.assertAlmostEqual(x, G.EARTH_RADIUS_KM * math.pi / 2, places=6)

    def test_a_known_web_mercator_value(self):
        # EPSG:3857 of (0, 45) is y = 5621521.486 m
        _, y = G.to_plane(0.0, 45.0)
        self.assertAlmostEqual(y * 1000.0, 5621521.486, delta=0.01)

    def test_round_trip_is_exact_over_europe(self):
        for lon, lat in ((-10.0, 36.0), (2.35, 48.85), (30.5, 59.9), (25.0, 70.0), (-8.6, 41.15)):
            back = G.to_deg(*G.to_plane(lon, lat))
            self.assertAlmostEqual(back[0], lon, places=9)
            self.assertAlmostEqual(back[1], lat, places=9)

    def test_a_latitude_beyond_the_projection_raises(self):
        with self.assertRaises(ValueError):
            G.to_plane(0.0, 86.0)

    def test_the_plane_is_conformal_equal_true_distances_are_equal_in_both_directions(self):
        d, lat = 0.01, 60.0
        east = G.to_plane(10.0 + d, lat)[0] - G.to_plane(10.0, lat)[0]                                  # d degrees of longitude
        north = G.to_plane(10.0, lat + d * math.cos(math.radians(lat)))[1] - G.to_plane(10.0, lat)[1]   # the same true distance northward
        self.assertAlmostEqual(east / north, 1.0, delta=2e-3)


class Scale(unittest.TestCase):
    def test_the_scale_is_one_at_the_equator_and_two_at_sixty_degrees(self):
        self.assertAlmostEqual(G.scale_at(0.0), 1.0, places=9)
        self.assertAlmostEqual(G.scale_at(60.0), 2.0, places=9)

    def test_a_plane_length_matches_a_true_length_after_scaling(self):
        # 1 degree of longitude at 60 N is 111.32 * cos(60) true km; in the plane it is 111.32 km: the scale is exactly 1 / cos(60)
        dx = G.to_plane(11.0, 60.0)[0] - G.to_plane(10.0, 60.0)[0]
        true_km = 111.3195 * math.cos(math.radians(60.0))
        self.assertAlmostEqual(dx / true_km, G.scale_at(60.0), delta=1e-3)

    def test_a_plane_converts_lengths_and_areas_both_ways(self):
        p = G.Plane(60.0)
        self.assertAlmostEqual(p.km(1.5), 3.0, places=9)
        self.assertAlmostEqual(p.km2(40.0), 160.0, places=9)
        self.assertAlmostEqual(p.true_km2(p.km2(40.0)), 40.0, places=9)


class Polygons(unittest.TestCase):
    def test_a_ring_comes_back_to_degrees(self):
        ring = [(-9.0, 37.0), (-6.0, 37.0), (-6.0, 42.0), (-9.0, 42.0)]
        back = G.ring_to_deg(G.ring_to_plane(ring))
        for (a, b), (c, d) in zip(ring, back):
            self.assertAlmostEqual(a, c, places=9)
            self.assertAlmostEqual(b, d, places=9)

    def test_a_self_crossing_ring_is_repaired(self):
        bow = [(0.0, 40.0), (2.0, 42.0), (2.0, 40.0), (0.0, 42.0)]
        self.assertTrue(G.polygon(bow).is_valid)

    def test_the_plane_area_of_a_degree_box_is_its_true_area_times_the_scale_squared(self):
        plane = G.polygon([(0, 59), (1, 59), (1, 60), (0, 60)]).area
        true = 111.195 ** 2 * math.cos(math.radians(59.5))              # a degree box is 111.195 km tall and 111.195 x cos(lat) wide
        self.assertAlmostEqual(plane / true / G.scale_at(59.5) ** 2, 1.0, delta=0.02)


class TrueArea(unittest.TestCase):
    def test_a_one_degree_box_at_the_equator_has_its_geodesic_area(self):
        box = G.polygon([(0, 0), (1, 0), (1, 1), (0, 1)])
        self.assertAlmostEqual(G.true_area_km2(box), 12308.0, delta=15.0)           # WGS84: about 12 308 km2

    def test_the_same_box_at_sixty_degrees_is_about_half_as_wide(self):
        south = G.true_area_km2(G.polygon([(0, 0), (1, 0), (1, 1), (0, 1)]))
        north = G.true_area_km2(G.polygon([(0, 59.5), (1, 59.5), (1, 60.5), (0, 60.5)]))
        self.assertAlmostEqual(north / south, math.cos(math.radians(60.0)), delta=0.01)

    def test_a_hole_is_subtracted_and_a_multipolygon_is_summed(self):
        from shapely.geometry import MultiPolygon
        outer = G.polygon([(0, 40), (4, 40), (4, 44), (0, 44)])
        hole = G.polygon([(1, 41), (3, 41), (3, 43), (1, 43)])
        away = G.polygon([(10, 40), (11, 40), (11, 41), (10, 41)])
        self.assertAlmostEqual(G.true_area_km2(outer.difference(hole)), G.true_area_km2(outer) - G.true_area_km2(hole), delta=1.0)
        self.assertAlmostEqual(G.true_area_km2(MultiPolygon([outer, away])), G.true_area_km2(outer) + G.true_area_km2(away), delta=1.0)


if __name__ == '__main__':
    unittest.main()
