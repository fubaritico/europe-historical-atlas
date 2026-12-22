#!/usr/bin/env python3
"""The page of a year's sovereigns and their direct vassals, for the dev's map correction (CARTO-571, 2026-11-26; on the
« sous l'autorité de » elements since REPO-783).

  python3 -I direct_vassals.py <year> <out.md> [--exclude west,south,east,north]... [--db <cms.db>]

Read-only on the base. For every territory a period in force says sovereign at <year>: its direct vassals — the
territories whose period in force at <year> names it as suzerain (base_periodes.py) — each with its nature, its start,
the works of its lines and their pages, and the number of the year's sheets under its authority; then what stays open:
the territories a sheet of the year is under the authority of that have no period in force. The sheets inside an
--exclude box are not counted (another team's zone). In French, for a person.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402
import collections
import os
import pathlib
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_periodes  # noqa: E402
from count_chains import in_boxes  # noqa: E402

DB = pathlib.Path(CMS_DB)


def page(db, year, boxes=()):
    """The page, in French.

    Args:
        db (sqlite3.Connection): the base, read-only.
        year (int): the year.
        boxes (tuple): the boxes left out.

    Returns:
        str: the markdown page.
    """
    chains = base_periodes.Chains(db)
    if not chains.migrated:
        raise SystemExit(base_periodes.NOT_MIGRATED)
    sources = {r[0]: (r[1] or '?', r[2] or '', r[3]) for r in db.execute('select id, title, author, edition_year from sources')}
    sheets = [s for s in base_periodes.sheets_under(db, year) if not in_boxes(s['location'], boxes)]
    held = collections.Counter(s['territory'] for s in sheets if s['territory'])
    sovereigns = sorted({tid for tid in chains.names
                         if any(chains.periods[p]['answersTo'] == 'sovereign' for p in chains.in_force(tid, year))}, key=chains.name)
    md = ['# %d — les souverains et leurs vassaux directs (direct_vassals.py)' % year, '']
    for sov in sovereigns:
        md += ['## %s — %d fiche(s) sous son autorité directe' % (chains.name(sov), held[sov]), '']
        for v in base_periodes.vassals(chains, sov, year):
            ps = [chains.periods[p] for p in chains.in_force(v, year) if chains.periods[p]['suzerain'] == sov]
            for p in ps:
                works = ['%s%s%s' % (sources.get(sid, ('?',))[0], (', ' + sources[sid][1]) if sid in sources and sources[sid][1] else '',
                                     ' (%s)' % sources[sid][2] if sid in sources and sources[sid][2] else '')
                         for sid, _ in chains.lines(p['id'])]
                md.append('- **%s** — %s depuis %d%s — %d fiche(s) — %s' % (
                    chains.name(v), 'hommage' if p['nature'] == 'homage' else 'de fait', p['start'],
                    ' jusqu’à %d' % p['end'] if p['end'] else '', held[v], '; '.join(works) or 'sans ligne de source'))
        md.append('')
    open_ = sorted((t for t in held if not chains.in_force(t, year)), key=chains.name)
    md += ['## Ce qui reste ouvert : %d territoire(s) cité(s) par une fiche, sans élément « sous l’autorité de » en vigueur' % len(open_), '']
    md += ['- %s — %d fiche(s)' % (chains.name(t), held[t]) for t in open_]
    return '\n'.join(md) + '\n'


def main(argv):
    """Entry point: write the page of a year's sovereigns and their direct vassals to the file given."""
    args = list(argv)
    db_path = DB
    if '--db' in args:
        db_path = args[args.index('--db') + 1]
        del args[args.index('--db'):args.index('--db') + 2]
    boxes = [tuple(float(x) for x in args[i + 1].split(',')) for i, a in enumerate(args) if a == '--exclude']
    year, out = int(args[0]), pathlib.Path(args[1])
    db = sqlite3.connect('file:%s?mode=ro' % db_path, uri=True)
    out.write_text(page(db, year, tuple(boxes)))
    print('écrit : %s' % out)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
