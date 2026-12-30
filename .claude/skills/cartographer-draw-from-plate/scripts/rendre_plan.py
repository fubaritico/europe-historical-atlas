"""Draw a drawing plan (territories.json + registry.json, as the Cartographer reads them) over the atlas's relief, in the same Web Mercator
frame — the proof that what was exported is what was traced: it reads only the plan's anchors and rings, nothing else.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py rendre_plan.py <plan dir> <out.png> [--crop=-11,35.5,5,45] [--px 2000] [--line 1]

Suzerains are drawn first, their vassals over them (the Cartographer's stacking). numpy, pillow.
"""
import argparse
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import montrer_pays as M  # noqa: E402

FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'


def depth(reg: dict, pid: str) -> int:
    """Count the suzerains above a territory.

    Args:
        reg (dict): the registry as {id: entry}, each entry with a 'suzerain' key.
        pid (str): the territory's id.

    Returns:
        int: 0 for a sovereign, 1 for its direct vassal and so on; a cycle stops the count.
    """
    n, seen = 0, set()
    while reg[pid]['suzerain'] in reg and pid not in seen:
        seen.add(pid)
        pid = reg[pid]['suzerain']
        n += 1
    return n


def hex_rgb(h: str):
    """Convert a colour.

    Args:
        h (str): '#rrggbb'.

    Returns:
        tuple: (r, g, b), integers 0-255.
    """
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def outline_width(vassal: bool, line: int) -> int:
    """Choose the width of a territory's outline.

    Args:
        vassal (bool): True for a vassal (drawn thinner than a sovereign by default).
        line (int): the width asked for every outline in pixels; 0 keeps the defaults (4 for a sovereign, 2 for a vassal).

    Returns:
        int: the width in pixels, never below 1.
    """
    if line > 0:
        return line
    return 2 if vassal else 4


def render(plan_dir: str, out_png: str, crop: str, px_width: int, line: int = 0) -> None:
    """Draw a plan over the atlas's relief, suzerains first and their vassals over them.

    Reads only the plan's anchors, rings and registry: it proves what was exported is what was traced.

    Args:
        plan_dir (str): folder with territories.json and registry.json.
        out_png (str): output picture.
        crop (str): 'west,south,east,north' in degrees, the part of the frame to show.
        px_width (int): width of the picture in pixels.
        line (int): width of every outline in pixels; 0 keeps the defaults (see `outline_width`): a whole-Europe window wants 1.
    """
    plan = json.load(open(os.path.join(plan_dir, 'territories.json'), encoding='utf-8'))
    reg = {p['id']: p for p in json.load(open(os.path.join(plan_dir, 'registry.json'), encoding='utf-8'))['territories']}
    relief, frame = M.load_relief(1)
    w, s, e, n = [float(v) for v in crop.split(',')]
    x0, y0 = frame.to_px(w, n)
    x1, y1 = frame.to_px(e, s)
    view = relief.crop((int(x0), int(y0), int(x1) + 1, int(y1) + 1))
    ratio = px_width / view.width
    img = view.resize((px_width, int(view.height * ratio)), Image.BICUBIC).convert('RGBA')

    def px(a):
        """Project an anchor to the cropped, resized picture.

        Args:
            a (Sequence[float]): an anchor [lon, lat].

        Returns:
            tuple: (x, y) in the picture's pixels.
        """
        x, y = frame.to_px(a[0], a[1])
        return (x - int(x0)) * ratio, (y - int(y0)) * ratio

    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    small = ImageFont.truetype(FONT, 13)
    for c in sorted(plan['claims'], key=lambda c: depth(reg, c['territory'])):
        colour = hex_rgb(reg[c['territory']]['colour'])
        vassal = depth(reg, c['territory']) > 0
        for ring in c['rings']:
            pts = [px(plan['anchors'][i]) for i in ring]
            d.polygon(pts, fill=colour + (150 if vassal else 80,))
            d.line(pts + [pts[0]], fill=colour + (255,), width=outline_width(vassal, line))
        if vassal and c['rings']:
            big = max(c['rings'], key=len)
            pts = [px(plan['anchors'][i]) for i in big]
            d.text((sum(p[0] for p in pts) / len(pts) - 30, sum(p[1] for p in pts) / len(pts)), reg[c['territory']]['name'], fill=(0, 0, 0, 255),
                   font=small, stroke_width=2, stroke_fill=(255, 255, 255, 255))
    img = Image.alpha_composite(img, layer).convert('RGB')
    head = Image.new('RGB', (px_width, 56), (255, 255, 255))
    ImageDraw.Draw(head).text((16, 12), 'Plan de dessin %d — %d territories, %d points d\'ancrage' % (
        plan['year'], len(plan['claims']), len(plan['anchors'])), fill=(0, 0, 0), font=ImageFont.truetype(FONT, 26))
    full = Image.new('RGB', (px_width, head.height + img.height), (255, 255, 255))
    full.paste(head, (0, 0))
    full.paste(img, (0, head.height))
    full.save(out_png)


def main() -> None:
    """Command line: draw a plan folder to a picture. Usage: see the module docstring."""
    ap = argparse.ArgumentParser()
    ap.add_argument('plan_dir')
    ap.add_argument('out_png')
    ap.add_argument('--crop', default='-11,35.5,5,45')
    ap.add_argument('--px', type=int, default=2000)
    ap.add_argument('--line', type=int, default=0, help='outline width in pixels (0: 4 for a sovereign, 2 for a vassal)')
    a = ap.parse_args()
    render(a.plan_dir, a.out_png, a.crop, a.px, a.line)


if __name__ == '__main__':
    main()
