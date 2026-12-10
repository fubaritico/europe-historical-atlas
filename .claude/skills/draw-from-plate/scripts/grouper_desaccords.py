"""Group the disagreements between the CMS and a drawing plan by CAUSE, as a brief for the historian who corrects the cities.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py grouper_desaccords.py <confrontation.tsv> <out.md>

A disagreement is one place whose state in the CMS (the top of its chain) differs from the state the plan gives it. Fifty such places
are rarely fifty errors: a whole series shares a holder (an order, a county) and a pair of states. So the places are grouped by
(holder at the foot of the chain, state in the CMS, state on the map, verdict), the biggest series first, each with its places and the
question to research. A place near the border is kept apart: the trace may be at fault as well as the CMS. Pure functions; reads one
table written by montrer_peninsule.py, writes one Markdown page. It decides nothing: the historian researches, the dev decides.
"""
import csv
import sys
from collections import OrderedDict
from typing import Dict, List, Tuple

NEAR = 'proche de la frontière'


def read_table(path: str) -> List[dict]:
    """Read the disagreements table written by montrer_peninsule.py.

    Args:
        path (str): the confrontation .tsv, tab-separated, with the columns lieu, lon, lat, carte, cms, distance_frontiere_km, verdict, chaine.

    Returns:
        list[dict]: one dict per place, as the header names the columns.

    Raises:
        ValueError: when a column the grouping needs is missing — the table is not the one expected.
    """
    with open(path, encoding='utf-8', newline='') as f:
        rows = list(csv.DictReader(f, delimiter='\t'))
    needed = {'lieu', 'carte', 'cms', 'distance_frontiere_km', 'verdict', 'chaine'}
    if rows and not needed <= set(rows[0]):
        raise ValueError('table %s lacks the column(s) %s' % (path, ', '.join(sorted(needed - set(rows[0])))))
    return rows


def holder_of(chain: str) -> str:
    """Name the holder at the foot of a chain.

    Args:
        chain (str): a chain written 'holder > suzerain > … > sovereign'.

    Returns:
        str: the first element, or '(aucun)' for an empty chain.
    """
    return chain.split(' > ')[0].strip() or '(aucun)'


def group(rows: List[dict]) -> Dict[Tuple[str, str, str, str], List[dict]]:
    """Group the disagreements by holder, CMS state, map state and verdict, the largest series first.

    Args:
        rows (list[dict]): the table's rows.

    Returns:
        dict: (holder, CMS state, map state, verdict) to its rows, ordered by decreasing size then by name.
    """
    series: Dict[Tuple[str, str, str, str], List[dict]] = {}
    for r in rows:
        series.setdefault((holder_of(r['chaine']), r['cms'], r['carte'], r['verdict']), []).append(r)
    ordered = sorted(series.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    return OrderedDict(ordered)


def question(holder: str, cms: str, carte: str, near: bool) -> str:
    """Word the question the historian must answer for a series.

    Args:
        holder (str): the holder at the foot of the chain.
        cms (str): the state the CMS gives.
        carte (str): the state the plan gives.
        near (bool): True for a series close to the border.

    Returns:
        str: one sentence in French.
    """
    if near:
        return ('Le trait de la carte ou le CMS ? Lire dans un ouvrage à qui appartenait chaque lieu en 1400 ; si c\'est %s, le trait est à déplacer '
                '(à dire au dev), si c\'est %s, le CMS est à corriger.' % (cms, carte))
    return ('Pourquoi « %s » place-t-il ces lieux sous %s alors que la carte les met sous %s ? Lire à qui chaque lieu appartenait en 1400 ; '
            'une branche, un autre royaume ou une erreur de chaîne ?' % (holder, cms, carte))


def render(rows: List[dict], source: str) -> str:
    """Write the Markdown brief.

    Args:
        rows (list[dict]): the table's rows.
        source (str): the table's path, said at the top.

    Returns:
        str: the page.
    """
    series = group(rows)
    near_rows = [r for r in rows if r['verdict'] == NEAR]
    out = ['# Désaccords entre le CMS et le plan, regroupés par cause', '',
           'Source : `%s` — %d lieux en désaccord, %d séries, dont %d lieux près de la frontière (le trait peut être en cause).' % (
               source, len(rows), len(series), len(near_rows)), '',
           'Ce document ne décide rien : l\'historien cherche, rend son rapport, le dev tranche.', '']
    for (holder, cms, carte, verdict), members in series.items():
        near = verdict == NEAR
        farthest = max((float(r.get('distance_etat_cms_km') or 0.0) for r in members), default=0.0)
        reach = ' — jusqu\'à %.0f km de l\'État que le CMS leur donne' % farthest if farthest > 0 else ''
        out += ['## %d lieu(x) — « %s » : CMS %s, carte %s%s%s' % (len(members), holder, cms, carte, ' — près de la frontière' if near else '', reach), '',
                question(holder, cms, carte, near), '']
        out += ['- %s (à %s km de la frontière%s) — chaîne : %s' % (r['lieu'], r['distance_frontiere_km'],
                ', à %s km de l\'État du CMS' % r['distance_etat_cms_km'] if r.get('distance_etat_cms_km') else '', r['chaine']) for r in sorted(members, key=lambda r: r['lieu'])]
        out.append('')
    return '\n'.join(out)


def main() -> None:
    """Read the table given as the first argument and write the brief given as the second."""
    rows = read_table(sys.argv[1])
    with open(sys.argv[2], 'w', encoding='utf-8') as f:
        f.write(render(rows, sys.argv[1]) + '\n')
    print('%s : %d lieux, %d séries' % (sys.argv[2], len(rows), len(group(rows))))


if __name__ == '__main__':
    main()
