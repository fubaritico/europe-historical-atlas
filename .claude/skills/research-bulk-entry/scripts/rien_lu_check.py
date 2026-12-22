#!/usr/bin/env python3
"""No city leaves a research with « nothing read » while a work on the disk names it (the dev, 2026-12-10: "how is it
possible that you find nothing? it is the fifteenth century — it is impossible").

  python3 -I rien_lu_check.py <year> <zone>

Reads every report of <year>/<zone>/travail/reports/*.json. For each town whose holder is null (and that is not
« not-yet »), asks the oracle which filed works name it (`cli.ts search "<name>"`), and compares them with the town's
`checkedWorks` — the works the researcher opened for it, each {"work": <folder>, "why": <what it says, or why it
does not answer>}. Prints every town with the works still unopened. Exit 0 when none is left, 1 otherwise, 2 when the
oracle does not answer (the research stops: the dev's rule of 2026-12-10, no degraded mode).
Run after the reports, before build_saisie.py; a town refused goes back to its researcher with the list.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, NODE_BIN  # noqa: E402

import glob
import json
import os
import pathlib
import re
import subprocess
import sys

ORACLE = f"{ARCHIVE}/oracle/src/cli.ts"
NODE = os.path.join(NODE_BIN, "node")
WORK_LINE = re.compile(r"^\d+\.\s+(\S+)\s*$")


def works_in(output: str) -> list:
    """The work folders an oracle search names, in its order, each once.

    Args:
        output (str): the text `cli.ts search` prints (« 1. <folder> » heads each passage).

    Returns:
        list[str]: the folders.
    """
    found = []
    for line in output.splitlines():
        m = WORK_LINE.match(line.strip())
        if m and m.group(1) not in found:
            found.append(m.group(1))
    return found


def unopened(named: list, checked) -> list:
    """The works naming a town that its researcher did not open.

    Args:
        named (list[str]): the folders the oracle names for the town.
        checked (list[dict] | None): the town's checkedWorks, each with 'work' (a folder) and 'why'.

    Returns:
        list[str]: the folders still to open; a checked work without its 'why' counts as unopened.
    """
    done = {c.get("work") for c in checked or [] if c.get("work") and (c.get("why") or "").strip()}
    return [w for w in named if w not in done]


def search(name: str) -> str:
    """Ask the oracle which passages name a place.

    Args:
        name (str): the town's name.

    Returns:
        str: the oracle's output. Raises RuntimeError when the oracle does not answer.
    """
    run = subprocess.run([NODE, ORACLE, "search", name, "--limit", "20"], capture_output=True, text=True, timeout=60)
    if run.returncode != 0 or "passages" not in run.stdout:
        raise RuntimeError((run.stderr or run.stdout).strip()[:300])
    return run.stdout


def latest_towns(paths: list) -> list:
    """Each town once, as its latest report gives it (a second pass replaces the first, as build_saisie.py merges).

    Args:
        paths (list[str]): the reports, oldest first.

    Returns:
        list[tuple[str, dict]]: (report path, town), one per QID (or per name without one).
    """
    latest = {}
    for path in paths:
        for town in json.loads(pathlib.Path(path).read_text(encoding="utf-8")).get("towns", []):
            latest[town.get("qid") or town.get("name")] = (path, town)
    return list(latest.values())


def main() -> int:
    """Check every report of the zone.

    Returns:
        int: 0 nothing left unopened, 1 towns refused, 2 the oracle does not answer.
    """
    year, zone = int(sys.argv[1]), sys.argv[2]
    reports = sorted(glob.glob(f"{ARCHIVE}/workspaces/find-sources/%d/%s/travail/reports/*.json" % (year, zone)),
                     key=lambda p: pathlib.Path(p).stat().st_mtime)
    refused = 0
    for path, town in latest_towns(reports):
        if town.get("holder") or town.get("existedAtYear") == "not-yet":
            continue
        try:
            named = works_in(search(town.get("name") or ""))
        except (RuntimeError, subprocess.TimeoutExpired, OSError) as err:
            print("ORACLE HORS SERVICE — arrêt : %s" % err, file=sys.stderr)
            return 2
        left = unopened(named, town.get("checkedWorks"))
        if left:
            refused += 1
            print("REFUSÉ %s (%s) : rien lu, mais %d ouvrage(s) le nomment, non ouverts : %s" % (
                town.get("name"), pathlib.Path(path).stem, len(left), ", ".join(left)))
    print("rien lu contrôlé : %d ville(s) refusée(s)" % refused)
    return 1 if refused else 0


if __name__ == "__main__":
    sys.exit(main())
