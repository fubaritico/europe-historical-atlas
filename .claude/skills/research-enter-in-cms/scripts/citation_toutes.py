"""CMS-711, every source, not only the maps (the dev, 13/12/2026: « toutes les sources ») — write the readable
`citation` of every source whose citation is empty, from its own fields: « Author, Title (Publisher, Year) »; a page of
Wikipedia or Wikidata, its title and its publisher. Updates by id only, the field `citation` alone.

usage: outils/py citation_toutes.py <batch.json>     then cms:batch essai / ecrire, verify_batch.py
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402

import json
import sqlite3
import sys

DB = CMS_DB


def citation(title, author, publisher, year):
    """« Author, Title (Publisher, Year) », each part only when it is there."""
    head = ", ".join(x.strip() for x in (author or "", title or "") if x and x.strip())
    tail = ", ".join(x for x in ((publisher or "").strip(), str(year) if year else "") if x)
    return head + (f" ({tail})" if tail else "")


def main(argv):
    """Write one update per source without citation."""
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    ops = []
    for sid, title, author, publisher, year in con.execute(
            "select id, title, author, publisher, edition_year from sources "
            "where deleted_at is null and (citation is null or citation = '') order by id"):
        c = citation(title, author, publisher, year)
        if not c:
            sys.exit(f"ARRÊT : la source {sid} n'a ni titre ni auteur")
        ops.append({"op": "update", "collection": "sources", "id": sid, "data": {"citation": c}})
    con.close()
    json.dump({"operations": ops}, open(argv[0], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(ops)} sources sans citation → {argv[0]}")
    for o in ops[:: max(1, len(ops) // 6)]:
        print("  ", o["id"], o["data"]["citation"][:150])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
