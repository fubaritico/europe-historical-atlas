"""Witnesses: cities whose state is DECIDED, which the plan must respect — the border moves, never the city.

A plan drawn from a plate and joined (raccord_frontieres.py) is the plate's opinion of every border. Research and the dev's own choice then
settle some cities (« Orihuela is Aragon's », « Gibraltar is Granada's »): each such city is a WITNESS. After the join and before the sea is
bitten, every witness is brought inside its state, with a margin: the land around it (a disc of `margin_km`) goes to its state, joined to
that state by a corridor of the same width so that it is no enclave. Only the land of the OTHER states moves; the coast is not touched.

A witness too far from its state to be reached by a corridor of `max_bridge_km` is not forced: the run stops and names it — a city 80 km
from the state the dev chose is a mistake of the choice or of the plan, to be decided, never papered over with a long strip.

Input: the dev's decisions, one line each, « <place> : la carte dit <state>, le choix du dev <state> » (what the research report writes), and the
place's coordinates read from the CMS (read-only; exactly one place by that name, else an error). Pure functions on shapely geometries in the
working plane (plan_geo.py); thresholds are plane units — the caller scales true km with `Plane`.
"""
import re
import sqlite3
from typing import Dict, List, Optional, Tuple

from shapely.geometry import LineString, Point
from shapely.geometry.base import BaseGeometry
from shapely.ops import nearest_points, unary_union

LINE = re.compile(r'^(.+?) : la carte dit (.+?), le choix du dev (.+?)\s*$')


class WitnessError(Exception):
    """A witness cannot be honoured, or its decision cannot be read; the message names the place and the figure."""


def read_decisions(path: str) -> List[Tuple[str, str, str]]:
    """Read the dev's decisions.

    Args:
        path (str): a text file, one « <place> : la carte dit <state>, le choix du dev <state> » per line; blank lines are skipped.

    Returns:
        list[tuple]: (place name, state the map said, state the dev chose), as written.

    Raises:
        WitnessError: on a non-blank line that does not read so — a decision is never guessed.
    """
    out = []
    with open(path, encoding='utf-8') as f:
        for n, raw in enumerate(f, 1):
            if not raw.strip():
                continue
            m = LINE.match(raw)
            if not m:
                raise WitnessError('%s line %d is not a decision: %r' % (path, n, raw.strip()))
            out.append((m.group(1), m.group(2), m.group(3)))
    return out


def state_code(word: str, states: List[dict]) -> str:
    """Find the code of the state a decision names.

    Args:
        word (str): the state as the dev's line writes it (« Castille », « Grenade »).
        states (list[dict]): the spec's states, each with 'code' and 'name' (« couronne de Castille »).

    Returns:
        str: the code of the one state whose name contains the word, ignoring case.

    Raises:
        WitnessError: when none or more than one state matches.
    """
    hits = [s['code'] for s in states if word.strip().lower() in s['name'].lower()]
    if len(hits) != 1:
        raise WitnessError('the state « %s » matches %d of the spec\'s states' % (word, len(hits)))
    return hits[0]


def locate(db: sqlite3.Connection, name: str, year: int) -> Tuple[float, float]:
    """Read a place's coordinates from the CMS.

    Args:
        db (sqlite3.Connection): the base, read-only.
        name (str): the place's exact name.
        year (int): the place must have a sheet starting that year.

    Returns:
        tuple: (lon, lat).

    Raises:
        WitnessError: when no place, or more than one, carries that name with a sheet that year.
    """
    import json
    rows = db.execute('select distinct p.id, p.location from places p join place_periods pp on pp.place_id = p.id '
                      'where p.name = ? and pp.date_start_year = ? and pp.deleted_at is null and p.deleted_at is null', (name, year)).fetchall()
    if len(rows) != 1:
        raise WitnessError('« %s » names %d places with a sheet in %d: the decision cannot be placed' % (name, len(rows), year))
    lon, lat = json.loads(rows[0][1])['coordinates'][:2]
    return lon, lat


def owner(point: Point, polys: Dict[str, BaseGeometry]) -> Optional[str]:
    """Say which state contains a point.

    Args:
        point (Point): a point of the plane.
        polys (dict): state code to its polygon.

    Returns:
        str | None: the code, or None when no state contains it.
    """
    return next((c for c, g in polys.items() if g.contains(point)), None)


