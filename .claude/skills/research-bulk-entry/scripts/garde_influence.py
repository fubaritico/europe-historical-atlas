"""Guard (b) of the entry: a holder deduced by « zone d'influence » is REFUSED when the sheet it copies is itself wrong or unproven.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py garde_influence.py <saisie.json> [--equivalents pairs.tsv]     # exit 1, every refusal named

Why (2026-12-10): ten villages around Porto were entered with « comté de Barcelone » under the testimony « source requise — appartenance
incertaine, zone d'influence de Porto, 38,7 km » — the holder of the nearest known city, copied. But that city's own sheet was wrong
(guard (a)), so the error was copied ten times, each copy dressed with a quotation that says nothing of Barcelona. The rule the dev set on
28/11, « no source, deduce the holder, fragile, never empty », stands; what this guard adds is that a deduction only copies a MODEL that
is sound: (1) the model sheet is found, (2) it passes guard (a), (3) the chain of the territory it is under the authority of climbs, by
the « sous l'autorité de » elements in force (base_periodes.py, REPO-783), to a territory read sovereign, every period under a suzerain carrying a
line of source. Else the deduction is refused with the reason — never a quiet copy. The dev, 2026-12-22, kept this refusal for the
deductions alone, though a period otherwise enters without a source: a deduction copies its model's chain onto every place around it,
so an unproven chain is multiplied (the Porto case).

A deduction is recognised by its testimony text, « zone d'influence de <place>, … ». Reads the base read-only; writes nothing.
"""
import argparse
import json
import re
import sqlite3
import sys
from typing import FrozenSet, List, Optional, Set, Tuple

sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import base_periodes  # noqa: E402
import garde_titre as GT  # noqa: E402

INFLUENCE = re.compile(r"zone d[’']influence de ([^,]+?)\s*,")


def model_of(where: Optional[str]) -> Optional[str]:
    """Read the name of the model place out of a testimony's `where` text.

    Args:
        where (str | None): e.g. « source requise — appartenance incertaine, zone d'influence de Porto, 38.7 km (…) : … ».

    Returns:
        str | None: the place named after « zone d'influence de » (« Porto »), or None when the text is no deduction.
    """
    m = INFLUENCE.search(where or '')
    return m.group(1).strip() if m else None


def chain_verified(db: sqlite3.Connection, territory_id: int, year: int, chains: Optional[base_periodes.Chains] = None) -> Tuple[bool, str]:
    """Say whether a territory climbs to a sovereign by periods in force that each, under a suzerain, carry a source.

    Args:
        db (sqlite3.Connection): the base, read-only (migrated: base_periodes.Chains).
        territory_id (int): the model's territory.
        year (int): the year the periods must be in force at.
        chains (base_periodes.Chains | None): the base's periods, read once by the caller for a whole file (review
            ARCH-001); read here when absent.

    Returns:
        tuple: (True, '') when verified; (False, the reason) otherwise.
    """
    chains = chains or base_periodes.Chains(db)
    if not chains.migrated:
        return False, base_periodes.NOT_MIGRATED
    if territory_id not in chains.names:
        return False, 'le territoire %d n\'est pas dans la base' % territory_id
    path = chains.paths(territory_id, year)[0]
    if path['end'] == 'loop':
        return False, 'la chaîne tourne en rond à « %s »' % path['names'][-1]
    if path['end'] == 'unknown':
        return False, 'la chaîne s\'arrête à « %s » sans suzerain' % path['names'][-1]
    for name, pid in zip(path['names'], path['periods']):
        if chains.periods[pid]['answersTo'] == 'suzerain' and not chains.lines(pid):
            return False, 'l\'élément « sous l’autorité de » de « %s » sous son suzerain n\'a aucune source' % name
    return True, ''


def find_model(name: str, year: int, ops: List[dict], index: GT.Index, db: sqlite3.Connection) -> Optional[Tuple[object, Optional[str], str]]:
    """Find the sheet of the model place, in the file first, then in the base.

    Args:
        name (str): the model place's name.
        year (int): the year of the deduced sheet.
        ops (list[dict]): the file's operations.
        index (GT.Index): the file's references.
        db (sqlite3.Connection): the base.

    Returns:
        tuple | None: (underAuthorityOf, holderQid, 'fichier' or 'base') of the model's sheet, or None when there is none.
    """
    for op in ops:
        d = op.get('data') or {}
        if op.get('op') == 'create' and op.get('collection') == 'place-periods' and d.get('underAuthorityOf') is not None:
            if GT.place_label(d.get('place'), index, db) == name and ((d.get('date') or {}).get('start') or {}).get('year') == year:
                return d['underAuthorityOf'], d.get('holderQid'), 'fichier'
    row = db.execute('select pp.under_authority_of_id, pp.holder_qid from place_periods pp join places pl on pl.id = pp.place_id '
                     'where pl.name = ? and pp.date_start_year = ? and pp.deleted_at is null and pp.under_authority_of_id is not null limit 1',
                     (name, year)).fetchone()
    return (row[0], row[1], 'base') if row else None


