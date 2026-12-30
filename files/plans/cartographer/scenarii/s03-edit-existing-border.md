# 03 — Improve a border that was imported

> [Index](s00-index.md) · the dev's other stated case: _"je veux améliorer une frontière"_. The imported
> OHM geometry is right in outline and wrong in detail; this is the gesture that earns its keep.

## Getting to the vertices

```gherkin
Scenario: reveal the handles
  Given "Holy Roman Empire" is selected and holds 894 anchors
  When I press [Edit vertices], or press ‹A›
  Then ⟨edit⟩ becomes the active tool — the white arrow
  And anchors within the viewport are drawn white with a blue outline
  And anchors outside it are not drawn at all
  And the status bar reads "894 anchors · 61 in view"
```

> **Hole H-03.** 894 handles over a continent is a smear, and Byzantium has 2 258. Options: draw handles
> only above a zoom threshold; draw only those in view (above); draw a decimated set and densify on
> approach. The third is the one that risks lying about where the vertices are.

```gherkin
Scenario: handles keep their size as I zoom
  Given ⟨edit⟩ is active
  When I zoom in by a factor of ten
  Then each handle is still about 8 screen pixels across
  And the stroke joining them is still about 1 screen pixel
```

> `handleSize / scale`, `lineWidth / scale`. Groundwork §6 sexies, trap 3.

## Selecting anchors — the white arrow

```gherkin
Scenario: select one anchor
  Given ⟨edit⟩ is active and handles are visible
  When I click a handle
  Then it is drawn solid, in selection blue
  And every other handle stays white with a blue outline
  And {Details} reads its lon/lat, its provenance, and how many paths hold it
```

```gherkin
Scenario: add to the selection
  Given one anchor is selected
  When I shift-click three more
  Then all four are drawn solid blue
  When I shift-click one of them again
  Then it drops out of the selection and goes back to white
```

```gherkin
Scenario: select with a marquee
  Given ⟨edit⟩ is active
  When I press on empty ground and drag a rectangle over twelve handles
  Then a selection rectangle follows the pointer while it is down
  And on release those twelve anchors are drawn solid blue
  And the rectangle disappears, leaving no bounding box and no frame
  And anchors merely crossed by the rectangle's edge count as inside it
```

> The dev, explicitly: _"une fois que les vertices sont sélectionnés, ça ne crée pas de rectangle de
> sélection."_ Same decision as the refused transform box, same reason — nothing here is rotated or
> scaled, so a frame would promise a handle that does not exist.

```gherkin
Scenario: move several anchors at once
  Given twelve anchors are selected
  When I drag any one of them
  Then all twelve move together, keeping their relative positions
  And every path holding any of them follows
  And the move is committed as one undo step
```

> Selecting a whole outline and moving it falls out of this — marquee the lot and drag. The dev does not
> want it as a feature and we do not build towards it, but nothing forbids it either. See
> [s00](s00-index.md).

```gherkin
Scenario: a selected anchor is legible over any fill
  Given an anchor sits on a territory whose fill is the slate blue palette slot `#54719b`
  When I select it
  Then the selection blue it takes is a reserved ink, never served to a territory
  And it still separates from the fill underneath
```

> **A11Y-101 measured this on our own palette**: no single ink clears 3:1 against fills running from gold
> `#d4b24a` to slate blue `#54719b`. Illustrator gets away with a blue selection because its artboard is
> white; ours is parchment under saturated fills. Hence the two rules — the selection blue is reserved,
> and the unselected handle pairs white with that same blue, so one of the two always reads.

## The three point operations

```gherkin
Scenario: move an anchor
  Given ⟨edit⟩ is active and handles are visible
  When I press on a handle and drag it
  Then that vertex follows the pointer
  And the two stretches either side of it follow
  And the status bar reads the vertex's live lon/lat
  When I release
  Then the move is committed as one undo step
```

```gherkin
Scenario: a vertex snaps while being moved
  Given I am dragging a vertex near the Rhine
  When the pointer comes within the snapping radius of a river polyline
  Then the vertex previews as landing exactly on it
  And the river's name is shown
  When I release
  Then the vertex takes the river's own coordinate, not the pointer's
  And its provenance changes to "Natural Earth 10m rivers"
```

