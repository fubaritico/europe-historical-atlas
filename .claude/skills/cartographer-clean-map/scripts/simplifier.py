"""Clean the points tonight's work laid on a year's map (the dev, 2026-12-07: « plus de points parasites, ni de clusters de
points … qui pourraient être simplifiés ; ça fait partie du nettoyage ») — never a point of his drawing.

An anchor may go only when: it lies outside the land the map BEFORE tonight held (`--before`, 50 m margin — his lines and
everything inside them are kept point for point); it is not a junction (rings meeting it do not all share its two
neighbours); every ring through it keeps four points or more; and in every ring through it, it lies within TOL of the
chord of its two neighbours — 300 m on land, 2 km over the sea (an outline over the sea is cut at the coast, never seen).
A removed anchor leaves every ring that shared it, so two neighbours keep one line. Rounds until nothing moves; no two
neighbours removed in one round.
usage: py simplifier.py <map> <before map> [--sea-only] [--sea-km 2] [--close-m 150] [--write]

2026-12-09 (the dev: « plein de chiffonnage de points »): an anchor of tonight within --close-m of a neighbour on its line,
in every ring through it, goes too — the clusters of the coasts; the line moves by less than --close-m."""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import REPO  # noqa: E402

import sys, json, math, collections, re
from shapely.validation import explain_validity
sys.path.insert(0, f'{REPO}/.claude/skills/cartographer-draw-from-plate/scripts')
import compose
import shapely
from shapely.geometry import shape, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
mp, before = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
d = json.load(open(mp + '/territories.json')); A = d['anchors']
db = json.load(open(before + '/territories.json')); regb = {p['id']: p for p in json.load(open(before + '/registry.json'))['territories']}
held = unary_union([g.buffer(0) for g in compose.fills(db, regb).values()]).buffer(0.0005)   # ~50 m
CLOSE = (float(sys.argv[sys.argv.index('--close-m') + 1]) if '--close-m' in sys.argv else 150.0) / 1000
SEA_TOL = float(sys.argv[sys.argv.index('--sea-km') + 1]) if '--sea-km' in sys.argv else 2.0
ne = [shape(f['geometry']).buffer(0) for f in json.load(open(compose.GEO + 'naturalearth/ne_10m_admin_1.geojson'))['features'] if f['geometry']]
land = unary_union(ne).buffer(0)
used = sorted({i for c in d['claims'] for r in c['rings'] for i in r})
pts = shapely.points([A[i] for i in used])
shapely.prepare(held); shapely.prepare(land)
his = {(round(a[0], 7), round(a[1], 7)) for a in db['anchors']}   # 2026-12-09: his POINTS are kept, not his area — his sea bands cover tonight's coasts
inheld = {i: (round(A[i][0], 7), round(A[i][1], 7)) in his for i in used}
if '--sea-only' in sys.argv:   # the pass on the sea: every point on land or on the coast (50 m) is kept, whoever drew it
    coast = land.buffer(0.0005); shapely.prepare(coast)
    inheld = dict(zip(used, shapely.contains(coast, pts)))
onland = dict(zip(used, shapely.contains(land, pts)))
rings = [r for c in d['claims'] for r in c['rings']]
def dev_km(a, b, e):
    k = math.cos(math.radians(b[1])); ax, ay, bx_, by, ex, ey = a[0] * k, a[1], b[0] * k, b[1], e[0] * k, e[1]
    L = math.hypot(ex - ax, ey - ay)
    if L == 0: return math.hypot(bx_ - ax, by - ay) * 111.32
    return abs((ex - ax) * (ay - by) - (ax - bx_) * (ey - ay)) / L * 111.32
start = sum(len(r) for r in rings)
for rnd in range(30):
    where = collections.defaultdict(list)
    for k, r in enumerate(rings):
        for p, i in enumerate(r): where[i].append((k, p))
    cand = []
    for i, occ in where.items():
        if inheld.get(i, True): continue
        tol = 0.3 if onland.get(i, True) else SEA_TOL
        nb = set(); ok = True; worst = 0
        for k, p in occ:
            r = rings[k]; n = len(r)
            if n <= 4: ok = False; break
            a, e = r[p - 1], r[(p + 1) % n]; nb.add(frozenset((a, e)))
            dv = dev_km(A[a], A[i], A[e]); worst = max(worst, dv)
            near_km = min(math.hypot((A[a][0] - A[i][0]) * math.cos(math.radians(A[i][1])), A[a][1] - A[i][1]), math.hypot((A[e][0] - A[i][0]) * math.cos(math.radians(A[i][1])), A[e][1] - A[i][1])) * 111.32
            if dv > tol and near_km > CLOSE: ok = False; break
        if ok and len(nb) == 1: cand.append((worst, i))
    cand.sort(); gone, lock = set(), set()
    for _, i in cand:
        if i in lock: continue
        gone.add(i)
        for k, p in where[i]:
            r = rings[k]; lock.add(r[p - 1]); lock.add(r[(p + 1) % len(r)])
    if not gone: break
    while True:   # the guard: a removal that leaves a ring crossing itself is put back
        bad = set()
        for r in rings:
            if not any(i in gone for i in r): continue
            nr = [i for i in r if i not in gone]
            poly = shapely.Polygon([A[i] for i in nr])
            if not poly.is_valid and shapely.Polygon([A[i] for i in r]).is_valid:
                m = re.search(r'\[([-\d.e]+) ([-\d.e]+)\]', explain_validity(poly))
                g = [i for i in r if i in gone]
                if m is None: bad |= set(g); continue
                x, y = float(m.group(1)), float(m.group(2)); dist = lambda i: math.hypot(A[i][0] - x, A[i][1] - y)
                near = [i for i in g if dist(i) < 0.01]   # 2026-12-09: ~1 km, not 9 — the wide guard put every removal back
                bad |= set(near or [min(g, key=dist)])
        if not bad: break
        gone -= bad
    if not gone: break
    rings = [[i for i in r if i not in gone] for r in rings]
    print(f'round {rnd + 1}: {len(gone)} anchors removed')
it = iter(rings)
for c in d['claims']:
    c['rings'] = [next(it) for _ in c['rings']]
print(f'ring points {start} → {sum(len(r) for r in rings)}')
if '--write' in sys.argv:
    json.dump(d, open(mp + '/territories.json', 'w')); print('written', mp)
