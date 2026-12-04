# The map in tiles — a year's detail loaded where the camera is — ATLAS-635

> The dev, 2026-12-04: organise the loading and the unloading of what is out of frame, _« comme dans Google, en
> tuiles »_, so that a year keeps its detailed drawing (many points) without the atlas paying for all of Europe at
> once. He did not know whether it is possible. **It is; this plan says how, what it costs, and what must be measured
> before each step is kept.** Nothing here is built. Status and progress: the board (ATLAS-635).

## What is true today (read in the code, 2026-12-04)

- **A year is one whole document, end to end.** Three JSON files fetched and parsed whole (`core/data/yearSource`),
  settled whole in the worker (`core/pipeline/settleYear`), cut whole on the relief's grid (`fillTriangles`), laid as
  **one mesh** for the fills, one for the tribes, one for the hatches, one line object per stroke and per homage level
  for the borders, and kept or dropped whole (`scene/layers/yearShelf`, the window of three maps). Nothing in `scene/`
  is chunked; three's per-object frustum culling has nothing to cull.
- **Two drawings exist for 1200 and 1300**: the historian's detailed one (`years/1300-dessin`: 397,693 anchors, a
  36 MB `polities.json`, **not tracked by git**) and the atlas's (`years/1300`: 30,874 anchors, 1.6 MB), made from it
  by `simplify_topo.py` — Douglas-Peucker per chain between junctions, shared anchors kept — which lives on the
  historian's disk, outside the repository.
- **The fills are cut on the relief's grid** (1280 × 1163 cells of ~7.6 km): an interior cell emits the relief's own
  two triangles, a boundary cell is split by every edge crossing it; the border lines are split at the same grid
  lines (`gridDrape.splitAtGrid`). **So a cut along grid lines already exists everywhere** — the fact the tiles
  stand on.
- **What a dense map costs is derived geometry and compute, not its source**: 398 k anchors are ~3 MB as binary, but
  cut whole they would be several million triangles, and `fillTriangles` slows sharply when a cell holds many edges
  (`known-issues/atlas.md`); the bands and the overlaps grow with the points (ATLAS-598: 33 s and 18 s on 168 k).
- **The screen, computed from the camera's settings** (35° of field, distance 6 → 1, the sheet 12 units wide ≈ 811 km
  a unit at 45° N), to verify in the app: on a 2,212-pixel-wide screen one pixel is **~2.3 km fully out, ~1.5 km at
  zoom 0.45, ~1.1 km at 0.65, ~0.4 km at the closest**. The detail stops are 0, 0.45, 0.65, 0.8
  (`scene/detail/detailLevels`).

## The challenge first — is the detail seen at all? (step 0, a gate)

Tiles are worth their price only if the detailed drawing **shows** close up. At the closest zoom a pixel is ~0.4 km:
a simplification that moves a border by 2 km moves it by 5 pixels — a border crossing a river's bends, a town on the
wrong side. Whether today's 30 k-anchor maps are that far from their drawing is **not known**: the historian is
measuring it (points, MB, distance to the detail in km, towns on the wrong side, per simplification mode — his comment
of 2026-12-04 on ATLAS-598).

**Gate**: his table, plus two stills of one region at the closest zoom, one from each drawing, shown to the dev. If
he cannot tell them apart, **the ticket ends there** with a cheaper remedy — a tolerance in kilometres for the
simplifier, checked at each bake — and no tile is built. If he can, the tolerance each level needs is read from the
same table.

## The design, if the gate passes

**A year becomes a pyramid of levels; a level is a set of tiles on the relief's grid.**

| | level 0 — the overview | level 1 — the detail |
| --- | --- | --- |
| drawing | simplified so that its distance to the detail is **under a pixel at the zoom where level 1 takes over** (~1 km at 0.65) | the historian's drawing, untouched |
| shown | from fully out to the take-over stop | from the take-over stop to the closest |
| loaded | whole, with the year, as today (one small file) | **by tile, around the camera**; dropped when far |
| the year's facts — who borders whom, homage levels, colours, names, cities | computed once, as today | **reused from level 0**: the simplifier keeps the junctions, so the two levels have the same polities, neighbours and pairs |

1. **One tile grid, aligned on the relief's cells** (`core/geo/tileGrid`, pure): a tile is N × N cells (N to
   measure; 64 cells ≈ 490 km gives ~380 tiles, ~15 in frame at the closest zoom). Fills and lines are already cut
   on cell lines, so **a tile border is a line both sides already share — no seam by construction**, and a tile of
   level 1 replaces a tile of level 0 exactly.
2. **Level 0 itself is laid in tiles** — the same buffers as today, sorted by tile, one object per tile. All
   loaded with the year; three culls what is out of frame, and a tile can be hidden when its detail is shown. This
   is `performance.md`'s R6 for the fills and the lines, and a gain of its own (C4: the whole geometry drawn at
   every frame whatever the framing).
