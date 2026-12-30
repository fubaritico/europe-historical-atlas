"""Redo the sea of the territories of Great Britain and Man in a map: their fill had comb teeth (2026-11-28, the Voronoi
seeded on two coasts a little apart). Each territory keeps its LAND (its present fill cut by Natural Earth's land), and
takes the sea next to it up to --sea-km, each stretch to the nearest coast — one smooth band, the coast not followed
(the dev's rule). Territories outside the target are not touched; their ground is not sea.
usage: py resea.py <map folder> [--sea-km 40] [--frame w,s,e,n --target GB,IM,IE --land GB,IM,IE,FR,…] [--write]
--frame, --target (the coasts whose territories are redone), --land (all the land of the frame): the British Isles by
default; any coast with comb teeth since 2026-12-04 (Anatolia's Black Sea, the map of 1300)."""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json, math, sys, time
sys.path.insert(0, ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose, shapely
from collections import defaultdict
from shapely.geometry import MultiPoint, Polygon, shape, box as bbox_
from shapely.ops import unary_union
from shapely.strtree import STRtree
T0 = time.perf_counter()
log = lambda m: print(f'[resea] {m} — {time.perf_counter() - T0:.1f} s', flush=True)
mp = sys.argv[1].rstrip('/'); write = '--write' in sys.argv
SEA_KM = float(sys.argv[sys.argv.index('--sea-km') + 1]) if '--sea-km' in sys.argv else 40
_arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
FRAME = [float(v) for v in _arg('--frame', '-12.5,48.5,4.5,62.0').split(',')]
TARGET = _arg('--target', 'GB,IM,IE').split(',')
LAND = _arg('--land', 'GB,IM,IE,FR,BE,NL,FO,NO,DE,DK').split(',')
LAT = (FRAME[1] + FRAME[3]) / 2; deg = lambda k: k / (111.32 * math.cos(math.radians(LAT)))
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(LAT))
polys = lambda g: [] if g.is_empty else [g] if isinstance(g, Polygon) else [q for p in getattr(g, 'geoms', []) for q in polys(p)]
doc = json.load(open(mp + '/territories.json')); reg = {p['id']: p for p in json.load(open(mp + '/registry.json'))['territories']}
F = {i: g.buffer(0) for i, g in compose.fills(doc, reg).items()}
frame = bbox_(*FRAME)
ne = json.load(open(compose.GEO + 'naturalearth/ne_10m_admin_1.geojson'))['features']
isl = [(f['properties'], shape(f['geometry']).buffer(0)) for f in ne if f['properties'].get('iso_a2') in LAND]
isl = [(p, g) for p, g in isl if g.intersects(frame)]
is_ni = lambda p: 'Northern Ireland' in (p.get('geonunit') or '') or 'Northern Ireland' in (p.get('region') or '')
gb = unary_union([g for p, g in isl if p['iso_a2'] in TARGET]).buffer(0)
land_all = unary_union([g for _, g in isl]).buffer(0)
log(f'1/6 {len(F)} territories, Natural Earth land read (the British Isles {km2(gb):.0f} km²)')
targets = [i for i, g in F.items() if g.intersects(frame) and km2(g.intersection(gb)) > 5]
others = unary_union([g for i, g in F.items() if i not in targets and g.intersects(frame)]).buffer(0)
land = {}
for i in targets:
    l = F[i].intersection(land_all).difference(others).buffer(0)
    land[i] = unary_union([q for q in polys(l) if km2(q) > 0.02])
lands = unary_union(list(land.values())).buffer(0)
log(f'2/6 {len(targets)} territories to redo: ' + ', '.join(f'{i} {km2(land[i]):.0f}' for i in sorted(targets, key=lambda i: -land[i].area)))
# the sea to share: what neither a target's land nor another territory holds, and that reaches the open sea (an inland
# hole is not sea)
free = frame.difference(lands).difference(others).buffer(0)
open_sea = frame.difference(land_all.buffer(deg(1)))
sea = unary_union([q for q in polys(free) if q.intersects(open_sea)]).buffer(0)
log(f'3/6 sea to share {km2(sea):.0f} km², inland holes left alone {sum(1 for q in polys(free) if not q.intersects(open_sea))}')
step, d0 = deg(2), deg(0.75)
d1 = deg(3)   # a stretch of sea narrower than 6 km is a tooth: it goes to the neighbour, not to a sliver of coast
pts, lab = [], []
for i in targets:
    for q in polys(land[i]):
        n = max(int(q.exterior.length / step), 4)
        for k in range(n):
            pts.append(q.exterior.interpolate(k / n, normalized=True)); lab.append(i)
