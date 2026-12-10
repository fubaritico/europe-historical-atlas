"""Join the borders between states: one shared line, no overlap, no gap, every point shared.

States traced separately never agree on their common border: the two lines cross, overlap or leave a strip between them. This module
turns them into ONE partition. The rule, decided with the dev (2026-12-10):

* a point covered by several states goes to the one where it is DEEPEST (farthest from that state's outline); a point covered by none,
  between two states, goes to the NEAREST — so the border becomes the median line between the two traces;
* `prefer` is a list of (winner, loser) pairs: against that neighbour the winner's own trace holds — it keeps the overlap, and the strip
  between them goes to the loser, which reaches the winner's line — so the border follows the winner's trace exactly. Nothing else
  is preferred: two states with no pair between them meet at the median;
* the coast is never touched: only the land between states (overlaps, and strips between two states narrower than 2 x `gap_km`) is
  decided; a bay or a channel touching one state alone stays outside;
* the whole arrangement is noded once, so a border is one polyline shared to the last decimal; each border is then simplified ONCE
  (Douglas-Peucker on the edge between two junctions, ends fixed), never the coast;
* the result is checked and an error is RAISED otherwise — no silent fallback: valid, disjoint, the same land plus the strips; a state
  loses no more than its overlaps and gains no more than the strips it touches; the simplification moves no area by more than
  `area_tol_pct`.

Pure functions on shapely geometries in local flat kilometres (shapely >= 2). The sea is bitten afterwards (mordre_mer.py).
"""
from typing import Dict, Iterable, List, Optional, Set, Tuple

from shapely import STRtree, voronoi_polygons
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.geometry.base import BaseGeometry
from shapely.ops import linemerge, polygonize, unary_union

CONTACT_KM = 2.0         # a strip counts as lying between two states when each shares at least this much outline with it
ON_EDGE_KM = 1e-7        # a point this close to a line is on it
CONTACT_TOL_KM = 1e-4    # two outlines this close run along each other (10 cm)
MOVE_CONTACT_KM = 1.0    # a piece moves to a neighbour only if they share at least this much outline: a touch at a point is no reason
STUB_KM = 0.5            # a bisector is cut this far beyond the contested land, so that it crosses the outlines instead of stopping short of them


class RaccordError(Exception):
    """The joined partition failed one of its checks; the message names the state and the figure."""


def contact_km(a: BaseGeometry, b: BaseGeometry) -> float:
    """Measure how much of the outline of `a` runs along `b`, with a tolerance.

    Two outlines that were once one line rarely coincide to the last digit after buffers and unions: an exact intersection would find
    none. The tolerance (CONTACT_TOL_KM, 10 cm) makes them meet.

    Args:
        a (BaseGeometry): a polygon in km.
        b (BaseGeometry): another polygon in km.

    Returns:
        float: the length in km of the outline of `a` lying within the tolerance of `b`.
    """
    return a.boundary.intersection(b.buffer(CONTACT_TOL_KM)).length


def polygons_of(geom: BaseGeometry) -> List[BaseGeometry]:
    """List the polygons contained in any geometry.

    Args:
        geom (BaseGeometry): a geometry, possibly a collection mixing polygons, lines and points.

    Returns:
        list[BaseGeometry]: its non-empty Polygons.
    """
    if geom.is_empty:
        return []
    if geom.geom_type == 'Polygon':
        return [geom]
    if hasattr(geom, 'geoms'):
        return [p for g in geom.geoms for p in polygons_of(g)]
    return []


