# s07 — Manage the registry: identity without geography

> [Index](s00-index.md) · the registry holds _who exists_; the territory files hold _what they held, when_.
> Nothing here touches a single vertex.

## Where the registry lives — **one per year**, decided 2026-09-27

**`years/<year>/registry.json`. Nothing is shared between years.** The territory file holds geometry and
ids, never names.

```
years/1100/registry.json              years/1100/territories.json
  fr-couronne                           claims:
    name     : "Reaume de France"          - territory : fr-couronne     ← the id only
    rank     : kingdom                       rings  : [ … indices … ]
    suzerain : null
    wikidata : Q237131
```

The territory file **does not contain the name.** It carries `fr-couronne`, and the name comes from the same
year's registry. The 1659 folder holds its own registry, where the same id reads "Royaume de France".

**This replaces a shared registry with dated names, and the shared version was mine.** The dev's position,
2026-09-27: _"une année c'est une année… la forme des données doit pouvoir représenter chaque date, quelle
qu'elle soit."_ H-11 applies without exception, and the simplification is real — dated names, existence
intervals and dated relations all existed only to serve the sharing. See
[`format.md`](../format.md).

**Measured, and it is what settled it**: the `build-registry` spike (2026-09-27) grouped the 2 059 cached
OHM relations by Wikidata id and split the **Kingdom of France into four**, because OHM gives each period
its own Q-id. Per year the question does not arise — 52 relations are alive at 1100, each exactly once.

**What ids still fix, measured in the data we ship**: today a territory _is_ its string, which is why the 1700
payload holds **two entries named `Spain`** with no way to say they are one thing, why colours need nine
regular expressions, and why the British rule must be tested before the Irish one. With ids, renaming
breaks neither the colour, nor the border's hand, nor a vassal tie. The Wikidata id is kept **for checking
that two entries mean the same territory** — never as the identity, since it is per period rather than per
territory.

**The cost, stated**: a territory's name, rank and colour are written once per year rather than once in total,
so a rename or a recolour across centuries is one edit per year. Deriving a year copies them
([s05](s05-derive-a-year.md)), which covers the normal path; authoring a year from scratch does not.

## Editing a territory that already exists

```gherkin
Scenario: reopen a territory's form and change it
  Given "europe-1100.json" is loaded
  When I select "Royaume des Francs", on the canvas or in {Territories}
  And I press [Edit properties…]
  Then the same form as creation opens, filled with its current values
  And I can change name, short name, rank, status, dates, suzerain, colour and Wikidata id
  When I validate
  Then the change lands in the registry, not in the year file
  And every year using that territory shows it, without being opened
```

```gherkin
# CARTO-450, the dev's rule of 2026-11-16: « Wikidata d'abord, à défaut le numéro du territoire du CMS »
Scenario: tie a territory with no Wikidata id to its CMS territory
  Given the map 1100 is open, and its « Thuringia » has no Wikidata id
  And the CMS export lists the territory « Thuringe », number 42
  When I open Thuringia's form and type « thur » in « Territoire du CMS » (« CMS ID » until CARTO-498: read as a number to
    type, it is a name to search)
  Then « Thuringe — CMS ID 42 » is offered, and I choose it
  When I validate
  Then Thuringia carries the territory 42 in the registry
  And every city whose chain goes through the CMS territory 42 is judged by it, as by a Wikidata id
  And a cross beside « Thuringe — CMS ID 42 » removes the tie
  And a territory that has years shows them after its name, « royaume de Pologne 1386-1569 — CMS ID 1599 » (its CMS name, CMS-804)
  But an export older than CARTO-450 lists no territory: the field says to run the CMS export again
```

> **« Ajouter au CMS » — built 2026-11-26 (CARTO-498). Walked by me the same evening** on a copy of the base (trial
> CMS 3110, my Cartographer 5199, a throwaway account): found (657), created (779), session closed from the CMS's admin
> then signed in again — each as written below. **Not walked by the dev.** The flow offline: on the author's
> machine, a territory tied to Wikidata and to no territory gets its territory created in the CMS from its form, **in the
> name of whoever is signed in** — the dev server relays the session's cookie (CARTO-535); no key on disk. Online, the
> form offers no button (REPO-533). Written from the code, its messages quoted as the code writes them.

