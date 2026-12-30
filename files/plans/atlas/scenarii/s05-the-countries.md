# 05 — The countries: fills, borders, vassals, tribes and their names

> [Index](s00-index.md) · the plans: [`../vassal-lod.md`](../vassal-lod.md) (vassals by level),
> [`../tribe-feather.md`](../tribe-feather.md) (tribes), [`../country-names.md`](../country-names.md) (names). **What the
> Cartographer draws is what the atlas publishes**: the outlines, the colours, the borders and the paint order come from
> `core`, one implementation read by both (`rules/architecture.md`, « Editor–atlas parity »).
>
> **Built** in steps: the year's exact borders and the Cartographer's colours on 2026-10-13 (`b85714f`), the exact fills
> on 16/10, the vassals by zoom and the tribes' fade on 18/10 (`341a39e`, `d282b32`; ATLAS-253, 258), the countries' names
> on 28–29/10 (ATLAS-301, `f158f73` → `08f83e9`), the borders' parchment afar and the light blur close up on 29/10
> (`5202f7f`, ATLAS-302). **Walked** by the dev at each step; the tribes' inverted names on 29/10: *"now that's perfect"*.
> What the levels of detail change is in [s04](s04-levels-of-detail.md).

## The fills

```gherkin
Scenario: each territory in its colour, over the relief
  Given the closest level
  Then each territory is filled in its own colour — pinned by the dev in the Cartographer, or an automatic one of eight
  And the relief's light and shade read through the colour
  And a fill's edge is the outline's, exact, the same as in the Cartographer
```

> The fills are cut from the outlines into triangles on the relief's own planes and blended in a shader — the edge is
> exact since 16/10 (`pipeline/fillTriangles`, `scene/political/fills/`).

```gherkin
Scenario: an island no polygon claims stays uncoloured
  Given the Balearics or the Aegean islands, claimed by no outline
  Then they show the bare relief
```

## The vassals

```gherkin
Scenario: afar a vassal wears its suzerain's colour
  Given the first level
  Then the Duchy of Normandy is filled in the Kingdom of France's colour
  And no border parts them
  When I cross into the second level
  Then Normandy takes its own colour and its border with France comes in, together, in the level's fade
```

> **A vassal is a neighbour**, carved out of its suzerain, never over it (15/10). A sub-vassal goes through its direct
> suzerain's colour first, at the third level. Its colour and its border arrive together because one number drives both
> (`frameLayers.frameDetail`). **1100 has two levels**: 84 territories with no suzerain, 56 direct vassals, no sub-vassal
> (measured 18/10).

```gherkin
Scenario: a vassal's band
  Given the Duchy of Normandy, a vassal of the Kingdom of France
  When I cross into the second level
  Then from Normandy's outline inwards, a band of half its colour, 10 km wide, even all along, then its full colour deeper
  And the band runs along all its outline: against France, against its other neighbours and along the sea
  And the band comes in with Normandy's own colour, in the level's fade — at the first level Normandy is filled whole
  And its border with France stays the white dotted line, half again as thick as a border between two sovereigns

Scenario: the vassal's band in the Cartographer
  Given the same year open in the Cartographer
  Then Normandy shows the same band, at every zoom, its fill's edge still the outline's own

Scenario: a vassal that is a tribe
  Given 1500, where the Pechora, a tribe, owes homage to Moscow
  When I look from afar
  Then it is full of Moscow's colour, as Rostov or Vladimir are, no margin and no line between them
  When I zoom in to the level where the direct vassals show
  Then it is drawn as a tribe, in its own shade, with no vassal's band
  And a tribe that owes nobody — the Sami — is drawn as a tribe at every zoom (ATLAS-828)

Scenario: a people whose vassals are peoples
  Given 800, where nine tribes — the Magyars, the Severians, the Alans… — owe homage to the Khazars, a confederation
  When I look from afar
  Then the ten are one ground, in the Khazars' colour and style, one limit round them all, under the one name
  When I zoom in to the level where the direct vassals show
  Then each comes apart in the same fade as the countries, in its own style, its own shade and under its own name

Scenario: the peoples that pay tribute to an empire
  Given 800, where the tribes east of Charlemagne's empire, from the Obotrites to the Serbs, are marked « tributary »
  When I look from afar
  Then they are one band of a lighter blue along the empire, drawn as tribes, each under its own name
  And the empire keeps its own blue and its own frontier against them
  When I zoom in to the level where the direct vassals show
  Then each tribe comes apart in its own shade
  And a tributary that is no tribe — Brittany — is filled to its limit, in its lighter blue at every zoom
```

