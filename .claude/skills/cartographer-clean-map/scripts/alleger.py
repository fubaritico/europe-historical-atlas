# -*- coding: utf-8 -*-
"""Lighten a finished map: far fewer points at sea, then along the borders (the dev, 2026-12-26: 1400 went from 59 686
points to 27 506). Writes a COPY, never the map itself.

1. The sea: each stretch at sea is replaced by the longest chords that leave no land between the old line and the new,
   stay 3 km off the coasts (or as near as the line already was) and cross no other line.
2. The borders: Douglas-Peucker, 500 m, once per shared border (junction to junction), so two neighbours keep one line.
   Lines that would touch are redone finer; so is the border beside a city that would change hands.
Then it proves: every cell of land keeps its holder through the sea pass, no overlap, no broken shape, no city moved.

usage: outils/py alleger.py <map folder> <out folder> [--border-km 0.5] [--sea-only]"""
import json, os, sys
from collections import defaultdict

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage as ni
from shapely.geometry import LineString, Point, Polygon

_HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(_HERE, '..', '..', '_lib'))
from places import REPO  # noqa: E402

SRC, OUT = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
TOL = float(sys.argv[sys.argv.index('--border-km') + 1]) if '--border-km' in sys.argv else .5
if os.path.realpath(SRC) == os.path.realpath(OUT): raise SystemExit('the copy must not be the map itself')
PUBLIC = f'{REPO}/packages/atlas/public/'
D = json.load(open(SRC + '/territories.json')); YEAR = D['year']
overrides = json.load(open(SRC + '/borders.json')) if os.path.exists(SRC + '/borders.json') else {}

META = json.load(open(PUBLIC + 'masks/europe-land.json')); W, H, BOX = META['width'], META['height'], META['bbox']
LAND = np.unpackbits(np.fromfile(PUBLIC + 'masks/europe-land.bin', np.uint8))[:W * H].reshape(H, W).astype(bool)
merc = lambda la: np.log(np.tan(np.pi / 4 + np.radians(la) / 2))
TOP, BOTTOM = merc(BOX['north']), merc(BOX['south'])
ROW_LAT = np.degrees(2 * np.arctan(np.exp(TOP - (TOP - BOTTOM) * (np.arange(H) + .5) / H)) - np.pi / 2)
CELL_KM = (BOX['east'] - BOX['west']) / W * 111.32 * np.cos(np.radians(ROW_LAT))
COAST_KM = ni.distance_transform_edt(~LAND) * CELL_KM[:, None]


def pixels(A):
    """The anchors on the land mask's grid."""
    A = np.asarray(A, float)
    return np.c_[(A[:, 0] - BOX['west']) / (BOX['east'] - BOX['west']) * W, (TOP - merc(np.clip(A[:, 1], -80, 84))) / (TOP - BOTTOM) * H]


def key(a, b): return (min(a, b), max(a, b))


def network(D):
    """Each anchor's neighbours along every outline."""
    V = defaultdict(set)
    for c in D['claims']:
        for r in c['rings']:
            for p, q in zip(r, r[1:] + r[:1]):
                if p != q: V[p].add(q); V[q].add(p)
    return V


def stretches(V, fixed):
    """The lines between two fixed anchors, each once, and the loops that hold none."""
    seen, out = set(), []
    def follow(a, n):
        o = [a, n]; seen.add(key(a, n))
        while o[-1] not in fixed and o[-1] != a:
            nx = [x for x in V[o[-1]] if key(x, o[-1]) not in seen]
            if not nx: break
            seen.add(key(nx[0], o[-1])); o.append(nx[0])
        return o
    for k in [*fixed, *V]:
        for n in V[k]:
            if key(k, n) not in seen: out.append(follow(k, n))
    return out


def without(D, gone):
    """The map without some anchors, renumbered; a ring that would keep fewer than three is left whole."""
    rings = [[(s if len(s := [k for k in r if k not in gone]) > 2 else r) for r in c['rings']] for c in D['claims']]
    used = sorted({k for rs in rings for r in rs for k in r}); at = {k: t for t, k in enumerate(used)}
    return dict(D, anchors=[D['anchors'][k] for k in used], anchorSource=[D['anchorSource'][k] for k in used],
                claims=[dict(c, rings=[[at[k] for k in r] for r in rs]) for c, rs in zip(D['claims'], rings)])


def shapes(D):
    A, o = D['anchors'], {}
    for c in D['claims']:
        g = Polygon()
        for r in c['rings']: g = shapely.symmetric_difference(g, Polygon([A[k] for k in r]).buffer(0))
        o[c['territory']] = g
    return o


