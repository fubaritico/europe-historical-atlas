# The map in tiles — a year ready at once, where the reader looks — ATLAS-635

> The dev, 2026-12-04, morning: organise the loading and the unloading of what is out of frame, _« comme dans
> Google, en tuiles »_. **The same evening he set the goal**: _« ce que je veux c'est gagner en temps de chargement
> de carte »_ — the first load, the change from date to date, and the refresh when the reader plays with the
> timeline; _« il faut qu'on arrive à l'immédiateté »_; the loading bars are _« un pis-aller »_. Status and
> progress: the board (ATLAS-635 and the tickets of its steps).

## Decided by the dev, 2026-12-04 (evening)

| decision | his words |
| --- | --- |
| **The goal is speed**, not a finer drawing | above |
| **The historian's detailed drawing is out**: the maps online are detailed enough; what would need more detail close up is the relief, another subject | _« si tu me parles de la 1300 qui est en ligne, c'est suffisamment détaillé »_ |
| **A cache counted in tiles**, completed as the reader uses the map, rather than three whole maps | _« ça ne précharge que les tuiles qui vont être visibles … on peut avoir plus de choses dans le cache »_ |
| **A pyramid of tiers, one per zoom stop** — each tier is the image of its stop: closer means fewer tiles in frame and less to show, and a stop does not show what another shows (the vassals come in as the reader zooms). From his own pyramidal tile system, rebuilt from a Flash one: four or five tiers, each with its proportional number of tiles | _« on serait sur plusieurs étages de la pyramide, selon les niveaux de zoom »_ · _« c'est plus près, donc moins de tuiles, moins de choses à montrer … ça ne montre pas la même chose selon les niveaux de zoom, donc c'est pas la même image »_ |
| **One ticket per step**, each delivered alone | _« un ticket par étape »_ |
| **Fewer polygons from afar** — two meshes of the relief: one with half the polygons, shown from afar, and the present one from a certain zoom on; with the tiers, the subject of an epic « level of detail » | _« il pourrait y avoir moins de polygones quand on est loin … deux wireframes, un avec deux fois moins de poly, et à un certain moment, celui qui a les polygones actuels »_ |

The first version of this plan (commit `b0c7b3a4`) opened on a gate — is the detailed drawing seen close up? — and a
pyramid whose bottom was the historian's detailed drawing. His call closes the gate: the bottom of the pyramid is
the map as it is online, and the tiers above it are lighter, never finer.

## Measured, 2026-12-04 (a Node bench calling the worker's own `cutYearFills`, relief grid at 1280)

| map | gzip | read and settle | **cut of the fills** | bands (baked at the build) | triangles | laid in memory |
| --- | --- | --- | --- | --- | --- | --- |
| 1100 | 0.38 MB | 0.2 s | **1.6 s** | 4.6 s | 0.97 M | 21 MB |
| 1200 | 0.57 MB | 0.3 s | **3.4 s** | 5.8 s | 1.1 M | 25 MB |
| 1300 | 0.53 MB | 0.1 s | **2.6 s** | 6.6 s | 1.1 M | 25 MB |
| 1300, the detailed drawing (398 k anchors) — never loaded by the atlas | 6.45 MB | 2.8 s | 390 s | ~1,900 s | 13.3 M | 307 MB |

- **The network costs nothing; the wait is the cut**, done again at every load, over the whole of Europe. His own
  reading of the site agrees (_« deux secondes et demie »_ for 1300).
- **A map laid is ~25 MB**, which is why the shelf stops at three maps.
- **Averaged over ~380 tiles of 64 × 64 cells**: ~65 KB and ~7 ms a tile. Close up ~15 tiles are in frame: ~1 MB and
  ~0.1 s a year. The memory of three whole maps holds the framed tiles of some 75 years. **Averages** — the Empire is
  denser than Scandinavia; not yet measured in the browser, nor the upload to the GPU, nor the borders.
- **Fully out, every tile of today's map is in frame**, and a map stays at ~2.6 s: the far view needs its own
  tier — the pyramid, step 2.
- **A knot of points in one cell was most of the cut** (measured the same night, `files/spikes/cut-bench/hotCells.ts`): two
  neighbouring cells of 180 and 134 edges on the limit of Schleswig and Denmark took 2.2 s of 1200's 2.5 s, one cell of
  Holstein 0.5 s of 1300's. Since ATLAS-638 a piece is cut only by the edges that run through it
  (`fillTriangles.crossesPiece`): **1200 from 3.4 s to 1.3 s, 1300 from 2.6 s to 1.4 s, 1100 from 1.6 s to 1.5 s.**
