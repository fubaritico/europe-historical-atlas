"""Tests of zones_km.py. Run: `outils/py zones_km.test.py`. Needs shapely, pyproj."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zones_km as Z  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402

PLANE = PG.Plane(47.0)


class Zones(unittest.TestCase):
    def test_a_disc_has_the_true_area_of_its_radius(self):
        ring = Z.zone_ring({'name': 'd', 'centre': [2.0, 47.0], 'radius_km': 20}, PLANE)
        self.assertAlmostEqual(PG.true_area_km2(PG.polygon(ring)), 3.14159 * 20 * 20, delta=0.03 * 1257)

    def test_a_band_is_longer_than_it_is_wide(self):
        ring = Z.zone_ring({'name': 'b', 'line': [[0.0, 47.0], [1.0, 47.0]], 'width_km': 10}, PLANE)
        lons = [p[0] for p in ring]
        lats = [p[1] for p in ring]
        self.assertGreater(max(lons) - min(lons), 1.0)
        self.assertLess(max(lats) - min(lats), 0.4)

    def test_a_sea_bite_adds_sea_in_front_of_the_land_part_and_no_land(self):
        land = PG.polygon([(-2.0, 40.0), (0.0, 40.0), (0.0, 50.0), (-2.0, 50.0)])            # the coast is the meridian 0, sea to the east
        zone = {'name': 'b', 'line': [[-0.1, 45.0], [-0.1, 46.0]], 'width_km': 10, 'sea_bite_km': 40}
        bitten = PG.polygon(Z.zone_ring(zone, PLANE, land))
        plain = PG.polygon(Z.zone_ring({'name': 'b', 'line': zone['line'], 'width_km': 10}, PLANE))
        self.assertGreater(PG.true_area_km2(bitten), PG.true_area_km2(plain) + 1000)
        self.assertAlmostEqual(PG.true_area_km2(bitten.intersection(land)), PG.true_area_km2(plain.intersection(land)), delta=60)

    def test_a_zone_in_two_separate_parts_is_refused(self):
        land = PG.polygon([(-2.0, 40.0), (0.0, 40.0), (0.0, 50.0), (-2.0, 50.0)])
        zone = {'name': 'far', 'line': [[-0.35, 45.0], [-0.35, 46.0]], 'width_km': 5, 'sea_bite_km': 30}      # 20 km of land between the band and the bite
        with self.assertRaises(ValueError):
            Z.zone_ring(zone, PLANE, land)

    def test_a_sea_bite_without_land_is_refused(self):
        with self.assertRaises(ValueError):
            Z.zone_ring({'name': 'b', 'line': [[0, 47], [1, 47]], 'width_km': 10, 'sea_bite_km': 40}, PLANE)

    def test_a_zone_with_no_geometry_is_refused(self):
        with self.assertRaises(ValueError):
            Z.zone_ring({'name': 'x'}, PLANE)

    def test_a_zero_width_is_refused(self):
        with self.assertRaises(ValueError):
            Z.zone_ring({'name': 'x', 'line': [[0, 47], [1, 47]], 'width_km': 0}, PLANE)

    def test_a_zero_radius_is_refused(self):
        with self.assertRaises(ValueError):
            Z.zone_ring({'name': 'x', 'centre': [0, 47], 'radius_km': 0}, PLANE)


if __name__ == '__main__':
    unittest.main()
