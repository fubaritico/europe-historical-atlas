"""Give ground to a territory from a reading (2026-12-03, the Middle East of 1200: the Shirvan read between the Gök Çay and
the Caspian, Antioch by its districts, Cyrenaica held by the Banu Sulaym) — two ways, both on a copy, partition.py after:
  --units <geojson>:<name>|<name>…   today's districts (geoBoundaries shapeName): they go to the territory, taken from
                                     whoever holds them; with --replace the territory keeps only them (the rest of its
                                     old ground left empty, for partition.py to give by the sheets inside)
  --free <lon,lat>;… --km R          the land no territory holds within R km of those points (the cities read), so a
                                     region nobody holds is given only as far as the reading reaches (the 150 km rule)
usage: py give_ground.py <map> <territory id> (--units … | --free … --km R) [--clip-units <geojson>:<name>|…] [--write]"""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json, sys, math
sys.path.insert(0, ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose
from shapely.geometry import shape, Point, Polygon
from shapely.ops import unary_union
mp, pid = sys.argv[1].rstrip('/'), sys.argv[2]
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
polys = lambda g: [] if g.is_empty else [g] if isinstance(g, Polygon) else [q for p in getattr(g, 'geoms', []) for q in polys(p)]
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0
d = json.load(open(mp + '/territories.json')); reg = {p['id']: p for p in json.load(open(mp + '/registry.json'))['territories']}
if pid not in reg: raise SystemExit(f'{pid} is not in the registry: declare it first')
F = {i: g.buffer(0) for i, g in compose.fills(d, reg).items()}
def units(spec):
    fn, names = spec.split(':', 1); want = set(names.split('|'))
    us = {f['properties']['shapeName']: shape(f['geometry']).buffer(0) for f in json.load(open(fn))['features'] if f['properties']['shapeName'] in want}
    missing = want - set(us)
    if missing: raise SystemExit(f'units not found: {sorted(missing)}')
    return unary_union(list(us.values()))
ne = None
if arg('--units'):
    piece = units(arg('--units'))
else:
    pts = [Point(*map(float, s.split(','))) for s in arg('--free').split(';')]; R = float(arg('--km'))
    reach = unary_union([p.buffer(R / (111.32 * math.cos(math.radians(p.y)))) for p in pts])
    ne = [shape(f['geometry']).buffer(0) for f in json.load(open(compose.GEO + 'naturalearth/ne_10m_admin_1.geojson'))['features']]
    land = unary_union([g for g in ne if g.intersects(reach)]).intersection(reach)
    piece = land.difference(unary_union([g for g in F.values() if g.intersects(reach)])).buffer(0)
    piece = unary_union([q for q in polys(piece) if any(q.distance(p) < 0.05 for p in pts)])   # only the free land the cities stand in
if arg('--clip-units'): piece = piece.intersection(units(arg('--clip-units'))).buffer(0)
G = {pid: piece if '--replace' in sys.argv else unary_union([F.get(pid, Polygon()), piece]).buffer(0)}
for i, g in F.items():
    if i != pid and g.intersects(piece):
        lost = g.intersection(piece)
        if km2(lost) > 0.5: print(f'   {i} loses {km2(lost):.0f} km²')
        G[i] = g.difference(piece).buffer(0)
if '--replace' in sys.argv and pid in F: print(f'   {pid}: {km2(F[pid]):.0f} → {km2(piece):.0f} km² (the rest left empty)')
else: print(f'   {pid}: gains {km2(piece.difference(F.get(pid, Polygon()))):.0f} km²')
if '--write' in sys.argv:
    A, S = d['anchors'], d['anchorSource']; index = {}
    for n, a in enumerate(A): index.setdefault((a[0], a[1]), n)
    claims = {cl['territory']: cl for cl in d['claims']}
    for i, g in G.items():
        out = []
        for p in polys(g):
            for r in [p.exterior, *p.interiors]:
                idx = []
                for x, y in list(r.coords)[:-1]:
                    n = index.get((x, y))
                    if n is None: n = len(A); A.append([x, y]); S.append(S[0]); index[(x, y)] = n
                    if not idx or idx[-1] != n: idx.append(n)
                if len(set(idx)) >= 3: out.append(idx)
        if i in claims: claims[i]['rings'] = out
        else: d['claims'].append({'territory': i, 'rings': out})
    json.dump(d, open(mp + '/territories.json', 'w'), ensure_ascii=False, indent=2); print('written', mp)