def holders(D):
    """Who holds each cell of the mask, as one number a cell."""
    P, o = pixels(D['anchors']), np.zeros((H, W), np.int64)
    for n, c in enumerate(D['claims']):
        q = P[[k for r in c['rings'] for k in r]]
        x0, y0 = np.maximum(q.min(0).astype(int) - 1, 0); x1, y1 = min(W, int(q[:, 0].max()) + 2), min(H, int(q[:, 1].max()) + 2)
        if x1 <= x0 or y1 <= y0: continue
        z = np.zeros((y1 - y0, x1 - x0), bool)
        for r in c['rings']:
            im = Image.new('1', (x1 - x0, y1 - y0)); ImageDraw.Draw(im).polygon([(P[k][0] - x0, P[k][1] - y0) for k in r], fill=1); z ^= np.array(im)
        o[y0:y1, x0:x1] += z * (n * 7919 + 13)
    return o


def lighten_sea(D):
    P = pixels(D['anchors']); X, Y = P.astype(int).T; cx, cy = np.clip(X, 0, W - 1), np.clip(Y, 0, H - 1)
    near = COAST_KM[cy, cx]; sea = (P[:, 0] >= 0) & (X < W) & (P[:, 1] >= 0) & (Y < H) & ~LAND[cy, cx] & (near > 2)
    V = network(D); fixed = {k for k, v in V.items() if len(v) != 2 or not sea[k]}
    runs = [a for a in stretches(V, fixed) if len(a) > 2]
    seg = sorted({key(p, q) for p in V for q in V[p]}); lines = [LineString(P[[p, q]]) for p, q in seg]; tree = shapely.STRtree(lines); laid = []

    def land_between(ks):
        q = P[ks]; x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); x1, y1 = min(W, int(q[:, 0].max()) + 2), min(H, int(q[:, 1].max()) + 2)
        im = Image.new('1', (x1 - x0, y1 - y0)); ImageDraw.Draw(im).polygon([(a - x0, b - y0) for a, b in q], fill=1, outline=1)
        return bool((np.array(im) & LAND[y0:y1, x0:x1]).any())

    def good(a, i, j):
        if j == i + 1: return True
        p, q = P[a[i]], P[a[j]]; n = int(np.hypot(*(q - p))) + 2; z = (p + (q - p) * np.linspace(0, 1, n)[:, None]).astype(int)
        d = COAST_KM[np.clip(z[:, 1], 0, H - 1), np.clip(z[:, 0], 0, W - 1)]; e = min(near[a[i]], near[a[j]]); m = n // 12 if e < 3 else 0
        if d.min() < min(3., e) - .01 or (m and d[m:n - m].size and d[m:n - m].min() < 1.5) or land_between(a[i:j + 1]): return False
        s = LineString([p, q]); ends = {a[i], a[j]}; mine = {key(x, y) for x, y in zip(a[i:j], a[i + 1:j + 1])}
        for h in tree.query(s, predicate='intersects'):
            if seg[h] in mine: continue
            if set(seg[h]) & ends and not lines[h].crosses(s) and lines[h].intersection(s).geom_type == 'Point': continue
            return False
        return all(not l.intersects(s) or (f & ends and l.intersection(s).geom_type == 'Point') for l, f in laid)

    gone = set()
    for a in runs:
        last = len(a) - 1; reach = max(1, last // 4) if a[0] == a[-1] else last; i, kept = 0, {a[0]}
        while i < last:
            j = min(last, i + reach)
            while j > i + 1 and not good(a, i, j): j = i + max(1, int((j - i) * .75)) if j - i > 4 else j - 1
            if j > i + 1: laid.append((LineString([P[a[i]], P[a[j]]]), {a[i], a[j]}))
            kept.add(a[j]); i = j
        gone |= set(a[1:-1]) - kept
    return without(D, gone)


def lighten_borders(D, fine_near):
    A = np.array(D['anchors']); V = network(D); fixed = {k for k, v in V.items() if len(v) != 2}; runs = stretches(V, fixed)

    def dp(a, tol):
        if len(a) < 3 or tol == 0: return a
        P = np.c_[A[a, 0] * np.cos(np.radians(A[a, 1].mean())), A[a, 1]] * 111.32
        if a[0] == a[-1]:   # a loop: cut at its farthest point, never fewer than four anchors
            i = int(np.argmax(np.hypot(*(P - P[0]).T))); r = dp(a[:i + 1], tol) + dp(a[i:], tol)[1:]
            return r if len(set(r)) > 3 else [z for z in a if z in {*r, a[len(a) // 4], a[3 * len(a) // 4], a[-1]}]
        kept, todo = {0, len(a) - 1}, [(0, len(a) - 1)]
        while todo:
            i, j = todo.pop()
            if j < i + 2: continue
            u = P[j] - P[i]; L = u @ u; q = P[i + 1:j] - P[i]; t = np.clip(q @ u / L, 0, 1) if L else np.zeros(len(q)); d = np.hypot(*(q - t[:, None] * u).T); m = int(d.argmax())
            if d[m] > tol: m += i + 1; kept.add(m); todo += [(i, m), (m, j)]
        return [a[i] for i in sorted(kept)]

    tol = [.03 if any(LineString(A[a]).distance(p) < .03 for p in fine_near) else TOL for a in runs]; new = [dp(a, t) for a, t in zip(runs, tol)]
    for _ in range(14):   # lines that touch are redone finer, down to the line as it was
        S = [(LineString(A[[p, q]]), i, p, q) for i, a in enumerate(new) for p, q in zip(a, a[1:])]; g = [s[0] for s in S]; bad = set()
        for x, y in zip(*shapely.STRtree(g).query(g, predicate='intersects')):
            if x >= y: continue
            _, i, p, q = S[x]; _, j, r, s = S[y]
            if not (len({p, q} & {r, s}) == 1 and g[x].intersection(g[y]).geom_type == 'Point'): bad |= {i, j}
        bad = {i for i in bad if tol[i] > 0}
        if not bad: break
        for i in bad: tol[i] = tol[i] / 2 if tol[i] > .05 else 0; new[i] = dp(runs[i], tol[i])
    return without(D, set(V) - fixed - {k for a in new for k in a})


def moved_cities(before, after, cities):
    ks = list(before); a, b = shapely.STRtree([before[k] for k in ks]), shapely.STRtree([after[k] for k in ks])
    who = lambda t, p: {ks[i] for i in t.query(p, predicate='within')}
    return [(n, p, x, y) for n, p in cities if (x := who(a, p)) != (y := who(b, p))]


path = PUBLIC + f'content/years/{YEAR}.json'
cities = [(c['place']['name']['fr'], Point(c['place']['lon'], c['place']['lat'])) for c in json.load(open(path))['cities']] if os.path.exists(path) else []
if not cities: print(f'NO CITY READ for {YEAR} ({path}): export the CMS first, or nothing proves that no city moves')
start = shapes(D); at_sea = lighten_sea(D); changed = int(((holders(D) != holders(at_sea)) & LAND).sum())
print(f"sea: {len(D['anchors'])} -> {len(at_sea['anchors'])} points, cells of land that change hands: {changed}")
done, fine = at_sea, []
if '--sea-only' not in sys.argv:
    for _ in range(4):
        done = lighten_borders(at_sea, fine); moved = moved_cities(start, shapes(done), cities)
        if not moved: break
        fine += [m[1] for m in moved]; print('kept finer beside', ', '.join(m[0] for m in moved))
    print(f"borders at {TOL} km: {len(at_sea['anchors'])} -> {len(done['anchors'])} points")
end = shapes(done); base = shapes(at_sea); moved = moved_cities(start, end, cities)
over = (sum(g.area for g in end.values()) - shapely.union_all(list(end.values()), grid_size=1e-6).area) * 7500
before_over = (sum(g.area for g in start.values()) - shapely.union_all(list(start.values()), grid_size=1e-6).area) * 7500
broken = [k for k, g in end.items() if g.is_empty or not g.is_valid]
most = sorted(((round(base[k].symmetric_difference(end[k]).area / base[k].area * 100, 1), k) for k in base if base[k].area), reverse=True)[:5]
print('cities that change hands:', [(m[0], m[2], m[3]) for m in moved]); print(f'overlap km2: {before_over:.1f} -> {over:.1f}; broken shapes: {broken}; most changed by the borders pass (% of area): {most}')
os.makedirs(OUT, exist_ok=True); json.dump(done, open(OUT + '/territories.json', 'w'))
if overrides.get('pairs') or overrides.get('runs'): print('THE MAP HAS HAND-STYLED BORDERS: run remap_borders.py <before> <after> --write, the anchors are renumbered')
if changed or moved or broken or over > before_over + 1: raise SystemExit('NOT CLEAN: do not install this copy')
print('clean:', OUT)
