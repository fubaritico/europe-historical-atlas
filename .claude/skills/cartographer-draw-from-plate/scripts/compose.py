"""Compose a territory as a SURFACE, then turn it into a drawing plan: the districts and communes that carry its old limits
added and removed, a band along a river to meet a neighbour, the whole cut by its suzerain's own domain (the suzerain
minus the vassals already drawn) — so every limit with a neighbour already drawn is that neighbour's own line, anchor
for anchor. Written 2026-11-27 for the Empire of 1200 (the dev: "precision, and speed").

usage (run with /Volumes/Acer/atlas-historien/outils/py):  compose.py <spec.json> [--emit]
→ prints the checks; writes beside the spec: plan-ring.json, cities.json, plan.png, and with --emit ops.json.

The spec:
{
  "territory": {"id", "name", "rank", "status", "suzerain", "existsFrom", "existsTo", "colour", "wikidata", "cmsId"},
  "map": "<years/1200 folder>",
  "box": [w, s, e, n],                                   the picture's and the witnesses' box
  "add":    [ {"nuts": "DE939"}, {"vg": "VWG"|"GEM"|"KRS", "ars": ["0335…", …]}, {"band": "<line.json>", "km": 3},
              {"rings": "<file.json>"},
              {"vote": ["DE929", …]} ],                 the communes of these districts the territory wins by its sheets
                                                         (a majority of a commune's sheets; a commune with none
                                                         follows its neighbours) — VG250 in Germany, LAU elsewhere
  "take": ["kingdom-of-denmark"],                        sovereigns the territory may take ground from (the order of
                                                         work, point 3): their land enters the domain, and the plan
                                                         lays each of their rings again without what was taken
  "extend": true,                                        a territory already drawn: only its new ground, as more rings
  "over": ["duchy-of-franconia"],                        co-vassals laid as frames whose ground the territory may
                                                         take (placeRing carves them itself)
  "remove": [ … the same kinds … ],
  "within": "holy-roman-empire",                         the suzerain whose own domain cuts the surface
  "after": ["<folder>", …],                              plans of the same band, composed before, taken out too
  "sea_km": 40,                                          the suzerain's sea taken next to the coast (0: none)
  "holder": "principauté de Brême",                      words of the CMS territory that put a 1200 sheet INSIDE
  "neutral": ["royaume de Germanie"],                    holders that say nothing either way (shown grey)
  "tol_km": 0.1, "min_km2": 1,
  "accept": {"<sheet name>": "<why it may stay inside with no prince read>"}
}
A sheet held by a neutral holder (no prince) that falls inside stops --emit until it is researched or accepted.
A sheet whose holder has `holder` in its label must fall inside; a sheet of any other holder (not neutral) outside.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, CMS_DB  # noqa: E402

import json
import time
import math
import os
import subprocess
import sys

import shapefile
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, shape
from shapely.ops import transform, unary_union

GEO = f'{ARCHIVE}/outils/geodata/'
CMS = CMS_DB
HERE = os.path.dirname(os.path.abspath(__file__))


YEAR = 1200   # replaced by the spec's map year when a spec is composed

def year_sheets(year):
    """The city sheets of a year, from the CMS's export cut a file a year (CMS-676), under the repository's
    packages/atlas/public/content/. A year the register does not list has no sheet: said, and none returned. A year it
    lists whose file is missing is an export half written or half committed: the script stops."""
    content = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..',
                           'packages', 'atlas', 'public', 'content')
    listed = json.load(open(os.path.join(content, 'register.json')))['years']
    if year not in listed:
        print('year_sheets: no sheet at %d in the export (its years: %s)' % (year, listed), file=sys.stderr)
        return []
    path = os.path.join(content, 'years', '%d.json' % year)
    if not os.path.exists(path):
        sys.exit('year_sheets: the register lists %d but %s is missing — run the export again' % (year, path))
    return json.load(open(path))['cities']


def km_to_deg(km, lat):
    """A distance in km as degrees of longitude at a latitude (the larger of the two degrees, so a band is never thin)."""
    return km / (111.32 * max(math.cos(math.radians(lat)), 0.2))


CACHE = GEO + 'cache/'
_memo = {}


def cached(name, build):
    """A dataset read once: from memory in this process, else from its pickle on the archive disk, else built and
    pickled (2026-11-27: the NUTS file was parsed once per district and the communes reprojected for every territory —
    75 s a territory, now a few seconds). Delete the pickle to rebuild it from the source files."""
    import pickle
    if name in _memo:
        return _memo[name]
    path = CACHE + name + '.pkl'
    if os.path.exists(path):
        with open(path, 'rb') as f:
            _memo[name] = pickle.load(f)
    else:
        os.makedirs(CACHE, exist_ok=True)
        _memo[name] = build()
        with open(path, 'wb') as f:
            pickle.dump(_memo[name], f)
    return _memo[name]


def all_nuts():
    """Every NUTS 3 district: {id: geometry}, WGS 84."""
    return cached('nuts3', lambda: {f['properties']['NUTS_ID']: shape(f['geometry']) for f in
                                    json.load(open(GEO + 'gisco/NUTS_RG_01M_2021_4326_LEVL_3.geojson'))['features']})


def communes():
    """Every German commune of the VG250 (GF 4, the unit as administered): [(name, ARS, geometry)], WGS 84."""
    def build():
        from pyproj import Transformer
        to_wgs = Transformer.from_crs('EPSG:25832', 'EPSG:4326', always_xy=True).transform
        return [(sr.record['GEN'], sr.record['ARS'], transform(to_wgs, shape(sr.shape.__geo_interface__)))
                for sr in shapefile.Reader(GEO + 'bkg/vg250_ebenen_0101/VG250_GEM.shp').iterShapeRecords(
                    fields=['GEN', 'ARS', 'GF']) if sr.record['GF'] == 4]
    german = cached('vg250_gem', build)

    def build_eu():
        """The other countries' communes, GISCO LAU 2021 (EU and EFTA; © EuroGeographics, attribution)."""
        feats = json.load(open(GEO + 'gisco/LAU_RG_01M_2021_4326.geojson'))['features']
        return [(f['properties']['LAU_NAME'], f['properties']['GISCO_ID'], shape(f['geometry']).buffer(0))
                for f in feats if f['properties']['CNTR_CODE'] != 'DE' and f['geometry']]
    # Germany by the VG250 (finer), every other country by the LAU — so a duchy over Austria, Alsace or Brabant votes
    # on its own communes too (the dev, 2026-11-27: Western Europe exact, Central Europe as exact as possible)
    return german + cached('lau_eu', build_eu)


