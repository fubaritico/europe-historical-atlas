# 25 — Bending and merging a reference image

> [Index](s00-index.md) · CARTO-703, CARTO-705 (sub-tasks of CARTO-697) · after the dev's mockup of 2026-12-11,
> `files/resources/cartographer-panels/maquette-enveloppe-transformer.png`, and Illustrator's *Enveloppe de distorsion*.
>
> **Built 2026-12-11; validated by the dev as it is on 2026-12-13** (« validés en l'état, itération ultérieure
> possible »). **Walked**: by the tests of the panels, the store and the canvas only — not walked by me in the app since the
> review of 2026-12-13, whose fixes are written below as they behave. Next: locking an image and its order, front or back,
> from the menus and the context menu as for a polity (CARTO-708).

```gherkin
Feature: bending a reference image, and merging the bend

Background:
  Given the images are being edited (Images Mode)
  And a plate is open and selected

Scenario: the envelope of the image selected
  When I choose « Arc » or « Cône » in {Enveloppe}
  Then the plate is bent at once, and the step is recorded
  When I drag « Courbure »
  Then the plate follows the slider, and one step is recorded at the release
  When the corners cannot carry a curvature
  Then the plate stays as it was, the console says so once for the whole drag, and no step is recorded

Scenario: the transformation of the image selected
  When I type a width, a height or a rotation in {Transformer}
  Then the plate takes it at once, and one step is recorded at ‹enter›
  When I retype the number shown, or step up then down
  Then no step is recorded
  When I set « Départ » with « Étirement » at 0, or drag « Étirement » through 0
  Then « Départ » keeps its value

Scenario: the gear of a row in {Images}
  Given a plate nothing is set on
  Then its gear is greyed, and pressing it opens nothing
  When the plate is bent
  Then its gear opens, under its row, its envelope and its transformation, named for the plate

Scenario: merging the transformation
  Given the plate is bent or stretched
  When I press « Fusionner la transformation »
  Then a flat plate named « … (fusionnée) » is laid above it and selected, as one step
  And the bent plate is set aside: hidden on the map, its row greyed in italics, its name, opacity and gear inert
  And its settings, if they were open under its row, close
  When the plate is moved or bent while the merge is being painted
  Then nothing is merged, and a dialog says the plate changed during the merge

Scenario: resetting
  When I press « Réinitialiser » on a merged plate
  Then the original comes back as it was before the merge, bent, and the merged plate goes, as one step
  When I press it on a plate still bent
  Then its envelope is taken off

Scenario: taking off one half of a merge
  When I take off the merged plate with its bin
  Then the original comes back on the map
  When I take off the set-aside original
  Then the merged plate stays, an ordinary plate that « Réinitialiser » no longer brings anything back to
```
