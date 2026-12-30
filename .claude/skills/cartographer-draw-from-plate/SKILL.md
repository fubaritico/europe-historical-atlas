---
name: cartographer-draw-from-plate
description: Draw territories in the Cartographer from a georeferenced plate of a historical atlas (traced only when its licence allows; a plate in copyright, Euratlas included, is read as a reference), one territory at a time, reusing neighbours' anchors, and check each against the plate before the next. Use when copying a map into the Cartographer, tracing a reference, the "general test" / répétition générale, drawing a duchy, a vassal or a kingdom from a plate, or when the dev pastes atlas screenshots to draw.
allowed-tools: Bash Read Write Edit
metadata:
  author: europe-map
  version: "1.0"
---

# Draw from a plate

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

Written after the general test of 2026-10-13 (Euratlas 1100 copied into the Cartographer, 16 territories). The
dev, watching me redraw Navarre three times: *"prends ton temps — tu vas à toute vitesse, du coup tu dois
recommencer"*. Then, on Barcelona drawn the slow way: *"quand tu prends ton temps, ça va mieux"*. **The
procedure below is the slow way. Do not skip a step to go faster: every skipped check cost a redraw.**

Read first: `/cartographer-draw` (how an agent uses the Cartographer — its journal, local, says how the Pen behaves under my hands) and
`files/plans/cartographer/scenarii/s99-holes.md` from `H-36` on (what the tool still gets wrong).


