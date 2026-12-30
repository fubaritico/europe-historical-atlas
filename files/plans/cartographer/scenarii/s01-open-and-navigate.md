# 01 — Open an existing payload, read it, move around it

> [Index](s00-index.md) · shared Background applies.

## Opening a year saved — built 2026-11-02, superseded the same day

> **Superseded 2026-11-02, evening** (the dev): a map is a folder of `years/` with a name, and *Open…* lists every
> folder, asks whether to save the current map, and keeps the view — [s19](s19-maps-as-folders.md). The section below
> is struck as written: *Open…* listed only the years of `years/index.json` and kept the page as a snapshot first.


> The dev, 2026-11-02: *"normally I should be able to do Open — why do I have to open snapshots? We do Open, 1100, 1200."*
> A year is a folder of `years/`, listed in `years/index.json`; *Open…* lists those, never a file to pick. The page
> reloads on the year chosen, the address carrying it (`persistence/openingYear.ts`, `persistence/yearChange.ts`,
> `ui/components/YearDialog/`). **Not walked yet.**

> ~~Scenario: open another year saved~~
> ~~  Given 1100 open, and the years saved are 1100 and 1200~~
> ~~  When I press [Open…]~~
> ~~  Then a dialogue « Open a year » warns that the Cartographer reloads on the year, the page kept first as a snapshot~~
> ~~  And it writes « 1100 — open » and offers « Open 1200 »~~
> ~~  When I press « Open 1200 »~~
> ~~  Then my page of 1100 is kept as a snapshot of 1100~~
> ~~  And the Cartographer reloads on 1200, the address reading ?year=1200, and the top bar reads 1200~~
>
> ~~Scenario: the page cannot be kept~~
> ~~  Given the snapshots cannot be written~~
> ~~  When I open 1200 from the dialogue~~
> ~~  Then nothing changes: 1100 stays open~~
> ~~  And the alarm says the page could not be kept~~
>
> ~~Scenario: an address with a year that is not one~~
> ~~  Given the address reads ?year=abc~~
> ~~  When the Cartographer starts~~
> ~~  Then it opens nothing, and the console says the address asks for « abc », which is not a year~~
> ~~  But with no year in the address it opens 1100, as before~~

> **A year that is not one is refused, not read as 1100** — my choice, put to the dev twice on 2026-11-02 and left
> unanswered: opening 1100 in its place would have him drawing on 1100 while believing it 1200. To revisit if he wants
> the softer way.

## Waiting for the backdrop — one bar for the whole opening

> **Built 2026-11-08 (CARTO-393)**, at the dev's ask: *"the loading bar does not show the progress"* — it sat at 0 %
> for the whole wait. Tried by Claude in the app on 2026-11-08 (the bar moved in 55 steps); not walked by the dev yet.
> Not a stream, by measure: the downloads are a twentieth of the wait, the rest is computed (`loaders/opening.ts`).

```gherkin
Scenario: the bar follows the opening, step by step
  Given the Cartographer is starting
  When it downloads the relief and the land mask
  Then the bar reads 0 % and the line under it "downloading the relief and the land mask"
  When it composites the relief
  Then the line reads "compositing the relief" and the bar moves from 5 % to 73 % as the rows are done
  When it traces the coast and the rivers
  Then the line reads "tracing the coast and the rivers" at 73 %
  When it starts the canvas
  Then the line reads "drawing the map" at 92 %, painted before the canvas holds the page still
  And the bar never goes back

Scenario: opened in a hidden tab
  Given the Cartographer is opened in a tab not shown
  When the coast and the rivers are in
  Then the canvas starts without waiting for a frame the hidden tab will not paint
```

## Opening a payload — the first design (2026-09), not how a year opens today

```gherkin
Scenario: open a year that OHM supplies
  Given no file is loaded
  When I press [Open…]
  And I choose "europe-1100.json"
  Then the file is read and validated field by field
  And the {Territories} panel lists 51 entries, sorted by name
  And each entry shows its colour swatch, its name, and its rank
  And the fills are painted on the backdrop
  And the derived borders are drawn over the fills
  And the title bar reads "Cartographer — europe-1100.json — 1100"
  And the status bar reads "51 territories · 16 579 vertices · unclaimed land 55 %"
```

