#!/usr/bin/env python3
"""Tag every place of a zone's lots with the territory the cartotheque's macro-frame gives it.

  python3 -I cadre.py <year> <zone>

Reads <year>/<zone>/resultats/cadre.tsv (columns territory_qid, territory_name, regions_or_districts, source_maps) and every
<year>/<zone>/travail/lots/*.json, each a dict {"lot": ..., "places": [...]}. Writes expectedMacroQid and
expectedMacroTerritory on each place — and writes NOTHING unless every place is tagged exactly once. Exit 0 = all tagged.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import csv
import glob
import json
import pathlib
import re
import sys


def load_cadre(tsv_path: pathlib.Path) -> list:
    """Read the macro-frame table.

    Args:
        tsv_path (pathlib.Path): cadre.tsv with columns territory_qid, territory_name, regions_or_districts (comma-separated), source_maps.

    Returns:
        list[dict]: one row per territory: {'qid', 'name', 'keys' (lower-case names), 'maps'}.
    """
    rows = []
    with open(tsv_path, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            keys = [k.strip().lower() for k in (row.get("regions_or_districts") or "").split(",") if k.strip()]
            rows.append({
                "qid": (row.get("territory_qid") or "").strip(),
                "name": (row.get("territory_name") or "").strip(),
                "keys": keys,
                "maps": (row.get("source_maps") or "").strip(),
            })
    return rows


def key_in(key: str, haystack: str) -> bool:
    """Test whole-word containment, so 'france' is not found inside 'franceville'.

    Args:
        key (str): the lower-case word or phrase.
        haystack (str): the lower-case text.

    Returns:
        bool: True when `key` occurs bounded by non-word characters (a hyphen or a space bounds a word).
    """
    return re.search(r"(?<!\w)" + re.escape(key) + r"(?!\w)", haystack) is not None


def match_territories(place: dict, district_name: str, cadre: list) -> list:
    """List the frame rows whose keys name a place.

    Args:
        place (dict): a place of a lot: 'name', and optionally 'district', 'region'.
        district_name (str): the lot's district name.
        cadre (list[dict]): rows from `load_cadre`.

    Returns:
        list[dict]: every row with at least one key found as a whole word; one means tagged, none means unplaced, several means ambiguous.
    """
    haystack = f"{district_name} {place.get('district', '')} {place.get('region', '')} {place.get('name', '')}".lower()
    return [entry for entry in cadre if any(key_in(k, haystack) for k in entry["keys"])]


def tag_lot(data: dict, cadre: list) -> tuple:
    """Tag the places of one lot with their expected territory, in place.

    Args:
        data (dict): a lot, {'lot', 'district'?, 'places': [...]}.
        cadre (list[dict]): rows from `load_cadre`.

    Returns:
        tuple: (number tagged, names with no match, 'name: A / B' strings for places matching two territories). Only places with exactly one match receive expectedMacroQid and expectedMacroTerritory.
    """
    tagged, untagged, ambiguous = 0, [], []
    dname = data.get("district", "")
    for place in data.get("places", []):
        found = match_territories(place, dname, cadre)
        name = place.get("name", place.get("qid"))
        if len(found) == 1:
            place["expectedMacroQid"] = found[0]["qid"]
            place["expectedMacroTerritory"] = found[0]["name"]
            tagged += 1
        elif not found:
            untagged.append(name)
        else:
            ambiguous.append(f"{name}: " + " / ".join(e["name"] for e in found))
    return tagged, untagged, ambiguous


def main():
    """Tag every lot of a zone and write them back only when every place is tagged exactly once.

    Usage: cadre.py <year> <zone>. Exit 0 when all tagged; 1 on a missing cadre.tsv, a lot that is not {"lot", "places"}, an unplaced or an ambiguous place (nothing is written then); 2 on bad arguments.
    """
    if len(sys.argv) != 3:
        print("Usage: python3 -I cadre.py <year> <zone>", file=sys.stderr)
        sys.exit(2)
    year, zone = int(sys.argv[1]), sys.argv[2]
    base = pathlib.Path(f"{ARCHIVE}/workspaces/find-sources/{year}/{zone}")
    tsv_path = base / "resultats" / "cadre.tsv"
    if not tsv_path.exists():
        print(f"ERREUR : {tsv_path} introuvable.", file=sys.stderr)
        sys.exit(1)

    cadre = load_cadre(tsv_path)
    lots, bad_format = {}, []
    for lot_file in sorted(glob.glob(str(base / "travail" / "lots" / "*.json"))):
        p = pathlib.Path(lot_file)
        data = json.load(open(p, encoding="utf-8"))
        if not isinstance(data, dict) or not isinstance(data.get("places"), list):
            bad_format.append(p.name)
        else:
            lots[p] = data
    if bad_format:
        print('ERREUR : un lot est un dictionnaire {"lot", "places": [...]} ; autre forme dans : ' + ", ".join(bad_format), file=sys.stderr)
        sys.exit(1)

    tagged, untagged, ambiguous = 0, [], []
    for data in lots.values():
        t, u, a = tag_lot(data, cadre)
        tagged += t
        untagged += u
        ambiguous += a

    print(f"Cadre : {tagged} villes étiquetées, {len(untagged)} sans correspondance, {len(ambiguous)} ambiguës.")
    if untagged:
        print("Villes hors cadre :", ", ".join(untagged[:20]))
    if ambiguous:
        print("Villes à deux pays :", "; ".join(ambiguous[:20]))
    if untagged or ambiguous:
        print("Rien n'est écrit : corriger cadre.tsv, puis relancer.", file=sys.stderr)
        sys.exit(1)
    for p, data in lots.items():
        p.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