**From the largest to the smallest** (the dev, 2026-12-09): the order of work starts with **the territory of each
sovereign**, roughed out from the maps; then, inside it, the vassals rank by rank through the hierarchy; then the
cities, which place the inner borders and check the frame. Both ways count: the maps keep the cities from absurd
results (1400: votes of modern quarters drew Byzantium away, gave Venice to Treviso), and a city read in a work can
show that a map is wrong (1400: Johnston's band was the state after 1403). When the two disagree, investigate and
decide on the readings. In practice, `build_communes.py`'s vote of the cities works inside the sovereigns
already roughed out; a vote that would take a capital or a whole sovereign away is a disagreement to investigate.

**Always: look at the map produced, then set it against every map gathered** (the dev, 2026-12-09) — Commons and
the scanned PDFs, through `/Volumes/Acer/atlas-historien/cartes-sommaire.md`. Render ours in each map's frame
(`/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1400/_outils/rendu.py <map> <w,s,e,n> <out.png>`), Read both, and compare: the
same sovereigns, their capitals, their borders roughly in place. The aim is **coherence** — exactness when it can be
had. A difference stays only with a reading that explains it (1400: Selymbria Ottoman in 1399-1402, against Johnston's
post-1403 map); without one, it is an error to correct.
## The first rule of a map — nothing of Cliopatria in Europe (the dev, 2026-12-07)

**A year's map is made from a blank map and a blank registry.** Every European nation is drawn and named from the base —
the countries the research contributed, their sheets, their territories, their ranks, their hierarchy — and **nothing of
Cliopatria enters, ever**: not its outlines, not its registry, not its names, not its Wikidata ids, not its suzerains
(« là où il y a du Cliopatria, tout est faux »). The nations of Asia and Africa may be taken from it as they are, at the
very end, to fill the land no research covers; the Rus' and the Horde are settled with him. Checked before the map is
written: no territory of Europe without its CMS territory. **A country drawn from the CMS carries the CMS's data, and nothing
else** (the dev, 2026-12-07: « ce sont les données du CMS, c'est tout ») — its name, its rank, its suzerain, its territory.

## Coasts are never followed — the fill bites on the sea (the dev, 2026-11-28, « règle ultra importante »)

> _« Les côtes ne doivent pas être suivies. Le dessin de remplissage doit empiéter sur la mer. »_

Every territory with a coast takes **the sea next to it, 40 km wide**, each stretch going to the nearest coast (a Voronoi
diagram of points along every coast, its own against all other land and the ground already drawn); the atlas's land
mask cuts the coast at the render. An outline stopped at the shore is a defect. Done by script: `compose.py`
(`sea_km`, default 40) for one territory, `build_communes.py` (step 5b, `--sea-km`, default 40; step 5c fills the holes
the seam leaves between the land and its sea) for a whole country. Measured on the dev's 1100: its outlines run 15 to
19 km out to sea (median).

**40 km is a ceiling, not a rule** (the dev, same evening: _« 40 km, c'est vous qui avez décidé ça ; c'est pas obligé
d'être aussi loin, ça va peut-être vous apporter des problèmes ; n'hésitez pas à réduire cette marge lorsque vous en
avez besoin »_). Lower `sea_km` / `--sea-km` wherever the band causes trouble — a narrow strait or gulf where two
coasts' bands meet, an island swallowed, a sea limit that crosses another territory's coast — down to the 15–19 km of his
own 1100; say in the journal which margin was used where.

**And a sea limit he can retouch** (the dev, 2026-12-09: _« pas de trucs dégueulasses, pas de cafouillis, pas de
chiffonnade … quand on veut le retoucher, c'est super chiant »_): the line out at sea is simplified (a few points
a stretch, never a cascade of Voronoi crumbs), with no teeth, no slivers, no islet of one territory left in another's band.
Before he sees a map (the scripts of `/cartographer-clean-map`): `smooth_box.py` over the coasts touched, `check_shapes.py` = 0, every coastal land held
(`vides.py`), `remap_borders.py` if anything was renumbered.

## A whole country by script — `build_communes.py` (2026-11-28, the 1200 outside the Empire)

`/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1200/hre/_outils/build_communes.py <map> <ref> <countries> [--write]` gives each
unit of a grid to the territory its 1200 sheets name, a unit without a sheet to its neighbours', and writes each territory as
the union of its units. Learned the first evening, now its rules:

- **The grid must be finer than the sheets.** A grid too coarse for them is replaced by a finer one, never accepted: the
  Welsh counties of geoBoundaries gave Gwynedd 5 600 km² and the rest of Wales to England — the Welsh communities
  (DataMap Wales, OGL, 878) replace them. The grids on Acer, `outils/geodata/`: GISCO LAU (the EU and EFTA communes,
  default), the Domesday hundreds of 1086 for England (Brookes 2020, CC BY 4.0 — the territory moves little after),
  the Welsh communities, geoBoundaries ADM2 (each file's licence in `geoboundaries/sources.tsv`; ODbL and BY-SA ones to
  avoid before publishing) — `--units a.geojson,b.geojson` (each cut by the ones before), `--gb-skip <ISO3>`.
- **A unit far from every sheet stays undrawn** (`--reach-km`, 150): the propagation gave Lapland and Finland to Norway.
  The list goes to the research (`beyond-reach-*.tsv` beside the map).
- **The zone of blur takes Cliopatria's outlines** (the dev, 2026-11-28: the north of Scandinavia, the Baltic, the Rus',
  the steppe and Central Asia — Byzantium is NOT one): `from_reference.py <map> <ref> <box> --only <ids> --write`, the
  smallest first, each carved by the ground drawn and the outlines before it.
- **Missing vassals declared first** (`declare_missing.py`), then the country redrawn, so they get their units.
- **A script being run is never edited**: a chain (`chaine.sh`) changed mid-run is stopped and started again.
- **Missing sovereigns declared before a region is drawn**: `untied.py <map> <box>` lists the holders no territory carries,
  `declare_untied.py <map> <box> --write` declares them (suzerain from the base's links, else sovereign). Undeclared,
  their units go to a neighbour (the Ayyubids missing: Jerusalem over Syria).
- **One surface per territory after every run**: a territory drawn by two runs has rings that touch without sharing their
  points, and the atlas cannot build its shape (« imperial-flanders could not be computed »). `consolidate.py <map>
  --only <ids touched> --write` rebuilds it as one union minus its true holes; GEOS (`check_shapes.py`) is laxer than
  the atlas's JSTS — the atlas's console is the proof.
- **Merging into the map the atlas reads**: its copy on Acer first, its md5 checked unchanged since my last write, then
  the file copied whole; said at once to the other session and in the journal.
- **Clean the detail before the chain: `/cartographer-clean-map`** (2026-11-29) — a map drawn by several runs leaves gaps, overlaps
  and borders laid twice a few metres apart (3 361 gaps in the Empire of 1200); one command makes it one partition.
- **Never the full detail into the atlas's map** (2026-11-28: everything merged into `years/1200` — 328 territories,
  318 868 points, 19.6 MB against 2.8 — the atlas took 2 min to load and zoomed at 5 frames a second, and the dev's
  CARTO-588 rule was broken: a vassal enters the atlas only when its box is ticked). The detail lives in
  `years/1200-dessin`; the atlas's map gets what the dev decides, its weight measured before and after the write.
  The atlas's map is made by script from the detail: `simplify_topo.py <map> --ratio 0.5 --write` (fewer points on
  the shared anchors, so no gap between neighbours; the chains near a crossing protected round after round until no
  shape fails), then `fold.py` (CARTO-588: sovereigns and N-1 shown, N-2 only under a king, the rest folded into its
  first suzerain shown) + `consolidate.py` on the receivers + `prune.py`. **Every write gated on `check_shapes.py` = 0**
  — a write sent before its check's answer put 25 broken shapes in the atlas's map for 8 seconds (2026-11-28).
