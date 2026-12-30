"""Box 6 of the map flowchart, first half: turn the regions' synthesis files into what the drawing tool reads.

  <the disk>/outils/py apply_synthesis.py actions <synthesis folder> <starting map folder> <drawing folder>
      reads every `<region>.md`'s « Actions », writes `<drawing folder>/trace.txt` (CUT, NEW, BLOB) and `fiches.json`
      (the sheets that change, the new ones); exit 3 and the list of faults when an action cannot be applied.
  <the disk>/outils/py apply_synthesis.py finish <drawn map folder> <starting map folder> <drawing folder> <year>
      after the drawing: adds the sheets without ground (a kingdom made of divisions), drops those nobody answers to
      any more, and refuses a suzerain that does not exist.

The grammar of the actions is the brief's, `synthese/CONSIGNE.md`.
"""

import json
import os
import re
import sys

# A ring that covers the whole frame: REMOVE gives all the ground of a territory to another.
EVERYWHERE = '-45,5 75,5 75,80 -45,80'
SHEET_FIELDS = {'name', 'rank', 'status', 'wikidata', 'suzerain', 'colour'}
POINT = re.compile(r'^-?\d+(\.\d+)?,-?\d+(\.\d+)?$')


def actions_of(text):
    """The lines of a synthesis file's « Actions » section, comments and blanks left out."""
    inside, lines = False, []
    for raw in text.splitlines():
        line = raw.strip()
        if line.startswith('## '):
            inside = line == '## Actions'
        elif inside and line and not line.startswith(('#', '```')):
            lines.append(line)
    return lines


def fields_of(text):
    """`name=… ; rank=…` as a dict; `none` is no value, except for a colour, where it means « its name alone »."""
    sheet = {}
    for part in text.split(';'):
        key, _, value = part.strip().partition('=')
        key, value = key.strip(), value.strip()
        if key not in SHEET_FIELDS or not value:
            raise ValueError(f'unknown or empty field « {part.strip()} »')
        sheet[key] = value if key == 'colour' or value != 'none' else None
    return sheet


def ring_fault(ring, least):
    """What is wrong with a ring's points, or nothing."""
    points = [part for part in ring.split() if part not in ('R', 'M')]
    bad = [part for part in points if not POINT.match(part)]
    if bad:
        return f'not a lon,lat point: {bad[0]}'
    return None if len(points) >= least else f'{len(points)} point(s), at least {least} needed'


class Pass:
    """What the actions build, action after action: the trace, the sheets that change, the new sheets."""

    def __init__(self, known):
        self.known, self.trace, self.sheets, self.new = known, [], {}, {}

    def exists(self, name):
        return name in self.known or name in self.new

    def sheet(self, name):
        """The sheet an action writes in: the new one, or the changes of one of the starting map."""
        return self.new[name] if name in self.new else self.sheets.setdefault(name, {})


def need(condition, why):
    if not condition:
        raise ValueError(why)


def suzerain(run, rest):
    name, _, target = (part.strip() for part in rest.partition('->'))
    need(run.exists(name) and (target == 'none' or run.exists(target)), 'a territory it names does not exist')
    run.sheet(name)['suzerain'] = None if target == 'none' else target


def sheet_fields(run, rest):
    """The id and the fields of a SHEET or a NEWSHEET, a colour « like:<id> » replaced by that territory's."""
    name, _, body = (part.strip() for part in rest.partition(' : '))
    sheet = fields_of(body)
    like = sheet.get('colour') or ''
    if like.startswith('like:'):
        need(like[5:] in run.known, f'the colour is taken from « {like[5:]} », which does not exist')
        sheet['colour'] = run.known[like[5:]].get('colour')
    return name, sheet


def change_sheet(run, rest):
    name, sheet = sheet_fields(run, rest)
    need(run.exists(name), 'the territory does not exist')
    run.sheet(name).update(sheet)


def new_sheet(run, rest):
    name, sheet = sheet_fields(run, rest)
    free = not run.exists(name) and re.match(r'^[a-z0-9]+(-[a-z0-9]+)*$', name)
    need(free, 'the id is taken, or is not lower-case ASCII with hyphens')
    need('name' in sheet and 'rank' in sheet, 'a new sheet needs a name and a rank')
    run.new[name] = {'status': None, 'suzerain': None, 'wikidata': None, 'colour': None, **sheet}


def remove(run, rest):
    name, _, target = (part.strip() for part in rest.partition('->'))
    need(name in run.known and (target == '-' or run.exists(target)), 'a territory it names does not exist')
    run.trace.append(f'CUT {name}>{target} : {EVERYWHERE}')


def cut(run, rest):
    pair, _, ring = (part.strip() for part in rest.partition(' : '))
    source, _, target = pair.partition('>')
    named = (source == '*' or run.exists(source)) and (target == '-' or run.exists(target))
    need(named, 'a territory it names does not exist')
    need(not ring_fault(ring, 3), ring_fault(ring, 3))
    run.trace.append(f'CUT {source}>{target} : {ring}')


