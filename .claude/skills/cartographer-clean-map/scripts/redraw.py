"""Redraw the ground given tonight to the voids of 1400 from the readings, not from today's regions (the dev, 2026-12-07:
« redessine, mais sans casser ce qui a été fait … tu fais les corrections dessus »). Only the land that the map BEFORE
tonight did not hold (`--before`) is ever reassigned: the dev's drawing never moves.

The plan is a list of groups, applied in order (a later group never takes back what an earlier one gave):
  {"basins": [{"territory", "at": [lon, lat], "minus": [[lon, lat]…], "lat": [min, max]}], "box": [w, s, e, n], "note"}
      a river's basin upstream of the reach nearest `at` (HydroRIVERS), less the basins upstream of `minus`; the basins
      are the Voronoi cells of their reaches against every other reach of the box. `territory: null` holds ground unchanged.
  {"seeds": [{"territory", "lon", "lat", "cap_km"}], "barriers": [[lon, lat]…], "box", "note"}
      the places read: the box cut by the rivers named in `barriers` (each the main stem downstream of the point, inside
      the box), then in each piece the Voronoi cells of its seeds; a capped seed keeps its cell within cap_km only, the
      rest going to the uncapped seeds of the piece. A piece with no seed is left as it is.
  {"band": {"territory", "km"}, "box", "note"}   the land within km of the sea, inside the box (a coast read, « la côte »).
usage: py redraw.py <map> <before map> <rivers.json> <plan.json> [--write]"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import REPO  # noqa: E402

import sys, json, math
sys.path.insert(0, f'{REPO}/.claude/skills/cartographer-draw-from-plate/scripts')
import compose
import shapely
from shapely.geometry import shape, Point, box, LineString, MultiPoint, Polygon
from shapely.ops import unary_union, split
from shapely.strtree import STRtree
mp, before, rivers, plan = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/'), json.load(open(sys.argv[3])), json.load(open(sys.argv[4]))
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0
deg = lambda k, lat: k / (111.32 * math.cos(math.radians(lat)))
polys = lambda g: [] if g.is_empty else [g] if isinstance(g, Polygon) else [q for p in getattr(g, 'geoms', []) for q in polys(p)]
d = json.load(open(mp + '/territories.json')); R = json.load(open(mp + '/registry.json')); reg = {p['id']: p for p in R['territories']}
db = json.load(open(before + '/territories.json')); regb = {p['id']: p for p in json.load(open(before + '/registry.json'))['territories']}
F = {i: g.buffer(0) for i, g in compose.fills(d, reg).items()}
held_before = unary_union([g.buffer(0) for g in compose.fills(db, regb).values()]).buffer(0)
ne = [shape(f['geometry']).buffer(0) for f in json.load(open(compose.GEO + 'naturalearth/ne_10m_admin_1.geojson'))['features'] if f['geometry']]
ne_tree = STRtree(ne)
def land_in(b):
    return unary_union([ne[i] for i in ne_tree.query(b)]).intersection(b).buffer(0)
# the reaches, their downstream link, and the reach nearest a point
reach = {r[0]: r for r in rivers}
up = {}
for r in rivers: up.setdefault(r[1], []).append(r[0])
lines = [LineString(r[4]) for r in rivers]; ltree = STRtree(lines)
def nearest(lon, lat, min_order=4):
    p = Point(lon, lat); best = None
    for i in ltree.query(p.buffer(0.3)):
        if rivers[i][3] < min_order: continue
        dd = lines[i].distance(p)
        if best is None or dd < best[0]: best = (dd, i)
    if best is None: raise SystemExit(f'no river of order {min_order}+ near {lon},{lat}')
    return rivers[best[1]][0]
def upstream(rid):
    seen, todo = set(), [rid]
    while todo:
        x = todo.pop()
        if x in seen: continue
        seen.add(x); todo += up.get(x, [])
    return seen
def downstream_line(rid, bx):
    pts, x = [], rid
    while x in reach:
        pts += reach[x][4]; x = reach[x][1]
    return LineString(pts).intersection(bx)
assign = {}          # territory → ground given in this run
done = shapely.Polygon()   # the ground already settled by an earlier group
T_all = shapely.Polygon()
def give(pid, g, note):
    global done
    g = g.difference(done).buffer(0)
    g = unary_union([q for q in polys(g) if km2(q) >= 20]) if not g.is_empty else g
    if g.is_empty: return
    done = done.union(g).buffer(0)
    if pid is None: return
    if pid not in reg: raise SystemExit(f'{pid} not in the registry')
    assign[pid] = assign.get(pid, shapely.Polygon()).union(g).buffer(0)
    print(f'  {pid}: {km2(g):.0f} km² — {note}')
for grp in plan['groups']:
    bx = box(*grp['box']); lat0 = (grp['box'][1] + grp['box'][3]) / 2
    L = land_in(bx)
    names = {x['territory'] for x in grp.get('basins', []) + grp.get('seeds', []) if x.get('territory')} | ({grp['band']['territory']} if 'band' in grp else set()) | set(grp.get('from', []))
    T = L.difference(held_before).intersection(unary_union([F[p] for p in names if p in F])).buffer(0)   # only the ground of the group's territories
    T_all = T_all.union(T)
    print(f"== {grp.get('note', '')} — {km2(T):.0f} km² given tonight in the box")
    if 'basins' in grp:
        rs = [r for r, l in zip(rivers, lines) if l.intersects(bx)]
        lab = {}
        for k, b in enumerate(grp['basins']):
            s = upstream(nearest(*b['at']))
            for m in b.get('minus', []): s -= upstream(nearest(*m))
            for x in s: lab.setdefault(x, k)
        pts, pl = [], []
        for r in rs:
            for x, y in r[4][::2] + [r[4][-1]]:
                pts.append((x, y)); pl.append(lab.get(r[0], -1))
        cells = shapely.voronoi_polygons(MultiPoint(pts), extend_to=bx.buffer(1))
        ptree = STRtree([Point(p) for p in pts]); per = {}
        for c in cells.geoms:
            hit = [i for i in ptree.query(c) if c.contains(Point(pts[i]))]
            if hit: per.setdefault(pl[hit[0]], []).append(c)
        for k, b in enumerate(grp['basins']):
            near = unary_union([LineString(reach[x][4]) for x in lab if lab[x] == k and x in reach]).buffer(0.6)   # no cell beyond 60 km of its rivers
            g = unary_union(per.get(k, [])).intersection(near).intersection(T)
            if 'lat' in b: g = g.intersection(box(grp['box'][0], b['lat'][0], grp['box'][2], b['lat'][1]))
            give(b['territory'], g, b.get('note', 'basin'))
    if 'seeds' in grp:
        pieces = [L]
        for bpt in grp.get('barriers', []):
            x, pts = nearest(*bpt, min_order=5), []
            while x in reach: pts += reach[x][4]; x = reach[x][1]
            w_, s_, e_, n_ = grp['box']; a, b = pts[0], pts[-1]
            edge = w_ if a[0] < b[0] else e_          # the side of the box the river comes from
            south = Polygon([(edge, a[1])] + pts + [(b[0], s_ - 1), (edge, s_ - 1)]).buffer(0)   # the river's south bank, closed by the box
            pieces = [q for p in pieces for g in (p.intersection(south), p.difference(south)) for q in polys(g)]
        for piece in pieces:
            ss = [s for s in grp['seeds'] if piece.buffer(1e-6).contains(Point(s['lon'], s['lat']))]
            piece = piece.intersection(T)
            if not ss or piece.is_empty: continue
            mpnt = MultiPoint([(s['lon'], s['lat']) for s in ss])
            cells = list(shapely.voronoi_polygons(mpnt, extend_to=bx.buffer(2)).geoms) if len(ss) > 1 else [bx.buffer(2)]
            left = shapely.Polygon(); got = {}
            for s in ss:
                c = next(c for c in cells if c.contains(Point(s['lon'], s['lat']))).intersection(piece)
                if s.get('cap_km'):
                    cap = Point(s['lon'], s['lat']).buffer(deg(s['cap_km'], s['lat'])); left = left.union(c.difference(cap)); c = c.intersection(cap)
                got.setdefault(s['territory'], []).append(c)
            free = [s for s in ss if not s.get('cap_km')]
            if free and not left.is_empty:
                fc = list(shapely.voronoi_polygons(MultiPoint([(s['lon'], s['lat']) for s in free]), extend_to=bx.buffer(2)).geoms) if len(free) > 1 else [bx.buffer(2)]
                for s in free:
                    c = next(c for c in fc if c.contains(Point(s['lon'], s['lat']))).intersection(left)
                    got.setdefault(s['territory'], []).append(c)
            for pid, cs in got.items(): give(pid, unary_union(cs), grp.get('note', 'places'))
    if 'band' in grp:
        land = land_in(bx.buffer(1)); sea = bx.buffer(1).difference(land)
        if 'sea_box' in grp['band']: sea = sea.intersection(box(*grp['band']['sea_box']))   # measured from its own sea only
        g = land.intersection(sea.buffer(deg(grp['band']['km'], lat0)))
        k = deg(20, lat0); g = g.buffer(k).buffer(-k).simplify(0.02).intersection(land)   # its inland edge smoothed, never the coast's teeth
        g = g.intersection(T)
        give(grp['band']['territory'], g, grp.get('note', 'coast'))
# rewrite: every territory holding ground that changed hands
moved = unary_union(list(assign.values())).buffer(0) if assign else shapely.Polygon()
A = d['anchors']; src = next(s['id'] for s in d['sources'] if s['name'].startswith('computed by script'))
cl = {c['territory']: c for c in d['claims']}
touched = {pid for pid, g in F.items() if g.intersects(moved) and km2(g.intersection(moved)) > 1} | set(assign)
for pid in sorted(touched):
    old = F.get(pid, shapely.Polygon())
    new = old.difference(moved).union(assign.get(pid, shapely.Polygon()).simplify(0.005)).buffer(0)   # the dev's outline kept point for point
    new = unary_union([q for q in polys(new) if km2(q) >= 1])
    rings = []
    for q in polys(new):
        for ring in [q.exterior, *q.interiors]:
            pts = list(ring.coords)[:-1]
            if len(pts) < 3: continue
            idx = list(range(len(A), len(A) + len(pts))); A += [list(x) for x in pts]; d['anchorSource'] += [src] * len(pts); rings.append(idx)
    if pid not in cl: cl[pid] = {'territory': pid, 'rings': []}; d['claims'].append(cl[pid])
    cl[pid]['rings'] = rings
    print(f'rewritten {pid}: {km2(old.intersection(T_all)):.0f} → {km2(new.intersection(T_all)):.0f} km² on tonight\'s ground')
if '--write' in sys.argv:
    json.dump(d, open(mp + '/territories.json', 'w')); print('written', mp)
