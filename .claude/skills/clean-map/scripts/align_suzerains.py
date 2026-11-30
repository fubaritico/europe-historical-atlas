"""Align the suzerain of each polity of a year's registry on the base's hierarchy links (read-only on the base).
A polity is moved only when the base names ONE suzerain for it among the links that carry a source line (or, failing
any sourced link, one among the unsourced), and that suzerain is a polity of the registry. Everything else is listed.
usage: py align_suzerains.py <year> [--scope <polity id>] [--keep <id,id>] [--only <id,id>] [--write]   (writes years/<year>-dessin and years/<year>)"""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json, sqlite3, sys, collections
ROOT = ROOT + '/packages/'
year = int(sys.argv[1]); write = '--write' in sys.argv
scope = sys.argv[sys.argv.index('--scope') + 1] if '--scope' in sys.argv else None
keep = set(sys.argv[sys.argv.index('--keep') + 1].split(',')) if '--keep' in sys.argv else set()
only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
Y = ROOT + 'atlas/public/years/'
src = open(f'{Y}{year}-dessin/registry.json', encoding='utf-8').read()
assert src == open(f'{Y}{year}/registry.json', encoding='utf-8').read(), 'the two registries differ: stop'
doc = json.loads(src)
dump = lambda o: json.dumps(o, indent=2, ensure_ascii=False)
assert dump(doc) == src, 'round trip changes the file: stop'
reg = doc['polities']; byid = {p['id']: p for p in reg}
byt = {p['territory']: p['id'] for p in reg if p.get('territory') is not None}
byw = {p['wikidata']: p['id'] for p in reg if p.get('wikidata')}
db = sqlite3.connect(f'file:{ROOT}cms/cms.db?mode=ro', uri=True)
rows = db.execute("""select tv.territory_id, ts.territory_id, tr.name, tr.wikidata, h.id,
  (select count(*) from hierarchy_links_lines l where l._parent_id = h.id
     and lower(coalesce(l.quotation, '')) not like '%source requise%')
  from hierarchy_links h join titles tv on tv.id = h.vassal_id and tv.deleted_at is null
  join titles ts on ts.id = h.suzerain_id and ts.deleted_at is null join territories tr on tr.id = ts.territory_id
  where h.deleted_at is null and h.date_start_year <= ? and (h.date_end_year is null or h.date_end_year >= ?)""",
  (year, year)).fetchall()
links = collections.defaultdict(list)
for r in rows: links[r[0]].append(r)
moved, same, several, unmapped, nolink, cycle = [], 0, [], [], [], []
def under(a, b):
    while a: 
        if a == b: return True
        a = byid[a]['suzerain'] if a in byid else None
    return False
for p in reg:
    if p.get('territory') is None: continue
    if scope and p.get('suzerain') != scope: continue
    if p['id'] in keep: continue
    if only is not None and p['id'] not in only: continue
    ls = links.get(p['territory'], [])
    if not ls:
        if p.get('suzerain'): nolink.append(p['name'])
        continue
    pool = [l for l in ls if l[5]] or ls
    cands = {}
    for l in pool: cands[l[1]] = (l[2], byt.get(l[1]) or byw.get(l[3]), bool(l[5]))
    if len(cands) > 1: several.append((p['name'], p.get('suzerain'), sorted(c[0] for c in cands.values()))); continue
    name, pid, sourced = next(iter(cands.values()))
    if pid is None: unmapped.append((p['name'], p.get('suzerain'), name)); continue
    if pid == p.get('suzerain'): same += 1; continue
    if pid == p['id'] or under(pid, p['id']): cycle.append((p['name'], name)); continue
    moved.append((p['name'], p.get('suzerain'), pid, 'lu' if sourced else 'sans ligne')); p['suzerain'] = pid
print(f'{len(moved)} to move, {same} already right, {len(several)} with several suzerains, {len(unmapped)} whose suzerain is not on the map, {len(nolink)} without a link, {len(cycle)} cycles')
print('\nMOVED'); [print('  ', *m, sep=' | ') for m in moved]
print('\nSEVERAL'); [print('  ', *m, sep=' | ') for m in several]
print('\nNOT ON THE MAP'); [print('  ', *m, sep=' | ') for m in unmapped]
print('\nNO LINK', len(nolink)); print('  ', ', '.join(nolink[:60]))
print('\nCYCLES', cycle)
if write:
    out = dump(doc)
    for d in (f'{year}-dessin', str(year)): open(f'{Y}{d}/registry.json', 'w', encoding='utf-8').write(out)
    print('\nWRITTEN')