- **Past that, the cut follows the surface, not the drawing**: the historian's simplified 1300s, from 15 k to 120 k
  points, cut in 0.8 to 1.9 s (one pass each, noisy) into 0.90 to 1.04 M triangles — the two planes of every cell a
  territory covers. So a coarser drawing alone does not make the top tier instant: **it needs fewer cells** — the dev's
  mesh of half the polygons from afar — or a cut made at the build.
- **By tile, on the real maps** (`files/spikes/cut-bench/tileBench.ts`): the tiles' triangles are the whole cut's, exactly; a
  tile of 64 cells cuts in ~3 ms at the median, ~30 ms at the 95th centile; preparing a year's outlines for its
  tiles, once, 80 to 130 ms.
- **In the browser, the fills by tile save almost nothing of a frame** (2026-12-05, the built site, a headless Chrome
  counting draws, `files/spikes/headless-shots/count-draws.mjs`, over Lyon): a frame draws **6.2 M triangles fully out
  and 6.1 M at the closest** — the relief alone 2.98 M at every zoom, the lines and the rest ~2.8 M, the fills 0.42 M
  from afar and 0.22 M close up (29 tiles drawn, then 14). The culling works and is 3 % of the frame; the draw calls
  go from 91 to 204 with the zoom, the icons' mostly. **A frame's cost is the relief and the lines, drawn whole at
  every zoom** — the mesh of fewer polygons (ATLAS-643) and the lines by tile are what would lighten it. The fills'
  tiles are for the loading and the cache, steps 1 to 3.
- **A tile cut whole — its bands measured — is seconds, not milliseconds** (2026-12-05,
  `files/spikes/cut-bench/yearTileBench.ts`, the four tiles of 128 cells around Lyon, one pass): 2.2 s on 1100, 4.5 s
  on 1200, 3.1 s on 1300 the first time; 1.1 to 2.2 s again, the distances already made. The whole years: 5.3, 6.6 and
  10.9 s. **What costs is each vertex's distance to its outline**, not the cut. On the built site those distances are
  measured at the build (`bands.bin`, ATLAS-407) — keyed today on the whole year's cut, so a tile cannot read them:
  **the build's distances filed by tile are what makes a date immediate**, the next step of ATLAS-638.
- **The build files the distances by tile** (2026-12-05, `bake/bandsBake`, `bake:year`; tiles of 128 cells,
  `core/pipeline/fillTileRanges.FILL_TILE_CELLS`): `years/<year>/bands.tiles.bin`, beside `bands.bin` until the page
  lays by tile. Measured under Node, one pass, the three maps as they are that day:

  | map | `bands.bin` | `bands.tiles.bin` | tiles holding something |
  | --- | --- | --- | --- |
  | 1100 | 0.9 s · 323 kB gzipped · 340,036 vertices | 0.9 s · 166 kB · 343,975 | 55 of 100 |
  | 1200 | 1.2 s · 472 kB · 466,940 | 1.4 s · 264 kB · 471,990 | 57 of 100 |
  | 1300 | 1.5 s · 492 kB · 462,690 | 1.8 s · 298 kB · 467,456 | 51 of 100 |

  One vertex in a hundred is filed twice (those on a tile line); the file is still lighter gzipped, a tile's vertices
  standing side by side. The file is gzipped whole, so the page reads all of it before its first tile — a tile fetched
  alone (a range of the file, each block gzipped) is step 3's, if the network ever counts.
- **A request lays the tiles it names** (2026-12-05, `core/pipeline/fillTileCut`, `fillBuffers.layFills` with `tiles`
  and `bakedTiles`): the tiles in frame in a first request, the others in a second — no state kept in the worker
  between the two, the outlines prepared twice. Measured under Node, one pass, the cut alone (not the laying on the
  relief, nor the upload), the four tiles of 128 cells around Lyon:

  | map | the four tiles, from the file | the 96 others, from the file | the four tiles, measured (no file) | the whole year, measured |
  | --- | --- | --- | --- | --- |
  | 1100 | 0.12 s | 0.88 s | 0.40 s | 1.07 s |
  | 1200 | 0.21 s | 0.88 s | 0.71 s | 1.18 s |
  | 1300 | 0.15 s | 0.73 s | 0.85 s | 1.58 s |

  No territory measured despite the file, under Node as the build. **The file is what makes it fast**: without it the four
  tiles cost half the whole year, the distances' preparation being the year's. The page's side — which tiles are in
  frame, the two requests, the former date under — is the next point.