> **Built 2026-11-09 (ATLAS-398), not walked yet.** The dev: *"for vassals I want a regular band, and thinner than the
> tribes'"*, *"that will make the white border stand out"*; the vassal's colour the same as its suzerain's later, set by
> him in the data, not the code. **One width, 10 km, a constant in core** (`core/data/vassalBand`) — no setting in the
> panel, his call the same day (*"we don't do settings like that any more"*). The atlas measures each vassal vertex's
> distance to its outline in the worker beside its cut (`core/pipeline/vassalBands`; on 1200, 13–17 ms over a 181–202 ms
> cut, under Node) and reveals the band by the same `detail` as the colour (`fills/fillShader`). The Cartographer draws
> it as an image clipped by the vector outline (`canvas/paint/vassalBands`). The vassals' dotted border is drawn at
> `VASSAL_HAND_WEIGHT` (1.5) in both applications: 2.25 px wide with 2.25 px dots and 3.75 px gaps in the atlas, before
> 1.5 / 1.5 / 2.5 — taken off the settings panel. **A sub-vassal's suzerain** is banded along the sub-vassal's edge
> from the second level, before the sub-vassal shows apart: no year has a sub-vassal today (1100, 1200 measured 09/11).

## A territory not shown — folded into its suzerain (CARTO-588)

```gherkin
Scenario: a deep vassal is folded into its first suzerain shown
  Given the Duchy of Brittany owes the Duchy of Normandy, and its box « Montrer dans l'atlas » is unticked
  Then Brittany's ground is filled in Normandy's colour, at every level
  And no border parts Brittany from Normandy, and no band runs between them
  And Brittany's name is not written; Normandy's is placed over the two grounds together
  And the border Brittany had with Anjou is Normandy's border with Anjou

Scenario: a vassal of a folded territory moves one rank up
  Given the Viscounty of Léon owes Brittany, Brittany is folded, and Léon's box is ticked
  Then Léon shows as a direct vassal of Normandy: its colour and its border come in at Normandy's vassals' level

Scenario: a folded territory under a folded one
  Given Léon and Brittany are both folded
  Then both grounds are Normandy's, one surface

Scenario: nothing is lost
  Given a year with folded territories
  Then its three files still hold every territory and every outline
  And the Cartographer shows them all
```

> **Built 2026-11-28, tried on the files, not walked yet.** The rule is the dev's (`../vassal-lod.md`, « A territory shown
> or not in the atlas »): a sovereign always; its direct vassals by their box, ticked by default (the dev, 2026-11-29,
> on the close-up of Germany: 108 direct vassals of the Empire drawn in 1200); at the second rank of homage, the box,
> ticked by default under a king; deeper, the box, unticked by default. **One place folds a year** — `core/data/yearManifest`'s
> `authoredYearRegions`, through `core/data/atlasFold` — read by the page and by the build's bakes, so fills, borders,
> bands, names and the levels of the zoom all read a year already folded. The shared limit is removed by its two anchor
> indices, no polygon clipped: 23 ms on the 328 territories drawn of the detailed 1200 (measured under Node). **Two outlines
> that do not share their anchors keep the line between them** — the author's drawing, to weld in the Cartographer.
> **Not built**: a map showing more of one realm (the focus mode), which will read the year whole.

