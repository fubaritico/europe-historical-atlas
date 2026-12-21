"""Draw small zones defined in kilometres — a band along a line, a disc round a place — and write them as rings (lon, lat), for what a plate
cannot show at its scale (the English Guyenne of 1400, the Pale of Calais).

  O=/Volumes/Acer/atlas-historien/outils; $O/py zones_km.py <spec.json> <out dir>

spec.json: {"lat_ref": 46, "land": ["FRA", "ESP"], "zones": [{"name": "guyenne-anglaise", "line": [[-0.58, 44.84], [-1.05, 43.71], [-1.47, 43.49]], "width_km": 30},
                                    {"name": "calais", "centre": [1.85, 50.95], "radius_km": 18}]}
A line gives a band of `width_km` each side, ends rounded; a centre gives a disc. Distances are TRUE km at `lat_ref` (the working plane is
Web Mercator, plan_geo.Plane). A zone with "sea_bite_km": 40 also takes the sea in front of its land part, up to that distance (the way a state bites the sea in the plan; the land is the Natural Earth
land of the countries listed under "land"). Writes `<out dir>/<name>.json` as {"ring": [[lon, lat], ...]} (the format extraire_contour.py writes).
shapely, pyproj.
"""
import json
import os
import sys

from shapely.geometry import LineString, Point
from shapely.ops import unary_union

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verifier_calage as V  # noqa: E402


def zone_ring(zone: dict, plane, land=None) -> list:
    """Make one zone's ring in (lon, lat).

    Args:
        zone (dict): a spec entry: either 'line' + 'width_km', or 'centre' + 'radius_km'.
        plane (plan_geo.Plane): converts true km to the working plane.
        land (shapely.geometry.base.BaseGeometry): the land, in the working plane; needed only for a zone with 'sea_bite_km'.

    Returns:
        list: the ring's (lon, lat) vertices.

    Raises:
        ValueError: when the entry is neither a line nor a disc, its size is not positive, a sea bite is asked without the land, or the zone
            comes out in several separate parts.
    """
    if 'line' in zone:
        if zone.get('width_km', 0) <= 0:
            raise ValueError('zone %s: width_km must be positive' % zone.get('name'))
        geom = LineString(PG.ring_to_plane(zone['line'])).buffer(plane.km(zone['width_km']), 32)
    elif 'centre' in zone:
        if zone.get('radius_km', 0) <= 0:
            raise ValueError('zone %s: radius_km must be positive' % zone.get('name'))
        geom = Point(*PG.to_plane(*zone['centre'])).buffer(plane.km(zone['radius_km']), 32)
    else:
        raise ValueError('zone %s is neither a line nor a disc' % zone.get('name'))
    if zone.get('sea_bite_km'):
        if land is None:
            raise ValueError('zone %s asks for a sea bite but no land was given' % zone.get('name'))
        geom = geom.union(geom.intersection(land).buffer(plane.km(zone['sea_bite_km']), 32).difference(land))
    if geom.geom_type == 'MultiPolygon':
        geom = geom.buffer(plane.km(5), 32).buffer(-plane.km(5), 32)          # small gaps between the parts close
        if geom.geom_type == 'MultiPolygon':
            raise ValueError('zone %s is in %d separate parts: a zone is one piece, split it into zones' % (zone.get('name'), len(geom.geoms)))
    return [list(PG.to_deg(x, y)) for x, y in geom.exterior.coords]


def main() -> None:
    """Command line: write one ring file per zone of the spec."""
    spec = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    plane = PG.Plane(spec['lat_ref'])
    land = None
    if spec.get('land'):
        land = unary_union([PG.polygon([tuple(p) for p in r.tolist()]) for c in spec['land'] for r in V.country_rings(c)])
    for zone in spec['zones']:
        ring = zone_ring(zone, plane, land)
        json.dump({'ring': ring, 'points': len(ring)}, open(os.path.join(out, zone['name'] + '.json'), 'w'))
        print('%s : %d points' % (zone['name'], len(ring)))


if __name__ == '__main__':
    main()
