"""Carry the colours of one century's map to the next (the dev, 2026-12-07: « tu reportes les couleurs d'un siècle à
l'autre pour les pays qui existent d'un siècle à l'autre »): every country of the year that existed in the year before
takes its colour — found by its id, else its CMS record's number (`cmsId`), else its Wikidata, else its name. A colour the dev changed in
the year (it differs from the one this script wrote last) is never touched: `--keep <id,…>`.

usage: py colours.py <year> <year before> [--keep <id,…>] [--write]
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import json
import os
import sys
import unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
YEARS = f'{ROOT}/packages/atlas/public/years/'


def norm(s):
    """A name without case or accents, to match a country by name."""
    return ''.join(c for c in unicodedata.normalize('NFD', (s or '').lower()) if unicodedata.category(c) != 'Mn').strip()


def main(argv):
    """Carry the colours, and with --write write the year's registry (and its detail on Acer when it exists)."""
    year, before, write = argv[1], argv[2], '--write' in argv
    keep = set(argv[argv.index('--keep') + 1].split(',')) if '--keep' in argv else set()
    old = json.load(open(f'{YEARS}{before}/registry.json', encoding='utf-8'))['territories']
    index = {}
    for p in old:
        for key in ('id', 'cmsId', 'wikidata'):
            if p.get(key) is not None:
                index.setdefault((key, p[key]), p)
        index.setdefault(('name', norm(p['name'])), p)
    path = f'{YEARS}{year}/registry.json'
    src = open(path, encoding='utf-8').read()
    doc = json.loads(src)
    changed = 0
    for p in doc['territories']:
        if p['id'] in keep:
            continue
        match = next((index[(k, p[k])] for k in ('id', 'cmsId', 'wikidata') if p.get(k) is not None and (k, p[k]) in index),
                     index.get(('name', norm(p['name']))))
        if match and match.get('colour') and match['colour'] != p.get('colour'):
            p['colour'] = match['colour']
            changed += 1
    print(f'[colours] {year} from {before}: {changed} colours carried, {len(keep)} kept as the dev set them')
    if write:
        out = json.dumps(doc, indent=2, ensure_ascii=False) + ('\n' if src.endswith('\n') else '')
        paths = [path] + [d for d in [f'{ARCHIVE}/workspaces/draw-from-plate/{year}/{year}-dessin/registry.json'] if os.path.exists(d)]
        for target in paths:
            open(target, 'w', encoding='utf-8').write(out)
        print('written', ', '.join(paths), '— then bake:year', year)


if __name__ == '__main__':
    main(sys.argv)
