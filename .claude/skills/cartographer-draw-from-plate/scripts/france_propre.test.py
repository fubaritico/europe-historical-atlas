"""Tests of france_propre.py: the cutting of a state's land. Run: `outils/py france_propre.test.py`. Needs shapely, pyproj."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import france_propre as F  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402

PLANE = PG.Plane(47.0)


def square(lon, lat, size):
    return PG.polygon([(lon, lat), (lon + size, lat), (lon + size, lat + size), (lon, lat + size), (lon, lat)])


class Carve(unittest.TestCase):
    def test_a_neighbour_s_outline_is_taken_out_and_the_border_is_shared(self):
        country, neighbour = square(0, 40, 4.0), square(2, 40, 4.0)
        land, _ = F.carve(country, [neighbour], {})
        self.assertAlmostEqual(PG.true_area_km2(land), PG.true_area_km2(country) / 2, delta=0.01 * PG.true_area_km2(country))
        self.assertAlmostEqual(land.intersection(neighbour).area, 0.0, places=3)

    def test_an_enclave_is_cut_out_and_kept_as_its_own_land(self):
        country = square(0, 40, 4.0)
        zone = F.enclave_zone({'name': 'e', 'centre': [1.0, 41.0], 'radius_km': 20}, PLANE)
        land, enclaves = F.carve(country, [], {'e': zone})
        self.assertAlmostEqual(land.area + enclaves['e'].area, country.area, delta=1e-6 * country.area)
        self.assertGreater(enclaves['e'].area, 0)

    def test_an_enclave_outside_the_country_is_empty(self):
        zone = F.enclave_zone({'name': 'e', 'centre': [30.0, 41.0], 'radius_km': 20}, PLANE)
        _, enclaves = F.carve(square(0, 40, 4.0), [], {'e': zone})
        self.assertTrue(enclaves['e'].is_empty)

    def test_an_enclave_that_is_neither_a_line_nor_a_disc_is_refused(self):
        with self.assertRaises(ValueError):
            F.enclave_zone({'name': 'x'}, PLANE)


class Parts(unittest.TestCase):
    def test_parts_come_largest_first_and_an_empty_geometry_has_none(self):
        both = square(0, 40, 4.0).union(square(10, 40, 1.0))
        self.assertGreater(F.parts(both)[0].area, F.parts(both)[1].area)
        self.assertEqual(F.parts(square(0, 0, 1.0).difference(square(0, 0, 2.0))), [])

    def test_a_ring_goes_back_to_degrees(self):
        ring = F.ring_of(square(2.0, 46.0, 1.0))
        self.assertAlmostEqual(min(p[0] for p in ring), 2.0, places=6)


if __name__ == '__main__':
    unittest.main()
