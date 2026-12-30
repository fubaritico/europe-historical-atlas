"""The coast rule (the dev, 2026-11-28 and again 2026-12-02: a territory's fill bites the sea, its outline never follows the
shore): each listed territory takes the sea next to its coast, up to SEA_KM, each stretch of sea to the nearest coast of any
territory of the map (a Voronoi diagram of coast points) — build_communes.py step 5b, for a whole map folder. The bites are
written as new rings (their points sourced as Natural Earth admin-1, id 7); /cartographer-clean-map's partition welds them after.
usage: py sea_bite.py <map folder> <w,s,e,n> <territory id,…> [--sea-km 40]"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import json, sys, math
from shapely.geometry import Polygon, MultiPoint, box
from shapely.ops import unary_union
from shapely.validation import make_valid
from shapely.strtree import STRtree
from shapely import voronoi_polygons
import shapely
folder, bx, ids = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], sys.argv[3].split(',')
SEA_KM = float(sys.argv[sys.argv.index('--sea-km') + 1]) if '--sea-km' in sys.argv else 40
doc = json.load(open(folder + '/territories.json')); A = doc['anchors']
F = {}
for c in doc['claims']:
    g = None
    for r in c['rings']:
        if len(r) < 3: continue
        p = make_valid(Polygon([A[j] for j in r])); g = p if g is None else g.symmetric_difference(p)
    if g is not None and not g.is_empty: F[c['territory']] = g.buffer(0)
frame = box(*bx); lat = (bx[1] + bx[3]) / 2
deg = lambda k: k / (111.32 * math.cos(math.radians(lat)))
inframe = {k: g for k, g in F.items() if g.intersects(frame)}
land = unary_union(list(inframe.values())).buffer(0)
from shapely.geometry import shape

def computed_source(doc):
    """The id of the map's source for points computed by these scripts, declared once by name (a fixed id named
    another source in another year: 7 is Natural Earth admin-1 in 1200 and undeclared in 1100, 2026-12-03)."""
    name = "computed by script from the year's city sheets (Voronoi cells, smoothing, corridors, slivers)"
    for s in doc['sources']:
        if s['name'] == name:
            return s['id']
    i = max((s['id'] for s in doc['sources']), default=-1) + 1
    doc['sources'].append({'id': i, 'name': name, 'licence': 'fact'})
    return i


NE = f'{ARCHIVE}/outils/geodata/naturalearth/ne_10m_admin_1.geojson'
earth = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(NE))['features']
                     if f['geometry'] and shape(f['geometry']).intersects(frame)]).buffer(0)
sea = frame.difference(land).difference(earth)   # the real sea: no territory, and no land (a desert left empty is not sea)
step, d0 = deg(3), deg(0.75)
pts, lab = [], []
for k, g in inframe.items():
    for q in getattr(g, 'geoms', [g]):
        if q.geom_type != 'Polygon': continue
        n = max(int(q.exterior.length / step), 4)
        for t in range(n): pts.append(q.exterior.interpolate(t / n, normalized=True)); lab.append(k)
near = shapely.dwithin(shapely.points([(p.x, p.y) for p in pts]), sea, deg(3))
pts = [p for p, m in zip(pts, near) if m]; lab = [l for l, m in zip(lab, near) if m]
print(f'{len(pts)} coast points', flush=True)
cells = list(voronoi_polygons(MultiPoint(pts), extend_to=frame).geoms)
tree = STRtree(pts); zones = {}
for c in cells:
    for k in tree.query(c):
        if c.contains(pts[k]):
            if lab[k] in ids: zones.setdefault(lab[k], []).append(c)
            break
cl = {c['territory']: c for c in doc['claims']}
for k, cs in zones.items():
    bite = sea.intersection(unary_union(cs)).intersection(F[k].buffer(deg(SEA_KM)))
    bite = bite.buffer(-d0).buffer(d0).intersection(sea).buffer(0)
    n = 0
    for poly in getattr(bite, 'geoms', [bite]):
        if poly.geom_type != 'Polygon' or poly.area < deg(2) ** 2: continue
        for ring in [poly.exterior, *poly.interiors]:
            p = list(ring.coords)[:-1]; idx = list(range(len(A), len(A) + len(p)))
            A += [list(x) for x in p]; doc['anchorSource'] += [computed_source(doc)] * len(p); cl[k]['rings'].append(idx); n += 1
    print(f'{k}: {bite.area * 111.32**2 * math.cos(math.radians(lat)):.0f} km² of sea, {n} rings', flush=True)
json.dump(doc, open(folder + '/territories.json', 'w'))
