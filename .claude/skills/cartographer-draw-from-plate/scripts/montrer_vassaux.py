"""Second rank of a state: its direct vassals and their provisional territories, from the CMS, inside the state traced on the plate.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py montrer_vassaux.py <state.json> <out.png> --year 1400 --words aragon [--crop=-2,38,5,43] [--px 2000]

Every place of the CMS for the year whose chain of effective links ends at a territory containing one of --words is a place of the
state; its DIRECT VASSAL is the territory just under the sovereign in the chain (a place held by the sovereign himself has none:
'domaine direct'). Provisional territory = the Voronoi cell of every place of that state inside the traced outline, the cells of one
vassal joined and clipped to the outline. It is a PREVIEW of what the CMS says, not a border: the real inner borders come later,
from the commune grid and the rules the dev gives. Writes the picture and <out>.txt (vassals, counts, places outside the outline).
numpy, pillow, shapely (>= 2.0).
"""
import argparse
import json
import os
import sqlite3
import sys

from PIL import Image, ImageDraw, ImageFont
from shapely import voronoi_polygons
from shapely.geometry import MultiPoint, Point
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '../../research-bulk-entry/scripts'))
import controle_cadre as K  # noqa: E402
import plan_geo as PG  # noqa: E402
import montrer_pays as M  # noqa: E402

FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'
PALETTE = [(220, 40, 40), (40, 90, 220), (240, 170, 20), (30, 160, 80), (150, 60, 190), (20, 170, 190), (230, 90, 150),
           (120, 80, 30), (0, 120, 120), (160, 160, 20), (90, 90, 90)]
DIRECT = 'domaine direct du souverain'


def label_of(chain: list) -> str:
    """Name the direct vassal of a CMS chain.

    Args:
        chain (list[str]): territory names from the holder up to the sovereign.

    Returns:
        str: the territory just under the sovereign; DIRECT when the sovereign holds the place himself (chain of length 1 or less).
    """
    if len(chain) <= 1:
        return DIRECT
    return chain[-2] or '?'


def partition(points: list, labels: list, outline):
    """Split an outline into provisional territories: the Voronoi cell of every site, the cells of one label joined, all clipped to the outline.

    Args:
        points (list[tuple]): the sites' (x, y) in km.
        labels (list[str]): the label of each site, same length as `points`.
        outline (shapely.geometry.base.BaseGeometry): the state's outline in km.

    Returns:
        dict: label to the geometry (in km) of that label's territory.
    """
    cells = voronoi_polygons(MultiPoint(points), extend_to=outline.envelope.buffer(300.0))
    by_label = {}
    for cell in cells.geoms:
        for p, lab in zip(points, labels):
            if cell.contains(Point(p)):
                by_label.setdefault(lab, []).append(cell)
                break
    return {lab: unary_union(cs).intersection(outline) for lab, cs in by_label.items()}


