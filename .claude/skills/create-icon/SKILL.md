---
name: create-icon
description: Make a flat glyph of the Cartographer's interface — a gear, a bin, an arrow on a button — as an 18 × 18 `.svg` file in `ui/icons/`, drawn on a pixel grid and turned into the file by a script, then registered and proved. Use whenever the dev asks for an icon, a glyph, a pictogram or « une icône » for a button of the Cartographer (« un engrenage », « une icône 18×18 », « fais-moi l'icône de… »). Not for the atlas's 3D event icons (`/make-event-icon`) nor the map's cursors.
when_to_use: « fais une icône », « une icône qui tienne sur 18×18 », « à côté de la poubelle », « un SVG », a new button with no glyph yet, a glyph to retouch.
argument-hint: "[icon-name]"
allowed-tools: Read Write Edit Bash(python3:*) Bash(pnpm:*)
metadata:
  author: europe-map
  version: "1.0"
---

# Create an icon

**The outcome is a file**: `packages/cartographer/src/ui/icons/<name>.svg`, 18 × 18, that the button imports through
`BarIcon`. A script may draw it, a formula may never be the last word — the dev's rule (2026-12-11): _« tu peux le générer
par script, mais il faut qu'à la fin, ça donne un fichier SVG »_. An icon is never pixels in a `.tsx` (memory
`icons-are-svg-files`).

## The parameters, so he does not have to repeat them

| constraint | why |
| --- | --- |
| `viewBox="0 0 18 18"`, shown at 18 × 18 CSS pixels | the bar's native grid: one unit is one pixel |
| **every edge on a whole pixel**, filled shapes, no stroke | sharp at 1× — his verdict of 2026-10-12, _« ce qui doit être net est net »_ |
| no `fill`, no colour in the file | `BarIcon` paints it `currentColor`, so enabled, hovered and disabled are the button's ink |
| a symmetric subject stays symmetric, **including on its diagonal** (`--symmetric all`) | the first gear was symmetric left-right and top-bottom only: its sides were drawn unlike its top, and it read **stretched** (the dev, 2026-12-11). A round subject must be the same across as down |
| the grid is drawn by hand, a quadrant at a time | formulas gave lumps; draw the top-left 9 × 9, make it diagonal-symmetric, mirror it |
| **the glyph is as big as its neighbours**: measure the neighbour (`trash.svg` fills x 4–15, y 2–16: 11 × 14) and draw the new one to the same height, centred in the 18 — never edge to edge | the first gear filled the whole 18 × 18 and looked bigger than the bin beside it (the dev, 2026-12-11) |
| the file name is the icon's name, kebab-case | `BarIconName` is that name |

## Which way — a grid for squares, a path for rounds (the dev, 2026-12-11)

The result is **always an `.svg` file**; only how it is drawn changes with the shape.

- **Straight-edged glyphs** (a bin, a plus, a pencil, a page): the pixel grid below — sharp at 1×, like his own icons.
- **Round glyphs** (a gear, a ring, a dial): a **vector path**, never the grid — a round shape on a pixel grid comes out
  square and, drawn unevenly, reads stretched. `scripts/gear_svg.py` makes a gear from a few numbers (teeth, height in
  pixels, root and hole radii, tooth width); copy it for another round subject. The path carries its own
  `shape-rendering="geometricPrecision"`, because `BarIcon` sets `crispEdges` on the root, which would jag the curves,
  and such a glyph is **left out of the whole-pixel test** (`barIcons.test.tsx` checks it is one path with its hole).
- Either way: **as big as its neighbours** (below), and looked at on screen at 1×.

## How — the grid is the drawing, the script makes the file

1. **Draw the grid**: 18 lines of 18 characters, `#` lit and `.` off, in a text file in the scratchpad. Draw it by hand,
   thinking in pixels (teeth two pixels wide, a hole four) — **never from circle formulas**: they give blobs at this size.
   `references/gear.grid` is a worked example of the grid way (the first, square-looking gear — kept to show it; the gear itself is now a vector).
2. **Make the file**: `python3 .claude/skills/create-icon/scripts/grid_to_svg.py <grid> <out.svg> --comment "…" --symmetric all`
   (`lr`, `tb`, `both` or `all` — all three, diagonal included — when the subject is; a gear is `all`). It refuses a grid that is not 18 × 18 or not symmetric, prints the grid
   back and writes one `<rect>` per run of pixels. Read the printed grid: that is how the drawing is judged first.
3. **Register it** in `ui/icons/barIcons.tsx`: the `import X from './<name>.svg?react'`, the name in `BarIconName`,
   the entry in `GLYPHS`. Add the name to both lists of `barIcons.test.tsx` (the glyph helper's type and the `it.each` of
   whole-pixel edges).
4. **Use it**: `<BarIcon name="<name>" />` in a button that carries the accessible name and the `title` — the glyph is
   hidden from assistive tech.
5. **Prove it**: the type-check, the lint and the tests of the Cartographer; then **look at it on screen at 1×** in my own
   Cartographer (never his server: `/cartographer-draw` explains the port 5199 copy; close the tab and stop the server
   after), zoom on the button, and send him the capture. The icon is mine: say so, so he knows he may redraw it in
   Illustrator (his own files are moved half a unit inside the file so edges land on whole pixels — `trash.svg`).
6. **Ticket**: the icon is a Sous-tâche under the epic of the work it serves (`/jira`), with its start date; the closing
   comment names the file.

## Gotchas

- `barIcons.test.tsx` shifts edges by the `<g transform>` of Illustrator exports and takes **no group as no shift**: a
  rect-only file passes as is.
- A diagonal tooth or a round form wants a 2 × 2 block, not a single pixel; a lone pixel disappears at 1×.
- Do not edit a generated file by hand: change the grid and run the script again, so the grid and the file never part.
- Keep the grid beside the file only if the dev asks (the icons folder holds the `.svg`, nothing else).
