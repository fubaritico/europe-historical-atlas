"""The quality of a map's lines (the dev, 2026-12-07: « des points parasites, des clusters de points, des points trop
rapprochés … qui pourraient être simplifiés »): per territory's rings, consecutive points closer than 150 m, clusters (3+
points within 300 m), spikes (an angle under 15° with arms over 1 km), points that add nothing (deviation under 30 m
from their neighbours' chord), tiny rings. Totals and the worst territories. usage: py qualite.py <map> [--box w,s,e,n]"""
import sys, json, math, collections
d = json.load(open(sys.argv[1].rstrip('/') + '/territories.json')); A = d['anchors']
bx = [float(v) for v in sys.argv[sys.argv.index('--box') + 1].split(',')] if '--box' in sys.argv else None
def km(a, b):
    k = math.cos(math.radians((a[1] + b[1]) / 2)); return math.hypot((a[0] - b[0]) * k, a[1] - b[1]) * 111.32
tot = collections.Counter(); worst = collections.defaultdict(collections.Counter)
for c in d['claims']:
    for r in c['rings']:
        P = [A[i] for i in r]; n = len(P)
        if n < 3: continue
        if bx and not any(bx[0] <= x <= bx[2] and bx[1] <= y <= bx[3] for x, y in P): continue
        tot['points'] += n; tot['rings'] += 1
        per = sum(km(P[i], P[(i + 1) % n]) for i in range(n))
        if per < 3: tot['tiny rings (<3 km)'] += 1; worst[c['territory']]['tiny'] += 1
        for i in range(n):
            a, b, e = P[i - 1], P[i], P[(i + 1) % n]
            if km(b, e) < 0.15: tot['too close (<150 m)'] += 1; worst[c['territory']]['close'] += 1
            if km(P[i - 2], b) < 0.3 and km(a, b) < 0.3: tot['clusters (3 in 300 m)'] += 1; worst[c['territory']]['cluster'] += 1
            ab, be, ae = km(a, b), km(b, e), km(a, e)
            if ab > 1 and be > 1:
                cosang = (ab * ab + be * be - ae * ae) / (2 * ab * be)
                if math.degrees(math.acos(max(-1, min(1, cosang)))) < 15: tot['spikes (<15°)'] += 1; worst[c['territory']]['spike'] += 1
            if ae > 0:
                s = abs((e[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (e[1] - a[1])) / math.hypot(e[0] - a[0], e[1] - a[1]) * 111.32 * math.cos(math.radians(b[1]))
                if s < 0.03: tot['useless (<30 m off the chord)'] += 1; worst[c['territory']]['useless'] += 1
print(dict(tot))
for pid, cnt in sorted(worst.items(), key=lambda kv: -sum(kv[1].values()))[:12]: print(' ', pid, dict(cnt))
