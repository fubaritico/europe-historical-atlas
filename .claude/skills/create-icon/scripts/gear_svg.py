#!/usr/bin/env python3
"""Draw a round gear as a vector `.svg` on the 18-unit grid: trapezoid teeth, a round body, a round hole.

Usage: gear_svg.py <out.svg> [--teeth 8] [--height 14] [--root 5.2] [--hole 2.6] [--rotate 22.5] [--base 17] [--tip 10]

A round subject is not drawn on the pixel grid (it comes out square): it is a path, with the grid only for its size and
its centre. `--height` is the glyph's height in pixels (14 like the bin beside it); `--root` and `--hole` are radii in
pixels; `--rotate` turns the first tooth (22.5 puts a valley on each axis, as the usual gear icons do); `--base` and
`--tip` are a tooth's half-width in degrees at the root and at the tip. The path carries `shape-rendering` so the page's
`crispEdges` does not jag its curves.
"""
import argparse
import math

CENTRE = 9.0


def point(radius, degrees):
    """A point at a radius and an angle from the centre, in the 18-unit grid (y down, angles clockwise)."""
    angle = math.radians(degrees)
    return CENTRE + radius * math.cos(angle), CENTRE + radius * math.sin(angle)


def fmt(value):
    return f'{value:.3f}'.rstrip('0').rstrip('.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('out')
    parser.add_argument('--teeth', type=int, default=8)
    parser.add_argument('--height', type=float, default=14.0)
    parser.add_argument('--root', type=float, default=5.2)
    parser.add_argument('--hole', type=float, default=2.6)
    parser.add_argument('--rotate', type=float, default=22.5)
    parser.add_argument('--base', type=float, default=17.0)
    parser.add_argument('--tip', type=float, default=10.0)
    args = parser.parse_args()

    step = 360 / args.teeth
    # The tip radius that makes the glyph exactly `height` tall: the tooth corner nearest the vertical axis reaches it.
    corners = [args.rotate + k * step + sign * args.tip for k in range(args.teeth) for sign in (-1, 1)]
    reach = max(abs(math.sin(math.radians(angle))) for angle in corners)
    tip_radius = (args.height / 2) / reach

    parts = []
    for k in range(args.teeth):
        centre = args.rotate + k * step
        base_start = point(args.root, centre - args.base)
        tip_start = point(tip_radius, centre - args.tip)
        tip_end = point(tip_radius, centre + args.tip)
        base_end = point(args.root, centre + args.base)
        next_start = point(args.root, centre + step - args.base)
        parts.append(('M' if k == 0 else 'L') + f'{fmt(base_start[0])} {fmt(base_start[1])}')
        parts.append(f'L{fmt(tip_start[0])} {fmt(tip_start[1])}')
        parts.append(f'L{fmt(tip_end[0])} {fmt(tip_end[1])}')
        parts.append(f'L{fmt(base_end[0])} {fmt(base_end[1])}')
        parts.append(f'A{fmt(args.root)} {fmt(args.root)} 0 0 1 {fmt(next_start[0])} {fmt(next_start[1])}')
    parts.append('Z')
    hole = args.hole
    parts.append(f'M{fmt(CENTRE - hole)} {fmt(CENTRE)}a{fmt(hole)} {fmt(hole)} 0 1 0 {fmt(2 * hole)} 0a{fmt(hole)} {fmt(hole)} 0 1 0 {fmt(-2 * hole)} 0Z')

    svg = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 18 18">\n'
        f'  <!-- A round gear, {args.teeth} trapezoid teeth, {fmt(args.height)} pixels high, centred on the 18-unit grid: a vector, because a round shape on the pixel grid comes out square. -->\n'
        f'  <path fill-rule="evenodd" shape-rendering="geometricPrecision" d="{"".join(parts)}"/>\n'
        '</svg>\n'
    )
    open(args.out, 'w').write(svg)
    print(f'-> {args.out} (tip radius {tip_radius:.2f}, height {args.height})')


main()