- **Every grid under an attribution licence gets its mention before publishing** (Brookes 2020 CC BY 4.0, DataMap Wales
  OGL, GISCO © EuroGeographics, geoBoundaries per `sources.tsv`, Cliopatria CC BY 4.0) — `/research-create-data-mention` on the
  year's provenance ticket; the drawing session names the grids that entered the map at each merge.

## The whole of Europe on ONE plate — the way to draw all the sovereigns of a year at once (the dev, 2026-12-10)

Not country by country: **one whole-Europe plate** (1400: Poole 1902, plate 7) is calibrated, reprojected into the Cartographer's Web Mercator,
and each state is taken from it (a printed outline, a tint) or drawn from a real map of its country, then assembled into ONE plan, with the dev
shown a picture at every step. The chain, its commands, its measures and what is still open: **`files/plans/historian/europe-sur-une-planche.md`**.
Scripts (each with its `.test.py`): `caler_conique`, `reprojeter_planche`, `extraire_contour`, `classer_teintes`, `france_propre`, `zones_km`,
`assembler_plan`, `rendre_plan --line`. The older chain for one region (`projeter.py`, Iberia) stays; `caler_grille.py` is for plates with a clean grid.

## The surface method — the way to draw since 2026-11-27 (the Empire of 1200, CARTO-580)

> The dev, 27/11: _"extreme precision — no potatoes, no triangles"_, then _"precision, and speed: proceed as a machine,
> as a program"_. A plate at 1:9 M is ~3 km a pixel: it says **which** territories exist, never **where** their limit
> runs. The limit comes from open data that keeps old limits; the belonging from the CMS's sheets. 33 territories drawn
> the first evening (Holstein to Thuringia), the Empire's alerts from 1 966 to 1 290.

### The order of work — the dev's, 2026-11-27, compulsory

> _"Not just taking up my order: you build it into the way you must draw."_ The surface method below is HOW a territory is
> drawn; this is in WHICH ORDER, and what each laying must also do.

1. **The base is Cliopatria's map** of the year — its sovereigns, their lines, their Wikidata: a first draft, its
   political reading not binding (the dev, 27/11).
2. **Hierarchical rank N-1 first: every direct vassal of each sovereign**, whatever its rank — duchy, march, county, bishopric,
   abbey, free town. The list is the base's, never my memory: the vassal links of 1200 (`direct_vassals.py`, the page
   `<year>/toutes-zones/resultats/vassaux-directs.md`; for the Empire, the vassals of the kingdom of Germany — 104 in
   1200). **Then N-2** (a county held of a duke: La Marck of Cologne, Leuchtenberg, Upper Lusatia…), each laid inside
   its N-1, never before it. **Careful with empires** (the dev, 27/11): the Empire has **kingdoms between it and its
   princes** — Germany, Italy, Burgundy-Arles, Bohemia — more an organisation of the territory than a holder's bond (the
   evidence system's « territory it depends on », not « the bond »). Read the base's chain before counting a tier, and
   accept the progressive fragmentation of the Empire as it is.
