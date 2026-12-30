"""The loop of a year without feudalism (the dev, 2026-12-13: « c'est la chasse aux noms … un plan de dessin solide »):
the names hunted, the limits read, the drawing plan the dev confronts with the maps, the progress from one round to the
next. Every document it reads or writes is a file of `workspaces/find-sources/<year>/`, passed between the two historian
sessions and their agents:

- `peuples.tsv`   — the register of peoples (one row a people; written by the sessions from their audited reports);
- `limites.json`  — the limits between territories: {"year", "limits": [{"id", "between": [A, B], "feature", "anchors":
                    [{"place", "side"}], "witnesses": [{"work", "where", "quote", "file", "date"}], "maps": [{"map",
                    "drawn", "says"}], "status": "lu" | "à lire" | "contesté", "note", "session"}]};
- `*/travail/reports/*.json` — the audited reports of every zone of the year (towns, districts, peoples);
- the CMS base, read only — the year's sheets, their holder and their place.

Writes, beside them: `noms.json` (every name met, its kind, where it was met, whether a work read settles it),
`plan-de-dessin.md` (a section a territory: its capital, its limits, the places that pin them), `boucle.json` (the
progress, a line a round).

  python3 -I boucle.py noms <year>
  python3 -I boucle.py plan <year>
  python3 -I boucle.py progres <year>
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import csv
import glob
import json
import os
import sqlite3
import sys
import time

ROOT = f'{ARCHIVE}/workspaces/find-sources'
DB = f'file:{CMS_DB}?mode=ro'
STATUSES = ('lu', 'à lire', 'contesté')


def year_dir(year):
    """The year's folder on the disk.

    :param year: the year
    :returns: its path
    :raises SystemExit: DISQUE ABSENT when the folder is not there — nothing is written elsewhere
    """
    d = os.path.join(ROOT, str(year))
    if not os.path.isdir(d):
        sys.exit('DISQUE ABSENT ou année sans dossier : %s' % d)
    return d


def peoples(year):
    """The register of peoples of a year.

    :param year: the year
    :returns: its rows (an empty list when there is no register yet)
    """
    p = os.path.join(year_dir(year), 'peuples.tsv')
    if not os.path.exists(p):
        return []
    with open(p, encoding='utf-8') as f:
        return list(csv.DictReader(f, delimiter='\t'))


def limits(year):
    """The limits read for a year, checked against the contract.

    :param year: the year
    :returns: the list of limits (empty without a file)
    :raises SystemExit: on a limit without id, without its two sides, or with a status out of the three
    """
    p = os.path.join(year_dir(year), 'limites.json')
    if not os.path.exists(p):
        return []
    data = json.load(open(p, encoding='utf-8'))
    out = data.get('limits') if isinstance(data, dict) else None
    if not isinstance(out, list):
        sys.exit('limites.json : attendu {"year", "limits": [...]}')
    for lim in out:
        if not lim.get('id') or len(lim.get('between') or []) != 2 or lim.get('status') not in STATUSES:
            sys.exit('limites.json : limite mal formée (id, between à deux côtés, status parmi %s) : %s'
                     % ('/'.join(STATUSES), json.dumps(lim, ensure_ascii=False)[:200]))
    return out


def reports(year):
    """Every report of every zone of the year.

    :param year: the year
    :returns: (zone, file name, parsed report) for each readable report; an unreadable one stops the run
    """
    out = []
    for f in sorted(glob.glob(os.path.join(year_dir(year), '*', 'travail', 'reports', '*.json'))):
        try:
            out.append((f.split(os.sep)[-4], os.path.basename(f), json.load(open(f, encoding='utf-8'))))
        except ValueError as e:
            sys.exit('RAPPORT ILLISIBLE %s : %s' % (f, e))
    return out


def sheets(year, db=None):
    """The year's sheets in the base: place, holder, coordinates.

    :param year: the year
    :param db: an open sqlite connection (tests), else the CMS base read only
    :returns: a list of dicts {id, place, qid, holder, holderQid, lon, lat}
    """
    con = db or sqlite3.connect(DB, uri=True)
    rows = con.execute('select pp.id, p.name, p.wikidata, pp.holder_name, pp.holder_qid, p.location from place_periods pp '
                       'join places p on p.id = pp.place_id where pp.date_start_year = ? and pp.deleted_at is null '
                       'and p.deleted_at is null', (year,)).fetchall()
    out = []
    for sid, name, qid, holder, hq, loc in rows:
        lon, lat = (json.loads(loc)['coordinates'] if loc else (None, None))
        out.append({'id': sid, 'place': name, 'qid': qid, 'holder': holder, 'holderQid': hq, 'lon': lon, 'lat': lat})
    return out


def hunt(year, db=None):
    """The name hunt: every people, territory and town met this year, where it was met, and whether a work settles it.

    :param year: the year
    :param db: an open sqlite connection (tests)
    :returns: the list written to noms.json, one entry a name
    """
    names = {}

    def meet(kind, name, qid, where, settled):
        if not name:
            return
        key = (kind, (qid or name).strip())
        e = names.setdefault(key, {'kind': kind, 'name': name.strip(), 'qid': qid or None, 'metIn': [], 'settled': False})
        e['metIn'].append(where)
        e['settled'] = e['settled'] or settled

    for r in peoples(year):
        read = bool((r.get('temoins') or '').strip())
        meet('peuple', r.get('people'), r.get('people_qid'), 'peuples.tsv', read)
        meet('territoire', r.get('kingdom'), r.get('kingdom_qid'), 'peuples.tsv', read and bool((r.get('roi_500') or '').strip()))
        meet('ville', r.get('capitale'), r.get('capitale_qid'), 'peuples.tsv (capitale)', read)
    for zone, fname, rep in reports(year):
        for t in rep.get('towns') or []:
            meet('ville', t.get('name'), t.get('qid'), '%s/%s' % (zone, fname), bool(t.get('holder')))
        for d in rep.get('districts') or []:
            meet('territoire', d.get('district'), d.get('topTerritoryQid'), '%s/%s' % (zone, fname), bool(d.get('chain')))
        for p in rep.get('peoples') or []:
            meet('peuple', p.get('people'), p.get('people_qid'), '%s/%s' % (zone, fname), bool(p.get('witnesses')))
    for lim in limits(year):
        for side in lim['between']:
            meet('territoire', side, None, 'limites.json (%s)' % lim['id'], lim['status'] == 'lu')
    for s in sheets(year, db):
        meet('ville', s['place'], s['qid'], 'base (fiche %d)' % s['id'], bool(s['holder']))
    return sorted(names.values(), key=lambda e: (e['kind'], e['settled'], e['name']))


def plan(year, db=None):
    """The drawing plan: a section a territory — its capital, its limits and what pins them, the places it holds.

    :param year: the year
    :param db: an open sqlite connection (tests)
    :returns: the markdown text of plan-de-dessin.md
    """
    lims, rows, sh = limits(year), peoples(year), sheets(year, db)
    out = ['# Plan de dessin de %d — depuis les livres, à confronter aux cartes' % year, '',
           '> Écrit par `boucle.py plan` depuis `peuples.tsv`, `limites.json` et les fiches de %d du CMS. Une limite « lu » '
           'a ses témoins ; « à lire » et « contesté » se dessinent en flou ou en hachures (la règle du système '
           'd\'incertitude). Ne pas corriger à la main : corriger les sources et relancer.' % year, '']
    territories = []
    for r in rows:
        name = (r.get('kingdom') or '').strip() or (r.get('people') or '').strip()
        territories.append((name, (r.get('kingdom_qid') or '').strip() or (r.get('people_qid') or '').strip(), r))
    for name, qid, r in sorted(territories, key=lambda t: t[0]):
        held = [s for s in sh if qid and s['holderQid'] == qid]
        mine = [lim for lim in lims if name in lim['between']]
        out += ['## %s' % name, '']
        out.append('- **Capitale** : %s.' % ((r.get('capitale') or '').strip() or 'à lire'))
        out.append('- **Roi** : %s.' % ((r.get('roi_500') or '').strip() or 'à lire'))
        if held:
            lons = [s['lon'] for s in held if s['lon'] is not None]
            lats = [s['lat'] for s in held if s['lat'] is not None]
            out.append('- **Lieux tenus en %d** (%d fiches) : %s.' % (year, len(held), ', '.join(sorted(s['place'] for s in held))))
            if lons and lats:
                out.append('- **Étendue des lieux tenus** : longitude %.1f à %.1f, latitude %.1f à %.1f.' % (min(lons), max(lons), min(lats), max(lats)))
        else:
            out.append('- **Lieux tenus en %d** : aucune fiche — un territoire sans ville, à dessiner sur ses limites seules.' % year)
        for lim in mine:
            other = [x for x in lim['between'] if x != name][0]
            anchors = ', '.join('%s (%s)' % (a.get('place'), a.get('side')) for a in lim.get('anchors') or []) or 'aucun point lu'
            maps = '; '.join('%s [%s] : %s' % (m.get('map'), m.get('drawn'), m.get('says')) for m in lim.get('maps') or [])
            out.append('- **Limite avec %s — %s** (%s) : points %s. Témoins : %s.%s' % (
                other, lim.get('feature') or '?', lim['status'], anchors,
                '; '.join('%s, %s' % (w.get('work'), w.get('where')) for w in lim.get('witnesses') or []) or 'aucun',
                (' Cartes : ' + maps + '.') if maps else ''))
        if not mine:
            out.append('- **Limites** : aucune lue — à chercher.')
        out.append('')
    return '\n'.join(out)


def progress(year, db=None):
    """One line of progress: how many names, limits and peoples are settled, appended to boucle.json.

    :param year: the year
    :param db: an open sqlite connection (tests)
    :returns: the line appended
    """
    names, lims, rows = hunt(year, db), limits(year), peoples(year)
    line = {'at': time.strftime('%Y-%m-%d %H:%M'),
            'noms': {k: {'total': sum(1 for n in names if n['kind'] == k), 'réglés': sum(1 for n in names if n['kind'] == k and n['settled'])}
                     for k in ('peuple', 'territoire', 'ville')},
            'limites': {s: sum(1 for x in lims if x['status'] == s) for s in STATUSES},
            'peuples_sans_roi_ni_capitale': sum(1 for r in rows if not (r.get('roi_500') or '').strip() and not (r.get('capitale') or '').strip())}
    p = os.path.join(year_dir(year), 'boucle.json')
    hist = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {'year': year, 'rounds': []}
    hist['rounds'].append(line)
    json.dump(hist, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return line


def main(argv):
    """Run one of the three commands for one year."""
    if len(argv) != 3 or argv[1] not in ('noms', 'plan', 'progres'):
        sys.exit('usage: python3 -I boucle.py noms|plan|progres <year>')
    cmd, year = argv[1], int(argv[2])
    d = year_dir(year)
    if cmd == 'noms':
        names = hunt(year)
        json.dump({'year': year, 'names': names}, open(os.path.join(d, 'noms.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        open_ = [n for n in names if not n['settled']]
        print('%d noms, %d encore ouverts → %s' % (len(names), len(open_), os.path.join(d, 'noms.json')))
        for n in open_[:30]:
            print('  ouvert : %-10s %s' % (n['kind'], n['name']))
    elif cmd == 'plan':
        p = os.path.join(d, 'plan-de-dessin.md')
        open(p, 'w', encoding='utf-8').write(plan(year))
        print('plan de dessin → ' + p)
    else:
        print(json.dumps(progress(year), ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv)
