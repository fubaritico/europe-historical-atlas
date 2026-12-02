---
name: ui-atlas-buttons
description: Make or change a button of the atlas's interface from Claude Design's lot B — choose the design system's Button or IconButton, read the mockup's construction in its HTML and its PNG, choose with the dev its shape, size, ring, side pieces, tone and states, dress it with the theme's tokens, run the systematic checks, prove it in Storybook. Use whenever a button is added to or changed in the atlas's interface, round or long, alone or inside a capsule.
when_to_use: « bouton », « bouton rond », « icon button », « IconButton », « cerclage », « latéraux », « les flèches du siècle », « le bouton Fermer », « btn », « vbtn », « capsule b » (Claude Design's classes), a capture of a button from Claude Design's planches.
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/pairs.mjs" *)
metadata:
  author: europe-map
  version: "1.0"
---

# A button of the atlas

> Written 2026-11-30 at the dev's request, second of the `ui-atlas-` skills (after `/ui-atlas-frame-variant`, whose
> common flow it follows: analyse Claude Design, choose with the dev, execute with the resources at hand, alert on
> what is missing). A skill here is a recurring gesture with its **systematic checks** — the dev: what must be done
> and watched every time.

**The outcome**: a button of the atlas's interface that looks **exactly like Claude Design's mockup**, built on the
design system's `Button` or `IconButton` (`@fubaritico/react`), dressed with the atlas's theme tokens, tested, in a
story, its new words in `files/plans/glossaire.md`.

**A button is a button whatever its shape** (the dev, 2026-11-30): a long, rounded one is still a button, never a
« capsule » — the capsule is the container (the bar of buttons, the century selector, the loading bar:
the capsule's own skill, when written). Claude Design calls its long button `capsule b`; we do not.

## The four axes, decided for every button

| axis | what Claude Design does (lot B) | the question to the dev |
| --- | --- | --- |
| **component** | — | an icon alone: **our round button** (below); a text, with or without an icon: `Button` |
| **shape and size** | round 44 px (`.btn`), small round 28 px (`.vbtn`), long with text (`.btn.wide`, 40 px; `capsule b`, 33 px) | which, and its size |
| **ring** (cerclage) | round: inside, `inset 0 0 0 1.5px` ink then `inset 0 0 0 3px` gold `#CDB88C`; long: a border 1.5 px (`orne`: 2 px) plus an outline 1 px offset 3 px | with or without, which kind |
| **side pieces** (latéraux) | an `s-…` piece each side, the left one mirrored, 6 px from the button, each with its own vertical offset (`margin-top` −8 to −15 px) | with or without, which of the 18 |
| **tone and states** | dark (`sombre`) or light (`ghost`), hover, pressed (`.open`), signalled (`.flash`, the help tour) | which ones |

One question at a time, each with Claude Design's answer shown (the PNG crop) and my recommendation.

## The round button is ours, built from the design system's parts (the dev, 2026-11-30)

The design system's `IconButton` takes only an `IconName` — a `type` alias of 32 Heroicons, closed twice: TypeScript
cannot augment a type alias (only an interface merges), and `Icon` draws from three fixed tables (16, 20, 24 px), so a
name added in the types would draw nothing. The atlas needs its own glyphs — retro SVGs, more Heroicons — as screens
are added. So **the atlas's round button is the design system's `Button` with `IconButton`'s shape classes and an icon
of ours**, exactly how `IconButton` itself is built (`fubaritico-ds/packages/reference/src/components/IconButton`):

```tsx
<Button variant="ghost" aria-label={t('next')} className={clsx(iconButtonVariants({ size: 'md' }), '…')}>
  <PadIcon aria-hidden />
</Button>
```

- **The icon**: a React element — one of our SVGs, or any glyph of `@heroicons/react` (MIT), to add to the atlas's deps the first time.
- **Its props type is ours**: `icon: ReactElement` and `'aria-label': string` **required**, as `IconButton` requires it.
- **The shape comes from `iconButtonVariants`** (`@fubaritico/variants` — not re-exported by `@fubaritico/react`, only its transitive dependency: add
  it to the atlas's deps the first time), never re-written: its focus ring, hover and
  sizes stay the design system's.
- **The cost, known**: about ten lines of `IconButton` redone; if the design system changes how it builds its own, ours
  may drift — read `IconButton.tsx` again at each design-system bump. **The way out, later**: `IconButton` accepting
  `icon: IconName | ReactElement` in the design system; ours then becomes one call to it.

## The flow

1. **Find the button on the planches — the HTML and the PNG, always both.** Their names do not match
   (`CenturyB.dc.html` is the PNG « 6 · Le siècle, liste ouverte »), so pair them by script:
   `node "${CLAUDE_SKILL_DIR}/scripts/pairs.mjs" <class>` (`btn`, `vbtn`, `capsule`, `edge-btn`…) — each planche using
   the class, how many times, and its PNG. The HTML gives the measures (its CSS is in `<helmet><style>`, never open
   the page: its runtime is absent); the PNG shows what they render. Read every planche the button appears on: a
   rule may differ from one to the next (`.capsule` has two outline colours across planches). The dark theme's four
   screens are elsewhere: `atlas-html/planches-theme-sombre/` (48a–d).
2. **Read its whole construction**: the base rule and every modifier (`.btn`, `.btn.wide`, `.btn.open`, `.btn:hover`),
   the icon's own rule (`.btn svg`: 20 px, stroke 1.6), the side pieces' rules (`.side.r`, `.side.l`, `.side.s-<name>`),
   the parent that places it (`.edge-btn`: astride an edge, `bottom: -13px`).
3. **Choose with the dev**, the table above, one axis at a time.
4. **Alert before building** when something is missing — say what, where, the way out:
   - **an icon we do not have yet**: Claude Design's own glyphs (the pad, the snapshot, the help) are drawn in its
     planches' inline `<svg>` — extract it, or find its Heroicon; a bought or free SVG otherwise (memory
     `ornament-svgs-are-not-shareable`). Say which before drawing it into the round button;
   - **a side piece not cut yet**: `pieces/lateraux/` has them at Claude Design's size; the atlas's are in
     `ui/src/svg/frame/` (`lateral-*.svg`, masks painted with the ink);
   - **a target under 44 × 44 px** (the 28 px round): the hit area grows, the drawing does not.
5. **Build**: the design system's variables first (`--ui-button-*`: radius, height, padding, border colour, font,
   ring colour and offset), then what they cannot carry (the gradients, the outer ring, the press) in the atlas's
   stylesheet; colours from the theme's tokens (`ui/src/styles/theme.css`: `--atlas-button-top`, `--atlas-ink`…), never
   the planche's hex. The dressing in place today is `.fr-button` in `ui/src/styles/frame.css` with
   `Frame/internal/FrameCapsule` — start from it, never write a second one beside it.
