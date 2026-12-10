"""The two-way check of the CMS against a country traced on a map (read-only): the places the map puts INSIDE the country,
and who the CMS says holds them; and the places the CMS says belong to it, and where the map puts them.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py controle_cadre.py <country.json> --year 1400 --polity Portugal [--band-km 5] [--db <cms.db>]

country.json is what suivre_ligne.py writes (`ringLonLat`). A place is `dedans` when it lies inside the ring by more than
`--band-km` from the border, `dehors` when outside by more than that, `indéterminé` inside the band (the map cannot say:
calibration error plus the width of the printed line — never called right or wrong). For each place of the year the chain
of effective hierarchy links is climbed from its holder's title to a sovereign title (`titles.sovereign`); the place is
CONFORME when a territory name of the chain contains --polity, CONTRADICTION otherwise. Prints the counts and the
contradictions in both directions. Reads packages/cms/cms.db read-only; writes nothing. numpy not needed; shapely is.
"""
import argparse
import json
import math
import os
import sqlite3
import sys

from shapely.geometry import Point, Polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan_geo as PG  # noqa: E402

DB = '/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db'


def to_km(lon: float, lat: float):
    """Convert a point to the working plane (Web Mercator, plan_geo.py) — « km » of the plane, not true kilometres.

    Args:
        lon (float): longitude in degrees.
        lat (float): latitude in degrees.

    Returns:
        tuple: (x km, y km) of the plane.
    """
    return PG.to_plane(lon, lat)


def km_polygon(ring_lonlat) -> Polygon:
    """Build a country polygon in the working plane.

    Args:
        ring_lonlat (Iterable): (lon, lat) vertices.

    Returns:
        shapely.geometry.Polygon | MultiPolygon: repaired with buffer(0) when the ring crossed itself.
    """
    return PG.polygon(ring_lonlat)


def classify(lon: float, lat: float, poly_km: Polygon, band_km: float) -> str:
    """Place a point against a country, with an uncertainty band.

    Args:
        lon (float): longitude in degrees.
        lat (float): latitude in degrees.
        poly_km (shapely.geometry.base.BaseGeometry): the country in the working plane.
        band_km (float): half-width of the band along the border, in TRUE km (scaled to the plane at the point's latitude).

    Returns:
        str: 'dedans', 'dehors', or 'indéterminé' within `band_km` of the border on either side.
    """
    p = Point(*to_km(lon, lat))
    if poly_km.boundary.distance(p) <= band_km * PG.scale_at(lat):
        return 'indéterminé'
    return 'dedans' if poly_km.contains(p) else 'dehors'


def climb(db, title_id: int, year: int, limit: int = 12) -> list:
    """List the territory names from a holder's title up the effective links to a sovereign title.

    Args:
        db (sqlite3.Connection): the CMS database, read-only.
        title_id (int): the holder's title.
        year (int): the links must cover this year.
        limit (int): safety cap on the length (default 12); a cycle or a missing link also ends the climb.

    Returns:
        list[str]: territory names, holder first, sovereign last.
    """
    names, seen, tid = [], set(), title_id
    while tid and tid not in seen and len(names) < limit:
        seen.add(tid)
        row = db.execute('select tr.name, t.sovereign from titles t left join territories tr on tr.id = t.territory_id '
                         'where t.id = ?', (tid,)).fetchone()
        if not row:
            break
        names.append(row[0] or '?')
        if row[1]:
            break
        link = db.execute("select suzerain_id from hierarchy_links where vassal_id = ? and nature = 'effective' and deleted_at is null "
                          'and date_start_year <= ? and (date_end_year is null or date_end_year >= ?) order by date_start_year desc',
                          (tid, year, year)).fetchone()
        tid = link[0] if link else None
    return names


def main() -> None:
    """Run the two-way check of the CMS against one country traced on a map and print the counts and the contradictions.

    Usage: see the module docstring. Reads the CMS read-only, writes nothing.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('country')
    ap.add_argument('--year', type=int, required=True)
    ap.add_argument('--polity', required=True, help='a word of the polity as the CMS names its territory (Portugal)')
    ap.add_argument('--band-km', type=float, default=5.0)
    ap.add_argument('--db', default=DB)
    a = ap.parse_args()
    ring = json.load(open(a.country))['ringLonLat']
    poly = km_polygon(ring)
    db = sqlite3.connect('file:%s?mode=ro' % a.db, uri=True)
    rows = db.execute("select p.id, p.name, p.location, pp.holder_name, pp.holder_title_id from place_periods pp "
                      "join places p on p.id = pp.place_id where pp.date_start_year = ? and pp.deleted_at is null "
                      "and p.deleted_at is null", (a.year,)).fetchall()
    counts = {}
    inside_wrong, outside_claimed = [], []
    for pid, name, loc, holder, title_id in rows:
        lon, lat = json.loads(loc)['coordinates'][:2]
        where = classify(lon, lat, poly, a.band_km)
        chain = climb(db, title_id, a.year) if title_id else []
        conform = any(a.polity.lower() in (n or '').lower() for n in chain)
        if where == 'dedans' or (where == 'dehors' and conform):
            key = (where, 'CONFORME' if conform else ('SANS CHAÎNE' if not chain else 'CONTRADICTION'))
            counts[key] = counts.get(key, 0) + 1
        if where == 'dedans' and not conform:
            inside_wrong.append((name, round(lon, 2), round(lat, 2), holder, chain))
        if where == 'dehors' and conform:
            outside_claimed.append((name, round(lon, 2), round(lat, 2), holder, chain))
    print('Contrôle %s %d — la carte : %d lieux examinés' % (a.polity, a.year, len(rows)))
    for key in sorted(counts):
        print('  %-9s %-14s %d' % (key[0], key[1], counts[key]))
    print('\nDANS le pays sur la carte, tenus ailleurs selon le CMS (%d) :' % len(inside_wrong))
    for name, lon, lat, holder, chain in inside_wrong[:40]:
        print('  %-28s (%6.2f, %5.2f)  tenu par %s — chaîne : %s' % (name, lon, lat, holder, ' > '.join(chain) or '(aucune)'))
    print('\nHORS du pays sur la carte, tenus par lui selon le CMS (%d) :' % len(outside_claimed))
    for name, lon, lat, holder, chain in outside_claimed[:40]:
        print('  %-28s (%6.2f, %5.2f)  tenu par %s — chaîne : %s' % (name, lon, lat, holder, ' > '.join(chain)))
    sys.exit(0)


if __name__ == '__main__':
    main()