3. **Every laying also corrects the border between sovereign states** where the vassal reaches it: a vassal at its
   sovereign's edge carries that edge to its own limit, and the neighbouring sovereign's line moves with it — no
   Cliopatria straight line is left where a vassal has been laid (Prignitz inside Cliopatria's Denmark, 1200).
4. **Precision by zone**: **Western Europe exact** (commune limits, no geometric line); **Central Europe as exact as
   the data allows**; the farther from Europe, the more Cliopatria's lines are acceptable — _"sometimes we will have no
   choice, and it won't matter much; in some parts it matters a lot."_
5. **A vassal with too few sheets for the vote starts from the dev's previous map, never waits** (the dev, 27/11:
   _"if you understood it, make it intelligible in the skill"_). Its outline on his map of the year before (his 1100
   for 1200: Bavaria, Swabia, the two Lotharingias, Carinthia…), **minus what has split off since** and is already laid
   (Bavaria of 1200 = his Bavaria of 1100 without Austria and Styria), cut by the suzerain's domain with `compose.py`
   (`{"rings": <file>}`), checked against the public-domain plate of the period (Shepherd 1911, pl. 72, the Empire under
   the Hohenstaufen). The research of its places is launched at the same time and **corrects the outline afterwards,
   without blocking it** — the vote takes over once the sheets are there. Never district patches (Brandenburg of 1200:
   6 sheets, three islands).
6. **The same retracing for France and Spain** after the Empire (the dev, 27/11) — every sovereign of Western Europe.
7. **No holes: a duchy is laid as a frame** (the dev, 28/11: _"on the map we cannot have holes"_) — the region of the
   two plates (Shepherd pl. 72; Beidler 2019 p. 61, a reference), its lands with no lord read held by the frame
   (`accept_all`); the king's towns cut out as enclaves of the Empire; **a prince inside a frame keeps the suzerain the
   base gives it** (Trier under the Empire, never under Lorraine — my call, the dev having left it to me, 28/11), laid
   with `over` so it is carved out of the frame. A vassal is hidden in the atlas by its depth alone, never undrawn
   (CARTO-588).

1. **The data** (once, on the archive disk, `outils/geodata/`, each with its licence in `geodata.py`): BKG DLM250
   (named rivers, Germany) and VG250 (communes), GISCO NUTS 3 (districts, Europe), HydroRIVERS (steps of 500 m —
   outside Germany only). `compose.py` keeps two pickles in `outils/geodata/cache/` (delete one to rebuild it).
2. **A spec per territory** (`compose.py`, its header): the territory's registry fields (ids from the CMS's territory and
   Wikidata — `band-specs.py` in `workspaces/draw-from-plate/1200/hre/` writes a whole band of them), **`{"vote": [NUTS districts]}`** —
   each commune goes to the holder most of its sheets name; a commune with no sheet follows its neighbours; a commune
   with only sheets naming no prince stays out — and `within` the suzerain. Add or remove districts and communes by hand
   only where the vote cannot know (Hadeln, saxon, left out of Bremen).
3. **`compose.py <spec> [--emit]`** cuts by the suzerain's own domain (minus its vassals, minus foreign territories, plus the
   territory's own present surface when it is redrawn), **takes its sea** (the suzerain's sea nearest its coast, 40 km,
   teeth under 1.5 km cut), drops points doubling an anchor, checks every 1200 sheet of the box, draws `plan.png`, and
   with `--emit` writes `ops.json`. **It refuses** while a sheet naming no prince falls inside — research it, or
   `accept` it with why, or `accept_in` the list of a backfill researching it (CARTO-585).
4. **A band in one go**: `after` lists the plans composed before (taken out of the domain), so a whole band is composed
   by one shell loop, smallest territories first, then laid by one call in the page.