```gherkin
Scenario: add a territory to the CMS from its form
  Given I am signed in, the CMS runs, and « County of Tripoli » is tied to Wikidata Q272033 and to no CMS territory
  When I open its form and press « Ajouter au CMS »
  Then the button reads « Ajout au CMS… », greyed, while the CMS answers
  And the line under it reads « Créé dans le CMS, n° 512. Validez avec OK pour garder le lien. » (until 2026-12-23 it
    asked to export the base: the territory is in the list at once now, CARTO-794)
  And « Compléter la fiche dans le CMS » opens the territory's page in the CMS
  When I validate
  Then the territory carries the territory 512

# Built 2026-12-23 (CARTO-794), not walked yet — the dev: linked by an id, never by a name; the CMS's number is the id
# of a territory that has no Wikidata item
Scenario: add a territory with no Wikidata id
  Given « Thuringe » has a rank, no Wikidata id and no CMS territory
  When I open its form
  Then « Nom anglais, pour le CMS » is asked for, and the line under it reads « Pour l’ajouter au CMS, tapez son nom anglais. »
  When I type « Thuringia » and press « Ajouter au CMS »
  Then the CMS creates the territory « Thuringe » and gives it its number, 513
  And the form shows « Thuringe — CMS ID 513 » under « Territoire du CMS »
  When I validate
  Then the territory carries the territory 513
  But if I cancel, the territory is not tied, and « Thuringe — CMS ID 513 » can be chosen in the list

Scenario: the CMS already has the territory
  Given the CMS already has a territory for Wikidata Q272033, number 42
  When I press « Ajouter au CMS »
  Then the line reads « Le CMS l’avait déjà : relié au territoire n° 42. » and nothing is created

Scenario: my session expired — nothing written, the session's dialogue opens
  Given my session is no longer known to the CMS
  When I press « Ajouter au CMS »
  Then the line reads « Votre session du CMS a expiré : reconnectez-vous, puis réessayez. Rien n’a été écrit. »
  And the session's dialogue of s23 opens over the map, « Votre session a expiré : reconnectez-vous. La carte est enregistrée. », my address kept
  And it opens even when I closed the form before the CMS answered
  When I sign in again and press « Ajouter au CMS »
  Then the territory is created

Scenario: the CMS does not answer, or refuses
  When I press « Ajouter au CMS » and the CMS is not started
  Then the line reads « Le CMS ne répond pas : lancez-le, puis réessayez. Rien n’a été écrit. »
  And the alarm dialogue « Le CMS » opens with the same sentence (CARTO-498: « une fenêtre »), even when I closed
    the form before the CMS answered
  When the CMS refuses the territory
  Then the line reads « Le CMS a refusé : <its words>. Rien n’a été écrit. »
```

```gherkin
Scenario: rename from the map, mid-century
  Given I am drawing the year 1200
  And the territory is still called "Royaume des Francs"
  When I open its form and press [Add a name…] with "Royaume de France" from 1190
  Then 1200 shows "Royaume de France"
  And 1100 still shows "Royaume des Francs", without being touched
  And it is the same territory, with the same id
```

> **The gap the dev found while reading [s05](s05-derive-a-year.md)**, 2026-09-22: _"je veux changer le nom
> d'un pays, je puisse sélectionner, ravoir le formulaire pour éditer ses propriétés."_ The form existed at
> creation ([s02](s02-create-france-1100.md)) and in the registry's own list below, but **the plainest
> gesture of all — select, edit, validate — was written nowhere.** His example is the textbook case:
> _regnum Francorum_ becomes _regnum Franciae_ under Philip Augustus, around 1190. One territory, two names,
> each with its own date.

### Opening the form from the map — built 2026-10-17 (`7f0b2be`, CARTO-246)

```gherkin
Scenario: double-click a territory on the map with the white arrow
  Given ⟨edit⟩ is in hand
  When I double-click inside the fill of "Royaume de Bourgogne" on the map
  Then the form of Royaume de Bourgogne opens, filled with its current values
  And the first click of the two has already selected it, as a single click does
  Given a vassal painted over its suzerain
  When I double-click inside the vassal's fill
  Then the form that opens is the vassal's — the territory on top, as a click chooses it

Scenario: a double-click on a point, or off every territory, opens nothing
  When I double-click on an anchor
  Then no form opens
  And the console warns "a double-click on a point opens no form: a point may be shared — double-click inside a fill."
  When I double-click in the sea, outside every territory
  Then no form opens
  And the console warns "a double-click outside every territory opens no form."

Scenario: the other tools ignore a double-click
  Given ⟨draw⟩, or any tool but ⟨edit⟩, is in hand — or ‹space› is held
  When I double-click on the map
  Then nothing new happens
  And a double-click on a row of {Territories} still opens that territory's form, whatever the tool
```

### Opening the form with ‹enter› in {Territories} — built 2026-10-29

```gherkin
Scenario: ‹enter› opens the form of the territory chosen
  Given I click "Normandie" in {Territories}
  When I press ‹enter›
  Then the form of Normandie opens, filled with its current values

Scenario: with the keys, ‹enter› chooses, a second ‹enter› opens
  Given the focus is in {Territories}
  When I move to a row with ‹↓› and press ‹enter›
  Then that territory is chosen, and no form opens
  When I press ‹enter› again
  Then its form opens
  And ‹space› only ever chooses
```

> **The dev, 2026-10-29**: *« quand je sélectionne un item dans la liste […] si j'appuie sur la touche entrée, il faut
> que ça ouvre la modale »* — chosen with the pointer, the keys had not moved, and ‹enter› read nothing. The keys' row
> is the territory chosen until they move, as for the row's menu (`TerritoryList/utils/listKeys.formToOpen`). **Not walked
> yet.**

> **The dev's request, 2026-10-17** (the ticket): to change a territory's properties while working on the map,
> without finding it in {Territories}. A point opens nothing because it may be held by several territories and
> choosing one would be arbitrary. **Tested by the dev the same day**: *« le double-clic avec l'outil A
> fonctionne, c'est parfait »*; no walk written down. The form whose territory an undo takes away is
> forgotten, so a redo does not reopen it. Amends `H-04` in [s99](s99-holes.md), which said double-click
> was not used.