- **The page lays a year it is asked for where the reader looks first** (2026-12-05, `loading/stages/frameFirst`,
  `yearFills`): the tiles under the camera's footprint (`controls.getFootprint`, `tilesOnGround`) in a first request,
  the year laid with them; every other tile in a second, which joins the year's fill layer when it comes
  (`FillLayer.add`) — on screen, or set aside with its year. Tried in a page on the dev server: the map whole, the
  regions far out of the first frame filled, no error; the page's own measures say the two lots (`cut`, then `rest`).
  **Not built, and to judge on screen**: until the second lot comes — under a second — the ground out of frame shows
  the bare relief, not the former date under it (decision 2 below); the year's borders, names and events are laid
  whole with the first lot, as before. **Not on this path**: a year prepared in the background (laid whole), and a
  frame that holds every tile — fully out — where the two lots would be one. **A file missing or unreadable never
  fails the year** (the dev, 2026-12-05): measured, the map shown, the reader told on screen that the generated map
  is not up to date — a notice for now, the atlas's own window to come.
- **The cut is not the wait** (2026-12-05, evening, the built site read from an automation tab — proportions, not the
  dev's times; his word on screen: *"it does nothing"*): of 1100's load, the relief's texture 55 %, the tribes'
  measure 13 %, the scene 8 %, the year's read 6 %, **the tiles in frame's cut 6 %**, the other tiles 4 %, the names
  3 %. The tiles in frame also wait behind the tribes, the worker doing one thing at a time. « The wait is the cut »,
  above, was measured under Node on the cut alone. **Before any other step of this plan**: the dev's own figures (the
  page's `performance.measure` entries, `atlas year …`), then the texture and the tribes computed at the build.
- The benches are in `files/spikes/cut-bench/` (its README says how to run them), run again after each step.

## Decided by the dev, 2026-12-05 (night): everything is generated ahead

> _"Everything must be generated ahead … every tile must exist already. The build may take five or ten minutes."_ The
> target, the same night: on a recent Mac on fibre, **the change from a map to the next is imperceptible**; a tablet on
> Wi-Fi may take longer. And of my steps so far: _"as if you did not dare go all the way"_ — on 2026-11-08 I had
> measured the fills baked and set them aside as _as long to download as to compute_, a judgement made for every
> connection, which his target does not share.

**Measured before anything was changed** (the built site, an automation tab five to eight times slower than his
Chrome — proportions; 1100 → 1200 → 1300 clicked 0.4 s apart): 1200, prepared, comes back in 6 ms; 1300, not prepared,
waits 6.2 s — the tribes' measure 48 %, the fills' cut 31 %, the settling 12 %, the laying on the page 9 %. The
relief's texture, 55 % of the first load, is not part of a change of map at all (`stages/startup`).

**Built the same night** — each file written by the build and by `bake:year`, served by the dev server while fresh,
read alike on the site and on the dev server; a file missing or unreadable never fails the year (his rule of the
same day): the page computes as before and tells the reader.

| file, in a year's folder | holds | made by | read by | size, build time |
| --- | --- | --- | --- | --- |
| `fills.tiles.bin` | the fills ready to lay, tile by tile: vertices on 16 bits a side of their tile (~15 m), triangles, the bands' distances; each tile gzipped alone | `core/pipeline/bakedTileFills`, `tileFillBlock`; `bake/bandsBake.bakeYearFillsByTile` | `loading/bakedTileFillsSource`, `stages/yearFills.layReady`; the worker's `layFills` with `readyTiles` | 4.1 to 5.0 MB, ~2 s |
| `year.ready.bin` | the year settled (tints, levels, exact borders, band depths, hatches) and its tribes' patches | `core/pipeline/readyYear`; `bake/readyBake` | `loading/readyYearSource`, `stages/political.prepareYear` | 1.6 to 2.2 MB gzipped (25 to 29 MB raw), ~3 s |

Each is kept only for the very map on screen: the fills by the key of the year's files (`overlapsKey`), the settled
year by a stamp of that key, the palette, the grid and the tribes' settings (`readyYearStamp`) — and only while the
land mask is in, which the build always reads.

**Measured after** (the same tab, the same gesture): 1300 not prepared, **6.2 s → 1.15 s** — nothing settled, no tribe
measured, nothing cut. What is left: reading the fills' tiles 0.7 s (inflating, placing on the relief, a sort by tile
the file already gives), laying on the page 0.45 s (the fills' buffers, the border lines built at the click), and the
year's own files, still fetched and parsed though nothing drawn reads their outlines any more.

**Next, in this order**: the tiles' read made light (no sort, inflated in the worker, 16-bit triangles); the border
lines built at the build; the year's outlines no longer read to show a map; then the neighbours' files fetched ahead
in place of their computation, and the lighter tier fully out (step 2).

## What is true in the code (read 2026-12-04)

- **A year is one whole document, end to end**: fetched and parsed whole (`core/data/yearSource`), settled whole in
  the worker (`core/pipeline/settleYear`), cut whole on the relief's grid (`fillTriangles`), laid as one mesh for the
  fills, one for the tribes, one for the hatches, one line object per stroke and per homage level, kept or dropped
  whole (`scene/layers/yearShelf`, the window of three maps). three's frustum culling has nothing to cull.
- **The fills are cut on the relief's grid** (1280 × 1163 cells of ~7.6 km) and the border lines split at the same
  grid lines (`gridDrape.splitAtGrid`): **a cut along grid lines exists everywhere — what the tiles stand on.**
- **Today one geometry serves every display level**: a fill carries its tint and its band distance per level
  (`IndexedFill.levelKm`), and the zoom's stops (0, 0.45, 0.65, 0.8 — `scene/detail/detailLevels`) change the
  colours, the borders and the names over the same cut. So the far view pays for every vassal's outline though it
  shows none of them — **what the tiers remove**.
- **The flight of a double-click** lasts 1.4 s and arcs through the widest view (`flyArcZoom: 0`): halfway, the whole
  of Europe is in frame.

## The design

0. **The pyramid: one tier per zoom stop, each the image of its stop.** A tier holds only the territories its stop
   shows — the top tier the sovereigns alone, their vassals merged into them; each tier below, the vassals that come
   in — drawn at the precision its stop needs (a pixel is ~2.3 km fully out, ~1.5 km at 0.45, ~1.1 km at 0.65,
   ~0.4 km at the closest), in tiles sized to its stop: few large ones at the top, more and smaller ones below. **The
   bottom tier is the map as it is today.** The sizes and the precisions below are a first proposal, to measure:

   | tier | zoom stop | shows | drawing | tile | tiles over Europe |
   | --- | --- | --- | --- | --- | --- |
   | 0 | 0 → 0.45 | the sovereigns | coarse (~2 km) | 256 cells | ~25 |
   | 1 | 0.45 → 0.65 | + the first vassals | ~1.5 km | 128 cells | ~90 |
   | 2 | 0.65 → 0.8 | + the next | ~1 km | 64 cells | ~380 |
   | 3 | 0.8 → 1 | everything | today's map | 32 cells | ~1,500 |

   The reader's tier is the one of the stop the zoom is at; the tier above stays laid under it until its tiles are
   in, so a change of stop never shows a hole.
1. **Tile grids aligned on the relief's cells** (`core/geo/tileGrid`, pure): a tile is N × N cells, N per tier.
   Fills and lines are already cut on cell lines, so a tile border is a line both sides share — no seam by
   construction — and a tile of one tier covers exactly four of the tier below.
2. **A year is cut and laid by tile**: the tiles in frame first, the others in the quiet time between the reader's
   gestures (`app/quietTime`), the newest request winning (`core/utils/latestOnly`). The year's facts — who borders
   whom, homage levels, colours, names, cities — are computed once for the year, as today.
3. **Everything a tile needs is local**: the cut reads the edges inside the tile; a band reads the edges within its
   reach; tints are a lookup by territory; the hatch stripes are anchored on the ground (`data/hatchStripes`) and join
   across tiles by themselves.
4. **The cache is a budget of tiles, across years** — it replaces the window of three whole maps: the framed tiles
   of the years around the one shown are prepared ahead, more of them in the direction the reader moves the timeline;
   the farthest in time and in space are dropped first (WebGL does not tell free memory — the reasoning of the window
   of three). A dropped tile disposes its buffers.
5. **Never a hole**: until a tile of the new date is laid, the tile of the date shown before stays under it. A
   flight asks for its destination's tiles when it starts; at the top of its arc, far regions may show the former
   date for a moment. Whether laying tiles during a flight makes it stutter is measured at step 1 — if it does, the
   laying waits for the flight's end.
6. **Fully out, the top tier is the whole answer**: the sovereigns alone, drawn coarse, in ~25 tiles — what a date
   costs there is measured at step 2 against today's 2.6 s. Each tier's drawing comes from the one map by the
   simplifier the historian's chain already runs (Douglas-Peucker per chain, junctions kept — his table on
   ATLAS-598: 55 k points stray 3.6 km at most, 80 k 1.85 km, 120 k 1.03 km; 15 k and 30 k being measured), so the
   tiers never disagree on who holds what. Whether a tier is cut at the build or on the page is chosen by measure
   (`year-switch-speed.md`, 2026-11-08: baked fills were as long to download as to compute — for a whole year).