5. **Lay it** (`serve.py <folder> --port 87xx`, then in the page `await import('http://127.0.0.1:87xx/<f>/page-ops.js')`,
   `await ops.load()`, `await ops.run(0, n)`): `ring` is **`placeRing`** (CARTO-584, the coder's: one history step, an
   anchor within 1 m reused, no snap, the Pen's closing — a vassal carved); `replace` is `replaceRun`; `pen` is the old
   click-by-click. A territory redrawn: `pilot.removeRings` its rings, then `placeRing` the new ones.
6. **Measure, before and after, always the same export**: `pnpm cities:alerts --map 1200 --box=…` from `main` (before)
   and from the drawing tree (after), `overlaps.mjs`, `shape.mjs` (its « spikes » are the corners of commune limits).

**What it costs**: ~4 s to compose a territory, under 1 s to lay it; the time is in choosing the districts.

**Closing the Empire, night of 28/11** — the tools are on the archive disk, `workspaces/draw-from-plate/1200/hre/_outils/` (`status.py`
the Empire's own ground left, `undrawn.py` the base's vassals not drawn, `hole.py` / `hole_lau.py` a piece of ground as
a ring, `mkspec.py` + `go.sh` a spec composed on the saved map, `move.py` ground from one territory to another, `fill.py` a
hole under no territory, `slivers.py` and `bands.py` the lanières to their largest neighbour, `gaps.py` the holes and bands
of a box). What the night taught:

- **`placeRing` carves the territory's suzerain and every co-vassal of it**: a direct vassal of the Empire laid with
  `suzerain: holy-roman-empire` carves the Empire and the frames (Bavaria, Frisia) at once. A territory whose suzerain is
  not the ground's owner (an N-2 on the Empire's own ground, a sovereign taking ground across a border) is laid with
  its suzerain set for one gesture to the owner, then set back — otherwise nothing is carved and the owner's ring
  lies under it.
- **Ground moved between two territories** that are not lord and vassal (Bresse from France to Arles): the piece laid as
  a ring of the giver (even-odd: a hole in it) and as a ring of the taker. Never `unring` a ring that holds holes (the
  Empire's, France's): its carved vassals would be lost.
- **A carve can fail on two anchors a few nanometres apart** (« Unable to complete output ring », Utrecht at the
  Emsland): the ring is placed but carves nothing — read `refusal` on every `ring`, remove that ring, lay it under the
  frame instead.
- **A piece of the Empire's own ground can be a royal enclave**: check the enclave list before giving a piece away
  (Duisburg and Kaiserswerth went to Berg, then came back).

**The traps met on 27/11** — each one cost a run:

- **zsh splits no variable into words**: `set -- ${=e}`, never `set -- $e` (a loop of NUTS pairs ran on one argument).
- **Wikidata answers 403 to Python without a `User-Agent`** header.
- **The page's anchor indices are not the file's**: the save renumbers. Find an anchor by its exact position.
- **Two positions within 1 m of one anchor**: `placeRing` refuses (rightly, nothing written) — `compose.py` drops them.
- **A modern commune can hold two lords' places** (Unna, Ense, Hamm…): the vote gives it to the majority; the minority
  stays a witness on the wrong side, said in the report, never forced.
