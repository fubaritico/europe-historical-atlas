"""Rebuild the polities touching a box as ONE partition (the dev, 2026-11-29: borders that do not share their points,
white dots between neighbours, unclaimed zones in the Empire). All their outlines are noded together and cut into
faces; each face goes to the polity whose fill holds it; a face held by two (an overlap) goes to the one it shares the
longest edge with; a face held by none (a gap) is filled — by the sheets of the year inside it when it has some (their holder
climbed to a polity of the map), else by the neighbour with the longest shared edge (deduced, listed). Each polity is
written back from its faces, so two neighbours share the very same points. Polities outside the set are untouched;
their points are reused by position. Unused anchors are dropped at the end (all rings renumbered).
usage: py partition.py <map> lon0,lat0,lon1,lat1 [--write]"""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json, sys, math, time, collections
sys.path.insert(0, ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose, shapely
from shapely.geometry import box, Polygon, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
T0 = time.perf_counter(); log = lambda m: print(f'[partition] {m} — {time.perf_counter() - T0:.1f} s', flush=True)
mp = sys.argv[1].rstrip('/'); B = box(*[float(x) for x in sys.argv[2].split(',')]); LAT = B.centroid.y
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(LAT))
polys = lambda g: [] if g.is_empty else [g] if isinstance(g, Polygon) else [q for p in getattr(g, 'geoms', []) for q in polys(p)]
d = json.load(open(mp + '/polities.json')); reg = {p['id']: p for p in json.load(open(mp + '/registry.json'))['polities']}
A, S = d['anchors'], d['anchorSource']
F = {i: g.buffer(0) for i, g in compose.fills(d, reg).items()}
ids = [i for i, g in F.items() if g.intersects(B)]
log(f'1/6 {len(ids)} polities touching the box')
lines = []
for c in d['claims']:
    if c['polity'] in ids:
        for r in c['rings']:
            pts = [tuple(A[n]) for n in r]
            if len(pts) >= 3: lines.append(shapely.LineString(pts + [pts[0]]))
noded = unary_union(lines)
faces = list(shapely.get_parts(shapely.polygonize(list(shapely.get_parts(noded)))))
log(f'2/6 {len(lines)} rings noded into {len(faces)} faces')
ft = STRtree([F[i] for i in ids]); owner = {}; multi = {}; none = []
_out = [i for i in F if i not in set(ids)]; _otree = STRtree([F[i] for i in _out]) if _out else None
def outside_tree_query(p): return [_out[j] for j in _otree.query(p)] if _otree is not None else []
for k, f in enumerate(faces):
    p = f.representative_point()
    hold = [ids[j] for j in ft.query(p) if F[ids[j]].contains(p)]
    if len(hold) == 1: owner[k] = hold[0]
    elif hold: multi[k] = hold
    elif any(F[o].contains(p) for o in outside_tree_query(p)): owner[k] = None   # a hole of a polity of the set filled by one outside it (Milan in the kingdom of Italy, 2026-12-03): not a gap
    else: none.append(k)
log(f'3/6 faces held by one: {len(owner)}, by several: {len(multi)}, by none: {len(none)}')
facet = STRtree(faces)
def edges(k):
    """polity → length of the edge face k shares with that polity's assigned faces"""
    out = collections.Counter(); f = faces[k]
    for j in facet.query(f):
        if j != k and j in owner:
            x = f.boundary.intersection(faces[j].boundary)
            if x.length: out[owner[j]] += x.length
    return out
