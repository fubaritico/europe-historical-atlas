"""Make every territory BITE INTO THE SEA instead of stopping at the shore (the dev's rule of 2026-11-28, « les côtes ne doivent pas être
suivies : le dessin de remplissage doit empiéter sur la mer »).

Each territory takes the sea next to it, up to `sea_km` from its own land; where two territories' margins meet, every stretch of sea goes to
the territory whose border is NEAREST (a Voronoi diagram of points along every territory's outline), so neighbours share one sea border.
The sea is everything that is not land: the atlas cuts the coast again at render time with its own land mask, so the exact modern
coast is not needed — only a land mask good enough to keep the bite out of another country's land. 40 km is a ceiling, not a rule
(the dev, same day: his own 1100 runs 15 to 19 km out to sea, median); the default of the callers is 20 km.

Pure functions on shapely geometries in local flat kilometres. shapely >= 2.
"""
from typing import Dict, List

from shapely import STRtree, voronoi_polygons
from shapely.geometry import MultiPoint, Point, box
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

BORDER_TOL_KM = 1e-6      # a sample this close to another territory's land is on their common border, not on a coast


def boundary_points(geom: BaseGeometry, spacing_km: float) -> List[tuple]:
    """Sample points along every ring of a polygon or multipolygon.

    Args:
        geom (BaseGeometry): a Polygon or MultiPolygon in km.
        spacing_km (float): distance between two samples along a ring; the ring's own vertices are not added.

    Returns:
        list[tuple]: (x km, y km) points, at least one per ring.
    """
    out = []
    parts = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]
    for part in parts:
        for ring in [part.exterior] + list(part.interiors):
            n = max(int(ring.length // spacing_km), 1)
            out += [tuple(ring.interpolate(i * ring.length / n).coords[0]) for i in range(n)]
    return out


def bite_sea(polys: Dict[str, BaseGeometry], land: BaseGeometry, sea_km: float, spacing_km: float = 4.0) -> Dict[str, BaseGeometry]:
    """Extend every polygon into the sea, up to `sea_km`, sharing the sea between neighbours by the nearest outline.

    Args:
        polys (dict): territory id to its geometry in km (disjoint land polygons).
        land (BaseGeometry): all the land of the region in km (the sea is its complement); it only keeps the bite out of other land.
        sea_km (float): the greatest distance a territory's sea margin may reach from its own land. 40 is the ceiling the dev set.
        spacing_km (float): spacing of the outline samples that decide which territory owns a piece of sea (default 4.0).

    Returns:
        dict: the same ids, each geometry now the land plus its share of the sea. The land part is unchanged.
    """
    everything = unary_union(list(polys.values()))
    frame = box(*everything.bounds).buffer(sea_km + 200.0)
    sea = frame.difference(land)
    zone = {pid: g.buffer(sea_km).intersection(sea) for pid, g in polys.items()}
    sites, labels = [], []
    for pid, g in polys.items():
        others = unary_union([h for q, h in polys.items() if q != pid])
        pts = [p for p in boundary_points(g, spacing_km) if others.is_empty or others.distance(Point(p)) > BORDER_TOL_KM]
        sites += pts                          # a point on a border shared with a neighbour is not a coast: it would be owned twice
        labels += [pid] * len(pts)
    cells = voronoi_polygons(MultiPoint(sites), extend_to=frame)
    cell_list = list(cells.geoms)
    tree = STRtree(cell_list)
    owner: Dict[str, List[BaseGeometry]] = {pid: [] for pid in polys}
    for site, label in zip(sites, labels):
        hit = tree.query(Point(site), predicate='within')
        if len(hit):
            owner[label].append(cell_list[int(hit[0])])
    out = {}
    for pid, g in polys.items():
        bite = unary_union(owner[pid]).intersection(zone[pid]) if owner[pid] else g.buffer(0).difference(g)
        out[pid] = unary_union([g, bite]).buffer(0)
    return out


def added_km2(before: Dict[str, BaseGeometry], after: Dict[str, BaseGeometry]) -> Dict[str, float]:
    """Measure the sea each territory took.

    Args:
        before (dict): territory id to its land geometry in km.
        after (dict): the same ids after `bite_sea`.

    Returns:
        dict: territory id to the area added, in km2.
    """
    return {pid: after[pid].area - before[pid].area for pid in before}


def reach_km(before: BaseGeometry, after: BaseGeometry) -> float:
    """Find the farthest point of the bite from the land (a check that the margin was respected).

    Args:
        before (BaseGeometry): the land geometry in km.
        after (BaseGeometry): the same territory after `bite_sea`.

    Returns:
        float: the greatest distance in km from the added part's boundary to the land; 0.0 when nothing was added.
    """
    added = after.difference(before)
    if added.is_empty:
        return 0.0
    pts = boundary_points(added, 2.0)
    return max(before.distance(Point(p)) for p in pts) if pts else 0.0

