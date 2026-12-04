# The loading screen's heroes — ATLAS-626

> The dev, 2026-12-03: « tu composes, comme dans les maquettes, des fragments d'images qui se succèdent en fondu … un
> dégradé alpha pour avoir toutes les images en une, un espèce de héros … il faut toujours que la première, elle soit
> déjà pré-rendue … si la deuxième composition met 4 secondes, une alternance de 4 secondes … faut compter 3 héros …
> ce sera jamais les mêmes ». Then: « cette idée de gabarit … standardisons ».

Follows ATLAS-523 (`cbe55a58`): the screen, its band, its Λ, the pictures drawn in the page and the first preloaded.

## What a hero is

One picture made of **two or three fragments** — a view of the map, a capture, a portrait — laid in the hero's band
(the top half of the screen), each fading into the next through an **alpha gradient** (lot B's `MainB`: `.hero .a`, a
map enlarged and tilted; `.hero .c`, another faded over it by `mask-image: linear-gradient(90deg, transparent, #000 40%)`;
both `sepia(.75) saturate(.55)`). **Composed at random at each visit**: never twice the same.

## Decisions

| #   | what                                                                                                                                                                                   | decided                               | by                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| H1  | **templates** — a few standard layouts (two fragments on a diagonal, three in bands…): chance picks the template and its fragments                                                     | yes                                   | the dev, 03/12                                                                                                           |
| H2  | a portrait keeps its face in the frame (its focus point), at every width; never two portraits side by side                                                                             | yes                                   | me, said to the dev                                                                                                      |
| H3  | **one renderer, CSS**, for every hero: layers with `mask-image` gradients and the tone filter                                                                                          | —                                     | me, 03/12 — the first hero baked flat by sharp would be a second renderer of the same templates, and the two would drift |
| H4  | **the first hero is ready at arrival**: drawn by the page's own script (template and fragments), its fragments asked for at once, in parallel with the atlas's script — never after it | the need is the dev's; the means mine | the dev, me                                                                                                              |
| H5  | **the next heroes are composed while the one before is shown**, and take its place, in a crossfade, only once **all** their fragments are decoded                                      | yes                                   | the dev                                                                                                                  |
| H6  | **the turn is measured, not fixed**: at least the time the next hero took to be ready (« une alternance de 4 secondes »); a floor so a fast network does not flicker                   | yes                                   | the dev                                                                                                                  |
| H7  | **three heroes a visit**                                                                                                                                                               | yes                                   | the dev                                                                                                                  |
| H8  | the portraits' sources, downscaled (2000 px on the long side), committed beside the map views so the pictures can be made again from a clone; the originals stay on Acer               | —                                     | me                                                                                                                       |
| H9  | the credit said is the portrait's (painter, work, date); a hero of maps only has none                                                                                                  | —                                     | me                                                                                                                       |
| H10 | ~~a portrait's box has a portrait's shape (3 × 4), fading on both sides~~ — **replaced by H11** the same day | — | me, 04/12 |
| H11 | **a portrait is laid as a map is, never a medallion**: a wide place, lot B's fade (clear on the inner edge, whole at 40 %), its picture **cropped close on the face and the top of the chest at its source** — cut by eye from the originals on Acer, its focus on the eyes (`interstitial/pool.json`); `PORTRAIT_ASPECT` removed | yes | the dev, 04/12: « beaucoup plus zoomé … quasiment que le visage … ou le visage et le haut du torse … avec les mêmes fondus de transparence que les screenshots … c'est pas un médaillon que je veux » |

## How it is built

1. **The pool** (`packages/atlas/interstitial/pool.json`): every fragment with its **kind** (`map` · `portrait`), its
   focus and, for a portrait, its credit — made into AVIF and WebP widths by `pnpm interstitial:images`, as today.
2. **The templates** (`core/data/heroTemplates.ts`, data): each a list of slots — where in the band (left, width, top,
   height in shares), the kind it takes, its gradient (angle, where it turns opaque), its transform (scale, angle), its
   order; and the tone.
3. **The composition** (`core/data/heroComposition.ts`, pure, seeded by `random`): a template and fragments for it,
   under H2 — written so the page's script can run it as it is, like `drawInterstitial` (ATLAS-523).
4. **The page's script** (`bake/loadingShell.tsx`): composes the visit's first hero and preloads its fragments.
5. **The screen** (`ui/LoadingScreen`): a `Hero` component lays a composition; the next composed and decoded before it
   fades in; the turn measured (H6).
6. **The measure**: the time from a hero's draw to its last fragment decoded, in the console in development, and in
   « Fast 4G » before closing.

## Open

- How many templates to start with: three (diagonal pair, three bands, a portrait over a wide map), the dev judging on
  sight in Storybook.
- The portraits' faces are placed by eye (03/12); the first renders (04/12) showed the box, not the focus, cut them (H10).
- The crops of H11 (04/12) are cut from the originals, so Napoleon and Louis XIV, painted full length, keep 1386 and
  1153 px across their face and chest: a little under what a wide place asks on a dense screen, softened by the sepia and
  the fade. The crops' boxes, as shares of each original (`/Volumes/Acer/atlas-historien/portraits-atlas-523/`), `x0 y0 x1
  y1`, then the eyes: Henri VIII .18 .04 .92 .46 · .60 .21; Charles VII .22 .05 .88 .47 · .55 .27; Napoleon .30 .08 .75 .30
  · .50 .145; Louis XIV .30 .15 .70 .38 · .47 .22; Elisabeth I .15 .02 .85 .42 · .50 .21; Charlemagne .20 .14 .80 .40 · .50
  .26; César .14 .20 .86 .70 · .58 .38 (inside the oval); Victoria .22 .14 .64 .37 · .42 .205 — each cut, at most 2000 px
  wide, WebP 90, by sharp.
