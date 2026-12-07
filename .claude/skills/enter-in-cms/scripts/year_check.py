"""The compulsory check of a year, once its entry is done (the dev, 2026-12-07: « tout territoire déclaré dans le CMS doit
avoir un suzerain … une fois que le CMS est rempli, tu vérifies tout ; quand tu as fait une année, tu vérifies »).

Every territory that has a title at the year must answer to a suzerain at the year — an effective link — unless its
title is truly sovereign. The kingdoms of Germany and of Italy are never sovereign: they are under the Empire. A year
with one territory failing is not finished: exit 1, each case listed.

A date covers its year as the core reads it (an empty end is an instant).

usage: python3 -I year_check.py <year>
"""
import sqlite3
import sys

DB = 'file:/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db?mode=ro'
NEVER_SOVEREIGN = ('royaume de Germanie', "Royaume d'Italie")


def main(argv):
    """List the territories of a year without a suzerain; exit 1 when there is one."""
    year = int(argv[1])
    db = sqlite3.connect(DB, uri=True)
    at = lambda p: (f"(({p}date_end_year is null and {p}date_start_year = {year}) or "
                    f"({p}date_end_year is not null and {p}date_start_year <= {year} and {p}date_end_year >= {year}))")
    titles = db.execute(f"""select t.id, te.name, coalesce(t.sovereign, 0) from titles t join territories te on te.id = t.territory_id
                           where t.deleted_at is null and te.deleted_at is null and {at('t.')}""").fetchall()
    linked = {v for (v,) in db.execute(f"""select vassal_id from hierarchy_links l where l.deleted_at is null
                                           and l.nature = 'effective' and l.suzerain_id is not null and {at('l.')}""")}
    wrong_sovereign = sorted(n for t, n, s in titles if s and n in NEVER_SOVEREIGN)
    sovereign = sorted({n for t, n, s in titles if s and n not in NEVER_SOVEREIGN})
    missing = sorted({n for t, n, s in titles if not (s and n not in NEVER_SOVEREIGN) and t not in linked})
    print(f'[year_check] {year}: {len(titles)} titles — {len(sovereign)} sovereign, '
          f'{len(missing)} territories without a suzerain, {len(wrong_sovereign)} wrongly sovereign')
    for n in wrong_sovereign:
        print(f'  WRONGLY SOVEREIGN  {n} (under the Empire)')
    for n in missing:
        print(f'  NO SUZERAIN        {n}')
    print('  sovereign: ' + ', '.join(sovereign))
    return 1 if missing or wrong_sovereign else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