def outline_samples(geom: BaseGeometry, spacing_km: float) -> List[Tuple[float, float]]:
    """Sample points along every ring or line of a geometry.

    Args:
        geom (BaseGeometry): a Polygon, MultiPolygon, LineString or MultiLineString in km.
        spacing_km (float): distance between two samples along a line; the two ends of a line are always sampled.

    Returns:
        list[tuple]: (x km, y km) points, at least one per line.
    """
    if geom.is_empty:
        return []
    if geom.geom_type in ('Polygon', 'MultiPolygon'):
        return [pt for part in polygons_of(geom) for ring in [part.exterior] + list(part.interiors) for pt in outline_samples(ring, spacing_km)]
    if hasattr(geom, 'geoms'):
        return [pt for g in geom.geoms for pt in outline_samples(g, spacing_km)]
    n = max(int(geom.length // spacing_km), 1)
    return [tuple(geom.interpolate(i * geom.length / n).coords[0]) for i in range(n + 1)]


def find_gaps(polys: Dict[str, BaseGeometry], gap_km: float) -> BaseGeometry:
    """Find the strips of land left between two states.

    The union of the states is closed (grown by `gap_km`, then shrunk back); what the closing adds is a candidate strip. It is kept only
    if it shares at least CONTACT_KM of outline with two different states: a bay or a river mouth touching one state stays outside.

    Args:
        polys (dict): state code to its polygon in km.
        gap_km (float): half the widest strip to fill.

    Returns:
        BaseGeometry: the union of the strips to fill (empty when there is none).
    """
    union = unary_union(list(polys.values()))
    added = union.buffer(gap_km).buffer(-gap_km).difference(union)
    keep = []
    for piece in polygons_of(added):
        touching = [c for c, g in polys.items() if contact_km(piece, g) >= CONTACT_KM]
        if len(touching) >= 2:
            keep.append(piece)
    return unary_union(keep)


def contact_borders(polys: Dict[str, BaseGeometry], strips: BaseGeometry) -> Dict[str, BaseGeometry]:
    """Find, for each state, the part of its outline that faces another state or a strip between states.

    The coast is not part of it: how deep a point lies in a state is measured from these lines only, or a narrow state would look shallow
    everywhere because of its coast.

    Args:
        polys (dict): state code to its polygon in km.
        strips (BaseGeometry): the strips between states to fill.

    Returns:
        dict: state code to its contact lines (possibly empty).
    """
    out = {}
    for c, g in polys.items():
        inside = unary_union([h for k, h in polys.items() if k != c]).buffer(-ON_EDGE_KM * 10)      # strictly inside a neighbour: a disagreement
        facing = g.boundary.intersection(inside)
        if not strips.is_empty:
            facing = unary_union([facing, g.boundary.intersection(strips.buffer(ON_EDGE_KM * 10))])
        out[c] = facing
    return out


def depth(border: BaseGeometry, point: Point) -> float:
    """Measure the distance from a point to a state's contact lines.

    Args:
        border (BaseGeometry): the state's contact lines.
        point (Point): a point in km.

    Returns:
        float: the distance in km; infinity when the state has no contact line.
    """
    return float('inf') if border.is_empty else border.distance(point)


def bisector(border_a: BaseGeometry, border_b: BaseGeometry, spacing_km: float) -> BaseGeometry:
    """Find the line where a point is exactly as far from the contact lines of the first state as from those of the second.

    A Voronoi diagram of samples along both sets of lines; the border between the cells of the first state's samples and those of the second's is that line.

    Args:
        border_a (BaseGeometry): first state's contact lines in km.
        border_b (BaseGeometry): second state's contact lines in km.
        spacing_km (float): spacing of the samples; the line is exact to about this squared over the distance.

    Returns:
        BaseGeometry: the line (possibly empty), unclipped, over the frame of both.
    """
    sites, labels = [], []
    for tag, geom in ((0, border_a), (1, border_b)):
        pts = outline_samples(geom, spacing_km)
        sites += pts
        labels += [tag] * len(pts)
    if not sites or 0 not in labels or 1 not in labels:
        return LineString()
    frame = box(*unary_union([border_a, border_b]).bounds).buffer(50.0)
    cells = list(voronoi_polygons(MultiPoint(sites), extend_to=frame).geoms)
    cells = [c if c.is_valid else c.buffer(0) for c in cells]          # a Voronoi cell squeezed between nearly coincident sites can come out invalid
    tree = STRtree(cells)
    owned = ([], [])
    for site, tag in zip(sites, labels):
        hit = tree.query(Point(site), predicate='within')
        if len(hit):
            owned[tag].append(cells[int(hit[0])])
    if not owned[0] or not owned[1]:
        return LineString()
    return unary_union(owned[0]).boundary.intersection(unary_union(owned[1]).boundary)


def owner_of(point: Point, polys: Dict[str, BaseGeometry], borders: Dict[str, BaseGeometry], prefer: Set[Tuple[str, str]],
            strip_near: Optional[List[str]]) -> Optional[str]:
    """Decide which state a point of the contested land belongs to.

    Args:
        point (Point): a point inside a face of the arrangement, in km.
        polys (dict): state code to its polygon in km.
        borders (dict): state code to its contact lines (see contact_borders).
        prefer (set): (winner, loser) pairs; the winner's trace holds against that loser.
        strip_near (list[str] | None): codes of the states touching the strip the point lies in; None when it lies in no strip.

    Returns:
        str | None: the code of the owner; None when no state covers the point and it is in no strip (sea, a hole).
    """
    covering = [c for c, g in polys.items() if g.contains(point)]
    if covering:
        kept = [c for c in covering if not any((w, c) in prefer for w in covering)]      # a loser steps aside for a winner that covers the point
        return max(kept or covering, key=lambda c: depth(borders[c], point))             # then the deepest
    if strip_near:
        kept = [c for c in strip_near if not any((c, l) in prefer for l in strip_near)]  # a winner keeps its line: its loser takes the strip
        return min(kept or strip_near, key=lambda c: depth(borders[c], point))           # then the nearest
    return None


def label_faces(polys: Dict[str, BaseGeometry], borders: Dict[str, BaseGeometry], strips: BaseGeometry, lines: BaseGeometry,
                prefer: Set[Tuple[str, str]]) -> Dict[str, List[BaseGeometry]]:
    """Cut the plane along every line and give each face to a state.

    Args:
        polys (dict): state code to its polygon in km.
        borders (dict): state code to its contact lines.
        strips (BaseGeometry): the strips between states to fill.
        lines (BaseGeometry): all the outlines, the strips' outlines and the bisectors, not yet noded.
        prefer (set): (winner, loser) pairs.

    Returns:
        dict: state code to the faces it receives (faces of no state are dropped).
    """
    pieces = polygons_of(strips)
    near = [[c for c, g in polys.items() if contact_km(piece, g) >= CONTACT_KM] for piece in pieces]
    out: Dict[str, List[BaseGeometry]] = {c: [] for c in polys}
    for face in polygonize(unary_union(lines)):
        p = face.representative_point()
        strip_near = next((n for piece, n in zip(pieces, near) if piece.contains(p)), None)
        owner = owner_of(p, polys, borders, prefer, strip_near)
        if owner is not None:
            out[owner].append(face)
    return out


def simplify_borders(parts: Dict[str, BaseGeometry], tol_km: float, coast_tol_km: float = 0.0) -> Tuple[Dict[str, BaseGeometry], Dict[str, int]]:
    """Simplify every border shared by two states once, and the coast only when asked.

    The outlines are noded into edges (junction to junction); an edge lying on two states is simplified as one line, its ends fixed; the
    polygons are then rebuilt from the edges, so both neighbours keep exactly the same points. A coast edge is left alone unless
    `coast_tol_km` is set (a much finer tolerance: it only removes the points the smoothing's arcs added).

    Args:
        parts (dict): state code to its polygon in km, borders already shared.
        tol_km (float): Douglas-Peucker tolerance for the shared borders in km (0 keeps every point).
        coast_tol_km (float): the same for the coast (default 0.0: the coast is not touched).

    Returns:
        tuple: (state code to its rebuilt polygon, {'edges', 'before', 'after': shared borders and their vertices; 'coast_before', 'coast_after': the coast's vertices}).
    """
    rings = [LineString(r.coords) for g in parts.values() for p in polygons_of(g) for r in [p.exterior] + list(p.interiors)]
    edges = list(linemerge(unary_union(rings)).geoms) if rings else []
    out_edges, stats = [], {'edges': 0, 'before': 0, 'after': 0, 'coast_before': 0, 'coast_after': 0}
    for e in edges:
        mid = e.interpolate(0.5, normalized=True)
        shared = sum(1 for g in parts.values() if g.boundary.distance(mid) <= ON_EDGE_KM)
        if shared >= 2 and tol_km > 0:
            s = e.simplify(tol_km, preserve_topology=True)
            stats['edges'] += 1
            stats['before'] += len(e.coords)
            stats['after'] += len(s.coords)
            out_edges.append(s)
        elif shared < 2 and coast_tol_km > 0:
            s = e.simplify(coast_tol_km, preserve_topology=True)
            stats['coast_before'] += len(e.coords)
            stats['coast_after'] += len(s.coords)
            out_edges.append(s)
        else:
            out_edges.append(e)
    faces = list(polygonize(unary_union(out_edges)))
    rebuilt: Dict[str, List[BaseGeometry]] = {c: [] for c in parts}
    for f in faces:
        p = f.representative_point()
        owner = next((c for c, g in parts.items() if g.contains(p)), None)
        if owner is None:      # the face moved a little: take the state it overlaps most; a hole between states overlaps none and stays a hole
            owner = max(parts, key=lambda c: parts[c].intersection(f).area)
            if parts[owner].intersection(f).area <= 0.0:
                continue
        rebuilt[owner].append(f)
    return {c: unary_union(fs).buffer(0) for c, fs in rebuilt.items() if fs}, stats


def check(before: Dict[str, BaseGeometry], exact: Dict[str, BaseGeometry], after: Dict[str, BaseGeometry], strips: BaseGeometry,
          area_tol_pct: float) -> Dict[str, dict]:
    """Check the joined partition and measure what each state gained or lost.

    Args:
        before (dict): the states as traced, in km.
        exact (dict): the states as decided, before the borders are simplified.
        after (dict): the states once the borders are simplified.
        strips (BaseGeometry): the strips that were filled.
        area_tol_pct (float): the greatest area the simplification may move, in percent of a state's area.

    Returns:
        dict: state code to {'before', 'after', 'change_pct', 'lost', 'gained'} in km2 and percent (change against the traced area).

    Raises:
        RaccordError: a state missing or invalid, two states overlapping, the land changed, a state losing more than its overlaps or
            gaining more than the strips it touches, or the simplification moving an area by more than `area_tol_pct`.
    """
    missing = [c for c in before if c not in after or after[c].is_empty]
    if missing:
        raise RaccordError('state(s) lost in the join: %s' % ', '.join(missing))
    bad = [c for c, g in after.items() if not g.is_valid]
    if bad:
        raise RaccordError('invalid polygon after the join: %s' % ', '.join(bad))
    codes = list(after)
    for i, a in enumerate(codes):
        for b in codes[i + 1:]:
            ov = after[a].intersection(after[b]).area
            if ov > 1e-3:
                raise RaccordError('%s and %s still overlap by %.4f km2' % (a, b, ov))
    drift = unary_union(list(after.values())).symmetric_difference(unary_union(list(before.values()) + [strips])).area
    if drift > 0.5:
        raise RaccordError('the joined land is not the traced land plus the strips: %.3f km2 differ' % drift)
    pieces = polygons_of(strips)
    report = {}
    for c in before:
        overlaps = sum(before[c].intersection(before[o]).area for o in before if o != c)
        reachable = sum(p.area for p in pieces if contact_km(p, before[c]) >= CONTACT_KM)
        lost, gained = before[c].difference(exact[c]).area, exact[c].difference(before[c]).area
        if lost > overlaps + 1e-3:
            raise RaccordError('%s loses %.1f km2 but overlaps its neighbours by only %.1f km2' % (c, lost, overlaps))
        if gained > reachable + 1e-3:
            raise RaccordError('%s gains %.1f km2 but touches only %.1f km2 of strips' % (c, gained, reachable))
        moved = 100.0 * abs(after[c].area - exact[c].area) / exact[c].area
        if moved > area_tol_pct:
            raise RaccordError('simplifying the borders moves %s by %.2f %% (%.1f km2), beyond %.2f %%' % (
                c, moved, after[c].area - exact[c].area, area_tol_pct))
        report[c] = {'before': before[c].area, 'after': after[c].area, 'lost': lost, 'gained': gained,
                     'change_pct': 100.0 * (after[c].area - before[c].area) / before[c].area}
    return report


def raccord(polys: Dict[str, BaseGeometry], prefer: Optional[Iterable[Iterable[str]]] = None, gap_km: float = 10.0, spacing_km: float = 0.5,
            simplify_km: float = 0.4, area_tol_pct: float = 0.5) -> Tuple[Dict[str, BaseGeometry], dict]:
    """Join the borders of states traced separately into one partition.

    Args:
        polys (dict): state code to its polygon in km, as traced (they may overlap or leave strips).
        prefer (list | None): (winner, loser) pairs of state codes; against that loser the winner's own trace holds. Default: none, every border is the median line.
        gap_km (float): half the widest strip between two states that is filled (default 10.0).
        spacing_km (float): spacing of the samples that place the median line (default 0.5).
        simplify_km (float): tolerance of the one-time simplification of each shared border (default 0.4; 0 keeps every point).
        area_tol_pct (float): the greatest area the simplification may move, in percent of a state's area (default 0.5).

    Returns:
        tuple: (state code to its joined polygon in km, report dict: 'states' per-state areas, 'strips_km2', 'overlap_km2', 'borders' vertex counts).

    Raises:
        RaccordError: when the joined partition fails a check (see `check`), or a `prefer` pair names a state that is not there.
    """
    pairs = {tuple(p) for p in (prefer or [])}
    unknown = sorted({c for p in pairs for c in p if c not in polys})
    if unknown:
        raise RaccordError('prefer names unknown state(s): %s' % ', '.join(unknown))
    codes = list(polys)
    strips = find_gaps(polys, gap_km)
    overlaps = unary_union([polys[a].intersection(polys[b]) for i, a in enumerate(codes) for b in codes[i + 1:]])
    contested = unary_union([g for g in (overlaps, strips) if not g.is_empty]) if not (overlaps.is_empty and strips.is_empty) else None
    borders = contact_borders(polys, strips)
    lines = [g.boundary for g in polys.values()]
    if not strips.is_empty:
        lines.append(strips.boundary)
    if contested is not None:
        zone = contested.buffer(STUB_KM)
        for i, a in enumerate(codes):
            for b in codes[i + 1:]:
                if zone.intersects(polys[a]) and zone.intersects(polys[b]) and polys[a].distance(polys[b]) <= 2 * gap_km:      # only neighbours: two states far apart share no border
                    line = bisector(borders[a], borders[b], spacing_km).intersection(zone)
                    if not line.is_empty:
                        lines.append(line)
    faces = label_faces(polys, borders, strips, unary_union(lines), pairs)
    exact = {c: unary_union(fs).buffer(0) for c, fs in faces.items() if fs}
    joined, stats = simplify_borders(exact, simplify_km)
    areas = check(polys, exact, joined, strips, area_tol_pct)
    return joined, {'states': areas, 'strips_km2': strips.area, 'overlap_km2': overlaps.area, 'borders': stats}


def fill_holes(polys: Dict[str, BaseGeometry], max_km2: float = 300.0) -> Tuple[Dict[str, BaseGeometry], Dict[str, dict]]:
    """Give back to each state the holes in its outline that no other state holds.

    A hole in a state's outline — a stretch of land the trace did not reach and the sea bite did not fill, an estuary, a ria — is drawn
    as a small loop along the coast. It belongs to the state around it, unless another state holds it (an enclave stays).

    Args:
        polys (dict): state code to its polygon in km, already disjoint (after the join and the sea bite).
        max_km2 (float): the largest hole to give back (default 300.0).

    Returns:
        tuple: (state code to its polygon without those holes, state code to {'holes': number filled, 'km2': their area}).

    Raises:
        RaccordError: a hole larger than `max_km2` that no other state holds — a real gap in the trace, to be decided, never filled silently.
    """
    out, report = {}, {}
    for c, g in polys.items():
        others = unary_union([h for k, h in polys.items() if k != c])
        added = []
        for part in polygons_of(g):
            if not part.interiors:
                continue
            for piece in polygons_of(Polygon(part.exterior).difference(g).difference(others)):
                if piece.area > max_km2:
                    raise RaccordError('%s has a hole of %.0f km2 near (%.0f, %.0f) km that no state holds, beyond %.0f km2: decide it' % (
                        c, piece.area, piece.representative_point().x, piece.representative_point().y, max_km2))
                added.append(piece)
        out[c] = unary_union([g] + added).buffer(0) if added else g
        report[c] = {'holes': len(added), 'km2': sum(p.area for p in added)}
    return out, report


def absorb_slivers(polys: Dict[str, BaseGeometry], radius_km: float = 1.5, min_km2: float = 1.0) -> Tuple[Dict[str, BaseGeometry], dict]:
    """Give a thin strip of one state to the neighbour it touches most.

    Each state is opened (shrunk by the radius, then grown back): what does not come back is narrower than twice the radius, a sliver. A sliver
    that touches another state goes to the neighbour sharing the most outline with it; one that touches none stays (the coast
    smoothing cuts it). A fragment under `min_km2` is a rounded corner, not a sliver, and stays: moving it would kink the junctions.

    Args:
        polys (dict): state code to its polygon in km, disjoint.
        radius_km (float): half the narrowest strip kept (default 1.5).
        min_km2 (float): the smallest fragment worth moving (default 1.0).

    Returns:
        tuple: (state code to its polygon, {'moved': number of slivers moved, 'km2': their area}).
    """
    arc = {'quad_segs': 2}
    removed: Dict[str, List[BaseGeometry]] = {c: [] for c in polys}
    given: Dict[str, List[BaseGeometry]] = {c: [] for c in polys}
    moved, area = 0, 0.0
    for c, g in polys.items():
        for piece in polygons_of(g.difference(g.buffer(-radius_km, **arc).buffer(radius_km, **arc))):
            if piece.area < min_km2:
                continue
            contact = {k: contact_km(piece, h) for k, h in polys.items() if k != c}
            best = max(contact, key=lambda k: contact[k]) if contact else None
            if best is not None and contact[best] >= MOVE_CONTACT_KM:
                removed[c].append(piece)
                given[best].append(piece)
                moved += 1
                area += piece.area
    out = {c: unary_union([g.difference(unary_union(removed[c])) if removed[c] else g] + given[c]).buffer(0) for c, g in polys.items()}
    return out, {'moved': moved, 'km2': area}


def absorb_enclaves(polys: Dict[str, BaseGeometry], max_km2: float = 40.0) -> Tuple[Dict[str, BaseGeometry], List[dict]]:
    """Give a small detached part of a state, wholly surrounded by one other state, to that state.

    The traces disagree most where two states meet near the coast, and leave a few square kilometres of one inside the other. A detached
    part — never the largest part of a state — smaller than `max_km2` that touches no sea is such an enclave; it goes to the state sharing
    the most outline with it. Every move is returned, so that the report names it.

    Args:
        polys (dict): state code to its polygon in km, disjoint.
        max_km2 (float): the largest enclave to absorb (default 40.0).

    Returns:
        tuple: (state code to its polygon, one dict per move: 'from', 'to', 'km2', 'at' = (x km, y km)).
    """
    union = unary_union(list(polys.values()))
    moves, removed, given = [], {c: [] for c in polys}, {c: [] for c in polys}
    for c, g in polys.items():
        parts = sorted(polygons_of(g), key=lambda p: -p.area)
        for part in parts[1:]:
            if part.area > max_km2 or not union.buffer(CONTACT_TOL_KM * 2).contains(part.buffer(CONTACT_TOL_KM)):
                continue                                        # too big, or it touches the sea
            contact = {k: contact_km(part, h) for k, h in polys.items() if k != c}
            best = max(contact, key=lambda k: contact[k]) if contact else None
            if best is None or contact[best] < MOVE_CONTACT_KM:
                continue
            removed[c].append(part)
            given[best].append(part)
            moves.append({'from': c, 'to': best, 'km2': part.area, 'at': (part.representative_point().x, part.representative_point().y)})
    out = {c: unary_union([g.difference(unary_union(removed[c])) if removed[c] else g] + given[c]).buffer(0) for c, g in polys.items()}
    return out, moves


def smooth_coast(polys: Dict[str, BaseGeometry], radius_km: float = 1.5, hole_km2: float = 300.0, coast_simplify_km: float = 0.15) -> Tuple[Dict[str, BaseGeometry], dict]:
    """Remove the slits, the spikes and the pockets of the coast, leaving every border between states where it is.

    The coast is smoothed on the UNION of the states: its holes are filled (a pocket enclosed between two states is a hole of neither),
    it is closed to fill the slits narrower than twice the radius, then opened to cut the spikes and islets narrower than that. Each
    state is then cut to the smoothed outline, and a piece that was added goes to the state it shares the most outline with. The union
    is the only thing smoothed, so no gap or overlap can open between two states.

    Args:
        polys (dict): state code to its polygon in km, disjoint (after the join, the sea bite and the holes).
        radius_km (float): half the narrowest feature kept (default 1.5: a slit or a spike under 3 km wide goes).
        hole_km2 (float): the largest hole of the union to fill (default 300.0).
        coast_simplify_km (float): tolerance of the coast simplification that removes the points the smoothing added (default 0.15).

    Returns:
        tuple: (state code to its polygon, {'removed_km2', 'added_km2', 'unplaced_km2', 'coast_before', 'coast_after'} — what the smoothing cut, added, could not give to a state, and the coast's vertices before and after).

    Raises:
        RaccordError: a hole of the union larger than `hole_km2` — a real gap between states, to be decided, never filled silently.
    """
    union = unary_union(list(polys.values()))
    pockets = []
    for part in polygons_of(union):
        for ring in part.interiors:
            pocket = Polygon(ring)
            if pocket.area > hole_km2:
                raise RaccordError('a hole of %.0f km2 near (%.0f, %.0f) km that no state holds, beyond %.0f km2: decide it' % (
                    pocket.area, pocket.representative_point().x, pocket.representative_point().y, hole_km2))
            pockets.append(pocket)
    filled = unary_union([union] + pockets)
    arc = {'quad_segs': 2}        # coarse arcs: the smoothing must not scatter points along the coast
    smooth = filled.buffer(radius_km, **arc).buffer(-radius_km, **arc).buffer(-radius_km, **arc).buffer(radius_km, **arc)
    added = {c: [] for c in polys}
    unplaced = 0.0
    for piece in polygons_of(smooth.difference(union)):
        contact = {c: contact_km(piece, g) for c, g in polys.items()}
        best = max(contact, key=lambda c: contact[c])
        if contact[best] > 0.0:
            added[best].append(piece)
        else:
            unplaced += piece.area
    out = {c: unary_union([g] + added[c]).intersection(smooth).buffer(0) for c, g in polys.items()}
    out, stats = simplify_borders(out, 0.0, coast_simplify_km)
    lost = [c for c in polys if c not in out or out[c].is_empty]
    if lost:
        raise RaccordError('state(s) lost in the coast smoothing: %s' % ', '.join(lost))
    codes = list(out)
    for i, a in enumerate(codes):
        for b in codes[i + 1:]:
            if out[a].intersection(out[b]).area > 1e-3:
                raise RaccordError('%s and %s overlap after the coast smoothing' % (a, b))
    if any(not g.is_valid for g in out.values()):
        raise RaccordError('invalid polygon after the coast smoothing')
    return out, {'removed_km2': union.difference(smooth).area, 'added_km2': smooth.difference(union).area - unplaced, 'unplaced_km2': unplaced,
                 'coast_before': stats['coast_before'], 'coast_after': stats['coast_after']}


def clean_partition(polys: Dict[str, BaseGeometry], radius_km: float = 1.5, enclave_km2: float = 40.0, hole_km2: float = 300.0,
                    coast_simplify_km: float = 0.15, max_passes: int = 5, settle_km2: float = 5.0, min_sliver_km2: float = 1.0) -> Tuple[Dict[str, BaseGeometry], dict]:
    """Clean the partition until nothing parasitic is left along the coasts or between the states.

    Holes first, then repeated passes of: thin strips to the neighbour, small enclaves to the state around them, the coast smoothed. A
    pass can create what the next one removes (the smoothing adds pieces that make new slivers), so it repeats until a pass moves less than
    `settle_km2` in all: a last remainder of a few square kilometres can flip between two steps without end, and it is said in the report.

    Args:
        polys (dict): state code to its polygon in km, disjoint (after the join and the sea bite).
        radius_km (float): half the narrowest strip kept (default 1.5).
        enclave_km2 (float): the largest enclave absorbed (default 40.0).
        hole_km2 (float): the largest hole filled (default 300.0).
        coast_simplify_km (float): the coast's simplification tolerance (default 0.15).
        max_passes (int): the greatest number of passes (default 5).
        settle_km2 (float): a pass that moves less than this in all ends the cleaning (default 5.0).
        min_sliver_km2 (float): the smallest fragment worth moving; under it, a fragment is a rounded corner (default 1.0; it grows with the radius squared).

    Returns:
        tuple: (state code to its polygon, report dict: 'holes' per state, 'slivers' {'moved', 'km2'}, 'enclaves' the list of moves, 'coast' {'removed_km2',
            'added_km2', 'unplaced_km2', 'coast_before', 'coast_after'}, 'passes', 'residual_km2' the last pass's movement).

    Raises:
        RaccordError: from a step, or when the passes still move `settle_km2` or more after `max_passes`.
    """
    cur, holes = fill_holes(polys, hole_km2)
    slivers, enclaves = {'moved': 0, 'km2': 0.0}, []
    coast = {'removed_km2': 0.0, 'added_km2': 0.0, 'unplaced_km2': 0.0, 'coast_before': None, 'coast_after': 0}
    for passes in range(1, max_passes + 1):
        cur, sl = absorb_slivers(cur, radius_km, min_sliver_km2)
        cur, en = absorb_enclaves(cur, enclave_km2)
        cur, co = smooth_coast(cur, radius_km, hole_km2, coast_simplify_km)
        slivers = {'moved': slivers['moved'] + sl['moved'], 'km2': slivers['km2'] + sl['km2']}
        enclaves += en
        for k in ('removed_km2', 'added_km2', 'unplaced_km2'):
            coast[k] += co[k]
        coast['coast_before'] = co['coast_before'] if coast['coast_before'] is None else coast['coast_before']
        coast['coast_after'] = co['coast_after']
        residual = sl['km2'] + sum(m['km2'] for m in en)
        if residual < settle_km2:
            return cur, {'holes': holes, 'slivers': slivers, 'enclaves': enclaves, 'coast': coast, 'passes': passes, 'residual_km2': residual}
    raise RaccordError('the cleaning still moves %.1f km2 of strips and enclaves after %d passes: look at the traces' % (residual, max_passes))


def describe_cleaning(report: dict, radius_km: float, enclave_km2: float, to_deg, plane_scale: float = 1.0) -> List[str]:
    """Write the cleaning's report as lines for the plan's `rapport.txt`, every enclave named.

    Args:
        report (dict): the second value `clean_partition` returns.
        radius_km (float): the radius it ran with (the strips narrower than twice that were moved).
        enclave_km2 (float): the enclave limit it ran with.
        to_deg (Callable): converts an (x km, y km) point to (lon, lat), to say where each enclave was.
        plane_scale (float): plane kilometres per true kilometre (plan_geo.Plane.scale): the areas of the report are divided by its square to read in true km2 (default 1.0).

    Returns:
        list[str]: the lines, in French as the rest of the report.
    """
    c, s = report['coast'], report['slivers']
    k2 = plane_scale ** 2
    lines = ['Nettoyage (%d passes, dernier mouvement %.1f km2) :' % (report['passes'], report['residual_km2']),
             '  trous rendus à leur État (boucles le long des côtes) : ' + ', '.join('%s %d (%.0f km2)' % (k, h['holes'], h['km2'] / k2) for k, h in report['holes'].items()),
             '  lamelles rendues au voisin (bande d\'un État plus fine que %g km, incrustée dans un autre) : %d, %.0f km2' % (2 * radius_km, s['moved'], s['km2'] / k2),
             '  petites enclaves rendues à l\'État qui les entoure (moins de %g km2) : %d' % (enclave_km2, len(report['enclaves']))]
    lines += ['    %s -> %s, %.1f km2 vers (%.2f, %.2f)' % (m['from'], m['to'], m['km2'] / k2, *to_deg(m['at'])) for m in report['enclaves']]
    lines.append('  côte lissée (fentes et poches comblées, pointes coupées, moins de %g km de large) : %.0f km2 retirés, %.0f km2 ajoutés, %.0f km2 sans État à qui '
                 'les donner ; points de côte %d -> %d' % (2 * radius_km, c['removed_km2'] / k2, c['added_km2'] / k2, c['unplaced_km2'] / k2, c['coast_before'], c['coast_after']))
    return lines


def describe(report: dict, plane_scale: float = 1.0) -> List[str]:
    """Write the join's report as lines for the plan's `rapport.txt`.

    Args:
        report (dict): the second value `raccord` returns.
        plane_scale (float): plane kilometres per true kilometre; the areas are divided by its square to read in true km2 (default 1.0).

    Returns:
        list[str]: one line per fact, in French as the rest of the report.
    """
    b = report['borders']
    lines = ['Raccord des frontières : %.0f km2 de recouvrement tranchés, %.0f km2 d\'interstices comblés ; %d frontières communes, %d points avant, %d après' % (
        report['overlap_km2'] / plane_scale ** 2, report['strips_km2'] / plane_scale ** 2, b['edges'], b['before'], b['after'])]
    lines += ['  %-4s %9.0f -> %9.0f km2 (%+.2f %%) : %7.0f perdus (recouvrements), %7.0f gagnés (interstices)' % (
        c, v['before'] / plane_scale ** 2, v['after'] / plane_scale ** 2, v['change_pct'], v['lost'] / plane_scale ** 2,
        v['gained'] / plane_scale ** 2) for c, v in report['states'].items()]
    return lines
