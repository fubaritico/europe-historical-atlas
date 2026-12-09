"""The zone of influence (files/plans/evidence-system.md § 2, principle 12; the dev, 2026-12-06): a place with no holder
read at the place itself takes, from the nearest place whose holder IS read there, its country (the sovereign at the
top of its chain of homage) within one distance and its direct vassal of the sovereign (the n-1) within a shorter one —
never its immediate lord. The two distances are measured on the year's own base, never typed: the farthest band up to
which the nearest read place agrees at least 9 times in 10.

  python3 -I influence.py measure <year>     the agreement table and the two distances, from the base (read only)

Used as a module by rattrapage.py and the zone preparers: `read_places`, `thresholds`, `deduce`.
"""
import json
import math
import sqlite3
import sys

DB = 'file:/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db?mode=ro'
BANDS = (5, 10, 15, 20, 30, 50)
AGREEMENT = 0.9
# Two read places of different countries whose distances differ by less than this share are a border case: hatched
BORDER_RATIO = 1.25
# A band of fewer places than this measures nothing: it stops the walk outwards
MIN_PLACES = 30


def km(a, b):
    """Great-circle distance between two (lon, lat) points.

    :param a: (lon, lat) in degrees
    :param b: (lon, lat) in degrees
    :returns: the distance in kilometres
    """
    lo1, la1, lo2, la2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def chain_of(title, links):
    """The chain of homage of a title, up to the top.

    :param title: a title id
    :param links: vassal title → list of (rank, suzerain title), rank 0 for an effective bond
    :returns: the titles from `title` to the top, a cycle cut where it closes
    """
    chain, seen = [title], {title}
    while links.get(chain[-1]):
        up = sorted(links[chain[-1]])[0][1]
        if up in seen:
            break
        seen.add(up)
        chain.append(up)
    return chain


def read_places(db, year):
    """Every place of the year whose holder is read at the place itself, with its country and its n-1.

    A line is read at the place when it names a holder, is not given « by district », and is not a deduction
    (« source requise »). Places whose chain does not reach a title marked sovereign are left out: their country is
    not known.

    :param db: the base, open read-only
    :param year: the year of the sheets
    :returns: dicts {place, qid, name, lonlat, title, n1, country, line: {source, where, quotation}}
    """
    links = {}
    for vassal, suzerain, nature in db.execute(
            '''select vassal_id, suzerain_id, nature from hierarchy_links where deleted_at is null and suzerain_id is not null
               and date_start_year <= ? and (date_end_year is null or date_end_year >= ?)''', (year, year)):
        links.setdefault(vassal, []).append((0 if nature == 'effective' else 1, suzerain))
    sovereign = {i for (i,) in db.execute('select id from titles where sovereign = 1 and deleted_at is null')}
    rows = db.execute(
        '''select pp.place_id, p.wikidata, p.name, p.location, pp.holder_title_id, t.source_id, t."where", t.quotation
           from place_periods pp join places p on p.id = pp.place_id
           join place_periods_testimonies t on t._parent_id = pp.id
           where pp.date_start_year = ? and pp.deleted_at is null and p.deleted_at is null and pp.holder_title_id is not null
             and t.holder_qid is not null and coalesce(t.by_district, 0) = 0
             and (t."where" is null or t."where" not like 'source requise%')
           order by pp.place_id, t._order''', (year,)).fetchall()
    out, seen = [], set()
    for place, qid, name, location, title, source, where, quotation in rows:
        if place in seen:
            continue
        seen.add(place)
        chain = chain_of(title, links)
        if chain[-1] not in sovereign:
            continue
        out.append({'place': place, 'qid': qid, 'name': name, 'lonlat': tuple(json.loads(location)['coordinates']),
                    'title': title, 'country': chain[-1], 'n1': chain[-2] if len(chain) >= 2 else chain[-1],
                    'line': {'source': source, 'where': where, 'quotation': quotation}})
    return out


