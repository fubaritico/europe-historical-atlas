---
name: cartographer-draw
description: Draw or retouch a map in the Cartographer through Chrome — a territory, a border, a vassal, an island, a coast, an enclave — measuring first with the skill's scripts (who holds each witness city, rivers, spikes, enclaves), deciding by the table of upstream decisions, then drawing with the Pen, the retrace tool and the white arrow, and proving the result in the file. Use whenever asked to draw or change something on a map, in French or English, with or without the word Cartographe.
when_to_use: « dessine », « dessine ceci dans le Cartographe », « dessine-moi la Navarre », « retouche », « retouche la frontière », « retouche ceci dans le Cartographe », « corrige la carte », « déplace la frontière », « fais passer la frontière entre … et … », « trace », « ajoute un pays / un vassal / une île », « enclave », « zone disputée », « ferme le contour », « mets cette ville du bon côté », « applique tes recherches à la carte », draw, retouch, trace, move a border, fix the map. For copying a plate of a historical atlas, /cartographer-draw-from-plate first, then this.
metadata:
  author: europe-map
  version: '2.0'
---

# Using the Cartographer, as an agent

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

The Cartographer (`packages/cartographer`) is the dev's 2D editor of the maps the atlas publishes. An agent uses it as
he does, **through Chrome** — never by writing `territories.json`, which would bypass the shared anchors. The outcome is a
map changed exactly where asked, **nothing else moved**, proved in the file.

**The loop: measure → decide → draw → measure again.** The measures are scripts, the decisions a table taken upstream,
the drawing a set of gestures. Velocity comes from the scripts (never re-write a measure by hand), precision from the
table (never re-decide what is decided).

| step | where |
| --- | --- |
| measure | `scripts/` below — run with `node`, Node 24 (`PATH=~/.nvm/versions/node/v24.24.0/bin:$PATH`), or with `tsx` where the script's usage says so (those that read `core`) |
| decide | [`references/decide.md`](references/decide.md) — the table: border move, enclave, disputed zone, river, straight line, spikes |
| draw | [`references/gestures.md`](references/gestures.md) — the Pen's roles, retracing, moving, giving a territory |
| record | [`references/journal.md`](references/journal.md) — local, never committed; a dated section per session |

## The first rule of a map — nothing of Cliopatria in Europe (the dev, 2026-12-07)

