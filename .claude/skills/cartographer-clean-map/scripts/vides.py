"""The voids of a year's map (the dev, 2026-12-09: fill the 1100, 1200 and 1300 like the 1400): Natural Earth's land
within the map's extent minus every territory's fill; each piece over --min km2 with its area, centre, the regions of today
it covers and the territories on its edge. Reads only. usage: py vides.py <map folder> [--min 1000]"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, REPO  # noqa: E402

import sys, json, math, collections
sys.path.insert(0, f'{REPO}/.claude/skills/cartographer-draw-from-plate/scripts')
import compose, shapely
from shapely.geometry import shape, box
from shapely.ops import unary_union
mp = sys.argv[1].rstrip('/'); MIN = float(sys.argv[sys.argv.index('--min') + 1]) if '--min' in sys.argv else 1000
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0
d = json.load(open(mp + '/territories.json')); reg = {p['id']: p for p in json.load(open(mp + '/registry.json'))['territories']}
F = {k: g.buffer(0) for k, g in compose.fills(d, reg).items()}
taken = unary_union(list(F.values())).buffer(0)
ext = box(*taken.bounds).intersection(box(-45, 11.18, 78.75, 76.84))   # the map's bounds (the relief)
U = [(f['properties'].get('shapeName') or f['properties'].get('name'), f['properties'].get('shapeGroup') or f['properties'].get('admin'), shape(f['geometry']).buffer(0))
     for f in json.load(open(f'{ARCHIVE}/outils/geodata/naturalearth/ne-admin1-units.geojson'))['features'] if f['geometry']]
land = unary_union([g for _, _, g in U if g.intersects(ext)]).intersection(ext).buffer(0)
free = land.difference(taken).buffer(0)
parts = [p for p in getattr(free, 'geoms', [free]) if km2(p) >= MIN]
parts.sort(key=km2, reverse=True)
name = lambda k: reg.get(k, {}).get('name', {}).get('fr') if isinstance(reg.get(k, {}).get('name'), dict) else reg.get(k, {}).get('name', k)
print(f'{mp}: free land {km2(free):,.0f} km2, {len(parts)} pieces over {MIN:,.0f} km2')
for p in parts:
    c = p.representative_point(); b = p.buffer(0.05)
    regs = collections.Counter()
    for n, grp, g in U:
        if g.intersects(p): regs[f'{grp}:{n}'] += km2(g.intersection(p))
    nb = [name(k) for k, g in F.items() if g.intersects(b)]
    print(f'{km2(p):>10,.0f} km2  ({c.x:.1f}, {c.y:.1f})  ' + ', '.join(r for r, _ in regs.most_common(4)) + '  | bords: ' + ', '.join(map(str, nb[:6])))
