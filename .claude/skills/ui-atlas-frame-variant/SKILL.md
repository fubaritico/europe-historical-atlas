---
name: ui-atlas-frame-variant
description: Add or change a named variant of the atlas's window frame (the component Frame, the dev's 15-slice) — pick Claude Design's corner and middle pieces, read their whole construction, hand the dev an Illustrator template for the joins, check his rules, cut the pieces, wire the variant, prove it on screen. Use whenever the dev wants a new frame, a new box, a new corner, a new top or bottom motif, or to retouch one of the variants « Sceau » or « Palmette ».
when_to_use: « nouvelle variante », « un nouveau cadre », « une autre boîte », « change le coin », « le motif du haut », « le raccord », « palmette », « sceau », « encadrement », « k-… », « m-… » (Claude Design's classes), a capture of a box from Claude Design's planches.
metadata:
  author: europe-map
  version: "1.0"
---

# A variant of the atlas's window frame

> Written 2026-11-30, from the evening the dev and I built « Sceau » and « Palmette » (the dev: *« je pense que le flux
> est perfectible »* — improve it here, in concert with him). First of the `ui-atlas-` skills: the atlas's interface,
> one skill a recurring gesture.

**The outcome**: a named variant of `Frame` (`packages/atlas/src/ui/components/Frame`), its pieces in
`ui/svg/frame/<variant>/`, its class in `ui/styles/frame.css`, its entry in `Frame/utils/frameVariants.ts`, shown by the
story `Atlas/Frame` over the stills of the map, tested, its name in `files/plans/glossaire.md` — looking **exactly like
Claude Design's mockup**, with the joins the dev drew.

**The split of the work**: the dev chooses and draws the joins of the central elements in Illustrator; everything else is
mine. He judges the result on sight. What he says goes — « l'important, c'est que les lignes soient raccord »: I check
the rules, not his curves.

## The flow common to the `ui-atlas-` skills (the dev, 2026-11-30)

1. **Analyse** Claude Design's material — the planches' HTML and CSS (`files/resources/claude-design/atlas-html/`),
   checked on their PNGs: what the mockup does, measured, never guessed.
2. **Choose with the dev**: the pieces, the variants, the names, the sizes — his call, one question at a time.
3. **Execute** with the SVG resources at hand (`files/resources/claude-design/pieces/`, `files/resources/ui-ornaments/`).
4. **Raise an alert** when something is missing — a piece, a face, a weight, a size the mockup uses and the atlas
   does not have: say what, where it is needed, and the way out, before building around it.

## Where the graphic resources are

| what | where | in what form |
| --- | --- | --- |
| **every piece of Claude Design, one file each** | `files/resources/claude-design/pieces/` (git-ignored) — `coins/` (15, `k-…`), `milieux/` (22, `m-…`), `lateraux/` (18, `s-…`, the right one; the left is its mirror) | SVG at the size Claude Design shows them; `index.html` shows them all ×4, `index.json` lists each with its size and planche |
| **how each frame is built** | `pieces/filets-et-positions.css` — 537 rules from the planches | per corner `.fr.k-…`: its padding, its paper's cut (`::before` clip-path), **its rules** (`::after`: each a 1-colour gradient, `left Xpx top Ypx / width height`), its middle's place (`> .edge-mark.top { top: -7px … }`) |
| the planches themselves | `files/resources/claude-design/atlas-html/planches-lot-b/Ornament*B.dc.html` (pieces inline, CSS in `<helmet><style>`), their renderings `ornements/rendus/`, PNG exports `atlas-png/Europe Historical Atlas — boites-png/` (planches 40–49) | read the HTML/CSS, never open it (its runtime is absent); README: `atlas-html/README.md` |
| Claude Design's own tools | `ornements/outils/*.py`, `ornements/mesures/*.json` | how it cut the pieces from the stock SVGs |
| the stock SVGs the pieces came from | `files/resources/ui-ornaments/` (`selection-*/LISEZ-MOI.md` says each file's source) | bought or free of rights — see « Licence » |
| what ships | `packages/atlas/src/ui/svg/frame/<variant>/` (`corner.svg`, `edge-h.svg`, `edge-v.svg`, `top.svg`…); pieces of no variant (`corner-droit.svg`, `lateral-*.svg`) at `ui/svg/frame/` | masks: shape only, painted with `--fr-ink` |

To refresh `pieces/` after Claude Design hands over new planches: the extraction is not scripted yet (done by hand on 2026-11-30)
— an inline `<svg class="corner tl|edge-mark … m-…|side r s-…">` per piece, the corner named by the `fr k-…` before it,
`shape-rendering="crispEdges"` kept. Script it under `scripts/` the next time it is needed.

## The flow

1. **The dev chooses** a corner and a middle (in `pieces/index.html`, or a capture of a planche). Name the variant with
   him (« Sceau », « Palmette »: a word of the trade, French).
2. **Read the whole construction** of that corner in `pieces/filets-et-positions.css`: its rules (offsets and
   thicknesses, top **and** sides), its cut under the middle (« filets coupés sur 53 px »), the middle's rise (« posé à
   -7 px du bord »), its padding. **A piece is never judged without every rule that meets it** — the corner « emboîté »
   looked unjoined in a template with the top rules only (its side rules butt into a bar at its foot); I replaced it
   with a corner of my own, wrongly (« tu les sors d'où les coins? »).
3. **The template**, on his Desktop in a folder of the variant's name, opened in Finder:
   `python3 scripts/template.py <corner.svg> <middle.svg> 0:1,3:1,6:1 <corner px> <cut px> <rise px> <out.svg>` — top
   rules cut under the middle, both sides' rules, both corners, the middle at its place, red guides; layers named.
   Check it rendered ×4 before handing it (`page.goto` the file in headless Chromium, `deviceScaleFactor: 4`).
4. **He joins** the central elements in Illustrator and saves the same file. Remind him once: Illustrator ›
   Préférences › Général › untick « Afficher la taille d'impression à 100 % de zoom », or his 100 % is not the
   browser's px (×1.78 on his screen).
5. **Check his rules, nothing else**: every rule at its offset and thickness (`grep` his `<rect>`/`<polygon>` — `y="10"`
   `height="1"`…), both sides symmetric about the centre. Say in one line « les lignes sont raccord » or the one rule
   that is not. **Never lecture him on half-pixels or curves he chose.**
6. **Cut**:
   - the middle — `node scripts/cut-middle.mjs <his file> <ui/svg/frame/<variant>/top.svg> <edge y>`: the cell from
     the rule end farthest from the centre, whole px, centred; it prints the cell's width, height and rise;
   - the corner — geometric (rules, squares): `node scripts/trace-corner.mjs <pieces/coins/k-….svg> <px> <…/corner.svg>`
     traces it pixel for pixel and proves the trace identical; an ornamented corner is the dev's to draw;
   - the edges — a tile of the rules (`edge-h.svg` 8 × corner px, `edge-v.svg` its transpose), from step 2's offsets.
7. **Wire**: in `frame.css`, a `.fr.k-<corner>` block (its images, `--fr-corner`, `--fr-notch`), a `.fr.t-<middle>` block
   (`--fr-mark` = the cell's width, `--fr-mark-piece-height`, `--fr-mark-piece-rise`, the column fixed), a `.fr.v-<variant>`
   block (what is the frame's own: `--fr-bleed`…); in `frameVariants.ts` its pieces; in `frameProps.ts` the new
   `FRAME_*` values; a test per new class in `Frame.test.tsx`; the glossary's « cadre » entry.
8. **Prove it**: `pnpm -C packages/atlas exec vitest run src/ui/components/Frame`, the atlas's and the storybook's
   `type-check` and `lint`; then a headless capture of `atlas-frame--showcase` from the dev's Storybook (never a tab in
   his Chrome), the corners and the middle cropped ×4 — compared with the mockup's capture, side by side.
9. **He looks** at `Atlas/Frame` in his Storybook (a hard reload if a piece seems unchanged). Nothing is committed until he
   says so.

## Licence — what may ship

**Every SVG used has been bought or is free of rights** (the dev, 2026-11-30): the pieces may be used in the atlas.
One nuance to keep in mind, his call: the « Graphics by Lara » licence (`ClassicFrames/`, `Corners/`) allows commercial
use but forbids sharing « the digital file in any digital form » — a piece built into the interface is a use; the raw
stock file committed as such is closer to a share. Memory: `ornament-svgs-are-not-shareable`.

## Gotchas

- **Backticks in a shell heredoc run** — an unquoted `<<EOF` turned `` `Frame` `` into a command (30/11). Write files with
  the Write tool, or `<<'EOF'` with a quoted delimiter.
- **Vite keeps a CSS `url()` it could not resolve**: an SVG referenced before its file existed stays a 404 until the file
  is renamed or the server restarted — the dev's server, never mine to restart. Write the SVG first, then the CSS.
- **A mask is not a background**: every piece is `mask` + `background-color: var(--fr-ink)`, so one drawing serves the
  parchment and the night frame. A piece's colour in its file does not matter.
- **The middle column is the middle piece's width exactly** (`.fr.t-palmette`): a button astride the bottom edge would
  widen it and part the top rules from the piece — such a variant puts its button in the footer.
- **`pieces` drops the variant's class** (`v-…`): a variant's own settings (the paper's bleed) follow its own pieces only.
- **The dev's 100 % in Illustrator** — step 4.
- **Playwright** comes from `fubaritico-ds`'s `node_modules` (path at the top of each script); change it there if it moved.
