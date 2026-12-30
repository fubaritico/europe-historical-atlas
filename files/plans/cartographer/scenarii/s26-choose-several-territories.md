# 26 — Choosing several territories in {Territories}, and deleting them at once

> [Index](s00-index.md) · CARTO-769 · the dev, 2026-12-21: _« pouvoir sélectionner plusieurs policies dans la liste,
> donc des siblings, notamment soit avec la touche CTRL appuyée, soit avec la touche SHIFT appuyée, avec les mêmes
> critères de sélection que dans un OS, et pouvoir les effacer, ou les colorer »_.
>
> **Written before the code**, on the dev's order (_« il faut même créer un scénario »_); **built 2026-12-21** (CARTO-769),
> its `Then` lines asserted in `TerritoriesPanel.test.tsx`, `toolSlice.test.ts`, `territoryChoice.test.ts`,
> `editionSlice.test.ts` and `territoryDeletion.test.ts`. **Not walked yet.**

Two states are kept apart, as `s02` and `TerritoryList` already keep them:

- **the target** — the one territory the tools act on (the Pen, the white arrow, the form), marked as today;
- **the choice** — the territories chosen in the list, one or several, what an action of the list acts on.

A plain click makes both the same territory. ‹ctrl› and ‹shift› grow or shrink the choice; **as soon as two territories are
chosen, there is no target** — no outline is selected and no tool edits — and with one chosen again, it is the target.
That is the dev's own rule of the multiple selection (CARTO-345, 2026-11-03, `glossaire.md`): _one edits one territory at a
time, without groups_.

```gherkin
Feature: choosing several territories in {Territories}

Background:
  Given a year is open, its territories listed in {Territories} in this order:
    | Duchy of Normandy | Duchy of Brittany | County of Anjou | County of Maine | County of Blois |

Scenario: a click chooses one territory
  When I click "County of Anjou"
  Then "County of Anjou" alone is chosen, and it is the target
  And it is the anchor of a later range

Scenario: ‹ctrl› adds a territory to the choice, or takes it out
  Given "County of Anjou" alone is chosen
  When I click "Duchy of Normandy" with ‹ctrl› held (‹cmd› on a Mac)
  Then "Duchy of Normandy" and "County of Anjou" are chosen
  And there is no target: no outline is selected, and no tool edits
  And "Duchy of Normandy" is the anchor
  When I click "County of Anjou" with ‹ctrl› held
  Then "Duchy of Normandy" alone is chosen, and it is the target
  When I click "Duchy of Normandy" with ‹ctrl› held
  Then nothing is chosen, and there is no target

Scenario: ‹shift› chooses the range from the anchor
  Given "Duchy of Brittany" alone is chosen
  When I click "County of Blois" with ‹shift› held
  Then "Duchy of Brittany", "County of Anjou", "County of Maine" and "County of Blois" are chosen, and nothing else
  And there is no target
  And "Duchy of Brittany" stays the anchor
  When I click "Duchy of Normandy" with ‹shift› held
  Then "Duchy of Normandy" and "Duchy of Brittany" are chosen, and nothing else — the range is redrawn from the anchor

Scenario: ‹ctrl›+‹shift› adds the range to the choice
  Given "Duchy of Normandy" is chosen, then "County of Anjou" with ‹ctrl› held
  When I click "County of Blois" with ‹ctrl› and ‹shift› held
  Then "Duchy of Normandy", "County of Anjou", "County of Maine" and "County of Blois" are chosen

Scenario: the range follows the rows shown
  Given the filter holds "county", so the duchies are not shown
  And "County of Anjou" alone is chosen
  When I click "County of Blois" with ‹shift› held
  Then "County of Anjou", "County of Maine" and "County of Blois" are chosen
  When the filter changes so that "County of Maine" is no longer shown
  Then "County of Maine" leaves the choice

Scenario: a screen reader hears the choice
  Then {Territories}' list says it allows several choices
  And each territory chosen is said as selected
```

