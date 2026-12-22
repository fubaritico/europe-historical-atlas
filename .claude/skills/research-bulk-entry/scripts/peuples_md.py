"""The readable view of a year's register of peoples (the dev, 2026-12-13: « le nom de tous les peuples … est-ce qu'ils
ont des royautés … quelle était leur capitale »): `workspaces/find-sources/<year>/peuples.tsv`, kept by the two historian
sessions, written as `peuples.md` beside it — one paragraph a people, in words, no codes, grouped by region, what is
still to read said plainly.

  python3 -I peuples_md.py <year>
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import csv
import os
import sys

ROOT = f'{ARCHIVE}/workspaces/find-sources'
COLS = ('people', 'people_qid', 'kingdom', 'kingdom_qid', 'rive_region', 'royaute', 'roi_500', 'roi_qid', 'capitale',
        'capitale_qid', 'suzerain_effectif', 'de_jure', 'temoins', 'cartes_et_leur_date', 'session')


def read(path):
    """The register's rows, each a dict of its columns.

    :param path: the TSV file
    :returns: the rows, in the file's order
    :raises SystemExit: when a column is missing — the view would say less than the register
    """
    with open(path, encoding='utf-8') as f:
        rows = list(csv.DictReader(f, delimiter='\t'))
    missing = [c for c in COLS if rows and c not in rows[0]]
    if missing:
        sys.exit('COLONNES ABSENTES de %s : %s' % (path, ', '.join(missing)))
    return rows


def paragraph(r, year):
    """One people in plain French.

    :param r: a row of the register
    :param year: the year read
    :returns: the markdown lines of that people
    """
    def val(k, empty):
        return (r.get(k) or '').strip() or empty
    lines = ['### %s' % val('people', '?'), '']
    lines.append('- **Où** : %s.' % val('rive_region', 'à lire'))
    lines.append('- **Royauté en %d** : %s%s.' % (year, val('royaute', 'à lire'),
                                                   (' — ' + r['kingdom'].strip()) if (r.get('kingdom') or '').strip() else ''))
    lines.append('- **Roi en %d** : %s.' % (year, val('roi_500', 'à lire')))
    lines.append('- **Capitale** : %s.' % val('capitale', 'à lire'))
    if (r.get('suzerain_effectif') or '').strip() or (r.get('de_jure') or '').strip():
        lines.append('- **Sous qui** : en fait, %s ; en droit, %s.' % (val('suzerain_effectif', 'personne de lu'), val('de_jure', 'rien de lu')))
    lines.append('- **Lu dans** : %s.' % val('temoins', 'rien encore'))
    lines.append('- **Les cartes** : %s.' % val('cartes_et_leur_date', 'pas encore regardées'))
    lines.append('')
    return lines


def main(argv):
    """Write peuples.md from peuples.tsv for one year."""
    if len(argv) != 2:
        sys.exit('usage: python3 -I peuples_md.py <year>')
    year = int(argv[1])
    src = os.path.join(ROOT, str(year), 'peuples.tsv')
    rows = read(src)
    todo = sum(1 for r in rows if not (r.get('roi_500') or '').strip() or not (r.get('capitale') or '').strip())
    out = ['# Les peuples de %d — la vue lisible du registre' % year, '',
           '> Écrite par `peuples_md.py` depuis `peuples.tsv` (ne pas la corriger à la main). %d peuples, %d avec un roi ou '
           'une capitale encore à lire. Une carte n\'est jamais une preuve : sa date réelle est dite à côté d\'elle.' % (len(rows), todo), '']
    by = {}
    for r in rows:
        by.setdefault('Occident' if r.get('session') == 'a5' else 'Danube, Nord et Orient', []).append(r)
    for region, rs in by.items():
        out += ['## ' + region, '']
        for r in sorted(rs, key=lambda x: x.get('people', '')):
            out += paragraph(r, year)
    dst = os.path.join(ROOT, str(year), 'peuples.md')
    open(dst, 'w', encoding='utf-8').write('\n'.join(out))
    print('%d peuples → %s' % (len(rows), dst))


if __name__ == '__main__':
    main(sys.argv)
