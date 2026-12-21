"""Land no polity holds (Natural Earth's land minus every fill), open to the sea, so the partition's faces miss it
(Scania, 2026-11-29). A piece with sheets of the year inside goes to their holders — the whole piece to one holder, or shared
between several by the nearest sheet — with 10 km of its sea; a piece with no sheet stays empty and is listed (the
research). Run partition.py after it, so the new edges are shared.
usage: py terres_libres.py <map> [--min-km2 50] [--write]"""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json, sys, math, time, collections
sys.path.insert(0, ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose, shapely
from shapely.geometry import shape, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
T0 = time.perf_counter(); log = lambda m: print(f'[terres_libres] {m} — {time.perf_counter() - T0:.1f} s', flush=True)
mp = sys.argv[1].rstrip('/'); MIN = float(sys.argv[sys.argv.index('--min-km2') + 1]) if '--min-km2' in sys.argv else 50
MAX = 50000; REACH = 150   # km², km: a bigger piece is a zone of blur (the steppe, Siberia), never filled from sheets
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0
polys = lambda g: [] if g.is_empty else [g] if isinstance(g, Polygon) else [q for p in getattr(g, 'geoms', []) for q in polys(p)]
d = json.load(open(mp + '/polities.json')); reg = {p['id']: p for p in json.load(open(mp + '/registry.json'))['polities']}
F = {i: g.buffer(0) for i, g in compose.fills(d, reg).items()}
ft = STRtree(list(F.values())); fid = list(F)
c = {'cities': compose.year_sheets(d['year'])}   # the export, cut a file a year (CMS-676)
byt = {p['territory']: i for i, p in reg.items() if p.get('territory') is not None}
byw = {p['wikidata']: i for i, p in reg.items() if p.get('wikidata')}
def polity_of(city):
    h = city.get('holder') or {}
    if h.get('territory') in byt: return byt[h['territory']]
    if h.get('wikidata') in byw: return byw[h['wikidata']]
    for ch in city.get('chain') or []:
        for t in ch['titles']:
            if t.get('territory') in byt: return byt[t['territory']]
    return None
sheets = [(Point(x['place']['lon'], x['place']['lat']), polity_of(x)) for x in c['cities']
          if x['date'].get('at', {}).get('year') == d['year'] and x['place'].get('lon') is not None]
sheets = [(p, i) for p, i in sheets if i]; st = STRtree([p for p, _ in sheets])
# the land of the area the map covers (its polities' envelope)
env = unary_union(list(F.values())).envelope
ne = [shape(f['geometry']).buffer(0) for f in json.load(open(compose.GEO + 'naturalearth/ne_10m_admin_1.geojson'))['features']]
ne = [g for g in ne if g.intersects(env)]
free = []
for g in ne:
    held = [list(F.values())[j] for j in ft.query(g)]
    rest = g.difference(unary_union(held)) if held else g
    free += [q for q in polys(rest.buffer(0)) if km2(q) > 0.5]
free = [q for q in polys(unary_union(free).buffer(0)) if km2(q) >= MIN]
log(f'1/3 {len(free)} pieces of land held by no polity, {sum(km2(q) for q in free):.0f} km²')
add = collections.defaultdict(list); left = []
for q in sorted(free, key=lambda q: -q.area):
    inside = [(sheets[j][0], sheets[j][1]) for j in st.query(q) if q.contains(sheets[j][0])]
    where = [round(v, 2) for v in q.representative_point().coords[0]]
    if not inside or km2(q) > MAX:
        left.append((round(km2(q)), where)); continue
    # only the land within REACH of a sheet (the drawing's reach rule); the rest stays empty
    k = REACH / (111.32 * math.cos(math.radians(q.centroid.y)))
    q = q.intersection(unary_union([p.buffer(k) for p, _ in inside])).buffer(0)
    if q.is_empty: continue
    holders = collections.Counter(i for _, i in inside)
    if len(holders) == 1:
        add[next(iter(holders))].append(q); print('   given', round(km2(q)), where, dict(holders))
    else:
        cells = shapely.get_parts(shapely.voronoi_polygons(shapely.MultiPoint([p for p, _ in inside]), extend_to=q.envelope.buffer(0.5)))
        parts = collections.defaultdict(list)
        for cl in cells:
            for p, i in inside:
                if cl.contains(p): parts[i].append(cl.intersection(q)); break
        for i, ps in parts.items(): add[i].append(unary_union(ps))
        print('   shared', round(km2(q)), where, {i: round(km2(unary_union(ps))) for i, ps in parts.items()})
for r in left: print('   left empty (no sheet)', *r)
log(f'2/3 {sum(len(v) for v in add.values())} pieces to {len(add)} polities; {len(left)} left empty ({sum(r[0] for r in left)} km²)')
others = unary_union(list(F.values()))
A, S = d['anchors'], d['anchorSource']; index = {}
for n, a in enumerate(A): index.setdefault((a[0], a[1]), n)
claims = {cl['polity']: cl for cl in d['claims']}
for i, ps in add.items():
    piece = unary_union(ps)
    lat = piece.centroid.y; k10 = 10 / (111.32 * math.cos(math.radians(lat)))
    landall = unary_union([ne[j] for j in STRtree(ne).query(piece.buffer(k10))])
    sea = piece.buffer(k10).difference(landall).difference(others)
    g = unary_union([F.get(i, Polygon()), piece, sea]).buffer(0)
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
    else: d['claims'].append({'polity': i, 'rings': out})
if '--write' in sys.argv:
    json.dump(d, open(mp + '/polities.json', 'w'), ensure_ascii=False, indent=2); log(f'3/3 written {mp}/polities.json')
else: log('3/3 plan only')
