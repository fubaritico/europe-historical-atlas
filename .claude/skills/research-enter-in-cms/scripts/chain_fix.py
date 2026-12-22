"""Turn the decisions taken on the « sous l'autorité de » elements `chain_check.py` flagged into a `pnpm cms:batch` file — the
correction of an entry already in the base (the dev, 2026-12-04: _"these scripts must be able to correct a pre-existing
entry"_). On the periods (`authority-elements`, REPO-783) since the epic CMS-772: no title and no link of titles.

usage: python3 chain_fix.py <decisions.tsv> [--relues <register.tsv>] [--db <a copy of the base>]

The decisions file is one link a line, tab-separated, a header line first:

    periode décision        raison
    124     retirer         Wikipédia seul ; une alliance, pas une sujétion (règle du 04/12)
    897     suzerain=912    Knoll 1972, p. 14 : …
    318     hommage         Norgate 1902 : l'hommage du Goulet ; Jean tient la Normandie
    921     garder          Palacký, Geschichte Böhmens I, p. 386 : le fief de Bohême, effectif

  retirer        the period goes to the bin (a `trash` operation) — it never had an effective subjection behind it
  suzerain=<id>  the period is moved under another suzerain territory (an `update`), the reading in the reason
  hommage        the period is a homage or a tribute alone, de jure (`nature: homage`): kept in the base, followed by
                 the chain only where no effective period is in force
  garder         the period stands, re-read in a work: the reason (work and page) goes to the register of periods read,
                 which `chain_check.py` no longer flags — the register is the trace of the reading, never a source

Every line needs its reason: a decision without one is refused, and nothing is written. The batch file is written next
to the decisions (`<decisions>.batch.json`), to run with `pnpm cms:batch essai`, then `ecrire`, then
`verify_batch.py`, then `chain_check.py` again. The register is written only by `garder` lines, here and now; the base
only by `cms:batch`. Reads the base read-only, to refuse a period or a territory that is not there.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import argparse
import csv
import json
import os
import sqlite3
import sys

DB = CMS_DB
RELUES = f'{ARCHIVE}/workspaces/enter-in-cms/periodes-relues.tsv'


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('decisions')
    ap.add_argument('--relues', default=RELUES)
    ap.add_argument('--db', default=DB)
    a = ap.parse_args(argv)
    db = sqlite3.connect(f'file:{a.db}?mode=ro', uri=True)
    periods = {r[0]: r[1] for r in db.execute('select id, label from authority_elements where deleted_at is null')}
    territories = {r[0] for r in db.execute('select id from territories where deleted_at is null')}

    reader = csv.DictReader(open(a.decisions, encoding='utf-8'), delimiter='\t')
    if 'periode' not in (reader.fieldnames or []):
        # a decisions file of the titles' links (column « lien »): their ids are no period's — never read as one
        print(f'{a.decisions} : la colonne « periode » manque (en-tête : {", ".join(reader.fieldnames or [])}) ; '
              'un fichier de liens de titres (« lien ») ne se relit pas : ses numéros ne sont pas ceux des éléments « sous l\'autorité de »')
        return 1
    rows = list(reader)
    ops, kept, refused = [], [], []
    for n, row in enumerate(rows, 2):
        link, decision, reason = ((row.get(k) or '').strip() for k in ('periode', 'décision', 'raison'))
        if not link.isdigit() or int(link) not in periods:
            refused.append(f'ligne {n} : l’élément « sous l’autorité de » « {link} » n’est pas dans la base (ou il est à la corbeille)')
            continue
        if not reason:
            refused.append(f'ligne {n} : l’élément « sous l’autorité de » {link} n’a pas de raison — une décision se justifie')
            continue
        lid = int(link)
        if decision == 'retirer':
            ops.append({'op': 'trash', 'collection': 'authority-elements', 'id': lid})
        elif decision.startswith('suzerain='):
            target = decision.split('=', 1)[1]
            if not target.isdigit() or int(target) not in territories:
                refused.append(f'ligne {n} : le territoire suzerain « {target} » n’est pas dans la base')
                continue
            ops.append({'op': 'update', 'collection': 'authority-elements', 'id': lid, 'data': {'answersTo': 'suzerain', 'suzerain': int(target)}})
        elif decision == 'hommage':
            ops.append({'op': 'update', 'collection': 'authority-elements', 'id': lid, 'data': {'nature': 'homage'}})
        elif decision == 'garder':
            kept.append((lid, reason))
        else:
            refused.append(f'ligne {n} : décision « {decision} » inconnue (retirer, suzerain=<id>, hommage, garder)')
    if refused:
        print('\n'.join(refused))
        print(f'{len(refused)} ligne(s) refusée(s) : rien n’est écrit')
        return 1

    out = os.path.splitext(a.decisions)[0] + '.batch.json'
    json.dump({'operations': ops}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if kept:
        new = not os.path.exists(a.relues)
        with open(a.relues, 'a', encoding='utf-8') as f:
            if new:
                f.write('periode\traison\n')
            for lid, reason in kept:
                f.write(f'{lid}\t{reason}\n')
    trash = sum(o['op'] == 'trash' for o in ops)
    homage = sum(o.get('data', {}).get('nature') == 'homage' for o in ops)
    print(f'{out} : {trash} élément(s) « sous l’autorité de » à la corbeille, {homage} en hommage, {len(ops) - trash - homage} déplacé(s) ; {len(kept)} gardé(s), '
          f'inscrit(s) au registre {a.relues}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
