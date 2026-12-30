"""The two-way check of the CMS against EVERY state read off the plate at once, as one picture and one list.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py montrer_peninsule.py <dir> <out.png> --year 1400 --portugal p.json --castille c.json --aragon a.json --navarre n.json --grenade g.json

States overlap where two printed outlines meet or one outline contains another (Castile's yellow outline encloses Granada):
they are made disjoint in the order Granada, Navarre, Portugal, Aragon, then Castile (Castile minus the others). Each place of the
CMS for the year is placed by its coordinates in a state of the map ('indéterminé' within --band-km of any border), and the state
the CMS gives it is the territory at the top of its chain of « sous l'autorité de » elements. Each dot is coloured by the state THE CMS gives; the
background is coloured by the state THE MAP gives; a dot ringed in black and named is a disagreement. Writes the picture and
<out>.txt, the list. Reads packages/cms/cms.db read-only. numpy, pillow, shapely.
"""
import argparse
import json
import os
import sqlite3
import sys

from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '../../research-bulk-entry/scripts'))
import base_periodes as BP  # noqa: E402
import controle_cadre as K  # noqa: E402
import plan_geo as PG  # noqa: E402
import montrer_pays as M  # noqa: E402

FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'
STATES = {  # code: (name, colour, words of the CMS territory name at the top of a chain)
    'PRT': ('Portugal', (220, 40, 40), ('portugal',)),
    'CAS': ('Castille-León', (40, 90, 220), ('castille', 'león', 'leon')),
    'ARA': ('Aragon', (240, 170, 20), ('aragon',)),
    'NAV': ('Navarre', (30, 160, 80), ('navarre',)),
    'GRA': ('Grenade', (150, 60, 190), ('grenade',)),
}
OTHER = (110, 110, 110)
QIDS = {'PRT': 'Q45670', 'CAS': 'Q217196', 'ARA': 'Q199442', 'NAV': 'Q200262', 'GRA': 'Q238445'}   # Wikidata of each state, the frame's expectedMacroQid


def disjoint(polys: dict) -> dict:
    """Make the states disjoint: each keeps what it covers, in priority order Granada, Navarre, Portugal, Aragon, Castile (Castile receives the rest).

    Args:
        polys (dict): state code ('GRA', 'NAV', 'PRT', 'ARA', 'CAS') to a shapely geometry in km.

    Returns:
        dict: the same keys, geometries with the overlaps removed.
    """
    out, taken = {}, None
    for code in ('GRA', 'NAV', 'PRT', 'ARA', 'CAS'):
        p = polys[code] if taken is None else polys[code].difference(taken)
        out[code] = p
        taken = p if taken is None else unary_union([taken, p])
    return out


def state_of(chain) -> str:
    """Name the state at the top of a CMS chain.

    Args:
        chain (list[str]): territory names from the holder up to the sovereign, as returned by controle_cadre.climb.

    Returns:
        str: a code of STATES, 'AUTRE' when the top territory is none of the five, 'SANS' when the chain is empty.
    """
    if not chain:
        return 'SANS'
    top = (chain[-1] or '').lower()
    for code, (_, _, words) in STATES.items():
        if any(w in top for w in words):
            return code
    return 'AUTRE'


def place_on_map(lon: float, lat: float, polys: dict, band_km: float) -> str:
    """Say which state of the map contains a point.

    Args:
        lon (float): longitude in degrees.
        lat (float): latitude in degrees.
        polys (dict): state code to a disjoint geometry in km (see `disjoint`).
        band_km (float): width of the uncertainty band around every border, in TRUE km (scaled to the plane at the place's latitude).

    Returns:
        str: a state code; 'IND' within `band_km` of any border (the map cannot say); 'HORS' in no state.
    """
    p = Point(*K.to_km(lon, lat))
    if any(g.boundary.distance(p) <= band_km * PG.scale_at(lat) for g in polys.values()):
        return 'IND'
    for code, g in polys.items():
        if g.contains(p):
            return code
    return 'HORS'