def nuts(code):
    """A NUTS 3 district, WGS 84."""
    g = all_nuts().get(code)
    if g is None:
        raise SystemExit(f'no NUTS district {code}')
    return g


def vg(layer, ars):
    """The union of VG250 units (Germany) whose ARS key starts with one of `ars`, WGS 84."""
    from pyproj import Transformer
    to_wgs = Transformer.from_crs('EPSG:25832', 'EPSG:4326', always_xy=True).transform
    polys = []
    for sr in shapefile.Reader(GEO + f'bkg/vg250_ebenen_0101/VG250_{layer}.shp').iterShapeRecords(fields=['ARS', 'GF']):
        if sr.record['GF'] != 4 or not any(sr.record['ARS'].startswith(a) for a in ars):
            continue  # GF 4: the land area with its waters, the unit as it is administered
        polys.append(shape(sr.shape.__geo_interface__))
    if not polys:
        raise SystemExit(f'no VG250 {layer} unit for {ars}')
    return transform(to_wgs, unary_union(polys))


def vote(districts, want, neutral, box):
    """The communes (VG250 in Germany, LAU elsewhere) of some NUTS districts that the territory WINS, by the CMS's 1200 sheets: a commune
    goes to the holder most of its sheets name (its own sheets only — a sheet with no prince does not vote); a commune
    with no sheet follows the majority of its neighbours already decided, round after round, until nothing moves; a
    commune still undecided stays out. Prints the count of each kind. Returns the union, WGS 84."""
    from shapely.prepared import prep
    from shapely.strtree import STRtree
    area = prep(unary_union([nuts(d) for d in districts]))
    comm = [[name, g, None] for name, _, g in communes() if area.contains(g.representative_point())]
    tree = STRtree([c[1] for c in comm])
    unknown = set()
    for name, lo, la, holder in sheets(box):
        no_prince = not holder or any(n in holder for n in neutral)
        for k in tree.query(Point(lo, la)):
            if comm[k][1].contains(Point(lo, la)):
                if no_prince:
                    unknown.add(k)
                else:
                    comm[k].append(1 if want in holder else -1)
    for k, c in enumerate(comm):
        votes = c[3:]
        if votes and sum(votes) != 0:
            c[2] = sum(votes) > 0
        elif k in unknown:
            c[2] = False  # only sheets with no prince: a place the research has not settled is never filled in
        else:
            c[2] = None
    voted = sum(1 for c in comm if c[2] is not None)
    neighbours = [[j for j in tree.query(c[1].buffer(1e-4)) if j != i] for i, c in enumerate(comm)]
    moved = True
    while moved:
        moved = False
        for i, c in enumerate(comm):
            if c[2] is not None:
                continue
            ds = [comm[j][2] for j in neighbours[i] if comm[j][2] is not None]
            if ds and sum(ds) * 2 != len(ds):
                c[2] = sum(ds) * 2 > len(ds)
                moved = True
    won = [c for c in comm if c[2]]
    print(f'  vote: {len(comm)} communes, {voted} decided by their sheets, {len(won)} won, '
          f'{sum(1 for c in comm if c[2] is None)} undecided')
    return unary_union([c[1] for c in won])


