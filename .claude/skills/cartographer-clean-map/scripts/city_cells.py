"""Move a misplaced city's ground to its holder (the dev, 2026-12-03: « traite ces villes » — cities are border
pivots): around each city of the list, the cell of a Voronoi diagram of all the base's sheets of the year (--year, 1200 by default) in the box, cut from
the territory drawn under it, smoothed by --km (3), goes to the holder's territory — only when the cell touches that territory
(else it would be an enclave: listed, left), or when the holder has no shape yet (its first ground). On a copy;
/cartographer-clean-map's partition welds after. usage: py city_cells.py <map folder> <w,s,e,n> <cities.json> [--km 3] [--cap-km 45] [--year 1200]
cities.json: [{"name", "x", "y", "to": <registry territory id>}]"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402

import json, sys, math, sqlite3
from shapely.geometry import Polygon, Point, MultiPoint, box
from shapely.ops import unary_union
from shapely.validation import make_valid
from shapely import voronoi_polygons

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


folder, bx, cities = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], json.load(open(sys.argv[3]))
KM = float(sys.argv[sys.argv.index('--km') + 1]) if '--km' in sys.argv else 3
YEAR = int(sys.argv[sys.argv.index('--year') + 1]) if '--year' in sys.argv else 1200
CAP = float(sys.argv[sys.argv.index('--cap-km') + 1]) if '--cap-km' in sys.argv else 45   # where the sheets are few, a cell runs far
lat = (bx[1] + bx[3]) / 2; d = KM / (111.32 * math.cos(math.radians(lat)))
db = sqlite3.connect(f'file:{CMS_DB}?mode=ro', uri=True)
pts = [Point(x, y) for x, y in db.execute("""select json_extract(p.location,'$.coordinates[0]'), json_extract(p.location,'$.coordinates[1]')
  from place_periods pp join places p on p.id = pp.place_id where pp.deleted_at is null and p.deleted_at is null
  and pp.date_start_year <= ? and coalesce(pp.date_end_year, pp.date_start_year) >= ?""", (YEAR, YEAR))
       if x is not None and bx[0] - 1 <= x <= bx[2] + 1 and bx[1] - 1 <= y <= bx[3] + 1]
cells = list(voronoi_polygons(MultiPoint(pts), extend_to=box(bx[0] - 2, bx[1] - 2, bx[2] + 2, bx[3] + 2)).geoms)
doc = json.load(open(folder + '/territories.json')); A = doc['anchors']
cl = {c['territory']: c for c in doc['claims']}
def fill(pid):
    g = None
    for r in cl[pid]['rings'] if pid in cl else []:
        if len(r) < 3: continue
        p = make_valid(Polygon([A[j] for j in r])); g = p if g is None else g.symmetric_difference(p)
    return g.buffer(0) if g is not None else None
F = {k: fill(k) for k in cl}
def add(pid, geom):
    if pid not in cl: doc['claims'].append({'territory': pid, 'rings': []}); cl[pid] = doc['claims'][-1]
    for q in getattr(geom, 'geoms', [geom]):
        if q.geom_type != 'Polygon': continue
        for ring in [q.exterior, *q.interiors]:
            p = list(ring.coords)[:-1]
            if len(p) < 3: continue
            idx = list(range(len(A), len(A) + len(p))); A.extend([list(x) for x in p]); doc['anchorSource'].extend([computed_source(doc)] * len(p))
            cl[pid]['rings'].append(idx)
for c in cities:
    pt = Point(c['x'], c['y']); to = c['to']
    under = next((k for k, g in F.items() if g is not None and g.contains(pt)), None)
    if under == to: print(f"  {c['name']}: already under {to}"); continue
    cell = next((q for q in cells if q.contains(pt)), None)
    if cell is None or under is None: print(f"  {c['name']}: no cell or nothing under it — left"); continue
    cell = cell.intersection(pt.buffer(CAP / (111.32 * math.cos(math.radians(lat)))))
    piece = cell.intersection(F[under]).buffer(-d).buffer(2 * d).buffer(-d).intersection(F[under]).buffer(0)
    piece = unary_union([q for q in getattr(piece, 'geoms', [piece]) if q.geom_type == 'Polygon' and q.contains(pt)] or [piece])
    if not piece.contains(pt): print(f"  {c['name']}: the smoothed cell lost the city — left"); continue
    tg = F.get(to)
    if tg is not None and piece.distance(tg) > d: print(f"  {c['name']}: its cell does not touch {to} — left (would be an enclave)"); continue
    add(under, piece); add(to, piece)                    # even-odd: out of the one, into the other
    F[under] = F[under].difference(piece); F[to] = piece if tg is None else unary_union([tg, piece])
    print(f"  {c['name']}: {piece.area * 111.32**2 * math.cos(math.radians(lat)):.0f} km² from {under} to {to}")
json.dump(doc, open(folder + '/territories.json', 'w'))
