"""Each polity's shape built the way the atlas builds it — its rings under the even-odd rule — in a map: the polities
whose shape cannot be computed, and the area of each listed one. usage: py check_shapes.py <map> [id,id]"""
import json, math, sys
import shapely
from shapely.geometry import Polygon
mp = sys.argv[1]; only = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
d = json.load(open(mp + '/polities.json')); A = d['anchors']
bad = []
for c in d['claims']:
    if not c['rings'] or (only and c['polity'] not in only): continue
    try:
        g = None
        for r in c['rings']:
            p = Polygon([A[i] for i in r])
            g = p if g is None else shapely.symmetric_difference(g, p)
        if not g.is_valid: bad.append((c['polity'], 'invalid: ' + shapely.is_valid_reason(g)[:60]))
    except Exception as e:
        bad.append((c['polity'], str(e)[:80]))
print(len(bad), 'shapes that fail'); [print(' ', b) for b in bad[:30]]
