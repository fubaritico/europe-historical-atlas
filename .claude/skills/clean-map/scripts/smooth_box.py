"""Smooth the polities of a map inside a box (the dev, 2026-12-02: the comb teeth left by a carve against provinces):
every polity's ground in the box opened then closed by --km (2): what is thinner than twice that — a spike, a notch, a
sliver — goes; then any part under --min-km2 (50) left in the box is dropped. Outside the box nothing moves. Each
touched polity is rebuilt as rings (new points sourced 7); /clean-map's partition fills what was freed and welds.
usage: py smooth_box.py <map folder> <w,s,e,n> [--km 2] [--min-km2 50] [--out <folder>]"""
import json, sys, math
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid
folder, bx = sys.argv[1], [float(v) for v in sys.argv[2].split(',')]
KM = float(sys.argv[sys.argv.index('--km') + 1]) if '--km' in sys.argv else 2
MIN = float(sys.argv[sys.argv.index('--min-km2') + 1]) if '--min-km2' in sys.argv else 50
out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else folder
doc = json.load(open(folder + '/polities.json')); A = doc['anchors']
frame = box(*bx); lat = (bx[1] + bx[3]) / 2; d = KM / (111.32 * math.cos(math.radians(lat)))
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(lat))
n_touched = 0
for c in doc['claims']:
    g = None
    for r in c['rings']:
        if len(r) < 3: continue
        p = make_valid(Polygon([A[j] for j in r])); g = p if g is None else g.symmetric_difference(p)
    if g is None or g.is_empty or not g.intersects(frame): continue
    g = g.buffer(0); inside = g.intersection(frame)
    sm = inside.buffer(-d).buffer(2 * d).buffer(-d).intersection(frame)        # opened, then closed
    sm = unary_union([q for q in getattr(sm, 'geoms', [sm]) if q.geom_type == 'Polygon' and km2(q) >= MIN])
    new = unary_union([g.difference(frame), sm]).buffer(0)
    if new.symmetric_difference(g).area < 1e-9: continue
    rings = []
    for q in getattr(new, 'geoms', [new]):
        if q.geom_type != 'Polygon': continue
        for ring in [q.exterior, *q.interiors]:
            pts = list(ring.coords)[:-1]
            if len(pts) < 3: continue
            rings.append(list(range(len(A), len(A) + len(pts)))); A += [list(x) for x in pts]; doc['anchorSource'] += [7] * len(pts)
    c['rings'] = rings; n_touched += 1
json.dump(doc, open(out + '/polities.json', 'w'))
print(f'{n_touched} polities smoothed in the box')
