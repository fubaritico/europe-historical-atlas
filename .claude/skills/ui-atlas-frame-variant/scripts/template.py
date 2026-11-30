#!/usr/bin/env python3
"""The dev's Illustrator template for a frame variant: the top edge and the start of both sides, at 1 unit = 1 px.

    python3 template.py <corner.svg> <middle.svg> <rules> <corner_px> <cut_px> <rise_px> <out.svg> [width]

<corner.svg>  the top-left corner (Claude Design's piece, files/resources/claude-design/pieces/coins/…)
<middle.svg>  the top middle piece (…/pieces/milieux/…), or '-' for none
<rules>       the edges' rules as offset:thickness, comma-separated, from the frame's outer edge — « 0:1,3:1,6:1 »
              (read them in pieces/filets-et-positions.css, the variant's ::after)
<corner_px>   the corner's side, in px (its file's width)
<cut_px>      how long the top rules are cut under the middle piece (the planche's « filets coupés sur … px »)
<rise_px>     how far the middle piece rises over the frame's outer edge (the planche's « posé à -… px du bord »)
<width>       the template's width, 400 by default

Layers (Illustrator reads the ids): reperes (red: centre, cut edges, outer edge), filets (top AND both sides — a corner
is only judged with every rule that meets it), coins (both top corners, the right one mirrored), milieu.
"""
import re
import sys

INK = '#24130A'


def parts(path):
    """The viewBox, size and inner markup of an SVG file, its comments dropped."""
    s = open(path).read()
    head = s[s.index('<svg'):s.index('>', s.index('<svg')) + 1]
    vb = re.search(r'viewBox="([^"]+)"', head).group(1)
    w = float(re.search(r'\swidth="([\d.]+)', head).group(1))
    h = float(re.search(r'\sheight="([\d.]+)', head).group(1))
    body = re.sub(r'<!--.*?-->', '', s[s.index(head) + len(head):s.rindex('</svg>')], flags=re.S)
    return vb, w, h, body.replace('currentColor', INK)


def main():
    corner_f, middle_f, rules_s, c, cut, rise, out = sys.argv[1:8]
    width = float(sys.argv[8]) if len(sys.argv) > 8 else 400.0
    c, cut, rise = float(c), float(cut), float(rise)
    rules = [tuple(float(v) for v in r.split(':')) for r in rules_s.split(',')]
    top = 12.0                      # the frame's outer edge, room above it for the middle piece
    height = top + c + 30
    cx = width / 2
    cvb, _, _, cbody = parts(corner_f)
    out_rules = []
    for off, th in rules:
        y = top + off
        if middle_f == '-':
            out_rules.append(f'<rect x="{c}" y="{y}" width="{width - 2 * c}" height="{th}"/>')
        else:
            out_rules.append(f'<rect x="{c}" y="{y}" width="{cx - cut / 2 - c}" height="{th}"/>')
            out_rules.append(f'<rect x="{cx + cut / 2}" y="{y}" width="{width - c - (cx + cut / 2)}" height="{th}"/>')
        # both sides, from under the corners down
        out_rules.append(f'<rect x="{off}" y="{top + c}" width="{th}" height="{height - top - c}"/>')
        out_rules.append(f'<rect x="{width - off - th}" y="{top + c}" width="{th}" height="{height - top - c}"/>')
    corners = (f'<svg x="0" y="{top}" width="{c}" height="{c}" viewBox="{cvb}">{cbody}</svg>'
               f'<g transform="translate({width} 0) scale(-1 1)"><svg x="0" y="{top}" width="{c}" height="{c}" '
               f'viewBox="{cvb}">{cbody}</svg></g>')
    middle = ''
    if middle_f != '-':
        mvb, mw, mh, mbody = parts(middle_f)
        middle = (f'<g id="milieu" fill="{INK}"><svg x="{cx - mw / 2}" y="{top - rise}" width="{mw}" height="{mh}" '
                  f'viewBox="{mvb}">{mbody}</svg></g>')
    guides = ''.join(f'<line x1="{x}" y1="0" x2="{x}" y2="{height}"/>' for x in (cx, cx - cut / 2, cx + cut / 2))
    guides += f'<line x1="0" y1="{top}" x2="{width}" y2="{top}"/>'
    open(out, 'w').write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:g} {height:g}" width="{width:g}" height="{height:g}">
  <!-- Gabarit d'une variante de cadre, 1 unité = 1 px. Bord extérieur du cadre à y = {top:g}. Filets : {rules_s}
       (décalage:épaisseur depuis le bord) ; coupés sur {cut:g} px sous le milieu, qui dépasse de {rise:g} px.
       Illustrator : décocher « Afficher la taille d'impression à 100 % de zoom » (Préférences › Général). -->
  <g id="reperes" stroke="#e0332b" stroke-width="0.25" fill="none">{guides}</g>
  <g id="filets" fill="{INK}">{"".join(out_rules)}</g>
  <g id="coins" fill="{INK}">{corners}</g>
  {middle}
</svg>
''')


if __name__ == '__main__':
    main()