def piece(item, folder, spec=None):
    """One added or removed surface of the spec."""
    if 'vote' in item:
        return vote(item['vote'], spec['holder'], spec.get('neutral', []), spec['box'])
    if 'nuts' in item:
        return nuts(item['nuts'])
    if 'vg' in item:
        return vg(item['vg'], item['ars'])
    if 'band' in item:
        line = LineString(json.load(open(os.path.join(folder, item['band'])))['points'])
        return line.buffer(km_to_deg(item['km'], line.centroid.y))
    if 'rings' in item:
        return unary_union([Polygon(r) for r in json.load(open(os.path.join(folder, item['rings'])))['rings']])
    if 'districts_in' in item:
        # an outline from an earlier map, its straight lines replaced by real limits: every NUTS 3 district at least
        # `share` inside it (the order of work, point 5 — the 1100 Bavaria ran in straight lines to Cheb and Znojmo)
        shape_ = unary_union([Polygon(r).buffer(0) for r in
                              json.load(open(os.path.join(folder, item['districts_in'])))['rings']])
        share = item.get('share', 0.5)
        picked = [k for k, g in all_nuts().items() if g.intersects(shape_)
                  and g.intersection(shape_).area >= share * g.area]
        print(f'  districts in the earlier outline: {len(picked)} {sorted(picked)}')
        return unary_union([all_nuts()[k] for k in picked])
    raise SystemExit(f'unknown piece {item}')


def fills(doc, reg):
    """territory id → its surface (even-odd of its rings)."""
    A = doc['anchors']
    out = {}
    for c in doc['claims']:
        g = None
        for r in c['rings']:
            if len(r) < 3:
                continue
            p = Polygon([A[j] for j in r]).buffer(0)
            g = p if g is None else g.symmetric_difference(p)
        if g is not None:
            out[c['territory']] = g
    return out


def sheets(box):
    """The CMS's sheets of the map's year (YEAR, set from the spec's map) in a box: [(name, lon, lat, holder label)]."""
    import sqlite3
    db = sqlite3.connect(f'file:{CMS}?mode=ro', uri=True)
    rows = db.execute(
        "select p.name, json_extract(p.location,'$.coordinates[0]'), json_extract(p.location,'$.coordinates[1]'), "
        "coalesce(tr.name, pp.holder_name, '') from place_periods pp join places p on p.id = pp.place_id "
        "left join territories tr on tr.id = pp.under_authority_of_id where pp.deleted_at is null and pp.date_start_year <= ? "
        "and coalesce(pp.date_end_year, pp.date_start_year) >= ?", (YEAR, YEAR)).fetchall()
    w, s, e, n = box
    return [r for r in rows if r[1] is not None and w <= r[1] <= e and s <= r[2] <= n]


T0 = time.perf_counter()


def step(what):
    """One step of the composition said with its time — the dev, 2026-11-28: every step measured, to see what is slow."""
    print(f'  [compose] {what} — {time.perf_counter() - T0:.1f} s', flush=True)


