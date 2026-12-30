# s27 — Synchronize a territory with the CMS

> **Built 2026-12-23 (CARTO-794), not walked yet.** The dev's mockup and calls of that day: the right value is sometimes
> the map's, sometimes the CMS's; the two find each other **by an identifier, never by a name** — the Wikidata id, else
> the CMS's number; the same gesture may be offered from several places. **One prohibition, no other**: a box ticked on
> one side disables the opposite one, until it is unticked. The dialogue creates, corrects and completes.
> A suzerain drawn on a map enters the CMS « Proposé, à vérifier », for the map's year, with the map's name.
> **The whole map, built 2026-12-30 (CARTO-842)**: opened from [Check this year], not walked yet — the last section.

```gherkin
Background:
  Given I am signed in, the CMS runs, and the map of 1300 is open

Scenario: bring the books' dates to the map, and the map's name to the CMS
  Given « Duchy of Aquitaine » carries the CMS number 9, and the CMS holds it from 602 to 1453
  When I right-click it in {Territories} and choose « Synchronize with the CMS… »
  Then the dialogue shows its eleven fields, in the order of the territory's record (CARTO-843), the map's boxes on the left, the CMS's on the right
  And a field the two sides hold alike shows its value, the others « Select a value »
  When I tick « Name » on the left and « Exists from » on the right, and press [Synchronize]
  Then the CMS and the map both hold the map's name and the beginning 602
  And the end, not ticked, stays as it was on each side

Scenario: a box ticked disables the one in front
  When I tick « Rank » on the left
  Then « Rank » on the right is disabled, and the map's rank shows in the middle
  When I untick it
  Then « Rank » on the right can be ticked again

Scenario: no identifier ties it
  Given « Calabria Citra » has no Wikidata id and no CMS number
  When I open the dialogue
  Then the CMS's side is a search of its territories, with no box
  When I choose a territory
  Then the boxes show, and [Synchronize] writes its number on the map
  When the CMS has no such territory, I type its English name and press « Add to the CMS »
  Then it is created, its number is its identifier, and the boxes show

Scenario: a record of a like name exists already
  Given « royaume zianide de Tlemcen » has no identifier the CMS knows, and the CMS holds a record of that name
  When I open the dialogue, or [Edit properties…]
  Then up to five records of a like name show over « Add to the CMS », the closest first, with their number, kind and years
  When I press « Tie » on one
  Then the territory is tied to it by its number, and nothing is created
  And « Add to the CMS » stays offered when none is the right one
  When the Wikidata id already answers
  Then no record is proposed by its name
  When the CMS cannot be read as [Edit properties…] opens
  Then the form says that a recent record may be missing from the list

Scenario: the territory found is not the right one
  When I press « Another territory… »
  Then the search shows again

Scenario: a suzerain
  Given Aquitaine is under France on the map, and the CMS gives it no suzerain in 1300
  When I tick « Suzerain » on the left and press [Synchronize]
  Then the CMS holds Aquitaine under France in 1300, « Proposé, à vérifier », by the map « 1300 »
  And France itself, unknown in 1300, is entered as the map draws it, proposed too
  When the CMS already gave a suzerain since an earlier year
  Then that one ends the year before, its citations with it, and the map's starts at the map's year, to where it ended
  When the CMS gave a suzerain since the map's very year (CMS-797)
  Then that one goes to the CMS's bin, whole, where I can restore it, and the map's takes its place
  And an older reading or a homage still in force that year ends the year before too, so the map's is the one followed

Scenario: a suzerain the CMS has no number for
  Given the map's suzerain is tied to no territory
  Then the row says « <its name> is not tied to the CMS yet », and « Synchronize it first » opens the dialogue on it

Scenario: the CMS refuses, or does not answer
  Then the alarm dialogue says why, and nothing changes on the map
  And after a refusal the dialogue stays open, its boxes as I ticked them
  And the CMS holds nothing of what it had begun to write

Scenario: I close the dialogue before the CMS has answered
  When I press [Synchronize], then Cancel, and open another territory's
  Then the first one is written on both sides, with what I edited on it meanwhile, and the other's dialogue stays open
  And no other write to the CMS can be sent until the answer has come

Scenario: the CMS does not know the suzerain
  Given the CMS holds no element for Aquitaine in 1300
  Then « Suzerain » on the right says « no value », and « none: it is sovereign » only when an element says so
```

## The whole map (CARTO-842)

```gherkin
Background:
  Given I am signed in, the CMS runs, and the map of 1500 is open

Scenario: list every difference
  When I press [Check this year], then « Synchronize the map… »
  Then every field that differs somewhere has its tab, with how many territories differ on it
  And a tab lists them: the territory's name, the map's value, the CMS's value, a box before each value
  And a territory tied to no territory is not in the list: [Check this year] shows it

Scenario: the CMS for every date but one
  Given « Exists from » lists 294 territories
  When I press « The CMS » beside « For all »
  Then the CMS's box is ticked on every line, except where the CMS holds no value
  When I untick it on « Ferrara » and tick the map's
  And I press [Synchronize]
  Then every date ticked is the same on both sides, and leaves the list; Ferrara's goes to the CMS
  And the map takes them in one step, which ‹⌘Z› takes back; the CMS's side is not taken back

Scenario: an empty value is never picked for all
  Given the CMS does not know a vassal's suzerain
  When I press « The CMS » for all, in the « Suzerain » tab
  Then that line stays unticked: it would make the vassal sovereign on the map — I tick it by hand if I mean it

Scenario: the CMS refuses one
  When I press [Synchronize] and the CMS refuses « Ferrara »
  Then the others are written, and the top of the dialogue says « Ferrara: <the CMS's words> »
  And Ferrara stays in the list, its box still ticked

Scenario: the CMS stops answering halfway
  Then the alarm dialogue says so, what was written leaves the list, and the rest stays ticked, ready to be sent again

Scenario: while it writes
  Then the foot says « Synchronizing: 12 of 43… », and the dialogue does not close
```
