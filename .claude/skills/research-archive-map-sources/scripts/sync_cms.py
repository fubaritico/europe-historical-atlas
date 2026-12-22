"""Keep the CMS's sources « Carte » (CMS-701) equal to the cartothèque's register: one `pnpm cms:batch` file that
creates the maps the base lacks and corrects those that differ.

usage: outils/py sync_cms.py <batch.json>       then: pnpm cms:batch essai|ecrire <batch.json>, verify_batch.py <batch.json>

What a reader sees (the dev, 13/12/2026; CMS-711): the title, the author, the work, its year, the years shown, the
licence, and `citation` — **the work and the page**, nothing of our disk. What only we need goes in the group `meta`:
`meta.path` (the register's source as it is: a link, a path of the disk), `meta.provenance` (the cartothèque key
« Cartothèque : <file> · <page> », by which a map is found again, then traceable or not, the licence as read, by what
means). A licence the script cannot read stops the run with its line (never a guess).
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import csv
import json
import re
import sqlite3
import sys
from typing import Optional

REGISTER = f"{ARCHIVE}/cartes/cartotheque/registre-des-cartes.tsv"
DB = CMS_DB


def licence_of(text: str) -> tuple:
    """Read the CMS licence and its version out of the register's free text.

    Args:
        text (str): the register's `licence` column (« domaine public (publié en 1902 …) », « CC BY-NC-SA 3.0 (…) »).

    Returns:
        tuple: (the CMS value, the version or ""), e.g. ("cc-by-nc-sa", "3.0").

    Raises:
        ValueError: when the text names no licence the CMS knows.
    """
    t = text.strip().lower()
    version = re.search(r"\b(\d\.\d)\b", t)
    v = version.group(1) if version else ""
    if t.startswith(("domaine public", "public domain")):
        return "public-domain", ""
    if t.startswith("sous droit") or t.startswith("tous droits"):
        return "all-rights-reserved", ""
    if t.startswith("cc0"):
        return "cc0", ""
    for code in ("cc by-nc-nd", "cc by-nc-sa", "cc by-nc", "cc by-nd", "cc by-sa", "cc by"):
        if t.startswith(code):
            return code.replace(" ", "-"), v
    raise ValueError(f"licence illisible : « {text} »")


def edition_year(ouvrage: str) -> Optional[int]:
    """The year the work was published, read in its description: the last year between 1500 and 2099 in it.

    Args:
        ouvrage (str): the register's `ouvrage` column.

    Returns:
        Optional[int]: the year, or None when the text names none.
    """
    years = [int(y) for y in re.findall(r"\b(1[5-9]\d\d|20\d\d)\b", ouvrage)]
    return years[-1] if years else None


def public_url(source: str) -> Optional[str]:
    """The link a reader can open, out of the register's `source` column: its first http(s) address, without what
    follows it (« https://… (copie de /Volumes/…) » gives the address); None for a file of the disk.

    Args:
        source (str): the register's `source` column.

    Returns:
        Optional[str]: the link, or None.
    """
    m = re.match(r"\s*(https?://\S+)", source or "")
    return m.group(1) if m else None


def citation(row: dict) -> str:
    """What a reader is told: the work, then the page when there is one.

    Args:
        row (dict): one row of the register (`ouvrage`, `page`).

    Returns:
        str: « <work>, <page> », or the work alone.
    """
    page = row["page"].strip()
    return row["ouvrage"].strip() + (f", {page}" if page and page != "—" else "")


def key_of(row: dict) -> str:
    """The cartothèque key of a register row, at the head of its source's `meta.provenance`.

    Args:
        row (dict): one row of the register (`fichier`, `page`).

    Returns:
        str: « Cartothèque : <file> · <page> », the page « — » when empty.
    """
    return f"Cartothèque : {row['fichier']} · {row['page'] or '—'}"


def data_of(row: dict) -> dict:
    """The fields of one map's source.

    Args:
        row (dict): one row of the register.

    Returns:
        dict: the `data` of a create or update of `sources` (a missing end year or version set to None, so an update
        clears an old value).

    Raises:
        ValueError: on an unreadable licence, or a year zero (the CMS has none).
    """
    debut, fin = int(row["debut"]), int(row["fin"])
    if debut == 0 or fin == 0:
        raise ValueError(f"année zéro : {row['fichier']}")
    lic, version = licence_of(row["licence"])
    annee = edition_year(row["ouvrage"])
    return {
        "kind": "map",
        "title": f"{row['titre']} ({row['auteur']}{', ' + str(annee) if annee else ''})",
        "author": row["auteur"],
        "publisher": row["ouvrage"],
        "editionYear": annee,
        "depictsFrom": debut,
        "depictsTo": fin if fin != debut else None,
        "licence": lic,
        "licenceVersion": version or None,
        "citation": citation(row),
        "url": public_url(row["source"]),
        "meta": {
            "path": row["source"],
            "provenance": (f"{key_of(row)} · calquable : {row['calquable']} · licence lue : {row['licence']}"
                           f" · trouvée par : {row['trouvee_par']}"),
        },
    }


def flat(data: dict) -> dict:
    """The data with its group `meta` flattened as `meta.path`, `meta.provenance` (to compare with the base)."""
    out = {k: v for k, v in data.items() if k != "meta"}
    out.update({f"meta.{k}": v for k, v in data.get("meta", {}).items()})
    return out


def differs(data: dict, record: dict) -> bool:
    """True when a record of the base differs from what the register says, on any field of `data`.

    Args:
        data (dict): what the register says (`data_of`).
        record (dict): the base's values, by the flattened field names (`meta.path`…).

    Returns:
        bool: True when one field differs (None and "" are the same).
    """
    return any((v if v is not None else "") != (record.get(k) if record.get(k) is not None else "")
               for k, v in flat(data).items())


def build(rows: list, records: dict, by_hand: frozenset = frozenset()) -> list:
    """The operations: a creation per map the base lacks, an update per map whose record differs.

    Args:
        rows (list): the register's rows.
        records (dict): the cartothèque key → (source id, its values flattened) of the base's sources « Carte ».
        by_hand (frozenset): the `meta.path` of the sources « Carte » entered by hand (no cartothèque key, HRR 1400 on
            11/12): a map whose source is one of them is already there, and is neither created again nor overwritten.

    Returns:
        list: `create` and `update` operations, in the register's order.
    """
    ops = []
    for r in rows:
        data = data_of(r)
        found = records.get(key_of(r))
        if found is None and r["source"] in by_hand:
            continue
        if found is None:
            create = {k: v for k, v in data.items() if v is not None}
            ops.append({"op": "create", "collection": "sources", "data": create,
                        "match": {"meta.provenance": {"contains": key_of(r)}}})
        elif differs(data, found[1]):
            ops.append({"op": "update", "collection": "sources", "id": found[0], "data": data})
    return ops


COLONNES = {"kind": "kind", "title": "title", "author": "author", "publisher": "publisher",
            "editionYear": "edition_year", "depictsFrom": "depicts_from", "depictsTo": "depicts_to",
            "licence": "licence", "licenceVersion": "licence_version", "citation": "citation", "url": "url",
            "meta.path": "meta_path", "meta.provenance": "meta_provenance"}


def read_by_hand(db: str) -> frozenset:
    """The `meta.path` of the sources « Carte » whose provenance has no cartothèque key (entered by hand), read-only."""
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    out = frozenset(u for u, prov in con.execute(
        "select meta_path, meta_provenance from sources where kind='map' and deleted_at is null")
        if u and not (prov or "").startswith("Cartothèque : "))
    con.close()
    return out


def read_base(db: str) -> dict:
    """The base's sources « Carte », read-only: cartothèque key → (id, values by flattened field name).

    Args:
        db (str): the path of cms.db (after CMS-711's migration: columns `citation`, `meta_path`, `meta_provenance`).

    Returns:
        dict: one entry per source whose `meta.provenance` starts with a cartothèque key.
    """
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    out = {}
    for row in con.execute(f"select id, {', '.join(COLONNES.values())} from sources "
                           "where kind='map' and deleted_at is null"):
        values = dict(zip(COLONNES.keys(), row[1:]))
        m = re.match(r"(Cartothèque : \S+ · .+?)(?: · calquable|$)", values["meta.provenance"] or "")
        if m:
            out[m.group(1)] = (row[0], values)
    con.close()
    return out


def main(argv: list) -> int:
    """Write the batch and say how many maps it creates and corrects."""
    rows = list(csv.DictReader(open(REGISTER, encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE))
    ops = build(rows, read_base(DB), read_by_hand(DB))
    with open(argv[0], "w", encoding="utf-8") as h:
        json.dump({"operations": ops}, h, ensure_ascii=False, indent=1)
    n_c = sum(1 for o in ops if o["op"] == "create")
    print(f"{len(rows)} cartes au registre : {n_c} à créer, {len(ops) - n_c} à corriger → {argv[0]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