> **Not built, by decision** (the dev, 2026-11-06, CARTO-184 archived; its greyed button removed from the top bar on
> 2026-11-18, CARTO-375). The registry is read and edited through `{Territories}` — its tree and its filter by name —
> a territory's form and the Wikidata panel; a table of its own would only have added the columns and the filter by
> rank. The scenario below stays as what was planned, not as something to build.

```gherkin
Scenario: open the registry
  When I press [Registry]
  Then every territory of the open year is listed
  And each row shows: name, rank, suzerain, colour, and its Wikidata id
  And I can filter by name and by rank
  And a row is marked "no outline" when nothing in the year claims it
```

## Naming

> **The first two scenarios are superseded on 2026-11-06** (CARTO-187 archived): a map is one date (H-14) and every map
> is independent (CORE-211), so a territory bears the name of its date in that year's registry — no dated names. The
> short name below is built.

```gherkin
Scenario: a territory is renamed over time
  Given "Kingdom of France" exists from 987
  When I press [Add a name…]
  And I enter "France" valid from 1500
  Then the registry holds two dated names
  And 1100 shows "Kingdom of France"
  And 1500 shows "France"
  And it is still one territory, with one id
```

> The whole point of ids. Today the atlas matches `Kingdom of France` and `France` with a regex, and has
> to test the British rule before the Irish one because one name contains the other.

```gherkin
Scenario: a name in French
  Given OHM carries name:fr on 81 % of its relations
  When I import an identity
  Then the French name is taken as the display name
  And the English name is kept as an alias
```

### The short name the atlas writes — built 2026-10-29 (CARTO-307)

```gherkin
Scenario: the form suggests the short name, and keeps the one typed
  Given the territory form is open for "Kingdom of France"
  Then under "French name" a field "French short name" says "Written on the French map where the full name does not fit."
  And left empty, it shows "France" greyed — the name without its title, what the atlas writes instead
  When I type "France" and press [OK]
  Then the registry of the year holds "shortName": "France" beside "name": "Kingdom of France"

Scenario: a territory with no short name
  Given the short name is left empty
  When I press [OK]
  Then the registry holds no "shortName" for it — absent, never an empty string
  And a year saved before the field existed opens as it was

Scenario: the atlas writes the short name
  Given "Kingdom of England" has the short name "England"
  When the atlas places the year's names
  Then "England" is written where "Kingdom of England" does not fit
  And a territory with no short name is written without its title, « France » for « Kingdom of France »
  And the console says once "[atlas] N countries have no short name — the map writes their name without its title: …"
```

### The same record on both sides — built 2026-12-30 (CARTO-843), not walked yet

```gherkin
Scenario: the form and the CMS's page say the same things
  Given « comté de Périgord » is tied to its territory of the CMS
  When I open its form in the Cartographer, and its page in the CMS
  Then both open with, in this order: French name, French short name, English name, English short name, rank,
    exists from, exists to, Wikidata id, suzerain, colour
  And in the CMS the two English names are the « Anglais » line of the table of the other languages
  And in the CMS the suzerain is the dated sequence « sous l'autorité de »

Scenario: what is only the map's stands apart
  When I open its form
  Then a block "Display on the map" holds: show in the atlas, show the name, always the short name, the style
  And the id, the status and the CMS territory come after it
  And none of the four is on the CMS's page, nor in [Synchronize…]

Scenario: the English name on the map
  When I type « County of Périgord » as its English name and press [OK]
  Then the registry of the year holds "nameEn" — absent when the field is empty
  And [Synchronize…] offers it as a line of its own; the CMS refuses an empty one, its English name is required
  And the atlas in English writes the CMS's English name; the map's own only for a territory tied to none
```

### The style apart from the rank — built 2026-12-30 (CARTO-841)

```gherkin
Scenario: a khanate drawn as a tribe 4 stays a khanate
  Given the 1500 map holds « khanat de Kazan », rank « khanat »
  When I open its form
  Then "Style on the map" reads "automatic: full colour" — the style its rank gives
  When I choose "tribe 4" and press [OK]
  Then the registry of the year holds "style": "wide" beside "rank": "khanate"
  And the canvas and the atlas draw it as a tribe 4: no fill, no border against another people
  When I choose "automatic" again
  Then the registry holds no "style" for it — absent, never null — and it is drawn as its rank says
  And [Synchronize…] never lists the style: it is this map's alone

Scenario: a year saved before the style existed
  Given its registry holds no "style"
  Then every territory is drawn by its rank, as it was
```

