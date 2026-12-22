"""Undo the duplicates a re-run of a `cms:batch` file made (2026-12-06, Hungary-Poland and Italy 1400): people and
territories without a Wikidata QID are matched by nothing, so a re-run after a lost COMMIT (CMS-593) creates them
again, with their periods. Reads the base read-only and writes one `cms:batch` file that, on the « sous l'autorité de » elements
(REPO-783; no title and no link of titles since the epic CMS-772):
  - moves every sheet (`underAuthorityOf`, `holderPerson`) and every period (`territory`, `suzerain`, `persons`) citing a
    duplicate territory or person to the one kept,
  - puts in the bin the duplicate periods (same territory, answersTo, suzerain, nature and start once merged).
The people and territories themselves are only listed (`--plan`): my key never bins them; `pnpm cms:merge` does, one
pair at a time, copying the base each time — said to the dev before a series.

A duplicate is two records of the same name created since <day> (people, territories); the older is kept.

usage: python3 undo_duplicates.py <day YYYY-MM-DD> <out.json> [--db <a copy of the base>]
then:  pnpm cms:batch essai <out.json>, ecrire, verify_batch.py <out.json>, and this script again (periods 0).
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402

import collections
import json
import sqlite3
import sys

DB = CMS_DB


def plan(db, day):
    """The operations that undo the duplicates created since a day.

    Args:
        db (sqlite3.Connection): the base, read-only.
        day (str): YYYY-MM-DD.

    Returns:
        tuple[list[dict], dict, dict]: the operations, the territories' duplicates {extra: kept}, the people's.
    """
    q = lambda s, a=(): db.execute(s, a).fetchall()

    def pairs(table):
        found = {}
        for _, ids in q(f"select name, group_concat(id) from {table} where deleted_at is null "
                        f"and created_at > ? group by name having count(*) > 1", (day,)):
            ids = sorted(int(i) for i in ids.split(','))
            for extra in ids[1:]:
                found[extra] = ids[0]
        return found

    terr, ppl = pairs('territories'), pairs('people')
    t = lambda x: terr.get(x, x) if x else x
    key = collections.defaultdict(list)
    periods = q("select id, territory_id, answers_to, suzerain_id, nature, date_start_year from authority_elements where deleted_at is null")
    for i, tid, ans, sid, nature, start in periods:
        key[(t(tid), ans, t(sid), nature, int(start))].append(i)
    binned = {i for ids in key.values() if len(ids) > 1 for i in ids if i != min(ids)}
    persons = collections.defaultdict(list)
    for parent, person in q("select _parent_id, person_id from authority_elements_persons order by _parent_id, _order"):
        persons[parent].append(person)
    ops = []
    for i, tid, _, sid, _, _ in periods:
        if i in binned:
            continue
        data = {k: terr[x] for k, x in (('territory', tid), ('suzerain', sid)) if x in terr}
        if any(p in ppl for p in persons.get(i, [])):
            # the whole list is sent, as the batch replaces a list (review QUAL-007); each person once
            kept = []
            for p in persons[i]:
                if ppl.get(p, p) not in kept:
                    kept.append(ppl.get(p, p))
            data['persons'] = [{'person': p} for p in kept]
        if data:
            ops.append({'op': 'update', 'collection': 'authority-elements', 'id': i, 'data': data})
    for sid, under, person in q("select id, under_authority_of_id, holder_person_id from place_periods where deleted_at is null"):
        data = {}
        if under in terr:
            data['underAuthorityOf'] = terr[under]
        if person in ppl:
            data['holderPerson'] = ppl[person]
        if data:
            ops.append({'op': 'update', 'collection': 'place-periods', 'id': sid, 'data': data})
    ops += [{'op': 'trash', 'collection': 'authority-elements', 'id': i} for i in sorted(binned)]
    return ops, terr, ppl


def main(argv):
    args = list(argv[1:])
    db_path = DB
    if '--db' in args:
        db_path = args[args.index('--db') + 1]
        del args[args.index('--db'):args.index('--db') + 2]
    day, out = args[0], args[1]
    db = sqlite3.connect('file:%s?mode=ro' % db_path, uri=True)
    ops, terr, ppl = plan(db, day)
    json.dump({'operations': ops}, open(out, 'w'), indent=1)
    json.dump({'territories': terr, 'people': ppl}, open(out.replace('.json', '.plan.json'), 'w'), indent=1)
    binned = sum(o['op'] == 'trash' for o in ops)
    print(f'{len(terr)} territories and {len(ppl)} people twice (to cms:merge, listed in the .plan.json); '
          f'{binned} periods to the bin; {len(ops)} operations written to {out}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