# the sheets of the year, to vote on a gap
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
sheets = [(p, i) for p, i in sheets if i]
st = STRtree([p for p, _ in sheets])
# an overlap goes to the holder its sheets name, else to the longest edge
ov_report = []; shared_ov = []
for k, hold in multi.items():
    f = faces[k]; e = edges(k)
    v = collections.Counter(sheets[j][1] for j in st.query(f) if f.contains(sheets[j][0]) and sheets[j][1] in hold)
    if not v and km2(f) >= 100:
        # a big overlap no sheet settles is shared between its holders, each part to the nearest of their outlines
        eps = 1e-6; seeds, slab = [], []
        for i in hold:
            for ln in shapely.get_parts(F[i].difference(f).boundary.intersection(f.buffer(eps))):
                if ln.length == 0: continue
                n = max(int(ln.length / (2 / 111.32)), 1)
                for q in range(n + 1): seeds.append(ln.interpolate(q / n, normalized=True)); slab.append(i)
        if len(set(slab)) > 1:
            cells = shapely.get_parts(shapely.voronoi_polygons(shapely.MultiPoint(seeds), extend_to=f.envelope.buffer(0.5)))
            stree = STRtree(seeds); parts = collections.defaultdict(list)
            for cl in cells:
                for q in stree.query(cl):
                    if cl.contains(seeds[q]): parts[slab[q]].append(cl.intersection(f)); break
            for i, ps in parts.items(): shared_ov.append((i, unary_union(ps)))
            owner[k] = None
            ov_report.append((round(km2(f)), hold, 'shared', {i: round(km2(unary_union(ps))) for i, ps in parts.items()}))
            continue
    owner[k] = max(hold, key=lambda i: (v[i], e[i], F[i].area))
    if km2(f) >= 25: ov_report.append((round(km2(f)), hold, owner[k], dict(v)))
for r in sorted(ov_report, key=lambda r: -r[0]): print('   overlap', *r)
# a big gap that is mostly sea stays empty (the whole map: the Mediterranean, the Baltic are closed by the sea bands)
from shapely.geometry import shape as _shape
ne = [_shape(f['geometry']).buffer(0) for f in json.load(open(compose.GEO + 'naturalearth/ne_10m_admin_1.geojson'))['features']]
net = STRtree(ne)
def land_share(f):
    return sum(ne[j].intersection(f).area for j in net.query(f)) / f.area if f.area else 0
report = []; sea_left = []; shared = []
for k in sorted(none, key=lambda k: faces[k].area):
    f = faces[k]; a = km2(f)
    if a >= 25 and land_share(f) < 0.5:
        sea_left.append(k); owner[k] = None; continue
    votes = collections.Counter(sheets[j][1] for j in st.query(f) if f.contains(sheets[j][0]))
    undrawn = {i: n for i, n in votes.items() if i not in F}
    if a >= 1000 and not undrawn:
        # a big gap is shared, never given whole: each part to the nearest of its neighbours' edges or of the sheets inside
        eps = 1e-6; seeds, slab = [], []
        for j in ft.query(f.buffer(eps)):
            i = ids[j]; edge = F[i].boundary.intersection(f.buffer(eps))
            for ln in shapely.get_parts(edge):
                if ln.length == 0: continue
                n = max(int(ln.length / (2 / 111.32)), 1)
                for q in range(n + 1): seeds.append(ln.interpolate(q / n, normalized=True)); slab.append(i)
        for j in st.query(f):   # only sheets of the polities rebuilt here: a far holder's sheet would rebuild it from this piece alone
            if f.contains(sheets[j][0]) and sheets[j][1] in ids: seeds.append(sheets[j][0]); slab.append(sheets[j][1])
        if seeds:
            cells = shapely.get_parts(shapely.voronoi_polygons(shapely.MultiPoint(seeds), extend_to=f.envelope.buffer(0.5)))
            stree = STRtree(seeds); parts = collections.defaultdict(list)
            for cl in cells:
                for q in stree.query(cl):
                    if cl.contains(seeds[q]): parts[slab[q]].append(cl.intersection(f)); break
            for i, ps in parts.items():
                g = unary_union(ps)
                if not g.is_empty: shared.append((i, g))
            owner[k] = None
            report.append((round(a), [round(v, 2) for v in f.representative_point().coords[0]], 'shared', ', '.join(f'{i} {km2(unary_union(ps)):.0f}' for i, ps in sorted(parts.items(), key=lambda t: -unary_union(t[1]).area)[:6])))
            continue
    if votes:
        # a polity of the registry with no outline anywhere, named by sheets inside the gap, has nowhere else: it takes it
        undrawn = {i: n for i, n in votes.items() if i not in F}
        pool = undrawn or votes; top = max(pool.values()); tied = [i for i, n in pool.items() if n == top]
        if len(tied) > 1:
            e = edges(k); tied.sort(key=lambda i: -e[i])
        owner[k] = tied[0]
        how = f'sheets {dict(votes.most_common(3))}' + (' (no outline elsewhere)' if undrawn else '') + (' (tie: longest edge)' if len(tied) > 1 else '')
    else:
        e = edges(k)
        if not e:
            nb = [ids[j] for j in ft.query(f.buffer(1e-6))]
            e = collections.Counter({i: F[i].boundary.intersection(f.buffer(1e-6)).length for i in nb})
        owner[k] = e.most_common(1)[0][0] if e else None; how = 'deduced from the longest edge'
    if a >= 25: report.append((round(a), [round(v, 2) for v in f.representative_point().coords[0]], owner[k], how))