6. **The systematic checks**, every button, every time:
   - **only the button moves when pressed** — the side pieces stay;
   - **the focus ring is outside the ring**, visible on the dark and the light tone (`--ui-button-ring-offset`);
   - **the side pieces are inert**: `aria-hidden`, `pointer-events: none`, outside the hit area;
   - **an icon alone has an accessible name** (`aria-label`, required by our round button's type), from the i18n
     catalogue like every text — never a literal; the glyph itself `aria-hidden`;
   - **disabled** looks disabled on both tones, if the button can be;
   - **no hex, no px** a token already holds.
7. **Prove it**: a test per state that changes the DOM (the component's `*.test.tsx`); its story through `/story`
   (Playground, Showcase with every tone and state); then a headless capture of the Showcase from the dev's Storybook
   (never a tab in his Chrome), the button cropped ×4, **beside the PNG's crop** — show both to the dev.
   `pnpm -C packages/atlas exec vitest run <its folder>`, the atlas's and the storybook's `type-check` and `lint`.
8. **The glossary**: a new tone, piece or state named with the dev goes in « L'interface de l'atlas ».

## Gotchas

- **The planche's look is the reference, not my reading of it** (memory `reproduce-the-reference`): a ring, an
  offset, a gradient stop is measured in the CSS, never approximated.
- **Two `.btn` exist**: the round 44 px one on every screen, and a long one (`display: inline-flex; height: 40px;
  padding: 0 20px`) on one planche. Check which a planche defines before reading its modifiers.
- **`OrnamentPrintB` (50) has no PNG** — read its HTML alone, and say so.
- `files/resources/` is git-ignored: the planches are on this machine only.
