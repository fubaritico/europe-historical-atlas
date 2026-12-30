# 02 — Create a territory that does not exist: the Kingdom of France, 1100

> [Index](s00-index.md) · **the central case.** OHM carries the Kingdom of France at 1100 as a _label-only_
> relation: it has the name, `border_type=kingdom`, `place=country` and a Wikidata id, and **no geometry
> at all**. Measured 2026-09-22.
>
> Geographically this is the best possible exercise: the royal domain's eastern limit in 1100 runs along
> the Scheldt, the Meuse, the Saône and the Rhône — _les quatre rivières_ — so it is mostly a **snapping**
> job, with free-hand reporting only where it leaves the water.

## Creating the identity

```gherkin
Scenario: create a territory from nothing
  Given "europe-1100.json" is loaded
  When I press [+ New territory]
  Then {Details} opens an empty form
  And the form asks for: French name and short name, English name and short name, rank, exists from, exists to, Wikidata id, suzerain, colour
  And then, apart, for its display on the map, then its id, its status and its territory of the CMS (CARTO-843, s07)
  And the territory is created with no territory
  And it appears in {Territories} marked "no outline"
  And it becomes the selected territory
```

> **The short name joined the list on 2026-10-29** (CARTO-307): under the name, optional — see
> [s07](s07-manage-the-registry.md), « The short name the atlas writes ».

```gherkin
Scenario: fill the identity by hand
  Given an empty territory form
  When I type "Kingdom of France" in the name field
  And I choose "kingdom" from the rank list
  And I choose "country" from the status list
  And I type 987 in "exists from"
  And I leave "exists to" empty
  And I leave the suzerain empty
  And I leave the colour on "automatic"
  Then the territory reads "Kingdom of France · kingdom · 987–" in {Territories}
  And it takes a palette colour no neighbour is using
```

> **Colour**: explicit when given, palette-by-adjacency otherwise. Already how `pinnedRegionColor` +
> `assignRegionColors` work. Groundwork §6 quater warns: if _every_ territory is pinned, the anti-collision
> stops working and two neighbours can come out identical.

```gherkin
# CARTO-445 — the dev, 2026-11-14: a country whose history the atlas does not tell (India, sub-Saharan Africa).
Scenario: a territory with no colour
  Given the Chola empire is in {Territories}
  When I choose « No colour » in its colour field
  Then its fill disappears and the backdrop shows under it
  And its borders and its name stay
  And where it overlaps a coloured neighbour, the neighbour's stripes alternate with empty ones, the backdrop showing
  When I save and reopen the map
  Then it still has no colour
  When I choose « Automatic » again
  Then the palette gives it a colour no neighbour uses

# CORE-486 — the dev, 2026-11-19: the Karelians half Novgorod's, half no one's.
Scenario: a contested ground half a territory's, half no one's
  Given Novgorod's outline extends over the Karelians, who have no colour
  Then the common ground shows Novgorod's green stripes, the backdrop between them
  And the atlas shows the same stripes, the bare relief between them, the Karelians' name over it
  When both territories of a ground have no colour
  Then the ground is not hatched
```

> **CORE-486, built 2026-12-17, not walked yet**: an uncoloured territory lays an empty stripe in both applications
> (`core/data/overlapHatches`, the Cartographer's `projectedHatches` and `hatchPainter`, the atlas's hatch shader through
> a presence per stripe, `core/pipeline/hatchBuffers`); the map of 1100 is not changed yet — the Karelians and Novgorod's
> outline are the data's, the historian's or the dev's.