```gherkin
Scenario: the payload is malformed
  Given a file whose third region has a string where a longitude belongs
  When I open it
  Then nothing is loaded
  And a message names the field: "payload.regions[2].rings[0][14] — expected a number, got a string"
  And the previous file, if any, is still loaded and untouched
```

> The readers for this already exist: `src/data/assetError.ts`, taxonomy
> `transport | schema | consistency | semantic`. The tool points them at a hand-picked file instead of a
> fetch — which chapter 07 named as the case that would justify revisiting the schema-library question.

```gherkin
Scenario: the payload carries a licence we cannot publish
  Given "europe-1100.json" from historical-basemaps, whose source field says GPL-3.0
  When I open it
  Then it opens in read-only mode
  And a persistent banner reads "GPL-3.0 source — reference only. Editing it would make the result
    GPL-3.0."
  And [Save] is disabled
  And every territory in the {Territories} panel carries a licence marker
```

> **Why this is in scenario 01 and not an afterthought.** `public/borders/europe-1100.json` exists today
> and is GPL. It is the first file a contributor would reach for, and opening-then-editing it is exactly
> what GPL §0 calls modifying. The groundwork document, §6 quinquies.

## Reading what is there

```gherkin
Scenario: identify what is under the pointer
  Given "europe-1100.json" is loaded
  When I move the pointer over the Île-de-France
  Then the status bar reads "2°21′E 48°51′N · unclaimed"
  When I move the pointer over Bavaria
  Then the status bar reads "11°34′E 48°08′N · Holy Roman Empire · empire"
  And the Holy Roman Empire's entry in {Territories} is highlighted while the pointer is over it
```

```gherkin
Scenario: find what is missing
  Given "europe-1100.json" is loaded
  When I enable the "unclaimed" layer
  Then every land cell no territory claims is hatched
  And the hatching covers the whole of France, Castile, Denmark, Bohemia and northern Italy
  And the status bar reads "unclaimed land 55 %"
```

> This is the contributor's to-do list, and it is the metric chapter 06 imposes — by surface, never by
> territory count.

```gherkin
Scenario: select a territory from the list
  Given "europe-1100.json" is loaded
  When I click "Holy Roman Empire" in {Territories}
  Then it becomes the selected territory
  And its fill is outlined
  And its 894 anchors are NOT drawn as handles yet
  And {Details} shows its name, rank, status, dates, suzerain and colour
```

> Handles belong to ⟨edit⟩, not to selection: selecting a territory in a list is reading, not editing.
> **Hole H-03** is about *when* they appear once ⟨edit⟩ is active — 894 of them at continent scale is a
> smear. See [99-holes](s99-holes.md).

```gherkin
# CARTO-360, built 2026-11-05 — the dev's ask; used by Claude in the app, not walked by the dev yet.
Scenario: filter {Territories} by a part of a name
  Given the map of 1100 is open, 144 territories in {Territories}
  When I type "bohe" in the field at the head of {Territories}, the one with the magnifier
  Then the list shows "Kingdom of Bohemia" under "Holy Roman Empire", the Empire greyed
  And the subhead counts "1 of 144"
  And no letter typed there picks a tool

Scenario: clear the filter of {Territories}
  Given "bohe" is typed in the filter
  When I press ‹esc› in the field
  Then the field is empty, the whole tree is listed again, none greyed, and the subhead counts 144

Scenario: no territory answers
  When I type "kiev" and no territory of the year holds it
  Then the panel says "No territory answers “kiev”." in place of the list
```

## Moving around

```gherkin
Scenario: zoom about the pointer
  Given the editor has just opened, framed on the whole backdrop
  When I turn the wheel forward with the pointer over Reims
  Then the view scales up about the pointer, which stays on Reims
  And the backdrop, the vectors, the fills and the borders scale together
  And stroke widths and handle sizes stay constant in screen pixels
  And the status bar reads the new scale in "km per screen pixel"
```