near = shapely.dwithin(shapely.points([(q.x, q.y) for q in pts]), sea, deg(1))
pts = [q for q, k in zip(pts, near) if k]; lab = [l for l, k in zip(lab, near) if k]
cells = list(shapely.voronoi_polygons(MultiPoint(pts), extend_to=frame).geoms)
ptree = STRtree(pts); zones = defaultdict(list)
for c in cells:
    for k in ptree.query(c):
        if c.contains(pts[k]): zones[lab[k]].append(c); break
log(f'4/6 {len(pts)} coast points, {len(cells)} cells')
new, taken = {}, 0.0
for i in targets:
    g = land[i]
    if i in zones:
        bite = sea.intersection(unary_union(zones[i])).intersection(land[i].buffer(deg(SEA_KM)))
        bite = bite.buffer(-d1).buffer(d1).intersection(sea)
        g = unary_union([g, bite]).buffer(0); taken += km2(bite)
    new[i] = g
# what the opening left unclaimed inside the bands (teeth, seams) goes to the territory it touches most
band = unary_union([land[i].buffer(deg(SEA_KM)) for i in targets])
left = sea.intersection(band).difference(unary_union(list(new.values()))).buffer(0)
given = 0
for q in sorted(polys(left), key=lambda q: q.area):
    if km2(q) < 0.01: continue
    qb = q.buffer(deg(0.3)); best = max(targets, key=lambda i: new[i].intersection(qb).area)
    if new[best].intersection(qb).area > 0 and km2(q) < 4000:
        new[best] = unary_union([new[best], q]).buffer(0); given += 1
log(f'5a/6 {given} leftover pieces of sea given to the territory they touch')
# the seam holes (the opening trims the bite along the coast): a hole no other territory holds is filled
allnew = list(new.items()); tree = STRtree([g for _, g in allnew] + [others])
for i, g in list(new.items()):
    parts = []
    for q in polys(g):
        keep = []
        for h in q.interiors:
            hp = Polygon(h)
            if any((k == len(allnew) or allnew[k][0] != i) and tree.geometries[k].intersection(hp).area > 0.2 * hp.area for k in tree.query(hp)): keep.append(h)
        parts.append(Polygon(q.exterior, keep))
    new[i] = unary_union([p for p in parts if km2(p) > 0.2]).buffer(0)
# no overlap between two targets, nor with the others
done = None
for i in sorted(targets, key=lambda i: land[i].area):
    g = new[i].difference(others)
    if done is not None: g = g.difference(done)
    new[i] = unary_union([p for p in polys(g.buffer(0)) if km2(p) > 0.2]); done = new[i] if done is None else unary_union([done, new[i]])
# a territory that also lies far from the British Isles (Norway) keeps everything it has out there, untouched
zone = gb.buffer(deg(SEA_KM * 2.5))
for i in targets:
    far = F[i].difference(zone)
    if km2(far) > 1: new[i] = unary_union([new[i].intersection(zone), far]).buffer(0)
log(f'5/6 sea taken {taken:.0f} km²')
A, S = doc['anchors'], doc['anchorSource']
before = {c['territory']: sum(len(r) for r in c['rings']) for c in doc['claims']}
index = {(round(a[0], 9), round(a[1], 9)): n for n, a in enumerate(A) if a}
src = S[0] if S else 0; added = 0; rep = []
for c in doc['claims']:
    i = c['territory']
    if i not in new: continue
    out = []
    clean = []
    for p in polys(new[i]):
        rnd = lambda r: [(round(x, 9), round(y, 9)) for x, y in r.coords]
        rp = Polygon(rnd(p.exterior), [rnd(h) for h in p.interiors])
        # a ring that touches itself at a point (two pieces of sea meeting at one corner) is written as its pieces
        clean += polys(rp if rp.is_valid else shapely.make_valid(rp))
    for p in clean:
        if km2(p) < 0.05: continue
        for r in [p.exterior, *p.interiors]:
            idx = []
            for x, y in list(r.coords)[:-1]:
                q = (round(x, 9), round(y, 9)); n = index.get(q)
                if n is None:
                    n = len(A); A.append([q[0], q[1]]); S.append(src); index[q] = n; added += 1
                if not idx or idx[-1] != n: idx.append(n)
            if len(set(idx)) >= 3: out.append(idx)
    c['rings'] = out; rep.append((i, before[i], sum(len(r) for r in out), len(out)))
for i, b, a, n in sorted(rep, key=lambda t: -t[1]): print(f'   {i}: {b} → {a} points, {n} rings')
print(f'   total of the redone territories: {sum(r[1] for r in rep)} → {sum(r[2] for r in rep)} points')
if write:
    json.dump(doc, open(mp + '/territories.json', 'w'), ensure_ascii=False, indent=2)
    log(f'6/6 written {mp}/territories.json, {added} anchors added')
else: log('6/6 plan only, nothing written')
