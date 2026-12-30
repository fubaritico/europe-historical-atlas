"""Box 11 of the map flowchart, the CMS's part: the sheets and the « sous l'autorité de » elements of a drawn map.

  <the disk>/outils/py cms_sheets.py plan <year> <starting year> <drawn map folder>
      writes `<year>/cms/lot.json` for `pnpm cms:batch essai`, then `ecrire`; writes nothing in the base
  <the disk>/outils/py cms_sheets.py record <year>
      after `ecrire`: keeps what was written (`cms/etat.json`), so that a second `plan` creates nothing twice
  <the disk>/outils/py cms_sheets.py numbers <year> <drawn map folder>
      writes the CMS number and the Wikidata id of every territory in the drawn map's registry; exit 1 when one lacks

What `plan` reads in `<year>/validation/`, the historian's tables (tab-separated, a header line):
- `identifiants.tsv` — the territories new on this map: `id`, `wikidata`, `debut`, `fin`, `alerte` (not empty: the
  dates are not this entity's), `fiche_cms` (`n° 42 …`: the base already holds it, link it);
- `renommes.tsv`, optional — the territories of the starting map whose sheet must change: `id`,
  `fiche_a_relier_ou_creer` (a number, `créer` or `garder`), `wikidata`, and `debut`, `fin` for a creation;
- `noms.tsv` — for every sheet to create: `id`, `anglais`, `court`, `court_anglais`.

The rules (the dev's and the historian's, 2026-12-30): a territory that changes is another sheet; a sheet linked must
cover the year; an element without an end lasts until the next one starts, so only a territory whose sheet, or whose
suzerain's sheet, is not the starting map's gets an element dated of the year — from the top down, since the CMS
refuses a suzerain no element covers. An element written by an earlier pass towards a sheet since replaced goes to
the bin: two elements of one start would be two readings.
"""

import csv
import json
import os
import re
import sqlite3
import sys

sys.path.insert(
    0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '.claude', 'skills', '_lib')
)
from places import ARCHIVE, CMS_DB  # noqa: E402

WORK = f'{ARCHIVE}/workspaces/draw-from-plate'
NUMBER = re.compile(r'n°\s*(\d+)\b')


def year_of(text):
    """A plain year, or nothing: « 900~ » is a guess the base has a field for, not a year we write here."""
    return int(text) if text and text.strip().isdigit() else None


def depth(sheets, i):
    """How many suzerains stand above a territory."""
    return 0 if not sheets[i].get('suzerain') else 1 + depth(sheets, sheets[i]['suzerain'])


def dates_of(row):
    """The first and last year of a table's line, unless the line says its dates are another entity's."""
    dates = {}
    if not row.get('alerte'):
        for column, field in (('debut', 'existsFrom'), ('fin', 'existsTo')):
            if year_of(row.get(column)):
                dates[field] = {'year': year_of(row[column])}
    return dates


class Choice:
    """Which sheet of the base each territory of a drawn map stands on: linked, or to create."""

    def __init__(self, year, sheets, names, base):
        self.year, self.sheets, self.names, self.base = year, sheets, names, base
        self.ref, self.numbers, self.ops, self.notes, self.missing = {}, {}, [], [], []

    def link(self, i, number, wikidata=None):
        """The territory stands on a sheet the base holds; said when that sheet does not cover the year."""
        self.ref[i] = number
        self.numbers[i] = [number, wikidata or self.sheets[i].get('wikidata')]
        if number not in self.base['span']:
            self.missing.append(f'{i}: the base holds no sheet n° {number} (or it is in the bin)')
            return
        first, last = self.base['span'][number]
        if (first is not None and first > self.year) or (last is not None and last < self.year):
            self.notes.append(
                f'{i}: the sheet n° {number} does not cover {self.year} ({first}-{last}): another sheet is needed'
            )

    def create(self, i, wikidata, dates):
        """The territory needs a sheet: found again by its Wikidata id, else created from its line of noms.tsv."""
        if wikidata in self.base['by_wikidata']:
            self.link(i, self.base['by_wikidata'][wikidata], wikidata)
        elif i not in self.names:
            self.missing.append(f'{i}: no line in noms.tsv')
        else:
            sheet, row = self.sheets[i], self.names[i]
            other = {'language': 'en', 'form': row['anglais'], 'shortForm': row['court_anglais']}
            data = {'name': sheet['name'], 'shortName': row['court'], 'kind': sheet['rank'], 'otherNames': [other]}
            if sheet.get('colour') and sheet['colour'] != 'none':
                data['colour'] = sheet['colour']
            if wikidata:
                data['wikidata'] = wikidata
            op = {'op': 'create', 'collection': 'territories', 'ref': f't-{i}', 'data': {**data, **dates}}
            if not wikidata:
                op['match'] = False  # nothing to find it again by: the year's state keeps its number
            self.ops.append(op)
            self.ref[i] = {'$ref': f't-{i}'}
            self.numbers[i] = [None, wikidata]

    def renamed(self, i, row, carried):
        """A territory of the starting map whose sheet the historian's table changes; `carried` is its former number."""
        what = row['fiche_a_relier_ou_creer'].strip()
        wikidata = (row.get('wikidata') or '').strip() or None
        number = self.sheets[i].get('cmsId')
        if what.isdigit():
            self.link(i, int(what), wikidata)
        elif what == 'garder' and number:
            self.link(i, number)
        elif what == 'garder':
            self.missing.append(f'{i}: renommes.tsv says « garder », but the map carries no number for it')
        elif what == 'créer' and number and number != carried:
            self.link(i, number)  # created by an earlier pass: the map already carries its number
        elif what == 'créer':
            self.create(i, wikidata, dates_of(row))
        else:
            self.missing.append(f'{i}: renommes.tsv says « {what} », which is not a number, créer or garder')

    def found(self, i, row):
        """A territory new on the map, from its line of identifiants.tsv."""
        wikidata = (row.get('wikidata') or '').strip() or None
        cell = (row.get('fiche_cms') or '').strip()
        held = NUMBER.match(cell)
        if held:
            self.link(i, int(held[1]), wikidata)
        elif cell:
            self.missing.append(
                f'{i}: identifiants.tsv says « {cell} » under fiche_cms, which does not begin by « n° 42 »'
            )
        else:
            self.create(i, wikidata, dates_of(row))