def apply(polys: Dict[str, BaseGeometry], witnesses: List[dict], margin: float, max_bridge: float) -> Tuple[Dict[str, BaseGeometry], List[dict]]:
    """Bring every witness inside its state, with a margin, moving only the land of the other states.

    Args:
        polys (dict): state code to its polygon in the plane, disjoint.
        witnesses (list[dict]): each {'name', 'point' (a shapely Point of the plane), 'state' (the code it must be in)}.
        margin (float): the radius of the land that goes with a witness, in plane units.
        max_bridge (float): the longest corridor from a witness to its state, in plane units; a witness farther than that stops the run.

    Returns:
        tuple: (state code to its polygon, one dict per witness: 'name', 'state', 'was' (the state that held it, or None), 'bridge' (the corridor's
            length in plane units, 0 when the city was already inside its state), 'moved' (the area that changed state, plane units), 'from' (the states that lost land)).

    Raises:
        WitnessError: a witness whose state is unknown, or farther from it than `max_bridge`, or still outside its state after the move.
    """
    out = dict(polys)
    report = []
    for w in witnesses:
        target, pt = w['state'], w['point']
        if target not in out:
            raise WitnessError('%s: the state %s is not in the plan' % (w['name'], target))
        was = owner(pt, out)
        disc = pt.buffer(margin)
        if was == target and out[target].buffer(-margin).contains(pt):
            report.append({'name': w['name'], 'state': target, 'was': was, 'bridge': 0.0, 'moved': 0.0, 'from': []})
            continue                                     # already inside its state, farther from the border than the margin
        bridge = 0.0
        patch = disc
        if was != target:
            a, b = nearest_points(pt, out[target])
            bridge = a.distance(b)
            if bridge > max_bridge:
                raise WitnessError('%s: the city is %.1f km (plane) from the state chosen for it, beyond %.1f: decide it' % (w['name'], bridge, max_bridge))
            reach = max(2 * margin, bridge)
            chord = out[target].boundary.intersection(b.buffer(reach))          # the stretch of the state's border nearest the city
            patch = unary_union([disc, chord]).convex_hull.buffer(0).difference(out[target]).buffer(0)     # a wedge from that stretch to the city: the border slopes to it
        window = patch.buffer(4 * margin)                       # everything below is done inside this window: a witness moves a border locally
        local = {c: g.intersection(window).buffer(0) for c, g in out.items()}
        land = unary_union(list(local.values()))
        grown = (unary_union([local[target], patch]).buffer(margin / 2).buffer(-margin / 2).buffer(0)
                 .intersection(unary_union([land, patch]).buffer(0)).intersection(window).buffer(0))        # rounded where the wedge meets the border
        taken = {c: local[c].intersection(grown).area for c in out if c != target}
        for c in taken:
            out[c] = out[c].difference(grown).buffer(0)
        before = out[target].area
        out[target] = unary_union([out[target], grown]).buffer(0)
        if not out[target].buffer(CHECK_TOL).contains(pt):
            raise WitnessError('%s: the city is still outside %s after the move' % (w['name'], target))
        report.append({'name': w['name'], 'state': target, 'was': was, 'bridge': bridge, 'moved': sum(taken.values()),
                       'from': sorted(c for c, v in taken.items() if v > 1e-6), 'added': out[target].area - before})
    return out, report


CHECK_TOL = 1e-6      # a point this close to a polygon is inside it, for the check after a move


def describe(report: List[dict], plane_scale: float = 1.0) -> List[str]:
    """Write the witnesses' report as lines for the plan's `rapport.txt`.

    Args:
        report (list[dict]): the second value `apply` returns.
        plane_scale (float): plane kilometres per true kilometre; lengths are divided by it and areas by its square (default 1.0).

    Returns:
        list[str]: the lines, in French; a witness that did not move the border is said so.
    """
    moved = [r for r in report if r['moved'] > 0 or r['bridge'] > 0]
    lines = ['Témoins (villes dont l\'État est décidé) : %d, dont %d ont déplacé un trait' % (len(report), len(moved))]
    for r in report:
        if r['moved'] > 0 or r['bridge'] > 0:
            lines.append('  %-30s de %s vers %s : à %.1f km de son État, %.0f km2 changent d\'État (pris à %s)' % (
                r['name'], r['was'] or 'aucun État', r['state'], r['bridge'] / plane_scale, r['moved'] / plane_scale ** 2, ', '.join(r['from']) or '—'))
        else:
            lines.append('  %-30s déjà dans %s, à plus que la marge du trait' % (r['name'], r['state']))
    return lines
