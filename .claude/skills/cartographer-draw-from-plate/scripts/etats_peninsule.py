"""Complete the Iberian partition from the states already read off the plate: Navarre (PROVISIONAL: today's province, its
printed grey band cannot be isolated by colour) and Aragon = what is left of mainland Spain once Castile, Granada,
Portugal and Navarre are taken out, so Aragon inherits the border PRINTED for Castile.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py etats_peninsule.py <dir> --portugal portugal-suivi.json --castille castille-clip.json --grenade grenade-suivi.json

Writes <dir>/navarre.json and <dir>/aragon.json in the same shape as suivre_ligne.py (`country`, `ringLonLat`, plus
`provisional`, `droppedKm2`). Only the largest piece of each is kept; the area dropped is said. Aragon here has no Balearic
islands, no Roussillon, and its Pyrenean border is today's Spain–France border: all three are said in the file.
numpy, shapely, pyproj.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import relever_region as R  # noqa: E402
import verifier_calage as V  # noqa: E402

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402


def to_km(ring):
    """Convert a (lon, lat) ring to the working plane (Web Mercator, plan_geo.py).

    Args:
        ring (Iterable): (lon, lat) pairs in degrees.

    Returns:
        list[tuple]: (x km, y km) pairs of the plane.
    """
    return PG.ring_to_plane(ring)


def to_deg(ring):
    """Convert a ring of the working plane back to (lon, lat).

    Args:
        ring (Iterable): (x km, y km) pairs of the plane.

    Returns:
        list[tuple]: (lon, lat) pairs in degrees.
    """
    return PG.ring_to_deg(ring)


def province(name: str) -> Polygon:
    """Read one Spanish province of Natural Earth admin-1 as a polygon in kilometres.

    Args:
        name (str): the province's `name` property, e.g. 'Navarra'.

    Returns:
        shapely.geometry.Polygon | MultiPolygon: the province in local km.
    """
    feats = [f for f in json.load(open(V.NE))['features'] if f['properties'].get('adm0_a3') == 'ESP' and f['properties'].get('name') == name]
    from shapely.geometry import shape
    geoms = [shape(f['geometry']) for f in feats]
    union = unary_union(geoms)
    parts = list(union.geoms) if union.geom_type == 'MultiPolygon' else [union]
    return unary_union([Polygon(to_km(p.exterior.coords)).buffer(0) for p in parts])


def read(path: str) -> Polygon:
    """Read a state written by suivre_ligne.py as a polygon in kilometres.

    Args:
        path (str): a JSON file with a 'ringLonLat' key.

    Returns:
        shapely.geometry.Polygon: the ring, repaired with buffer(0) if it crossed itself.
    """
    return Polygon(to_km(json.load(open(path))['ringLonLat'])).buffer(0)


def biggest(geom):
    """Split a geometry into its largest polygon and the rest.

    Args:
        geom (shapely.geometry.base.BaseGeometry): a Polygon or MultiPolygon.

    Returns:
        tuple: (largest polygon, total area of the other parts in km2).
    """
    parts = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]
    parts.sort(key=lambda g: g.area, reverse=True)
    return parts[0], sum(p.area for p in parts[1:])


def write(path: str, name: str, geom, notes: list, provisional: bool) -> None:
    """Write one state in the shape suivre_ligne.py writes.

    Only the largest piece is kept; the area of the pieces dropped is recorded.

    Args:
        path (str): output JSON file.
        name (str): the state's code or name, stored as 'country'.
        geom (shapely.geometry.base.BaseGeometry): the state in km.
        notes (list[str]): free notes stored with the state (what it lacks, where its borders come from).
        provisional (bool): True when the state is not read from the plate.
    """
    main, dropped = biggest(geom)
    ring = to_deg(main.simplify(0.3).exterior.coords)
    json.dump({'country': name, 'ringLonLat': [list(p) for p in ring], 'areaKm2': R.area_km2(np.array(ring)), 'provisional': provisional,
               'droppedKm2': dropped, 'notes': notes}, open(path, 'w'), indent=1)
    print('%s : %.0f km2%s, %.0f km2 de morceaux écartés' % (name, R.area_km2(np.array(ring)), ' (PROVISOIRE)' if provisional else '', dropped))


def main() -> None:
    """Build Navarre (provisional) and Aragon (the remainder) from the states already read.

    Usage: see the module docstring. Writes navarre.json and aragon.json in the given directory.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--portugal', required=True)
    ap.add_argument('--castille', required=True)
    ap.add_argument('--grenade', required=True)
    a = ap.parse_args()
    navarre = province('Navarra')
    others = unary_union([read(a.portugal), read(a.castille), read(a.grenade)])
    spain = unary_union([Polygon(to_km(r)).buffer(0) for r in V.country_rings('ESP')])
    mainland = max(list(spain.geoms) if spain.geom_type == 'MultiPolygon' else [spain], key=lambda g: g.area).buffer(10.0)
    aragon = mainland.difference(others).difference(navarre)
    # the thin strips between two outlines that are the same printed line seen twice are not land: remove what an opening of 4 km removes
    aragon = aragon.buffer(-4.0).buffer(4.0)
    write(os.path.join(a.out, 'navarre.json'), 'NAVARRE', navarre, ['today\'s province of Navarra, not read from the plate'], True)
    write(os.path.join(a.out, 'aragon.json'), 'ARAGON', aragon,
          ['mainland Spain (+10 km of sea) minus Castile, Granada, Portugal, Navarre', 'no Balearic islands, no Roussillon',
           'Pyrenean border = today\'s Spain-France border'], False)


if __name__ == '__main__':
    main()
