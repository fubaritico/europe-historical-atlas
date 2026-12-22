"""The places a year's research found and the base does not hold (the dev, 2026-12-06: 1,695 places of 1400 dropped by
the zones' preparers, without a word). Reads every zone's lot reports (all rounds, the latest reading of a place
winning, a holder found in any round kept) and the base, read only.

A place may stay out for three reasons only — a source says it did not exist yet (`not-yet`), a source says it was gone
(`gone`), or the historian's arbitration removed it (`ARB_REMOVE` of the zone's preparer). Any other place missing is a
loss: the command lists it and exits 1.

  python3 -I check_dropped.py <year> [<zone> …] [--out <file.json>]

Used as a module by rattrapage.py: `missing(year, zones)`.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import ast
import glob
import json
import os
import sqlite3
import sys

DB = f'file:{CMS_DB}?mode=ro'
ROOT = ARCHIVE
LEGITIMATE = ('not-yet', 'gone')


def round_of(name):
    """The round a report belongs to, read from its name (r2-…, r3-…).

    :param name: the report's file name
    :returns: 1, 2 or 3
    """
    return 3 if name.startswith('r3') else 2 if name.startswith('r2') else 1


def arbitrations(zone_dir):
    """The places the historian removed by arbitration: the keys of `ARB_REMOVE` in the zone's preparer.

    :param zone_dir: the zone's folder
    :returns: a set of place ids and QIDs, empty when the preparer has none
    """
    path = os.path.join(zone_dir, 'travail', 'scripts', 'saisie.py')
    if not os.path.exists(path):
        return set()
    for node in ast.parse(open(path, encoding='utf-8').read()).body:
        if isinstance(node, ast.Assign) and any(getattr(t, 'id', None) == 'ARB_REMOVE' for t in node.targets):
            return set(ast.literal_eval(node.value))
    return set()


def merge(before, town):
    """The latest reading of a place, keeping what an earlier round settled and a later one left empty.

    :param before: the reading so far, or None
    :param town: the report's town
    :returns: the merged reading
    """
    if before is None:
        return dict(town)
    out = dict(town)
    if not out.get('holder') and before.get('holder'):
        for k in ('holder', 'holderQid', 'fragile', 'witnesses', 'district', 'holderBasis'):
            out[k] = before.get(k)
    elif before.get('holder') and not before.get('fragile') and out.get('fragile'):
        for k in ('holder', 'holderQid', 'fragile', 'witnesses', 'district', 'holderBasis'):
            out[k] = before.get(k)
    if (out.get('existed1100') or 'unknown') == 'unknown' and before.get('existed1100'):
        out['existed1100'] = before['existed1100']
        out['existence'] = out.get('existence') or before.get('existence')
    return out


def towns(year, zone):
    """Every place the zone's reports name, merged across rounds.

    :param year: the year
    :param zone: the zone's folder name
    :returns: QID → {town: the merged reading, report: the last report's name, lot: its lot}
    """
    out = {}
    reports = glob.glob(os.path.join(ROOT, 'workspaces/find-sources', str(year), zone, 'travail', 'reports', '*.json'))
    for path in sorted(reports, key=lambda p: (round_of(os.path.basename(p)), p)):
        name = os.path.basename(path)
        if name.startswith(('._', '_')):
            continue
        report = json.load(open(path))
        for town in report.get('towns', []):
            q = town.get('qid')
            if not q:
                continue
            got = out.get(q)
            out[q] = {'town': merge(got and got['town'], town), 'report': name, 'lot': report.get('lot')}
    return out


def zones_of(year):
    """The zones of a year: its folders that hold reports.

    :param year: the year
    :returns: the zones' folder names, sorted
    """
    return sorted(z for z in os.listdir(os.path.join(ROOT, 'workspaces/find-sources', str(year)))
                  if glob.glob(os.path.join(ROOT, 'workspaces/find-sources', str(year), z, 'travail', 'reports', '*.json')))


def missing(year, zones=None, db=None):
    """The places of the reports the base does not hold at the year, each with why.

    :param year: the year
    :param zones: the zones to read, all of the year when None
    :param db: the base, opened read-only when None
    :returns: (losses, legitimate, held): losses and legitimate are lists of {zone, qid, name, report, lot, reason,
        town}; held counts the places found in the base. A place named by two zones counts once, in the first.
    """
    db = db or sqlite3.connect(DB, uri=True)
    held_q = {q for (q,) in db.execute(
        '''select p.wikidata from places p join place_periods pp on pp.place_id = p.id
           where pp.date_start_year = ? and pp.deleted_at is null and p.deleted_at is null and p.wikidata is not null''',
        (year,))}
    in_base = {q for (q,) in db.execute('select wikidata from places where deleted_at is null and wikidata is not null')}
    losses, legitimate, seen, held = [], [], set(), 0
    for zone in zones or zones_of(year):
        removed = arbitrations(os.path.join(ROOT, 'workspaces/find-sources', str(year), zone))
        for q, got in towns(year, zone).items():
            if q in seen:
                continue
            seen.add(q)
            t = got['town']
            if q in held_q:
                held += 1
                continue
            entry = {'zone': zone, 'qid': q, 'name': t.get('name'), 'report': got['report'], 'lot': got['lot'], 'town': t,
                     'place': 'sans fiche de %d' % year if q in in_base else 'absent de la base'}
            existence = t.get('existed1100') or 'unknown'
            if existence in LEGITIMATE:
                legitimate.append(dict(entry, reason=existence))
            elif q in removed or t.get('place') in removed:
                legitimate.append(dict(entry, reason='arbitrage'))
            else:
                holder = 'détenteur solide' if t.get('holder') and not t.get('fragile') else \
                    'détenteur fragile' if t.get('holder') else 'sans détenteur'
                losses.append(dict(entry, reason='%s · existence %s' % (holder, existence)))
    return losses, legitimate, held


def main(argv):
    """Print the count by reason and by zone, write the list, exit 1 on any loss."""
    args = [a for a in argv[1:] if not a.startswith('--')]
    out = argv[argv.index('--out') + 1] if '--out' in argv else None
    if out in args:
        args.remove(out)
    if not args:
        sys.exit('usage: python3 -I check_dropped.py <year> [<zone> …] [--out <file.json>]')
    year, zones = int(args[0]), args[1:] or None
    losses, legitimate, held = missing(year, zones)
    print('%d lieux des rapports dans la base en %d ; %d écartés à bon droit ; %d PERDUS' % (held, year, len(legitimate), len(losses)))
    for title, rows in (('perdus', losses), ('écartés à bon droit', legitimate)):
        count = {}
        for r in rows:
            count[r['reason']] = count.get(r['reason'], 0) + 1
        for reason, n in sorted(count.items(), key=lambda x: -x[1]):
            print('  %-20s %5d  %s' % (title, n, reason))
    by_zone = {}
    for r in losses:
        by_zone[r['zone']] = by_zone.get(r['zone'], 0) + 1
    if by_zone:
        print('  perdus par zone : ' + ', '.join('%s %d' % kv for kv in sorted(by_zone.items(), key=lambda x: -x[1])))
    if out:
        rows = [{k: v for k, v in r.items() if k != 'town'} for r in losses + legitimate]
        json.dump(rows, open(out, 'w'), ensure_ascii=False, indent=1)
        print('la liste : ' + out)
    sys.exit(1 if losses else 0)


if __name__ == '__main__':
    main(sys.argv)