3. **Level 1 tiles come through a port**, `TileSource.load(year, level, tile) → tile arrays` (the fills' positions,
   tints per level, band distances, indices; the lines' segments per pair) — two implementations behind it, chosen
   by measure, not by taste:
   - **computed on demand** in the worker from one compact file of the detailed drawing (its chains between
     junctions, ~3 MB, fetched the first time the reader passes the take-over stop): nothing more on the server,
     no build time, but CPU on the reader's machine at each new tile;
   - **baked at the build**, one small file per tile: no CPU, but build time, hundreds of files a year, and the
     detailed drawing needed where the site is built.
   The project's own lesson (`year-switch-speed.md`, 2026-11-08) is that baked fills were _as long to download as
   to compute_; that was for a whole year, so it is measured again per tile before choosing.
4. **Everything a tile needs is local.** The cut reads the edges inside the tile. A band is 12 km wide, so its
   distances read only the edges within 12 km of the tile — the 33 s of ATLAS-598 came from measuring every vertex
   against the whole year. Tints are a lookup by polity. The hatch stripes are anchored on the ground
   (`data/hatchStripes`), so they join across tiles by themselves.
5. **The tile manager** (pure logic in `core`, wiring in the atlas): from the camera's ground footprint
   (`MapControls.getFootprint`) and the detail stop, the tiles wanted — the frame plus a ring around it, more in
   the direction of travel; hysteresis so a tile at the edge does not flicker; **a budget counted in tiles**, the
   farthest dropped first (WebGL does not tell free memory — the reasoning of the window of three maps). A tile is
   laid between the reader's gestures (`app/quietTime`), the newest request wins (`core/utils/latestOnly`), its
   buffers disposed when dropped.
6. **Never a hole, never a jump**: level 0 stays under a detail tile until that tile is laid, then is hidden —
   and because level 0 is within a pixel of level 1 at the take-over stop, the swap moves nothing the eye can see.
   A flight (`focusOn`) asks for its destination's tiles when it starts.
7. **A change of year** drops the detail tiles; the shelf and the window of three keep level 0 only, as today.

**Left whole on purpose**: the names (placed per polity over the whole map, one small baked file), the cities and
the events (a few hundred points), the relief (stable, its own tiles are R6's other half and would reuse this
grid — another ticket), the Cartographer (it edits the detailed drawing and shows it whole; the atlas showing a
simplified map from afar is a difference declared in the parity table).

## Steps — each one measured before and after, each one shippable alone

| # | what | proves | measured by |
| --- | --- | --- | --- |
| **0** | the gate above | the detail is seen close up, and the tolerance each level needs | the historian's table; two stills judged by the dev |
| **1** | `tileGrid` in core; level 0's fills and lines laid by tile, culled by three — **no change of data or format** | no seam at a tile border; the frame's cost close up | GPU ms and draw calls at zoom 0.65 and 1 before/after (the probe of `performance.md`); a still of a border across a tile line |
| **2** | the detailed drawing as one compact file of chains; `TileSource` and its computed implementation; **one tile** of level 1 cut in the worker | a tile is local and cheap | ms per tile in the worker, bytes of the file, bytes a baked tile would weigh — **then computed or baked is chosen** |
| **3** | the tile manager: wanted tiles, the swap with level 0, the budget, the unloading | the reader crosses Europe at the closest zoom with no hole and a flat memory | the page's heap and the GPU buffers over a long pan; tiles in the network panel |
| **4** | failures, the change of year, the flight, the loading's place on screen | nothing is silent | the scenarios written with the step |
| **5** | the historian's chain: the simplifier in the repository as the builder of level 0 from the drawing, its tolerance checked at each bake, « Générer la texture » making both levels | one drawing, never two kept in step by hand | `bake:year` on 1200 and 1300 |

Steps 0 and 1 commit to nothing: step 1 is worth having even if the tiles of detail are never built.

## What it costs, said once

- **Draw calls**: a tile carries a fill mesh and one line object per stroke and level — about ten objects; fifteen
  tiles in frame is ~150 calls where a frame makes 33 to 50 today. To measure at step 1; the way out is one buffer
  per stroke shared by the loaded tiles, drawn by ranges.
- **A second source of geometry close up**: the levels must never disagree on who owns what. Held by construction
  — one drawing, the simplifier keeping its junctions, the year's facts computed once — and by a test that
  compares the two levels' polities and pairs at each bake.
- **The band's look across levels**: the band is measured against level 0 afar and level 1 close up; within the
  tolerance by design, to judge on screen at step 3.
- **Time**: steps 0 and 1 are days; 2 to 5 are weeks, not days. This is the largest change to the loading since
  the worker.

## Decisions that are the dev's — one at a time, when its step comes

1. **Where the detailed drawing lives for the published site** (step 2, **blocking for going online, not for the
   local proof**): `years/<year>-dessin` is not in git, so the CI cannot build from it. Either the compact file of
   chains is committed (a few MB a year, a binary rewritten at each retouch — the weight `content/cartographer.json`
   already puts on the history), or it is stored outside git and fetched by the build.
2. **A tile that fails to load** (step 4, `rules/error-handling.md`): level 0 is still under it, so the map is
   whole but less precise there. Retried like a map prepared in the background, yes — but whether the reader is
   told, and how, is his call.
3. **Two levels or three** (step 0): two is the least that works; a third (a coarser one for fully out) only if
   the table shows level 0 too heavy at ~1 km of tolerance.
4. **The overlaps' hatches close up** (step 2): at level 0's precision everywhere (cheap, within a pixel at the
   take-over, coarser at the closest), or cut again per tile.
5. **The simplifier's home** (step 5): today a Python script on the historian's disk. In the repository, in
   TypeScript unless Python does it better — and his to agree, the data chain being the historian's.
