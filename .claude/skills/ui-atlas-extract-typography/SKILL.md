---
name: ui-atlas-extract-typography
description: Extract the text styles of Claude Design's mockups (its planches' CSS and PNG), group them into the atlas's typographic roles, and set them in the atlas's interface — tokens in its theme, a role per class, through the design system's Typography where it can carry them. Use when the dev asks for the atlas's typography, a text style, a title, a band, a caption or a button's lettering, or to compare the interface's text with the mockups.
when_to_use: « typographie », « typo », « les styles de texte », « police », « Cinzel », « IM Fell », « Garamond », « capitales espacées », « interlettrage », « titre », « sous-titre », « légende », « comme dans les maquettes ».
metadata:
  author: europe-map
  version: "1.0"
---

# The atlas's typography, from Claude Design's mockups

> Written 2026-11-30 at the dev's request (*« une skill extract typography … voir si on peut ajouter des variantes à
> Typography ou overrider les styles du Typography du DS ; si c'est trop tordu … un composant typography dédié à
> l'atlas »*). First run the same evening: the extraction and the finding below; **the component is not built yet** —
> the decision is the dev's.

**The outcome**: every text of the atlas's interface set by **a named role** (its family, size, weight, spacing, case),
the roles read from Claude Design's planches, their values as tokens in `packages/ui/src/styles/theme.css`, and
one way to apply a role in React — never a font set by hand in a component's CSS.

## The flow common to the `ui-atlas-` skills (the dev, 2026-11-30)

1. **Analyse** Claude Design's material — the planches' HTML and CSS (`files/resources/claude-design/atlas-html/`),
   checked on their PNGs: what the mockup does, measured, never guessed.
2. **Choose with the dev**: the pieces, the variants, the names, the sizes — his call, one question at a time.
3. **Execute** with the SVG resources at hand (`files/resources/claude-design/pieces/`, `files/resources/ui-ornaments/`).
4. **Raise an alert** when something is missing — a piece, a face, a weight, a size the mockup uses and the atlas
   does not have: say what, where it is needed, and the way out, before building around it.

## Where the resources are

