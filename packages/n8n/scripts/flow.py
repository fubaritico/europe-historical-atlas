"""The boxes of the map flowchart (`files/plans/cartographer/maps-by-transition.md`), one command a box, called by n8n.

  <the disk>/outils/py flow.py <box> <year> [<starting year>]

A box prints one JSON object — `{"box", "year", "ok", …}` — and always exits 0, so that the flowchart's gates route on
`ok` instead of stopping on a failed command; only a wrong call exits 2. The state of a pass is kept in the year's own
folder, `workspaces/draw-from-plate/<year>/organigramme/etat.json`: a pass interrupted is resumed, never restarted.

The boxes that are the same for every year live here (`entree`, `compter`, `chercher`, `synthese`). The others
(`dessiner`, `controler`, `dates`, `valider`, `sortir`) run the year's own script, `organigramme/<box>.sh`: the scripts
that draw a map are that map's, kept with it on the disk.
"""

import csv
import json
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(
    0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '.claude', 'skills', '_lib')
)
import count_maps  # noqa: E402
from places import ARCHIVE, REPO  # noqa: E402

WORK = f'{ARCHIVE}/workspaces/draw-from-plate'
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
YEARS = f'{REPO}/packages/atlas/public/years'
REGIONS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'synthesis-regions.json')
# A gate that sends the pass back may do so this many times; then the pass goes on, and says what it gave up on.
MAX_ROUNDS = 2
YEAR_BOXES = ('dessiner', 'controler', 'dates', 'valider', 'sortir')
AGENT_TOOLS = 'Read,Write,Edit,Bash,Glob,Grep'
# The box that searches maps also needs the web: named here, since a box reads no permission from the local settings.
SEARCH_TOOLS = AGENT_TOOLS + ',WebSearch,WebFetch'
# The session agent of a box: its own, so that the project's default agent and its first prompt do not run.
AGENT_NAME = 'map-flowchart-box'
AGENT_ROLE = (
    'You run one box of the flowchart that builds a map of a historical atlas, nobody at the keyboard. Do the work '
    'your prompt gives, only that, and end with the result it asks for. Do not start a work session, do not read the '
    'task board, do not message other sessions.'
)


def folder(year):
    """The pass's folder of a year, made when missing."""
    path = f'{WORK}/{year}/organigramme'
    os.makedirs(path, exist_ok=True)
    return path


def load(year):
    """The state of the year's pass, empty before its first box."""
    path = folder(year) + '/etat.json'
    if not os.path.exists(path):
        return {'year': year, 'rounds': {}, 'boxes': {}}
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save(state):
    """Write the state back."""
    with open(folder(state['year']) + '/etat.json', 'w', encoding='utf-8') as f:
        json.dump(state, f, ensure_ascii=False, indent=1)


def another_round(state, gate):
    """Count one more round of a gate; False once it has used its rounds."""
    used = state['rounds'].get(gate, 0)
    if used >= MAX_ROUNDS:
        return False
    state['rounds'][gate] = used + 1
    return True


def agent_command(prompt, tools=AGENT_TOOLS):
    """The command that runs one agent of the flowchart, allowed the tools named and no other.

    Two things opened every box with a whole `/start-session` before its work (seen in the logs of the pass of 1000,
    2026-12-30), and each needs its own remedy — both tried, one without the other still starts a session:

    - the project's default agent, `coder`, whose `initialPrompt` is `/start-session coder`: the box runs under an agent
      of its own, declared in the command;
    - a `SessionStart` hook of the dev's local settings (`.claude/settings.local.json`) that gives `/start-session` as
      the first message: the box reads the user's and the project's settings only, whose hooks (the guards) still run.
    """
    worker = {AGENT_NAME: {'description': 'One box of the map flowchart.', 'prompt': AGENT_ROLE}}
    session = ['--agents', json.dumps(worker), '--agent', AGENT_NAME, '--setting-sources', 'user,project']
    return ['claude', '-p', prompt, *session, '--allowedTools', tools]


def agent(prompt, log, tools=AGENT_TOOLS):
    """Run a Claude agent to its end, nobody at the keyboard; its last message goes to the log.

    Returns its exit code. The prompt is ours and the command is the `claude` of the PATH n8n was started with.
    """
    with open(log, 'w', encoding='utf-8') as out:
        done = subprocess.run(  # noqa: S603
            agent_command(prompt, tools),
            cwd=REPO,
            stdin=subprocess.DEVNULL,
            stdout=out,
            stderr=subprocess.STDOUT,
            check=False,
        )
    return done.returncode


