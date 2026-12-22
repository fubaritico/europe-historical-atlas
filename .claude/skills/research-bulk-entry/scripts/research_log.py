"""The research journal the dev follows in his terminal (the dev, 2026-11-23: "I want logs — I am checking, I found
this, I do that, the date"). One line per thing done, in French, dated to the second, printed and appended to the
day's file, /Volumes/Acer/atlas-historien/workspaces/bulk-entry/research-log/<YYYY-MM-DD>.log — one file a day since 2026-11-24, never emptied;
the single journal before it is filed as research-log/ancien/journal.log. He follows it with:  pnpm research-log

  python3 -I research_log.py say "<what I am doing or what I found>"
  python3 -I research_log.py attempt '<one attempt as JSON — the fields are region_gate.py's>'

**Every line names its writer** (the dev, 2026-11-24: several teams write at once): `[<ATLAS_WHO>]` after the date,
from the environment — `ATLAS_WHO="CARTO-505 · r39-maghreb" python3 -I research_log.py say "…"`; unset, `[historien]`.
Every script of this skill that writes the journal does the same. **A flow keeps the day it started**: `ATLAS_DAY`
(YYYY-MM-DD) chooses the file, so a flow begun on the 24th writes the 24th's file past midnight; unset, today's.
**In colour**: `python3 -I research_log.py follow` (`pnpm research-log`) follows the journal like `tail -f` from its
last 40 lines, `follow all` (`pnpm research-log:all`) from its first line, each team (its story key) in
its own colour — blue, orange, green… — the historian's own lines plain; the file itself stays plain text.

`attempt` is the only way an attempt is recorded: it appends the line to registre/attempts.jsonl (its date added) and
says it in the journal, so nothing is tried without being shown. A script of this skill that reads or fetches copies
`say` (python3 -I cannot import a neighbour) and calls it before and after each source.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import datetime
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[4]
JOURNAL = pathlib.Path((f'{ARCHIVE}/workspaces/bulk-entry/research-log/%s.log' % (__import__('os').environ.get('ATLAS_DAY') or __import__('datetime').date.today().isoformat())))
ATTEMPTS = pathlib.Path(f'{ARCHIVE}/workspaces/bulk-entry/registre/attempts.jsonl')
WORDS = {'found': 'TROUVÉ', 'nothing': 'RIEN', 'refused': 'REFUSÉ', 'not available': 'INACCESSIBLE',
         'not relevant': 'HORS SUJET'}
NEEDED = ('year', 'region', 'kind', 'where', 'words', 'result')
# The kinds region_gate.py reads (its CHANNELS, WORKS and 'library'), copied, never imported (a neighbour that writes
# files is never imported: research-bulk-entry, « Gotchas »). Refused at the writing since 2026-11-27: two lines a gate refuses
# blocked every team's entry that night, and the register is the dev's to repair, never an agent's.
KINDS = {'oracle', 'wikipedia-bibliography', 'jstor', 'gallica', 'bnf', 'archive-org',
         'atlas-on-disk', 'book-index', 'book-passage', 'library'}
WORKS = {'atlas-on-disk', 'book-index', 'book-passage'}


def say(message):
    """Print one dated line and append it to the journal; stop when the archive's disk is absent."""
    if not JOURNAL.parent.is_dir():
        sys.exit('DISQUE ABSENT — %s introuvable : branche le disque Acer, la recherche reprend ensuite.' % JOURNAL.parent)
    line = '%s  [%s]  %s' % (datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'), __import__('os').environ.get('ATLAS_WHO', 'historien'), message)
    print(line, flush=True)
    with JOURNAL.open('a', encoding='utf-8') as out:
        out.write(line + '\n')


def attempt(raw):
    """Record one attempt in the register and say it in the journal."""
    row = json.loads(raw)
    lacking = [k for k in NEEDED if row.get(k) in (None, '')]
    if row.get('result') not in WORDS:
        lacking.append('result (one of: %s)' % ', '.join(WORDS))
    if row.get('kind') not in KINDS:
        lacking.append('kind (one of: %s)' % ', '.join(sorted(KINDS)))
    if row.get('result') == 'not relevant' and row.get('kind') not in WORKS:
        lacking.append('« not relevant » only for a single work (%s); a channel searched in vain is « nothing »'
                       % ', '.join(sorted(WORKS)))
    if row.get('result') == 'not relevant' and not str(row.get('reason') or '').strip():
        lacking.append('reason')
    if lacking:
        sys.exit('attempt refused, missing: ' + ', '.join(lacking))
    row = {'date': datetime.date.today().isoformat(), **row}
    with ATTEMPTS.open('a', encoding='utf-8') as out:
        out.write(json.dumps(row, ensure_ascii=False) + '\n')
    say('[%s %s] %s — %s — cherché « %s »%s → %s%s' % (
        row['region'], row['year'], row['kind'], row['where'], row['words'],
        ' pour ' + row['place'] if row.get('place') else '', WORDS[row['result']],
        ' : ' + str(row.get('reason') or row.get('note')) if row.get('reason') or row.get('note') else ''))


COLOURS = ('\033[34m', '\033[33m', '\033[32m', '\033[35m', '\033[36m', '\033[31m')  # blue, orange, green, …
RESET = '\033[0m'


def follow(lines=40):
    """Follow the journal like `tail -f`, each team in its colour (its story key picks it); the files stay plain.
    The journal is one file a day, and a flow keeps the file of the day it started (ATLAS_DAY), even past midnight:
    so every day's file is watched, and a line is printed from whichever file grows."""
    import time
    seen = {}

    def paint(line):
        """Colour one journal line by its team (the name between '[' and ' · '); the historian's own lines stay plain."""
        start, end = line.find('  ['), line.find(']  ')
        if start < 0 or end < 0:
            return line
        team = line[start + 3:end].split(' · ')[0]
        if team == 'historien':
            return line
        colour = seen.setdefault(team, COLOURS[len(seen) % len(COLOURS)])
        return colour + line + RESET

    folder = JOURNAL.parent
    today = folder / ('%s.log' % datetime.date.today().isoformat())
    today.touch()
    with today.open(encoding='utf-8') as journal:
        for line in journal.readlines()[-lines:] if lines else journal.readlines():
            print(paint(line.rstrip('\n')), flush=True)
    sizes = {day: day.stat().st_size for day in folder.glob('[0-9]*.log')}
    while True:
        for day in sorted(folder.glob('[0-9]*.log')):
            size = day.stat().st_size
            if size > sizes.get(day, 0):
                with day.open(encoding='utf-8') as journal:
                    journal.seek(sizes.get(day, 0))
                    for line in journal.read().splitlines():
                        print(paint(line), flush=True)
                sizes[day] = size
        time.sleep(0.5)


if sys.argv[1:2] == ['follow'] and len(sys.argv) <= 3:
    follow(None if sys.argv[2:] == ['all'] else 40)
    sys.exit(0)
if len(sys.argv) != 3 or sys.argv[1] not in ('say', 'attempt'):
    sys.exit(__doc__)
(say if sys.argv[1] == 'say' else attempt)(sys.argv[2])
