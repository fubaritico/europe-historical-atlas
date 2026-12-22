"""The compulsory check of a year, once its entry is done (the dev, 2026-12-07: « tout territoire déclaré dans le CMS doit
avoir un suzerain … une fois que le CMS est rempli, tu vérifies tout ; quand tu as fait une année, tu vérifies »).

On the « sous l'autorité de » elements (`authority-elements`, REPO-783): every territory with a period in force at the year, and every
territory a sheet of the year is under the authority of, must answer to a suzerain territory at the year, unless its
period in force says it is sovereign. The kingdoms of Germany and of Italy are never sovereign: they are under the
Empire. A territory a sheet cites with no period in force is listed apart: its chain ends « unknown » until a period is
entered (base_periodes.py; the rule of a period in force is core's). A year with one territory failing is not
finished: exit 1, each case listed.

usage: python3 -I year_check.py <year> [--db <a copy of the base>]
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402

import os
import sqlite3
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'research-bulk-entry', 'scripts'))
import base_periodes  # noqa: E402

DB = CMS_DB
NEVER_SOVEREIGN = ('royaume de Germanie', "Royaume d'Italie")


def main(argv):
    """List the territories of a year without a suzerain; exit 1 when there is one."""
    args = list(argv[1:])
    db_path = DB
    if '--db' in args:
        db_path = args[args.index('--db') + 1]
        del args[args.index('--db'):args.index('--db') + 2]
    year = int(args[0])
    db = sqlite3.connect('file:%s?mode=ro' % db_path, uri=True)
    chains = base_periodes.Chains(db)
    if not chains.migrated:
        print(f'[year_check] {year}: la base n’a pas encore les éléments « sous l’autorité de » (la migration de CMS-775) : rien à contrôler')
        return 1
    cited = {s['territory'] for s in base_periodes.sheets_under(db, year) if s['territory']}
    live = {tid for tid in chains.names if chains.in_force(tid, year)}
    sovereign, wrong_sovereign, missing, no_period = [], [], [], []
    for tid in sorted(live | cited, key=chains.name):
        name = chains.name(tid)
        inforce = [chains.periods[i] for i in chains.in_force(tid, year)]
        if not inforce:
            no_period.append(name)
        elif any(p['answersTo'] == 'sovereign' for p in inforce):
            (wrong_sovereign if name in NEVER_SOVEREIGN else sovereign).append(name)
        elif not any(p['answersTo'] == 'suzerain' for p in inforce):
            missing.append(name)
    print(f'[year_check] {year}: {len(live | cited)} territories — {len(sovereign)} sovereign, '
          f'{len(missing)} without a suzerain, {len(no_period)} cited by a sheet with no period, {len(wrong_sovereign)} wrongly sovereign')
    for n in wrong_sovereign:
        print(f'  WRONGLY SOVEREIGN  {n} (under the Empire)')
    for n in missing:
        print(f'  NO SUZERAIN        {n}')
    for n in no_period:
        print(f'  NO PERIOD          {n} (a sheet of {year} is under its authority)')
    print('  sovereign: ' + ', '.join(sovereign))
    return 1 if missing or wrong_sovereign or no_period else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