def check_ops(ops: List[dict], db: sqlite3.Connection, equivalents: Optional[Set[FrozenSet[str]]] = None) -> dict:
    """Check every deduction by influence a file creates.

    Args:
        ops (list[dict]): the operations of a `cms:batch` file.
        db (sqlite3.Connection): the base, read-only.
        equivalents (set | None): QID pairs accepted as one land.

    Returns:
        dict: {'violations': [one dict per refused deduction: 'op', 'place', 'model', 'reason'], 'deductions': n, 'accepted': n}.
    """
    equivalents = equivalents or set()
    index = GT.Index(ops)
    chains = base_periodes.Chains(db)
    out: dict = {'violations': [], 'deductions': 0, 'accepted': 0}
    for i, op in enumerate(ops):
        if op.get('op') != 'create' or op.get('collection') != 'place-periods':
            continue
        d = op.get('data') or {}
        models = {model_of(t.get('where')) for t in d.get('testimonies') or []} - {None}
        if not models:
            continue
        year = ((d.get('date') or {}).get('start') or {}).get('year')
        for name in sorted(models):
            out['deductions'] += 1
            label = GT.place_label(d.get('place'), index, db)
            reason = refusal(name, year, ops, index, db, equivalents, chains)
            if reason:
                out['violations'].append({'op': i, 'place': label, 'model': name, 'reason': reason})
            else:
                out['accepted'] += 1
    return out


def refusal(name: str, year: int, ops: List[dict], index: GT.Index, db: sqlite3.Connection, equivalents: Set[FrozenSet[str]],
            chains: Optional[base_periodes.Chains] = None) -> Optional[str]:
    """Say why a model cannot be copied, or None when it can.

    Args:
        name (str): the model place's name.
        year (int): the year.
        ops (list[dict]): the file's operations.
        index (GT.Index): the file's references.
        db (sqlite3.Connection): the base.
        equivalents (set): QID pairs accepted as one land.
        chains (base_periodes.Chains | None): the base's periods, read once for the file.

    Returns:
        str | None: the reason in French, or None when the model is sound.
    """
    found = find_model(name, year, ops, index, db)
    if not found:
        return 'la fiche modèle « %s » est introuvable' % name
    territory, qid, where = found
    tq, tname, problem = GT.authority_territory(territory, index, db)
    if problem:
        return 'la fiche modèle « %s » (%s) est fausse : %s' % (name, where, problem)
    if qid and tq and not GT.same_land(qid, tq, equivalents):
        return 'la fiche modèle « %s » (%s) porte une erreur de territoire : détenteur %s, sous « %s » (%s)' % (name, where, qid, tname, tq)
    if not isinstance(territory, int):
        return 'la chaîne du modèle « %s » n\'est pas vérifiable : son territoire est créé dans ce même fichier' % name
    ok, why = chain_verified(db, territory, year, chains)
    return None if ok else 'la chaîne du modèle « %s » n\'est pas vérifiée : %s' % (name, why)


def run(argv: List[str]) -> int:
    """Run the guard from the command line.

    Args:
        argv (list[str]): the arguments after the program name.

    Returns:
        int: 0 when no deduction is refused, 1 otherwise.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('saisie')
    ap.add_argument('--equivalents')
    ap.add_argument('--db', default=GT.DB)
    a = ap.parse_args(argv)
    db = sqlite3.connect('file:%s?mode=ro' % a.db, uri=True)
    with open(a.saisie, encoding='utf-8') as f:
        data = json.load(f)
    res = check_ops(data['operations'] if isinstance(data, dict) else data, db, GT.load_equivalents(a.equivalents))
    for v in res['violations']:
        print('REFUSÉE  opération %d  %s (modèle %s) : %s' % (v['op'], v['place'], v['model'], v['reason']))
    print('%d déduction(s) par influence : %d refusée(s), %d acceptée(s)' % (res['deductions'], len(res['violations']), res['accepted']))
    return 1 if res['violations'] else 0


if __name__ == '__main__':
    sys.exit(run(sys.argv[1:]))