def elements(year, maps, ref, done):
    """The elements dated of the year: one a territory whose sheet, or whose suzerain's, is not the starting map's.

    Returns the operations and what the reader must know: an element an earlier pass only found in the base — entered
    by someone else, with its sources — that stands on a sheet since replaced is left as it is and named.
    """
    sheets, before = maps
    ops, notes = [], []
    for i in sorted(sheets, key=lambda i: depth(sheets, i)):
        suzerain = sheets[i].get('suzerain') or None
        wanted = [ref[i], ref[suzerain] if suzerain else None]
        written = done['elements'].get(i)
        above = before[i].get('suzerain') if i in before else None
        if written and written['key'] == wanted:
            continue
        if written and not written['ours']:
            notes.append(
                f'{i}: the element n° {written["id"]}, not written by this script, stands on another sheet: read it'
            )
            continue
        if written:
            ops.append({'op': 'trash', 'collection': 'authority-elements', 'id': written['id']})
        elif i in before and [before[i].get('cmsId'), before[above].get('cmsId') if above else None] == wanted:
            continue
        data = {'territory': wanted[0], 'nature': 'effective', 'date': {'start': {'year': year}}}
        data['answersTo'] = 'suzerain' if suzerain else 'sovereign'
        if suzerain:
            data['suzerain'] = wanted[1]
        ops.append({'op': 'create', 'collection': 'authority-elements', 'ref': f'e-{i}', 'data': data})
    return ops, notes


def plan(year, maps, tables, base, done):
    """The operations that bring the base to the drawn map.

    `maps` holds the registries of the drawn map and of the starting map, by id; `tables` the historian's `found`,
    `renamed` and `names` rows by id; `base` what the CMS holds (`by_wikidata`, `span`: a sheet's first and last
    year); `done` what earlier passes wrote (`sheets`: id → number, `elements`: id → {id, key, ours}).
    Returns the operations, the number and Wikidata id of each territory (`None`: created by these operations), and
    what the reader must know. Raises when a table lacks a line: a sheet is never created from a guess.
    """
    sheets, before = maps
    choice = Choice(year, sheets, tables['names'], base)
    for i in sorted(sheets, key=lambda i: depth(sheets, i)):
        if i in done['sheets']:
            row = tables['found'].get(i) or tables['renamed'].get(i) or {}
            choice.link(i, done['sheets'][i], (row.get('wikidata') or '').strip() or None)
        elif i in tables['renamed']:
            choice.renamed(i, tables['renamed'][i], before.get(i, {}).get('cmsId'))
        elif sheets[i].get('cmsId'):
            choice.link(i, sheets[i]['cmsId'])
        elif i in tables['found']:
            choice.found(i, tables['found'][i])
        else:
            choice.missing.append(f'{i}: new on the map, no line in identifiants.tsv')
    if choice.missing:
        raise ValueError('\n'.join(choice.missing))
    ops, notes = elements(year, maps, choice.ref, done)
    return choice.ops + ops, choice.numbers, choice.notes + notes