log(f'4/6 {len(none) - len(sea_left)} gaps filled ({sum(km2(faces[k]) for k in none if owner.get(k)):.0f} km²), {len(multi)} overlaps settled')
for r in sorted(report, key=lambda r: -r[0]): print('   gap', *r)
print(f'   {len(sea_left)} big gaps of sea left empty ({sum(km2(faces[k]) for k in sea_left):.0f} km²)')
new = collections.defaultdict(list)
for k, i in owner.items():
    if i: new[i].append(faces[k])
for i, g in shared + shared_ov: new[i].append(g)
# a polity outside the box that receives a gap keeps its own ground (2026-12-03: a box run over Veneto rebuilt Eichstätt,
# Milan, Savoy from the one piece their sheets won, and dropped the rest)
geom = {i: unary_union(fs + ([F[i]] if i in F and i not in ids else [])).buffer(0) for i, fs in new.items()}
lost = [i for i in ids if i not in geom]
log(f'5/6 {len(geom)} polities rebuilt; lost: {lost}')
if lost: raise SystemExit('a polity lost all its ground: stop')
index = {}
for n, a in enumerate(A): index.setdefault((a[0], a[1]), n)
before = {cl['polity']: sum(len(r) for r in cl['rings']) for cl in d['claims']}
src = S[0]; added = 0
for cl in d['claims']:
    i = cl['polity']
    if i not in geom: continue
    out = []
    for p in polys(geom[i]):
        for r in [p.exterior, *p.interiors]:
            idx = []
            for x, y in list(r.coords)[:-1]:
                n = index.get((x, y))
                if n is None: n = len(A); A.append([x, y]); S.append(src); index[(x, y)] = n; added += 1
                if not idx or idx[-1] != n: idx.append(n)
            if len(idx) > 1 and idx[0] == idx[-1]: idx.pop()
            if len(set(idx)) >= 3: out.append(idx)
    cl['rings'] = out
have = {cl['polity'] for cl in d['claims']}
for i in geom:
    if i in have: continue
    out = []
    for p in polys(geom[i]):
        for r in [p.exterior, *p.interiors]:
            idx = []
            for x, y in list(r.coords)[:-1]:
                n = index.get((x, y))
                if n is None: n = len(A); A.append([x, y]); S.append(src); index[(x, y)] = n; added += 1
                if not idx or idx[-1] != n: idx.append(n)
            if len(set(idx)) >= 3: out.append(idx)
    d['claims'].append({'polity': i, 'rings': out}); before[i] = 0
    print(f'   new outline: {i}, {km2(geom[i]):.0f} km²')
used = sorted({n for cl in d['claims'] for r in cl['rings'] for n in r})
ren = {o: k for k, o in enumerate(used)}
d['anchors'] = [A[o] for o in used]; d['anchorSource'] = [S[o] for o in used]
for cl in d['claims']: cl['rings'] = [[ren[n] for n in r] for r in cl['rings']]
after = {cl['polity']: sum(len(r) for r in cl['rings']) for cl in d['claims']}
print(f'   points of the rebuilt polities: {sum(before[i] for i in geom)} → {sum(after[i] for i in geom)}; anchors of the map: {len(A)} → {len(d["anchors"])}')
if '--write' in sys.argv:
    json.dump(d, open(mp + '/polities.json', 'w'), ensure_ascii=False, indent=2); log(f'6/6 written {mp}/polities.json')
else: log('6/6 plan only')
