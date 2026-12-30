"""Carry a year's border overrides (borders.json, his colours and weights, CARTO-665) over to a map whose anchors were
renumbered (partition drops unused anchors and renumbers): each anchor of a run is found again in the new map by its
position (his points are kept to the coordinate). A point not found is named, and the run is kept without it only when it
still has two points; nothing is guessed. usage: py remap_borders.py <before map> <after map> [--write]"""
import sys, json
before, after = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
b = json.load(open(before + '/borders.json'))
A0 = json.load(open(before + '/territories.json'))['anchors']; A1 = json.load(open(after + '/territories.json'))['anchors']
key = lambda a: (round(a[0], 7), round(a[1], 7))
where = {}
for i, a in enumerate(A1): where.setdefault(key(a), i)
lost = 0; dropped = 0; runs = []
for r in b.get('runs', []):
    new = []
    for i in r['run']:
        j = where.get(key(A0[i]))
        if j is None: lost += 1
        elif not new or new[-1] != j: new.append(j)
    if len(new) >= 2: runs.append(dict(r, run=new))
    else: dropped += 1
print(f'{len(b.get("runs", []))} runs: {sum(len(r["run"]) for r in b.get("runs", []))} points, {lost} not found, {dropped} runs dropped')
if b.get('pairs'): print(f'WARNING: {len(b["pairs"])} pairs not carried (not read by this tool)')
if '--write' in sys.argv:
    b['runs'] = runs; json.dump(b, open(after + '/borders.json', 'w'), ensure_ascii=False, indent=2); print('written', after)
