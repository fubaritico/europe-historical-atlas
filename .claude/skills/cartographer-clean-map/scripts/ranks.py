"""Give every territory of a year's map a rank (the dev, 2026-12-07: « toutes les entités politiques doivent avoir un rang,
toutes ; s'il n'y a pas de source, on s'en fout, tu es obligé de trouver un truc »).

The rank comes from the base first — the kind of the territory's CMS record, the one truth of the facts — and, for a
territory with no ground (a hole filled from a reference map), from its name or its nature, deduced. Every territory ends
with a rank; the ones deduced are listed. Writes the registry of years/<year> and of its detail on Acer when it exists
(the two stay equal).

usage: py ranks.py <year> [--write]      (without --write: the list only)
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import json
import os
import re
import sqlite3
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
DB = f'file:{CMS_DB}?mode=ro'
# A name's word → a rank, French and English, the first that matches wins (order: the most specific first)
BY_NAME = [
    (r'electorate|électorat', 'duchy'), (r'despots', 'despotate'), (r'principalities', 'principality'),
    (r'tver|moscow|moscou|smolensk|vladimir|ryazan|riazan', 'principality'), (r'makuria|alodia|tibet', 'kingdom'),
    (r'tughlaq|samma|bahrani', 'sultanate'), (r'mahdid', 'emirate'),
    (r'archevêch|archbishop|archidioc', 'archiepiscopal_lordship'), (r'évêch|dioc|bishop|prince-évêq', 'episcopal_lordship'),
    (r'abbaye|abbey', 'abbey'), (r'patriarc', 'patriarchate'), (r'califat|caliphate', 'caliphate'),
    (r'sultanat|sultanate|mamluk|mamelouk|hafsid|marinid|mérinide|zayyanid|ziyanide', 'sultanate'),
    (r'khanat|khanate|horde|chagatai|djaghataï', 'khanate'), (r'émirat|emirate|beylik|qoyunlu|koyunlu|jalayir', 'emirate'),
    (r'empire|timurid|timouride', 'empire'), (r'royaume|kingdom|crown of|couronne', 'kingdom'),
    (r'despotat|despotate', 'despotate'), (r'grand-duché|grand duchy|duché|duchy', 'duchy'),
    (r'principauté|principality|grand principality', 'principality'), (r'république|republic|novgorod|pskov', 'republic'),
    (r'marche|margrav', 'march'), (r'vicomt|viscount', 'viscounty'), (r'comté|county|earldom', 'county'),
    (r'confédération|confederation', 'confederation'), (r'ville|city', 'city'), (r'tribu|tribe', 'tribe'),
]
FALLBACK = 'lordship'


def main(argv):
    """List, and with --write fill, the ranks of a year's map."""
    year, write = argv[1], '--write' in argv
    paths = [f'{ROOT}/packages/atlas/public/years/{year}/registry.json']
    detail = f'{ARCHIVE}/workspaces/draw-from-plate/{year}/{year}-dessin/registry.json'
    if os.path.exists(detail):
        paths.append(detail)
    src = open(paths[0], encoding='utf-8').read()
    doc = json.loads(src)
    kinds = dict(sqlite3.connect(DB, uri=True).execute('select id, kind from territories where deleted_at is null'))
    from_base, deduced, changed = 0, [], 0
    for p in doc['territories']:
        kind = kinds.get(p.get('cmsId'))
        if kind:
            rank, how = kind, 'base'
        else:
            name = p['name'].lower()
            rank = next((r for pat, r in BY_NAME if re.search(pat, name)), FALLBACK)
            how = 'deduced'
        if p.get('rank') == rank:
            continue
        changed += 1
        if how == 'base':
            from_base += 1
        else:
            deduced.append((p['name'], rank))
        p['rank'] = rank
    print(f'[ranks] {year}: {changed} ranks set — {from_base} from the base, {len(deduced)} deduced; '
          f'{sum(1 for p in doc["territories"] if not p.get("rank"))} left without')
    for name, rank in deduced:
        print(f'  deduced  {name} → {rank}')
    if write:
        out = json.dumps(doc, indent=2, ensure_ascii=False) + ('\n' if src.endswith('\n') else '')
        for path in paths:
            open(path, 'w', encoding='utf-8').write(out)
        print('written', ', '.join(paths))


if __name__ == '__main__':
    main(sys.argv)
