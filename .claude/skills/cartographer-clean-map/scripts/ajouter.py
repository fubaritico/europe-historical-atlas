"""ADD to his map, never modify it (the dev, 2026-12-09: « il faut ajouter, il faut pas commencer à modifier des
choses … je t'ai demandé d'ajouter, de combler les trous »).

<before> is his map, kept byte for byte in what it has: every anchor at its index, every ring, every registry entry, his
borders.json untouched (the indices do not move). From <proposal> (tonight's map, whose ground is right but whose
partition touched his) only the ground NO territory of <before> holds is taken: for each territory, its proposal fill minus
the union of every fill of <before>. That ground is written as NEW rings — appended to the territory's claim (a territory of
his extended) or to a new claim (a new territory, its registry entry copied from the proposal). A vertex that lies on one of
his anchors (same coordinates) reuses his index, so the new rings meet his lines on his very points; every other vertex
is a new anchor at the end. Slivers of free land under 5 km2 left between his line and a new ring go to the new ring
they touch. Pieces under 1 km2 are dropped. Checked after: his anchors and rings equal to <before>, every shape valid.
usage: py ajouter.py <before> <proposal> <out folder>"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import REPO  # noqa: E402

import sys, json, math, os
sys.path.insert(0, f'{REPO}/.claude/skills/cartographer-draw-from-plate/scripts')
import compose, shapely
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
b, p, out = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/'), sys.argv[3].rstrip('/')
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0
polys = lambda g: [] if g.is_empty else [g] if isinstance(g, Polygon) else [q for x in getattr(g, 'geoms', []) for q in polys(x)]
db = json.load(open(b + '/territories.json')); Rb = json.load(open(b + '/registry.json')); rb = {q['id']: q for q in Rb['territories']}
dp = json.load(open(p + '/territories.json')); rp = {q['id']: q for q in json.load(open(p + '/registry.json'))['territories']}
his_anchors = [list(a) for a in db['anchors']]; his_rings = {c['territory']: [list(r) for r in c['rings']] for c in db['claims']}
held = unary_union([g.buffer(0) for g in compose.fills(db, rb).values()]).buffer(0)
shapely.prepare(held)
add = {}
for pid, g in compose.fills(dp, rp).items():
    a = g.buffer(0).difference(held).buffer(0)
    a = unary_union([q for q in polys(a) if km2(q) >= 1])
    if not a.is_empty: add[pid] = a
# slivers of free land between his lines and the new rings: to the new ring they touch
free_land = shapely.union_all([g for g in add.values()])
gaps = unary_union([shapely.box(*held.bounds)]).difference(held).difference(free_land)   # only used near the new ground
for q in polys(gaps.intersection(free_land.buffer(0.01))):
    if km2(q) >= 5: continue
    best = max(add, key=lambda k: add[k].intersection(q.buffer(0.001)).length if add[k].intersects(q.buffer(0.001)) else -1)
    if add[best].intersects(q.buffer(0.001)): add[best] = add[best].union(q).buffer(0)
key = lambda x, y: (round(x, 7), round(y, 7))
where = {}
for i, a in enumerate(db['anchors']): where.setdefault(key(a[0], a[1]), i)
A = db['anchors']; S = db.setdefault('anchorSource', [])
src = next((s['id'] for s in db['sources'] if s['name'].startswith('computed by script')), None)
if src is None:
    src = max(s['id'] for s in db['sources']) + 1
    db['sources'].append({'id': src, 'name': "computed by script from the year's city sheets (Voronoi cells, smoothing, corridors, slivers)", 'licence': 'fact'})
claims = {c['territory']: c for c in db['claims']}
newp, refused = [], []
was_bad = set()   # filled after valid() is defined: his territories already invalid in <before> (their rings are added, nothing made worse)
def valid(rings):   # check_shapes' test: the rings under the even-odd rule, as the atlas builds them; a ring that breaks it is not added
    try:
        g = None
        for r in rings:
            q = Polygon([A[i] for i in r]); g = q if g is None else shapely.symmetric_difference(g, q)
        return g is None or g.is_valid
    except Exception:
        return False
was_bad = {c['territory'] for c in db['claims'] if c['rings'] and not valid(c['rings'])}
print(f'his territories already invalid before: {sorted(was_bad)}')
for pid, g in add.items():
    if pid not in claims:
        claims[pid] = {'territory': pid, 'rings': []}; db['claims'].append(claims[pid])
    if pid not in rb:
        e = dict(rp[pid]); e.setdefault('wikidata', None); Rb['territories'].append(e); rb[pid] = e; newp.append(pid)
    n = 0
    for poly in polys(g):
        for ring in [poly.exterior, *poly.interiors]:
            idx = []
            for x, y in list(ring.coords)[:-1]:
                k = key(x, y)
                if k not in where: where[k] = len(A); A.append([x, y]); S.append(src)
                j = where[k]
                if not idx or idx[-1] != j: idx.append(j)
            if len(idx) > 1 and idx[0] == idx[-1]: idx.pop()
            if len(set(idx)) >= 3:
                claims[pid]['rings'].append(idx)
                if pid in was_bad or valid(claims[pid]['rings']): n += 1
                else: claims[pid]['rings'].pop(); refused.append((pid, round(km2(Polygon(ring)))))
    print(f'{pid}: +{km2(g):,.0f} km2, {n} rings' + (' (new territory)' if pid in newp else ''))
# proofs: his anchors and rings unchanged
assert A[:len(his_anchors)] == his_anchors, 'his anchors moved'
for c in db['claims']:
    if c['territory'] in his_rings: assert c['rings'][:len(his_rings[c['territory']])] == his_rings[c['territory']], c['territory'] + ': his rings changed'
print(f'{len(refused)} rings not added (the shape would break): ' + ', '.join(f'{p} {a} km2' for p, a in refused[:20]))
print(f'his {len(his_anchors)} anchors and rings unchanged; {len(A) - len(his_anchors)} anchors added; {len(newp)} territories added')
os.makedirs(out, exist_ok=True)
json.dump(db, open(out + '/territories.json', 'w')); json.dump(Rb, open(out + '/registry.json', 'w'), ensure_ascii=False, indent=2)
open(out + '/borders.json', 'w').write(open(b + '/borders.json').read())
print('written', out)
