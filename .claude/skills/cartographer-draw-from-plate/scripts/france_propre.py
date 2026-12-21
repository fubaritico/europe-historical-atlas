"""Draw a state from a real map of its country, clean, with its English (or other) enclaves carved out and the sea shared by the nearest shore.

  O=/Volumes/Acer/atlas-historien/outils; $O/py france_propre.py <spec.json>

spec.json:
  {"country": "FRA", "state_id": "royaume-de-france", "lat_ref": 47, "sea_km": 20, "out": "<dir>",
   "exclude_admin1": ["Corse-du-Sud", "Haute-Corse", "Pyrénées-Orientales", "Guadeloupe", ...],     # parts of today's country that are not the state
   "minus": ["<ring json>", ...],                                       # the neighbours' outlines (the Holy Roman Empire's red line)
   "enclaves": [{"name": "guyenne-anglaise", "line": [[lon, lat], ...], "width_km": 25} | {"name": "calais", "centre": [lon, lat], "radius_km": 18}],
   "land_countries": ["FRA", "ESP", "GBR", ...]}                        # all the land that keeps a bite out of another country's land

Why a real map and not the plate's tint: the tint's edge is ragged (hills, stipple, rivers); a country's own outline is clean. The plate
still decides what the state is NOT (the outline the plate prints for its neighbour). Land first: the country, minus the excluded
districts, minus the neighbours' outlines, minus the enclaves' land. Then mordre_mer.bite_sea gives every land piece the sea nearest to it, up
to `sea_km`, so the sea margin is a band perpendicular to the coast, for the state and for each enclave alike.
Writes `<out>/<state>-N.json` and `<out>/<enclave name>.json`, each {"ring": [[lon, lat], ...]} like extraire_contour.py. shapely, pyproj.
"""
import json
import os
import sys

from shapely.geometry import LineString, Point, shape
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mordre_mer as MB  # noqa: E402
import verifier_calage as V  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402


def to_plane(geom):
    """Move a shapely geometry in (lon, lat) to the working plane (outer rings only: holes of a country are not the state's business).

    Args:
        geom (shapely.geometry.base.BaseGeometry): a Polygon or MultiPolygon in degrees.

    Returns:
        shapely.geometry.base.BaseGeometry: the same shape in the plane's kilometres.
    """
    parts = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]
    return unary_union([PG.polygon(list(p.exterior.coords)) for p in parts])


def country_land(adm0: str, exclude: list):
    """Read a country from Natural Earth admin-1, without the districts named.

    Args:
        adm0 (str): Natural Earth adm0_a3, e.g. 'FRA'.
        exclude (list): admin-1 names left out.

    Returns:
        shapely.geometry.base.BaseGeometry: the country's land in the plane, in km.
    """
    feats = [f for f in json.load(open(V.NE, encoding='utf-8'))['features']
             if f['properties'].get('adm0_a3') == adm0 and f['properties'].get('name') not in exclude]
    return to_plane(unary_union([shape(f['geometry']) for f in feats]))


def enclave_zone(spec: dict, plane):
    """Make an enclave's zone, in the plane: a band along a line or a disc round a place.

    Args:
        spec (dict): 'line' + 'width_km' or 'centre' + 'radius_km'.
        plane (plan_geo.Plane): converts true km to the plane.

    Returns:
        shapely.geometry.base.BaseGeometry: the zone.

    Raises:
        ValueError: when the entry is neither a line nor a disc.
    """
    if 'line' in spec:
        return LineString(PG.ring_to_plane(spec['line'])).buffer(plane.km(spec['width_km']), 32)
    if 'centre' in spec:
        return Point(*PG.to_plane(*spec['centre'])).buffer(plane.km(spec['radius_km']), 32)
    raise ValueError('enclave %s is neither a line nor a disc' % spec.get('name'))


def carve(country_geom, minus: list, zones: dict) -> tuple:
    """Cut the state's land: the neighbours' outlines out, then each enclave's zone out (and kept apart as that enclave's land).

    Args:
        country_geom (shapely.geometry.base.BaseGeometry): the country's land in the plane.
        minus (list): geometries of the neighbours (the plate's outlines).
        zones (dict): enclave name to its zone geometry.

    Returns:
        tuple: (the state's land, {enclave name: the enclave's land}); an enclave's land is its zone cut to what is left of the country.
    """
    land = country_geom
    for g in minus:
        land = land.difference(g)
    enclaves = {n: z.intersection(land) for n, z in zones.items()}
    for g in enclaves.values():
        land = land.difference(g)
    return land, enclaves


def parts(geom) -> list:
    """List the polygons of a geometry, largest first, dropping empty ones.

    Args:
        geom (shapely.geometry.base.BaseGeometry): a Polygon, MultiPolygon or empty geometry.

    Returns:
        list: the polygons.
    """
    items = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else ([] if geom.is_empty else [geom])
    return sorted([p for p in items if not p.is_empty], key=lambda p: -p.area)


def ring_of(poly) -> list:
    """Give a polygon's outer ring in (lon, lat).

    Args:
        poly (shapely.geometry.Polygon): a polygon in the plane.

    Returns:
        list: [lon, lat] vertices.
    """
    return [list(PG.to_deg(x, y)) for x, y in poly.exterior.coords]


def main() -> None:
    """Command line: draw the state and its enclaves from the spec and write their rings.

    Raises:
        ValueError: when an enclave is neither a line nor a disc, or the state is empty after the cuts.
    """
    spec = json.load(open(sys.argv[1], encoding='utf-8'))
    plane = PG.Plane(spec['lat_ref'])
    country = country_land(spec['country'], spec.get('exclude_admin1', []))
    minus = [PG.polygon(json.load(open(p, encoding='utf-8'))['ring']) for p in spec.get('minus', [])]
    zones = {e['name']: enclave_zone(e, plane) for e in spec.get('enclaves', [])}
    land, enclave_land = carve(country, minus, zones)
    if land.is_empty:
        raise ValueError('nothing is left of %s after the cuts' % spec['country'])
    all_land = unary_union([country_land(c, []) for c in spec['land_countries']] + minus)
    polys = {spec['state_id']: land, **{n: g for n, g in enclave_land.items() if not g.is_empty}}
    bitten = MB.bite_sea(polys, all_land, plane.km(spec.get('sea_km', 20.0)), spacing_km=plane.km(4.0))
    os.makedirs(spec['out'], exist_ok=True)
    for name, geom in bitten.items():
        for i, p in enumerate(parts(geom), 1):
            file = '%s-%d.json' % (name, i) if name == spec['state_id'] else '%s.json' % name
            if name != spec['state_id'] and i > 1:
                continue
            json.dump({'ring': ring_of(p), 'points': len(p.exterior.coords)}, open(os.path.join(spec['out'], file), 'w'))
            print('%-28s %-34s %9.0f km2' % (name, file, PG.true_area_km2(p)))


if __name__ == '__main__':
    main()
