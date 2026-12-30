"""Add states to the Europe plan and join every border in one pass: the state that is preferred keeps its own line, the other adapts.

  O=/Volumes/Acer/atlas-historien/outils; $O/py jonction_europe.py <spec.json>

spec.json:
  {"base": "<plan dir>", "out": "<new plan dir>", "year": 1400, "lat_ref": 47,
   "add": [{"id": ..., "name": ..., "rank": ..., "colour": ..., "wikidata": ..., "rings": ["<file with a 'ring' or 'ringLonLat' key>", ..]}],
   "prefer": [["winner id", "loser id"], ..],
   "gap_km": 10, "simplify_km": 0.4, "area_tol_pct": 0.5}

The base plan's states are read back as polygons (`assembler_plan.territories_of_plan`), the added ones are laid beside them, and
`raccord_frontieres.raccord` makes ONE partition: where two states overlap or leave a strip, the border is the median line, except
against a `prefer` loser, where the winner's own trace holds. Thresholds are TRUE km at `lat_ref`. numpy-free; shapely.
"""
import json
import os
import sys

from shapely.geometry import MultiPolygon
from shapely.ops import unary_union
from shapely.validation import make_valid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import assembler_plan as A  # noqa: E402
import exporter_plan as X  # noqa: E402
import raccord_frontieres as RF  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402


def ring_of(path: str) -> list:
    """Read one ring of (lon, lat) from a file written by the tracing scripts.

    Args:
        path (str): JSON file with a `ring` key (extraire_contour, zones_km) or a `ringLonLat` key (the France contours).

    Returns:
        list: the ring as (lon, lat) pairs.

    Raises:
        KeyError: if the file has neither key.
    """
    data = json.load(open(path, encoding='utf-8'))
    return data['ring'] if 'ring' in data else data['ringLonLat']


def valid_polygons(geom):
    """Repair an invalid polygon and keep only its polygonal parts.

    Args:
        geom (shapely geometry): a state's geometry in the working plane.

    Returns:
        shapely geometry: `geom` itself when it is valid, else the polygonal parts of `make_valid(geom)` (a Polygon or a MultiPolygon).
    """
    if geom.is_valid:
        return geom
    fixed = make_valid(geom)
    parts = [g for g in getattr(fixed, 'geoms', [fixed]) if g.geom_type in ('Polygon', 'MultiPolygon')]
    parts = [p for g in parts for p in (g.geoms if g.geom_type == 'MultiPolygon' else [g])]
    return parts[0] if len(parts) == 1 else MultiPolygon(parts)


def join_states(territories: list, prefer: list, plane, gap_km: float = 10.0, simplify_km: float = 0.4, area_tol_pct: float = 0.5) -> tuple:
    """Join the borders of all the states of a list into one partition, one pair of neighbours at a time.

    Each pair of states closer than twice `gap_km` goes through `raccord_frontieres.raccord` alone; the two joined polygons replace the
    two traced ones, and the next pair works on what the previous left. Pairs named by `prefer` go first, so a winner's trace is settled
    before the others touch it. (One joint run over every state failed on Voronoi cells squeezed between three or more states.)

    Args:
        territories (list): dicts with 'id' and 'geometry' (in the working plane), as `assembler_plan.territories_of_plan` returns.
        prefer (list): (winner id, loser id) pairs.
        plane (plan_geo.Plane): converts true km to the working plane.
        gap_km (float): half the widest strip filled between two states, in true km.
        simplify_km (float): tolerance of the one simplification of each shared border, in true km.
        area_tol_pct (float): the greatest area the simplification may move, in percent.

    Returns:
        tuple: (the territories with their joined 'geometry', report dict: 'repaired' ids and 'pairs' joined as (a, b, overlap km2, strips km2)).

    Raises:
        RaccordError: if a pair fails its checks.
        ValueError: if `prefer` names a state that is not in the list.
    """
    repaired = [p['id'] for p in territories if not p['geometry'].is_valid]
    polys = {p['id']: valid_polygons(p['geometry']) for p in territories}
    unknown = sorted({c for pair in prefer for c in pair if c not in polys})
    if unknown:
        raise ValueError('prefer names unknown state(s): %s' % ', '.join(unknown))
    ids = list(polys)
    wanted = {tuple(pair) for pair in prefer}
    pairs = [tuple(pair) for pair in prefer] + [(a, b) for i, a in enumerate(ids) for b in ids[i + 1:] if (a, b) not in wanted and (b, a) not in wanted]
    joined_pairs = []
    for a, b in pairs:
        if polys[a].distance(polys[b]) > plane.km(2 * gap_km):
            continue
        out, rep = RF.raccord({a: polys[a], b: polys[b]}, prefer=[(a, b)] if (a, b) in wanted else None, gap_km=plane.km(gap_km),
                              spacing_km=plane.km(0.5), simplify_km=plane.km(simplify_km), area_tol_pct=area_tol_pct)
        polys[a], polys[b] = out[a], out[b]
        joined_pairs.append((a, b, rep['overlap_km2'], rep['strips_km2']))
    return [dict(p, geometry=polys[p['id']]) for p in territories], {'repaired': repaired, 'pairs': joined_pairs}


def main() -> None:
    """Command line: assemble, join and write the plan described by a spec file.

    Raises:
        FileNotFoundError: if the base plan or a ring file is missing.
        RaccordError: if the join fails its checks.
    """
    spec = json.load(open(sys.argv[1], encoding='utf-8'))
    plan = json.load(open(os.path.join(spec['base'], 'territories.json'), encoding='utf-8'))
    registry = json.load(open(os.path.join(spec['base'], 'registry.json'), encoding='utf-8'))
    territories = A.territories_of_plan(plan, registry)
    for add in spec['add']:
        geom = unary_union([PG.polygon(ring_of(p)) for p in add['rings']])
        territories.append({'id': add['id'], 'name': add['name'], 'rank': add['rank'], 'colour': add['colour'], 'suzerain': None,
                         'wikidata': add.get('wikidata'), 'geometry': geom})
    plane = PG.Plane(spec.get('lat_ref', 47.0))
    joined, report = join_states(territories, spec.get('prefer', []), plane, spec.get('gap_km', 10.0), spec.get('simplify_km', 0.4),
                                 spec.get('area_tol_pct', 0.5))
    new_plan, new_registry = X.build(joined, spec['year'])
    os.makedirs(spec['out'], exist_ok=True)
    X.write(os.path.join(spec['out'], 'territories.json'), os.path.join(spec['out'], 'registry.json'), new_plan, new_registry)
    if report['repaired']:
        print('géométrie invalide réparée (make_valid) : %s' % ', '.join(report['repaired']))
    for a, b, overlap, strips in report['pairs']:
        print('%-34s | %-34s : recouvrement %8.0f km2, interstices %8.0f km2' % (a, b, overlap / plane.scale ** 2, strips / plane.scale ** 2))
    print('plan : %d États, %d ancres -> %s' % (len(joined), len(new_plan['anchors']), spec['out']))


if __name__ == '__main__':
    main()
