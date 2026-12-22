"""Check a `pnpm cms:batch ecrire` run against the base itself — one script for every session and zone lead
(2026-11-28: each lead wrote its own, one misread the result and cried DEFECTS, blocking an export; and `ecrire` once
announced the same id for 49 creations and wrote none of them).

usage: python3 verify_batch.py <batch file.json> [<result file.json>]   (result defaults to <batch>.resultat.json, as cms:batch writes it)

For every operation of the result: a `created` or `updated` record must exist in its table, not in the bin; a `trashed`
one must be in the bin; two creations in one collection must never share an id; every operation of the batch must have
its result. Prints one line per defect, then « OK n/n » or « DÉFAUTS k/n ». Exit code 0 when clean, 1 otherwise.
Reads the base read-only.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402

import json
import re
import sqlite3
import sys
from collections import defaultdict

DB = CMS_DB


def table_of(collection):
    """The SQLite table of a Payload collection slug."""
    return collection.replace('-', '_')


def has_bin(db, table):
    """Whether a table keeps a bin (a `deleted_at` column): `events` has none (f5's report, 2026-12-13)."""
    return any(c[1] == 'deleted_at' for c in db.execute(f'pragma table_info({table})'))


def check(db, i, st, coll, rid):
    """The defect of one `created`, `found`, `updated` or `trashed` record against the base, or None.

    Args:
        db (sqlite3.Connection): the base, read-only.
        i (int): the operation's index.
        st (str): its status in the result.
        coll (str): its collection.
        rid (int): the record's id.

    Returns:
        Optional[str]: the defect's line, or None when the base agrees.
    """
    table = table_of(coll)
    if not has_bin(db, table):
        if st == 'trashed':
            return f'#{i} {coll} id {rid}: announced trashed, the collection has no bin'
        if db.execute(f'select 1 from {table} where id = ?', (rid,)).fetchone() is None:
            return f'#{i} {coll} {st} id {rid}: not in the base'
        return None
    row = db.execute(f'select deleted_at from {table} where id = ?', (rid,)).fetchone()
    if row is None:
        return f'#{i} {coll} {st} id {rid}: not in the base'
    if st == 'trashed' and row[0] is None:
        return f'#{i} {coll} id {rid}: announced trashed, not in the bin'
    if st != 'trashed' and row[0] is not None:
        return f'#{i} {coll} id {rid}: in the bin'
    return None


def verdict(ops, results, db):
    """Every defect of a run: each operation against its result, and each record against the base.

    Args:
        ops (list): the batch's operations.
        results (list): the result file's `results`, each with its `index`.
        db (sqlite3.Connection): the base, read-only.

    Returns:
        list: one line per defect, empty when the run is clean.
    """
    defects, seen = [], defaultdict(dict)
    by_index = {r['index']: r for r in results}
    for i, op in enumerate(ops):
        r = by_index.get(i)
        if r is None:
            defects.append(f'#{i} {op.get("op")} {op.get("collection")}: no result')
            continue
        st, coll, rid = r.get('status'), r.get('collection') or op.get('collection'), r.get('id')
        if st in ('created', 'found', 'updated', 'trashed'):
            defect = check(db, i, st, coll, rid)
            if defect:
                defects.append(defect)
        if st == 'created':
            if rid in seen[coll]:
                defects.append(f'#{i} {coll}: id {rid} already announced for #{seen[coll][rid]}')
            seen[coll][rid] = i
        elif st not in ('found', 'updated', 'trashed', 'read'):
            defects.append(f'#{i} {coll}: status {st!r}')
    return defects


def main():
    batch_path = sys.argv[1]
    # the default of `cms:batch` itself (batchArgs.ts): <file>.json -> <file>.resultat.json
    result_path = sys.argv[2] if len(sys.argv) > 2 else re.sub(r'(\.json)?$', '.resultat.json', batch_path, count=1)
    ops = json.load(open(batch_path))['operations']
    res = json.load(open(result_path))
    if res.get('dryRun'):
        print('a dry run (essai): nothing to check in the base')
        sys.exit(1)
    defects = verdict(ops, res['results'], sqlite3.connect(f'file:{DB}?mode=ro', uri=True))
    for d in defects:
        print(d)
    n = len(ops)
    print(f'DÉFAUTS {len(defects)}/{n}' if defects else f'OK {n}/{n}')
    sys.exit(1 if defects else 0)


if __name__ == '__main__':
    main()