```gherkin
Scenario: insert an anchor
  Given ⟨draw⟩ is active with no outline in progress
  When the pointer is over a stretch of the target between two anchors
  Then the cursor shows the Pen's plus
  When I click
  Then a new anchor is created at that point on the stretch
  And every path running over that stretch gains it, so none of them can drift

Scenario: weld an anchor onto a neighbour's
  Given ⟨edit⟩ is active and an anchor of the target lies near, but not on, a neighbour's outline
  When I drag that anchor alone near one of the neighbour's anchors
  Then it snaps onto it, emphasised
  When I release
  Then the two are one anchor, held by both outlines, as one step — "welded onto Marca's anchor"
  When instead I release it near a stretch of the neighbour's
  Then it lands on that stretch and the neighbour's outline gains it — "welded onto Marca's border"
  And the target's own stretches, shared or not, never offer a weld; a selection of several never welds
  And the welded anchor stays selected, in place of the one that went

Scenario: what a weld refuses, said at the release
  Given the dragged anchor is already shared with the Empire
  When I drag it near another stretch of the Empire's
  Then no weld is offered — the Empire holds it already — and the release is a plain move
  Given a ring running over the stretch already passes through the dragged anchor elsewhere
  When I release it there
  Then nothing is welded — "not welded — the outline would pass twice through that point"
  And an outline the weld would leave under three anchors refuses the same way, naming the floor
  And a stroke dressed by hand over the welded point follows it, or, when it cannot, stays as it was,
    orphaned in {Overrides} — never dropped
```

> **Reviewed 2026-10-18** (CARTO-202, four agents, the first review since `b3f4e20`): the tool offered a stretch the
> document then refused (ARCH-002), a stretch shared by a ring already holding the anchor was skipped in silence,
> leaving the sliver back (A11Y-003), and a dressed run could fall to one anchor and vanish at save (QUAL-001,
> against `s13`). All three now refuse or keep, and say so; the welded anchor now stays selected.
>
> **Walked by the dev, 2026-10-17, all over 1100** — told on 2026-10-18: *« j'ai pas arrêté de m'en servir hier …
> un peu partout »*; the fluidity of bringing points together one by one is what made him drop the selection
> snap (`s99`, `H-37`). The review's fixes leave that path as it was; only the refusals and the selection changed.

```gherkin

Scenario: the white arrow does not insert
  Given ⟨edit⟩ is active
  When I click on a stretch between two anchors, away from any handle
  Then no anchor is created, and the cursor is the plain arrow
```

> **Moved to the Pen by the dev, 2026-10-14**: *« c'est beaucoup plus cohérent »* — the white arrow selects,
> as Illustrator's Direct Selection does; adding a point is the Pen's, which already did it over the target's
> stretch since 2026-10-11. The one gesture lost is insert-and-drag in a single press: it is now a Pen click,
> then a drag with ‹A›. It frees the arrow's click on a stretch for selecting that stretch (`{Line}`, `s13`).

```gherkin
Scenario: a border welded point by point, the author's own way
  Given France's outline runs 1 to 3 km off the Marca's along the Rhône
  When I drag one of France's anchors onto one of the Marca's, with the white arrow
  Then it snaps, and the release welds them — "welded onto Marca's anchor"
  When a weld leaves the outline wrong, an anchor too many between two welds
  Then I delete that anchor and weld again — the correction is the same two gestures
  And a long stretch is retraced along the Marca's anchors with ⟨retrace⟩, which shares them all
```

> **Walked, and the dev's way of working, 2026-10-18** — *« j'aimante point par point. Ça va déjà très vite. C'est
> très ergonomique »*: select an anchor, bring it against another, and when a weld goes wrong, delete points and do
> it again. **The editor's formula, his words**: *« on sélectionne un pays à la fois, et on fait une chose à la
> fois »* — no selection spanning several outlines, as Illustrator's marquee gives, which gets in the way in a dense
> drawing. Snapping a whole selection at once is therefore **not built** (`s99`, `H-37`).

```gherkin
Scenario: delete an anchor
  Given ⟨edit⟩ is active
  When I click a handle to select it
  And I press ‹delete› or ‹backspace›
  Then the anchor is removed and its two stretches merge into one
  When the target's ring would be left with fewer than three anchors
  Then the ring is deleted whole, as if all its points had been selected — "removed 1 ring (N anchors)"
  When a neighbour's ring would be left with fewer than three
  Then the neighbour keeps those points, and the result names it — "… kept its points"
```