**A year's map is made from a blank map and a blank registry.** Every European nation is drawn and named from the base —
the countries the research contributed, their sheets, their territories, their ranks, their hierarchy — and **nothing of
Cliopatria enters, ever**: not its outlines, not its registry, not its names, not its Wikidata ids, not its suzerains
(« là où il y a du Cliopatria, tout est faux »). The nations of Asia and Africa may be taken from it as they are, at the
very end, to fill the land no research covers; the Rus' and the Horde are settled with him. Checked before the map is
written: no territory of Europe without its CMS territory. **A country drawn from the CMS carries the CMS's data, and nothing
else** (the dev, 2026-12-07: « ce sont les données du CMS, c'est tout ») — its name, its rank, its suzerain, its territory.

## Where a map comes from — the layers (the dev, 2026-11-09: *"c'est systématique"*)

One public **base layer** (Cliopatria before 1700, OpenHistoricalMap from 1700) imported and run through the passes
below; **verification layers** read against it (Shepherd, public domain, may be traced; other atlases, not free, help
derive the public map — read and compared, never traced); the **cities** settle where they disagree; every map used is
**mentioned**. The whole method: [`references/layers.md`](references/layers.md).

## Before anything

1. **One writer per map.** A map open in a tab saves itself two seconds after every gesture. Two tabs on one map
   overwrite each other: **draw in your own worktree, on your own server** (`pnpm -C <worktree>/packages/cartographer
   exec vite --port 5180 --strictPort`, after reading the page titles on the ports), or in the dev's server once he has
   closed his tab and said yes. Never reload or drive his tab; one tab of yours, closed at the end.
   **Whether his tab is closed is measured, never asked** (the dev, 2026-11-24: _"you have no way to know?"_): every
   open page keeps a live Vite connection to its server — `lsof -nP -iTCP:5174 -sTCP:ESTABLISHED` prints nothing when
   no page is open (the server alone shows as `LISTEN`). The Chrome extension cannot tell: it sees only its own tab
   group. Measure again just before the first gesture, and say the result in one line.
2. **Copy the map before touching it**: `cp -R years/<map> /Volumes/Acer/atlas-historien/workspaces/draw-from-plate/<year>/<map>.before-<who>-<date>`. It is the way
   back, and the `--against` of every measure.
3. **Drawing is facts, not tracings.** A plate in copyright is read, never traced (`/cartographer-draw-from-plate`). Every historical
   choice made without a source is said to the dev.

## The measures — `scripts/`

Each prints plain lines; `--help` gives its usage. `--map` is a folder of `years/` (`1100`) or a path to one — my copy of a map before drawing is on the archive disk
(`/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1100/1100.before-claude-…`).

| script | answers |
| --- | --- |
| `sides.mjs --map 1100 [--box=w,s,e,n] [--against <copy>] [--all]` | which territory holds each CMS city, against its sourced holder (`ok`, `wrong`, `absent`, `unsourced`); with `--against`, what changed |
| `simulate.mjs --map 1100 --plan plan.json` | which cities a planned zone moves, and whether each lands right — **before the first click** |
| `enclaves.mjs --map 1100 [--box=…]` | for each city still wrong: its nearest opposing witness, enclave (and its radius) or disputed zone |
| `rivers.mjs --map 1100 --territory <id>` | the runs of a territory's borders near one river, sampled every 5 km |
| `shape.mjs --map 1100 [--territory <id>] [--against <copy>] [--stiff]` | the spikes (at the anchors added) and the straight cuts |
| `registry.mjs --map 1100` | every territory with a Wikidata id and no dates — the « Use » forgotten in its form |
| `screen.mjs --a "x,y,<bar text>" --b "x,y,<bar text>" -- lon,lat …` | the pixel of each target, from two hovers |
| `lint.mjs --map 1100 [--territory <id>] [--box=…] [--stairs] [--drawn]` | what the import left: rings of three or four points, pixelated paths; with `--stairs`, the steps inside the paths that stay |
| `overlaps.mjs --map 1100 [--box=…] [--min-km2 0.1]` (`tsx`) | every zone two territories or more cover, largest first — each one erased and redrawn whole |
| `coasts.mjs --map 1100 [--territory <id>] [--refused] [--json out.json] [--sea] [--lobes islands.json]` (`tsx`) | every coast run planned: the junctions inland, the old anchors that leave, the area gained or lost |
| `islands.mjs --map 1100 [--owners-from <copy>] [--box=…] [--all] [--json out.json]` (`tsx`) | every island of the coast: its territory, and `done`, `redo` or `missing` |
| `lakes.mjs --map 1100 [--crossed] [--json out.json]` (`tsx`) | the lakes to carve, wholly in one territory; with `--crossed`, those two territories share |
| `offcoast.mjs --map 1100 [--min-km 5]` (`tsx`) | the coasts the shore pass left wrong: `short` before the shore (a defect); `out` over the sea is **wanted** since 2026-11-28 (coasts are never followed) |

The CMS base is read **read-only**, from the main checkout when the worktree has none. The tests, from the checkout's
root: `node --test ".claude/skills/cartographer-draw/scripts/lib/*.test.mjs"`. The commands only parse, call a measure
of `lib/` and print: a decision written in a command cannot be tested — put it in `lib/measures.mjs`. A measure that
disagrees with the screen is a defect of the measure: fix it with a test. No ESLint reads these `.mjs` (REPO-125's
gap); Prettier does when called with `--ignore-path /dev/null`.

## The order of work on a map (the dev, 2026-11-08)

1. **Clean** — an imported map first (`nettoyage`, in the glossary): **coasts never followed — the fill bites on the sea, 40 km at most, less where the band causes trouble** (the dev, 2026-11-28, « règle ultra importante »; `/cartographer-draw-from-plate`, « Coasts are never followed »), lakes carved, borders softened,
   crenellations and doubled points removed. Redrawing, not drawing: nothing historical changes, so nothing to source —
   but every city is re-tested after it (`sides.mjs --against`), since a softened border can cross one. **A messy path is
   erased and drawn again, never retouched point by point** (the dev, 2026-11-09 — `gestures.md`, « A messy path »).
   **In general passes over the whole map, never by zones or batches** (the dev, 2026-11-09: *"the pass must be truly
   general, then the redrawing gestures applied in series"*) — one kind of gesture at a time:
   1. **measure** the whole map (`lint.mjs`, `overlaps.mjs`, `shape.mjs`) → the measure plan, in the journal;
   2. **clean** the whole map **without redrawing** — leftovers, pixels, stairs, doubled points removed → the cleaning
      plan;
   3. **measure again** — the cleaning changed the map, so the redraw plan is built on what is left;
   4. **the redraw and drawing plan** for the whole map (`Plan, then draw`, below), applied **in series**, each gesture
      checked against the whole map. **A miss is set aside, never a stop** (the dev, 2026-11-09): seen before the
      gesture, the item is skipped; seen after, that one gesture is undone. The series ends with the items set aside,
      grouped by cause — each cause identified, understood, and fixed in the measure or the script; then only those
      items run again (`pilot.js`, `runSeries`).
   **The order of the passes on the shores** (the dev, 2026-11-09 — *"put as much as possible in the script: by hand
   you go very slowly"*):
   1. **islands, erased** — every island that is wrong (joined to a mainland, coarse, half drawn) is erased, and
      **remembered**: a ledger of the islands to redraw, written as they go (`references/journal.md`);
   2. **coasts** — the mainland's coasts retraced, no island in the way any more;
   3. **islands, redrawn** — one pass over the ledger, each island drawn on its coast loop;
   4. **lakes** — carved; a lake a border crosses is listed to the dev with its plan (`gestures.md`, « A lake a border
      crosses »), its gestures being the most complex to script.
   **Every pass follows the dev's itinerary of the coasts**, so nothing is forgotten (2026-11-09): from the north,
   round Scandinavia, then the Baltic; Denmark, the Low Countries, the French coast, Spain, Italy, Greece, the Black
   Sea, Turkey, the Levant, Egypt, Libya, the Maghreb, West Africa; then the Red Sea, the Indian Ocean, the Persian
   Gulf, the Caspian Sea.
2. **Retouch the borders by the sources** — the loop below, zone by zone; a zone is finished before the next.
3. **Add the territories** the sources attest and the map lacks — when the dev says they existed.

`shape.mjs` gathers what the cleaning needs (spikes, stiff cuts, doubled points); every new kind of fault met while
cleaning becomes a measure of `lib/measures.mjs` with its test — a crenellation detector is the next one to write.

## Plan, then draw

- `sides.mjs` with the cities shown on the map ({Cities}: « Show all the cities », « Show as points »).
- Read `decide.md`; write the plan of each zone as a polygon of anchor indices and free points; `simulate.mjs` it.
- **Before erasing many points, write the redraw plan** (the dev, 2026-11-09), in the journal: the paths to redraw; the
  territory of each; the joints where each path starts and ends; how each meets its neighbours (snapped on a border, on
  the coast then joined to the neighbour, an inland point…); every step in order. The report is read against it: what
  went wrong is where the drawing left the plan, and that is what improves the approach.
- Draw by `gestures.md`, reading the status bar before every click; after each gesture, the result zone.
- **Finish the zone**: `sides.mjs --against`, `shape.mjs --against`, `registry.mjs`; fix spikes and dates; list what is left with its decision
  row. Never propose the next map while the zone has wrong cities or stiff cuts left (the dev, 2026-11-08).

## After the session

- A dated section in `references/journal.md`; a gesture walked into its scenario (`files/plans/cartographer/scenarii/`),
  a surprise into `s99-holes.md`, a failing gesture into a ticket (`/jira`).
- A map retouched in a worktree comes back to `main` and is committed like code — publishing a year is not blocked
  (the dev, 2026-11-08); never commit its `*.before-*` or `*.autosave.*` copies (`known-issues/data.md`).
- **A report to the dev after every pass** (the dev, 2026-11-09): what the pass did, and what it showed could be
  improved — in the scripts, the gestures, the Cartographer. It is how the tool gets better from one map to the next
  (epic CARTO-400). It says too **what no script could measure** — what the eye had to judge is the next measure to
  write. **Then the dev looks** (2026-11-09): my server running on the map, he sees what the pass did, reads where it was
  set aside against my explanation, and we refine the algorithm together. The next round runs on the items set aside
  only — what is done is never done again.
