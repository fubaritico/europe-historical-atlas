"""Check the chains of territories of the base — the « sous l'autorité de » elements (`authority-elements`, CMS-775; REPO-783) —
against the dev's rule of 2026-12-04: only an effective subjection is a link — never an alliance, a marriage or a
policy, and never a bond proven for another territory of the same person (Wenceslas II: his homage for Bohemia copied
onto Poland; Władysław Herman: « appeasing the Empire » read as « overlordship »). No title and no link of titles is read
here: since the epic CMS-772 the chain is the territories'.

usage: python3 chain_check.py [--year Y] [--since YYYY-MM-DD] [--db <path to a copy of the base>] [--relues <tsv>]

  --year    the periods in force at that year only (core's rule, `releve.en_vigueur`), and the chains of that year
  --since   the periods created or updated since that day only — the check after an `ecrire`, before the export
  --db      another base than his (a copy, an `essai`)
  --relues  the register of periods re-read and kept (`chain_fix.py`, « garder »): not flagged again

It flags, never decides: each flag is a period to re-read in a work, then kept (its line said in the note), corrected
or put in the bin — decided in a file that `chain_fix.py` turns into a `pnpm cms:batch` run. On the lines of a period
under a suzerain, effective (a homage is de jure by decision, never checked):

  WIKIPEDIA SEUL     every line rests on Wikipedia — never a point of validation (/research-find-sources, « Never »)
  AUTRE TERRITOIRE   a line names another territory one of the period's persons holds at its start, not its own
  RECOPIÉ            the same quotation carries the periods of two territories under one suzerain (a bond copied)
  ALLIANCE           a line speaks of alliance, marriage, treaty or policy — not a subjection until a work shows
                     taxes, host, justice or investiture taken by the suzerain
And on the structure, with --year:
  BOUCLE             the territory's chain at the year comes back on itself
  SUZERAIN SANS ÉLÉMENT  the suzerain has no element in force at the year — the chain stops there, « unknown »

A period without lines is no fault (the dev, 2026-12-22: a period enters without a source): it is counted, not flagged.
Prints one block per flagged period, in French, then the count by flag. Exit code 0 when nothing is flagged, 1
otherwise. Reads the base read-only.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import argparse
import collections
import csv
import os
import re
import sqlite3
import sys
import unicodedata

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "research-bulk-entry", "scripts"))
import base_periodes  # noqa: E402
import releve  # noqa: E402

DB = CMS_DB
RELUES = f'{ARCHIVE}/workspaces/enter-in-cms/periodes-relues.tsv'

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


def read_base(db):
    """The base's periods as a list of the territories already researched keyed by territory id (« t<id> », base_periodes.py), with what the checks read.

    Returns:
        tuple[dict, dict, dict, dict, dict]: the list of the territories already researched for the year-like index, the periods by id ({id, territory, answersTo,
        suzerain, nature, start, end, created, updated}), the lines by period ([(source id, quotation)]), the persons
        by period, the territories' names by id.
    """
    chains = base_periodes.Chains(db)
    if not chains.migrated:
        raise SystemExit('[chain_check] ' + base_periodes.NOT_MIGRATED)
    return chains.index, chains.periods, chains.all_lines(), chains.persons(), chains.names


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--year', type=int)
    ap.add_argument('--since')
    ap.add_argument('--db', default=DB)
    ap.add_argument('--relues', default=RELUES)
    a = ap.parse_args(argv)
    read = set()
    if os.path.exists(a.relues):
        read = {int(r['periode']) for r in csv.DictReader(open(a.relues, encoding='utf-8'), delimiter='\t')}
    db = sqlite3.connect(f'file:{a.db}?mode=ro', uri=True)
    index, periods, lines, persons, tnames = read_base(db)

    names = collections.defaultdict(list)
    for tid, name in tnames.items():
        names[tid].append(name)
    for tid, form in db.execute('select _parent_id, form from territories_other_names'):
        names[tid].append(form)
    keys = {t: keys_of(n) for t, n in names.items()}
    sources = {sid: (title or '', url or '') for sid, title, url in db.execute(
        'select id, title, url from sources where deleted_at is null')}
    # the territories each person holds, by period: (territory, start, end)
    held = collections.defaultdict(list)
    for pid, ps in persons.items():
        p = periods.get(pid)
        if p:
            for person in ps:
                held[person].append((p['territory'], p['start'], p['end']))

    def label(tid):
        return tnames.get(tid, '#%s' % tid)

    if a.year is not None:
        inforce = {x['id'] for e in index['territoires'].values() for x in releve.en_vigueur(index, e['name'], a.year)}
    chosen = [p for p in periods.values() if p['id'] not in read and p['answersTo'] == 'suzerain'
              and (a.year is None or p['id'] in inforce)
              and (not a.since or p['created'] >= a.since or p['updated'] >= a.since)]

    # RECOPIÉ: one quotation, one suzerain, two territories
    seen = collections.defaultdict(set)
    for p in chosen:
        for _, q in lines[p['id']]:
            if len(q) > 20:
                seen[(p['suzerain'], q.strip())].add(p['territory'])
    copied = {key for key, ts in seen.items() if len(ts) > 1}

    flagged, n_flagged, without_lines = collections.Counter(), 0, 0
    for p in sorted(chosen, key=lambda x: x['id']):
        flags = []
        ls = lines[p['id']]
        if not ls:
            without_lines += 1
        if p['nature'] == 'effective':
            if ls and all('wikipedia' in (sources.get(sid, ('', ''))[0] + sources.get(sid, ('', ''))[1]).lower() for sid, _ in ls):
                flags.append('WIKIPEDIA SEUL')
            own = keys.get(p['territory'], set())
            others = {t for person in persons.get(p['id'], []) for t, s, e in held[person]
                      if t != p['territory'] and s <= p['start'] and (e is None or p['start'] <= e)}
            for _, q in ls:
                if not names_in(q, own) and any(names_in(q, keys.get(o, set()) - own) for o in others):
                    flags.append('AUTRE TERRITOIRE')
                    break
            if any((p['suzerain'], q.strip()) in copied for _, q in ls):
                flags.append('RECOPIÉ')
            if any(ALLIANCE.search(fold(q)) for _, q in ls):
                flags.append('ALLIANCE')
        if a.year is not None:
            # « unknown » is no reading: a suzerain whose only period in force says it has no period to answer for
            if not [x for x in releve.en_vigueur(index, base_periodes.key(p['suzerain']), a.year) if x['answersTo'] != 'unknown']:
                flags.append('SUZERAIN SANS ÉLÉMENT')
            if any(path['end'] == 'loop' for path in releve.chemins(index, base_periodes.key(p['territory']), a.year)):
                flags.append('BOUCLE')
        if not flags:
            continue
        flagged.update(flags)
        n_flagged += 1
        print(f'élément {p["id"]} — {label(p["territory"])} sous {label(p["suzerain"])} '
              f'({p["nature"]}, {p["start"]}–{p["end"] or ""}) : {", ".join(flags)}')
        for sid, q in ls:
            print(f'    {sources.get(sid, ("?", ""))[0][:70]} : « {q[:220]} »')
    detail = ', '.join(f'{k} {n}' for k, n in flagged.most_common())
    print(f'\n{len(chosen)} éléments « sous l\'autorité de » lus ({without_lines} sans ligne de source) ; {n_flagged} à relire' + (f' ({detail})' if detail else ''))
    return 1 if flagged else 0


if __name__ == '__main__':
    sys.exit(main())