def render(polys: dict, out_png: str, year: int, crop: str = '-11,35.5,5,45', px_wide: int = 2000, band_km: float = 5.0, near_km: float = 15.0) -> dict:
    """Set every place of the CMS for a year against the states of a plan and write the picture, the list and the table.

    Args:
        polys (dict): state code ('PRT', 'CAS', 'ARA', 'NAV', 'GRA') to its disjoint geometry in the working plane (plan_geo.py) — the plan as it will be laid, not the raw traces.
        out_png (str): the picture's path; the list (.txt), the table of disagreements (.tsv) and the frame of every place (cadre-lieux.tsv) are written beside it.
        year (int): the year whose places are read from the CMS (read-only).
        crop (str): 'west,south,east,north' in degrees (default the peninsula).
        px_wide (int): the picture's width in pixels (default 2000).
        band_km (float): a place this close to a border is not judged (default 5.0, the calibration's worst error).
        near_km (float): a disagreement closer than this to the border is 'near': the trace may be at fault as well as the CMS (default 15.0).

    Returns:
        dict: {'total', 'agree', 'disagree', 'near', 'far'} counts of the places on the map.
    """
    relief, frame = M.load_relief(1)
    w, s, e, n = [float(v) for v in crop.split(',')]
    x0, y0 = frame.to_px(w, n)
    x1, y1 = frame.to_px(e, s)
    view = relief.crop((int(x0), int(y0), int(x1) + 1, int(y1) + 1))
    ratio = px_wide / view.width
    img = view.resize((px_wide, int(view.height * ratio)), Image.BICUBIC).convert('RGBA')

    def px(lon, lat):
        """Project a (lon, lat) to the cropped, resized picture.

        Args:
            lon (float): longitude in degrees.
            lat (float): latitude in degrees.

        Returns:
            tuple: (x, y) in the picture's pixels.
        """
        x, y = frame.to_px(lon, lat)
        return (x - int(x0)) * ratio, (y - int(y0)) * ratio

    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for code, g in polys.items():
        colour = STATES[code][1]
        for part in (list(g.geoms) if g.geom_type == 'MultiPolygon' else [g]):
            pts = [px(*PG.to_deg(x, y)) for x, y in part.exterior.coords]
            d.polygon(pts, fill=colour + (70,))
            d.line(pts + [pts[0]], fill=colour + (255,), width=3)
    img = Image.alpha_composite(img, layer)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, 14)
    db = sqlite3.connect('file:%s?mode=ro' % K.DB, uri=True)
    chains = BP.Chains(db)
    if not chains.migrated:
        sys.exit(BP.NOT_MIGRATED)
    rows = [(x['name'], x['location'], x['holderName'], x['territory'], x['place']) for x in BP.sheets_under(db, year)]
    matrix, lines, table, frame_rows, n_total = {}, [], [], [], 0
    for name, loc, holder, tid, place_id in rows:
        lon, lat = json.loads(loc)['coordinates'][:2]
        if not (w <= lon <= e and s <= lat <= n):
            continue
        on_map = place_on_map(lon, lat, polys, band_km)
        if on_map == 'HORS':
            continue
        chain = K.climb(chains, tid, year) if tid else []
        cms = state_of(chain)
        n_total += 1
        inside = next((c for c, g in polys.items() if g.contains(Point(*K.to_km(lon, lat)))), None)
        if inside:
            dist = polys[inside].boundary.distance(Point(*K.to_km(lon, lat))) / PG.scale_at(lat)      # true km
            frame_rows.append((name, lon, lat, QIDS[inside], STATES[inside][0], dist, 'oui' if dist <= band_km else 'non', place_id))
        matrix[(on_map, cms)] = matrix.get((on_map, cms), 0) + 1
        x, y = px(lon, lat)
        colour = STATES[cms][1] if cms in STATES else OTHER
        known = on_map in STATES and cms in STATES
        wrong = known and on_map != cms
        r = 9 if wrong else 5
        d.ellipse([x - r, y - r, x + r, y + r], fill=colour + (255,), outline=(0, 0, 0, 255) if wrong else (255, 255, 255, 255), width=3 if wrong else 1)
        if wrong:
            text = '%s — CMS : %s / carte : %s' % (name, STATES[cms][0], STATES[on_map][0])
            d.text((x + 11, y - 8), text, fill=(0, 0, 0, 255), font=font, stroke_width=3, stroke_fill=(255, 255, 255, 255))
            depth = polys[on_map].boundary.distance(Point(*K.to_km(lon, lat))) / PG.scale_at(lat)      # true km
            verdict = 'proche de la frontière' if depth <= near_km else 'CMS à vérifier'
            away = polys[cms].distance(Point(*K.to_km(lon, lat))) / PG.scale_at(lat)      # true km from the place to the state the CMS gives it
            lines.append('%-30s (%6.2f, %5.2f)  CMS : %-14s carte : %-14s  à %5.1f km de la frontière (%s)  chaîne : %s' % (name, lon, lat, STATES[cms][0], STATES[on_map][0], depth, verdict, ' > '.join(chain)))
            table.append((name, lon, lat, STATES[on_map][0], STATES[cms][0], depth, verdict, ' > '.join(chain), away, place_id))
        elif on_map in STATES and cms in ('AUTRE', 'SANS'):
            lines.append('%-30s (%6.2f, %5.2f)  carte : %-14s CMS : %-7s  chaîne : %s' % (name, lon, lat, STATES[on_map][0], cms, ' > '.join(chain) or '(aucune)'))
    head = Image.new('RGB', (px_wide, 150), (255, 255, 255))
    h = ImageDraw.Draw(head)
    big, small = ImageFont.truetype(FONT, 28), ImageFont.truetype(FONT, 15)
    h.text((16, 8), 'Péninsule ibérique %d — la carte (Poole 1902) contre le CMS' % year, fill=(0, 0, 0), font=big)
    h.text((16, 48), 'Fond : l\'État que la carte donne.   Point : l\'État que le CMS donne.   Point cerclé de noir et nommé : désaccord.', fill=(0, 0, 0), font=small)
    x_leg = 16
    for code, (name, colour, _) in STATES.items():
        h.rectangle([x_leg, 80, x_leg + 20, 98], fill=colour)
        h.text((x_leg + 26, 80), name, fill=(0, 0, 0), font=small)
        x_leg += 190
    h.ellipse([x_leg, 80, x_leg + 18, 98], fill=OTHER)
    h.text((x_leg + 26, 80), 'autre / sans chaîne', fill=(0, 0, 0), font=small)
    ok = sum(v for (m, c), v in matrix.items() if m in STATES and m == c)
    bad = sum(v for (m, c), v in matrix.items() if m in STATES and c in STATES and m != c)
    h.text((16, 112), '%d lieux du CMS sur la carte : %d d\'accord, %d en désaccord entre deux des cinq États ; marge d\'incertitude %g km autour de chaque frontière ; '
                      'Navarre PROVISOIRE (province actuelle)' % (n_total, ok, bad, band_km), fill=(0, 0, 0), font=small)
    full = Image.new('RGB', (px_wide, head.height + img.height), (255, 255, 255))
    full.paste(head, (0, 0))
    full.paste(img.convert('RGB'), (0, head.height))
    full.save(out_png)
    with open(out_png.rsplit('.', 1)[0] + '.txt', 'w', encoding='utf-8') as f:
        f.write('Matrice (carte -> CMS) : lieux par État de la carte et État du CMS\n')
        for (m, c), v in sorted(matrix.items()):
            f.write('  carte %-4s CMS %-5s %d\n' % (m, c, v))
        f.write('\n' + '\n'.join(lines) + '\n')
    with open(out_png.rsplit('.', 1)[0] + '.tsv', 'w', encoding='utf-8') as f:
        f.write('lieu\tlon\tlat\tcarte\tcms\tdistance_frontiere_km\tverdict\tchaine\tdistance_etat_cms_km\tlieu_id\n')
        for name, lon, lat, on_map, cms, depth, verdict, chain, away, place_id in sorted(table, key=lambda r: -r[8]):      # the most absurd first: farthest from the state the CMS gives
            f.write('%s\t%.4f\t%.4f\t%s\t%s\t%.1f\t%s\t%s\t%.1f\t%s\n' % (name, lon, lat, on_map, cms, depth, verdict, chain, away, place_id))
    with open(os.path.join(os.path.dirname(out_png), 'cadre-lieux.tsv'), 'w', encoding='utf-8') as f:
        f.write('lieu\tlon\tlat\texpectedMacroQid\texpectedMacroTerritory\tdistance_frontiere_km\tincertain_pres_de_la_frontiere\tlieu_id\n')
        for name, lon, lat, qid, territory, dist, unsure, place_id in sorted(frame_rows):
            f.write('%s\t%.4f\t%.4f\t%s\t%s\t%.1f\t%s\t%s\n' % (name, lon, lat, qid, territory, dist, unsure, place_id))
    near = sum(1 for r in table if r[6] == 'proche de la frontière')
    print('%s : %d lieux, %d d\'accord, %d en désaccord (%d près de la frontière, %d CMS à vérifier)' % (out_png, n_total, ok, bad, near, bad - near))
    return {'total': n_total, 'agree': ok, 'disagree': bad, 'near': near, 'far': bad - near}



def main() -> None:
    """Set every place of the CMS for a year against the five states and write the picture and the list of disagreements.

    Usage: see the module docstring. Writes <out.png> and <out>.txt.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('out_png')
    ap.add_argument('--year', type=int, required=True)
    ap.add_argument('--crop', default='-11,35.5,5,45')
    ap.add_argument('--px', type=int, default=2000)
    ap.add_argument('--band-km', type=float, default=5.0)
    for code, (name, _, _) in STATES.items():
        ap.add_argument('--' + {'PRT': 'portugal', 'CAS': 'castille', 'ARA': 'aragon', 'NAV': 'navarre', 'GRA': 'grenade'}[code], required=True)
    a = ap.parse_args()
    files = {'PRT': a.portugal, 'CAS': a.castille, 'ARA': a.aragon, 'NAV': a.navarre, 'GRA': a.grenade}
    rings = {c: json.load(open(f))['ringLonLat'] for c, f in files.items()}
    render(disjoint({c: K.km_polygon(r) for c, r in rings.items()}), a.out_png, a.year, a.crop, a.px, a.band_km)


if __name__ == '__main__':
    main()