def nearest(lonlat, points, exclude=None):
    """The read places around a point, nearest first.

    :param lonlat: (lon, lat)
    :param points: read places as `read_places` gives them
    :param exclude: a place id to skip (the point's own place)
    :returns: list of (km, point), sorted by distance
    """
    return sorted(((km(lonlat, p['lonlat']), p) for p in points if p['place'] != exclude), key=lambda x: x[0])


def agreement(points):
    """How often the nearest read place has the same country and the same n-1, by distance band.

    :param points: read places as `read_places` gives them
    :returns: list of {band, places, country, n1}, the two shares between 0 and 1
    """
    bands = {b: [0, 0, 0] for b in BANDS + (math.inf,)}
    for p in points:
        around = nearest(p['lonlat'], points, exclude=p['place'])
        if not around:
            continue
        d, q = around[0]
        band = next(b for b in bands if d <= b)
        bands[band][0] += 1
        bands[band][1] += q['country'] == p['country']
        bands[band][2] += q['n1'] == p['n1']
    return [{'band': b, 'places': n, 'country': c / n if n else None, 'n1': v / n if n else None}
            for b, (n, c, v) in bands.items()]


def thresholds(table):
    """The two distances of the year: the farthest band reached outwards while every band agrees 9 times in 10.

    :param table: what `agreement` returns
    :returns: {country: km, n1: km}, 0 when even the first band falls short
    """
    out = {}
    for key in ('country', 'n1'):
        reach = 0
        for row in table:
            if row['band'] == math.inf or row['places'] < MIN_PLACES or row[key] < AGREEMENT:
                break
            reach = row['band']
        out[key] = reach
    return out


def deduce(lonlat, points, limits, exclude=None):
    """The holder a place takes from its zone of influence.

    :param lonlat: the place's (lon, lat)
    :param points: read places as `read_places` gives them
    :param limits: the year's distances, as `thresholds` gives them
    :param exclude: the place's own id, if it is in the base
    :returns: {title, rank: 'n-1'|'country'|'uncertain', neighbour, km, line, rival}, or None with no read place at all.
        `uncertain` when the nearest read place is beyond the country's distance, or when a read place of another
        country lies nearly as close (a border town): the country of the nearest is still given, the belonging hatched.
    """
    around = nearest(lonlat, points, exclude=exclude)
    if not around:
        return None
    d, near = around[0]
    rival = next(((e, q) for e, q in around[1:] if q['country'] != near['country']), None)
    border = rival is not None and rival[0] <= max(d, 1.0) * BORDER_RATIO
    if d <= limits['n1'] and not border:
        rank, title = 'n-1', near['n1']
    elif d <= limits['country'] and not border:
        rank, title = 'country', near['country']
    else:
        rank, title = 'uncertain', near['country']
    return {'title': title, 'rank': rank, 'neighbour': near, 'km': round(d, 1), 'line': near['line'],
            'rival': rival and {'name': rival[1]['name'], 'km': round(rival[0], 1)}}


def main(argv):
    """`measure <year>`: print the agreement table and the year's two distances."""
    if len(argv) != 3 or argv[1] != 'measure':
        sys.exit('usage: python3 -I influence.py measure <year>')
    year = int(argv[2])
    points = read_places(sqlite3.connect(DB, uri=True), year)
    table = agreement(points)
    print('%d lieux dont le détenteur est lu au lieu même et dont la chaîne monte à un souverain' % len(points))
    for row in table:
        band = '∞' if row['band'] == math.inf else '%g' % row['band']
        if row['places']:
            print('  voisin lu ≤ %4s km : %5d lieux — même pays %3.0f %%, même n-1 %3.0f %%'
                  % (band, row['places'], 100 * row['country'], 100 * row['n1']))
    limits = thresholds(table)
    print('distances de %d : le pays jusqu’à %g km, le n-1 jusqu’à %g km' % (year, limits['country'], limits['n1']))


if __name__ == '__main__':
    main(sys.argv)
