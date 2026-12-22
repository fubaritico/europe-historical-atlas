"""Guard (a) of the entry: a sheet whose holder is not the territory it is under the authority of is REFUSED (on the
territories since REPO-783: `underAuthorityOf` — a sheet that still writes a title, `holderTitle`, is refused too: the
titles go with CMS-784, and nothing new is written on them).

  O=/Volumes/Acer/atlas-historien/outils
  $O/py garde_titre.py <saisie.json> [--equivalents pairs.tsv]     # exit 1 and every refusal named, before anything is entered
  $O/py garde_titre.py --base [--year 1400] [--equivalents pairs.tsv]   # the same check on what the base already holds

Why (2026-12-10): a sheet of Porto said « évêché de Porto, Q672839 » (right) but pointed at the title of Urgell, because the entry script,
finding no title for Q672839, took the district whose first 18 characters matched (« seigneurie tempore… »). The place then climbed
Urgell > Barcelona > Aragon, and ten villages around it were deduced from that chain. The holder and its title name the same land, or the
sheet is wrong: this guard checks it, by QID — the sheet's `holderQid` against its territory's — and raises — no fallback, no « nearest ». Two QIDs the dev knows to name the same land are
given in `--equivalents` (a TSV, two QIDs a line); nothing is equivalent by default.

A sheet with no QID, or whose territory has none, cannot be checked: it is counted as `unchecked`, never passed silently as sound.
Reads the base read-only; writes nothing. Pure functions on an operations list (the `cms:batch` file) and a sqlite connection.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import CMS_DB  # noqa: E402

import argparse
import json
import sqlite3
import sys
from typing import Dict, FrozenSet, List, Optional, Set, Tuple

DB = CMS_DB


def load_equivalents(path: Optional[str]) -> Set[FrozenSet[str]]:
    """Read the pairs of QIDs that name the same land.

    Args:
        path (str | None): a TSV, two QIDs a line (more columns are ignored); None for no pair.

    Returns:
        set: one frozenset of two QIDs per line.
    """
    pairs: Set[FrozenSet[str]] = set()
    if not path:
        return pairs
    with open(path, encoding='utf-8') as f:
        for line in f:
            cells = line.rstrip('\n').split('\t')
            if len(cells) >= 2 and cells[0].startswith('Q') and cells[1].startswith('Q'):
                pairs.add(frozenset((cells[0].strip(), cells[1].strip())))
    return pairs


def same_land(a: str, b: str, equivalents: Set[FrozenSet[str]]) -> bool:
    """Say whether two QIDs name the same land.

    Args:
        a (str): a QID.
        b (str): another QID.
        equivalents (set): the pairs the dev accepts as one land.

    Returns:
        bool: True when identical or declared equivalent.
    """
    return a == b or frozenset((a, b)) in equivalents


class Index:
    """What a saisie file creates, by reference: territories and places, to resolve a `$ref` without the base.

    Attributes:
        territories (dict): ref to (name, wikidata).
        places (dict): ref to the place's name.
    """

    def __init__(self, ops: List[dict]) -> None:
        """Index the creating operations of a file.

        Args:
            ops (list[dict]): the file's operations.
        """
        self.territories: Dict[str, Tuple[Optional[str], Optional[str]]] = {}
        self.places: Dict[str, str] = {}
        for op in ops:
            if op.get('op') != 'create' or not op.get('ref'):
                continue
            d = op.get('data') or {}
            if op.get('collection') == 'territories':
                self.territories[op['ref']] = (d.get('name'), d.get('wikidata'))
            elif op.get('collection') == 'places':
                self.places[op['ref']] = d.get('name')


def authority_territory(territory: object, index: Index, db: sqlite3.Connection) -> Tuple[Optional[str], Optional[str], Optional[str]]:
    """Find the territory a sheet is under the authority of: its QID, its name, or the reason it cannot be found.

    Args:
        territory (int | dict | None): a territory id of the base, or `{'$ref': …}` to one the file creates.
        index (Index): the file's references.
        db (sqlite3.Connection): the base, read-only.

    Returns:
        tuple: (territory QID or None, territory name or None, problem or None).
    """
    if isinstance(territory, int):
        row = db.execute('select wikidata, name from territories where id = ? and deleted_at is null', (territory,)).fetchone()
        return (row[0], row[1], None) if row else (None, None, 'le territoire %d n\'est pas dans la base' % territory)
    if isinstance(territory, dict) and '$ref' in territory:
        if territory['$ref'] not in index.territories:
            return None, None, 'la référence de territoire « %s » n\'est créée par aucune opération du fichier' % territory['$ref']
        name, qid = index.territories[territory['$ref']]
        return qid, name, None
    return None, None, 'la fiche n\'est sous l\'autorité d\'aucun territoire lisible'


def place_label(place: object, index: Index, db: sqlite3.Connection) -> str:
    """Name the place of a sheet for a message.

    Args:
        place (int | dict | None): a place id of the base or `{'$ref': …}`.
        index (Index): the file's references.
        db (sqlite3.Connection): the base.

    Returns:
        str: the name, or the reference as written.
    """
    if isinstance(place, int):
        row = db.execute('select name from places where id = ?', (place,)).fetchone()
        return row[0] if row else 'lieu %d' % place
    if isinstance(place, dict) and place.get('$ref') in index.places:
        return index.places[place['$ref']] or place['$ref']
    return str(place)


def check_ops(ops: List[dict], db: sqlite3.Connection, equivalents: Optional[Set[FrozenSet[str]]] = None) -> dict:
    """Check every sheet a file creates or updates under a territory.

    Args:
        ops (list[dict]): the operations of a `cms:batch` file.
        db (sqlite3.Connection): the base, read-only.
        equivalents (set | None): QID pairs accepted as one land (default none).

    Returns:
        dict: {'violations': [one dict per refused sheet: 'op', 'place', 'holderName', 'holderQid', 'territory',
        'territoryQid', 'reason'], 'checked': n, 'unchecked': n}.
    """
    equivalents = equivalents or set()
    index = Index(ops)
    out: dict = {'violations': [], 'checked': 0, 'unchecked': 0}
    for i, op in enumerate(ops):
        if op.get('op') not in ('create', 'update') or op.get('collection') != 'place-periods':
            continue
        d = op.get('data') or {}
        label = place_label(d.get('place'), index, db) if op['op'] == 'create' else 'fiche %s' % op.get('id')
        if d.get('holderTitle') is not None:
            out['violations'].append({'op': i, 'place': label, 'holderName': d.get('holderName'), 'holderQid': d.get('holderQid'),
                                      'territory': None, 'territoryQid': None,
                                      'reason': 'la fiche écrit un titre (holderTitle) : on ne les écrit plus, la fiche est « sous l\'autorité de » un territoire'})
            continue
        if d.get('underAuthorityOf') is None:
            continue
        qid = d.get('holderQid')
        tq, tname, problem = authority_territory(d['underAuthorityOf'], index, db)
        row = {'op': i, 'place': label, 'holderName': d.get('holderName'), 'holderQid': qid, 'territory': tname, 'territoryQid': tq}
        if problem:
            out['violations'].append(dict(row, reason=problem))
        elif not qid or not tq:
            out['unchecked'] += 1
        elif same_land(qid, tq, equivalents):
            out['checked'] += 1
        else:
            out['violations'].append(dict(row, reason='le détenteur lu (%s) n\'est pas le territoire de la fiche (%s, %s)' % (qid, tname, tq)))
    return out


def check_base(db: sqlite3.Connection, year: Optional[int] = None, equivalents: Optional[Set[FrozenSet[str]]] = None) -> dict:
    """Check the sheets the base already holds.

    Args:
        db (sqlite3.Connection): the base, read-only.
        year (int | None): only the sheets starting that year (default all).
        equivalents (set | None): QID pairs accepted as one land.

    Returns:
        dict: {'violations': [one dict per sheet: 'year', 'place', 'holderName', 'holderQid', 'territory', 'territoryQid'], 'checked': n}.
    """
    equivalents = equivalents or set()
    sql = ('select pp.date_start_year, pl.name, pp.holder_name, pp.holder_qid, te.name, te.wikidata from place_periods pp '
           'join places pl on pl.id = pp.place_id join territories te on te.id = pp.under_authority_of_id '
           "where pp.deleted_at is null and pp.holder_qid is not null and pp.holder_qid <> '' and te.wikidata is not null")
    args: tuple = ()
    if year is not None:
        sql += ' and pp.date_start_year = ?'
        args = (year,)
    out: dict = {'violations': [], 'checked': 0}
    for yr, place, hname, hqid, tname, tqid in db.execute(sql, args):
        if same_land(hqid, tqid, equivalents):
            out['checked'] += 1
        else:
            out['violations'].append({'year': yr, 'place': place, 'holderName': hname, 'holderQid': hqid, 'territory': tname, 'territoryQid': tqid})
    return out


def run(argv: List[str]) -> int:
    """Run the guard from the command line.

    Args:
        argv (list[str]): the arguments after the program name.

    Returns:
        int: 0 when nothing is refused, 1 when at least one sheet is.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('saisie', nargs='?')
    ap.add_argument('--base', action='store_true')
    ap.add_argument('--year', type=int)
    ap.add_argument('--equivalents')
    ap.add_argument('--db', default=DB)
    a = ap.parse_args(argv)
    if bool(a.saisie) == a.base:
        ap.error('give a saisie file, or --base')
    db = sqlite3.connect('file:%s?mode=ro' % a.db, uri=True)
    eq = load_equivalents(a.equivalents)
    if a.base:
        res = check_base(db, a.year, eq)
        for v in res['violations']:
            print('REFUSÉE  %s  %s : lu « %s » (%s), sous « %s » (%s)' % (v['year'], v['place'], v['holderName'], v['holderQid'], v['territory'], v['territoryQid']))
    else:
        with open(a.saisie, encoding='utf-8') as f:
            data = json.load(f)
        res = check_ops(data['operations'] if isinstance(data, dict) else data, db, eq)
        for v in res['violations']:
            print('REFUSÉE  opération %d  %s : %s' % (v['op'], v['place'], v['reason']))
    print('%d fiche(s) refusée(s), %d vérifiée(s)%s' % (len(res['violations']), res['checked'], ', %d non vérifiable(s)' % res['unchecked'] if res.get('unchecked') else ''))
    return 1 if res['violations'] else 0


if __name__ == '__main__':
    sys.exit(run(sys.argv[1:]))
