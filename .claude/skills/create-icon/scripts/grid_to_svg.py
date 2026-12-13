#!/usr/bin/env python3
"""Turn an 18 × 18 pixel grid (a text file of `#` and `.`) into the icon's `.svg` file.

Usage: grid_to_svg.py <grid.txt> <out.svg> [--comment "what it is"] [--symmetric lr|tb|both|all]

The grid is the drawing; the SVG is its result, one `<rect>` per run of pixels in a row, every edge on a whole pixel so
the glyph is sharp at 1x. Refuses a grid that is not 18 × 18, or not symmetric when asked to be (`all`: left-right, top-bottom and on the diagonal, for a
subject that must read the same across as down — a gear). Prints the grid back,
so the drawing can be read in the terminal before anything is opened.
"""
import argparse
import sys

SIZE = 18


def runs(rows):
    """The (x, y, width) of every run of `#` in the grid, row by row."""
    found = []
    for y, row in enumerate(rows):
        x = 0
        while x < SIZE:
            if row[x] == '#':
                start = x
                while x < SIZE and row[x] == '#':
                    x += 1
                found.append((start, y, x - start))
            else:
                x += 1
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('grid')
    parser.add_argument('out')
    parser.add_argument('--comment', default='A glyph on the 18-unit grid')
    parser.add_argument('--symmetric', choices=['lr', 'tb', 'both', 'all'])
    args = parser.parse_args()

    rows = [line.rstrip('\n') for line in open(args.grid) if line.strip() != '']
    if len(rows) != SIZE or any(len(row) != SIZE or set(row) - set('#.') for row in rows):
        sys.exit(f'the grid must be {SIZE} rows of {SIZE} characters, `#` or `.` — got {len(rows)} rows')
    if args.symmetric in ('lr', 'both', 'all') and any(row != row[::-1] for row in rows):
        sys.exit('the grid is not symmetric left to right')
    if args.symmetric in ('tb', 'both', 'all') and rows != rows[::-1]:
        sys.exit('the grid is not symmetric top to bottom')
    if args.symmetric == 'all':
        # A gear, a cross, a ring: the same drawn across as down, or it reads stretched.
        turned = [''.join(row[x] for row in rows) for x in range(SIZE)]
        if turned != rows:
            sys.exit('the grid is not the same across as down (not symmetric on its diagonal)')

    body = '\n'.join(f'  <rect x="{x}" y="{y}" width="{w}" height="1"/>' for x, y, w in runs(rows))
    svg = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 18 18">\n'
        f'  <!-- {args.comment}. One row of whole pixels per rect, so every edge is sharp at 1x. -->\n'
        f'{body}\n'
        '</svg>\n'
    )
    open(args.out, 'w').write(svg)
    print('\n'.join(rows))
    print(f'-> {args.out} ({len(runs(rows))} rects)')


main()
