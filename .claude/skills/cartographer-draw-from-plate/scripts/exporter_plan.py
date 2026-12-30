"""Write a drawing plan the Cartographer loads: `territories.json` (anchors shared between neighbours, claims as rings of anchor
indices) and `registry.json` (who is whose vassal) — the same format as packages/atlas/public/years/<year>/.

A border between two polygons is ONE line: before the anchors are numbered every ring receives the vertices of the other rings that
lie on it (the T-junctions that cutting one polygon with another creates), so two neighbours name the same anchors along their
common border, to the last decimal. A vassal's ring is laid over its suzerain's, which keeps its whole outline (the Cartographer's
rule: the suzerain at the bottom, its vassals painted over). Pure functions here; projeter.py gives them their inputs.
numpy not needed; shapely (>= 2) is.
"""
import json
import math
import os
import re
import sys
import unicodedata

from shapely import STRtree
from shapely.geometry import LineString, Point

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402

TOL_KM = 1e-6


def slug(name: str) -> str:
    """Make an id from a name.

    Args:
        name (str): any name, accents allowed.

    Returns:
        str: lower case, unaccented, hyphen-separated, e.g. 'comte-de-barcelone'.
    """
    plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode('ascii')
    return re.sub(r'[^a-z0-9]+', '-', plain.lower()).strip('-')


def rings_of(geom) -> list:
    """List every ring of a polygon or multipolygon.

    Args:
        geom (shapely.geometry.base.BaseGeometry): a Polygon or MultiPolygon in km.

    Returns:
        list[list[tuple]]: closed coordinate lists, exteriors and holes alike; empty parts are skipped.
    """
    parts = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]
    out = []
    for p in parts:
        if p.is_empty:
            continue
        out.append(list(p.exterior.coords))
        out += [list(i.coords) for i in p.interiors]
    return out


def node(rings_by_id: dict) -> dict:
    """Give every ring the vertices of the other rings that lie on it, in order along it.

    This is what makes a border ONE line: cutting one polygon with another creates T-junction vertices that the cutter's ring lacks.

    Args:
        rings_by_id (dict): territory id to its list of closed rings, in km.

    Returns:
        dict: the same keys, rings with the shared vertices inserted (tolerance 1e-6 km).
    """
    flat = [pt for rings in rings_by_id.values() for ring in rings for pt in ring[:-1]]
    uniq = {}
    for pt in flat:
        uniq.setdefault((round(pt[0], 6), round(pt[1], 6)), pt)
    pts = list(uniq.values())
    tree = STRtree([Point(p) for p in pts])
    out = {}
    for pid, rings in rings_by_id.items():
        new_rings = []
        for ring in rings:
            line = LineString(ring)
            have = {(round(x, 6), round(y, 6)) for x, y in ring}
            cum, total = [0.0], 0.0
            for a, b in zip(ring[:-1], ring[1:]):
                total += math.hypot(b[0] - a[0], b[1] - a[1])
                cum.append(total)
            items = [(cum[i], ring[i]) for i in range(len(ring) - 1)]
            for idx in tree.query(line.buffer(TOL_KM)):
                q = pts[int(idx)]
                if (round(q[0], 6), round(q[1], 6)) in have:
                    continue
                if line.distance(Point(q)) <= TOL_KM:
                    items.append((line.project(Point(q)), q))
                    have.add((round(q[0], 6), round(q[1], 6)))
            items.sort(key=lambda t: t[0])
            new_rings.append([p for _, p in items] + [items[0][1]])
        out[pid] = new_rings
    return out


def uncovered(land, geoms: list, min_km2: float = 20.0) -> list:
    """Find the land that no geometry covers.

    Slivers between two borders that were traced separately show up here.

    Args:
        land (shapely.geometry.base.BaseGeometry): the land to cover, in km.
        geoms (list): the geometries that cover it, in km.
        min_km2 (float): pieces smaller than this are left out (default 20.0).

    Returns:
        list[tuple]: (area km2, (lon, lat) of a point inside) per piece, biggest first.
    """
    from shapely.ops import unary_union
    rest = land.difference(unary_union(geoms))
    parts = list(rest.geoms) if rest.geom_type in ('MultiPolygon', 'GeometryCollection') else [rest]
    out = [(g.area, to_deg(tuple(g.representative_point().coords[0]))) for g in parts if g.geom_type == 'Polygon' and g.area >= min_km2]
    return sorted(out, reverse=True)


def to_deg(pt):
    """Convert a point of the working plane (Web Mercator, plan_geo.py) to degrees.

    Args:
        pt (Sequence[float]): (x km, y km) of the plane.

    Returns:
        tuple: (lon, lat).
    """
    return PG.to_deg(pt[0], pt[1])


def build(territories: list, year: int) -> tuple:
    """Build the Cartographer's two files from a list of territories.

    Args:
        territories (list[dict]): sovereigns first; each has 'id', 'name', 'rank', 'colour', 'suzerain' (an id or None), 'geometry' (km) and optionally 'wikidata', 'cmsId'.
        year (int): the plan's year.

    Returns:
        tuple: (territories.json content, registry.json content), both dicts, anchors shared between neighbours and no ring repeating its first anchor.
    """
    noded = node({p['id']: rings_of(p['geometry']) for p in territories})
    anchors, index = [], {}
    claims = []
    for p in territories:
        rings = []
        for ring in noded[p['id']]:
            ids = []
            for pt in ring[:-1]:
                lon, lat = to_deg(pt)
                key = (round(lon, 9), round(lat, 9))
                if key not in index:
                    index[key] = len(anchors)
                    anchors.append([key[0], key[1]])
                if not ids or ids[-1] != index[key]:
                    ids.append(index[key])
            if len(ids) >= 3:
                rings.append(ids)
        claims.append({'territory': p['id'], 'rings': rings})
    plan = {'version': 1, 'year': year,
            'sources': [{'id': 0, 'name': 'traced on a calibrated plate (draw-from-plate/projeter.py)', 'licence': 'reference'}],
            'anchors': anchors, 'anchorSource': [0] * len(anchors), 'claims': claims, 'deliberateGaps': []}
    registry = {'version': 1, 'year': year, 'territories': []}
    for p in territories:
        entry = {'id': p['id'], 'name': p['name'], 'rank': p['rank'], 'status': 'country', 'suzerain': p.get('suzerain'),
                 'existsFrom': None, 'existsTo': None, 'colour': p['colour']}
        for k in ('wikidata', 'cmsId'):
            if p.get(k) is not None:
                entry[k] = p[k]
        entry['showName'] = False
        registry['territories'].append(entry)
    return plan, registry


def write(out_dir_plan: str, out_dir_registry: str, plan: dict, registry: dict) -> None:
    """Write the two files.

    Args:
        out_dir_plan (str): path of the FILE territories.json (the name says dir, it is a file path).
        out_dir_registry (str): path of the FILE registry.json.
        plan (dict): content of territories.json.
        registry (dict): content of registry.json.
    """
    json.dump(plan, open(out_dir_plan, 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump(registry, open(out_dir_registry, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