- **A territory redrawn must get back its own surface** in the domain (the carve took it out of the lord's): fixed in
  `compose.py`.
- **An allegiance or a witness is not a holder** (`/research-enter-in-cms`): 447 sheets of 1200 held « by the king » on one
  witness line drew Wistedt into Bremen — the refusal of step 3 exists for that.

## Licence — before anything

A plate is one of the **verification layers** of a year — the whole method, base layer first: `/cartographer-draw`,
`.claude/skills/cartographer-draw/references/layers.md`.


**Every plate is a source of the year, and goes through `/research-create-data-mention` before the first stroke**: its licence
decides whether it is a **calque** (traced: a public-domain or free plate, Shepherd 1911 for one) or a **référence**
(read for the facts, the geometry drawn by us on the public-domain backdrop). Euratlas, the Duby atlas and every atlas
in copyright are **références, never calques** (memory `euratlas-data-and-licensing`). So a plate in copyright is
not traced here: it is read, and the territory drawn by hand. `years/1100/` is tracked and published — check
`git status` before any commit after a drawing session.

## Setup (once per session)

```bash
# the historian's tools live on the archive disk, never on the Mac (/research-find-sources, « The archive »)
O=/Volumes/Acer/atlas-historien/outils; python3 -m pip install -q --target $O/python numpy scipy scikit-image shapely
K=.claude/skills/cartographer-draw-from-plate/scripts   # every script below is run with $O/py <script> (pillow is there already)
```

- **Plates**: `files/resources/euratlas/plates/plates.json` (gitignored), one entry per screenshot — image,
  meridians' x, parallels as `[y, lat]`. A new screenshot: `grid.py <image>` prints the graticule lines;
  read the labels on the image, add the entry. Shape: `assets/plates.example.json`.
- **The page**: the dev's own Cartographer (`pnpm dev:cartographer`) — find it by its page title
  (`/cartographer-draw`), the port moves; never start a second one. Wait
  for the backdrop. Inject the helpers in one line with the browser's JavaScript tool — Vite serves the file:
  `(0,eval)(await (await fetch('/@fs/<repo>/.claude/skills/cartographer-draw-from-plate/scripts/page-helpers.js')).text());
  await __d.calib()`. Re-inject after any reload (Vite reloads the page when the Cartographer's code changes).

## The procedure — one territory, all six steps, then the next

> **Steps 2–3 (`plan.py`, colour seeds, `auto`/`autoC`) take geometry from the plate: only for a calque.** For a
> **référence** — a plate in copyright, Euratlas included — the plate is read for facts and the outline is drawn by
> hand on the public-domain backdrop.

1. **Read the plate.** `ruler.py <image> x0 y0 x1 y1 <scale> out.png` enlarges the area with a pixel grid.
   Identify the territory's colour (`px.py`), its neighbours already drawn, its coast, and anything odd: an
   enclave, a county inside it, a label sitting on a border.
2. **Plan, and look at the plan.** `plan.py '<spec>' ops.json preview.png` extracts the outline by colour and
   sequences the gestures: `free` points, `coast` clicks, `shared` runs (a neighbour's ring), `close`. **Open
   the preview** — shared runs are drawn in full. Spec: `{"name","id","img","seeds":[[x,y,tol],…],"dp":1.5,
   "close":4,"share":5,"smooth":5}`; `id` is excluded from the neighbours (pass the territory's id when
   redrawing it). Then `check` what the plan says against the enlarged plate.
3. **When the plan is wrong, compose the steps by hand** — it is often faster than tuning the spec. Read
   points on the grid image (enlarged px → plate px → lon/lat with `plates.plate(key)`), and take
   neighbours' anchors with `anchors.py <territory> lon,lat [lon,lat]`. Barcelona, Cerdanya and Besalú were
   all drawn this way.
4. **Draw.** Create the territory (`__d.newTerritory(name)`), then each step with `__d.hoverAt` + `__d.click` and
   **read the status sentence of every step**, in the page's language — fr: « Départ d’une ancre partagée » (an
   anchor will be reused), « Suit … » (a water snap), « Fermeture du contour », « Dessin dans … » (a free point);
   en: `Branching from a shared anchor`, `Following the <water>`, `Closing the outline`, `Drawing in`. **The helpers
   match the English sentences and labels** (« New territory », « OK »): run them in a page set to English, or update
   their patterns. A step whose
   sentence is not the one expected is a defect to fix now, not later. ‹ctrl+S› at the end (`__d.save()`).
5. **Check against the plate.** `check.py <id>` — shared anchors and overlap with each territory: a neighbour
   drawn beside instead of on shows `shared=0`. `overlay.py <plate> x0,y0,x1,y1 out.png id,id,…` — the saved
   rings over the plate, enlarged. **Look at it.** Fix before going on.
6. **Dress it in the dialog.** Double-click its row in `{Territories}` → *Edit territory*: Rank, Suzerain (a vassal),
   Colour (type the hex in the field). The Design-system lists are clicked with the mouse (their options are
   not reachable from a script). ‹ctrl+S›. Show the dev, then the next territory.

Order: draw a territory's **neighbours first**, so its borders are reuses, not new lines. A vassal inside its
lord is drawn after the lord.

## Gotchas — each one cost a redraw on 2026-10-13

- **A colour mask leaks through rivers and text.** Light blue rivers and dark labels cross every realm: a seed
  on them floods the map. Seed only on flat colour (`px.py` first), keep `tol` ≤ 30, never seed a light blue
  region. A plan whose preview is a frame around the map is a leak.
- **A shared run can overshoot** past where the territory leaves the neighbour (Barcelona over Cerdanya's crest):
  read the preview's red runs end to end; cut by hand at the junction.
- **Two rings holding both clicked anchors** — the Pen follows one without saying which (`H-43`). Aim first at
  an anchor only the wanted ring holds.
- **A river-sourced anchor is taken by the river click** (`anchorOverWater`): hovering it says *Following the
  <river>*, and that is right — the anchor is reused. A border-follow from it needs the next anchor clicked
  one by one.
- **Closing fires early**: the last free point near the first anchor triggers *Closing the outline*. Drop the
  last point when it is within ~8 px of the start; and to follow a neighbour's ring back to the start, click
  the anchor **before** the first one, then the first.
- **After a close, a click starts a new outline.** `Escape` clears it.
- **Recreating a territory loses its rank, suzerain and colour** — redo step 6.
- **The Pyrenees crest drawn from one plate is ~5 km off another** — plates differ by a few km; measure,
  don't chase it.

## What exists already (update at the end of a drawing session)

**The Euratlas 1100 test drawing** (night of 2026-10-14, 137 territories) is out of the site, kept only in the git history
(`rules/known-issues/data.md`) — Euratlas is a reference, never traced into a published year. **`years/1100/` is his 1100
rebuilt from Cliopatria** (06/11, `b02ce87`), edited by him: `git status` before touching it. The night's defects, each
with the tool it asks for: `files/plans/cartographer/general-test-night.md`, and
`files/plans/cartographer/scenarii/s99-holes.md` from H-36 on.

## Checking tools, and the France and Europe of 1400

- `scripts/preview.py <w,s,e,n> <out.png>` — one picture of a zone before any click: the year's territories, the rivers,
  the district limits, a plan's lines and the witness cities, so the plan is judged on screen first (its docstring
  gives every option).
- `scripts/coastaudit.py` — the coastal land no territory claims, right beside a drawn territory and the sea: a coast not
  followed (« Coasts are never followed », above).
- `scripts/planches_candidates.py <year>` — the plates of the register of maps that could draw a year, zone by zone, on
  one page the dev looks at.
- `scripts/classer_teintes.py <plate> <cone.json> <out.json> --seed=<lon,lat> --country <ISO>` — the area of one tint on a
  calibrated plate, for a state the plate shows by a flat colour alone.
- `scripts/cote_france.py <calage.json> <out dir>` — the coasts of France as Poole 1902, plate 56, prints them, line by
  line, and where the ink is missing.
- `scripts/france_propre.py <spec.json>` — a state drawn from a real map of its country, its enclaves carved out, the sea
  shared by the nearest shore.
- `scripts/zones_km.py <spec.json> <out dir>` — small zones in kilometres (a band along a line, a disc round a place) as
  rings, for what a plate cannot show at its scale (the English Guyenne of 1400, the Pale of Calais).
- `scripts/jonction_europe.py <spec.json>` — states added to the Europe plan and every border joined in one pass: the
  preferred state keeps its line, the other adapts.

Each takes `outils/py` and gives its options in its docstring.

## Tools added on the night of 2026-10-14

- `scripts/night-helpers-ext.js` — inject after `page-helpers.js`. A hidden tab gets no
  `requestAnimationFrame` and timers throttled to one a minute: the file ticks on a `MessageChannel`. Adds `ring`
  (steps by kind, closed by searching for *Closing*), `island`, `islandAt`, `coastRun` (adaptive: bisects a coast
  click that inserted nothing — **never across land between two far coast points**, it took lakes once), `river`,
  `auto`/`autoC` (play a `plan.py` plan from `files/resources/euratlas/ops/`).
- A long script outlives the browser tool's 45 s: start it as `(async()=>{…; window.__f=log})()` and poll.
- **‹ctrl+z› ×N is the way back** from a script that went wrong — the history held the night.
- `files/resources/euratlas/euratlas-1100-entities.json` — the 138 entities of Euratlas 1100 with title, rank and
  `dependsOn` (private reference). **Euratlas's entity pages swap the empires' names** against the plates.