**Left whole on purpose**: the names (placed per territory over the whole map, one small baked file), the cities and
the events (a few hundred points), the relief (its own tiles and its detail close up are another ticket, which would
reuse this grid), the Cartographer (it shows the map whole).

## Steps — each measured before and after, each its own ticket

| # | what | proves | measured by |
| --- | --- | --- | --- |
| **1** | `tileGrid` in core; **the bottom tier**: today's map cut and laid by tile, the frame first; three culls what is out of frame — no change of data or format | no seam; a date ready in ~0.1 s close up; the frame's cost close up | the bench per tile; GPU ms and draw calls at zoom 0.65 and 1 (the probe of `performance.md`); a still of a border across a tile line; a flight while tiles are laid |
| **2** | **the tiers above**: each stop's territories merged and simplified, cut in its own tiles; the swap from a tier to the next at a zoom stop | a date ready at once fully out; no hole and no jump at a stop | seconds to the top tier, bytes; a still on each side of a stop |
| **3** | the cache in tiles across years, replacing the window of three; the timeline's direction | the reader plays with the dates without a bar | dates held for a framing; the page's heap over a long session |
| **4** | failures, the flight, the change of date mid-load, the loading's place on screen | nothing is silent | the scenarios written with the step |

### Steps 3 and 4 as built (2026-12-17, ATLAS-640, ATLAS-641)

