"""Turn the decisions taken on the links `chain_check.py` flagged into a `pnpm cms:batch` file — the correction of an
entry already in the base (the dev, 2026-12-04: _"these scripts must be able to correct a pre-existing entry"_).

usage: python3 chain_fix.py <decisions.tsv> [--relus <register.tsv>]

The decisions file is one link a line, tab-separated, a header line first:

    lien    décision        raison
    124     retirer         Wikipédia seul ; une alliance, pas une sujétion (règle du 04/12)
    897     suzerain=912    Knoll 1972, p. 14 : …
    318     hommage         Norgate 1902 : l'hommage du Goulet ; Jean tient la Normandie
    921     garder          Palacký, Geschichte Böhmens I, p. 386 : le fief de Bohême, effectif

  retirer        the link goes to the bin (a `trash` operation) — it never had an effective subjection behind it
  suzerain=<id>  the link is moved to another suzerain title (an `update`), the reading in the reason
  hommage        the link is a homage or a tribute alone, de jure (CMS-620 `nature: homage`): kept in the base, never
                 followed by the maps
  garder         the link stands, re-read in a work: the reason (work and page) goes to the register of links read,
                 which `chain_check.py` no longer flags — the register is the trace of the reading, never a source

Every line needs its reason: a decision without one is refused, and nothing is written. The batch file is written next
to the decisions (`<decisions>.batch.json`), to run with `pnpm cms:batch essai`, then `ecrire`, then
`verify_batch.py`, then `chain_check.py` again. The register is written only by `garder` lines, here and now; the base
only by `cms:batch`. Reads the base read-only, to refuse a link or a title that is not there.
"""
import argparse
import csv
import json
import os
import sqlite3
import sys

DB = '/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db'
RELUS = '/Volumes/Acer/atlas-historien/workspaces/enter-in-cms/liens-relus.tsv'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('decisions')
    ap.add_argument('--relus', default=RELUS)
    ap.add_argument('--db', default=DB)
    a = ap.parse_args()
    db = sqlite3.connect(f'file:{a.db}?mode=ro', uri=True)
    links = {r[0]: r[1] for r in db.execute('select id, label from hierarchy_links where deleted_at is null')}
    titles = {r[0] for r in db.execute('select id from titles where deleted_at is null')}

    rows = list(csv.DictReader(open(a.decisions, encoding='utf-8'), delimiter='\t'))
    ops, kept, refused = [], [], []
    for n, row in enumerate(rows, 2):
        link, decision, reason = ((row.get(k) or '').strip() for k in ('lien', 'décision', 'raison'))
        if not link.isdigit() or int(link) not in links:
            refused.append(f'ligne {n} : le lien « {link} » n’est pas dans la base (ou il est à la corbeille)')
            continue
        if not reason:
            refused.append(f'ligne {n} : le lien {link} n’a pas de raison — une décision se justifie')
            continue
        lid = int(link)
        if decision == 'retirer':
            ops.append({'op': 'trash', 'collection': 'hierarchy-links', 'id': lid})
        elif decision.startswith('suzerain='):
            target = decision.split('=', 1)[1]
            if not target.isdigit() or int(target) not in titles:
                refused.append(f'ligne {n} : le titre suzerain « {target} » n’est pas dans la base')
                continue
            ops.append({'op': 'update', 'collection': 'hierarchy-links', 'id': lid, 'data': {'suzerain': int(target)}})
        elif decision == 'hommage':
            ops.append({'op': 'update', 'collection': 'hierarchy-links', 'id': lid, 'data': {'nature': 'homage'}})
        elif decision == 'garder':
            kept.append((lid, reason))
        else:
            refused.append(f'ligne {n} : décision « {decision} » inconnue (retirer, suzerain=<id>, hommage, garder)')
    if refused:
        print('\n'.join(refused))
        print(f'{len(refused)} ligne(s) refusée(s) : rien n’est écrit')
        sys.exit(1)

    out = os.path.splitext(a.decisions)[0] + '.batch.json'
    json.dump({'operations': ops}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if kept:
        new = not os.path.exists(a.relus)
        with open(a.relus, 'a', encoding='utf-8') as f:
            if new:
                f.write('lien\traison\n')
            for lid, reason in kept:
                f.write(f'{lid}\t{reason}\n')
    trash = sum(o['op'] == 'trash' for o in ops)
    homage = sum(o.get('data', {}).get('nature') == 'homage' for o in ops)
    print(f'{out} : {trash} lien(s) à la corbeille, {homage} en hommage, {len(ops) - trash - homage} déplacé(s) ; {len(kept)} gardé(s), '
          f'inscrit(s) au registre {a.relus}')


if __name__ == '__main__':
    main()