## A country with no colour

```gherkin
Scenario: a country whose history is not told
  Given the Chola empire's colour is « no colour » in the year's file
  Then it has no tint over the relief, at any zoom
  And its borders and its name are drawn as any country's
  And it takes no palette colour: its neighbours keep theirs

Scenario: a vassal of a country with no colour
  Given a vassal in its own colour, under a suzerain with no colour
  Then from afar, where a vassal wears its suzerain's colour, it has none
  And close up it shows its own, faded in by the zoom

Scenario: a country with no colour under a coloured suzerain
  Given a vassal with no colour, under a suzerain in its colour
  Then from afar it wears its suzerain's colour, and close up the relief shows bare

# CORE-486 — the dev, 2026-11-19 (built 2026-12-17, PR #6): the Karelians half Novgorod's, half no one's. It replaces
# CARTO-445's « the ground they share is not hatched » of 2026-11-14.
Scenario: an overlap with a country with no colour
  Given a country with no colour overlaps one in its colour
  Then the ground they share is hatched: the coloured country's stripes, the bare relief between them
  And the band of that ground is the coloured country's, never the uncoloured one's
  When both countries of a ground have no colour
  Then the ground is not hatched

# The dev, 2026-12-28, on Severia in 1500 — tried on the dev server the same evening.
Scenario: the lands of one suzerain, held by another country
  Given Lithuania's lands of Severia, overlapped by Moscow
  Then from afar they are one hatched ground, no limit showing between them
  When I zoom in to the level that shows the direct vassals
  Then the limits between those lands show under the hatches, as between any vassals
```

> **Built 2026-11-14 (CARTO-445), not walked yet** — `core` and the atlas; the Cartographer's colour field waits on the
> design system's « no colour » (`files/plans/cartographer/ds-request-no-colour.md`). The dev: *"keeping its borders
> without a colour says that we do not tell the history of these countries — too far, no direct dealings"*; *"it keeps
> its name; it just has no colour, that's all"*; and a hatch is made of colours, so none. A tint carries its painted
> share per level (`core/pipeline/fillBuffers`, `TINT_BYTES`), mixed by the zoom in `fills/fillShader`.

## The borders

```gherkin
Scenario: from afar a parchment line, close up the drawn border
  Given the whole sheet in view
  Then the borders are wide parchment lines, at 45 % of their width and 60 % of their opacity
  When I zoom in toward 0.4
  Then they cross into the close-up border: a cream core inside a dark brown casing, at their whole width and opacity
  And close up they take a light blur, 1 px, so they lie in the map rather than over it
```

> **Why a casing** (A11Y-101): no single ink clears 3:1 against a palette that spans a wide lightness range; a light
> core in a dark casing does, whichever fill it crosses. **The crossing by zoom has no plan of its own** — built on
> 29/10 on the dev's screen (ATLAS-302). The borders follow the zoom continuously, not the levels: a slope the levels of
> detail did not take over.

```gherkin
Scenario: a border's hand
  Given two territories whose shared limit the Cartographer draws dashed
  Then the atlas draws it dashed, its dashes sized in screen pixels
```

> **Not drawn yet** (`core/editor/atlasBorders.ts`): a hand's weight from the table — the atlas draws the vassals' border
> at `VASSAL_HAND_WEIGHT` since 09/11 (ATLAS-398), its other hands at one weight — and a dotted hand, drawn dashed
> (`rules/known-issues/atlas.md`).

## The tribes

~~Scenario: a tribe's colour vanishes toward its limit — whole deep inside, fading out over the 30 km before its outline.~~

