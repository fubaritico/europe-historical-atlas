#!/usr/bin/env python3
"""The chains of territories of a year, counted from the base, read-only (CARTO-571, 2026-11-26; on the « sous l'autorité de »
elements since REPO-783).

  python3 -I count_chains.py <year> <out-dir> [--exclude west,south,east,north]... [--db <cms.db>]

For every territory a sheet of <year> is under the authority of, its chain is climbed by the periods in force at the
year (base_periodes.py, core's rule):
  - complete : reaches a territory that a period says sovereign;
  - ouverte : stops at a territory with no period in force (« unknown »), named where it breaks;
  - boucle : the climb meets a territory twice;
  - divergente : two readings or more at the year (two suzerains, or one and « sovereign »), kept.
And the sheets of the year under no territory, and the periods of the chains that carry no line of source (no fault —
a period enters without one, the dev, 2026-12-22 — counted). The sheets inside an --exclude box (lon/lat of the place)
are left out (another team's zone). Writes <out-dir>/chaines-<year>.json and chaines-<year>.md; prints the counts.
Never writes the base.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402
import collections
import json
import os
import pathlib
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_periodes  # noqa: E402

DB = pathlib.Path(CMS_DB)


def in_boxes(location, boxes):
    """Whether a place's point lies in one of the boxes (west, south, east, north)."""
    if not location or not boxes:
        return False
    lon, lat = json.loads(location)['coordinates'][:2]
    return any(w <= lon <= e and s <= lat <= n for w, s, e, n in boxes)


def measure(db, year, boxes=()):
    """The year's chains, counted.

    Args:
        db (sqlite3.Connection): the base, read-only.
        year (int): the year.
        boxes (tuple): the boxes left out.

    Returns:
        dict: {year, migrated, sheets, excluded, without, chains: {territory id: {name, state, path, breaksAt, sheets}},
        byState, sheetsByState, periodsWithoutLines}.
    """
    chains = base_periodes.Chains(db)
    if not chains.migrated:
        raise SystemExit(base_periodes.NOT_MIGRATED)
    all_sheets = base_periodes.sheets_under(db, year)
    sheets = [s for s in all_sheets if not in_boxes(s['location'], boxes)]
    cited = collections.Counter(s['territory'] for s in sheets if s['territory'])
    result, without_lines, lines = {}, set(), chains.all_lines()
    for tid, n in cited.items():
        paths = chains.paths(tid, year)
        first = paths[0]
        state = 'divergente' if len(paths) > 1 else {'sovereign': 'complete', 'unknown': 'ouverte', 'loop': 'boucle'}[first['end']]
        result[tid] = {'name': chains.name(tid), 'state': state, 'path': first['names'], 'breaksAt': first['names'][-1], 'sheets': n}
        for p in paths:
            without_lines |= {pid for pid in p['periods'] if not lines.get(pid)}
    by_state, weight = collections.Counter(), collections.Counter()
    for v in result.values():
        by_state[v['state']] += 1
        weight[v['state']] += v['sheets']
    return {'year': year, 'migrated': chains.migrated, 'sheets': len(sheets), 'excluded': len(all_sheets) - len(sheets),
            'without': sum(1 for s in sheets if not s['territory']), 'chains': result, 'byState': dict(by_state),
            'sheetsByState': dict(weight), 'periodsWithoutLines': len(without_lines)}


def markdown(m):
    """The measure in French, for the dev."""
    md = ['# %d — les chaînes de territoires, comptées dans la base (count_chains.py)' % m['year'], '']
    md += ['Fiches de %d : %d (hors boîtes exclues : %d laissées), dont %d sous aucun territoire. Territoires cités : %d. '
           'Éléments « sous l’autorité de » de ces chaînes sans ligne de source : %d.' % (m['year'], m['sheets'], m['excluded'], m['without'],
                                                                 len(m['chains']), m['periodsWithoutLines']), '',
           '| état | territoires | fiches |', '| --- | ---: | ---: |']
    md += ['| %s | %d | %d |' % (k, m['byState'][k], m['sheetsByState'][k]) for k in sorted(m['byState'])]
    md += ['', '## Les chaînes ouvertes, en boucle ou divergentes', '', '| fiches | territoire cité | état | chaîne |', '| ---: | --- | --- | --- |']
    for _, v in sorted(m['chains'].items(), key=lambda kv: -kv[1]['sheets']):
        if v['state'] != 'complete':
            md.append('| %d | %s | %s | %s |' % (v['sheets'], v['name'], v['state'], ' → '.join(v['path'])))
    return '\n'.join(md) + '\n'


def main(argv):
    """Entry point: count a year's chains from the base (read-only) and write the report into the folder given."""
    args = list(argv)
    db_path = DB
    if '--db' in args:
        db_path = args[args.index('--db') + 1]
        del args[args.index('--db'):args.index('--db') + 2]
    boxes = [tuple(float(x) for x in args[i + 1].split(',')) for i, a in enumerate(args) if a == '--exclude']
    year, out = int(args[0]), pathlib.Path(args[1])
    db = sqlite3.connect('file:%s?mode=ro' % db_path, uri=True)
    m = measure(db, year, tuple(boxes))
    out.mkdir(parents=True, exist_ok=True)
    (out / ('chaines-%d.json' % year)).write_text(json.dumps(m, ensure_ascii=False, indent=1))
    (out / ('chaines-%d.md' % year)).write_text(markdown(m))
    print(json.dumps({k: m[k] for k in ('sheets', 'excluded', 'without', 'byState', 'sheetsByState', 'periodsWithoutLines')}, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
