"""Assemble a drawing plan from an existing plan and states extracted from plates, into ONE plan in the Cartographer's format.

  O=/Volumes/Acer/atlas-historien/outils; $O/py assembler_plan.py <spec.json>

spec.json:
  {"base": "<plan dir with territories.json + registry.json>", "year": 1400, "out": "<new plan dir>",
   "add": [{"contour": "<json from extraire_contour.py>" (or "contours": [..]), "minus": ["<ring json>", ..], "id": "...", "name": "...", "rank": "empire", "colour": "#e0b8ae", "wikidata": "Q12548"}],
   "max_overlap_km2": 50}

The base plan's territories are read back as polygons (anchors are lon/lat), each added state is a polygon from its contour, and the whole is
written again by exporter_plan.build: anchors shared where neighbours touch, no ring repeating its first anchor. A state that overlaps
another by more than `max_overlap_km2` stops the run with an error naming the two: no state is cut or moved in silence — that is the border
join's job (raccord_frontieres.py), decided by the dev.  shapely.
"""
import json
import os
import sys

from shapely.geometry import MultiPolygon
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import exporter_plan as X  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402


class StatesOverlap(Exception):
    """Two states of the assembly overlap by more than the allowed area."""


def territories_of_plan(plan: dict, registry: dict) -> list:
    """Read a plan back as territories with polygon geometry in the working plane.

    Args:
        plan (dict): content of territories.json (anchors in lon/lat, claims as rings of anchor indices).
        registry (dict): content of registry.json.

    Returns:
        list: dicts with id, name, rank, colour, suzerain, wikidata (if any) and 'geometry' (a polygon or multipolygon, in km).
    """
    reg = {p['id']: p for p in registry['territories']}
    out = []
    for claim in plan['claims']:
        polys = [PG.polygon([tuple(plan['anchors'][i]) for i in ring]) for ring in claim['rings']]
        geoms = [g for p in polys for g in (p.geoms if p.geom_type == 'MultiPolygon' else [p])]
        entry = reg[claim['territory']]
        out.append({'id': entry['id'], 'name': entry['name'], 'rank': entry['rank'], 'colour': entry['colour'], 'suzerain': entry.get('suzerain'),
                    'wikidata': entry.get('wikidata'), 'geometry': geoms[0] if len(geoms) == 1 else MultiPolygon(geoms)})
    return out


def added_geometry(add: dict):
    """Build the geometry of an added state: its contour(s) united, minus the zones it gives up.

    Args:
        add (dict): a spec entry with 'contour' (a path) or 'contours' (a list of paths), and optionally 'minus' (a list of paths): rings
            read from the JSON files' "ring" key. A state with several contours (a kingdom and its enclave) is one multipolygon.

    Returns:
        shapely.geometry.base.BaseGeometry: the geometry in the working plane.

    Raises:
        ValueError: when the entry names no contour, or the zones taken away leave nothing.
    """
    paths = add.get('contours') or ([add['contour']] if 'contour' in add else [])
    if not paths:
        raise ValueError('state %s has no contour' % add.get('id'))
    geom = unary_union([PG.polygon(json.load(open(p, encoding='utf-8'))['ring']) for p in paths])
    for path in add.get('minus', []):
        geom = geom.difference(PG.polygon(json.load(open(path, encoding='utf-8'))['ring']))
    if geom.is_empty:
        raise ValueError('state %s: nothing is left after the zones are taken away' % add.get('id'))
    return geom


def check_no_overlap(territories: list, max_km2: float, new_ids: set = None) -> None:
    """Refuse an assembly where an added state overlaps another by more than an area. The overlaps already inside the base plan
    (an enclave is laid over the state that surrounds it) are the base's business and are not checked.

    Args:
        territories (list): as returned by `territories_of_plan`, plus the added states.
        max_km2 (float): the largest overlap tolerated, in true km2.
        new_ids (set): the ids of the added states; only pairs with at least one of them are checked. None checks every pair.

    Raises:
        StatesOverlap: naming the first pair that overlaps more than that.
    """
    for i, a in enumerate(territories):
        for b in territories[i + 1:]:
            if new_ids is not None and a['id'] not in new_ids and b['id'] not in new_ids:
                continue
            if a['suzerain'] == b['id'] or b['suzerain'] == a['id']:
                continue                                       # a vassal is laid over its suzerain
            inter = a['geometry'].intersection(b['geometry'])
            if not inter.is_empty and PG.true_area_km2(inter) > max_km2:
                raise StatesOverlap('%s and %s overlap by %.0f km2 (more than %.0f): join their border before assembling' % (
                    a['name'], b['name'], PG.true_area_km2(inter), max_km2))


def main() -> None:
    """Command line: assemble the plan described by a spec file and write it.

    Raises:
        StatesOverlap: when two states overlap too much.
        FileNotFoundError: when the base plan or a contour is missing.
    """
    spec = json.load(open(sys.argv[1], encoding='utf-8'))
    base = spec['base']
    plan = json.load(open(os.path.join(base, 'territories.json'), encoding='utf-8'))
    registry = json.load(open(os.path.join(base, 'registry.json'), encoding='utf-8'))
    territories = territories_of_plan(plan, registry)
    for add in spec['add']:
        territories.append({'id': add['id'], 'name': add['name'], 'rank': add['rank'], 'colour': add['colour'], 'suzerain': None,
                         'wikidata': add.get('wikidata'), 'geometry': added_geometry(add)})
    check_no_overlap(territories, spec.get('max_overlap_km2', 50.0), {a['id'] for a in spec['add']})
    new_plan, new_registry = X.build(territories, spec['year'])
    os.makedirs(spec['out'], exist_ok=True)
    X.write(os.path.join(spec['out'], 'territories.json'), os.path.join(spec['out'], 'registry.json'), new_plan, new_registry)
    print('plan : %d États, %d ancres -> %s' % (len(territories), len(new_plan['anchors']), spec['out']))


if __name__ == '__main__':
    main()
