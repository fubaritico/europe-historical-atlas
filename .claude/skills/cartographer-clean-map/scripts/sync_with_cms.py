"""Synchronize a year's map with the CMS — the base is the one source of truth (the dev, 2026-12-04: « une seule source
de vérité … dès le départ … le script de vérification peut aussi corriger »; files/plans/contribution/names.md, row C).
Replaces align_suzerains.py. Read-only on the base; writes the registry of years/<year> (and of years/<year>-dessin
when it exists — the two must be equal before).

1. TIE every country of the map to its CMS territory: its Wikidata, else its name (the territory's French name or one of
   its other names), and only when exactly one territory answers and no other country holds it already.
2. SUZERAIN of every tied country, from the base's hierarchy links at the year (sourced links first, the unsourced
   when none is sourced): the suzerain's territory, or — when that territory is not drawn — the first drawn territory
   above it, following the links up (the kingdom of Germany between Bremen and the Empire). A country the base calls
   sovereign at the year (its title's « souverain » box, or a link « ne répond à personne ») gets no suzerain.
   When several titles (holders) of one territory share the year, only the links of the one holding it the longer part
   of the year are read — counted in months, an unknown month read as the whole year (the dev, 2026-12-05: Normandy in
   1100, William Rufus January to August, Robert Curthose from September — « anglais la majeure partie de l'année »).
3. LISTED, never written: several suzerains the base does not settle, a suzerain the map does not draw, a country the
   base says nothing about at the year, a tie that is ambiguous, a cycle. These are corrected in the base, never here.

usage: py sync_with_cms.py <year> [--write]      (without --write: the plan only)
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import collections
import json
import os
import sqlite3
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
Y = ROOT + '/packages/atlas/public/years/'
DB = CMS_DB

year = int(sys.argv[1])
write = '--write' in sys.argv
# the atlas's map in years/ and its detail on Acer (2026-12-06, the dev: only the maps in years/)
DETAIL = f'{ARCHIVE}/workspaces/draw-from-plate/{year}/{year}-dessin'
folders = [f'{Y}{year}'] + ([DETAIL] if os.path.isdir(DETAIL) else [])
texts = [open(f'{f}/registry.json', encoding='utf-8').read() for f in folders]
if len(set(texts)) > 1:
    sys.exit(f'NOT RUN — the registries of {", ".join(folders)} differ: merge them first')
src = texts[0]
doc = json.loads(src)
tail = '\n' if src.endswith('\n') else ''
dump = lambda o: json.dumps(o, indent=2, ensure_ascii=False) + tail
if dump(doc) != src:
    sys.exit('NOT RUN — the registry does not survive a read and a write unchanged: its format is not this script\'s')
reg = doc['polities']
byid = {p['id']: p for p in reg}

db = sqlite3.connect(f'file:{DB}?mode=ro', uri=True)
terr = {r[0]: (r[1], r[2]) for r in db.execute('select id, name, wikidata from territories where deleted_at is null')}
other = collections.defaultdict(set)
for tid, form in db.execute('select _parent_id, form from territories_other_names'):
    if tid in terr and form:
        other[tid].add(form.strip().lower())

# 1. TIE
by_wd = collections.defaultdict(set)
by_name = collections.defaultdict(set)
for tid, (name, wd) in terr.items():
    if wd:
        by_wd[wd].add(tid)
    if name:
        by_name[name.strip().lower()].add(tid)
    for n in other[tid]:
        by_name[n].add(tid)
held = {p['territory'] for p in reg if p.get('territory') is not None}
tied, untied, ambiguous = [], [], []
for p in reg:
    if p.get('territory') is not None:
        continue
    cands = (by_wd.get(p.get('wikidata')) if p.get('wikidata') else None) or by_name.get(p['name'].strip().lower(), set())
    cands = set(cands)
    if len(cands) == 1 and not cands & held:
        tid = cands.pop()
        p['territory'] = tid
        held.add(tid)
        tied.append((p['name'], terr[tid][0]))
    elif cands:
        ambiguous.append((p['name'], sorted(terr[t][0] for t in cands)))
    else:
        untied.append(p['name'])
by_t = {p['territory']: p['id'] for p in reg if p.get('territory') is not None}

# 2. SUZERAIN
# A date is read as the core reads it (`core/time/dateOverlap.ts`, `dateCoversYear`), by the dev's decision of 2026-10-30:
# « a date alone covers its year » — an empty end is an instant, an interval covers its start to its end. (Read « from
# then on » until 2026-12-04, this script carried the 1100's links into 1200: Greater Poland under the Empire.)
at = ('((date_end_year is null and date_start_year = ?) or '
      '(date_end_year is not null and date_start_year <= ? and date_end_year >= ?))')
sovereign = {r[0] for r in db.execute(
    f'select territory_id from titles where deleted_at is null and sovereign = 1 and {at}', (year, year, year))}
links = collections.defaultdict(list)  # vassal territory → [(suzerain territory or None, sourced)]
link_ids = collections.defaultdict(set)  # vassal territory → the ids of its links at the year


def months_held(sy, sm, ey, em):
    """How many months of the map's year a title covers: from its start month (January when it starts before the year,
    or when the month is unknown) to its end month (December when it ends after the year, has no end, or no month)."""
    first = 1 if sy < year or not sm else sm
    last = 12 if ey is None or ey > year or not em else em
    return max(0, last - first + 1)


rows = list(db.execute(f'''
    select h.id, tv.territory_id, ts.territory_id, h.answers_to,
      (select count(*) from hierarchy_links_lines l where l._parent_id = h.id
         and lower(coalesce(l.quotation, '')) not like '%source requise%'),
      tv.id, tv.date_start_year, tv.date_start_month, tv.date_end_year, tv.date_end_month
    from hierarchy_links h join titles tv on tv.id = h.vassal_id and tv.deleted_at is null
    left join titles ts on ts.id = h.suzerain_id and ts.deleted_at is null
    where h.deleted_at is null and h.nature = 'effective' and {at.replace('date_', 'h.date_')}''', (year, year, year)))
# The longest holder of the year, per territory: the titles that hold it fewer months are not read.
held = collections.defaultdict(dict)  # vassal territory → {title id: months of the year}
for r in rows:
    held[r[1]][r[5]] = months_held(*r[6:10])
longest = {vt: max(ts.values()) for vt, ts in held.items()}
shorter = [(vt, tid) for vt, ts in held.items() for tid, m in ts.items() if m < longest[vt]]
for lid, vt, st, answers, n, tid, *_ in rows:
    if held[vt][tid] < longest[vt]:
        continue
    link_ids[vt].add(lid)
    if answers == 'no-one':
        sovereign.add(vt)
    elif st is not None:
        links[vt].append((st, n > 0))


def ancestors(t, depth=0, seen=None):
    """Every territory above t in the base at the year (all links, sourced or not)."""
    seen = set() if seen is None else seen
    for s, _ in links.get(t, []):
        if s not in seen and depth < 8:
            seen.add(s)
            ancestors(s, depth + 1, seen)
    return seen


def suzerains_of(t):
    """The suzerain territories the base gives t at the year: the sourced ones, else all — and of those, the nearest
    lord only (the dev's rule, « une seule chaîne par pays, le seigneur le plus proche »): a candidate that stands above
    another candidate in the base is the chain's upper level, not a second suzerain (Como → Milan and Como → the
    Empire: Milan)."""
    ls = links.get(t, [])
    cands = {s for s, ok in ls if ok} or {s for s, _ in ls}
    return {s for s in cands if not any(s in ancestors(o) for o in cands if o != s)}


def drawn_above(t, depth=0):
    """The drawn countries reached from territory t going up: itself when drawn, else its suzerains' (a set)."""
    if t in by_t:
        return {by_t[t]}
    if depth > 6:
        return set()
    out = set()
    for s in suzerains_of(t):
        out |= drawn_above(s, depth + 1)
    return out