> **Replaced 2026-11-02, on the dev's word** — the fade cost 5 s for the Kimek-Kipchak on his 1100, and he asked for
> Illustrator's offset path instead: *"the shape drawn, and inside it an inner offset; the full colour, and the offset at
> half"*, then *"make it irregular, sometimes wider, sometimes thicker, to show the variation"*. Seen the same night:
> *"we have created a cartographic language — the notion of uncertainty is well represented"*. The fade stays in the
> settings panel (‹H›) beside the band, to compare.

```gherkin
Scenario: a confederation's band
  Given the Kimek-Kipchak, a confederation of tribes (until CARTO-447, every tribe)
  Then from its outline inwards, a band of half its colour, then its full colour deeper
  And the band is 30 km wide on average, undulating between about 15 and 45 km along the outline
  And the undulation is the same at each opening
  And no stroke runs along the outline, and no colour passes it
  And where a tribe meets a kingdom, the kingdom's frontier stroke shows, never a border between two states

Scenario: the band in the Cartographer
  Given the same tribe open in the Cartographer
  Then its band widens and narrows at the same places as in the atlas (`core/editor/tribeFeather`, `bandWidthKm`)

Scenario: the band tuned
  When I move « band irregularity » or « band wavelength » in the settings panel (‹H›)
  Then the band changes at once, nothing rebuilt
  And choosing the fade outside the limit lays the tribes again, its colour now measured against its neighbours
```

