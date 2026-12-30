# 21 — The panels: moved, resized, magnetised to the right column

> [Index](s00-index.md) · CARTO-342 · `files/plans/cartographer/panels-dock.md`. **The dev, 2026-11-02**: *"the panels
> must be draggable and resizable. And magnetised, like in Illustrator — magnetisable to the right, into the right-hand
> column"*; *"when there is no panel left in the column, the column disappears, it leaves the room to the canvas"*;
> no library.
>
> **Built 2026-11-02 on the branch `panels` (worktree `europe-map-panels`), uncommitted — not walked yet.**

```gherkin
Background:
  Given the Cartographer is open, every panel docked in the right column

Scenario: a panel floats where it is dropped
  When I drag {Cities} by its head over the canvas and release it
  Then it floats over the window where I released it, with a shadow
  And it is no longer in the column

Scenario: magnetised to the column
  Given {Cities} floats
  When I drag it by its head over the column, or within 24 px left of it
  Then a blue line shows where it will go, between two panels, above the first or below the last
  And on release it docks there, and the line goes

Scenario: moved within the column
  When I drag {Layers} by its head to the top of the column
  Then it is docked first

Scenario: the column disappears when empty
  When every panel floats
  Then the column is gone and the canvas takes its width
  And a panel dragged to the window's right edge docks again, and the column comes back

Scenario: resized
  When I drag a floating panel's right edge, bottom edge, left edge or bottom-right corner
  Then it takes that size, never smaller than 180 × 80
  And dragging the column's left edge widens or narrows it, between 200 and 640 px
  And dragging a docked panel's foot gives it that height, its body scrolling

Scenario: a click on a head is not a drag
  When I press a panel's head and release it without moving, or press a button in the head
  Then nothing moves

Scenario: the panel handled comes in front (CARTO-710)
  Given {Cities} and {Layers} float over one another, {Layers} in front
  When I click {Cities}, press its head to move it, or reach one of its fields with ‹Tab›
  Then {Cities} comes in front of {Layers}, whole
  And the field I clicked keeps the focus
  And a panel floated or resized comes in front too
  And the docked panels do not move, and the menu bar's lists and the dialogues stay over every panel
  And after a reload the floating panels lie level again; nothing else in the layout changes

Scenario: one docked panel open at a time (CARTO-336)
  Given a map is open, every panel docked
  Then {Territories} is open and every other docked panel is folded on its head
  When I click the title « Villes »
  Then {Cities} opens and {Territories} folds on its head
  And a folded panel keeps what it held — its search, its scroll — for when it opens again
  And a press on a head, its title included, dragged past the threshold, still moves the panel: a click opens it
  And ‹enter› or ‹space› on a title opens it
  And a folded panel taken out of the column floats open, at the height it had in the column, else 320 px
  And a floating panel is always open; if the open panel is floated, the column's first panel opens
  And a panel entering or leaving the column is laid out at once: the map is not restarted (measured 3.6 s before)
  And after a reload {Territories} is the one open

Scenario: kept across sessions
  Given I left {Cities} floating and the column at 340 px
  When I reload the Cartographer
  Then {Cities} floats where I left it and the column is 340 px wide
  And a layout that cannot be read opens as at first, said in the console
```

> **What this rung does not do**: closing a panel and opening it again (a *Window* menu, CARTO-239); the panel open
> kept across a reload (CARTO-336 starts on {Territories}); moving a panel with the keyboard — a courtesy in the editor
> ([[screen-reader-is-courtesy-in-the-editor]]), not built; a floating panel kept inside the window after the window
> shrinks — its head stays reachable only for the window it was dropped in.
