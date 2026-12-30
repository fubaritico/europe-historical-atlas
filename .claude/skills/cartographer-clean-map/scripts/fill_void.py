"""Fill the voids of a year's map from a plan, touching nothing drawn (the dev, 2026-12-07: « combler les vides de la carte
1400 … faire attention à ne pas casser la carte dessinée »). Each entry of the plan gives a territory (declared in the registry
when new) and the ground read for it: today's regions (`units`, `ISO3:name` of ne-admin1.geojson, or a geoBoundaries
file:name), and/or the land within `km` of its places. Only FREE land is given — Natural Earth's land minus every fill of
the map, minus what an earlier entry of the plan took — so no outline of the map moves. Run partition.py after.
usage: py fill_void.py <map folder> <plan.json> [--write]"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, REPO  # noqa: E402

import sys, json, math
sys.path.insert(0, f'{REPO}/.claude/skills/cartographer-draw-from-plate/scripts')
import compose
from shapely.geometry import shape, Point, box
from shapely.ops import unary_union
mp, plan = sys.argv[1].rstrip('/'), json.load(open(sys.argv[2]))
U = f'{ARCHIVE}/outils/geodata/naturalearth/ne-admin1-units.geojson'
d = json.load(open(mp + '/territories.json')); R = json.load(open(mp + '/registry.json')); reg = {p['id']: p for p in R['territories']}
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0
taken = unary_union([g.buffer(0) for g in compose.fills(d, reg).values()]).buffer(0)
cache = {}
def units(names):
    out = []
    for n in names:
        fn, nm = (n.split('::', 1) if '::' in n else (U, n))
        if fn not in cache: cache[fn] = {f['properties']['shapeName']: f['geometry'] for f in json.load(open(fn))['features']}
        if nm not in cache[fn]: raise SystemExit(f'unit not found: {n}')
        out.append(shape(cache[fn][nm]).buffer(0))
    return unary_union(out)
allu = []
for e in plan['entries']:
    for k in ('units', 'clip'):
        if e.get(k): allu.append(units(e[k]))
    for p in e.get('places', []): allu.append(Point(p['lon'], p['lat']).buffer(e.get('km', 60) / 111.32 / math.cos(math.radians(p['lat']))))
area = unary_union(allu).buffer(0)
ne = [shape(f['geometry']).buffer(0) for f in json.load(open(compose.GEO + 'naturalearth/ne_10m_admin_1.geojson'))['features'] if f['geometry']]
land = unary_union([g for g in ne if g.intersects(area)]).intersection(area).buffer(0)
free = land.difference(taken).buffer(0)
src = next((s['id'] for s in d['sources'] if s['name'].startswith('computed by script')), None)
if src is None:
    src = max(s['id'] for s in d['sources']) + 1; d['sources'].append({'id': src, 'name': "computed by script from the year's city sheets (Voronoi cells, smoothing, corridors, slivers)", 'licence': 'fact'})
cl = {c['territory']: c for c in d['claims']}
A = d['anchors']
for e in plan['entries']:
    pid = e['id']
    g = None
    if e.get('units'): g = units(e['units'])
    if e.get('places'):
        c = unary_union([Point(p['lon'], p['lat']).buffer(e.get('km', 60) / 111.32 / math.cos(math.radians(p['lat']))) for p in e['places']])
        g = c if g is None else g.union(c)
    if e.get('clip'): g = g.intersection(units(e['clip']))
    if e.get('bbox'): g = g.intersection(box(*e['bbox']))
    give = g.intersection(free).buffer(0)
    give = give.buffer(-0.01).buffer(0.01).intersection(free).buffer(0)   # no hair
    if km2(give) < 30:
        print(f'{pid}: no free land — not declared'); continue
    if 'territory' in e: raise SystemExit(f'{pid}: the plan gives the CMS number under « territory »; it is « cmsId » since 2026-12-30')
    if pid not in reg:
        p = {k: e.get(k) for k in ('id', 'name', 'rank')}; p.update(status='country', suzerain=e.get('suzerain'), existsFrom=None, existsTo=None,
              colour=e.get('colour', '#9a8f7a'), wikidata=e.get('wikidata'), cmsId=e.get('cmsId'))
        if p['cmsId'] is None: del p['cmsId']
        # wikidata stays, null when unknown: the registry's schema requires the key (2026-12-09, cities:alerts refused four maps)
        R['territories'].append(p); reg[pid] = p; print(f'declared {pid} ({e["rank"]}) under {e.get("suzerain")}')
    free = free.difference(give).buffer(0)
    if pid not in cl: cl[pid] = {'territory': pid, 'rings': []}; d['claims'].append(cl[pid])
    n = 0
    for poly in getattr(give, 'geoms', [give]):
        if poly.geom_type != 'Polygon' or km2(poly) < 30: continue
        poly = poly.simplify(0.01)
        for ring in [poly.exterior, *poly.interiors]:
            pts = list(ring.coords)[:-1]
            if len(pts) < 3: continue
            idx = list(range(len(A), len(A) + len(pts))); A += [list(x) for x in pts]; d['anchorSource'] += [src] * len(pts)
            cl[pid]['rings'].append(idx); n += 1
    print(f'{pid}: {km2(give):.0f} km² of free land, {n} rings')
print(f'free land left in the plan\'s area: {km2(free):.0f} km²')
if '--write' in sys.argv:
    json.dump(d, open(mp + '/territories.json', 'w')); json.dump(R, open(mp + '/registry.json', 'w'), ensure_ascii=False, indent=2); print('written', mp)