> **The `Given` used to read "the whole frame is visible", and it stopped being reachable on
> 2026-10-08.** The zoom-out limit is now **cover** — the dev's call: *"le zoom maximal doit correspondre
> au cover, à l'encombrement maximal que peut avoir la carte"* — so on any window wider than the backdrop
> is tall there is no scale at which the whole frame fits with room to spare. Nothing in this scenario
> depended on it: zooming about the pointer holds its invariant at every scale. ~~The opening view frames
> the **editorial zone** instead, which is the ground the author may draw in; a third of the backdrop
> lies east of 60°E and is not.~~ **Since 2026-10-18 the opening view frames the whole backdrop** — the
> editorial zone is gone (`s12`), the dev's call: an invented constraint.

```gherkin
Scenario: the backdrop gives out before the grid does
  Given I have zoomed past 7.6 km per pixel
  Then the backdrop is visibly soft
  And the coastline, the rivers and the graticule stay sharp
  And the status bar warns "backdrop resolution exceeded — position from the vectors"
```

> Measured: the baked texture is 1 280 px over 123.75° of longitude. Groundwork §6 sexies, trap 2.

```gherkin
Scenario: pan
  When I hold ‹space› and drag
  Then the whole view moves with the pointer
  And no point is created, moved or deleted

Scenario: pan without a modifier while no tool is active
  Given ⟨navigate⟩ is the active tool
  When I drag on the canvas
  Then the view pans
```

> ‹space› works **whatever tool is active**, as it does in Illustrator, and releases back to it. Panning
> mid-outline must not cost the outline, exactly as the atlas's focus mode already survives a pan.

## Choosing a tool

```gherkin
Scenario: the tool strip and its two keys
  Given a file is loaded
  When I press ‹P›
  Then ⟨draw⟩ becomes the active tool and the cursor becomes a cross
  When I press ‹A›
  Then ⟨edit⟩ becomes the active tool and the cursor becomes a white arrow
  And the handles of the selected territory appear
  When I press ‹escape› with nothing in progress
  Then ⟨navigate⟩ becomes the active tool
```

```gherkin
Scenario: there is no whole-path selection tool
  Given ⟨edit⟩ is active
  When I click a territory's outline away from any handle
  Then no transform box appears
  And the path is not selected as one object
  And nothing can be rotated or scaled
```

> Decided 2026-09-22: *"Pas de sélection générale d'un tracé avec l'outil V, car nous ne voulons juste que
> dessiner. Pas manipuler ou déplacer des tracés."* Moving a whole outline remains reachable — select all
> its anchors with a marquee — but it is a consequence, not a feature. See [s00](s00-index.md).

```gherkin
Scenario: a drag that ends where it started must not count as a click
  Given ⟨navigate⟩ is active
  When I press, move 2 pixels, and release
  Then the view has not meaningfully moved
  And this is treated as a click, not a drag
```

> The atlas already had to learn this: the DOM fires `click` at the end of *every* drag with no movement
> threshold. `MapControls.pointerDragged` decides it once, against a 4 px tolerance. **Do not decide it a
> second time here** — the same tolerance, in the same place.

> ~~`Scenario: frame a territory` — When I double-click "Kingdom of Poland" in {Territories}, Then the view zooms and
> pans so its extent fills the canvas with a margin.~~
>
> **Superseded 2026-10-12** (`21bb1a2`, `s07` *edit a territory that already exists*): a double-click on a row of
> {Territories} opens that territory's form, and since 2026-10-17 a double-click in its fill on the map does too
> (CARTO-246). **Framing a territory has no gesture today** — it waits on the canvas's zoom buttons and "fit"
> (CARTO-172). Struck on 2026-10-18 by the scenario audit, which found the line contradicting the code.

## Layers

```gherkin
Scenario: read the backdrop through what is drawn
  When I lower the "fills" layer opacity to 30 %
  Then the terrain reads through the political colours
  And the derived borders keep their own opacity
```

```gherkin
Scenario: load a reference image in place of the backdrop
  When I press [Load backdrop image…] and choose a scan
  Then the image replaces the baked texture
  And two handles let me move it and resize it
  And no control points are asked for, and no warp is computed
  And the status bar reads "backdrop: hand-placed image — not georeferenced"
```

> Decided 2026-09-22: the reference map is **reported by eye, never traced**, so a substitute backdrop
> needs no kilometre-accurate registration. Groundwork §6 quinquies.
