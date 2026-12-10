"""The chains of vassalage of a year, counted from the base, read-only (CARTO-571, 2026-11-26).

  python3 -I count_chains.py <year> <out-dir> [--exclude west,south,east,north]...

For every holder title a sheet of <year> cites, climbs its vassal links that cover <year> (start <= year <= end, an
empty end being the start) until a title ticked « sovereign »:
  - ouverte-sans-suzerain : a title, not sovereign, with no link at the year;
  - ouverte-maillon-sans-source : the link exists but carries no line;
  - ouverte-plus-haut : the title's own link is sourced, a title above it is open;
  - divergente : two links or more at the year towards different suzerains (a divergent reading, kept);
  - boucle : the climb meets a title twice;
  - complete : reaches a sovereign through sourced links.
And per sheet: the sheets whose holder lines name two different holders (holderQid, else holderName) — a divergence
on the sheet itself; the sheets whose holder title does not cover the year.
The sheets inside an --exclude box (lon/lat of the place) are left out (another team's zone). Writes
<out-dir>/chaines-<year>.json and chaines-<year>.md; prints the counts. Never writes the base.
"""
import collections
import json
import pathlib
import sqlite3
import sys

DB = pathlib.Path(__file__).resolve().parents[4] / 'packages/cms/cms.db'


def covers(start, end, year):
    """True when `year` lies between `start` and `end`; a title without an end year counts as ending the year it
    starts. False without a start year."""
    return start is not None and start <= year <= (end if end is not None else start)