> **Walked by me, 2026-11-07** (Aragon–Zaragoza in 1100, from the sources): a shared anchor moved with the white arrow
> moved for both territories, the fill of each following at once; two clicks of the Pen on the shared stretch, after
> *"Inserting a point into Kingdom of Aragon"* showed in the bar, each inserted one anchor into both rings, then dragged
> with the white arrow — saved, 13 shared anchors, contiguous, only those two territories changed. **Not observed**: the
> insert-then-drag in one press the first rung describes — a press-and-drag of the Pen on the stretch inserted nothing,
> driven by the browser extension, whose press comes in the same instant as its move. Not yet tried by hand; if the dev
> sees the same, it belongs in `s99`.

> **Nothing refuses a deletion — the dev, 2026-10-14**: *« Je devrais pouvoir enlever ce que je veux comme
> point. Y'a rien qui doit m'empêcher d'enlever des points. Rien. »* The refusal below it is superseded: a
> ring under three anchors still never stays in the document (it would vanish on the next open), but the
> gesture resolves it instead of refusing — the target's ring goes, a neighbour's is not the target's to
> delete. One ‹ctrl+Z› puts everything back.

> `projectRegions` already drops rings under 4 vertices on load — so a ring reduced below that would
> silently vanish on the next open. Refusing at the gesture is the honest place.
>
> **Counted the way the file stores a ring** (2026-10-11): a GeoJSON ring repeats its first vertex at
> the end, so its 4 vertices are **3 anchors** in our index lists, where the closure is implied. The
> tool refuses under three anchors and says *"a ring needs at least three anchors"* — the same
> threshold, in the unit the author sees.
>
> **What the first rung does, and does not** (2026-10-11): a click on one of the **target's** stretches
> inserts a point reported by eye into every ring over it, and keeping the pointer down drags it — two
> undo steps, the insertion then the move. ‹delete›/‹backspace› remove the selected anchor from every
> ring. **Not yet**: the confirmation naming both territories before a shared anchor goes (the result zone
> names them after, and one undo puts it back), and deleting several at once, which waits on the
> marquee.

```gherkin
Scenario: delete an anchor two territories stand on
  Given an anchor on the Meuse is held by 2 paths
  When I select it and press ‹delete› or ‹backspace›
  Then I am told "held by 2 paths — France, Holy Roman Empire"
  And on confirming, it is removed from both
  And the two outlines still run over exactly the same remaining anchors
```

> **Decided rather than left open**: a shared anchor is removed from _every_ path holding it. Removing it
> from one only would put the two outlines on different geometry — the sliver, reintroduced by a
> keystroke. And simplifying an over-digitised shared border is precisely the case this scenario exists
> for: refusing the deletion would make the tool useless where it is needed most.

```gherkin
Scenario: delete several at once
  Given ⟨edit⟩ is active
  When I marquee twelve handles
  Then those twelve are selected
  When I press ‹delete› or ‹backspace›
  Then all twelve are removed in one undo step
```

> **‹delete› and ‹backspace› do the same thing under ⟨edit⟩** — as in Illustrator, and because nobody
> should have to remember which of the two a drawing tool chose. No conflict with ⟨draw⟩, where
> ‹backspace› takes back the last anchor placed ([s02](s02-create-france-1100.md)): the two tools never
> have a selection and an outline in progress at the same time.

## Erasing an edge — CARTO-397

```gherkin
Scenario: select an edge
  Given ⟨edit⟩ is active and France is the target
  When I click the line between two of France's anchors
  Then that edge is drawn in selection blue, as wide as a handle
  And the bar reads "edge selected — Reaume de France · ‹delete› erases it"
  And no anchor stays selected — a selection is points or an edge, never both
```

```gherkin
Scenario: erase an edge two territories share
  Given the edge selected lies on the border France shares with the Empire
  When I press ‹delete› or ‹backspace›
  Then the edge is erased from both outlines, and no anchor is removed
  And each closed outline becomes an open outline from one end of the edge round to the other
  And the bar reads "edge erased — Reaume de France, Sacrum Imperium: 2 outlines opened"
  And one ‹ctrl+Z› puts the edge back in both
```

```gherkin
Scenario: erase an edge of an open outline
  Given France's outline is already open
  When I select one of its edges and press ‹delete›
  Then the outline is cut in two open outlines, and a piece left with a single anchor goes
  And the bar reads "edge erased — Reaume de France · an outline cut in two"
```

