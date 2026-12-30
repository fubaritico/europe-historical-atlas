"""The defects of the borders in a box of a map: gaps between territories (holes of their union), overlaps, and border
anchors not shared (an anchor of one territory within 300 m of another's outline, on none of its rings).
usage: py mesure.py <map> lon0,lat0,lon1,lat1"""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json, sys, math, collections
sys.path.insert(0, ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose, shapely
from shapely.geometry import box, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
mp = sys.argv[1]; B = box(*[float(x) for x in sys.argv[2].split(',')]); LAT = B.centroid.y
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(LAT))
d = json.load(open(mp + '/territories.json')); A = d['anchors']
F = {i: g.buffer(0) for i, g in compose.fills(d, {}).items()}
ids = [i for i, g in F.items() if g.intersects(B)]
U = unary_union([F[i] for i in ids])
polys = lambda g: [g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))
gaps = [Polygon(h) for p in polys(U) for h in p.interiors if Polygon(h).intersects(B)]
gsz = collections.Counter('<0.01' if km2(g) < 0.01 else '<1' if km2(g) < 1 else '<25' if km2(g) < 25 else '>=25' for g in gaps)
t = STRtree([F[i] for i in ids]); ov = 0.0; nov = 0
for a, i in enumerate(ids):
    for b in t.query(F[i]):
        if b > a:
            x = F[i].intersection(F[ids[b]])
            if not x.is_empty and x.area > 0: ov += km2(x); nov += 1
# anchors of each territory, and the unshared ones near a neighbour
own = collections.defaultdict(set)
for c in d['claims']:
    if c['territory'] in ids:
        for r in c['rings']: own[c['territory']].update(r)
users = collections.Counter(n for s in own.values() for n in s)
lines = {i: F[i].boundary for i in ids}; lt = STRtree([lines[i] for i in ids])
tol = 300 / 111320; lonely = 0; tot = 0
for i in ids:
    for n in own[i]:
        x, y = A[n]
        if not B.contains(shapely.Point(x, y)): continue
        tot += 1
        if users[n] > 1: continue
        p = shapely.Point(x, y)
        if any(ids[k] != i and lines[ids[k]].distance(p) < tol for k in lt.query(p.buffer(tol))): lonely += 1
print(f'{len(ids)} territories in the box, {tot} anchors')
print(f'gaps (holes between territories): {len(gaps)}, {sum(km2(g) for g in gaps):.0f} km² — by size km²: {dict(gsz)}')
print(f'overlaps: {nov} pairs, {ov:.0f} km²')
print(f'border anchors not shared, within 300 m of a neighbour: {lonely} of {tot}')
big = sorted(gaps, key=lambda g: -g.area)[:8]
for g in big: print('   big gap', [round(v, 2) for v in g.centroid.coords[0]], round(km2(g), 1), 'km²')
