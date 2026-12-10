"""The page of a year's sovereigns and their direct vassals, for the dev's map correction (CARTO-571, 2026-11-26).

  python3 -I direct_vassals.py <year> <out.md> [--exclude west,south,east,north]...

Read-only on the base. For every title ticked « sovereign » whose dates cover <year>: its direct vassals — the titles
whose vassal link at <year> answers to it — each link with its works and pages (source title, author, year, « where »),
the number of the year's sheets each holds; then the divergent vassals (two links at the year), and what stays open:
the titles a sheet of the year cites that are not sovereign and have no link. The sheets inside an --exclude box are
not counted (another team's zone) and the titles they alone cite are left out. In French, for a person.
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
    """Entry point: write the page of a year's sovereigns and their direct vassals to the file named by the second
    argument (the base is read-only); `--exclude a,b,c,d` (repeatable) leaves out a box of four coordinates."""
    year, out = int(sys.argv[1]), pathlib.Path(sys.argv[2])
    boxes = [tuple(float(x) for x in sys.argv[i + 1].split(',')) for i, a in enumerate(sys.argv) if a == '--exclude']
    con = sqlite3.connect('file:%s?mode=ro' % DB, uri=True)
    people = dict(con.execute('select id, name from people'))
    terr = {r[0]: (r[1], r[2]) for r in con.execute('select id, name, wikidata from territories')}
    src = {r[0]: r[1:] for r in con.execute('select id, title, author, edition_year, kind from sources')}
    titles = {}
    for tid, pid, terid, sov, s, e in con.execute('select id, person_id, territory_id, sovereign, date_start_year, date_end_year from titles where deleted_at is null'):
        titles[tid] = dict(person=people.get(pid, '?'), territory=terr.get(terid, ('?', None))[0], qid=terr.get(terid, (None, None))[1],
                           sovereign=bool(sov), covers=covers(s, e, year))
    lines = collections.defaultdict(list)
    for parent, sid, where in con.execute('select _parent_id, source_id, "where" from hierarchy_links_lines order by _parent_id, _order'):
        lines[parent].append((sid, where))
    up = collections.defaultdict(list)
    down = collections.defaultdict(list)
    for lid, v, s, a, b in con.execute('select id, vassal_id, suzerain_id, date_start_year, date_end_year from hierarchy_links where deleted_at is null'):
        if covers(a, b, year):
            up[v].append((lid, s))
            down[s].append((lid, v))
    held = collections.Counter()
    for tid, loc in con.execute('''select pp.holder_title_id, p.location from place_periods pp join places p on p.id = pp.place_id
                                   where pp.deleted_at is null and p.deleted_at is null and pp.date_start_year <= ?
                                   and coalesce(pp.date_end_year, pp.date_start_year) >= ?''', (year, year)):
        lon, lat = json.loads(loc)['coordinates'] if loc else (None, None)
        if lon is not None and any(w <= lon <= e and s <= lat <= n for w, s, e, n in boxes):
            continue
        held[tid] += 1

    def under(tid, seen=None):
        """Sheets held by a title and every title below it at the year."""
        seen = seen or set()
        if tid in seen:
            return 0
        seen.add(tid)
        return held[tid] + sum(under(v, seen) for _, v in down[tid])

    def name(tid):
        """A readable label for a title: 'person — territory (QID)'."""
        t = titles[tid]
        return '%s — %s%s' % (t['person'], t['territory'], ' (%s)' % t['qid'] if t['qid'] else '')

    def witness(lid):
        """The works behind one link, as 'author, « title » (year), where [kind]' joined by ' ; ', or '**aucune
        ligne**' when it has none."""
        ws = []
        for sid, where in lines[lid]:
            t, a, y, k = src.get(sid, ('?', None, None, None))
            ws.append('%s%s%s, %s [%s]' % (a + ', ' if a else '', '« %s »' % t, ' (%s)' % y if y else '', where or 's. p.', k))
        return ' ; '.join(ws) or '**aucune ligne**'

    sovereigns = [t for t in titles if titles[t]['sovereign'] and titles[t]['covers'] and under(t) > 0]
    sovereigns.sort(key=lambda t: -under(t))
    md = ['# %d — les souverains et leurs vassaux directs' % year, '',
          '> Écrit par script (`direct_vassals.py`), lu dans la base en lecture seule. Pour chaque souverain de %d : ses vassaux'
          ' directs, chaque lien avec son ouvrage et sa page ; puis les vassaux à deux suzerains (deux lectures gardées) ; puis ce'
          ' qui reste ouvert. « fiches » : les villes de %d tenues par ce titre et ceux au-dessous de lui.' % (year, year), '']
    n_direct = 0
    divergent = [t for t in up if len({s for _, s in up[t]}) > 1 and titles.get(t, {}).get('covers')]
    md_body = []
    for s in sovereigns:
        vs = sorted(down[s], key=lambda lv: -under(lv[1]))
        vs = [(l, v) for l, v in vs if under(v) > 0 or down[v]]
        n_direct += len(vs)
        md_body += ['## %s — %d fiches, %d vassaux directs' % (name(s), under(s), len(vs)), '']
        if held[s]:
            md_body.append('- *tenues directement : %d fiches*' % held[s])
        for l, v in vs:
            mark = ' — **deux suzerains, voir plus bas**' if v in divergent else ''
            md_body.append('- **%s** (%d fiches) — lien %d : %s%s' % (name(v), under(v), l, witness(l), mark))
        md_body.append('')
    md += ['**%d souverains** tiennent au moins une fiche de %d ; **%d vassaux directs** (liens vers un souverain, comptés une fois par'
           ' souverain). Hors de ce compte : la boîte du Maghreb (CARTO-570).' % (len(sovereigns), year, n_direct), ''] + md_body
    md += ['## Les vassaux à deux suzerains — deux lectures gardées, chacune avec son ouvrage', '']
    for v in sorted(divergent, key=lambda t: -under(t)):
        md.append('- **%s** (%d fiches)' % (name(v), under(v)))
        for l, s in up[v]:
            md.append('  - → %s — lien %d : %s' % (name(s), l, witness(l)))
    cited = [t for t in held if t in titles and held[t]]
    opened = [t for t in cited if not titles[t]['sovereign'] and not up[t]]
    opened.sort(key=lambda t: -under(t))
    md += ['', '## Ce qui reste ouvert — %d titres sans suzerain lu (%d fiches)' % (len(opened), sum(under(t) for t in opened)), '',
           'Ni souverain coché, ni lien au-dessus : la chaîne de ces villes s\'arrête là. Dans le Cartographe, « à déclarer ».', '']
    md += ['- %s — %d fiches' % (name(t), under(t)) for t in opened]
    out.write_text('\n'.join(md) + '\n')
    print(json.dumps(dict(sovereigns=len(sovereigns), directVassals=n_direct, divergent=len(divergent), open=len(opened))))


if __name__ == '__main__':
    main()