def main(argv):
    """Compose, check, picture, emit."""
    spec_path = argv[1]
    folder = os.path.dirname(os.path.abspath(spec_path))
    spec = json.load(open(spec_path))
    mp = spec['map'].rstrip('/') + '/'
    global YEAR
    YEAR = json.load(open(mp + 'territories.json'))['year']   # the map's own year (was 1200, fixed 2026-12-03)
    doc = json.load(open(mp + 'territories.json'))
    reg = {p['id']: p for p in json.load(open(mp + 'registry.json'))['territories']}
    F = fills(doc, reg)
    step(f'1/6 map read: {len(F)} territories')

    surface = unary_union([piece(i, folder, spec) for i in spec['add']])
    step(f'2/6 surface of {len(spec["add"])} pieces built')
    for i in spec.get('remove', []):
        surface = surface.difference(piece(i, folder, spec))
    lord = spec['within']
    domain = F[lord]
    own = spec['territory']['id']
    if own in F:  # a territory composed again: its present surface was carved out of the lord, it is its own to redraw
        domain = unary_union([domain, F[own]]).buffer(0)
    # the order of work, point 3 (the dev, 2026-11-27): a vassal may carry its sovereign's edge into a neighbouring
    # sovereign's ground that Cliopatria drew too far — the neighbour's land is open to it, and laid again without it
    take = [t for t in spec.get('take', []) if t in F]
    for t in take:
        domain = unary_union([domain, F[t]]).buffer(0)
    # a co-vassal laid as a frame (Franconia, 27/11): its ground is open to the princes inside it — placeRing carves a
    # co-vassal itself, so nothing is emitted for it
    over = [t for t in spec.get('over', []) if t in F]
    for t in over:
        domain = unary_union([domain, F[t]]).buffer(0)
    for pid, p in reg.items():
        if p.get('suzerain') == lord and pid in F and pid != spec['territory']['id'] and pid not in over:
            domain = domain.difference(F[pid])
    # and the neighbours that are not the lord's: an overlap the map already has (the Danish × Empire one at the
    # Eider's mouth) is never handed to the new territory
    for pid, g in F.items():
        if pid not in (lord, own, *take) and reg.get(pid, {}).get('suzerain') != lord and g.intersects(domain):
            domain = domain.difference(g)
    # a band composed in one go: the outlines planned before this one (not drawn yet) are taken out as well
    for prev in spec.get('after', []):
        plan = os.path.join(os.path.dirname(folder), prev, 'plan-ring.json')
        domain = domain.difference(unary_union([Polygon(r).buffer(0) for r in json.load(open(plan))['rings']]))
    # the sea: a coastal territory takes the suzerain's sea next to its coast, as the suzerain's own outline runs offshore
    # (the dev, 2026-11-27: "make the fill bite on the sea like the outlines already there") — the land mask cuts the
    # coast at the render; an outline stopped at the shore would leave a strip of the suzerain at sea
    sea_km = spec.get('sea_km', 40)
    if sea_km:
        from shapely.geometry import box as bbox_
        w_, s_, e_, n_ = surface.bounds
        pad = km_to_deg(sea_km * 1.5, (s_ + n_) / 2)
        frame = bbox_(w_ - pad, s_ - pad, e_ + pad, n_ + pad)
        land = unary_union([g for g in all_nuts().values() if g.intersects(frame)]).buffer(0)
        sea = domain.intersection(frame).difference(land)
        # each stretch of sea to the nearest coast: cells of a Voronoi diagram of points along the coasts, this
        # territory's land against all other land in the frame
        from shapely import voronoi_polygons
        from shapely.geometry import MultiPoint
        step = km_to_deg(2, (s_ + n_) / 2)

        def samples(geom):
            pts = []
            for g in getattr(geom, 'geoms', [geom]):
                if isinstance(g, Polygon):
                    line = g.exterior
                    n = max(int(line.length / step), 4)
                    pts += [line.interpolate(k / n, normalized=True) for k in range(n)]
            return pts
        # the territory's land opened first: the thin strips two datasets leave along a coast (GISCO's coast against
        # VG250's communes) would each draw a lobe of sea
        d0 = km_to_deg(0.75, (s_ + n_) / 2)
        mine = samples(surface.intersection(land).buffer(-d0).buffer(d0))
        other = samples(land.difference(surface).intersection(frame).buffer(0))
        cells = list(voronoi_polygons(MultiPoint(mine + other), extend_to=frame).geoms)
        from shapely.strtree import STRtree as Tree
        ptree = Tree(mine + other)
        zone = unary_union([c for c in cells
                            if any(k < len(mine) and c.contains((mine + other)[k]) for k in ptree.query(c))])
        bite = sea.intersection(zone).intersection(surface.buffer(km_to_deg(sea_km, (s_ + n_) / 2)))
        # an opening: the teeth the point-by-point sharing leaves where two coasts face each other (Hadeln, 27/11)
        # are cut — no stretch of sea thinner than ~1.5 km is kept
        d = km_to_deg(0.75, (s_ + n_) / 2)
        bite = bite.buffer(-d).buffer(d).intersection(sea)
        if not bite.is_empty:
            surface = unary_union([surface, bite]).buffer(0)
            print(f'  sea taken offshore: {round(bite.area * 111.32 * 111.32 * math.cos(math.radians((s_ + n_) / 2)))} km²')
    surface = surface.intersection(domain)
    step('3/6 domain cut (suzerain, frames, sea)')
    # a territory already drawn, EXTENDED (Thuringia into the Franconian frame, 28/11): only the ground it does not hold
    # yet is planned, laid as more rings of it (no create) — placeRing carves it out of the frame
    if spec.get('extend') and own in F:
        surface = surface.difference(F[own]).buffer(0)
    parts = [g for g in getattr(surface, 'geoms', [surface]) if isinstance(g, Polygon)]
    lat = surface.centroid.y
    tol = km_to_deg(spec.get('tol_km', 0.1), lat)
    min_area = spec.get('min_km2', 1) / (111.32 * 111.32 * math.cos(math.radians(lat)))
    rings, dropped = [], []
    for g in sorted(parts, key=lambda g: -g.area):
        if g.area < min_area:
            dropped.append(round(g.area * 111.32 * 111.32 * math.cos(math.radians(lat)), 2))
            continue
        ring = [tuple(c) for c in g.exterior.simplify(tol, preserve_topology=True).coords][:-1]
        rings.append(ring)
        big = [h for h in g.interiors if Polygon(h).area >= min_area]
        if big:
            print(f'  HOLES over {spec.get("min_km2", 1)} km² inside, filled by the outline: {len(big)} at '
                  f'{[tuple(round(v, 2) for v in Polygon(h).representative_point().coords[0]) for h in big]}')
    print(f"{spec['territory']['id']}: {len(rings)} ring(s) of {[len(r) for r in rings]} points; pieces dropped under "
          f"{spec.get('min_km2', 1)} km²: {dropped}")
    step(f'4/6 {len(rings)} ring(s) simplified')

    # placeRing (CARTO-584) takes an anchor within 1 m as that anchor, and refuses two positions on one anchor: a point
    # within 1.5 m of a map anchor another point of the ring already takes, or of the point kept before it, is dropped
    from shapely.strtree import STRtree
    anchors = [Point(x, y) for x, y in doc['anchors'] if x is not None]
    atree = STRtree(anchors)
    one_m = 1.5 / 111320 / math.cos(math.radians(lat))
    cleaned, dropped_pts = [], 0
    for ring in rings:
        taken, out = set(), []
        for p in ring:
            near = [k for k in atree.query(Point(p).buffer(one_m)) if anchors[k].distance(Point(p)) <= one_m]
            if (near and near[0] in taken) or (out and math.dist(out[-1], p) <= one_m):
                dropped_pts += 1
                continue
            taken.update(near)
            out.append(p)
        if out and math.dist(out[0], out[-1]) <= one_m:
            out.pop()
            dropped_pts += 1
        cleaned.append(out)
    rings = cleaned
    if dropped_pts:
        print(f'  points dropped as doubles of an anchor (under 1.5 m): {dropped_pts}')
    # the shared stretches: how many of the planned points are an anchor of the map already (the Pen reuses them)
    A = {(round(x, 9), round(y, 9)) for x, y in doc['anchors'] if x is not None}
    shared = sum(1 for r in rings for p in r if (round(p[0], 9), round(p[1], 9)) in A)
    print(f'  points on an existing anchor (shared borders): {shared}')

    # the witnesses
    whole = unary_union([Polygon(r) for r in rings]) if rings else Polygon()
    want, neutral = spec['holder'], spec.get('neutral', [])
    cities, wrong, grey_in = [], [], []
    for name, lo, la, holder in sheets(spec['box']):
        inside = whole.contains(Point(lo, la))
        if want in holder:
            ok, col = inside, '#1a9a3a'
        elif any(n in holder for n in neutral) or not holder:
            if inside:
                grey_in.append(name)
            cities.append({'name': name, 'lon': lo, 'lat': la, 'colour': '#8a8a8a'})
            continue
        else:
            ok, col = not inside, '#d0202a'
        if not ok:
            wrong.append(f'{name} ({holder[:40]})')
            col = '#ff00ff'
        cities.append({'name': name, 'lon': lo, 'lat': la, 'colour': col})
    print(f'  witnesses wrong: {wrong or "none"}')
    print(f'  sheets held by the king alone, now inside: {len(grey_in)} {grey_in[:12]}')
    # A sheet that names no prince, inside the outline, is a question for the research, not a point to draw over
    # (the dev, 2026-11-27, CARTO-585: Wistedt, Aschwarden, Wiemsdorf drawn into Bremen on a witness line) — the plan
    # is not emitted until each is settled or the spec lists it in "accept", with why.
    accepted = set(spec.get('accept', {}))
    # a sheet a running backfill is researching (its list of sheets) is accepted, said, and measured again at its end
    for lst in spec.get('accept_in', []):
        pending = {x['name'] for x in json.load(open(lst))}
        named = [n for n in grey_in if n in pending]
        if named:
            print(f'  accepted while {os.path.basename(os.path.dirname(os.path.dirname(lst)))} researches them: {len(named)}')
        accepted |= set(named)
    # a duchy laid as a FRAME (the dev, 2026-11-27: "on the map we cannot have holes"): the lands with no lord read are
    # the frame's until the research gives them one — accepted whole, with the frame's reason, and said
    if spec.get('accept_all'):
        print(f'  accepted as the frame\'s ({spec["accept_all"]}): {len(grey_in)}')
        accepted |= set(grey_in)
    blocking = [n for n in grey_in if n not in accepted]
    if blocking and '--emit' in argv:
        print(f'  REFUSED: {len(blocking)} sheet(s) with no prince inside the outline — research them, or list each '
              'in the spec\'s "accept": {"<name>": "<why>"}')
        argv = [a for a in argv if a != '--emit']

    json.dump({'rings': [list(map(list, r)) for r in rings]}, open(os.path.join(folder, 'plan-ring.json'), 'w'))
    json.dump(cities, open(os.path.join(folder, 'cities.json'), 'w'), ensure_ascii=False)
    step('5/6 witnesses checked')
    # No shell (a path with a space or a sign of the shell broke the line); its exit status is still not read, as before.
    subprocess.run(  # noqa: PLW1510
        [f'{ARCHIVE}/outils/py', f'{HERE}/preview.py', ','.join(map(str, spec['box'])), f'{folder}/plan.png',
         '--map', mp, '--min-up', '1e12', '--lines', f'{folder}/plan-ring.json', '--cities', f'{folder}/cities.json',
         '--px', '1800'],
        stdout=subprocess.DEVNULL)
    step('6/6 picture drawn')
    print(f'  picture: {folder}/plan.png')
    if '--emit' in argv:
        ops = ([] if spec.get('extend') else [['create', spec['territory']]]) + \
            [['ring', spec['territory']['id'], list(map(list, r))] for r in rings]
        # each neighbouring sovereign the territory took ground from: its rings under the new outline taken away and laid
        # again without that ground — their new edge runs on the territory's own points, so the border is shared
        A_ = doc['anchors']
        claims = {c['territory']: c['rings'] for c in doc['claims']}
        for t in take:
            for r in claims.get(t, []):
                if len(r) < 3:
                    continue
                poly = Polygon([A_[j] for j in r]).buffer(0)
                if poly.intersection(whole).area < min_area:
                    continue
                rest = poly.difference(whole)
                ops.append(['unring', t, [list(A_[j]) for j in r]])
                for g in getattr(rest, 'geoms', [rest]):
                    if isinstance(g, Polygon) and g.area >= min_area:
                        ops.append(['ring', t, [list(c) for c in g.exterior.coords][:-1]])
                print(f'  {t}: one ring laid again without the ground taken '
                      f'({round(poly.intersection(whole).area * 111.32 * 111.32 * math.cos(math.radians(lat)))} km²)')
        json.dump(ops, open(os.path.join(folder, 'ops.json'), 'w'))
        step(f'ops.json written: {len(ops)} operations')
        print(f'  ops.json: {len(ops)} operations')


if __name__ == '__main__':
    main(sys.argv)