def record(done, numbers, lot, result):
    """What a written lot adds to the state of the year: the numbers of the sheets and of the elements it wrote.

    Returns the state, the numbers, and the operations the CMS refused — to read before anything else: a refused
    operation is not recorded, and an element whose bin was refused keeps its line, so that the next plan tries again.
    Raises on the result of a trial (`essai` writes the same file, on a copy), and on a result that is another lot's.
    """
    if result.get('dryRun') is not False:
        raise ValueError('lot.resultat.json is the result of a trial (essai): run « ecrire » first')
    lines = {line['index']: line for line in result['results']}
    ops = lot['operations']
    if sorted(lines) != list(range(len(ops))) or any(lines[k].get('ref') != op.get('ref') for k, op in enumerate(ops)):
        raise ValueError('lot.resultat.json is not the result of this lot.json')
    ids = {line['ref']: line['id'] for line in lines.values() if line.get('ref') and 'id' in line}
    resolve = lambda value: ids.get(value['$ref']) if isinstance(value, dict) else value  # noqa: E731
    refused, kept = [], set()
    for k, op in enumerate(ops):
        line = lines[k]
        name = op.get('ref') or f'{op["op"]} n° {op.get("id")}'
        if 'id' not in line and op['op'] == 'create':
            refused.append(f'{name}: {line.get("reason") or line.get("status")}')
        elif op['op'] == 'trash' and line.get('status') == 'refused':
            refused.append(f'{name}: {line.get("reason") or line.get("status")}')
            kept.add(op['id'])  # still in the base: its territory keeps this line
        elif op['collection'] == 'territories':
            done['sheets'][op['ref'][2:]] = line['id']
            numbers[op['ref'][2:]][0] = line['id']
        elif op['op'] == 'create':
            i = op['ref'][2:]
            if done['elements'].get(i, {}).get('id') in kept:
                continue
            key = [resolve(op['data']['territory']), resolve(op['data'].get('suzerain'))]
            done['elements'][i] = {'id': line['id'], 'key': key, 'ours': line.get('status') == 'created'}
    return done, numbers, refused


def number_map(registry, numbers):
    """The registry with every territory's CMS number and Wikidata id; and the ids left without a number."""
    without = []
    for sheet in registry['territories']:
        number, wikidata = numbers.get(sheet['id'], [None, None])
        if wikidata:
            sheet['wikidata'] = wikidata
        if number:
            sheet['cmsId'] = int(number)
        else:
            without.append(sheet['id'])
    return registry, without


def rows(path, needed=True):
    """A tab-separated table by id; an optional table that is not there is empty."""
    if not needed and not os.path.exists(path):
        return {}
    with open(path, encoding='utf-8', newline='') as f:
        return {row['id']: row for row in csv.DictReader(f, delimiter='\t')}


def read(path, default=None):
    """A JSON file; `default` when it is allowed not to exist yet."""
    if default is not None and not os.path.exists(path):
        return default
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def write(path, value):
    """A JSON file, written whole."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(value, f, ensure_ascii=False, indent=0)


def by_id(folder):
    """A map's registry, its sheets by id."""
    return {sheet['id']: sheet for sheet in read(f'{folder}/registry.json')['territories']}


def main(argv):
    """The command line; returns the exit code."""
    if len(argv) != {'plan': 5, 'record': 3, 'numbers': 4}.get(argv[1] if len(argv) > 1 else None):
        print(__doc__, file=sys.stderr)
        return 2
    year = int(argv[2])
    work = f'{WORK}/{year}'
    state = lambda: read(f'{work}/cms/etat.json', {'sheets': {}, 'elements': {}})  # noqa: E731
    if argv[1] == 'plan':
        tables = {
            'found': rows(f'{work}/validation/identifiants.tsv'),
            'renamed': rows(f'{work}/validation/renommes.tsv', needed=False),
            'names': rows(f'{work}/validation/noms.tsv'),
        }
        base = sqlite3.connect(f'file:{CMS_DB}?mode=ro', uri=True)
        held = {
            'by_wikidata': dict(
                base.execute('select wikidata, id from territories where wikidata is not null and deleted_at is null')
            ),
            'span': {
                r[0]: r[1:]
                for r in base.execute(
                    'select id, exists_from_year, exists_to_year from territories where deleted_at is null'
                )
            },
        }
        try:
            ops, numbers, notes = plan(year, (by_id(argv[4]), by_id(f'{work}/avant-{argv[3]}')), tables, held, state())
        except ValueError as fault:
            print(fault, file=sys.stderr)
            return 1
        write(f'{work}/cms/lot.json', {'operations': ops})
        write(f'{work}/cms/numeros.json', numbers)
        print(len(ops), 'operations in', f'{work}/cms/lot.json')
        print('\n'.join(notes))
        return 0
    if argv[1] == 'record':
        files = [read(f'{work}/cms/{name}.json') for name in ('numeros', 'lot', 'lot.resultat')]
        try:
            done, numbers, refused = record(state(), *files)
        except ValueError as fault:
            print(fault, file=sys.stderr)
            return 1
        write(f'{work}/cms/etat.json', done)
        write(f'{work}/cms/numeros.json', numbers)
        print(len(done['sheets']), 'sheets and', len(done['elements']), 'elements written for', year)
        print('\n'.join(['REFUSED BY THE CMS, to read first:', *refused]) if refused else 'nothing refused')
        return 1 if refused else 0
    registry, without = number_map(read(f'{argv[3]}/registry.json'), read(f'{work}/cms/numeros.json'))
    with open(f'{argv[3]}/registry.json', 'w', encoding='utf-8') as f:
        json.dump(registry, f, ensure_ascii=False)
    print(len(registry['territories']), 'sheets, without a number:', without)
    return 1 if without else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