| what | where |
| --- | --- |
| the planches' HTML and CSS | `files/resources/claude-design/atlas-html/planches-lot-b/*.dc.html` (CSS in `<style>`), lot A in `planches/`, the sources' pages in `pages-sources/` |
| their renderings, to check on sight | `files/resources/claude-design/atlas-png/` (lot B's boxes: `Europe Historical Atlas — boites-png/`), `ornements/rendus/` |
| **the extraction** | `files/resources/claude-design/typographie/styles.md` (read it) and `styles.json` (every rule: family, italic, weight, size, line-height, letter-spacing, case, colour, selector, planche) — git-ignored |
| the faces, served by the atlas | `ui/src/styles/sheets.ts`: Cinzel 400/600, EB Garamond 400 and italic, IM Fell English 400 and italic (self-hosted, OFL) — tokens `--atlas-font-caps`, `--atlas-font-title`, `--atlas-font-body` in `theme.css` |
| the design system's Typography | `@fubaritico/react` `Typography` (its README in `node_modules/.pnpm/@fubaritico+react@*/…/Typography/README.md`); its CSS `.ui-typography--<variant>` in `@fubaritico/styles` |

## Extract

`python3 scripts/extract.py files/resources/claude-design/atlas-html/planches-lot-b files/resources/claude-design/typographie`
— reads every planche's CSS, resolves the `font` shorthand and its longhands, drops the thumbnails (< 6 px), groups by
family × italic × capitals. Then **check each group on the PNGs**: a selector names where the style is used (`.band`,
`.capsule`, `p.lead`…); open the planche's PNG and find it.

## What the extraction found (30/11, lot B, 652 rules)

| role (proposed) | face | size · weight · spacing · case | where in the mockups |
| --- | --- | --- | --- |
| **band** — a window's dark head | Cinzel | 15 px · 600 · .3em · capitals | `.band`, `.bandx` |
| **page title** | Cinzel | 22 px · 600 · .3em · capitals | `h1` |
| **section title** | Cinzel | 12–14 px · 600 · .22–.26em · capitals | `h2`, `h2.sec`, `h3` |
| **button / capsule** | Cinzel | 12 px · 600 · .22em · capitals | `.capsule` |
| **link, navigation** | Cinzel | 12–15 px · 400 · .2–.24em · capitals | `.site .nav a`, `.menu .links a` |
| **label** — a field's, a count's | Cinzel | 9–10 px · 400 · .16–.2em · capitals | `.kv dt`, `.filters .lbl`, `.lay` |
| **list row** | Cinzel (no capitals) | 12–13 px · 400 · .12–.14em | `.row`, `.ysel a` |
| **lead / subtitle** | IM Fell English italic | 15–22 px · 400 · line 1.4–1.45 | `.sub`, `.lead`, `p.lead` |
| **date, caption** | IM Fell English italic | 13–14 px · 400 · .04–.1em | `.yr`, `.deg`, `figcaption` |
| **display** — a year, a figure, a choice | IM Fell English | 16–40 px · 400 | `.opt`, `.ycap`, `.count b`, `.cy b` |
| **body** | EB Garamond | inherited (15–16 px) | `body` |
| **key** — a keyboard key | EB Garamond | 10–14 px · 500 | `.kbd`, `.key` |

Sizes cluster: a role takes a few sizes on purpose (a desktop and a phone planche). Settle each role's sizes with the dev
before writing tokens — the table is a reading, not his decision.

## The design system's Typography — why it cannot carry these roles as they are

Read in its source (0.10.0, 30/11): **eleven fixed variants** (`h1`–`h6`, `body1`, `body2`, `caption`, `overline`,
`label`, `inherit`) — a closed TypeScript union and a `cva` table, so **no variant can be added** from the atlas; **two
faces only**, `--font-roboto` for the headings and `--font-inter` for the rest (the atlas maps both to EB Garamond); **only
`overline` spaces and capitalises**. The roles above need three faces and spaced capitals on most of them.

- **Overriding it** — unlayered `.ui-typography--h2 { font-family: var(--atlas-font-caps); letter-spacing… }` wins over
  its `@layer` — works, but makes « h2 » mean « Cinzel capitals » everywhere, couples the atlas to the design system's
  class names, and still leaves the italic lead and the display with no variant. **Too twisted** (the dev's word).
- **What holds**: a component of the atlas's own, its variants the roles above, **built on the design system's
  Typography with `variant="inherit"`** — keeping its polymorphism (`as`), `gutterBottom`, `noWrap`, `align` — and an
  atlas class per role whose values are `theme.css` tokens (`--atlas-type-<role>-size`, `-weight`, `-tracking`).
  Its place: `ui/src/components/AtlasText/` (name to settle with the dev), its story `Atlas/AtlasText`, a Showcase of every
  role over the stills.
- **Later, in the design system itself** (the dev's own, `fubaritico-ds`): variants an application may declare — then
  the atlas's component goes. Raise it with him; never edit the design system from here.

## Gotchas

- **The planches' CSS mixes a screen and its thumbnail**: a planche of planches scales a screen down (fonts of 1–5 px) —
  the script drops them; a size in `clamp()` is kept as written.
- **A style is a role only once checked on the PNG**: a selector like `.sub` or `.row` means different things in two
  planches.
- **Weights**: the atlas serves Cinzel 400 and 600, IM Fell and Garamond 400 (and italics). A 500 (Garamond's `.kbd`)
  falls back to 400 unless the face is added to `sheets.ts` — say it before writing the role.
- **Contrast**: lot B's ink `#24130A` on parchment; a light role (caption) on a dark band must be checked — the review's
  accessibility dimension does it.
