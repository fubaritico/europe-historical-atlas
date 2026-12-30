"""What of HIS map changed (the dev, 2026-12-09: « il faut ajouter, pas modifier »): per territory of <before>, the land it
lost in <after> and its points no longer there (by coordinates). usage: py ce_qui_a_bouge.py <before> <after>"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import REPO  # noqa: E402

import sys, json, math
sys.path.insert(0, f'{REPO}/.claude/skills/cartographer-draw-from-plate/scripts')
import compose
b, a = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
km2 = lambda g: g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0
db, da = json.load(open(b + '/territories.json')), json.load(open(a + '/territories.json'))
rb = {p['id']: p for p in json.load(open(b + '/registry.json'))['territories']}; ra = {p['id']: p for p in json.load(open(a + '/registry.json'))['territories']}
Fb, Fa = compose.fills(db, rb), compose.fills(da, ra)
key = lambda p: (round(p[0], 7), round(p[1], 7))
kept = {key(p) for p in da['anchors']}
used_b = {i for c in db['claims'] for r in c['rings'] for i in r}
gone = sum(1 for i in used_b if key(db['anchors'][i]) not in kept)
print(f'his points used: {len(used_b)}, no longer in the map: {gone}')
loss = []
for pid, g in Fb.items():
    h = Fa.get(pid)
    lost = km2(g.buffer(0).difference(h.buffer(0))) if h is not None else km2(g)
    if lost > 1: loss.append((lost, pid))
loss.sort(reverse=True)
print(f'territories that lost more than 1 km2: {len(loss)}, total {sum(l for l, _ in loss):,.0f} km2')
for l, p in loss[:12]: print(f'  {p}: −{l:,.0f} km2')