> **Built 2026-11-14 (CARTO-445) and 2026-11-19 (CARTO-484), not walked yet**: the file, the palette and the painters
> know « no colour » (`none`); **the form's colour field offers the three states** — « Color », « Automatic », « None »
> (the design system's `allowNone`, 0.10.0) — so every `When` above has its gesture. A territory with no colour keeps the
> tool's blue outline in the Cartographer, as every outline does; the atlas draws nothing of it but its name and, for a
> country, its borders. **A tribe with no colour is the « name-only people »** (glossary): no fill, no fade, no edge.
> **Not built**: the rail's swatch still offers a colour or « Automatic » only — on a territory with no colour,
> « Automatic » there changes nothing (`recolouring`).

```gherkin
# Superseded 2026-11-06 (CARTO-186 archived): identities come from the Cliopatria import, never built.
Scenario: pull the identity from OHM instead of typing it
  Given OHM holds "Kingdom of France" at 1100 with a Wikidata id and no geometry
  When I press [Import identity from OHM…]
  And I search "France"
  And I choose "Kingdom of France (Q…) — kingdom · country · no geometry"
  Then the form is filled: name, rank, status, dates, Wikidata id
  And the French name is taken from `name:fr` when OHM has one
  And the territory is created with no territory
  And its provenance records "identity: OpenHistoricalMap (CC0)"
```

> **This is the find of the measurement.** For 1100 OHM supplies the _identity_ of what it cannot draw —
> and `name:fr` is present on 81 % of relations, in an atlas written in French. Retyping it would be
> waste. **Hole H-01**: does this query OHM live, or read the cached `relations.json` the spike already
> holds?
>
> **The chrome is English, the content is not, and nothing about the 2026-10-08 decision touches this.**
> A territory's name is **data**: *"Reaume de France"* is period spelling, `name:fr` is why it reads in
> French at all, and the atlas publishes it as written. What is English is the interface around it —
> buttons, labels, the status bar, the notices. So the status bar reads `Drawing in Reaume de France`:
> an English verb, and the name verbatim. Translating a territory's name would be editing a historical
> record, which is the one thing this tool must never do.

## Drawing the territory

```gherkin
Scenario: validating the form hands me the Pen
  Given I have filled the form for "Kingdom of France"
  When I press [OK]
  Then the territory is created with no territory
  And it becomes the drawing target
  And ⟨draw⟩ becomes the active tool, without my asking for it
```

```gherkin
Scenario: I always know who I am drawing for
  Given I have selected a territory in {Territories}
  Then a notice announces it — "Drawing: Kingdom of France", with its colour swatch
  And the notice withdraws on its own after about five seconds
  When there is no drawing target
  Then the Pen refuses to place an anchor, and says which territory to select first
```

> **The gap the dev found**, 2026-09-22 — and it is the sharper half of his question. You switch to the Pen
> and place four hundred anchors, and **nothing on screen says which territory they land in**. Drawing an
> entire frontier into the wrong country is a mistake noticed only afterwards, and undoing it is four
> hundred steps or one, depending on nothing useful.
>
> **Revised by the dev, 2026-10-08: the notice is transient, not permanent.** *"C'est un petit peu comme
> une sting bar — lorsque tu sélectionnes, ça apparaît, ça reste 5 secondes et ça s'en va."* It is not
> pinned to the cursor either. **And it is explicitly not a priority** — the state behind it exists (step
> 4d-2 (c1)), the display is whatever reads best.
>
> **The tension worth carrying into that decision, and nobody has settled it.** The paragraph above
> justifies the notice by a mistake that is noticed *afterwards* — so an announcement that withdraws after
> five seconds does not cover the case it was written for: start drawing a minute later and the screen is
> silent again. The dev's own second variant does cover it — *"ça peut apparaître 5 secondes en haut, puis
> ça se met en tout petit, en bas à gauche ou en bas à droite du viewport"* — because something stays.
> Whichever is chosen, the **refusal** is unaffected: with no target the Pen does not place an anchor, and
> that is the guarantee the state actually enforces.
>
```gherkin
Scenario: choose the territory by clicking its fill
  Given ⟨edit⟩ is active
  When I click inside the fill of "Holy Roman Empire", away from any handle
  Then "Holy Roman Empire" becomes the drawing target, and ⟨edit⟩ stays the tool
  When a duchy is drawn inside the kingdom and I click inside the duchy
  Then the duchy becomes the target — the territory painted on top wins
  When I click on unclaimed ground
  Then no territory is the target any more — as in Illustrator, a click on nothing deselects
```

> **A second way to the same choice — the dev's request, 2026-10-11**: *"en cliquant dans le plein
> d'une forme … on puisse la sélectionner, même si on peut le faire avec le panneau."* It adds a route,
> it does not change the rule below: you still pick **who** before you act. Only the white arrow does
> it — under the Pen, a click in a fill places an anchor, since one draws over a neighbour all the time.

> **Selecting the target is a gesture of `{Territories}`, not of the toolbar** (the dev, 2026-10-08): you pick
> **who** first, then you act. That is the deliberate difference from Illustrator, where selecting a point
> selects the object that holds it. Here the question *"whose points am I moving?"* is answered before the
> gesture rather than deduced from it — which is why the target governs ⟨edit⟩ as much as ⟨draw⟩.

## Picking a tool is always allowed — it is the cursor that refuses

```gherkin
Scenario: the Pen is in hand and nobody is selected
  Given a year is open and no territory is selected
  When I choose ⟨draw⟩
  Then ⟨draw⟩ becomes the active tool
  And over the canvas the cursor is `not-allowed`
  And a click places nothing, and says which territory to select first
```

```gherkin
Scenario: reach for a territory with the Pen in hand
  Given ⟨draw⟩ is active and no territory is selected
  When the pointer leaves the canvas and enters {Territories}
  Then the cursor becomes the browser's own default arrow
  When I click a territory in the list
  Then it becomes the drawing target
  And a notice announces it, and withdraws on its own after about five seconds
  When the pointer returns to the canvas
  Then the cursor is the Pen's cross
  And a click places an anchor in that territory
```

```gherkin
Scenario: the arrow waits for the same thing
  Given ⟨edit⟩ is active and no territory is selected
  Then over the canvas the cursor is `not-allowed`
  And a click selects nothing — there is no territory whose points it could select
```

```gherkin
Scenario: the target disappears under an undo
  Given "Kingdom of France" is the drawing target and ⟨draw⟩ is active
  When I press ‹ctrl+z› and the creation is taken back
  Then no territory is selected
  And the cursor becomes `not-allowed` without my touching the tool strip
```

> **Settled 2026-09-22 and re-affirmed by the dev on 2026-10-08**: a tool can always be picked up, and
> the **cursor** carries the refusal. `CURSORS.md` records `not-allowed` as the answer.
>
> **Why the cursor rather than a disabled button.** Both were on the table on 2026-10-08 — the dev first
> said *"la plume et la flèche doivent être désactivées"*, then recognised the earlier decision and kept
> it. The cursor is the better of the two for a reason the canvas makes plain: it answers **where** the
> gesture is refused rather than **whether** the tool exists. The Pen is perfectly usable the moment a
> territory is selected, and nothing about the tool itself is unavailable; what is missing is a subject. A
> greyed button says "this tool is broken"; `not-allowed` under the pointer says "not on this ground,
> not yet", which is true.
>
> **And it applies to ⟨edit⟩ exactly as it does to ⟨draw⟩** — the dev's own argument, and it is the less
> obvious half: selecting points with nobody selected is selecting *whose* points? The arrow has the same
> missing subject, so it gets the same refusal.
>
> **The general rule this scenario establishes, and it belongs to the whole application**: the tool
> cursors are the **canvas's** and nowhere else. The chrome is DOM — a list, a form, a button — and over
> DOM the pointer is whatever the platform says: an arrow over a row, a caret over a field. That is not a
> nicety here, it is load-bearing: **the gesture that chooses the target is a click in `{Territories}`**, so
> the pointer has to be clickable-looking exactly where the canvas refuses it.
>
> **The last scenario is the one no interface produces** — the target is session state and the territory is
> document state, so `ctrl+z` takes the subject away under a tool that was legitimate a second earlier.
> Nothing needs to watch for it: the cursor is derived from whether the target resolves, and after the
> undo it does not.

### The cursor belongs to the zone under the pointer

Dictated by the dev as a walk across the screen, 2026-10-08, and written as the walk rather than as a
table — the sequence is what makes it obvious.

```gherkin
Scenario: a walk from the toolbar to the canvas and back
  Given ⟨draw⟩ is active and no territory is selected
  And the pointer is over the {Tools} strip
  Then the cursor is the browser's own default
  When the pointer enters the canvas
  Then the cursor says the Pen cannot be used: there is no territory to draw in
  When the pointer leaves the canvas for {Territories}
  Then the cursor is the browser's own default again
  And I can see which row I am about to click
  When I click a territory
  Then it becomes the drawing target
  When the pointer returns to the canvas
  Then the cursor is the Pen's cross
  And it adapts to what lies under it — starting an outline, extending one, closing one
  When the pointer leaves the canvas to reach the {Tools} strip
  Then the cursor is the browser's own default
  And I can choose ⟨navigate⟩ or ⟨edit⟩ without a tool cursor in the way
```

```gherkin
Scenario: the tools that need no subject
  Given no territory is selected
  When I choose ⟨navigate⟩
  Then the pointer over the canvas is the open hand
  And panning and zooming work, because they belong to no territory
```

> **The rule in one line**: a **tool** cursor exists only over the **canvas**. Everywhere else the pointer
> is the platform's — an arrow over a row, a caret in a field, whatever a button gives.
>
> **And it costs no code, which is the part worth knowing.** `cursor` is a CSS property of an element, so
> setting it on the canvas node applies it over the canvas and nowhere else; the browser restores the
> surrounding pointer on its own. There is no "pointer left the canvas" handler to write and therefore
> none to forget — the transitions in the walk above are satisfied by construction.
>
> **Why the walk had to be written down**: the gesture that gives the Pen a subject is a **click in the
> chrome**. If a tool cursor leaked outside the canvas, the one pointer the author needs to aim with — on
> the row of the territory they are about to select — would be the one saying "you cannot draw here".

## The status bar names the action and whose it is

```gherkin
Scenario: drawing, and the bar says in whose territory
  Given ⟨draw⟩ is active and "Kingdom of France" is selected
  When I place the first anchor
  Then the status bar reads "Drawing in Kingdom of France"
  And it keeps reading it while I place the rest
```

```gherkin
Scenario: selecting points, and the bar says whose
  Given "Kingdom of France" is selected and ⟨edit⟩ is active
  When I select one or more of its anchors
  Then the status bar reads "Selecting path from Kingdom of France"
  When I start dragging the selected anchors
  Then the status bar reads "Moving path from Kingdom of France"
  When I release
  Then the bar stops naming an action and shows what lies under the pointer again
```

```gherkin
Scenario: the same sentence for every gesture that has a subject
  Given "Kingdom of France" is selected
  When ⟨draw⟩ is active and the pointer enters the snapping radius of the outline's first anchor
  Then the status bar reads "Closing the outline of Kingdom of France"
  When ⟨draw⟩ is active with ⟨snap to coast⟩ and the pointer is within range of the coastline
  Then the status bar reads "Following the coastline for Kingdom of France"
  When ⟨draw⟩ is active with ⟨snap to river⟩ within range of the Meuse
  Then the status bar reads "Following the Maas for Kingdom of France"
  When ⟨edit⟩ is active over a stretch away from any handle
  Then the status bar reads "Inserting a point into Kingdom of France"
  When ⟨draw⟩ hovers an anchor another outline also holds
  Then the status bar reads "Branching from a shared anchor — held by 2 paths"
```

```gherkin
Scenario: no subject, so the bar says what to do about it
  Given no territory is selected
  When ⟨draw⟩ or ⟨edit⟩ is active and the pointer is over the canvas
  Then the status bar reads "Select a territory to draw in"
  And the cursor is `not-allowed`
```

> **The dev's call, 2026-10-08**: *"dans la status bar on a une description de l'action — Drawing in
> Territory · Selecting Path from Territory · Moving Path from Territory"*, with the principle stated and the
> declensions left to be written out.
>
> **And it closes the hole the transient notice left open.** The notice withdraws after about five
> seconds; the status bar does not. So the mistake this whole section exists to prevent — four hundred
> anchors landing in the wrong country unnoticed — is guarded by the **bar**, continuously, while the
> notice only announces the change of subject. That reverses which of the two is load-bearing, and it is
> why the notice being transient costs nothing.
>
> **The pattern, so a new gesture needs no new decision**: a verb for what is happening, and the territory it
> is happening to. Present participle, the territory's name verbatim, never its id. A gesture with no subject
> gets no sentence of this kind.
>
> **Both are shown at once — settled by the dev, 2026-10-08**: *"toutes ces informations doivent être
> affichées à la fois, l'action et le nombre de points insérés. Je ne vois pas pourquoi l'un prendrait la
> place de l'autre."* So the action description and a transient result are **two zones side by side**, not
> one slot taken in turn. That closes a question raised here an hour earlier as an open one, and it closes
> it the right way round: a result that overwrote the action would blank the subject at the exact moment
> four hundred anchors were going down.
>
> ```
> Drawing in Kingdom of France          inserted 412 vertices from the coastline
> ```
>
> **The interface is in English — the dev's call, 2026-10-08**: *"tous les textes seront en anglais."*
> The strings above are therefore shipped as written, not translated. **That is the Cartographer only**;
> the atlas stays French, being the published product whose margin degrees are already written `30°O`.
> One consequence worth naming: the ICU MessageFormat layer decided for the atlas on 2026-09-24 is not
> needed here, so this application carries no translation table at all.
>
> The ⟨edit⟩ gestures here are [s03](s03-edit-existing-border.md)'s subject; they are written beside the
> Pen's because the sentence is the same shape for both, and the subject it names is this scenario's.

```gherkin
Scenario: leave the Pen without having drawn anything
  Given "Kingdom of France" was just created and holds no territory
  When I press ‹A› and select another territory
  Then the Kingdom of France is kept, not discarded
  And it stays in {Territories}, marked "no outline"
  And [Draw territory] on its card hands me the Pen again, with it as the target
```

> **The dev asked whether it should be deleted instead** — _"le fait de sélectionner un autre outil, sans
> avoir fait de tracé, ferait que ce nouveau pays serait effacé"_. **No, and the reason is measured**: at
> 1100 OHM gives the Kingdom of France its name, rank and Wikidata id with **no geometry at all**, and bulk
> identity import ([s07](s07-manage-the-registry.md)) creates dozens of such territories at once. A
> territory-less territory is not an odd transient state, it is the normal starting state of this whole map.
> Discarding one on a tool change would also throw away a filled-in form with no warning — the same loss of
> work refused for file replacement in [s05](s05-derive-a-year.md).
>
> **What keeps the list from filling with ghosts**: the "no outline" marker, the _appears in no year_
> filter already in s07, and the pre-publication check.

```gherkin
Scenario: start an outline
  Given "Kingdom of France" is the drawing target and has no territory
  When I press [Draw territory], or press ‹P›
  Then ⟨draw⟩ becomes the active tool — the Pen
  And the cursor becomes a cross
  And the Pen's group offers ⟨free point⟩, ⟨snap to coast⟩, ⟨snap to river⟩ and the Pencil
  And ⟨free point⟩ is active by default
  And no Bézier handle is ever offered: a click places a point, a drag does not curve anything
```

> **The modes are the Pen's tool group — the dev's call, 2026-10-11, "copier pas à pas Illustrator".**
> No separate strip: the Pen's button carries Illustrator's corner triangle, and holding it, right-clicking
> it or pressing → opens its hidden tools — *Pen* (P), *Pen — follow the coast*, *Pen — follow a river*.
> The square marks the one in use, the button takes its name, and choosing a row puts the Pen in hand.
>
> **⟨reuse border⟩ is gone**, and nothing replaced it: reusing a neighbour's line is _duplicating a path_,
> which is a command on an existing outline rather than a mode of the Pen. See the section below and
> [s00](s00-index.md).

```gherkin
Scenario: how the outline in progress reads on screen
  Given I have placed eleven anchors and the outline is still open
  Then the eleventh anchor is drawn solid, in selection blue
  And the ten before it are drawn white with a blue outline
  And a rubber band runs from the eleventh anchor to the pointer
  And every handle is about 8 screen pixels across, at any zoom
```

> The dev: _"Les points d'une même ligne en cours de dessin sont blancs à part le dernier qui est bleu."_
> The selection blue is a reserved ink, never a territory colour — see [s00](s00-index.md).

```gherkin
Scenario: follow the coast without placing points by hand
  Given ⟨draw⟩ is active and no point has been placed
  When I choose ⟨snap to coast⟩
  And I click near the mouth of the Somme
  Then a first vertex is placed exactly on the coastline contour
  When I click near the tip of Brittany
  Then the whole coastline sub-path between the two is inserted
  And the status bar reads "inserted 412 vertices from the coastline"
  And those vertices carry provenance "Natural Earth 10m (public domain)"
```

> Two clicks, several hundred exact points. The coastline contour already exists —
> `createMaskCoastlineSource`, marching squares over the land mask.

```gherkin
Scenario: see the stretch before the click that inserts it
  Given ⟨draw⟩ follows the coast and an anchor sits on the coast at the mouth of the Somme
  When the pointer moves along the shore towards Brittany
  Then the stretch from the Somme to the coast vertex under the pointer is drawn, heavier than the outline
  And that vertex is emphasised and the cursor shows the snapping mark
  And the status bar reads "Following the coastline for Kingdom of France"

Scenario: an island or a looping coast is followed the short way round
  Given the two clicks lie on the same closed contour
  Then the stretch inserted is the shorter of the two ways round it

Scenario: the short way runs back over what was laid
  Given the outline runs along a closed contour and I click its far side
  When the shorter way back to that vertex runs over anchors already placed
  Then the other way round is inserted, and nothing is laid twice
  When both ways would — or the line is open and the click goes back down it
  Then only the vertex is placed, and the console says why

Scenario: a second click on the vertex already placed
  When I click again on the coast vertex the outline already ends on
  Then nothing is placed, and nothing is reported as inserted

Scenario: the coast is out of reach
  Given ⟨draw⟩ follows the coast
  When the pointer is further from any coast than the snapping radius
  Then the status bar reads "Drawing in Kingdom of France — no coastline within reach, placing points freely"
  And a click places an ordinary free point
  And the Pen goes back to the mode it came from — see "The Pen finds the coast and the rivers by itself" below
```

> **Decided with the dev, 2026-10-11.** The preview is his call — *"avec l'aperçu"* — and the reason is
> the cost of being wrong without it: between the Channel and the Atlantic, the difference is thousands
> of anchors, learnt only after the second click. The short way round is mine, taken on the approach he
> approved: the long way from the Somme to Brittany is the coast of the whole continent. The out-of-reach
> line keeps the territory in the sentence, because the bar's rule is that it always names whom the action
> is for. Snapped anchors carry the provenance the land mask declares (`"Natural Earth 10m land minus
> lakes"`, public domain), read from the mask itself.

## The Pen finds the coast and the rivers by itself — the dev, 2026-10-12

```gherkin
Scenario: the plain Pen reaches a coast
  Given ⟨draw⟩ is the plain Pen and "Kingdom of France" is the drawing target
  When the pointer comes within the snapping radius of a coast
  Then the coast vertex under it is emphasised, as when the Pen follows the coast
  And the status bar reads "Following the coastline for Kingdom of France"
  When I click
  Then an anchor is placed exactly on the coast vertex
  And the Pen becomes "Pen — follow the coast", without my asking for it
  And the result zone reads "Pen — follow the coast", and the Pen's button takes that name
  When I click further along the same coast
  Then the whole stretch between the two is inserted, as in "follow the coast without placing points by hand"

Scenario: the plain Pen reaches a river
  Given ⟨draw⟩ is the plain Pen
  When I click within the snapping radius of the Maas
  Then an anchor is placed exactly on the river's vertex
  And the Pen becomes "Pen — follow a river", and the result zone says so
  When I click further along the Maas
  Then the stretch between the two is inserted

Scenario: the Pencil reaches a coast or a river
  Given ⟨draw⟩ is the Pencil and I am dragging a freehand stroke inland
  When a point of the stroke falls within the snapping radius of a coast or a river
  Then that point is placed exactly on its vertex, and the freehand stroke stops there
  And the rest of the drag places nothing until I release
  And the Pen follows that coast or that river, and the result zone says which
  When I click further along it
  Then the whole stretch between the two is inserted

Scenario: a coast and a river both within reach
  Given the pointer is within the snapping radius of a coast and of a river, at an estuary
  Then the nearer vertex of the two is the one offered, and the one a click takes

Scenario: from the coast to a river, and back to the land
  Given the plain Pen reached the coast, and follows it
  When I click within reach of a river and out of reach of the coast
  Then the Pen follows the river
  When I then click where neither the coast nor a river takes the click
  Then the Pen is the plain Pen again — the mode it started from, not the coast

Scenario: leaving the water gives the Pen back
  Given the Pen follows a coast or a river
  When I click where neither takes the click — a free point, or an anchor away from them
  Then that click places its point, as it would have before
  And the Pen goes back to the mode it came from: the plain Pen, or the Pencil
  And the result zone names that mode
  When I had chosen the coast or the river mode myself rather than reached it
  Then it goes back to the plain Pen

Scenario: what does not switch
  When a click closes the outline on its first anchor, or inserts a point into the target's own stretch
  Then the mode does not change
  When a click falls off the map and places nothing
  Then the mode does not change either
```

> **The dev's request, 2026-10-12**: *"il faudrait que tu puisses avoir l'aimantation sur les côtes quand
> tu es en mode P simple et P free-hand … quand tu ajoutais un point sur une côte, ça te fait directement
> basculer automatiquement vers cet outil."* The way back: *"ce serait logique qu'on revienne à ‹P› si
> on est éloigné (au premier clic, création de point, car sinon j'imagine que ça le fera tout le temps)."*
> And within the hour, the rivers too, and the mode it came from: *"si je suis sur l'outil free-hand,
> j'approche d'une côte … quand je commence à m'éloigner d'une côte, je reviens vers l'outil main
> libre"* — the same for a river.
>
> **The click decides, never the hover** — his own condition: a mode that followed the pointer would
> change under the hand at every pass along a shore. The hover only *previews* what the click will do.
>
> **Rivers switch too — his call, reversing mine.** I had proposed to keep rivers out, since a river
> crosses the land where borders are drawn freely and would catch strokes not meant to follow it. He
> wants them in. The cost stays: a stroke that brushes a river is caught by it; zooming in narrows the
> reach, which is counted in screen pixels.
>
> **Two rules of mine, proposed and accepted (*"vas-y"*)**: when a coast and a river are both within
> reach, the **nearer vertex wins** — the one criterion that favours neither layer; and from one water
> to the other the Pen **switches directly**, keeping the mode it started from as the one to go back to.
>
> **A cancelled stroke gives the mode back** — not a new decision, QUAL-005's rule applied: a gesture the
> system took back is one that did not happen, so a Pencil drag cancelled after it reached the water
> returns to the Pencil, and says so.
>
> **‹ctrl+z› does not give the mode back — the dev, 2026-10-12: *"pas besoin d'annulation pour
> l'instant."*** It takes the point back and **leaves the Pen following the water**; the next click off it
> returns to the starting mode. Restoring the mode was proposed and set aside for now, not refused.
>
> **What it costs, and it is my deduction, not his decision.** Under the plain Pen a layer now wins over
> a neighbour's anchor near it, as it already did under the coast mode (the Spain–Portugal fix above).
> Along a shore or a river that loses nothing: a neighbour's anchors there *are* the layer's vertices,
> and the layer click reuses them by index, so the border stays shared. What it loses is a neighbour's
> border running within the snapping radius of a coast or a river without following it — zooming in is
> the way out.

## The map's edges and corners — CARTO-257, the dev, 2026-10-18

> *« Pour toutes les zones qui sont dans les bords, comme par exemple le Groenland, c'est compliqué d'avoir un
> point parfaitement dans le coin. »* **A free point near an edge lands on it, near a corner in it** — a
> clamp of the free point, not a third layer to follow: an edge is straight in the projection, so two points
> on it already draw it, and following it would only add points. The coast and the rivers, a neighbour's
> anchor or border still come first; only a point that would have been free is clamped. The same reach as
> every snap, in screen pixels. The white arrow dragging one anchor clamps it too; a selection moved as a
> shape does not — clamping each point alone would bend it. ⟨retrace⟩'s free points and the Pencil's are
> clamped as the Pen's, and said the same way. **Within reach of the edge from just outside it counts too**:
> such a click, once refused as off the map, now lands on the edge (review, 2026-10-18). Two clicks — or two
> Pencil samples — landing on one corner place one point: a second would be a zero-length edge.

```gherkin
Scenario: a point near the map's edge lands on it
  Given the Pen is drawing the Kingdom of Norway near the top of the map
  When the pointer comes within reach of the edge
  Then the bar reads "Drawing in Kingdom of Norway — on the map's edge"
  When I click
  Then the anchor lies exactly on the edge, at the latitude of the map's top

Scenario: a point near a corner lands in it
  When the pointer comes within reach of two edges at once
  Then the bar reads "Drawing in Kingdom of Norway — in the map's corner"
  When I click
  Then the anchor lies exactly in the corner

Scenario: the white arrow drags an anchor into the corner
  Given the white arrow holds one anchor of the target
  When I drag it within reach of the top-left corner and release
  Then it lies exactly in the corner

Scenario: the coast comes first
  Given the coastline of Greenland runs within reach of the edge
  When I click near both
  Then the Pen follows the coastline, as anywhere else
```

### No border along the map's edge — built 2026-10-29

```gherkin
Scenario: an outline along the map's edge draws no border there
  Given Greenland's outline runs along the map's west and north edges, every anchor there on the edge
  When the borders are derived — in the Cartographer and in the atlas alike
  Then no border is drawn along those edges: the fill stops there, cut clean
  And its frontier with unclaimed ground is still drawn wherever it leaves the edge
  And a segment that only touches the edge at one end is drawn as any other
```

> **The dev, 2026-10-29**: Greenland traced along the frame drew a frontier against unclaimed ground along the cut —
> *« lorsqu'on trace une frontière sur le bord de la carte, ça n'affiche pas […] pour qu'on garde la découpe bien
> nette, comme si ça avait été découpé au laser »*. Nothing lies beyond the frame, so a segment with both ends on one
> edge has no far side (`editor/derivedBorders`, the frame from the land mask's box). On 1100 it removes four segments,
> all Greenland's. **Not walked yet.**

```gherkin
Scenario: follow a river
  Given the outline is open and its last vertex is on the Scheldt estuary
  When I choose ⟨snap to river⟩
  And I click near the Scheldt
  Then the nearest vertex on the nearest polyline is highlighted, with the river's name
  When I click again further upstream
  Then the sub-path between the two is inserted
  And its provenance is "Natural Earth 10m rivers (public domain)"
```

```gherkin
Scenario: the river I need is not in the dataset
  Given I want to follow the Scheldt
  When I hover near it with ⟨snap to river⟩
  And no polyline lies within the snapping radius
  Then the status bar reads "no river within 12 km — place points freely"
  And clicking places an ordinary free point
  And the Pen goes back to the mode it came from — see "The Pen finds the coast and the rivers by itself"
```

> **Hole H-02.** We hold **591** Natural Earth polylines, chosen by `scalerank`. The Saône and the Rhône
> are certainly there; the Scheldt and the Meuse are **not verified**. Three of _les quatre rivières_ are
> the 1100 frontier — if one is missing, the headline gesture of this scenario fails on the very case it
> was designed for. **Measure before building.**

```gherkin
Scenario: report a stretch by eye
  Given the border leaves the Saône and crosses the Langres plateau
  And I have the Duby atlas open beside me on paper
  When I choose ⟨free point⟩
  And I click where I read the border to run, using the coastline, the rivers and the cities as landmarks
  Then each click places one vertex
  And its provenance is "reported by eye — Duby (reference)"
  And no image is traced and no control point is placed
```

> Decided 2026-09-22. This is **fact extraction**, which the Duby and Euratlas licences permit, and it is
> what made both usable again. Groundwork §6 quinquies.

```gherkin
Scenario: draw a border freehand with the Pencil
  Given ⟨draw⟩ is the Pencil and "Kingdom of France" is the drawing target
  When I press and drag across the map
  Then a free point is laid at most every 200 ms while the pointer moves, and none while it is held still
  And a last point is laid where I release
  And the outline stays open, to be closed as the Pen's is
  When I press ‹ctrl+z›
  Then the whole stroke is taken back, in one step
  When I press ‹P› with the Pen in hand
  Then the Pen moves to its next mode, and the result zone names it
```

> **The Pencil — the dev, 2026-10-11**, written here on 2026-10-12: it shipped the day before with no
> scenario. One point every 200 ms is his figure; ‹P› cycling the modes is his request (*"pressing ‹P›
> again must change the Pen"*). A sample that falls off the map is skipped, and said once per drag.

```gherkin
Scenario: take back the last point
  Given I have placed eleven vertices
  When I press ‹backspace›
  Then the eleventh vertex is removed and the rubber band follows the tenth
  When I press ‹escape›
  Then the whole outline in progress is abandoned
  And the territory is left with no territory
```

```gherkin
Scenario: close the outline
  Given the outline has 340 anchors and the pointer comes near its first
  When the pointer enters the snapping radius of the first anchor
  Then that anchor is emphasised and the cursor shows the closing mark
  When I click it
  Then the ring closes
  And the fill is painted in the territory's colour
  And {Territories} stops marking it "no outline"

Scenario: close without going back to the first anchor
  Given the outline is open
  When I press ‹enter›
  Then the ring closes on a straight segment from the last anchor to the first

Scenario: the closing click follows the water back to the first anchor
  Given the outline began on a coast vertex of an island and its last click landed on the same contour
  When the pointer comes near the first anchor
  Then the stretch of coast from the last anchor back to the first is drawn, the short way round
  When I click it
  Then that stretch is laid and the ring closes, as one step
  And the result reads "closed along the water, N vertices inserted"

Scenario: the way back would run over what was laid
  Given the outline only went out along an island's coast, from its first anchor to its last
  When I click the first anchor
  Then the ring closes the other way round the island, and nothing is laid twice
  When the line is open — a river, a mainland coast cut by the frame
  Then the ring closes on a straight segment: following the water back would fold the ring onto itself
```

> **Walked by the dev, round the Nile, 2026-10-14**: clicking the far side to go faster, the short way ran
> back over the points just laid — *« ça superpose des points sur le point et un chemin sur un chemin »*. One
> rule for the snapped click and the closing click: the shorter way **that lays nothing twice**.

> **Walked by the dev, Danish islands, 2026-10-14.** *« Je suis toujours obligé de m'arrêter au dernier point
> juste avant de clore pour pouvoir clore en suivant les côtes. Sinon, ça fait une ligne droite. »* The
> closing click short-circuited the snap: it closed before the Pen looked at the water. ‹enter› keeps the
> straight closing `s02` gives it.

> **H-04 settled 2026-09-22.** Closing by proximity to the first anchor, announced before the click, as
> the dev asked: _"arrivé à une certaine proximité, on peut fermer un tracé."_ ‹enter› is kept as the
> keyboard equivalent; double-click is not used, because it is the atlas's fly-to gesture and the two
> would collide.
>
> **The tolerance is in screen pixels, not kilometres** — so at continent scale it is genuinely about
> 50 km wide, and that is correct rather than a defect: nobody can aim finer than a pixel. It is the same
> constant as every other handle: `snapRadius / scale`.

## The neighbour — and the hard part

```gherkin
Scenario: the outline crosses a territory that already exists
  Given the Holy Roman Empire already claims Lorraine
  When I close an outline that overlaps it
  Then the overlap is reported, not silently resolved
  And I am told "Kingdom of France overlaps Holy Roman Empire over 1 840 km²"
  And I am offered: take the ground · leave it · adjust the outline
```

```gherkin
# CARTO-364 — the dev, 2026-11-06: "if one entity's outline spills over another's, it makes a zone hatched in the
# colour of the one and of the other". A mechanism, not a statement: a slip and a disputed ground look alike.
Scenario: the ground two territories cover is hatched
  Given the Kingdom of France and the Holy Roman Empire are drawn side by side
  When I drag a point of France's border a few kilometres into the Empire
  Then the ground both cover is hatched at 45°, a blue stripe and a yellow one in turn, over the relief
  And the stripes keep their width on screen at any zoom, and travel with the ground when I pan
  And ‹cmd+Z› takes the hatching away with the overlap

Scenario: four territories over one ground
  Given four territories cover the same ground
  Then it is hatched in four colours in turn, one piece, not six pairs one over another

Scenario: a vassal is not an overlap
  Given the Duchy of Aquitaine is drawn inside the Kingdom of France, its suzerain
  Then nothing is hatched between them, at any depth of homage

Scenario: an overlap the computation refuses
  Given an outline the geometry cannot read — a point placed twice, a line crossing itself
  Then its overlap is not hatched, and the rest of the map is
  And an error dialogue names the two territories and says to touch up the outline
  And it is said once: a gesture elsewhere does not open it again
```

> **The hatching does not resolve H-05b below**: the overlap is shown, never settled. Declaring a disputed zone with
> its source, so the atlas shows only those, is set aside (the dev, 2026-11-06: « restons simples »). Measured on his
> 1100 the same day: 17 overlaps, 11 under 1 km², the largest 24 km² (Paramara and Chaulukya).

> **H-05b — and only between peers.** `rasteriseRegions` today resolves overlap by "later index wins",
> silently, which in an editor would let the newest territory eat its neighbour with no trace. It stays open
> for two territories with no dependency between them, because contested ground is a _fact_ nobody can guess.
> A vassal inside its suzerain is a different thing entirely — see below.

```gherkin
Scenario: draw a duchy inside the kingdom that holds it
  Given the Kingdom of France is drawn and no duchy exists yet
  When I create "Duchy of Aquitaine" with rank "duchy" and suzerain "Kingdom of France"
  And I draw its outline inside France's territory
  Then no overlap is reported
  And France keeps its whole outline, uncut
  And the duchy paints the cells it covers, because it is the more specific territory
  And the border between them is drawn with the vassal hand, with nothing else declared
```

> **H-05a, settled by the dev's own example**, 2026-09-22: _"c'est un duché qui appartient à la France"_ —
> a vassal inside its suzerain is not an overlap, it is vassalage. Two consequences worth keeping:
>
> **The painting rule becomes hierarchy depth, not file order.** Today "later index wins" means reordering
> the entries in a file would change the map. Depth is deterministic and means something. It is also the
> fix for the recorded `colorBySuzerain` defect, which colours by index and never reads the hierarchy.
>
> **`subjectTo` says the law, not the power.** In 1100 William IX holds more land than Philip I, and fifty
> years later Aquitaine leaves for the Plantagenets. The vassal hand shows a legal tie while the reader
> sees that the vassal is twice the size of its suzerain — both true at once, neither faked.

```gherkin
Scenario: branch a new outline from an anchor that already exists
  Given the Holy Roman Empire's western limit already runs along the Meuse
  And ⟨draw⟩ is active with no outline in progress
  When I hover an anchor of that limit
  Then the anchor is emphasised and the cursor shows the branching mark
  And nothing offers to delete it
  When I click it
  Then a new outline starts from that very anchor — not from a copy of it
  And the status bar reads "branched from a shared anchor — held by 2 paths"
```

```gherkin
Scenario: follow a neighbour's border between two of its anchors
  Given the Holy Roman Empire's western limit runs along the Meuse
  And I have joined one of its anchors with the Pen
  When the pointer comes onto another anchor of the same limit
  Then the run of the limit between the two is previewed, the short way
  When I click it
  Then the outline follows that run over the Empire's own anchors — none is copied
  And the status bar reads "followed 96 anchors of a shared border"
  And moving any of those anchors afterwards moves both territories' borders
```

> **Built 2026-10-11, on the dev's request** — *"le snapping pour les frontières communes"*. An existing
> anchor wins over a free point: the border is already there. Undoing the closing and closing again
> shares the same anchors; only the points the outline created itself are new.
>
> **Corrected the same evening, the dev drawing Spain then Portugal**: an anchor no longer wins over the
> coast. A neighbour drawn along the shore leaves an anchor on every coast vertex, so with the Pen
> following the coast those anchors hijacked the click — *"j'ai la fonctionnalité branching"* — and the
> next click could not follow the shore from there. **Following the coast, the shore wins**, and a
> coast vertex that is already an anchor is **that anchor, reused by its index** — matched exactly,
> since an anchor placed from the coast is its vertex's own coordinates and nothing rounds it at save.
> So the junction stays one shared anchor and the coast is followed from it. Branching still holds off
> the shore. The cost: near the shore, a shared border is not followed anchor to anchor. **Since
> 2026-10-12 that holds under the plain Pen too**, which finds the coast by itself — see "The Pen finds
> the coast and the rivers by itself" above; zooming in is the way out.
>
> **The Pen inserts too** (the dev, 2026-10-11, expecting Illustrator's Pen over a selected path): with
> no outline in progress, over one of the **target's** stretches, the cursor shows a plus, the bar reads
> *"Inserting a point into X"*, and the click inserts an anchor into every ring over that stretch, as
> the white arrow does ([s03](s03-edit-existing-border.md)) — but without holding it for a drag. An
> anchor under the Pen is still branched onto, never deleted: the 2026-09-22 decision above stands.

> The dev, 2026-09-22: _"À partir d'un point sur lequel on clique, on ne le supprime pas comme dans
> Illustrator, mais on fait démarrer un autre tracé car nous aurons des points en commun sur plusieurs
> tracés."_ Illustrator's Pen deletes an anchor it is hovering; here that gesture is worth far more as a
> junction. Deletion lives under ⟨edit⟩ — [s03](s03-edit-existing-border.md).

```gherkin
Scenario: reuse the neighbour's line instead of redrawing it
  Given the Empire's western limit runs along the Meuse over 96 anchors
  When I select that run and press [Duplicate into the selected territory]
  Then the Kingdom of France gains a path running over those same 96 anchors
  And the anchors are NOT copied
  And moving any one of them afterwards moves both outlines
  And the status bar reads "96 anchors · 2 paths"
```

> **H-06 settled 2026-09-22, by the dev's own answer**: _"On duplique un tracé et on aura des tracés
> concomitants, c'est tout."_ The mechanism is in [s00](s00-index.md) and turns on one point: **the list
> is duplicated, the anchors are not.** Copying the anchors would put the two outlines back on independent
> geometry, and the sliver `extractRegionBorders` abolished at render time would reappear at authoring
> time.

## Rings inside rings — H-07, settled by the drawing target

```gherkin
Scenario: the geometry decides whether it is a hole or a second piece
  Given "Kingdom of Poland" is the drawing target and already holds territory
  When I draw a closed outline entirely inside one of its rings
  Then it is a hole — nothing is asked
  When instead I draw a closed outline disjoint from its territory
  Then it is a second piece, an exclave — nothing is asked either
```

> **H-07 settled 2026-09-22.** The hole asked how the _user_ says "this ring is a hole" rather than "a
> second piece of the same country". With a drawing target, the question disappears: **inclusion
> decides**. Contained → hole, disjoint → exclave. That is already what even-odd does at rest, so neither
> the format nor the rasteriser changes.

```gherkin
Scenario: a hole must be given to someone, or declared empty on purpose
  Given "Kingdom of Poland" is the drawing target
  When I close a ring drawn inside its territory
  Then I am asked, once, who holds that ground
  And I am offered: an existing territory · a new territory · nobody
  When I pick an existing territory
  Then the hole and the enclave are created together, as one undo step
  When I pick "a new territory"
  Then the form opens, and the same thing happens on validation
  When I pick "nobody"
  Then the ground is left unclaimed and recorded as deliberate
  And the pre-publication check does not report it as a defect
```

> The dev, 2026-09-22: _"il faut qu'on me dise, tu ne peux pas faire de trou qui n'appartienne à
> personne."_ **Asked rather than forbidden** — a genuine no-man's-land has to remain possible, which is
> the rule stated at the top of [s00](s00-index.md): the tool does not manufacture a defect on its own, and
> does not forbid a fact either.
>
> **Why this moment and no other.** Closing the ring is the only point where everything is known: exactly
> one territory surrounds the ground, so there is no ambiguity about the neighbour, and the author still knows
> why they drew it. Three days later in a check report, that reason is gone. This is
> [H-26](s99-holes.md) — the enclosed hole offered to its surrounding territory — moved to the moment it is
> born.
>
> **And the common case needs no hole at all**: an enclave held by a _vassal_ simply paints over its
> suzerain (H-05a above), with nothing cut out. A hole is only needed when the enclave belongs to a **peer**
> — the Three Bishoprics inside Lorraine — or when the ground really is held by nobody.

## Seeing the result

```gherkin
Scenario: the fills and borders refresh
  Given I have closed the Kingdom of France's outline
  When the outline is committed
  Then the vector outline is drawn immediately
  And the raster fill and the derived borders are recomputed in the background
  And a quiet indicator shows the recompute is running
  And the interface stays usable throughout
```

> **Hole H-08.** Rasterising a year at the 4× grid costs **~825 ms**, measured. A refresh per vertex is
> impossible. So there are two representations on screen at once — the live vector outline and the
> lagging raster fill — and what happens when they disagree has to be designed, not discovered.

## Walked for real — the Kingdom of France, then Burgundy beside it (2026-10-12)

> **Scenarios written from use, not from design.** The dev's call the same evening: *"lorsque tu fais des
> tests end-to-end toi-même et qu'on travaille sur des scénarios, va ajouter ces scénarios là où il faut
> […] il faut qu'on construise notre propre culture de l'utilisation de l'application."* Every line below
> was seen on screen or read in the saved file while Claude drew in the dev's Chrome. Kept traces:
> `years/1100.france-v1/`, `years/1100.bourgogne-v1/` (local, never committed).

```gherkin
Scenario: a whole Atlantic and Channel coast in two clicks
  Given the Pen is aimed at the Kingdom of France, France filling the screen
  When I hover the Basque coast until the bar reads "Following the coastline for Royaume de France"
  And I click, then click the coast at the Scheldt estuary
  Then the result reads "inserted 851 vertices from the coastline"
  And the outline follows every inlet between them, Brittany and the Gironde included, the short way
```

```gherkin
Scenario: hover first, then click — the snap must be live before the click
  Given the Pen is near a river
  When the pointer arrives and clicks in the same instant
  Then the click may land as a free point: the snap had not been offered yet
  When instead I hover, wait until the bar names the river, then click
  Then the click lands on the river
```

> The dev, 2026-10-12: *"quand tu t'approches d'un fleuve, il faut attendre une seconde."* What a hand does
> naturally, a script must do on purpose. *(Claude's reading of the cause: the hover is evaluated on the
> next animation frame.)*

```gherkin
Scenario: a river followed upstream between two clicks
  Given the outline ends at the Scheldt estuary
  When I click the Schelde below Antwerp, then again near Cambrai
  Then the result reads "inserted 26 vertices from the Schelde"
```

```gherkin
Scenario: the Saône is there, under the dataset's name
  When I hover the river between Chalon and Lyon
  Then the bar reads "Following the Sane for Royaume de France"
  And two clicks insert 23 vertices
```

> **Correction of `H-02`**, which measured the Saône as missing: it searched for "Saône" and the dataset
> spells it `Sane`. At least its lower course, Chalon to Lyon, is present. See `s99`.

```gherkin
Scenario: a river is followed from one of its stretches to another — except across a fork
  Given the outline ends on the Meuse at Mézières
  When I click the Meuse again near its source
  Then the Meuse is followed between the two clicks
  # walked 2026-10-12: it was a straight segment, the click having caught a 2-point fragment — H-35, fixed
  Given the outline ends on the Rhône at Avignon
  When I click the Petit Rhône near its mouth
  Then a straight segment joins them: the Arles fork is never joined
```

> **Observed, measured, fixed the same evening** — `H-35` in `s99`. The Mézières click had caught a 2-point
> fragment beside the Meuse; the rivers are now mended at load (fragments dropped, pieces joined end to end),
> so the Meuse is followed from Mézières to its source. **Still true at a fork**: the Rhône from Avignon to
> the Petit Rhône mouth crosses the Arles fork, which is never joined.

```gherkin
Scenario: take back the last anchor while drawing
  Given the outline has anchors and the rubber band runs to the pointer
  When I press ‹Backspace›
  Then the last anchor goes, and the rubber band now starts from the one before
  And the line to the pointer is the rubber band, never a placed segment
```

```gherkin
Scenario: a neighbour shares the river border by repeating its clicks
  Given France's eastern limit is made of Saône and Rhône vertices
  And I draw the Kingdom of Burgundy
  When I join France's free anchor at Gray — the bar reads "Branching from a shared anchor — held by 1 path"
  And I click the same river vertices France was drawn with: Saône at Chalon then Lyon, Rhône below Lyon then at Avignon
  Then each stretch inserts as many vertices as it did for France — 23, then 34
  And the saved file shows 61 anchors held by both rings, contiguous from Gray to Avignon
  And hovering the Gray anchor afterwards reads "held by 2 paths"
```

```gherkin
Scenario: a neighbour shares a river border by clicking the rivers only
  # walked 2026-10-12, after the rivers were mended — no file read, no anchor aimed at
  Given France's eastern limit runs along the Saône and the Rhône
  And a new territory is aimed at, the view close enough for the tools
  When I hover then click the Saône upstream, then near Lyon
  And the Rhône below Lyon, then near Avignon
  Then the Pen follows each river — 16 then 32 vertices
  And 46 of the 52 anchors of the new outline are France's own, reused
  And only 6 are new: the two free points I placed, and 4 on the Rhône between Lyon and Vienne
```

> **Why those 4 are not shared**: France was drawn with a straight segment from Lyon to Vienne — its Rhône
> click began at Vienne — so France holds no anchor there to reuse; the new outline follows the river where
> France cut the corner. The tool did its part; the gap is in France's own drawing, and inserting those
> points into France would close it. **Verdict, Claude as observer: fluid** — four clicks on the rivers
> shared the border without thinking about anchors. `H-36` closed by the mending.

```gherkin
Scenario: on a river border, the water wins over the neighbour's anchor
  Given France's anchor lies on the Rhône
  When I hover it with the Pen
  Then the bar reads "Following the Rhône", not "Branching from a shared anchor"
  And a click lands on the river vertex — France's anchor reused if it is the same vertex
  But the shared-border follow (two clicks on one ring's anchors) does not trigger
```

> **`H-36` and `H-37` in `s99`.** Repeating the neighbour's clicks works, but only because they land on the
> same vertices; one click that took another vertex 2.3 km away (the Petit Rhône mouth) left the two
> outlines not meeting there, and no gesture yet welds two anchors into one.

## The rivers the Pen reaches are the atlas's rivers (2026-10-12)

> The dev, after hearing that the two applications drew the rivers differently: *"moi, à la base, je me
> suis juste adapté à comment c'était […] si ça affiche exactement la même chose que dans l'application,
> […] et qu'on a un fonctionnement cohérent, moi, ça me va."* One definition both read —
> `core/data/riverDisplay.ts`. Walked in his Chrome the same evening.

```gherkin
Scenario: the rivers are drawn the atlas's way
  Given the Cartographer has loaded
  Then the rivers are drawn in the coastline's sepia ink at the atlas's opacity
  And a major river is drawn thicker than a minor tributary, by the atlas's width scale
  And the paths traced through lakes are not drawn
```

```gherkin
Scenario: what is not drawn is not reached
  Given a path traced through a lake in the dataset
  When the Pen comes near it
  Then nothing is offered: the Pen snaps only to the rivers on screen
```

```gherkin
Scenario: a river runs to the sea as it does in the atlas
  Given a river whose mouth stops short of the coast in the dataset
  When the Cartographer loads
  Then its mouth is carried to the shore, by the atlas's own function on the same land mask
  And the Pen can follow it down to the coast
  But a river whose last point already lies in the mask's estuary water stays as it is — the Loire at
  Saint-Nazaire — in the Cartographer exactly as in the atlas
```

> **Kept different on purpose**: the atlas reveals the minor ranks as the camera comes in; the Cartographer
> draws every rank it snaps to, because a tributary hidden yet snappable would pull points onto an
> invisible line. From afar the tools wait anyway (`s17`).
>
> **Seen while walking it, for the dev to judge**: at the atlas's opacity, a river over a political fill
> reads faint in the editor — the same numbers do not give the same contrast on a flat 2D tint as on the
> atlas's lit relief. The opacity is one value in `riverDisplay.ts`; the dev decides on sight.

## Walked for real — the Holy Roman Empire along France and Burgundy (2026-10-13)

> The dev's friction first (*"j'ai du mal à rattraper les sommets"*), then Claude's walk in his Chrome,
> at 556–612 %. Holes in `s99`: `H-38` to `H-41`.

```gherkin
Scenario: following a neighbour's border, anchor to anchor
  Given France and Burgundy are drawn, and the Empire is aimed at with the Pen
  When I click France's anchor at the Scheldt mouth, then two points on the Scheldt
  Then the bar reads "inserted 26 vertices from the Schelde", France's own
  When I click France's anchor at 3°54′E 49°57′N, then the France–Burgundy junction
  Then the bar reads "followed 4 anchors of a shared border"
  When I click Burgundy's last Alpine anchor above Nice
  Then the bar reads "followed 26 anchors of a shared border" — its whole eastern border in one click
```

```gherkin
Scenario: the anchors to aim at are shown (H-38, fixed 2026-10-13)
  Given the Pen in hand, a target, and the view close enough to draw
  Then every anchor a neighbour holds is a small blue dot on its outline
  And the target's own anchors keep their white handles
  But from afar, or with the arrow or the hand, no dot is drawn
```

```gherkin
Scenario: the visible border between two anchors does not snap (H-38, open)
  Given the Pen over France's eastern border, between two of its anchors
  Then the bar reads "Drawing in HRE — no river within reach, placing points freely"
  And a click there places a point beside France, not on it
```


### An outline may stay open (the dev, 2026-11-05 — `open-outlines.md`)

> *"An outline must be allowed not to be closed. One must be able to stop it, resume it."* — *"Closed or not, an
> outline is saved when you change territory."* — then, the same evening: *"as soon as you leave the outline, for whatever
> reason, it is saved, and you can resume it"*: another territory, another tool, ‹escape›. Built 2026-11-05 evening in the
> worktree; **not walked yet**.

```gherkin
Scenario: leaving the outline keeps it, open
  Given the Pen in France, three points placed, the outline not closed
  When I select another territory, or take another tool, or press ‹escape›
  Then France's outline is kept, open — stroked without the line between its two ends, filled as if closed by it
  And the bar reads "Tracé de Reaume de France gardé, ouvert : reprenez-le à la plume par une de ses extrémités"
  And one ‹ctrl+Z› takes it back

Scenario: resume an open outline by one of its ends
  Given France has an open outline, and the Pen in France with nothing in hand
  When I click one of its two ends
  Then its points come into the Pen, the end clicked last, and the next click goes on from there
  And the bar reads "Tracé ouvert de Reaume de France repris : continuez-le, ou cliquez son autre extrémité pour le fermer"

Scenario: close a resumed outline on its other end
  Given France's open outline taken up, and points added after it
  When I click its other end
  Then the outline is closed, in its place — France's other outlines untouched
```

```gherkin
Scenario: a vassal is not closed over a suzerain still open
  Given France's outline is open, and the Sacrum Imperium, France's vassal, drawn inside it with the Pen
  When I click the Sacrum Imperium's first point to close it
  Then nothing is written, the outline in hand is erased
  And the warning dialogue « Le découpage du suzerain » says it, under the dev's warning sign: close France first,
    then draw the Sacrum Imperium again
```
