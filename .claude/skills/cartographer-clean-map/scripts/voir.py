"""Draw the rings of a map folder inside a box, one colour per territory. usage: py voir.py <map folder> <out.png> lon0,lat0,lon1,lat1"""
import json, sys, collections, colorsys
from PIL import Image, ImageDraw
m, out, box = sys.argv[1], sys.argv[2], [float(x) for x in sys.argv[3].split(',')]
d = json.load(open(m + '/territories.json')); A = d['anchors']
S = int(sys.argv[4]) if len(sys.argv) > 4 else 110; W_, H_ = int((box[2] - box[0]) * S), int((box[3] - box[1]) * S * 1.65)
im = Image.new('RGB', (W_, H_), (245, 240, 228)); dr = ImageDraw.Draw(im)
px = lambda p: ((p[0] - box[0]) * S, (box[3] - p[1]) * S * 1.65)
n = collections.Counter(); k = 0
for c in d['claims']:
    hit = False; col = tuple(int(255 * v) for v in colorsys.hsv_to_rgb((k * 0.381) % 1, 0.85, 0.7))
    for r in c['rings']:
        pts = [A[i] for i in r]
        if not any(box[0] <= p[0] <= box[2] and box[1] <= p[1] <= box[3] for p in pts): continue
        hit = True; n[c['territory']] += len(r)
        dr.line([px(p) for p in pts] + [px(pts[0])], fill=col, width=1)
    if hit: k += 1
im.save(out)
for p, v in n.most_common(40): print(v, p)
print('total', sum(n.values()), im.size)
