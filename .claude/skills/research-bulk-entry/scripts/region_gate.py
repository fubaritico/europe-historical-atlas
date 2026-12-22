"""The gate of a region: no place of a region is entered with a holder before its books were read.

Reads the attempts register (/Volumes/Acer/atlas-historien/workspaces/bulk-entry/registre/attempts.jsonl) and the region's note
(/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/note-de-region.md), and refuses (exit 1) while one of these is missing:
  1. the region's note, with its sections « Index references » and « Attempts »;
  2. one attempt per atlas on disk (/Volumes/Acer/atlas-historien/atlas et livres/atlases/PDFs/*.pdf) for this region —
     `found`, `nothing` or `not relevant`, each one opened or ruled out by its title, never skipped;
  3. at least one attempt in each compulsory channel (the dev, 2026-11-23): `wikipedia-bibliography` (the works the
     region's pages cite, listed), `jstor`, `gallica`, `bnf`, `archive-org` — a library is never « not relevant »;
  4. at least one work read whose result is `found` and whose kind is `book-passage` or `atlas-on-disk`;
  5. the oracle's index newer than every book filed in the archive (no book left out of `index build`);
  6. `<year>/evidents.md`, what I know of the year written from memory (the dev, 2026-12-09).
It prints the count of attempts by kind and by result: the dev judges whether it is enough.

An attempt is one JSON line:
  {"date": "2026-11-23", "year": 1100, "region": "anatolia", "place": "Ankara or null", "hypothesis": "Danishmendids",
   "kind": "wikipedia-bibliography | jstor | gallica | bnf | archive-org | library | atlas-on-disk | book-index | book-passage",
   "where": "the file, the library or the work (title, index entry, pages)", "words": "what was searched",
   "result": "found | nothing | refused | not available | not relevant",
   "reason": "compulsory with « not relevant »: the region or the period the work's title, contents or index rule out"}

Usage: python3 -I region_gate.py <year> <zone>   — the zone as the archive names it (anatolie)
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import collections
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[4]
YEAR, REGION = int(sys.argv[1]), sys.argv[2]
NOTE = pathlib.Path(ARCHIVE) / 'workspaces/find-sources' / str(YEAR) / REGION / 'resultats/note-de-region.md'  # the zone's note, on the archive
ATTEMPTS = pathlib.Path(f'{ARCHIVE}/workspaces/bulk-entry/registre/attempts.jsonl')
ATLASES = pathlib.Path(f'{ARCHIVE}/atlas et livres/atlases/PDFs')
# The channels the dev made compulsory on 2026-11-23: none is skipped, a search there may only come back empty.
# The oracle (the index of the books already filed) joined them on 2026-11-25: « it becomes one more source ».
CHANNELS = ('oracle', 'wikipedia-bibliography', 'jstor', 'gallica', 'bnf', 'archive-org')
# Only a single work can be ruled out as not relevant — never a library — and its reason is written.
WORKS = {'atlas-on-disk', 'book-index', 'book-passage'}
KINDS = set(CHANNELS) | WORKS | {'library'}
RESULTS = {'found', 'nothing', 'refused', 'not available', 'not relevant'}

missing = []
rows = []
if ATTEMPTS.exists():
    for n, line in enumerate(ATTEMPTS.read_text(encoding='utf-8').splitlines(), 1):
        if not line.strip():
            continue
        row = json.loads(line)
        if row.get('kind') not in KINDS or row.get('result') not in RESULTS:
            missing.append('attempts.jsonl line %d: unknown kind or result' % n)
            continue
        if row['result'] == 'not relevant' and (row['kind'] not in WORKS or not str(row.get('reason') or '').strip()):
            missing.append('attempts.jsonl line %d: « not relevant » is for a single work, with its reason' % n)
            continue
        if row.get('region') == REGION and row.get('year') == YEAR:
            rows.append(row)

if not NOTE.exists():
    missing.append('the note %s does not exist' % NOTE)
else:
    text = NOTE.read_text(encoding='utf-8')
    for section in ('Index references', 'Attempts'):
        if ('## ' + section) not in text:
            missing.append('the note has no section « %s »' % section)

tried = {r['where'] for r in rows if r['kind'] == 'atlas-on-disk'}
for pdf in sorted(p.name for p in ATLASES.iterdir()
                  if p.suffix.lower() in ('.pdf', '.djvu') and not p.name.startswith('._')):  # macOS's ._ shadows
    if not any(pdf in where for where in tried):
        missing.append('atlas on disk not tried: %s' % pdf)

for channel in CHANNELS:
    if not any(r['kind'] == channel for r in rows):
        missing.append('compulsory channel not searched: %s' % channel)
    # Behind the dev's accounts: a connection that failed is a stop (CONNEXION IMPOSSIBLE), never an attempt.
    elif channel in ('bnf', 'jstor') and not any(
            r['kind'] == channel and r['result'] in ('found', 'nothing') for r in rows):
        missing.append('CONNEXION IMPOSSIBLE — %s was never really searched (no « found » or « nothing »)' % channel)
if not any(r['kind'] in ('book-passage', 'atlas-on-disk') and r['result'] == 'found' for r in rows):
    missing.append('no work read: no attempt « book-passage » or « atlas-on-disk » with the result « found »')

# 5. Every book filed is in the oracle's index (the dev, 2026-12-05: 428 books of 1300 filed after the last
# `index build` of 27/11, never indexed — written in /research-find-sources, never a step, so never done). Read as `index build`
# reads it: the table `works` (folder, size, mtime) against each texte.txt of atlas et livres/livres/ and atlas et livres/atlases/transcripts/ —
# a book absent, or changed in size or date (2 s of exFAT), is not indexed. Opened immutable: the disk is exFAT.
ARCHIVE = pathlib.Path(ARCHIVE)
ORACLE = ARCHIVE / 'oracle/data' / 'oracle.sqlite'
if not ORACLE.exists():
    missing.append('ORACLE ABSENT — %s not found' % ORACLE)
else:
    import sqlite3
    db = sqlite3.connect('file:%s?mode=ro&immutable=1' % ORACLE, uri=True)
    known = {f: (s, m) for f, s, m in db.execute('select folder, size, mtime_ms from works')}
    stale = []
    for d, prefix in (('atlas et livres/livres', ''), ('atlas et livres/atlases/transcripts', 'bibliotheque-texte/')):
        for t in sorted((ARCHIVE / d).glob('*/texte.txt')) if (ARCHIVE / d).is_dir() else []:
            if t.parent.name.startswith('._'):
                continue
            st, k = t.stat(), known.get(prefix + t.parent.name)
            if k is None or k[0] != st.st_size or abs(k[1] - st.st_mtime * 1000) > 2000:
                stale.append(prefix + t.parent.name)
    if stale:
        missing.append('ORACLE NOT INDEXED — %d book(s) filed and not in the index (%s, …): run '
                       '`node oracle/src/cli.ts index build` (Node 24), then `embed` detached'
                       % (len(stale), stale[0]))

EVIDENTS = ARCHIVE / 'workspaces/find-sources' / str(YEAR) / 'evidents.md'  # what I know, the first layer (the dev, 2026-12-09)
if not EVIDENTS.exists() or sum(1 for l in EVIDENTS.read_text().splitlines() if l.startswith('- ')) < 3:
    missing.append('EVIDENTS ABSENT — write %s from memory first (the major actors, their capitals, what they hold): '
                   '/research-find-sources « Think »' % EVIDENTS)

count = collections.Counter((r['kind'], r['result']) for r in rows)
print('%s %d — %d attempts' % (REGION, YEAR, len(rows)))
for (kind, result), n in sorted(count.items()):
    print('  %-24s %-14s %d' % (kind, result, n))
if missing:
    print('REFUSED — no holder is entered for this region:')
    for m in missing:
        print('  - ' + m)
    sys.exit(1)
print('OPEN — the holders of the note may be entered.')