def under(a, b):
    seen = set()
    while a and a not in seen:
        if a == b:
            return True
        seen.add(a)
        a = byid[a]['suzerain'] if a in byid else None
    return False


moved_all, made_all, moved_links = [], [], {}
for _pass in range(5):  # a move can free another (a cycle that is no longer one): until nothing moves
    moved, same, made_sovereign, several, not_drawn, silent, cycles = [], 0, [], [], [], [], []
    for p in reg:
        t = p.get('territory')
        if t is None:
            continue
        sz = suzerains_of(t)
        if not sz:
            if t in sovereign:
                if p.get('suzerain'):
                    made_sovereign.append((p['name'], p['suzerain']))
                    p['suzerain'] = None
                else:
                    same += 1
            else:
                silent.append(p['name'])
            continue
        target = set()
        for s in sz:
            target |= drawn_above(s)
        target.discard(p['id'])
        if not target:
            not_drawn.append((p['name'], sorted(terr.get(s, ('?',))[0] for s in sz)))
            continue
        if len(target) > 1:
            several.append((p['name'], p.get('suzerain'), sorted(byid[x]['name'] for x in target)))
            continue
        pid = target.pop()
        if pid == p.get('suzerain'):
            same += 1
            continue
        if under(pid, p['id']):
            cycles.append((p['name'], byid[pid]['name']))
            continue
        moved.append((p['name'], byid[p['suzerain']]['name'] if p.get('suzerain') in byid else p.get('suzerain'),
                      byid[pid]['name']))
        moved_links[p['name']] = link_ids[t]
        p['suzerain'] = pid


    moved_all += moved
    made_all += made_sovereign
    if not moved and not made_sovereign:
        break
