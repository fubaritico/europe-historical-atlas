"""Check the hierarchical links of the base against the dev's rule of 2026-12-04: a title is its own chain, and only
an effective subjection is a link — never an alliance, a marriage or a policy, and never a bond proven for another title
of the same person (Wenceslas II: his homage for Bohemia copied onto Poland; Władysław Herman: « appeasing the Empire »
read as « overlordship »). The distinction is the de jure / de facto of Crusader Kings, his reference.

usage: python3 chain_check.py [--year Y] [--since YYYY-MM-DD] [--db <path to a copy of the base>] [--relus <tsv>]

  --year   the links in force at that year only (default: every link)
  --since  the links created or updated since that day only — the check after an `ecrire`, before the export
  --db     another base than his (a copy, an `essai`)
  --relus  the register of links re-read and kept (`chain_fix.py`, « garder »): not flagged again

It flags, never decides: each flag is a link to re-read in a work, then kept (its line said in the note), corrected or
put in the bin — decided in a file that `chain_fix.py` turns into a `pnpm cms:batch` run. Four flags:

  WIKIPEDIA SEUL  every line of the link rests on Wikipedia — never a point of validation (/find-sources, « Never »)
  AUTRE TITRE     a line names another territory the same person holds at the date, and not the vassal's own
  RECOPIÉ         the same quotation carries two links of one person to one suzerain (a bond copied title to title)
  ALLIANCE        a line speaks of alliance, marriage, treaty or policy — a reading that is not a subjection until a
                  work shows taxes, host, justice or investiture taken by the suzerain

And it counts, without listing them, the links whose vassal title has no end date (SANS FIN): the base was entered as a
picture of each year, so such a link holds on in every later year (Zbigniew, dead in 1112, holding Greater Poland in
1200). The end is a fault of the data, completed in the base — never guessed by a script. `--sans-fin` lists them.

Prints one block per flagged link, in French, then the count by flag. Exit code 0 when nothing is flagged, 1 otherwise.
Reads the base read-only.
"""
import argparse
import collections
import csv
import os
import re
import sqlite3
import sys
import unicodedata

DB = '/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db'
RELUS = '/Volumes/Acer/atlas-historien/liens-relus.tsv'

# Words of a territory's name that say its rank, not its place — dropped before a name is looked for in a quotation.
GENERIC = set('''
duche duchy duchess duc duke comte county count countess royaume kingdom king roi reine queen principaute principality
prince marquisat margraviate marche march marquis seigneurie lordship seigneur lord eveche bishopric eveque bishop
archeveche archbishopric archeveque archbishop abbaye abbey abbe abbot empire emperor empereur republique republic
emirat emirate emir sultanat sultanate sultan khanat khanate califat caliphate landgraviat landgraviate burgraviat
burgraviate vicomte viscounty viscount ile island terre land pays grand great haut haute high bas basse low petite
lesser saint sainte holy romain roman germanique de du des la le les l d et and of the von der zu
'''.split())

ALLIANCE = re.compile(
    r'\b(alli|appeas|marri|marriage|epous|mariage|treaty|traite|friendship|amitie|policy|politique|gravitat|rapproch'
    r'|bundnis|verbundet|heirat|vertrag)')


def fold(text):
    """Lower case, accents dropped, letters and spaces only."""
    text = unicodedata.normalize('NFKD', text or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z ]+', ' ', text)


def keys_of(names):
    """The words of a territory's names that point at the place (five letters kept, so Pologne and Poland meet)."""
    out = set()
    for name in names:
        for word in fold(name).split():
            if word not in GENERIC and len(word) >= 4:
                out.add(word[:5])
    return out


def names_in(quotation, keys):
    """Whether one of the keys starts a word of the quotation."""
    words = fold(quotation).split()
    return any(w.startswith(k) for w in words for k in keys)


