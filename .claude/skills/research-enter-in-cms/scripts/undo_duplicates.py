"""Undo the duplicates a re-run of a `cms:batch` file made (2026-12-06, Hungary-Poland and Italy 1400): people and
territories without a Wikidata QID are matched by nothing, so a re-run after a lost COMMIT (CMS-593) creates them
again, with their titles and links. Reads the base read-only and writes one `cms:batch` file that
  - moves every sheet (`holderTitle`) and every link (`vassal`, `suzerain`) citing a duplicate title to the title kept,
  - puts in the bin the duplicate links (same vassal, suzerain and year once titles are merged) and the duplicate titles.
The people and territories themselves are only listed (`--plan`): my key never bins them; `pnpm cms:merge` does, one
pair at a time, copying the base each time — said to the dev before a series.

A duplicate is two records of the same name created since <day> (people, territories); the older is kept. Titles are
duplicates when person, territory (both merged), start and end years agree; links when vassal, suzerain and year agree.

usage: python3 undo_duplicates.py <day YYYY-MM-DD> <out.json>
then:  pnpm cms:batch essai <out.json>, ecrire, verify_batch.py <out.json>, and this script again (titles 0, links 0).
"""
import collections
import json
import sqlite3
import sys

DB = 'file:/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db?mode=ro'


def main():
    day, out = sys.argv[1], sys.argv[2]
    db = sqlite3.connect(DB, uri=True)
    q = lambda s: db.execute(s).fetchall()

    def pairs(table):
        found = {}
        for name, ids in q(f"select name, group_concat(id) from {table} where deleted_at is null "
                           f"and created_at > '{day}' group by name having count(*) > 1"):
            ids = sorted(int(i) for i in ids.split(','))
            for extra in ids[1:]:
                found[extra] = ids[0]
        return found

    terr, ppl = pairs('territories'), pairs('people')
    key = collections.defaultdict(list)
    for i, p, t, s, e in q("select id, person_id, territory_id, date_start_year, coalesce(date_end_year, -1) "
                           "from titles where deleted_at is null"):
        key[(ppl.get(p, p), terr.get(t, t), s, e)].append(i)
    titles = {i: min(ids) for ids in key.values() if len(ids) > 1 for i in ids if i != min(ids)}
    canon = lambda t: titles.get(t, t)
    lk = collections.defaultdict(list)
    links = q("select id, vassal_id, suzerain_id, date_start_year from hierarchy_links where deleted_at is null")
    for i, v, s, y in links:
        lk[(canon(v), canon(s) if s else None, y)].append(i)
    bin_links = {i for ids in lk.values() if len(ids) > 1 for i in ids if i != min(ids)}
    ops = []
    if titles:
        ids = ','.join(map(str, titles))
        for sid, t in q(f"select id, holder_title_id from place_periods where deleted_at is null and holder_title_id in ({ids})"):
            ops.append({'op': 'update', 'collection': 'place-periods', 'id': sid, 'data': {'holderTitle': titles[t]}})
        for lid, v, s, _ in links:
            if lid in bin_links or (v not in titles and s not in titles):
                continue
            data = {k: titles[x] for k, x in (('vassal', v), ('suzerain', s)) if x in titles}
            ops.append({'op': 'update', 'collection': 'hierarchy-links', 'id': lid, 'data': data})
    ops += [{'op': 'trash', 'collection': 'hierarchy-links', 'id': i} for i in sorted(bin_links)]
    ops += [{'op': 'trash', 'collection': 'titles', 'id': i} for i in sorted(titles)]
    json.dump({'operations': ops}, open(out, 'w'), indent=1)
    json.dump({'territories': terr, 'people': ppl}, open(out.replace('.json', '.plan.json'), 'w'), indent=1)
    print(f'{len(terr)} territories and {len(ppl)} people twice (to cms:merge, listed in the .plan.json); '
          f'{len(titles)} titles and {len(bin_links)} links to the bin; {len(ops)} operations written to {out}')


if __name__ == '__main__':
    main()