def entree(state, start):
    """Box 1: the year and the map it is declined from."""
    if start is None and 'from' not in state:
        return {'ok': False, 'why': 'the starting year is missing: flow.py entree <year> <starting year>'}
    state['from'] = int(start) if start is not None else state['from']
    return {'ok': True, 'from': state['from']}


def compter(state, _):
    """Boxes 2 and 3: count the maps, and the gate « enough maps? »."""
    with open(count_maps.REGISTER, encoding='utf-8', newline='') as f:
        result = count_maps.count(list(csv.DictReader(f, delimiter='\t')), state['year'])
    del result['files']
    given_up = state.get('given_up', [])
    result['ok'] = result['enough'] or all(region in given_up for region in result['missing'])
    return result


def chercher(state, _):
    """Box 4: an agent searches the maps the gate misses; after its rounds, the regions left keep the general map."""
    missing = state['boxes'].get('compter', {}).get('missing', [])
    if not another_round(state, 'chercher'):
        state['given_up'] = missing
        return {'ok': True, 'given_up': missing}
    prompt = (
        f'Use the skill research-archive-map-sources. The cartothèque lacks maps of the year {state["year"]} for these '
        f'zones: {", ".join(missing)}. Find maps that show them about that year (Commons first, then the web), file '
        'each one in the cartothèque with its sheet, and register it. Change nothing else. End with one line a map '
        'filed.'
    )
    code = agent(prompt, f'{folder(state["year"])}/chercher-{state["rounds"]["chercher"]}.log', SEARCH_TOOLS)
    return {'ok': code == 0, 'searched': missing, 'round': state['rounds']['chercher']}


def tree_of(sheets, drawn):
    """The territories of a map as an indented tree, `id | name | rank | status`, each under its suzerain; the smallest
    ones (counties) on one line under their division."""
    under = {}
    for sheet in sheets:
        under.setdefault(sheet.get('suzerain'), []).append(sheet)
    lines = []

    def write(sheet, depth):
        parts = [sheet['id'], sheet['name'], sheet['rank']] + ([sheet['status']] if sheet.get('status') else [])
        lines.append('  ' * depth + ' | '.join(parts) + ('' if sheet['id'] in drawn else ' | (no shape)'))
        below = under.get(sheet['id'], [])
        counties = [vassal['id'] for vassal in below if vassal['rank'] == 'county']
        if counties:
            lines.append('  ' * (depth + 1) + 'counties: ' + ', '.join(counties))
        for vassal in below:
            if vassal['rank'] != 'county':
                write(vassal, depth + 1)

    for sheet in under.get(None, []):
        write(sheet, 0)
    return lines


def maps_of(rows, year):
    """The maps that show a year, by zone, the nearest date first: `dates | level | size | author | title | path`."""
    lines = []
    for zone in (count_maps.GENERAL, *count_maps.REGIONS):
        found = [row for row in rows if row.get('zone') == zone and count_maps.shows(row, year, 30)]
        found.sort(
            key=lambda row: abs((int(row['debut']) + int(row['fin'])) / 2 - year)
            + (int(row['fin']) - int(row['debut'])) / 4
        )
        lines.append(f'## {zone}')
        for row in found:
            size = f'{row.get("largeur", "?")}x{row.get("hauteur", "?")}'
            cells = [f'{row["debut"]}-{row["fin"]}', row.get('niveau', ''), size, (row.get('auteur') or '')[:30]]
            lines.append(' | '.join([*cells, (row.get('titre') or '')[:90], 'cartes/' + row['fichier']]))
    return lines