> **Built 2026-10-29 (uncommitted, the dev's request)** — the box « force the short name », for the Obotrites, whose full
> name fits and makes *« un super gros nom »*: *« je veux avoir le choix. Je veux pouvoir, dans certains cas, forcer le nom
> court »*, drawn at Illustrator's proportions (*« chartée à la Illustrator »*). Not walked yet.

```gherkin
Scenario: the short name forced everywhere
  Given the territory form is open for "Obotrites Tribes Confederation", short name "Obotrites"
  Then in the block "Display on the map" a box reads "Always the short name on the map" (« Toujours le nom court sur la carte »)
  When I tick it and press [OK]
  Then the registry of the year holds "forceShortName": true for it
  And the atlas writes "Obotrites" everywhere, even where "Obotrites Tribes Confederation" would fit

Scenario: the short name forced on a country tied to the CMS (CARTO-836, 2026-12-29)
  Given the 1500 map, read in French, holds « électorat de Cologne », tied to its territory of the CMS
  And its box « Toujours le nom court sur la carte » is ticked
  When its short name is left empty
  Then the atlas writes « Cologne » — with the box, titles such as « électorat », « marche » or « sandjak » come off too
  When I type « Köln » as its short name
  Then the atlas writes « Köln »: a short name entered is kept, unless the reader reads the map in another language

Scenario: a short name in French and one in English (CARTO-840, 2026-12-30)
  Given the 1500 map holds « comté de Périgord », tied to its territory of the CMS
  When I type « Périgord » as its French short name and « Perigord » as its English one, and press [OK]
  Then the registry of the year holds "shortName": "Périgord" and "shortNameEn": "Perigord"
  And the atlas writes the first in French, the second in English
  When I empty the English one
  Then the atlas in English writes the CMS's English short name, else the English name without its title — never the French one
  And [Synchronize…] offers each short name as a line of its own; the CMS holds the English one beside the English name

Scenario: the box unticked
  Given the box is ticked
  When I untick it and press [OK]
  Then the registry holds no "forceShortName" for it — absent, never false
  And the atlas writes the full name where it fits, as before
```

> **Built 2026-11-29 (CARTO-599, the dev's request, relayed by the historian)** — the box « Afficher le nom », before the
> hundred principalities of 1200's Empire at the third level of zoom: *not every name can be written*, so he chooses
> them by hand, territory by territory, as he does for « Montrer dans l'atlas ». Every territory has the box, a sovereign too.
> **Where it sits is my reading, not his word**: the ticket says « in the same block as "Montrer dans l'atlas" and
> "Afficher le nom court" », and those two are not together in the form — it is laid under the short name, above the box
> that forces it, with a line of its own. Tried in the suite; not walked by the dev yet.

```gherkin
Scenario: every territory carries the box « Afficher le nom », ticked
  When I open the properties of "Kingdom of France"
  Then in the block "Display on the map" a box reads "Show the name" (« Afficher le nom »), ticked
  And under it: "Unticked, the atlas does not write its name. Its colour and its borders do not change."
  When I press [OK] without touching it
  Then the registry holds no "showName" for it — a year saved before the box opens and saves as it was

Scenario: a name hidden
  When I untick "Show the name" and press [OK]
  Then the registry of the year holds "showName": false for it
  And the atlas writes no name for it at any level; its fill and its borders are as before
  When I tick it again and press [OK]
  Then the registry holds no "showName" for it — absent, never true

Scenario: no name, so no short name to force
  Given "Always the short name on the map" is ticked
  When I untick "Show the name"
  Then "Always the short name on the map" is greyed, still ticked, and no longer answers a click
  When I tick "Show the name" again
  Then it is back as I left it, ticked
  And saved while the name is hidden, the registry keeps "forceShortName": true

Scenario: a territory folded into its suzerain keeps its boxes free
  Given the properties of "Duchy of Normandy" are open
  When I untick « Montrer dans l'atlas »
  Then "Show the name" and "Always the short name on the map" still answer a click
```

> ~~A folded territory's two name boxes are greyed~~ — asked by the ticket, built, and **refused by the dev the same
> evening (2026-11-29)** on small territories he could not untick: *a rule that restricts*. The box alone decides.

> **The dev's call, 2026-10-29**: a usage name entered with the territory, as Crusader Kings does, after two evenings of
> rules that shortened names badly; one short name, not one per language, for now; a territory without one is written
> without its title and *« signalé par la console »* — *« faut afficher les informations, c'est primordial »*. The field
> is the registry's one optional field, so the 1100 saved before it stays valid with no conversion
> (`core/data/yearFormat.ts`). **Not walked yet.**

## Merging duplicates

> **Superseded on 2026-11-06** (the dev, archiving CARTO-185): a duplicate is prevented, not merged — two territories of a
> map never bear the same name (his rule, 2026-11-05). Pasting already refuses a taken name (`core/editor/paste.ts`);
> the new-territory form will too — CARTO-380. The scenario below is kept as history; it was never built.

```gherkin
Scenario: two entries are the same territory
  Given the 1700 payload contains two separate entries both named "Spain"
  When I select both in the registry
  And I press [Merge…]
  Then I choose which identity survives
  And every claim that referenced either now references the survivor
  And no geometry is moved, deleted or duplicated
  And the merge is one undo step
```

> **A real case, in the data we ship today.** Two entries named `Spain` at 1700, measured 2026-09-22. With
> names as keys there is no way to state they are one thing; with ids, merging is a rewrite of references.

```gherkin
Scenario: the tool proposes merges
  When I press [Find duplicates]
  Then territories sharing a name, or a Wikidata id, or overlapping heavily in the same year are listed
  And each is offered for merge or dismissal
  And a dismissal is remembered, so the same pair is not proposed again
```

## Hierarchy

```gherkin
Scenario: set a suzerain, with dates
  Given "Duchy of Normandy" and "Kingdom of France" both exist
  When I set Normandy's suzerain to France, from 911 to 1204
  Then the registry records a dated relation, not a permanent one
  And in 1100 Normandy owes France
  And in 1250 it does not
```

```gherkin
Scenario: refuse a cycle
  Given Normandy owes France in the open year
  When I try to make France owe Normandy
  Then it is refused with "that would make a loop"
```

> **A cycle is now a question about one file.** The chain of `suzerain` fields inside a year either loops or
> it does not — no dates to overlap, nothing to compare across years.

### Choosing the suzerain by typing — built 2026-10-17 (`6c9bde0`, CARTO-241)

```gherkin
Scenario: type a few letters to choose the suzerain
  Given the territory form is open, in a year of about 150 territories
  Then the "Suzerain" field reads "Type a name to choose…"
  And the suzerain held is shown above the field, or "none"
  When I type "ile"
  Then the territories whose name matches are offered from the first letter, the typed part in bold
  And case and accents do not count — "Île-de-France" is offered
  And the names that start with what I typed come first, then those that contain it
  And at most 30 are offered at once
  When I choose one, with the pointer or with ‹↓› ‹↑› and ‹enter›
  Then it is the suzerain held, shown above the field, and the field is cleared

Scenario: nothing matches
  When I type letters no territory's name contains
  Then the list reads "No territory of the map matches"

Scenario: remove the suzerain
  Given "Kingdom of France" is the suzerain held
  When I press the cross beside it — "Remove the suzerain Kingdom of France"
  Then the suzerain held reads "none"
  And the focus is back in the "Suzerain" field

Scenario: a loop of homage is never offered
  Given Normandy owes France
  When I open France's form and type "Nor"
  Then Normandy is not offered — nor any territory owing France, at any depth
```

> **The dev's request, 2026-10-17** (the ticket): the suzerain was chosen in a drop-down of every territory of
> the year, about 150 in 1100. The field is the design system's `Typeahead`, which brings the keyboard and
> the combobox pattern; the search is `ui/components/TerritoryForm/utils/suzerainSearch.ts`. A suzerain held that the list does
> not offer (a loop already in a file) is shown as its id and warned once in the console. **Tested by the
> dev, 2026-10-17** (the ticket); no walk written down.

### The house that holds a territory — the owner, chosen by typing — **not built**, CMS-311

```gherkin
Scenario: a person is contributed with a house, or none
  Given the contribution tool (the CMS) holds the actor « Capetians », a house
  When I create the actor « Philip I », a person
  Then I can give him a house, chosen among the actors that are houses — « Capetians »
  And I can leave him with none

Scenario: type a few letters to choose the owner
  Given the territory form is open for "Kingdom of France"
  Then a field "Owner" reads "Type a name to choose…", under "Suzerain"
  When I type "cap"
  Then the houses contributed whose name matches are offered, as the suzerain's are
  When I choose « Capetians »
  Then it is the owner held, shown above the field
  When I press [OK]
  Then the registry of the year names the owner by its identifier

Scenario: remove the owner
  Given « Capetians » is the owner held
  When I press the cross beside it
  Then the owner held reads "none"
```

> **The dev's request, 2026-10-29**: the house that holds a territoire — *« pas la personne […] la France c'est Capet »* —
> which explains the conflicts of suzerainty; contributed in the CMS, where a person actor may have a house, and
> chosen in the Cartographer *« comme pour le suzerain, un autocomplete »*, as **owner**. **Not built**; three
> questions open in [s99](s99-holes.md), `H-47`: which identifier names the house, how the Cartographer reaches the
> CMS, and whether the owner is dated. It is the **holder** of the evidence system (`files/plans/evidence-system.md`
> §4: territory → dependence → bond), whose place in the format is its step 6.

```gherkin
Scenario: see the tree
  When I press [Hierarchy] for a given year
  Then territories are shown as a tree: crowns at the root, their vassals beneath
  And territories owing nobody sit at the root
```

## What Wikidata says, in the form — built 2026-10-17 (`8c817fc`, CARTO-243 rung 1; `d85bdb4`, CARTO-248)

```gherkin
Scenario: the item is read a moment after the id is typed
  Given the territory form is open for the County of Tripoli
  When I type "Q272033" in the "Wikidata id" field
  Then 400 ms after the last keystroke, the panel under the field reads "Reading Q272033 on Wikidata…"
  When Wikidata answers
  Then the panel shows the item's name and years, "County of Tripoli · 1102–1289" — a "?" where Wikidata says nothing
  And its Wikipedia links, in English and in French, when it has them
  And one line per field Wikidata can fill: Name, Exists from, Exists to, Suzerain — each only when it has a value

Scenario: nothing is written without a click
  Given the panel proposes "1102" for Exists from
  Then the line's button reads [Use] when the field is empty, [Replace] when I wrote something else,
    and an inert "Agrees" when the field already holds that value
  And no field of the form has changed
  When I press [Use]
  Then Exists from holds "1102", as if I had typed it
  And the button stays where it was, now reading "Agrees", so the focus is not lost

Scenario: the suzerain proposed is the one of the year edited
  Given "Kingdom of France" carries Q70972 in this year's registry
  And Wikidata gives Flanders the country Kingdom of France 864–1529, then the Holy Roman Empire 1529–1556
  When the item of Flanders is read in 1100
  Then the panel proposes "Suzerain · Kingdom of France"
  And in 1540 it would propose the Holy Roman Empire, if a territory of that year carries its Q-id
  And a lord dated in the year comes before an undated one; one dated outside it is never proposed
  And a State of the Holy Roman Empire is proposed the Empire
  And only a territory of the year that carries the lord's Q-id is ever proposed — never a modern state
  And an item that is an instance of a vassal state says " · a vassal state" after its years

Scenario: the year edited is outside the item's dates
  When the item of the County of Tripoli is read in 1100
  Then the panel warns "Wikidata: County of Tripoli 1102–1289 — does not exist yet in 1100"
  And for an item dissolved before the year, "… — no longer exists in <year>"
  And nothing is refused: the form validates as before

Scenario: the id names a Wikipedia page, not a territory
  When the id typed is a Wikipedia category
  Then the panel warns "<id> is a Wikipedia category, not a territory — check the id"
  And it proposes nothing
  And the same for a disambiguation page or a Wikipedia list
  And the same for a person — "<id> is a person, not a territory — check the id" (CARTO-498: Bernard Aton IV, Q822270,
    was given for the vicomté of Carcassonne)

Scenario: an unknown id, or no network
  When the id typed is one Wikidata does not know
  Then the panel warns "Wikidata does not know <id>"
  When Wikidata does not answer
  Then the panel reads "Wikidata did not answer (<reason>) — the form works without it"
  And the console warns of it
  And the form validates as before
```

> **Decided by the dev, 2026-10-17** (CARTO-243): names, dates and suzerain — *« le plus d'informations, le
> mieux »*; Wikidata proposes, the author decides. Images (flags, arms) are left out, their licence being per
> file on Commons. **What the code found while building**: Wikidata has no *vassal of*; the lord is read from
> *country* (P17) and *part of* with their start and end qualifiers, from *State of the Holy Roman Empire*,
> and *vassal state* says that it is one, not of whom — five of eight real vassals of 1100 come out right,
> the rest stay empty. Measured on the Emirate of Mosul, whose id was a category. Only ids of the form `Q…`
> are read. **Tested by the dev, 2026-10-17** (the Mosul case) and, for the dated suzerain, *« ça
> fonctionne. Aucun problème. »*; no walk written down. **Rung 2, not built**: checking a whole year
> against Wikidata.

## The panel's action bar — the dev, 2026-10-12

```gherkin
Scenario: the actions sit at the foot of {Territories}
  Given a year is open
  Then {Territories} carries a bar at its foot, holding [New territory] and [Delete territory]
  And the two buttons sit flush right
  And the panel's title bar carries no action any more
  When no territory is selected
  Then [Delete territory] is disabled
  When I select "Duchy of Normandy" in the list
  Then [Delete territory] is enabled
```

> **The dev's request, 2026-10-12**: *"pouvoir ajouter ou supprimer un territoire à partir d'une petite barre
> localisée en bas du panneau. Supprimez l'icône plus située dans la barre en haut du panneau. Regrouper
> ces manipulations et toutes manipulations ultérieures dans la barre en bas du panneau."* Every later
> action of the panel goes there too. **The glyphs are the dev's own pixel drawings** (a
> `+` framed in dots, a three-slatted trash), filled shapes on whole pixels — his verdict of 2026-10-12,
> *"ce qui doit être net est net"*, after the tool glyphs' 1.4 stroke was measured blurry.
>
> **Where [New territory] puts the new territory in the stack** — just above the one selected, in its group
> (CARTO-242, 2026-10-17) — is written in [s16](s16-stacking-order.md), *Where a new territory lands*.

## Removing — rewritten 2026-10-12

```gherkin
Scenario: delete a territory
  Given "Duchy of Normandy" is selected, holds 3 rings, and 2 territories owe it homage
  When I press [Delete territory]
  Then a dialogue asks "Delete Duchy of Normandy?"
  And it says its 3 rings go, and its 2 vassals become sovereign
  And [Cancel] has the focus
  When I press [Cancel], or ‹escape›
  Then nothing changes
  When I press [Delete territory] again and then [Delete]
  Then the territory and its outline are gone, in one undo step
  And the anchors it shared with a neighbour stay, so the neighbour's border does not move
  And its vassals owe homage to nobody
  And the ground it held is left unclaimed
  And the result zone reads "deleted Duchy of Normandy"
  And no territory is selected any more, so [Delete territory] is disabled again
  When I press ‹ctrl+z›
  Then the territory comes back with its outline, its vassals and the anchors it shared

Scenario: delete a territory that holds nothing
  Given "Kingdom of Dublin" is selected, with no territory and no vassal
  When I press [Delete territory]
  Then the dialogue asks "Delete Kingdom of Dublin?" and lists nothing else
```

> **Decided by the dev, 2026-10-12**: deleting removes *"la territory et son tracé"*; it is always confirmed
> (*"il vaut mieux demander confirmation"*); it acts on the selected territory, the trash enabled only then.
> **The shared anchors staying is not a new rule** but `s00`'s first real constraint: a neighbour's border
> must never move because someone else was deleted — `removeTerritory` in `core` already keeps them, and
> what nothing holds any more leaves at save.
>
> **Mine, proposed with the plan**: [Cancel] holds the focus, so ‹enter› on a reflex deletes nothing; the
> ground is left unclaimed, and giving it to a neighbour is a gesture of its own, later.
>
> **What changed from the 2026-09-22 version**: it read *"appears in 1 year"* and offered to reassign the
> territory. The registry became **per year** on 2026-09-27 (P3), so a territory appears in exactly one, and
> the reassignment is set aside. The old *"used nowhere: removed with no further question"* is replaced:
> every deletion asks.

### Walked for real — 2026-10-12, in the dev's Chrome (×2), on the working year (France + Burgundy)

```gherkin
Scenario: delete a neighbour and take it back from the panel
  Given "Royaume de Bourgogne" shares its western border with "Royaume de France"
  When I select "Royaume de Bourgogne" in {Territories} and press the trash
  Then the dialogue asks "Delete Royaume de Bourgogne? Its 1 ring goes." and [Cancel] has the focus
  When I press [Delete]
  Then Burgundy is gone, France's outline has not moved
  And the result zone reads "deleted Royaume de Bourgogne — 1 ring · ctrl+Z brings it back"
  And the focus is on the {Territories} list, the trash disabled
  When I press ‹ctrl+z› with the focus still in {Territories}
  Then Burgundy comes back with its shared border, selected, and the trash is enabled again
  When I press ‹ctrl+shift+z›
  Then it is gone again

Scenario: ‹ctrl+z› in the panel takes back an outline in progress first
  Given two anchors of an outline are placed with the Pen, the outline still open
  When I click a row of {Territories} and press ‹ctrl+z›
  Then the outline's last anchor is taken back, and no step of the history is undone
```

> **Two surprises of the walk, both invisible to jsdom** — the dev's note: such bugs want Playwright
> end-to-end tests (`next.md`). (1) **The native `<dialog>` gives the focus back to the button that opened
> it** — the trash, disabled by the deletion, so the focus fell to the body. The hand-back to the list now
> runs in an effect after the design system's Modal has closed, and the test stand-in restores focus as
> the browser does. (2) **‹ctrl+z› was the canvas's alone**: from the panel, the promise *"ctrl+Z brings it
> back"* did nothing. The canvas controller now hears the history keys on the whole page — outside text
> fields and open dialogues — and runs **its own** gesture-aware undo, so an outline in progress is taken
> back before the history moves (the review's ARCH-101, which caught a first version calling the store).
> The second scenario is proven by a unit test, not walked: from the opening view the Pen is refused
> (`s17`).
>
> **The bar ignores the zoom**, unlike the tools (`s17`): creating or deleting a whole territory asks for no
> precision on the map, the dialogue says what goes, and undo brings it back. Mine, said to the dev the
> same night, his to overrule.

## A tribe — the rank that draws without a fill (built 2026-10-15, `220ae18`)

```gherkin
Scenario: rank a territory "tribe"
  Given "Obotrites" holds an outline and is ranked "duchy"
  When I open its form and choose the rank "tribe"
  Then its outline is no longer filled
  And it is stroked dashed, in its colour, at a border's width, under the borders layer's setting
  And no derived border touching it is drawn — its dashed outline is the line there
  When I click inside its outline with ⟨edit⟩
  Then it is selected, as a filled territory would be

Scenario: the rank list offers every rank the year uses
  When I open the "Rank" list of any territory
  Then it offers the usual ranks, "tribe" among them, then every other rank the year already uses, in alphabetical order
```

> **The dev, 2026-10-15**: *« quand une policy prend une couleur, c'est qu'elle atteint une certaine
> souveraineté »*, and *« la couleur de remplissage sera plutôt la couleur des traits en pointillés »*. The
> rank is read exactly: `tribe` (`core/editor/tribes.ts`). The rank list offering the year's own ranks is
> his too, 2026-10-16: *« qu'est-ce qui empêche les choses ? »*. **Claude's call, said to the dev the same
> evening**: a derived border touching a tribe is dropped, since two strokes along one stretch would read as
> two limits. The atlas draws tribes the same way since 2026-10-16 (`3ba62ee`). Not walked yet in the
> Cartographer, as the code itself records.

## Import

> **Superseded on 2026-11-06** (CARTO-186 archived): identities arrive with the borders — the Cliopatria import gives
> every territory its name and Wikidata QID (107 of 107 in 1100's registry). Kept as history; never built.

```gherkin
Scenario: import identities in bulk from OHM
  When I press [Import identities from OHM…] for year 1100
  Then the 52 relations alive that year are listed with name, rank, status and Wikidata id
  And those already in the registry are marked as such, matched on Wikidata id
  And I tick the ones to import
  And none of them brings geometry
```

## The territories' menu — built 2026-12-23 (CARTO-795)

> **The dev, 2026-12-23**: *« c'est un point très important, car les entités sont un thème en eux-mêmes. Je te laisse définir tout
> ce qui touche aux entités politiques pour en faire un menu »*. A third menu at the top, after Fichier and Édition. **Claude's
> calls, said to the dev**: « Importer des territoires… » left Fichier for it; the copies and the paste stay in Édition too; « Tout
> sélectionner », which takes points, stays in Édition alone. **Not walked yet.**

```gherkin
Scenario: everything done to a territory, in one menu
  Given a map is open and « Kingdom of France » is selected
  When I open Entités politiques in the top bar
  Then it reads « Nouveau territoire », « Importer des territoires… », a hairline, « Propriétés… », « Synchroniser avec le CMS… »,
    a hairline, « Copier le territoire ⌘C », « Copier la fiche ⇧⌘C », the paste ⌘V, a hairline, the four moves with their keys, a hairline,
    « Supprimer le territoire »
  And a move that would change nothing is greyed

Scenario: a command acts on the territory selected
  When I choose « Synchroniser avec le CMS… »
  Then « Synchronize territory » opens on Kingdom of France
  When I choose « Supprimer le territoire »
  Then the confirmation opens first, as from the trash

Scenario: nothing selected
  Then only « Nouveau territoire », « Importer des territoires… » and the paste of territories can act

Scenario: several territories chosen in the list
  Given three territories are chosen together
  Then « Copier » and « Supprimer les 3 territoires » can act, and what asks for one territory is greyed

Scenario: no map open, or the images being edited
  Then the whole menu is greyed

Scenario: the panel is folded
  Given {Territories} is folded on its head
  When I choose a command of the menu, or double-click a territory on the map
  Then its dialogue opens and shows (before 2026-12-23 it opened unseen inside the folded panel, and held the page)
```

## Import from the CMS — built 2026-12-16 (CARTO-736)

> **The dev, 2026-12-15**: the territories are contributed in the CMS as the cities are, but a map is drawn by hand —
> choose the ones the map takes in, when deciding, rather than recreate them one by one. **The dev, 2026-12-16**: *« la
> liste à cocher doit reproduire les chaînes de vassalité entre territoires »*. The chains are the CMS's links between
> titles, read at the map's year, ~~effective ones only~~ (`core/content/territorySuzerains`). **Claude's calls, said to the
> dev**: a territory the sources put under two suzerains is listed at the top, under neither, and marked; a territory the
> map has already — tied to it, else of the same Wikidata id, else of the same name — is ticked and greyed. **The dev,
> 2026-12-17**: nested boxes, a mixed state, everything ticked by default; the list kept to the map's year — a people
> with no city and no title enters by its own dates of existence.
>
> **The research's rules of a chain, since 2026-12-21** (REPO-765, the dev: the chain is the territories', the persons
> and the nature of a bond a bonus — « si on sait que le territoire est indépendant, il est indépendant »; it replaces
> « effective ones only »): a homage says a dependence; an effective subjection reinforces it, so when the year holds
> both the effective suzerain is kept; a territory a link of the year says answers to no one, or whose title is ticked
> « souverain » over the year, is at the top; a contested territory names its two suzerains. **Built 2026-12-21, not
> walked yet.** The « souverain » reaches the Cartographer with the next export (`links.json`'s titles carry its dates).

```gherkin
Scenario: a homage says the dependence
  Given the CMS holds one link of 1400, « comté de Pazin » to « duché d'Autriche », a homage
  When I open Importer des pays… on the map of 1400
  Then « comté de Pazin » is indented under « duché d'Autriche »

Scenario: the effective subjection reinforces
  Given the CMS holds, for 1400, « comté de Pazin » under « duché d'Autriche » by a homage and under « république de Venise » by an effective link
  When I open Importer des pays…
  Then « comté de Pazin » is indented under « république de Venise » alone

Scenario: an independent territory is independent
  Given the CMS holds, for 1300, a homage of « commune de Florence » to « Saint-Empire » and a link saying it answers to no one
  When I open Importer des pays… on the map of 1300
  Then « commune de Florence » is listed at the top, under no one
  And so it is when its title is ticked « souverain » over 1300, whatever its links

Scenario: a contested territory shows both readings
  Given the CMS holds two effective links of 1400 for « Hephtalites », to « royaume de France » and to « Gupta »
  When I open Importer des pays…
  Then « Hephtalites » is listed at the top, « deux suzerains selon les sources : royaume de France · Gupta »

Scenario: the territories of the CMS, as their chains
  Given the map of 1100 is open
  When I choose Entités politiques › Importer des pays…
  Then the CMS's territories present in 1100 are listed, each vassal indented under its suzerain at 1100, a box each
  And present means named by a city sheet of 1100 in its chain, or by a link of 1100, or dated around 1100 by its own dates
  And every box is ticked
  And one already in the map is ticked and greyed, « déjà dans la carte »
  And a search keeps the territories named, with their chains above and below

Scenario: the boxes nested, one mixed
  When I untick « comté de Toulouse »
  Then « royaume de France », its suzerain, shows the mixed state
  When I click « royaume de France »
  Then it and every vassal below it are ticked
  When I click it again
  Then it and every vassal below it are unticked

Scenario: a vassal enters with its chain
  Given « royaume de France » and « comté de Toulouse » are unticked
  When I tick « comté de Toulouse »
  Then « royaume de France », its suzerain, is ticked too

Scenario: the import, one step
  When I press [Importer]
  Then each ticked territory is a territory of the map — its name, its kind as its rank, its Wikidata id, its tie to the CMS
  And « comté de Toulouse » is the vassal of « royaume de France »
  And none has an outline: they wait to be drawn
  And the status bar says « Importé : 2 territoires, sans contour »
  And one ‹ctrl+Z› takes the import back whole

Scenario: never twice
  Given « Gupta » was imported
  When I open Importer des pays… again
  Then « Gupta » is ticked and greyed, and cannot be imported a second time

Scenario: a year whose CMS holds no link
  Given the map of 500 is open, and the CMS holds no link of vassalage for 500 (2026-12-16)
  When I open Importer des pays…
  Then the list is flat, and says so
```

**Declared gaps**: a territory with a title of the year but no city and no link of the year, and no dates of its own,
is not listed — the export gives a title no date. A name of the map that the paste refuses, or a chain too deep, is said in
the status bar (`importAnswer`).