def in_force(start, end, year):
    """Whether a record dated start–end holds at the year, as the base writes it (an open end holds on)."""
    return (start is None or start <= year) and (end is None or end >= year)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--year', type=int)
    ap.add_argument('--since')
    ap.add_argument('--db', default=DB)
    ap.add_argument('--relus', default=RELUS)
    ap.add_argument('--sans-fin', action='store_true')
    a = ap.parse_args()
    read = set()
    if os.path.exists(a.relus):
        read = {int(r['lien']) for r in csv.DictReader(open(a.relus, encoding='utf-8'), delimiter='\t')}
    db = sqlite3.connect(f'file:{a.db}?mode=ro', uri=True)

    names = collections.defaultdict(list)
    for tid, name in db.execute('select id, name from territories where deleted_at is null'):
        names[tid].append(name)
    for tid, form in db.execute('select _parent_id, form from territories_other_names'):
        names[tid].append(form)
    keys = {t: keys_of(n) for t, n in names.items()}

    titles = {}
    by_person = collections.defaultdict(list)
    for tid, label, person, terr, s, e in db.execute(
            'select id, label, person_id, territory_id, date_start_year, date_end_year from titles where deleted_at is null'):
        titles[tid] = (label, person, terr, s, e)
        if person is not None:
            by_person[person].append(tid)

    sources = {sid: (title or '', url or '') for sid, title, url in db.execute(
        'select id, title, url from sources where deleted_at is null')}

    lines = collections.defaultdict(list)
    for parent, sid, quotation in db.execute('select _parent_id, source_id, quotation from hierarchy_links_lines'):
        lines[parent].append((sid, quotation or ''))

    # a link entered as homage alone (CMS-620, `nature`) is de jure by decision: kept in the base, never checked here
    where, args = "deleted_at is null and answers_to = ? and nature = 'effective'", ['suzerain']
    if a.since:
        where += ' and (created_at >= ? or updated_at >= ?)'
        args += [a.since, a.since]
    links = [r for r in db.execute(
        f'select id, vassal_id, suzerain_id, date_start_year, date_end_year from hierarchy_links where {where}', args)
        if r[0] not in read and r[1] in titles and r[2] in titles and (a.year is None or in_force(r[3], r[4], a.year))]

    # RECOPIÉ: one quotation, one suzerain, two titles of one person
    seen = collections.defaultdict(set)
    for lid, v, s, _, _ in links:
        if titles[s][1] == titles[v][1]:
            continue  # one person's own titles, one under the other (Fermo under Spoleto): a structure, not a copy
        for _, q in lines[lid]:
            if len(q) > 20:
                seen[(titles[v][1], s, q.strip())].add(lid)
    copied = {lid for ids in seen.values() if len(ids) > 1 for lid in ids}

    flagged, n_links = collections.Counter(), 0
    for lid, v, s, start, end in links:
        label, person, terr, ts, te = titles[v]
        ls = lines[lid]
        flags = []
        if ls and all('wikipedia' in (sources.get(sid, ('', ''))[0] + sources.get(sid, ('', ''))[1]).lower()
                      for sid, _ in ls):
            flags.append('WIKIPEDIA SEUL')
        year = start if start is not None else ts
        others = [titles[t][2] for t in by_person.get(person, [])
                  if t != v and titles[t][2] not in (None, terr)
                  and (year is None or in_force(titles[t][3], titles[t][4], year))]
        own = keys.get(terr, set())
        for _, q in ls:
            if not names_in(q, own) and any(names_in(q, keys.get(o, set()) - own) for o in others):
                flags.append('AUTRE TITRE')
                break
        if lid in copied:
            flags.append('RECOPIÉ')
        if any(ALLIANCE.search(fold(q)) for _, q in ls):
            flags.append('ALLIANCE')
        if not flags:
            continue
        flagged.update(flags)
        n_links += 1
        print(f'lien {lid} — {label} → {titles[s][0]} ({start}–{end or ""}) : {", ".join(flags)}')
        for sid, q in ls:
            print(f'    {sources.get(sid, ("?", ""))[0][:70]} : « {q[:220]} »')
    open_end = [(lid, v) for lid, v, s, start, end in links if end is None and titles[v][4] is None]
    if a.sans_fin:
        for lid, v in open_end:
            print(f'lien {lid} — {titles[v][0]} : SANS FIN (ni le lien ni le titre n’ont de date de fin)')
    detail = ', '.join(f'{k} {n}' for k, n in flagged.most_common())
    print(f'\n{len(links)} liens lus ; {n_links} à relire' + (f' ({detail})' if detail else '')
          + f' ; {len(open_end)} sans date de fin (--sans-fin)')
    sys.exit(1 if flagged else 0)


if __name__ == '__main__':
    main()