```gherkin
Scenario: an outline of two points, or a piece of one
  Given France holds an open outline cut down to a piece of one point and the rest
  When I erase the edge that leaves an anchor alone
  Then that anchor is left out, and the bar adds " · a piece of one point left out"
  When I erase the only edge of an open outline of two points
  Then the outline goes whole, and the bar adds " · an outline of two points removed"
```

```gherkin
Scenario: the selected edge goes
  Given an edge is selected
  When I take a handle, draw a marquee, click off every edge, or press ‹escape›
  Then no edge is selected any more
  When an undo or an edit takes the edge away
  Then its line is no longer drawn as selected
```

```gherkin
Scenario: from afar, no edge
  Given the view is zoomed out too far for the tools to act
  When I click on the target's outline
  Then no edge is selected — the click chooses the territory under it, as from afar it always did
  When an edge was selected before zooming out and I press ‹delete›
  Then it is refused, as for anchors: "too far to edit — zoom in (…)"
```

> **Built 2026-11-08 (CARTO-397), not walked yet.** The dev's call, same evening: *"il faudrait qu'on puisse enlever
> un trait entre deux points"* — and, for a shared edge, *"les deux pays à la fois … c'est spécialement pour les lacs"*:
> a lake a border crosses is opened on both shores at once, each territory then closing its own. **Only the target's
> edges are selected**, as only its anchors are: a neighbour's edge is reached by aiming the neighbour. An edge an undo
> took away since the click is declined at ‹delete›, said in the console.

## Moving more than a point

> **H-09 is closed, by deletion.** "Drag a whole stretch" was written as a hole — rigid, or bent? The dev
> answered by removing the question: _"Ce que l'on déplacerait, ce serait les points, pas le tracé en
> intégralité. On serait toujours dans une démarche d'ajustement."_ Moving a run of border is selecting
> its anchors and dragging them, which the marquee already gives. No stretch-dragging tool is built.

## Retracing a stretch — ⟨retrace⟩ (`H-46`, built 2026-10-14)