```gherkin
Feature: deleting the choice

Scenario: delete several territories in one step
  Given "Duchy of Brittany", "County of Anjou" and "County of Maine" are chosen
  And "County of Blois" owes homage to "County of Anjou"
  When I press [Delete territory]
  Then a dialogue asks "Delete 3 territories?" and names the three
  And it says their rings go, and that 1 vassal becomes sovereign
  And [Cancel] has the focus
  When I press [Delete]
  Then the three territories and their outlines are gone, in one undo step named "delete 3 territories"
  And the anchors they shared with a neighbour stay
  And "County of Blois" owes homage to nobody
  And nothing is chosen any more, so [Delete territory] is disabled again
  When I press ‹ctrl+z›
  Then the three come back with their outlines, and "County of Blois" owes homage to "County of Anjou" again

Scenario: a vassal deleted with its suzerain is not counted as made sovereign
  Given "County of Anjou" and its vassal "County of Blois" are chosen
  When I press [Delete territory]
  Then the dialogue names the two, and says no vassal becomes sovereign

Scenario: a territory an undo takes out leaves the choice
  Given "Duchy of Brittany" and "County of Maine" are chosen
  When an undo takes "County of Maine" out of the year
  Then it leaves the choice, and "Duchy of Brittany", alone, is the target
  When I press [Delete territory]
  Then the dialogue asks "Delete Duchy of Brittany?", as `s07` writes it

Scenario: a choice that can no longer be deleted is said in the error dialogue
  Given "Duchy of Brittany" and "County of Maine" are chosen, and I press [Delete territory]
  When an undo takes "County of Maine" out of the year while the question is open
  And I press [Delete]
  Then nothing is deleted
  And the error dialogue opens under the error sign, and reads
    "You cannot delete these 2 territories: one of them is no longer in the year — an undo took it out after you chose it. Choose them again in the list."
  And in French « Impossible de supprimer ces 2 territoires : l’un d’eux n’est plus dans l’année — un retour en arrière l’a retiré après votre choix. Choisissez-les de nouveau dans la liste. »
  And the console logs which territories were chosen

Scenario: one territory chosen is deleted as before
  Given "Duchy of Normandy" alone is chosen
  When I press [Delete territory]
  Then the dialogue asks "Delete Duchy of Normandy?", as `s07` writes it
```

```gherkin
Feature: copying the choice

Scenario: copy several territories with ‹cmd+C›, and paste them in another map
  Given "Duchy of Brittany" and "County of Maine" are chosen, no anchor selected
  When I press ‹cmd+C›
  Then both are copied, sheets and outlines, and the result zone reads
    "Copié : 2 entités politiques, de <the map> — ⌘V dans une autre carte pour coller"
  And Édition › Copier is active, as it is for one territory
  When I open another map and press ‹cmd+V›
  Then both are pasted, as `s22` pastes several territories

Scenario: a territory the paste refuses is said in the warning dialogue
  Given the clipboard holds "Duchy of Brittany" and "County of Maine"
  And the map open already holds a territory named "County of Maine"
  When I press ‹cmd+V›
  Then "Duchy of Brittany" is pasted
  And the warning dialogue opens, and reads
    « County of Maine est déjà dans cette carte : deux territoires ne peuvent pas porter le même nom — rien n’est collé »
  And the status bar's line says it too
```

> **Walked by the dev, 2026-12-21**: the deletion and its undo, OK; the copy and paste, KO — « ça colle que le premier »,
> and the refusal said only on the status bar's line, unseen (_« ça les signale où les refus ? »_). Fixed the same
> evening: Édition › Copier was greyed on a choice of several (it read the target alone), and a refusal of the paste now
> opens the warning dialogue, each refusal on its line. The paste of several itself was proved whole in a test.

> **Decided by the dev, 2026-12-21**: the choice follows **an operating system's rules** (a click, ‹ctrl› or ‹cmd›,
> ‹shift›); it serves first to delete, then to colour, then any action of a territory that makes sense on several.
> **And to copy and paste** (the dev, the same evening: _« si c'est pas grand-chose, tu le lis, tu le joins au
> ticket »_): `core`'s copy already took a list of territories and the paste several, so the copy reads the choice.
> **Decided by the dev, 2026-12-21, on the refusal**: _« petite boîte de dialogue d'erreur avec l'icône erreur, qui dit
> tu ne peux pas faire ça parce que ceci, cela … point de vue utilisateur »_ — the error dialogue (`AlarmDialog`, under the
> error sign), the reason and what to do, never the status bar alone; the console keeps it (`rules/error-handling.md`).
>
> **Decided by the dev, 2026-11-03** (CARTO-345): the multiple selection is made in `{Territories}` only, never on the map;
> with two chosen, no outline is selected and no tool edits — one edits one territory at a time, without groups. It then
> served only to copy; copying several is still not built.
>
> **Mine, proposed with the plan of 2026-12-21 and taken by his « commence »**:
> - **the range is the rows shown**, in their order — a territory the filter hides is never chosen by a range, and one the
>   filter comes to hide leaves the choice, so an action never touches a row the author cannot see;
> - **deleting several is all or nothing**: one territory no longer in the year refuses the whole deletion, and the
>   document stays as it was;
> - **a vassal deleted with its suzerain** goes with it, and is not counted among those made sovereign;
> - **[Cancel] keeps the focus**, as in `s07`.
>
> **What this rung does not do** (CARTO-769, said in its commit):
> - **colouring the choice** — the ticket's second step, once the deletion is checked by the dev;
> - **‹shift›+↑↓ at the keyboard** — the arrows still move the cursor alone;
> - **the map shows the target only**, never the choice;
> - **a click on the map** chooses the target as before, and clears the choice to it.
