# 15 — Choosing the century

> [Index](s00-index.md) · **the interface over the map** (ATLAS-329, ATLAS-150), written 2026-11-02 for Claude Design.
> **Built 2026-11-28 (ATLAS-522), not walked yet** — structure and behaviour; the dressing is the dev's, who hands the
> code over and I lay it in (`packages/ui/src/components/CenturySelector/`, its hooks listed in
> `ui/styles/interface.css`). ~~**Not built** — the atlas shows one year, 1100.~~ The dev's words: _"I see it at the top — centred, or at the top left with a
> left-right button […] for now we would have only 20 centuries, 20 dates, in our first version, before taking on the
> decades."_ He liked the centuries as the label: _"first century, second century — since that is all we'll have at the
> start, it goes down better."_
>
> **Not a timeline.** A frieze along the bottom with several political layers — as GeaCron offers, the dev's reference — is
> a feature as large as the map itself (the dev: _"careful, calm down"_). This scenario is a simple selector, nothing more.
> **Since 2026-11-05 the frieze is decided, as a separate feature** (ATLAS-358, `../interface-scenarios.md`): this
> selector stays what it is.

## The selector

> **Built 2026-11-08 under the temporary year buttons (ATLAS-333)** — the maps ready around the one shown, the dev's
> video buffer: _"next, previous, a bit like a video player's buffer"_. A map that fails to be made ready is retried
> while the failure is the network's, and said in the console only when it is the file's — the reader learns of it on
> asking for that map. **Walked by the dev on the built site, same evening**: a first try showed 1200 a moment late
> (its names' layer built on showing, 152 ms) — laid ahead since; then _"nothing to say"_. Measured on the built site:
> a first visit to a prepared map, one frame of 43 ms (its buffers sent to the GPU); every return after, 8 ms.

```gherkin
Scenario: the century shown
  Given the atlas open on the map of 1100
  Then at the bottom of the screen, centred, a small piece reads « ‹  XIᵉ siècle  › », and under the name, small, « 1100 »

Scenario: the next and the previous century
  When I click the right arrow « › »
  Then the map of the next century comes in, and the label reads « XIIᵉ siècle »
  When I click the left arrow « ‹ »
  Then the previous one comes in

Scenario: the maps around the one shown are ready
  Given the atlas showing the map of 1100, left alone a moment
  When I go to the next map, 1200
  Then it comes in within a frame, its names a moment after
  And the map after it, then 1100 before it, are made ready in turn while I leave the map alone
  And no more than three maps are kept: the one shown, the one before, the one after

Scenario: the maps ready have their countries where I look (ATLAS-640)
  Given the atlas zoomed on a region of 1100, its countries wholly in
  When I leave the map alone a moment
  Then the maps ready fetch their countries' tiles where I look, the one after first, each once the one before is whole
  When I go to the next map
  Then its countries are in at once where I look, fine, never the coarse tier first
  And the tiles held never pass 255, about 255 MB on the graphics card: what a map ready takes is never a tile the map
    shown needs, nor one of a map nearer in time

Scenario: the list of the centuries
  When I click the century's name
  Then a list of the centuries, from the Iᵉʳ to the XIXᵉ, opens above it, in two columns read row by row
  And the century shown is marked, with its map's year; each other one with its year, or « à venir »
  And I choose one, and its map comes in
  And the list closes, the focus back on the century's name

Scenario: the century asked, while its map loads
  Given the map of 1100 shown and 1200 drawn
  When I click « › »
  Then the selector reads « XIIᵉ siècle » at once, and says it is busy until the map is in
  And if the map of 1200 fails, the selector reads « XIᵉ siècle » again

Scenario: three changes of date in a row, fast (ATLAS-641)
  Given the map of 1100 shown
  When I click « › » three times, fast
  Then the selector reads « XIVᵉ siècle », each arrow counting from the century asked
  And only the map of 1400 is prepared and laid; 1100 stays on screen until it is, never a hole
  And a map asked before and given up that fails is said in the console only

Scenario: back to the map on screen while another loads (ATLAS-641)
  Given the map of 1100 shown, and 1200 asked and loading
  When I click « ‹ »
  Then the loading of 1200 is given up, its bar closed, nothing drawn again
  And the selector reads « XIᵉ siècle »
```

> ~~Every arrow and every line refuses its press meanwhile — two changes of map never overlap.~~ **Replaced on
> 2026-12-17** (ATLAS-641, the dev: « plus jamais de barre, quoi qu'on fasse »): the newest asked wins
> (`ui/…/utils/chooseCentury`, `app/yearBridge`, `loading/stages/political.rebuildPolitical`).

> **Read from lot B, plates 6 and 23 (28/11, the dev: « il y a des infos de comportement à déduire de ses écrans »)**:
> the list in **two columns, row by row**, on the desk and the phone; the century shown dark, with its year; the others
> « à venir ». The phone's list names a century short, « XIᵉ » — both names are written, the dressing shows one. The
> plates list twenty, from the « Iᵉʳ s. av. J.-C. »; the dev's word of the same day stands: the 1st to the 19th.
>
> **Settled 2026-11-28 by the dev**: the list runs from the 1st to the 19th century, _« 1er au 19e pour l'instant »_ — not
> twenty. **The list opens above the name** (mine, 28/11): the selector sits at the bottom since the dev's layout of
> 24/11 (A-21), so below would leave the screen. **Two cases only the console hears** (mine, 28/11, the dev to confirm):
> a map whose century is outside the list cannot be reached, and two maps in one century list the later — the selector
> has one line a century. **The century named while a map loads is the one asked** (mine, 28/11): the reader sees at
> once where the arrow went.

> **The label is right to the year**: there is no year zero, so the 11th century runs from 1001 to 1100 — the map of 1100 is
> the **XIᵉ** siècle's, not the XIIᵉ's (`core/time/`, the historical date). Each century names its map's year under it, so
> the reader sees which year the century is shown at.

## A century with no map yet

```gherkin
Scenario: a century not drawn yet
  Given only the map of 1100 exists
  Then the arrows are greyed, and the list shows the other centuries greyed, « à venir »
  And clicking a greyed one does nothing
```

> Today that is every century but one — the selector is honest about it from the first day.

## Changing the map

```gherkin
Scenario: the view is kept across centuries
  Given the map at some place and zoom
  When I choose another century
  Then the camera stays where it is, and only the map changes under it
  And the progress shows while the new year loads (s01)
```

> ~~**The progress, built 2026-11-28, not walked** (the dev: « une barre comme celle de l'écran de chargement … en
> React »): the step running and the design system's `ProgressBar` with its percentage, in the bottom column over the
> selector, while the map is made (`ui/components/LoadingBar`); the startup keeps its own bar (ATLAS-394).~~
> **Replaced on 2026-11-29, on the dev's word** — it stood still (_« ça reste bloqué, et puis c'est tout »_), and he
> wants it in the middle, in a cartouche, saying what the startup's bar says:

```gherkin
Scenario: the loading bar, in a cartouche at the middle of the window
  Given the map of 1100 shown
  When I choose the XIIᵉ siècle
  Then a cartouche opens at the middle of the window, over the map
  And it reads, from top to bottom: the step running, the bar, the percentage — « 58 % »
  And it closes when the map is in, or has failed

Scenario: the bar says each step of the year's making
  Given a year the fills paint, not prepared ahead
  When its map is made
  Then the bar reads in turn « Chargement de l’année 1200… », « Calcul des chevauchements… »,
    « Découpe des territoires et de leurs bandes… », « Mesure des tribus… », « Tracé des frontières… »
  And it stands further at each step, never back
  And « Mesure des tribus… » is not said when the tribes were measured before the cut ended

Scenario: the navigation stays on while a map loads (ATLAS-641)
  When a map loads
  Then the two arrows and the century's name answer, the list opens, and a choice made in it is taken
```

> ~~The navigation is off while a map loads~~ (the dev, 2026-11-29: _« on va faire comme ça pour l'instant, on verra si
> c'est utile »_) — **replaced on 2026-12-17** by ATLAS-641.

> **Built 2026-11-29 (not committed yet, EHA-595 · ATLAS-522), tried in the suite, not walked by the dev.** His words:
> _« la barre de chargement, je la verrai bien au milieu, dans un cartouche … avec ce qui se passe au-dessus, le
> pourcentage, le progrès, toutes les infos qu'il faut »_; _« quand ça charge, les boutons de navigation, ils sont
> disablés … on va faire comme ça pour l'instant, on verra si c'est utile »_; not the design system's bar. **The
> cartouche is his to draw** — a plain frame until then (`ui/styles/interface.css`). **What this does not do**: the bar
> moves by steps, not continuously — a long step stays on its figure, its name shown; and the shares of the steps are
> estimated from 1200's costs, not measured (`loading/workerSteps`). The names are placed after the bar closes, as
> before.

> How the change shows — a fade from one map to the other, or the new one simply replacing the old: to the mock-up, with the
> reduced-motion setting respected.

## The keyboard and the screen reader

```gherkin
Scenario: from the keyboard and a screen reader
  Given the selector reached by ‹tab›
  Then the arrows are buttons named « Siècle précédent », « Siècle suivant »
  And the century's name opens the list; ‹↑› ‹↓› go a row up or down, ‹←› ‹→› a line, ‹home› and ‹end› to its ends;
    ‹enter› chooses, ‹escape› closes, ‹tab› closes and goes on
  And a screen reader hears « XIᵉ siècle, carte de 1100 », and a greyed century as « IIᵉ siècle, non disponible »
  And no key pressed in the list reaches the map: an arrow does not move the camera, ‹page up› does not zoom,
    ‹escape› does not leave the focus
  And the loading is heard on the press: « XIIᵉ siècle, chargement de la carte de 1200 » (review A11Y-001, 2026-11-30)
  And the change is heard once the map is drawn: « XIIᵉ siècle, carte de 1200 » — when it fails, the century still
    shown: « XIᵉ siècle, carte de 1100 »

Scenario: a press outside
  Given the list open
  When I press anywhere outside the selector
  Then the list closes
```

> ~~Where at the top — centred, or at the top left: [s99](s99-holes.md) A-21.~~ **Settled by the dev, 2026-11-24**: at the
> bottom, centred, in the bottom column, pushed up by the frieze (`../interface-integration.md`, § 2b).
