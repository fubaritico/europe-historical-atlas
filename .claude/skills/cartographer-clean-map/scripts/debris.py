"""The debris of a map that /cartographer-clean-map's checks do not see (the dev, 2026-12-02: « des trucs qui traînent, des tracés
parasites ») — per territory: (1) detached parts far from its main body and small (a shard left by a move or a sea bite),
(2) slivers — long thin parts, (3) seams — two rings of the same territory sharing points, which the atlas draws as a line
inside the territory. Real islands and the lords' enclaves are listed apart: a part on land with a city sheet of its holder
inside is kept. With --fix <out folder>: every sliver, and every coastal shard under --fix-km2 (50), is given to the territory that
surrounds it most (its collar), or dropped when only the sea is around — written as rings to both (even-odd), on a
copy; /cartographer-clean-map's partition welds them after. Enclaves and islands are never touched.
usage: py debris.py <map folder> [--max-km2 300] [--far-km 15] [--out report.json] [--fix <out folder> [--fix-km2 50] [--fix-enclaves-in w,s,e,n] [--keep id,…] [--fix-in w,s,e,n]]"""
import json, sys, math, collections
from shapely.geometry import Polygon
from shapely.validation import make_valid
folder = sys.argv[1]
MAX = float(sys.argv[sys.argv.index('--max-km2') + 1]) if '--max-km2' in sys.argv else 300
FAR = float(sys.argv[sys.argv.index('--far-km') + 1]) if '--far-km' in sys.argv else 15
doc = json.load(open(folder + '/territories.json')); A = doc['anchors']
reg = {p['id']: p for p in json.load(open(folder + '/registry.json'))['territories']}
def km2(g): return g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y))
out = collections.defaultdict(list)
FIXES = []
from shapely.geometry import box as _bx
ENCL = _bx(*map(float, sys.argv[sys.argv.index('--fix-enclaves-in') + 1].split(','))) if '--fix-enclaves-in' in sys.argv else None   # a box where no enclave is wanted (no lord's disc there)
KEEP = set(sys.argv[sys.argv.index('--keep') + 1].split(',')) if '--keep' in sys.argv else set()   # territories whose enclaves are real (castles)
FIXBOX = _bx(*map(float, sys.argv[sys.argv.index('--fix-in') + 1].split(','))) if '--fix-in' in sys.argv else None   # fix only inside this box (2026-12-03: a fix over Veneto touched Norway)
FIXKM = float(sys.argv[sys.argv.index('--fix-km2') + 1]) if '--fix-km2' in sys.argv else 50
F = {}
for c in doc['claims']:
    g = None
    for r in c['rings']:
        if len(r) < 3: continue
        p = make_valid(Polygon([A[j] for j in r])); g = p if g is None else g.symmetric_difference(p)
    if g is not None and not g.is_empty: F[c['territory']] = g.buffer(0)
from shapely.strtree import STRtree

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


_ids = list(F); _tree = STRtree([F[i] for i in _ids])
def tree_query(geom): return [_ids[k] for k in _tree.query(geom)]
for c in doc['claims']:
    pid = c['territory']; g = None; owners = collections.Counter()
    for r in c['rings']:
        if len(r) < 3: continue
        for j in set(r): owners[j] += 1
        p = make_valid(Polygon([A[j] for j in r])); g = p if g is None else g.symmetric_difference(p)
    if g is None or g.is_empty: continue
    g = g.buffer(0)
    shared = sum(1 for j, n in owners.items() if n > 1)
    if shared > 20: out['seam'].append((pid, shared))
    parts = [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
    if not parts: continue
    main = max(parts, key=lambda q: q.area)
    for q in parts:
        if q is main: continue
        a = km2(q)
        if a > MAX: continue
        d = q.distance(main) * 111.32 * math.cos(math.radians(q.centroid.y))
        thin = 4 * math.pi * q.area / (q.length ** 2) if q.length else 1     # 1 = a disc, near 0 = a thread
        kind = 'sliver' if thin < 0.12 else 'shard'
        ring = q.buffer(0.02).difference(q)                       # a ~2 km collar: what lies around the part
        around = sum(F[o].intersection(ring).area for o in tree_query(ring) if o != pid) / ring.area
        if kind == 'shard': kind = 'enclave' if around > 0.9 else 'shard-coast' if around > 0.05 else 'island'
        if FIXBOX is not None and not FIXBOX.contains(q.centroid): pass
        elif kind == 'sliver' or (kind == 'shard-coast' and a < FIXKM) or (kind == 'enclave' and ENCL is not None and ENCL.contains(q.centroid) and pid not in KEEP):
            best = max(((F[o].intersection(ring).area, o) for o in tree_query(ring) if o != pid), default=(0, None))
            FIXES.append((pid, best[1] if best[0] > 0.05 * ring.area else None, q))
        out[kind].append((pid, round(a, 1), round(d, 1), round(q.centroid.x, 3), round(q.centroid.y, 3), round(thin, 2)))
for k in ('sliver', 'enclave', 'shard-coast', 'island'):
    rows = out[k]; print(f'== {k}s: {len(rows)} (detached parts under {MAX:.0f} km²)')
    for pid, territories in collections.Counter(r[0] for r in rows).most_common(15):
        print(f'   {territories:4}  {reg.get(pid, {}).get("name", pid)}')
print(f'== seams (rings of one territory sharing more than 20 points): {len(out["seam"])}')
for pid, n in sorted(out['seam'], key=lambda t: -t[1])[:15]: print(f'   {n:6} points  {reg.get(pid, {}).get("name", pid)}')
if '--out' in sys.argv: json.dump(out, open(sys.argv[sys.argv.index('--out') + 1], 'w'), ensure_ascii=False)

if '--fix' in sys.argv:
    dest = sys.argv[sys.argv.index('--fix') + 1]
    cl = {c['territory']: c for c in doc['claims']}
    given = collections.Counter()
    for pid, to, q in FIXES:
        for ring in [q.exterior, *q.interiors]:
            pts = list(ring.coords)[:-1]
            if len(pts) < 3: continue
            idx = list(range(len(A), len(A) + len(pts))); A += [list(x) for x in pts]; doc['anchorSource'] += [computed_source(doc)] * len(pts)
            cl[pid]['rings'].append(idx)
            if to: cl[to]['rings'].append(list(idx))
        given[(pid, to)] += 1
    json.dump(doc, open(dest + '/territories.json', 'w'))
    print(f'fixed {len(FIXES)} parts:', ', '.join(f'{a}→{b or "mer"} ×{n}' for (a, b), n in given.most_common(12)))
