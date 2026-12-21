"""A misplaced city whose holder's ground does not touch its cell (2026-12-03, the 8 cities of the East left by
city_cells.py): the land between the city and its holder goes to the holder when no sheet of another holder stands on
it — the way is a band (--km wide, 40 by default) from the city to the nearest point of the holder's ground, minus the
Voronoi cells of every sheet of the year held by anyone else. The part of that band joined to the city is given; if it
does not reach the holder, nothing is written and the case is listed. On a copy; partition.py welds after.
usage: py corridor.py <map> <cities.json> <names,…> [--km 40] [--units <geojson,…>] [--enclave [--enc-km 15]] [--write]"""
import json, sys, math
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
sys.path.insert(0, ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose, shapely
from shapely.geometry import Point, LineString, Polygon, MultiPoint, box
from shapely.ops import nearest_points, unary_union
m = sys.argv[1].rstrip('/'); KM = float(sys.argv[sys.argv.index('--km') + 1]) if '--km' in sys.argv else 40
ENC = float(sys.argv[sys.argv.index("--enc-km") + 1]) if "--enc-km" in sys.argv else 15
d = json.load(open(m + '/polities.json')); reg = {p['id']: p for p in json.load(open(m + '/registry.json'))['polities']}
F = {i: g.buffer(0) for i, g in compose.fills(d, reg).items()}
c = {'cities': compose.year_sheets(d['year'])}   # the export, cut a file a year (CMS-676)
byt = {p['territory']: i for i, p in reg.items() if p.get('territory') is not None}
def polity_of(x):
    h = x.get('holder') or {}
    if h.get('territory') in byt: return byt[h['territory']]
    for ch in x.get('chain') or []:
        for t in ch['titles']:
            if t.get('territory') in byt: return byt[t['territory']]
    return None
S = [(Point(x['place']['lon'], x['place']['lat']), polity_of(x)) for x in c['cities']
     if x['date'].get('at', {}).get('year') == d['year'] and x['place'].get('lon') is not None]
polys = lambda g: [] if g.is_empty else [g] if isinstance(g, Polygon) else [q for p in getattr(g, 'geoms', []) for q in polys(p)]
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y))
from shapely.geometry import shape
UNITS = [shape(f['geometry']).buffer(0) for fn in (sys.argv[sys.argv.index('--units') + 1].split(',') if '--units' in sys.argv else [])
         for f in json.load(open(fn))['features']]
gives = {}
for cc in json.load(open(sys.argv[2])):
    if cc['name'] not in sys.argv[3].split(','): continue
    p = Point(cc['x'], cc['y']); to = cc['to']; k = 111.32 * math.cos(math.radians(cc['y']))
    q = nearest_points(F[to], p)[0]
    band = LineString([p, q]).buffer(KM / 2 / k).intersection(unary_union([g for i, g in F.items() if i != to]))
    W = band.envelope.buffer(1.0)
    pts = [(s, h) for s, h in S if W.contains(s)]
    cells = shapely.get_parts(shapely.voronoi_polygons(MultiPoint([s for s, _ in pts]), extend_to=W))
    foreign = []
    for cl in cells:
        for s, h in pts:
            if cl.contains(s):
                if h is not None and h != to and s.distance(p) * k > 3: foreign.append(cl)   # a sheet with no holder on the map (the military orders) blocks nothing
                break
    free = band.difference(unary_union(foreign)).buffer(0)
    part = [g for g in polys(free) if g.distance(p) < 1e-6]
    if not part: print(f"{cc['name']}: the city's own cell is cut off — left"); continue
    g = part[0]
    if g.distance(F[to]) * k > 1.0:
        if "--enclave" not in sys.argv: print(f"{cc['name']}: does not reach {to} ({g.distance(F[to]) * k:.0f} km short) — left"); continue
        g = g.intersection(p.buffer(ENC / k)).buffer(0); g = [q for q in polys(g) if q.distance(p) < 1e-6][0]
        print(f"{cc['name']}: an enclave of {to}, its cell within {ENC:.0f} km")
    if UNITS:   # snapped to today's districts: a district goes when half of it lies in the way, never with another holder's sheet in it
        land = unary_union([h for i, h in F.items() if i != to]); fu = unary_union(foreign) if foreign else Polygon()
        sel = []
        for u in UNITS:
            if not u.intersects(g): continue
            mine = u.contains(p)
            if not mine and (u.intersection(g).area / u.area < 0.5 or any(u.contains(s) for s, h in pts if h is not None and h != to)): continue
            sel.append(u.difference(fu) if mine else u)
        g2 = unary_union(sel).intersection(land).buffer(0)
        g2 = [q for q in polys(g2) if q.distance(p) < 1e-6]
        if g2: g = g2[0]
        if g.distance(F[to]) * k > 1.0 and '--enclave' not in sys.argv: print(f"{cc['name']}: by districts, does not reach {to} — left"); continue
    took = {i: round(km2(h.intersection(g))) for i, h in F.items() if i != to and h.intersects(g) and km2(h.intersection(g)) > 0.5}
    print(f"{cc['name']}: {round(km2(g))} km² to {to}, taken from {took}")
    gives.setdefault(to, []).append(g)
if '--write' in sys.argv and gives:
    A, Sx = d['anchors'], d['anchorSource']; index = {}
    for n, a in enumerate(A): index.setdefault((a[0], a[1]), n)
    G = {}
    for to, gs in gives.items():
        G[to] = unary_union([F[to], *gs]).buffer(0)
    cut = unary_union([g for gs in gives.values() for g in gs])
    for i, h in F.items():
        if i not in G and h.intersects(cut): G[i] = h.difference(cut).buffer(0)
    claims = {cl['polity']: cl for cl in d['claims']}
    for i, g in G.items():
        out = []
        for pg in polys(g):
            for r in [pg.exterior, *pg.interiors]:
                idx = []
                for x, y in list(r.coords)[:-1]:
                    n = index.get((x, y))
                    if n is None: n = len(A); A.append([x, y]); Sx.append(Sx[0]); index[(x, y)] = n
                    if not idx or idx[-1] != n: idx.append(n)
                if len(set(idx)) >= 3: out.append(idx)
        claims[i]['rings'] = out
    json.dump(d, open(m + '/polities.json', 'w'), ensure_ascii=False, indent=2); print('written', m)
