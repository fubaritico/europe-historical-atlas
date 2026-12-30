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
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '_lib'))
import count_maps  # noqa: E402
from places import ARCHIVE, REPO  # noqa: E402

WORK = f'{ARCHIVE}/workspaces/draw-from-plate'
REGIONS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'synthesis-regions.json')
# A gate that sends the pass back may do so this many times; then the pass goes on, and says what it gave up on.
MAX_ROUNDS = 2
YEAR_BOXES = ('dessiner', 'controler', 'dates', 'valider', 'sortir')
AGENT_TOOLS = 'Read,Write,Edit,Bash,Glob,Grep'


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


def agent(prompt, log):
    """Run a Claude agent to its end, nobody at the keyboard; its last message goes to the log.

    Returns its exit code. The prompt is ours and the command is the `claude` of the PATH n8n was started with.
    """
    with open(log, 'w', encoding='utf-8') as out:
        done = subprocess.run(  # noqa: S603
            ['claude', '-p', prompt, '--allowedTools', AGENT_TOOLS],  # noqa: S607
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
    code = agent(prompt, f'{folder(state["year"])}/chercher-{state["rounds"]["chercher"]}.log')
    return {'ok': code == 0, 'searched': missing, 'round': state['rounds']['chercher']}


def synthese(state, _):
    """Box 5: one agent a region reads the maps and writes the changes from the starting map; done regions are kept."""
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