def lay(verb, least):
    """NEW and BLOB: a shape laid for a territory that has its sheet."""

    def action(run, rest):
        head, _, ring = (part.strip() for part in rest.partition(' : '))
        need(run.exists(head.split()[0]), 'the territory has no sheet: NEWSHEET comes first')
        need(verb == 'NEW' or re.match(r'^\S+ \d+(\.\d+)?$', head), 'a BLOB is « BLOB id km : points »')
        need(not ring_fault(ring, least), ring_fault(ring, least))
        run.trace.append(f'{verb} {head} : {ring}')

    return action


VERBS = {
    'SUZERAIN': suzerain,
    'SHEET': change_sheet,
    'NEWSHEET': new_sheet,
    'REMOVE': remove,
    'CUT': cut,
    'NEW': lay('NEW', 3),
    'BLOB': lay('BLOB', 1),
}


def apply(regions, known):
    """Apply the regions' actions in order. `known` maps the starting map's ids to their sheets.

    Returns the trace's lines, the sheets that change, the new sheets and the faults.
    """
    run, faults = Pass(known), []
    for region, lines in regions:
        run.trace.append(f'# === {region}')
        for line in lines:
            verb, _, rest = line.partition(' ')
            try:
                need(verb in VERBS, 'unknown action')
                VERBS[verb](run, rest)
            except ValueError as error:
                faults.append(f'{region}: {line[:90]} — {error}')
    return run.trace, run.sheets, run.new, faults


def finish(drawn, source, sheets, new, year):
    """The registry of the drawn map, completed. Returns it with the faults found."""
    by_id = {sheet['id']: sheet for sheet in drawn}
    carried = {sheet['id']: sheet for sheet in source}
    for name, sheet in new.items():
        by_id.setdefault(name, {'id': name, 'existsFrom': None, 'existsTo': None, **sheet})
    # A sheet without ground is kept as long as somebody answers to it, each with the changes the synthesis gave it.
    wanted = True
    while wanted:
        wanted = {
            sheet['suzerain']
            for sheet in by_id.values()
            if sheet.get('suzerain') and sheet['suzerain'] not in by_id and sheet['suzerain'] in carried
        }
        for name in wanted:
            by_id[name] = {**carried[name], **sheets.get(name, {})}
    ruled = {sheet.get('suzerain') for sheet in by_id.values()}
    ground = {sheet['id'] for sheet in drawn}
    kept = [sheet for sheet in by_id.values() if sheet['id'] in ground or sheet['id'] in ruled]
    names = {sheet['id'] for sheet in kept}
    faults = [
        f'{sheet["id"]} answers to « {sheet["suzerain"]} », which is not on the map'
        for sheet in kept
        if sheet.get('suzerain') and sheet['suzerain'] not in names
    ]
    faults += [f'{name} has a sheet and no ground, and nobody answers to it' for name in new if name not in names]
    return {'version': 1, 'year': year, 'territories': kept}, faults


def in_order(names):
    """The synthesis files in the order of the regions' list — a region may name what one before it created — then
    the others by name (a file of joins written last, `zz-….md`)."""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'synthesis-regions.json')) as f:
        first = [f'{region}.md' for region in json.load(f)]
    return [name for name in first if name in names] + sorted(name for name in names if name not in first)


def read(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def main(argv):
    if len(argv) == 5 and argv[1] == 'actions':  # noqa: PLR2004
        folder, source, out = argv[2:5]
        regions = []
        for name in in_order(os.listdir(folder)):
            if name.endswith('.md') and name != 'CONSIGNE.md' and not name.startswith('._'):
                with open(os.path.join(folder, name), encoding='utf-8') as f:
                    regions.append((name[:-3], actions_of(f.read())))
        known = {sheet['id']: sheet for sheet in read(source + '/registry.json')['territories']}
        trace, sheets, new, faults = apply(regions, known)
        with open(out + '/trace.txt', 'w', encoding='utf-8') as f:
            f.write('# Generated by apply_synthesis.py from the synthesis files: change those, never this.\n')
            f.write('\n'.join(trace) + '\n')
        with open(out + '/fiches.json', 'w', encoding='utf-8') as f:
            json.dump({'sheets': sheets, 'new': new}, f, ensure_ascii=False, indent=1)
        counted = f'{sum(len(lines) for _, lines in regions)} actions, {len(sheets)} sheets changed, {len(new)} new'
    elif len(argv) == 6 and argv[1] == 'finish':  # noqa: PLR2004
        drawn, source, out, year = argv[2:6]
        fiches = read(out + '/fiches.json')
        registry, faults = finish(
            read(drawn + '/registry.json')['territories'],
            read(source + '/registry.json')['territories'],
            fiches['sheets'],
            fiches['new'],
            int(year),
        )
        with open(drawn + '/registry.json', 'w', encoding='utf-8') as f:
            json.dump(registry, f, ensure_ascii=False)
        counted = f'{len(registry["territories"])} sheets'
    else:
        print(__doc__, file=sys.stderr)
        return 2
    for fault in faults:
        print('FAULT', fault)
    print(f'{counted}, {len(faults)} fault(s)')
    return 3 if faults else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