> **Built 2026-11-02 (ATLAS-333's measure, ATLAS-344).** The band costs 0.34 s for the Kimek-Kipchak where the fade cost
> 5.1 s: a colour that stays inside measures nobody else's ground. **Not walked in the Cartographer yet**: whether its
> band widens at the same places as the atlas's (the shader turns the relief's `v`, north at 1, to the frame's).

```gherkin
Scenario: a tribe's margin
  Given the Prussians, a tribe
  Then from its outline inwards: 3 km bare, the relief showing, then 14 km of half its colour, then its full colour
  And both limits undulate along the outline, as a confederation's band does
  And the same tribe open in the Cartographer is drawn the same, at the same places

Scenario: a distant country
  Given the Chola empire ranked « pays lointain »
  Then its colour is full from its outline to 15 km inside, half from 15 to 30 km, nothing at its heart
  And both limits undulate, as an outlined tribe's do
  And its borders are drawn as any country's, against another distant country too
  And its name is written as a country's, in the ink, at 50 % and with no white edge, from the furthest zoom on

Scenario: three peoples in the rank list
  Given a territory's window in the Cartographer
  Then its rank list offers « confédération de tribus », « tribu », « tribu à contour » and « pays lointain »
  When I give a territory one of them
  Then it is drawn in that people's look, in the Cartographer and in the atlas
```

> **Built 2026-11-15 (CARTO-447), not walked yet.** The dev: a **confederation** is several tribes — the great groups of
> Central Asia — and keeps the band every tribe had; a **tribe**, a small people — the Baltic ones — takes the margin,
> *« 5 km complètement transparent… ou peut-être même 7 »*, then 7 km at half, then full, *« de manière irrégulière »*;
> on seeing it, the half band *« plus épaisse »*, 14 km, and the bare one *« disons à 3, ou 2,5 km »*, 3 (same evening).
> One constant in core (`TRIBE_MARGIN_FEATHER`). No file renamed: he re-ranks his territories himself. **The distant
> country**, the same evening: *« la même chose que la tribu outline, mais avec des bandes un petit peu plus larges »*,
> its borders kept — *« c'est des pays et pas des tribus »* — and its name a country's, *« noir, opacity 50 %, pas de trait
> blanc autour »* (`TRIBE_DISTANT_FEATHER`, `DISTANT_NAME_OPACITY`).

## The countries' names

```gherkin
Scenario: a name written inside its country, as large as it allows
  Given the first level
  Then each realm's name is written inside the land it holds, bent along its shape, in Fondamento
  And it is written as it is entered, capitals and small letters, never forced to capitals
  And it is its full name where that reaches four cells of the grid, its short name otherwise
  And the short name is the one entered in the Cartographer, else the full name with its title dropped: « France »
```

> After Crusader Kings III, the dev's reference of 27/10 (a layout reference, not a source). Mixed case chosen on the
> bench, 28/10 — capitals alone judged *"not great"*; the dev panel's `capitals` switch, off, forces them. The short name: one rule in
> `core/data/shortName` (CARTO-307); a box in the Cartographer forces it everywhere (CARTO-318). ~~The title cut to its
> initials, « K. of France »~~ — refused by the dev as an abbreviation; struck in `country-names.md` on 2026-11-01.

```gherkin
Scenario: a country whose name its author hid
  Given a territory whose box « Afficher le nom » is unticked in the Cartographer
  Then no name is written for it at any level, short or full, inside its land or beside it
  And its fill and its borders are drawn as any country's
  And no other country's name is laid over its ground
  And the console does not count it among the countries with no name, no short name or no room
```

> **Built 2026-11-29 (CARTO-599)** — the dev, before 1200's Empire at the third level: the names shown are chosen by
> hand. One reading, `isNameShown` (`core/data/shortName`); the territory is left out of the names asked for
> (`loading/namesRequest`'s `writtenNames`), so the page and the build place the same; the console's counts leave it out
> (`stages/names`'s `missingNotes`). Tried in the suite; not seen in the atlas yet.

```gherkin
Scenario: a country too small for its name is named beside it
  Given a coastal territory with no room for its name inside
  Then its short name is written straight on the nearest free ground — the sea, or unclaimed land — near its coast
  And a landlocked one is named on a neighbour's land, never over another name, tied to its own ground by a line of dots
```

> **The offset label** (`étiquette déportée`), 29/10 (`af8692e`, `df6471c`). Without the dots, an enclave's name reads as
> its neighbour's.

```gherkin
Scenario: the names follow the levels
  Given the first level, the realms named
  When I cross into the second level
  Then the realms' names cross-fade into the names of the level: each direct vassal named in its own land
  And every name goes to its watermark, 40 %
  When I cross into the third level
  Then the vassals' own vassals are named, and the names keep their watermark
  When I cross into the closest level
  Then every deeper vassal is named
```

> **One level in at a time, crossing over**, never a jump (the dev, 27/10: *"everything appears in a fade, everything refreshes in a fade"*). The watermark leaves room for the cities over the names (A11Y-001, his choice).

```gherkin
Scenario: the names' white edge goes as one comes in
  Given the whole sheet in view
  Then each name has a white edge around its ink
  When I zoom in past 0.1
  Then the edge thins, and it is gone by 0.4
  And close up the names take a light blur, 0.6 px, lighter than the borders'
```

```gherkin
Scenario: a tribe's name is inverted
  Given a tribe named on the map
  Then its name is white ink on a thin brown edge — the tribes are told from the states at a glance
  And close up its edge stays, thinner, and it is not blurred
```

```gherkin
Scenario: a name behind a ridge still shows
  Given a steep camera, a name behind a mountain from the camera
  Then it is drawn over the relief, whole
```

> **Chosen for legibility** (the dev, 28/10): a flat sheet at the ground's median height would be cut by the hills under
> it. Cosmetic cost, stated: under a steep camera a name shows through a ridge.

## What this does not do

- **Nothing is clickable** — a country answers no click (ATLAS-147, [s99](s99-holes.md) A-06).
- **The uncertainty is not drawn**: neither the blur of an uncertain limit nor the hatching of an uncertain belonging
  (DESIGN-262) exists yet. Every border and every fill is drawn as certain.
- **A country no level finds room to name** is said in the console only (`e38123d`) — [s99](s99-holes.md) A-10.
- **Close up the names' contrast is about 1.7:1** (computed, not measured): the dev's choice, A11Y-001.
- **Greenland and Iceland are Norwegian** in `years/1100` (historically 1261–1262) — his data, his call, pending.
