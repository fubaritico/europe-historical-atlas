"""Boxes 2 and 3 of the map flowchart: count the cartothèque's maps that show a year, region by region, and say
whether the gate « enough maps? » passes — two general maps by different authors, and one map a region.

  <the disk>/outils/py count_maps.py <year> [--window 30]

Prints one JSON object; exit code 0 when the gate passes, 3 when it does not, 2 on a register it cannot read.
"""

import csv
import json
import os
import sys

sys.path.insert(
    0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '.claude', 'skills', '_lib')
)
from places import ARCHIVE  # noqa: E402

REGISTER = f'{ARCHIVE}/cartes/cartotheque/registre-des-cartes.tsv'
GENERAL = 'europe'
# The regions a map of Europe is made of; « asie-du-sud » and « asie-centrale » lie outside the frame.
REGIONS = (
    'iles-britanniques',
    'france',
    'iberie',
    'italie',
    'empire-ouest',
    'empire-est',
    'scandinavie',
    'hongrie-pologne',
    'rus',
    'balkans-byzance',
    'anatolie',
    'levant',
    'moyen-orient',
    'maghreb',
)
GENERAL_AUTHORS_NEEDED = 2


def shows(row, year, window):
    """Whether a map's own dates cover the year, or end or start within the window around it."""
    try:
        start, end = int(row['debut']), int(row['fin'])
    except (KeyError, ValueError):
        return False
    return start - window <= year <= end + window


def count(rows, year, window=30):
    """The count of maps a zone, their authors, the regions left without a map, and the gate's verdict."""
    zones = {zone: {'maps': 0, 'authors': set(), 'files': []} for zone in (GENERAL, *REGIONS)}
    for row in rows:
        zone = zones.get(row.get('zone'))
        if zone is None or not shows(row, year, window):
            continue
        zone['maps'] += 1
        zone['authors'].add((row.get('auteur') or '').strip().lower())
        zone['files'].append(row['fichier'])
    general = zones[GENERAL]
    general['authors'].discard('')
    missing = [region for region in REGIONS if zones[region]['maps'] == 0]
    enough_general = len(general['authors']) >= GENERAL_AUTHORS_NEEDED
    return {
        'year': year,
        'window': window,
        'general': {'maps': general['maps'], 'authors': len(general['authors'])},
        'regions': {region: zones[region]['maps'] for region in REGIONS},
        'missing': ([] if enough_general else [GENERAL]) + missing,
        'enough': enough_general and not missing,
        'files': {zone: found['files'] for zone, found in zones.items()},
    }


def main(argv):
    year = next(iter(argv[1:]), '')
    if not year.lstrip('-').isdigit():
        print(__doc__, file=sys.stderr)
        return 2
    window = int(argv[argv.index('--window') + 1]) if '--window' in argv else 30
    try:
        with open(REGISTER, encoding='utf-8', newline='') as f:
            rows = list(csv.DictReader(f, delimiter='\t'))
    except OSError as error:
        print(f'count_maps: the register cannot be read: {error}', file=sys.stderr)
        return 2
    result = count(rows, int(year), window)
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return 0 if result['enough'] else 3


if __name__ == '__main__':
    sys.exit(main(sys.argv))