moved, made_sovereign = moved_all, made_all

print(f'[sync_with_cms] {year}: {len(reg)} countries — tied now {len(tied)}, still untied {len(untied)}, '
      f'ambiguous {len(ambiguous)}; suzerain moved {len(moved)}, made sovereign {len(made_sovereign)}, already right '
      f'{same}; LISTED: several suzerains {len(several)}, suzerain not drawn {len(not_drawn)}, the base silent '
      f'{len(silent)}, cycles {len(cycles)}')
sections = [('TIED NOW', tied), ('SUZERAIN MOVED (country | was | now)', moved),
            ('MADE SOVEREIGN (country | was under)', made_sovereign),
            ('SEVERAL SUZERAINS — to settle in the base', several),
            ('SUZERAIN NOT DRAWN — to draw, or to correct in the base', not_drawn),
            ('THE BASE SAYS NOTHING AT THE YEAR — research to do', [(n,) for n in silent]),
            ('AMBIGUOUS TIE', ambiguous), ('STILL UNTIED (no territory in the CMS)', [(n,) for n in untied]),
            ('CYCLES', cycles),
            ('NOT READ — a shorter holder of the year (title | months held)',
             [(db.execute('select label from titles where id = ?', (tid,)).fetchone()[0], held[vt][tid])
              for vt, tid in shorter])]
for title, rows in sections:
    if rows:
        print(f'\n{title} ({len(rows)})')
        for r in rows:
            print('  ' + ' | '.join(str(x) for x in r))
# The links not in the register of links read are LISTED, never a refusal (the dev, 2026-12-06: « il n'y a qu'une seule
# source de vérité, c'est le CMS » — the guard of 04/12 refused every move resting on a link chain_check had not flagged,
# since only flagged links enter the register: 162 countries of 1400 left sovereign, the same defect at every map).
# A doubtful link is corrected in the base (chain_check.py, chain_fix.py), never filtered here.
RELUS = f'{ARCHIVE}/workspaces/enter-in-cms/liens-relus.tsv'
read = set()
if os.path.exists(RELUS):
    read = {int(line.split('\t', 1)[0]) for line in open(RELUS, encoding='utf-8').readlines()[1:] if line.strip()}
unread = {name: sorted(ids - read) for name, ids in moved_links.items() if ids - read}
if unread:
    print(f'\nUNREAD LINKS BEHIND A MOVE ({len(unread)}) — to re-read with chain_fix.py before any write')
    for name, ids in unread.items():
        print(f'  {name} | links {", ".join(map(str, ids))}')
if write:
    out = dump(doc)
    for f in folders:
        open(f'{f}/registry.json', 'w', encoding='utf-8').write(out)
    print(f'\nWRITTEN {", ".join(folders)}')
else:
    print('\nplan only, nothing written')