def prepare(state):
    """What the agents of the synthesis read, made once: the starting map, its tree, the list of maps, the brief."""
    year, start = state['year'], state['from']
    work = f'{WORK}/{year}'
    out, before = f'{work}/synthese', f'{work}/avant-{start}'
    if os.path.exists(f'{out}/CONSIGNE.md'):
        return  # prepared at an earlier pass: the agents of every region read the same brief and the same map
    os.makedirs(out, exist_ok=True)
    if not os.path.exists(before):
        shutil.copytree(f'{YEARS}/{start}', before)
    existing = ''
    if os.path.exists(f'{YEARS}/{year}/territories.json') and not os.path.exists(f'{work}/actuelle-{year}'):
        shutil.copytree(f'{YEARS}/{year}', f'{work}/actuelle-{year}')
    if os.path.exists(f'{work}/actuelle-{year}'):
        existing = (
            f'- `{work}/actuelle-{year}/` — **a map of {year} that already exists**, in the same format, coarser '
            'than the starting map (few territories, no divisions). Where the maps you look at confirm one of its '
            'outlines, take the ring of your `CUT` or `NEW` from its points rather than placing it by hand, and say '
            'so.\n'
        )
    with open(f'{before}/registry.json', encoding='utf-8') as f:
        sheets = json.load(f)['territories']
    with open(f'{before}/territories.json', encoding='utf-8') as f:
        drawn = {claim['territory'] for claim in json.load(f)['claims']}
    with open(f'{work}/arbre-de-{start}.txt', 'w', encoding='utf-8') as f:
        f.write('\n'.join(tree_of(sheets, drawn)) + '\n')
    with open(count_maps.REGISTER, encoding='utf-8', newline='') as f:
        rows = [row for row in csv.DictReader(f, delimiter='\t') if row['fichier'].startswith('cartotheque/')]
    with open(f'{work}/cartes-de-{year}.md', 'w', encoding='utf-8') as f:
        f.write('\n'.join(maps_of(rows, year)) + '\n')
    with open(f'{ASSETS}/synthesis-brief.md', encoding='utf-8') as f:
        brief = f.read()
    places = {'{work}': work, '{disk}': ARCHIVE, '{year}': str(year), '{from}': str(start), '{existing}': existing}
    for mark, value in places.items():
        brief = brief.replace(mark, value)
    with open(f'{out}/CONSIGNE.md', 'w', encoding='utf-8') as f:
        f.write(brief)


def synthese(state, _):
    """Box 5: one agent a region reads the maps and writes the changes from the starting map; done regions are kept."""
    prepare(state)
    with open(REGIONS_FILE, encoding='utf-8') as f:
        regions = json.load(f)
    year, out = state['year'], f'{WORK}/{state["year"]}/synthese'
    written, failed = [], []
    for name, brief in regions.items():
        if os.path.exists(f'{out}/{name}.md'):
            continue
        prompt = (
            f'You are one of the agents making the synthesis of historical maps of the year {year} for a historical '
            f'atlas of Europe. First read your brief whole and follow it to the letter: {out}/CONSIGNE.md\n\n'
            f'Your region, file name `{name}`: {brief}\n\nDo not write anything outside your synthesis file and your '
            'TMP folder.'
        )
        agent(prompt, f'{folder(year)}/synthese-{name}.log')
        (written if os.path.exists(f'{out}/{name}.md') else failed).append(name)
    return {'ok': not failed, 'written': written, 'failed': failed}


def year_box(box):
    """A box whose script is the year's own: `organigramme/<box>.sh`, its last line of output kept as the detail."""

    def run(state, _):
        script = f'{folder(state["year"])}/{box}.sh'
        if not os.path.exists(script):
            return {'ok': False, 'why': f'no script for this box yet: {script}'}
        # The script is the year's own, written by us in its pass's folder.
        done = subprocess.run(['/bin/bash', script], cwd=REPO, capture_output=True, text=True, check=False)  # noqa: S603
        lines = (done.stdout + done.stderr).strip().splitlines()
        result = {'ok': done.returncode == 0, 'last': lines[-1] if lines else ''}
        if not result['ok'] and box in ('controler', 'valider'):
            # A gate that fails sends the pass back to the drawing, its rounds counted.
            result['again'] = another_round(state, box)
        return result

    return run


BOXES = {
    'entree': entree,
    'compter': compter,
    'chercher': chercher,
    'synthese': synthese,
    **{box: year_box(box) for box in YEAR_BOXES},
}


def main(argv):
    box, year = (argv[1:3] + ['', ''])[:2]
    if box not in BOXES or not year.lstrip('-').isdigit():
        print(__doc__, file=sys.stderr)
        return 2
    state = load(int(year))
    result = {'box': box, 'year': int(year), **BOXES[box](state, next(iter(argv[3:]), None))}
    state['boxes'][box] = result
    save(state)
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