def main():
    """Entry point: count a year's chains of vassalage from the base (read-only) and write the report to the file
    named by the second argument; `--exclude a,b,c,d` (repeatable) leaves out a box of four coordinates."""
    year = int(sys.argv[1])
    out = pathlib.Path(sys.argv[2])
    boxes = [tuple(float(x) for x in sys.argv[i + 1].split(',')) for i, a in enumerate(sys.argv) if a == '--exclude']
    con = sqlite3.connect('file:%s?mode=ro' % DB, uri=True)
    con.row_factory = sqlite3.Row

    people = {r['id']: r['name'] for r in con.execute('select id, name from people')}
    terr = {r['id']: (r['name'], r['wikidata'], r['kind']) for r in con.execute('select id, name, wikidata, kind from territories')}
    titles = {}
    for r in con.execute('select * from titles where deleted_at is null'):
        titles[r['id']] = dict(id=r['id'], person=people.get(r['person_id']), territory=terr.get(r['territory_id'], (None,))[0],
                               qid=terr.get(r['territory_id'], (None, None))[1], sovereign=bool(r['sovereign']),
                               start=r['date_start_year'], end=r['date_end_year'], label=r['label'])
    tlines = collections.Counter(r[0] for r in con.execute('select _parent_id from titles_lines'))
    llines = collections.defaultdict(list)
    for r in con.execute('select _parent_id, source_id, "where" from hierarchy_links_lines'):
        llines[r[0]].append((r[1], r[2]))
    links = collections.defaultdict(list)
    for r in con.execute('select * from hierarchy_links where deleted_at is null'):
        if covers(r['date_start_year'], r['date_end_year'], year):
            links[r['vassal_id']].append(dict(id=r['id'], suzerain=r['suzerain_id'], lines=len(llines[r['id']])))

    sheets = []
    for r in con.execute('''select pp.id, pp.holder_title_id, pp.holder_name, pp.holder_qid, p.name, p.location, p.wikidata
                            from place_periods pp join places p on p.id = pp.place_id
                            where pp.deleted_at is null and p.deleted_at is null and pp.date_start_year <= ?
                            and coalesce(pp.date_end_year, pp.date_start_year) >= ?''', (year, year)):
        lon, lat = json.loads(r['location'])['coordinates'] if r['location'] else (None, None)
        if lon is not None and any(w <= lon <= e and s <= lat <= n for w, s, e, n in boxes):
            continue
        sheets.append(dict(id=r['id'], name=r['name'], qid=r['wikidata'], title=r['holder_title_id'],
                           holderName=r['holder_name'], holderQid=r['holder_qid'], lon=lon, lat=lat))
    excluded = con.execute('select count(*) from place_periods where deleted_at is null and date_start_year <= ? and coalesce(date_end_year, date_start_year) >= ?', (year, year)).fetchone()[0] - len(sheets)

    def own_state(tid):
        """Classify what is known directly above one title: 'titre-absent', 'souverain', 'ouverte-sans-suzerain' (no
        link), 'divergente' (several suzerains), down to 'lien' when a single usable link exists (the other cases
        are in the body)."""
        t = titles.get(tid)
        if t is None:
            return 'titre-absent'
        if t['sovereign']:
            return 'souverain'
        ls = links.get(tid, [])
        if not ls:
            return 'ouverte-sans-suzerain'
        if len({l['suzerain'] for l in ls}) > 1:
            return 'divergente'
        if all(l['lines'] == 0 for l in ls):
            return 'ouverte-maillon-sans-source'
        return 'lien'

    def climb(tid):
        """Walk from a title up through its suzerains. Returns (state, path): 'complete' once a sovereign is reached,
        'boucle' on a cycle, otherwise the state where the walk stopped."""
        path, seen = [], set()
        while True:
            if tid in seen:
                return 'boucle', path
            seen.add(tid)
            path.append(tid)
            s = own_state(tid)
            if s == 'souverain':
                return 'complete', path
            if s != 'lien':
                return s, path
            tid = links[tid][0]['suzerain']

    cited = collections.Counter(s['title'] for s in sheets if s['title'])
    result = {}
    for tid in cited:
        state, path = climb(tid)
        if state not in ('complete', 'divergente') and len(path) > 1 and own_state(tid) == 'lien':
            state_top = state
            state = 'ouverte-plus-haut'
        else:
            state_top = None
        result[tid] = dict(state=state, breaks_at=path[-1], break_state=state_top or state, path=path, sheets=cited[tid])

    holders = collections.defaultdict(set)
    for r in con.execute("select _parent_id, holder_qid, holder_name from place_periods_testimonies where subject = 'holder'"):
        holders[r[0]].add(r[1] or (r[2] or '').strip())
    def chain_qids(tid):
        """The Wikidata QIDs of the titles on a title's climbed path."""
        qs = set()
        for t in (result.get(tid) or {}).get('path', [tid]):
            if t in titles and titles[t]['qid']:
                qs.add(titles[t]['qid'])
        return qs
    div_sheets, level_sheets = [], []
    for s in sheets:
        hs = holders.get(s['id'], set())
        if len(hs) < 2:
            continue
        outside = sorted(h for h in hs if h not in chain_qids(s['title']))
        s = dict(s, readings=sorted(hs), outsideChain=outside)
        (div_sheets if outside else level_sheets).append(s)
    off_date = [s for s in sheets if s['title'] in titles and not covers(titles[s['title']]['start'], titles[s['title']]['end'], year)]
    nolines = [tid for tid in cited if tid in titles and tlines[tid] == 0]

    count = collections.Counter(v['state'] for v in result.values())
    weight = collections.Counter()
    for v in result.values():
        weight[v['state']] += v['sheets']
    sovereigns = sorted({v['path'][-1] for v in result.values() if v['state'] == 'complete'} | {t for t in titles if titles[t]['sovereign']
                         and any(t in v['path'] for v in result.values())})
    out.mkdir(parents=True, exist_ok=True)
    data = dict(year=year, excludedSheets=excluded, sheets=len(sheets), titlesCited=len(cited), byState=count,
                sheetsByState=weight, sovereigns=sovereigns, titles=titles, links={k: v for k, v in links.items()},
                chains={str(k): v for k, v in result.items()}, divergentSheets=div_sheets, levelSheets=len(level_sheets), offDateSheets=off_date,
                titlesWithoutLines=nolines, sheetList=sheets)
    (out / ('chaines-%d.json' % year)).write_text(json.dumps(data, ensure_ascii=False, indent=1, default=list))

    def name(tid):
        """A readable label for a title: 'person — territory (title id, QID or 'sans QID')'."""
        t = titles.get(tid) or {}
        return '%s — %s (titre %s, %s)' % (t.get('person'), t.get('territory'), tid, t.get('qid') or 'sans QID')

    md = ['# %d — les chaînes de vassalité, comptées dans la base (count_chains.py)' % year, '',
          'Fiches de %d : %d (hors boîtes exclues : %d laissées). Titres tenanciers cités : %d.' % (year, len(sheets), excluded, len(cited)), '',
          '| état | titres | fiches |', '| --- | ---: | ---: |']
    md += ['| %s | %d | %d |' % (k, count[k], weight[k]) for k in sorted(count)]
    md += ['', 'Fiches aux lignes « holder » hors de leur chaîne (lectures divergentes) : %d ; aux lignes de deux niveaux de la même chaîne : %d. Fiches dont le titre ne couvre pas %d : %d. Titres cités sans ligne : %d.'
           % (len(div_sheets), len(level_sheets), year, len(off_date), len(nolines)), '', '## Les chaînes ouvertes ou divergentes', '',
           '| fiches | titre cité | état | rupture à |', '| ---: | --- | --- | --- |']
    for tid, v in sorted(result.items(), key=lambda kv: -kv[1]['sheets']):
        if v['state'] != 'complete':
            md.append('| %d | %s | %s | %s (%s) |' % (v['sheets'], name(tid), v['state'], name(v['breaks_at']), v['break_state']))
    md += ['', '## Fiches aux lectures divergentes', ''] + ['- %s (fiche %s, titre %s) : %s — hors chaîne : %s' % (s['name'], s['id'], s['title'], ' / '.join(s['readings']), ', '.join(s['outsideChain'])) for s in div_sheets]
    (out / ('chaines-%d.md' % year)).write_text('\n'.join(md) + '\n')
    print(json.dumps(dict(sheets=len(sheets), excluded=excluded, titlesCited=len(cited), byState=count, sheetsByState=weight,
                          divergentSheets=len(div_sheets), levelSheets=len(level_sheets), offDate=len(off_date), titlesWithoutLines=len(nolines)), ensure_ascii=False))


if __name__ == '__main__':
    main()