> **This replaces the marquee-and-river gesture written here before** (*"marquee the anchors of that
> stretch, choose ⟨snap to river⟩, click the river at each end"*): one gesture, and more general — the new
> run is drawn exactly as the Pen draws, so it follows a coast, a river, a neighbour's border, free points
> or the Pencil. **Its own tool on the rail, under the Pen, on ‹R›**, because it corrects an outline and
> does not draw one (the dev: *"ce n'est plus un outil de traçage, mais un outil de retraçage, de
> correction"*). Its glyph is provisional until the dev draws it.

```gherkin
Scenario: retrace a stretch of the aimed territory
  Given the Emirate of the Balearic Islands is aimed at, and ⟨retrace⟩ is in hand
  When I click one of its anchors
  Then the run starts there, and the bar reads "Retracing … — click one of its anchors to end"
  When I click the coast, a neighbour's anchors, or free points, as with the Pen
  Then the bar says what each click lays — "following the coastline" — as the Pen's does
  When I hover another of its anchors, on the same outline
  Then the stretch the click would replace is drawn dashed in the alert ink
  And the bar reads "Retracing … — replaces 2 anchors · ‹alt› the other side"
  When I click it
  Then the stretch is replaced by the run, in one undo step
  And the result zone reads "Emirate of the Balearic Islands: 2 anchors replaced by 4"

Scenario: the side replaced is the smaller change
  Given a run drawn from one anchor to another of a closed outline
  Then the stretch replaced is the one that, closed by the run, encloses the smaller area — not the shorter
  And with ‹alt› held, the other one
  Given the Duchy of the Rana's island joined to the mainland by two anchors, and a run adding the mainland
  Then the join between the two anchors is replaced, never the island

Scenario: a neighbour on the whole stretch follows, one that only touches it keeps its points
  Given the stretch is a border France shares with the Empire along all its length
  When I retrace it
  Then the Empire takes the new run too, and the result says "· Empire follows"
  Given instead the Pomeranian Lordships hold one anchor of the stretch and nothing more of it
  When I retrace it
  Then the Pomeranian Lordships keep their points, and the bar and the result say "· Pomeranian Lordships keeps its points"

Scenario: following the water to the end
  Given the run's last click snapped onto the coast
  When I click an end anchor placed by eye beside that coast
  Then the coast is followed up to it, and the end joined — never a straight line across the water

Scenario: what is refused, said before the click
  Given the new run would pass again through an anchor a following outline keeps
  Then the bar reads "cannot end here: the new run passes again through an anchor Empire keeps"
  And no stretch is previewed, and a click is refused with the same words
  Given a border dressed by hand runs over the stretch
  Then the click is refused: "clear it in {Overrides} first"
```

> **The dev's call, 2026-10-14 — "c'est les Obotrites qui comptent"**: the first version refused a stretch
> through a junction (a third territory meeting it at one anchor), on the argument that it would open a gap
> there. Walked on the Obotrites, it blocked the correction for a neighbour the author was not editing. Now
> the aimed territory is retraced and the one meeting it keeps its points; what that leaves between them is
> visible, said, and corrected by retracing the neighbour. **A border shared along the whole stretch still
> moves as one** — the sliver `H-06` forbids would come back otherwise. Whether a shared border may ever be
> *detached* on purpose is asked, not decided (`s99`, `H-46`).

> **Walked for real, 2026-10-14**, by the dev in his Chrome on the general test's 1100: Formentor and the
> bay of Palma on Majorca, the west of Minorca, the Holy Roman Empire's limit along the Obotrites, the
> Obotrites' own coast. What the walk changed is written above: the end along the water (Formentor), the
> bar saying what a click lays, the mode named *"Retrace · Pen — follow the coast"* rather than *"Pen"*,
> the junction rule, and **the side replaced** — first the one the run lies closer to, which chose the whole
> island of the Rana when its mainland was added (a third anchor on the join changed nothing); now the
> smaller change. **What it found that is not the tool's**: the cape of Formentor is a contour of
> its own in the coastline data, so no single coast line joins its two sides — the author removes the point
> that strays and joins the two coast anchors. And the derivation of borders cost 5.7 s after every
> gesture on 137 territories: fixed the same day (0.34 s).

### Taking a territory — a territory with none yet (2026-11-13)

> The dev, carving Upper Lotharingia out of the Empire's own ground with ⟨retrace⟩: every press refused, *"the press is
> on no anchor of Upper Lotharingia"* — it had none (read in the refusals' journal). Built the same day
> (`canvas/tools/retraceTake.ts`, `f4cf914`).

```gherkin
Given Upper Lotharingia, a vassal of the Holy Roman Empire, has no territory yet
  And ⟨retrace⟩ is in hand, Upper Lotharingia aimed at
When I click a point of the Empire's border with Frisia
Then the bar says "Take the territory of Upper Lotharingia — start on this point"
When I click the next points of that border, then of the border with Flanders
Then the run follows them, as the Pen follows a shared border — the bar says it follows this border, and nothing closes
When I leave the border along the rivers, then click a point of the Empire's border with Champagne
Then the stretch of that border between my two clicks closes the run — the side my run changes least, the other with ‹alt›
  And the territory closes as the Pen closes it: carved out of the Empire, in one undo step
When instead I click the run's first point
Then the territory closes on it, as the Pen closes
When the start and the end lie on no one outline
Then nothing is drawn, the click is taken back, and the bar says the two are not on one border
```

## The shared border — settled

```gherkin
Scenario: move an anchor two territories stand on
  Given the Kingdom of France and the Holy Roman Empire both run along the Meuse
  And their two paths reference the same anchors
  When I move one of those anchors
  Then both outlines follow, in the same pointer move
  And both fills follow
  And no gap can appear between them, because there is nothing to drift apart
  And the status bar reads "held by 2 paths"
```

```gherkin
Scenario: what the tool must never do
  Given two territories run along the same stretch
  Then they must never hold two separate copies of those anchors
  And no gesture in the tool produces such a copy
```

> **H-06 settled 2026-09-22.** The second scenario used to be written the other way round, as the cheap
> version's outcome — a sliver appearing at every adjustment. It is now stated as an invariant instead,
> because the dev's mechanism removes the possibility: **a path duplicates its list of references, never
> its anchors** ([s00](s00-index.md)). The sliver `extractRegionBorders` abolished at render time cannot
> come back at authoring time.

## Undo

```gherkin
Scenario: undo the last operation
  When I press ‹ctrl+z›, or press [↶ Undo]
  Then the last committed operation is reversed
  And the fills and derived borders refresh to match

Scenario: redo it
  Given I have just undone an operation
  When I press ‹ctrl+shift+z›, or press [↷ Redo]
  Then the operation is applied again
  When I commit any new operation instead
  Then there is nothing left to redo

Scenario: undoing never changes the tool in my hand
  Given ⟨edit⟩ is active
  And the last committed operation was made while ⟨draw⟩ was active
  When I press ‹ctrl+z›
  Then the operation is reversed
  And ⟨edit⟩ is still the active tool
  And the zoom, the pan and the visible layers are untouched

Scenario: undoing gives me back what the step acted on
  Given I have deleted twelve selected anchors
  When I press ‹ctrl+z›
  Then the twelve anchors are back
  And they are selected again, drawn solid blue

Scenario: the undone step is off screen
  Given the last operation was made 500 km outside the current view
  When I press ‹ctrl+z›
  Then the operation is reversed
  And the view does not move
  And the status bar reads "undone off screen — [show me]"

Scenario: the two arrows say what the stack holds
  Given nothing has been edited since the file was opened
  Then [↶ Undo] and [↷ Redo] are both disabled
  When I move an anchor
  Then [↶ Undo] becomes available and names the step: "Undo — move anchor"
  And [↷ Redo] stays disabled

Scenario: what counts as one operation
  Given I have dragged one vertex across the screen
  Then that is one undo step, not one per pointer move
  Given I have inserted 412 vertices by snapping to the coast
  Then that is one undo step, not 412
```

```gherkin
Scenario: undoing a closing reopens the outline
  Given ⟨draw⟩ is active and I have just closed an outline of 340 anchors
  When I press ‹ctrl+z›
  Then the ring is taken out of the document and its fill disappears
  And its 340 anchors are back in hand as an open outline, the rubber band running from the last
  When I press ‹ctrl+z› again
  Then the last anchor of the open outline is taken back, and only it
  When I press ‹ctrl+shift+z› before changing anything
  Then the ring closes again exactly as it was, and nothing is left in hand

Scenario: the gesture in progress goes first
  Given an outline is open, or an anchor is still under the button
  When I press ‹ctrl+z›
  Then that gesture is dropped, and the step before it is not touched
```

> **The dev's call, 2026-10-11**: *"que ça enlève juste la fermeture de la zone"* — one step at a time,
> as Illustrator does. **The document's history does not change for it**: a ring still enters the
> document closed, in one step, so a saved file never holds an open outline; the reopening happens in
> the session. It only reopens for the territory the Pen is drawing for — under another tool, the undo
> takes the ring back and says, in the console, that nothing was put back. A redo after a reopened
> outline has been changed drops the change first: the author's edit is not overwritten silently.

> **H-10 settled 2026-09-22: one gesture is one step**, committed when the gesture ends. 412 anchors placed
> by two clicks come back in one ‹ctrl+z›. There was no real fork here.

> **Two arrows, not just a shortcut** — the dev, 2026-09-22. They are worth more than convenience: their
> enabled/disabled state is the _only_ visible reading of the undo stack, and the step's name is what tells
> the contributor which of the last four gestures is about to be taken back. On a Mac the shortcut is
> ‹cmd+z›.
>
> **Accessibility, and this project has already paid for it once** — a button whose whole content is an
> arrow glyph carries no accessible name, and the hit area must clear 24×24 (WCAG 2.5.8, AA — _not_ the
> 44×44 of 2.5.5, which is AAA). Both defects were found on the dismiss button in 2026-09-17 and are
> guarded by tests there; these two arrows are the same shape of control.
>
> **These buttons are pure chrome**: they emit an intention and never touch geometry, which is exactly the
> seam the Claude Design chantier has to hold.

## Reassigning ground

```gherkin
Scenario: hand a piece of territory to another territory
  Given Flanders is currently claimed by the Kingdom of France
  When I select the ring
  And I press [Reassign…]
  And I choose "Holy Roman Empire"
  Then the ring leaves France and joins the Empire
  And both fills and the border between them refresh
```

> **H-11 settled 2026-09-22: every drawn year is independent.** A ring belongs to its territory, in its year,
> as the format already has it — so reassigning is moving it from one list to the other. Sharing _inside_ a
> year stays (H-06); sharing across years is refused.
