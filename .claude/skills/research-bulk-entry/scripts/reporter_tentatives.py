"""Carry the research agents' own attempts of a zone into the register region_gate.py reads — by script, not by the agents.

The agents (source-researcher, book-reader) log their oracle queries in <zone>/travail/work/<lot>/attempts.jsonl, and
their reports name the works they quote; region_gate.py reads only registre/attempts.jsonl. The dev's call of 2026-12-10
(« ils font un truc et ils le font bien ») keeps that bookkeeping out of the agents: this script copies, as they are,
  - every oracle query of a lot's log (kind « oracle »; « nothing » when its result is empty or says so);
  - every work a report quotes (kind « book-passage », result « found », the towns or districts it serves).
Nothing is invented: a line here is a line there. An attempt already in the register (same region, lot, kind, where and
words) is never written twice, so the script can run before every gate. Not for a zone researched before the agents'
rewrite of 2026-12-10 15:37: those agents wrote the register themselves, in another shape, and would be copied again.

  python3 -I reporter_tentatives.py <year> <zone>            -> prints what it would record
  python3 -I reporter_tentatives.py <year> <zone> --write    -> records it (research_log.py attempt, journal included)
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import collections
import glob
import json
import os
import subprocess
import sys

REGISTER = ARCHIVE + '/workspaces/bulk-entry/registre/attempts.jsonl'
WORKSPACE = ARCHIVE + '/workspaces/find-sources'   # the researches, <year>/<zone>/, since 2026-12-13
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'research_log.py')  # runs on import: called, never imported
EMPTY = ('nothing', 'none', 'no ', 'aucun', '0 ')


def key(row):
    """The identity of an attempt: two rows with the same key are the same attempt.

    Args:
        row (dict): an attempt.

    Returns:
        tuple: region, lot, kind, where, words — each as JSON text, since older lines of the register hold lists there.
    """
    return tuple(json.dumps(row.get(k), ensure_ascii=False, sort_keys=True) for k in ('region', 'lot', 'kind', 'where', 'words'))


def collect(travail, year, zone):
    """Read a zone's working folder and list the attempts its agents made.

    Args:
        travail (str): the zone's `travail/` folder.
        year (int): the year of the research.
        zone (str): the zone as the archive names it.

    Returns:
        list[dict]: the attempts, in the register's shape (without the date research_log.py adds).
    """
    base = dict(year=year, region=zone, hypothesis='la recherche de la zone (rapports des agents)')
    rows = []
    for path in sorted(glob.glob(os.path.join(travail, 'work', '*', 'attempts.jsonl'))):
        lot = os.path.basename(os.path.dirname(path))
        for line in open(path, encoding='utf-8'):
            if not line.strip():
                continue
            d = json.loads(line)
            tool, words = str(d.get('tool') or ''), d.get('query') or d.get('q')
            if 'oracle' not in tool or not words:
                continue
            res = str(d.get('result') or '')
            rows.append(dict(base, lot=lot, place=None, kind='oracle', where='oracle (%s)' % tool, words=words,
                             result='nothing' if not res or res.lower().startswith(EMPTY) else 'found', note=res[:200]))
    for path in sorted(glob.glob(os.path.join(travail, 'reports', '*.json'))):
        rep = json.load(open(path, encoding='utf-8'))
        works = collections.OrderedDict()
        for town in rep.get('towns', []):
            ws = list(town.get('witnesses') or [])
            if (town.get('existence') or {}).get('witness'):
                ws.append(town['existence']['witness'])
            for w in ws:
                works.setdefault((w.get('work'), w.get('file')), set()).add(town.get('name'))
        for dist in rep.get('districts', []):
            for link in dist.get('chain') or []:
                w = link.get('witness') or {}
                works.setdefault((w.get('work'), w.get('file')), set()).add(dist.get('district'))
        for (work, file), names in works.items():
            if work:
                rows.append(dict(base, lot=rep.get('lot') or os.path.basename(path)[:-5],
                                 place=', '.join(sorted(n for n in names if n))[:300], kind='book-passage',
                                 where='%s (%s)' % (work, file), words='détenteur en %d' % year, result='found'))
    return rows


def new_only(rows, register):
    """Drop the attempts the register already holds, and the repeats within rows.

    Args:
        rows (list[dict]): attempts from collect().
        register (str): the path of registre/attempts.jsonl.

    Returns:
        list[dict]: the attempts not recorded yet, each once.
    """
    seen = set()
    if os.path.exists(register):
        for line in open(register, encoding='utf-8'):
            if line.strip():
                seen.add(key(json.loads(line)))
    out = []
    for r in rows:
        if key(r) not in seen:
            seen.add(key(r))
            out.append(r)
    return out


def record(row):
    """Record one attempt through research_log.py (the register's one writer, the journal said); stop on its refusal.

    Args:
        row (dict): an attempt.
    """
    subprocess.run([sys.executable, '-I', LOG, 'attempt', json.dumps(row, ensure_ascii=False)], check=True,
                   stdout=subprocess.DEVNULL)


def run(year, zone, write, archive=WORKSPACE, register=REGISTER, recorder=record):
    """Find a zone's attempts not yet in the register, and record them when asked.

    Args:
        year (int): the year of the research.
        zone (str): the zone as the archive names it.
        write (bool): record them, or only list them.
        archive (str): the archive's root.
        register (str): the register's path.
        recorder (callable): writes one attempt (research_log.py by default).

    Returns:
        list[dict]: the attempts found new (recorded when write is true).
    """
    rows = new_only(collect(os.path.join(archive, str(year), zone, 'travail'), year, zone), register)
    if write:
        for r in rows:
            recorder(r)
    return rows


def main():
    """Print, or record with --write, the attempts of a zone not yet in the register."""
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    rows = run(int(sys.argv[1]), sys.argv[2], '--write' in sys.argv)
    print('%d tentative(s) %s : %s' % (len(rows), 'reportée(s)' if '--write' in sys.argv else 'à reporter',
                                       dict(collections.Counter((r['kind'], r['result']) for r in rows))))


if __name__ == '__main__':
    main()