On the image tiles (`image-tiles.md`), not the triangles this plan was written for:

- **The window is three maps** — the one shown, the one before, the one after (`loading/mapBuffer.WINDOW_REACH` 1,
  `scene/layers/mapLayers.YEAR_SHELF_CAPACITY` 3). Five were tried and turned back by the dev the same day: every map
  kept ready costs 75 to 105 MB of the GPU, and the store's 255 tiles hold the nets of about eight maps at most.
- **The maps kept ready follow the camera** (`fills/mapFillLayer.followInTurn`): the map shown first; once it holds
  every tile in frame, the map the reader heads for, then the next, each once the one before is whole. Each page of the
  store has a **rank** (0 shown, then by nearness) and a **frame** (`tileCache` `follow`); a tile is let go out of frame
  first, then in frame of a farther rank — never a net, never the shown map's frame nor a nearer date's. A map kept
  ready asks for no more tiles than it has room for (`room`), so it never fetches a tile it would close.
- **The store holds 255 tiles** (`MAX_CAPACITY`, a page's byte; WebGL 2 guarantees 256 array layers): the nets and
  the frame need 227 (`main.ts` `TILES_NEEDED`); the rest, and the shown map's tiles out of frame, go to the dates
  ahead — enough for most of one date's frame. More would need a page of two bytes and a GPU budget past 256 MB.
- **A change of date may be made while a map loads** (`ui/CenturySelector`, the lock of 2026-11-29 removed): the
  newest asked wins (`politicalGate`); an overtaken change leaves the bar to the newer one and says its failure in the
  console only; asking the map on screen again gives the loading up (`app/yearBridge`, `cancelPolitical`).
- **Not done**: the weight of a map kept ready (its borders, tribes, names, events) since the countries are tiles —
  not measured; the window counts maps, not megabytes. The files of a date overtaken still arrive (into the browser's
  cache); its compute is not started.

## What it costs

- **Draw calls**: a tile carries a fill mesh and one line object per stroke and level — about ten objects; fifteen
  tiles in frame is ~150 calls where a frame makes 33 to 50 today, and ~380 tiles fully out is far more. To measure
  at step 1; the way out is one buffer per stroke shared by the laid tiles, drawn by ranges.
- **The bands at a tile's edge**: a band measured per tile must equal the one measured over the whole year — held by
  reading the edges within the band's reach, and by a test comparing the two.
- **The baked bands' format** (`bands.bin`) is keyed on the whole year's cut: read per tile, or re-keyed — step 1
  says which.

## Decisions that are the dev's — one at a time, when its step comes

1. **A tile that fails to be prepared** (step 4, `rules/error-handling.md`): the former date is still under it —
   retried, yes; whether the reader is told, and how, is his call.
2. **The former date shown under a tile not yet laid** (step 1): proposed above as the way never to show a hole; he
   judges it on screen.
3. **The tiers' numbers** (step 2): how many tiers, the precision and the tile size of each — the table above is a
   proposal of mine, judged by him on stills taken on each side of a stop.