def main() -> None:
    """Draw a state's direct vassals and their provisional territories, and write the list.

    Usage: see the module docstring. Writes <out.png> and <out>.txt.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('state')
    ap.add_argument('out_png')
    ap.add_argument('--year', type=int, required=True)
    ap.add_argument('--words', required=True, help='words of the state\'s name in the CMS, comma separated (aragon)')
    ap.add_argument('--crop', default='-2.5,37.5,5.2,43')
    ap.add_argument('--px', type=int, default=2000)
    a = ap.parse_args()
    words = [w.strip().lower() for w in a.words.split(',')]
    outline = K.km_polygon(json.load(open(a.state))['ringLonLat'])
    db = sqlite3.connect('file:%s?mode=ro' % K.DB, uri=True)
    rows = db.execute("select p.name, p.location, pp.holder_title_id from place_periods pp join places p on p.id = pp.place_id "
                      "where pp.date_start_year = ? and pp.deleted_at is null and p.deleted_at is null and pp.holder_title_id is not null",
                      (a.year,)).fetchall()
    places = []
    for name, loc, tid in rows:
        chain = K.climb(db, tid, a.year)
        if chain and any(w in (chain[-1] or '').lower() for w in words):
            lon, lat = json.loads(loc)['coordinates'][:2]
            places.append((name, lon, lat, chain, label_of(chain)))
    inside = [p for p in places if outline.contains(Point(*K.to_km(p[1], p[2])))]
    counts = {}
    for p in places:
        counts[p[4]] = counts.get(p[4], 0) + 1
    order = sorted(counts, key=lambda k: -counts[k])
    colour = {lab: (PALETTE[i] if i < len(PALETTE) - 1 else PALETTE[-1]) for i, lab in enumerate(order)}
    cells = partition([K.to_km(p[1], p[2]) for p in inside], [p[4] for p in inside], outline)

    relief, frame = M.load_relief(1)
    w, s, e, n = [float(v) for v in a.crop.split(',')]
    x0, y0 = frame.to_px(w, n)
    x1, y1 = frame.to_px(e, s)
    view = relief.crop((int(x0), int(y0), int(x1) + 1, int(y1) + 1))
    ratio = a.px / view.width
    img = view.resize((a.px, int(view.height * ratio)), Image.BICUBIC).convert('RGBA')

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

    def deg(coords):
        """Convert local flat kilometres to (lon, lat).

        Args:
            coords (Iterable): (x km, y km) pairs.

        Returns:
            list[tuple]: (lon, lat) pairs.
        """
        return [PG.to_deg(x, y) for x, y in coords]

    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for lab, g in cells.items():
        for part in (list(g.geoms) if g.geom_type == 'MultiPolygon' else [g]):
            if part.geom_type == 'Polygon' and not part.is_empty:
                pts = [px(*q) for q in deg(part.exterior.coords)]
                d.polygon(pts, fill=colour[lab] + (95,))
                d.line(pts + [pts[0]], fill=colour[lab] + (255,), width=2)
    pts = [px(*q) for q in deg(outline.exterior.coords)] if outline.geom_type == 'Polygon' else []
    if pts:
        d.line(pts + [pts[0]], fill=(0, 0, 0, 255), width=4)
    img = Image.alpha_composite(img, layer)
    d = ImageDraw.Draw(img)
    for name, lon, lat, chain, lab in places:
        if not (w <= lon <= e and s <= lat <= n):
            continue
        x, y = px(lon, lat)
        in_out = Point(*K.to_km(lon, lat))
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=colour[lab] + (255,), outline=(255, 255, 255, 255) if outline.contains(in_out) else (0, 0, 0, 255),
                  width=1 if outline.contains(in_out) else 3)
    font, big = ImageFont.truetype(FONT, 15), ImageFont.truetype(FONT, 28)
    head_h = 60 + 22 * ((len(order) + 1) // 2)
    head = Image.new('RGB', (a.px, head_h), (255, 255, 255))
    h = ImageDraw.Draw(head)
    h.text((16, 8), 'Aragon %d — vassaux directs, d\'après le CMS' % a.year, fill=(0, 0, 0), font=big)
    h.text((16, 44), 'Fond : territoire provisoire (cellule de Voronoï des lieux du vassal, dans le contour tracé sur la carte). Point cerclé de noir : hors du contour.',
           fill=(0, 0, 0), font=font)
    for i, lab in enumerate(order):
        cx, cy = 16 + (i % 2) * 980, 74 + (i // 2) * 22
        h.rectangle([cx, cy, cx + 18, cy + 16], fill=colour[lab])
        h.text((cx + 26, cy), '%s — %d lieux' % (lab, counts[lab]), fill=(0, 0, 0), font=font)
    full = Image.new('RGB', (a.px, head.height + img.height), (255, 255, 255))
    full.paste(head, (0, 0))
    full.paste(img.convert('RGB'), (0, head.height))
    full.save(a.out_png)
    with open(a.out_png.rsplit('.', 1)[0] + '.txt', 'w', encoding='utf-8') as f:
        f.write('%d lieux du CMS pour cet État en %d ; %d dans le contour tracé.\n\n' % (len(places), a.year, len(inside)))
        for lab in order:
            inn = sum(1 for p in places if p[4] == lab and outline.contains(Point(*K.to_km(p[1], p[2]))))
            f.write('%-60s %4d lieux, dont %d dans le contour\n' % (lab, counts[lab], inn))
        f.write('\nLieux de l\'État HORS du contour (îles, enclaves, ou erreur) :\n')
        for name, lon, lat, chain, lab in places:
            if not outline.contains(Point(*K.to_km(lon, lat))):
                f.write('  %-28s (%6.2f, %5.2f)  %s\n' % (name, lon, lat, ' > '.join(chain)))
    print('%s : %d lieux, %d vassaux directs, %d dans le contour' % (a.out_png, len(places), len(order), len(inside)))


if __name__ == '__main__':
    main()
