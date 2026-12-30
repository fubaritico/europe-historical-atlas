---
paths:
  - 'packages/atlas/**'
  - 'packages/ui/**'
  - 'packages/core/src/pipeline/**'
---

# Known issues — the atlas (3D)

Open issues specific to `packages/atlas`: its render, its pipeline wiring, its dev panel. Loaded by path; indexed in `.claude/known-issues.md`.

- **The relief mesh is built at 1280 segments** (2026-10-16; the slider's maximum — over a 1920-column DEM since 2026-10-18, so no longer one vertex per column): 1.49 M vertices,
  built in ~390 ms on the main thread at startup and on each relief slider (512 was ~140 ms), ~48 MB of
  vertex data. 60 fps on the dev's machine at both ends; the coasts are only sharp at the top. **Two
  consequences to plan for**: (1) a weak machine (a phone) may not hold the frame rate — remedy, the one
  already written for `rasterScale` below: time the first build and step the `segments` tunable down
  (768 halves the vertices of 1024); (2) **region picking** will raycast ~3 M triangles — brute force is
  tens of milliseconds a click, so give the relief a spatial index (a BVH) when picking lands, not
  before. **Severity: worth knowing.**
- **`terrainOptions.ts`'s comment on `politicalMode` contradicts its value.** The comment argues for
  `'normal'` _"rather than multiply"_, and the value is `'overlay'` — a tuning pass moved the value and
  left the reasoning behind. Cosmetic, but it is the kind of comment someone trusts instead of reading the
  code. Fix it when that file is next opened. (Confirmed 2026-09-22 while checking that the Cartographer's
  fills must composite in `overlay` to match the bake — they must.)
- **The terrain PNG now exists in two places**, `files/spikes/terrain-bitmap/out/europe-terrain.png` and
  `files/plans/cartographer/design/assets/europe-terrain.png`, 6.6 MB each. The second is what makes
  the design screens open standalone, so the duplication is deliberate — but it is a copy that can drift
  from its generator. Regenerate both from the spike if the texture defaults ever change.
- **The focus mode has no keyboard way in** (A11Y-301, found 2026-09-18, **left open by decision**).
  Escape _leaves_ the focus, so half the feature is keyboard-operable; nothing enters it. A
  keyboard-only reader can pan and zoom but can never reach the close-up the feature exists for, and
  `MapControls.focused` is reflected nowhere in the DOM, so no screen reader learns the camera changed
  mode.
  **Why it was not fixed on the spot**, and the disagreement worth recording: the review's own remedy
  says to wait for M2's keyboard-reachable region list, on the grounds that binding a key to "the
  screen centre" would focus a point the reader cannot choose. **That argument does not hold here** —
  the arrow keys already move the camera's ground target, so the centre of the view _is_ the keyboard
  cursor, and it is exactly the point the reader just chose. A key bound to `focusOn(target.x,
target.z)` would be coherent with the navigation that already exists.
  It is open because it is **the dev's call, not an oversight**: the dev has already said the trigger
  is provisional and that the real entry will be a 3D button driven by event importance
  (`files/plans/atlas/focus-mode.md`). Deciding the keyboard gesture now would be deciding it twice. The
  announcement half (`aria-live` on entering/leaving focus) genuinely does wait for the HTML overlay.
- **A `click` fires at the end of every drag, and a map has to say so itself.** The DOM sends `click`
  whenever press and release share an element, _however far the pointer travelled between them_ —
  there is no built-in movement threshold, which is why Leaflet and Mapbox suppress the post-drag
  click explicitly. Caught in review on 2026-09-18, before it shipped: the single click had just been
  given a meaning (`panTo`), so every release of a drag-pan would have been answered by a 1400 ms
  flight with a full pull-out and dive.
  The fix is `MapControls.pointerDragged`, decided **once, where the drag lives**, from the pixel path
  walked during the press against a 4 px tolerance — **10 px for a finger** since 2026-12-09 (ATLAS-667: a double tap
  recentred as a single tap; `TOUCH_TOLERANCE_PX`, the press's `pointerType` kept as `pointerTouch`). **Do not let a second module decide it again**: a
  threshold in the gestures and a threshold in the controls would disagree about a slightly imprecise
  click, and no test could see the disagreement because it would live in two places. Note the
  tolerance also fixes something that predated it — `mapControls` treated _any_ movement during a
  press as a drag, so a click that wobbled panned the map.
  Guarded by two tests that were verified by breaking the guard on purpose, one against a stand-in and
  one composing the real controls with the real gestures.
- **Vertex colours are written in sRGB into an attribute three reads as linear.** `scene/sheet/graticuleFrame`
  and `scene/relief/mapEdge` are the only two users of `vertexColors`, and both do `tone.r / 255`. three
  composites in a _linear_ working space and converts to sRGB on output, so the value is brightened a
  second time and every one of those surfaces renders far lighter than its hex.
  **Measured on screen 2026-09-18, by decoding the dev's own screenshot**: `edgeBase` `#5f5342` predicted
  at `(164, 155, 139)` treating sRGB as linear, observed `(162, 155, 141)`. The band's near-black ink
  `#1a120b` is lightened the same way.
  **Why it matters beyond the look**: it silently eats any darkening. Two rounds of "plus foncé" on the
  cut edge moved the hex a long way and barely moved the screen — while brightening, in the same stroke,
  a wall the dev could not see. Anything tuned by eye on those two modules was tuned against the bug.
  **The fix** is a `srgbChannelToLinear` at the point the attribute is filled (written and reverted on
  2026-09-18 — it was landing in the middle of a visual regression and made the change unreadable).
  Mixing may stay in sRGB; only the last step converts. **Retuning the frame and the edge is part of the
  fix, not a follow-up.**
- **The frame writes no depth, so anything drawn after it paints over it** — fixed 2026-09-18 by
  `FRAME_RENDER_ORDER`, and worth keeping because the failure mode is invisible. It cannot write depth
  (it would z-fight with the sheet four thousandths below it), so its visibility depended on landing in
  the transparent queue, which depended on `bandOpacity < 1`. At exactly 1 the band disappeared
  entirely with no error. The tell: the degree labels survived and the band did not, and the only
  difference between them was opacity. **Any new layer printed on the sheet needs an explicit order.**
- **The frame's three rules have no matter in them** (raised by the dev, 2026-09-18). They are geometry
  — perfect rectangles — while everything beside them has been given a broken edge: the degrees are
  displaced by the browser's own turbulence, the band reads through to the fibre beneath it. Two ways
  out, and they are not equivalent: rasterise the rules as SVG with the same turbulence (coherent with
  the numbers, but they lose their crispness at maximum zoom, which is the one thing geometry buys), or
  irregularise their edges in geometry (crisp, and a different piece of work — a rule is four vertices
  today and would become a strip). Not decided.
- **The sheet is baked on the main thread** and costs ~278 ms at 1024 and ~988 ms at 2048, which is why
  it is not baked at the terrain's density. The honest fix is to bake it in the worker, like the terrain.
- **A test that takes `Math.abs` of a gap cannot see a reversed order.** How the side borders shipped as
  two giant blocks instead of 66: `latitudeToVertical` descends in Z, `segmentsBetween` assumed
  ascending, and every assertion about graduation spacing was written on absolute differences. The
  graduations are now sorted, and two assertions check the ordering itself.
- **`historical-basemaps` is GPL-3.0, with no separate data licence** (checked at the source: its
  `LICENSE` is the GPL and the README carves out nothing). A strict reading means redistributing those
  files puts the whole distributed work under GPL-3.0. `public/borders/` is therefore **git-ignored** —
  a spike to look at, not an asset to ship. Publishing needs one of: accepting GPL-3.0 for the project,
  fetching from upstream at runtime rather than redistributing, or a permissive source. The earlier
  session note claiming "historical-basemaps (CC-BY)" was **wrong**.
- **The border staircase is a _resolution_ problem — do not try to fix it on the line alone.** A
  grid-derived border runs along cell edges, so a diagonal comes out as a staircase one cell high
  (~7.6 km at the DEM's own resolution, 45°N). Smoothing cannot remove it: corner-cutting shrinks the
  wiggle, but the amplitude belongs to the shape being smoothed. **Simplifying the line was tried on
  2026-09-16 and rejected on sight**: it moves the _line_ and not the coloured area, so the two visibly
  come apart — the same two-sources-of-truth failure the raster derivation was built to abolish.
  Softening the colour boundary to compensate was tried alongside it and rejected too: it dissolves any
  territory narrower than the softening, which on a fragmented year (the Lorraine mosaic under Louis XIV)
  is exactly what must survive. Both knobs were removed rather than left off.
  **The fix with no trade-off is a finer political raster**: the fill and the line both come out of that
  grid, so they stay together by construction. It also answers the Cartographer's grid-resolution
  question in roadmap chapter 06 — one grid, asked about in two places. Measured on 1700 (rasterise +
  expand + derive borders), which is what a change of year costs:
  | scale                                                                                                    | grid                    | step   | time   | segments |
  | -------------------------------------------------------------------------------------------------------- | ----------------------- | ------ | ------ | -------- |
  | 1×                                                                                                       | 1280×1164, 1.5 M cells  | 7.6 km | 95 ms  | 29 418   |
  | 2×                                                                                                       | 2560×2328, 6.0 M cells  | 3.8 km | 215 ms | 62 459   |
  | 4×                                                                                                       | 5120×4656, 23.8 M cells | 1.9 km | 825 ms | 130 877  |
  | The expansion dominates, not the rasterising — it is a breadth-first walk over every land cell, so it    |
  | grows with the area while the rasterising grows with the perimeter.                                      |
  | **Gotcha when changing it**: everything measured in _cells_ must scale with it, `snapToCoast` above      |
  | all, or its reach in kilometres silently halves and the colours stop short of the coastline again.       |
  | **Now held by construction** — the multiplication happens once, inside `inlineCompute.computePolitical`, |
  | rather than at each call site.                                                                           |
  | **Default raised to 4× on 2026-09-17**, once the compute moved off the main thread: the 825 ms it costs  |
  | is nobody's freeze any more. Cells go from 3.8 km to **1.9 km**. What it buys is the only fix to the     |
  | staircase with no trade-off, since fills and lines come out of the same grid.                            |
  | **What it costs, measured**: a 5120×4656 grid is 23.8 M cells, so **45.5 MB** for the `Int16Array` in    |
  | the worker, another 45.5 MB for the copy sent back to the main thread, and 45.5 MB more transiently      |
  | while `expandRegionsOverLand` copies to grow the claims — a peak around **136 MB** during a change of    |
  | year. Workable, but no longer negligible; watch it if a finer grid is ever considered.                   |
- **4× is a desktop default, and the resolution should eventually adapt — to the _machine_, not the
  network.** Raised by the dev on 2026-09-17 as "different resolutions depending on network speed", which
  is the wrong axis and worth stating plainly: the political raster is computed in the browser from a DEM
  and a mask that are downloaded at the same size whatever the setting. Changing `rasterScale` costs CPU
  and memory and **not one byte on the wire**. Two genuinely separate questions hide behind the one idea:
  - **Machine capability → `rasterScale`.** 825 ms and a 136 MB peak is a different proposition on a
    phone than on a laptop. Do not guess it from `navigator.deviceMemory` / `navigator.connection` —
    both are Chromium-only as far as is known here, and unverified. **Time the first political compute
    and step the scale down if it is slow**: a measurement works everywhere and tells the truth.
  - **Bandwidth → asset size.** The real network cost is the DEM (3 MB) and the mask (3 MB), both fixed
    today. Adapting that means generating tiers of each asset, which does not exist — `fetch-dem` takes a
    zoom, so it is possible, but it is a data-pipeline job, not a runtime toggle.
- **The political grid no longer leaves the worker, and picking should keep it that way.** A
  `PoliticalResult` carries the colours and the border lines, nothing else. When **region picking** lands,
  the reflex will be to ask for the grid back so a click can be answered here — resist it: a click is one
  query, a query is a message, and a round trip costs a millisecond against 45 MB held for the session.
  The port should grow a `regionAt(u, v)` rather than a getter for the cells, which also fits the design
  constraint already recorded — a click must return a **list** from a spatial query, not a single hit.
- **Islands no polygon claims stay uncoloured** (Balearics, Aegean): `expandRegionsOverLand` walks over
  land only, and BFS cannot cross the sea to reach them.
- **Only the newest call may write back, and it must be checked after _every_ `await`.** Once the compute
  went async, two overlapping rebuilds could resolve out of order and settle the map on a position the
  reader had already left — silently, with no error. `core/utils/latestOnly` gates both rebuilds. The subtlety
  that cost a review finding: guarding only the final state write is not enough, because a stale call
  goes on to rebuild the texture and the border layer afterwards. **One gate per result** — sharing one
  would have a bake needlessly cancel a year.
- **A worker that dies mid-session falls back to the main thread**, but recovering means redoing the
  setup: the inline compute starts holding neither the sources nor the year. `failoverToInline` re-pushes
  the sources and recomputes the year. Untested against a real worker crash — only against a simulated
  `onerror`.
- **`colorBySuzerain` does not merge two vassals unless the suzerain is pinned.** `assignRegionColors`
  colours by _index_ against adjacency and never reads a name; the option only changes which name is
  offered to the editorial pinning rules. So two princes under an unpinned crown still come out in
  different colours. Found while testing the compute port, 2026-09-17 — the option half-works, and the
  panel label promises more than it delivers.
- **`sea level (m)` no longer moves the coastline.** The land mask decides it now; the slider only sets
  the hypsometric ramp's origin. Rename or retire it before it wastes someone's afternoon.
- **The Elbe is not bridged to its mouth** — cause unidentified (confluence wrongly detected, or the sea
  out of range). Loire, Seine, Garonne and Thames are.
- **GPU max texture size is not checked.** The bake is 2560 px wide at supersample 2 and 3840 at 3, while
  WebGL2 only guarantees 2048. Fine on desktop, not guaranteed everywhere; clamp from
  `renderer.capabilities.maxTextureSize` if it ever bites. **Since 2026-10-16 the dev slider reaches supersample 4** (5120 px), past the 4096 of many mobile and integrated GPUs; the default stays 2. Whether to clamp, refuse or warn is an error-handling decision to take with the dev the day the default rises.
- **The ESLint boundary glob `**/controls` is too broad** — it matched `utils/controls` as if it were the
  camera-controls layer. Worked around by renaming to `core/utils/controlSpec`; the config flaw remains and
  will catch the next `something/controls`. **Same shape since 2026-10-27** (ATLAS-291): `app`, `loading`,
  `sources`, `tunables`, `devPanel` are generic words too — the Cartographer has a `ui/i18n/app`, the CMS a
  `src/app`. Harmless while only atlas rows name them (said in `eslint.config.js`). **Severity: worth knowing.**
- **Border contrast: why the line is a casing, and what is left** (A11Y-101). The original single brown
  ink `#5c3a2e` at 0.7 opacity gave ~1.6:1 against `palette1` `#b8554a` (blend computed in _linear_ space,
  as three composites with colour management on; naive sRGB gives 1.7:1 — neither rescues it), against a
  WCAG 1.4.11 floor of 3:1. **The structural point: no single ink can clear 3:1 against this palette**,
  because it spans a wide lightness range — an ink dark enough to read on gold Spain `#d4b24a` (L≈0.46)
  is too light-starved to read on the blue slot `#54719b` (L≈0.16), and the converse for a light ink.
  A **casing** answers it: whichever fill the line crosses, one of its two strokes separates from it —
  but only if the two sit at opposite ends of the lightness scale. Hence cream core `#f3e7cd` inside dark
  brown `#5c3a2e` at 0.9 opacity. _(An intermediate gold core `#d8b24a` was wrong on both counts: same
  lightness band as the casing, and four units from pinned Spain — a gold border on a gold country.)_
  **Given up by the dev's call, 2026-11-29 → 30** (ATLAS-597, CARTO-602, review A11Y-001): the states' casing at **25 %**
  (*"more transparency"*, 0.6 → 0.4 → 0.25), the vassals' line at 5 %, the frontier at 75 % (`data/borderDisplay`) —
  about 1.1 to 1.7:1 against the fills, computed by the review, not measured. What parts two territories now is the
  fill's difference and the darker band on every edge of colour (ATLAS-603), itself a lightness cue of about 1.2 to
  1.9:1. The 0.9 above is history. **Severity: worth knowing** — a decided trade, reopened only by him.
  **Still open**: `assignRegionColors` knows nothing about either stroke, so it cannot avoid a fill that
  sits between them; and a guard test asserting every palette slot and pinned colour clears 3:1 against at
  least one stroke would stop a future palette edit reintroducing the problem silently.
- **The frontier line is deliberately faint** (`frontierOpacity` 0.75 since 2026-11-29, about 2.9:1 over parchment — 0.45 and
  ≈ 1.6:1 before). It marks
  where the mapped world ends, which is illustrative rather than load-bearing — the coastline and the
  borders carry the functional information. Revisit if it ever becomes the only cue for something.
- **Two error-surface details worth knowing.** A `role="alert"` on a degraded failure would shout about a
  missing river; a `role="status"` on a blocking one would stay silent about a missing map — the severity
  is declared per asset in `assetMessages.ts`, never inferred from how it failed. And a blocking notice
  deliberately has **no dismiss button**: there is nothing behind it to go back to, and a close button
  would promise otherwise.
- **The political tint's black point sits at 0 m** (A11Y-005): with the heightmap layer at default
  strength the coastal contrast against the coastline ink drops from ~6:1 to ~2.7:1. An aesthetic call
  now that the render has been approved.
- **SVG-as-texture needs explicit `width`/`height`** (not just `viewBox`): loaded as an `<img>` for a
  three texture, a viewBox-only SVG rasterises to 0×0 → blank/invisible. `compassRoseSvg` sets both.
- **Compass rose loads async** (SVG → Image → texture via `TextureLoader`): it appears a frame or two after
  the relief. No `onError` wired yet; if it silently fails to show, check the data-URL / SVG validity.
- **Texture regen is a full pixel pass** (~1.5M px): heavy dev-panel tweaks (`terrainTexture`) fire on
  release. Kept snappy by a trig-free integer hash (`core/utils/hash`); a supersample option was considered
  and declined (memory [[portolan-decor-and-line-rendering]] — baked lines hit the same resolution ceiling).
- **DEM assets committed** (`europe-dem-z6-1920.bin` read by the atlas, `europe-dem-z5.bin` by the Cartographer) so the
  app runs after a clone; their generator `files/spikes/fetch-dem` is committed too.
- **Bundle > 500 KB** (three.js) — Vite warns at build; not optimized yet (code-split later if needed).
- **Camera persistence is scene-agnostic**: after a big scene change the restored pose can be off-frame →
  `sessionStorage.clear()` (map camera key `europe-map:map-camera`) for the framed default.
- **Relief orientation** assumed north = −Z, east = +X; verified visually as correct. If a future DEM looks
  mirrored/upside-down, flip `u`/`v` in `reliefMesh` sampling.
- **A11y backlog (M2 HTML-overlay milestone)**: the map is a bare WebGL canvas with no DOM-accessible
  equivalent. Deferred to when the HTML UI overlay lands (roadmap 03): (a) `mapControls` binds arrow/zoom
  keys on `window` and `preventDefault`s them app-wide (only exempting form fields via `isEditableFocused`)
  → scope to a focusable canvas with `role`/`tabindex` and gate on focus; (b) `<canvas>` needs an
  accessible name/role + a keyboard-reachable region list for picking (M1.4/M2); (c) Stats overlay is
  mouse-only. Keyboard zoom (`+`/`-`/PageUp/Down) and `prefers-reduced-motion` are already handled; ctrl+wheel no
  longer passes through on the map since ATLAS-649 (entry below).
- **On an authored year, four dev-panel controls do nothing, and the panel does not say so** (2026-10-13,
  QUAL-001, **left open by decision**). The year's borders are exact and its colours are the Cartographer's
  (`files/plans/borders/plan.md`, step 4), so _snap to coast_, _colour by suzerain_, the editorial name rules
  and the _border smoothing_ slider no longer apply. Only the smoothing slider says so (a console warning on
  release); the other two quietly rebuild to the same picture. **What it costs**: a minute of puzzlement over
  a dead slider, on a dev tool. **Remedy if it bites**: grey the controls while the installed year is
  authored — which needs the year's kind to reach the panel after it is built. **Severity: cosmetic.**
- **What the atlas does not yet draw of an authored year's borders** (2026-10-13, declared in
  `core/data/atlasBorders.ts` and pinned by its tests): a hand's **weight** from the table (the vassals' dotted
  border alone follows `VASSAL_HAND_WEIGHT` since 2026-11-09, ATLAS-398 — every other hand is drawn at one weight), a **dotted** hand (drawn dashed — no dot pattern yet), and
  an authored style on a **frontier** against unclaimed land (drawn in the frontier stroke, warned once per
  derivation). **Trigger**: the border-style session the dev announced on 2026-10-13. **Severity: worth knowing.**
- **With `exact fills` off, a tribe is still filled** (2026-10-16, review ARCH-101; rewritten 2026-12-15). The settling
  gives a tribe no tint in `sources.regionTints`, but nothing draws from it any more — the countries are laid from
  their image tiles since 2026-12-15 (`files/plans/atlas/image-tiles.md`); the grid path kept in the dev panel for
  comparison bakes the compute's own tints, a tribe's among them (`loading/yearBorders.ts`). Remedy if that path ever
  ships again: a null tint per tribe in the compute request, keeping the regions' indices aligned. **Severity:
  cosmetic** — a comparison switch.
- **A tribe's fade is cut at the coast per vertex** (ATLAS-258): an outset spill over the sea is dropped where
  the vertices' interpolated land value falls under one half — at worst half a DEM cell either side of the
  mask's coast, under the coastline's own stroke. The cut against a neighbour's ground is exact (it reads a
  signed distance, not a flag). Remedy if it shows: a signed distance to the coast, as for the neighbours.
  **Severity: cosmetic.**
- **Le manifeste des années déclare la bbox du rendu, et personne ne vérifie qu'elle correspond au DEM.** — ATLAS-143
  `years/index.json` porte la boîte géographique contre laquelle les années dessinées se projettent, et elle
  **doit** être celle du DEM : si elle diffère, chaque frontière glisse hors du terrain qu'elle borde, sans
  erreur nulle part. Le choix de la déclarer plutôt que de la lire du relief était volontaire — la prendre du
  relief chargé rendrait la source dépendante de l'ordre de chargement, ce dont `mapSources` met en garde.
  **Le remède existe déjà et n'est pas branché** : `boundsMatch` dans `assetError.ts`, appelé là où les deux
  boîtes sont en main, c'est-à-dire dans le pipeline. C'est le contrôle `semantic` de la taxonomie.
  **Sévérité : à savoir — non branché par décision du dev (06/11, ATLAS-143 archivé)** : le Cartographe et l'atlas
  dessinent sur le même relief, donc un décalage ne vient que d'un **fichier de relief remplacé par un autre qui couvre
  une autre zone** (arrivé une fois, en septembre). **Déclencheur** : un changement du fichier du relief — rejouer alors
  `boundsMatch` à la main. **Depuis le 18/11 (ATLAS-373)** plus rien ne va chercher les frontières GPL : une année
  que le manifeste ne liste pas est une erreur (`core/data/yearManifest`, sous `regions`), dite comme toute autre.
- **The icons' shadows are rasterised on the CPU, up to fifteen times a second, for every icon** (2026-10-27, ATLAS-298,
  review ARCH-001). `scene/events/shadows/iconShadows` slides each 3D icon's triangles along the light, fills them as one
  shape and blurs it, in a 192 × 96 tile, then re-uploads the texture. Skipped while the 3D icons are faded out (from
  afar); **since 2026-11-17 (ATLAS-469) an icon that stands still — a cathedral, a grave — is drawn once**, and the
  texture is uploaded only when a tile changed; one that turns, sways or moves (the swords, the crown, the trebuchet)
  is still redrawn at every interval, in frame or not. **Measured 2026-10-29** (ATLAS-304): at zoom 1, 43 frames of 195 carry a main-thread spike of 10–14 ms —
  ~13 redraws a second, one texture upload each, icons off screen included. **Remedy**: the ticket's R4 — only the icons
  in frame, only when their pose changed, a lighter raster. **Severity: gênant close up.**
- **`scene/events/icons/` and `scene/events/shadows/` import each other** (2026-10-27, review ARCH-003): the icons build
  their shadows (`iconShadows`), the pins' shadows read the icons' cross-fade (`icons/crossFade`). No file-level cycle.
  **Remedy when the shadows serve elsewhere**: move `crossFade` beside `markers.ts`, inject the shadows' factory into
  `createEventIconMarkers`. **Severity: cosmetic.**
- **Placing a year's country names takes ~2.5 s for 1100's three levels** (measured under Node, 2026-10-29, afternoon,
  `files/spikes/name-fixture/year.ts` — ~10.5 s the same morning with the size search, ~30 s the evening before). One
  construction a realm, no candidates (`nameConstruction`); the room across a line is read once a line, the distance to
  the names already placed recomputed per realm (`nameOccupancy.withOccupied`, `nameFit.boundOf`). In the names' own
  worker, so the map never waits. **Next if it bites**: the three levels share most realms — cache by realm.
  **Severity: worth knowing.**
- **At the closest zoom the names' contrast is about 1.7:1** (review A11Y-005, 2026-10-29, computed, not measured on
  screen): the watermark multiplied on the fills, the halo gone by then. Computed with the ink at 0.3; since, the share is
  `watermark` per level in `scene/detail/detailLevels.ts` — 0.4 at the two closest since 2026-11-09 (the dev: 30 % of ink close
  up; 0.25 before), on `NAME_OPACITY` 0.75, so the ink at 0.30 (contrast not recomputed). From afar it is 3 to 4.7:1. **The dev's choice** (A11Y-001: the cities read over the names close up);
  the remedy if it is reopened, a share of about 0.8 (0.6 effective, ~3:1). **Severity: worth knowing.**
- **The names are drawn over the relief** (`depthTest` off, `scene/political/names/nameLayer`): a flat sheet at the ground's
  median height would otherwise be cut by the hills under it. Consequence: under a steep camera, a name behind a ridge shows
  through it. Chosen on purpose for legibility (the dev, 28/10); **severity: cosmetic**.
- **The three blurs together cost more than their sum, and grow with the pixels** — ATLAS-304 (measured 2026-10-29,
  `files/plans/atlas/performance.md`; `scene/blur/`, their layers in `scene/blurLayers`). Each frame it is on, a blur
  draws its layer alone into a 4-sample image the size of the drawing buffer (with a depth buffer nothing reads), resolves
  it, blurs it across then down, resolves it again and lays it as a full-screen quad; the icons' draws the whole scene
  filtered to its layer, for the markers' lights. **Since 2026-11-09 they switch on at the step into the second level of detail** (zoom 0.45), faded in time with
  the rest (`frameLayers`: `closeness = view.closeness`, the dev: no fade with the zoom); before, from the first zoom off 0.
  Measured then, not since: at 4.0 Mpx, one blur alone ≈ 1 ms of GPU, **the three together 9 ms at zoom 0.12 and 18 ms at
  zoom 0.5** — not additive, and growing with the pixels: 60 → 40 fps there. With _borders
  over the relief_ off the borders' blur is set to nought (the image holds no relief). **R1 built 29/10 and kept dormant**: the
  blur is a method injected into the layers (`scene/blur/`); the standard, in service, is the code of 28/10
  (`separateImages`); `sharedImages` — one target set, one colour-only resolve, a 0.25 px threshold, 40 → 54–55 fps at
  4 Mpx — waits for the quality levels (ATLAS-305). **His 13 fps were not this**: reproduced the same day, they were my measuring tab running beside his on one GPU
  (`files/plans/atlas/performance.md`, the note at the top); his monitor is 2.9 Mpx and held ~44 fps alone. The ticket is
  on hold. **Severity: worth knowing** (was gênant).
- **The map is drawn only when something changes, and a few things reach it late** (2026-12-06, ATLAS-304, R3 — it
  replaces « the frame loop draws at every refresh »; the dev: « ça évite énormément de soufflement »). One gate
  (`app/renderGate.ts`): a frame when the camera moved, while the 3D icons close up or a banner animate, for a second
  after any input or change to the layers (`app/redraw.ts`, a proxy over every method but the quiet ones), and at rest
  one frame every two seconds. **What still waits for that heartbeat**: anything that reaches the scene by a path that
  tells nobody — a texture of `TextureLoader` (a city's mark, an icon's drawing), not traced one by one; the names are
  told (`redrawWhenDrawn`). **The fades count at most 0.05 s between two frames** (`detailView.fadeGap`), or the frame
  after a rest would land them at once. **Remedy if something shows late**: tell the gate from where it lands, injected
  from `main.ts`. **Severity: worth knowing.**
- **Startup's first frame compiles the shaders on the main thread** — 249 ms, and **37 ms the first time the blurs
  switch on** (their shaders and targets) — ATLAS-304 (measured 2026-10-29 on the dev server, unminified; production
  not measured). The 2.2 s measured beside them then was the cut of the 137 territories on the relief's grid — gone since
  2026-12-15, the countries are image tiles — and the 143 k line instances of the borders, still built on this thread
  (`rebuildBorders`); not measured again since. **Remedy**: `renderer.compileAsync` before the first frame; the borders
  timed with `performance.mark` before anything else. **Severity: worth knowing.**
- **The tribes' white ink is not blurred close up** (2026-10-29, `scene/political/names/nameLayer`): the blur's members are the
  ordinary names' inks only; the inverted names are laid in the ordinary blend and stay crisp, on their thin brown edge, while
  the other names soften. Not seen by the dev as a fault (_« là c'est parfait »_). **Remedy if it shows**: an inverted ink drawn
  into a blur image of its own, laid in the ordinary blend — the multiplied quad cannot carry a white. **Severity: cosmetic.**
- **`reliefWorldY` reads an invalid elevation (`NaN`) as sea level, silently** (`scene/relief/reliefMesh.ts`; found by a
  test on 2026-09-17, the first case `rules/error-handling.md` was written for). Both of its `>` comparisons fail for
  `NaN`, so the point is laid flat at 0 — a plausible answer nothing downstream can tell from a real one. It only happens
  with a corrupt elevation file; the DEM is ours and committed. **Remedy if it bites**: let the `NaN` through (a hole that
  shows) or refuse the file at its reader — an error-handling decision, to discuss then. **Severity: worth knowing.**
- **`scene/cities/cityLabel.ts` says the countries' names are in capitals, and they are not** (found 2026-11-01 writing the
  scenarios, `files/plans/atlas/scenarii/s99-holes.md` A-13): `CITY_NAME_TYPE`'s JSDoc and the module header justify the
  cities' small letters by it, while the countries' names are written as entered, mixed case (`loading/stages/names.ts:49`,
  the panel's `capitals` off). **Trigger**: the next change to that file — reword with the true reason, a capital's name in
  capitals fought the countries' names afar (31/10). **Severity: cosmetic.**
- **The published 1100's test stays skipped on a cost measured on a path since removed** — ATLAS-333
  (`loading/tribeYear.test.ts`, `it.skip` « settles and draws the published 1100 »; rewritten 2026-12-15). On
  2026-11-02 it timed out at 121 s: the Cliopatria import's **1,238 rings, 748 of them under 20 km²**, cut one by one by
  `fillTriangles` for the countries' fills. The page no longer cuts the countries (image tiles, 2026-12-15); what the
  test still cuts on the page is the tribes and the hatches. **Remedy**: run it again; if it holds, unskip it — on a
  fixed fixture rather than the published file, as the dev asked; else measure the tribes' and the hatches' cut.
  **Severity: gênant** — it is the speed chantier's first signal.
- **"The land mask, else the elevation at sea level" is written three times** (review of 2026-11-08, ATLAS-333):
  `sources/mapSources.shorelineMask`, the bake in `core/pipeline/inlineCompute`, and the tribes' cut in the same file. If
  the fallback changes in one, the tribes' land and the map's coast disagree with no test to say so. Not merged: the
  first returns `null` with no elevation, the compute refuses — one shared function in `core/data/landMask` must keep
  both contracts. **Severity: worth knowing** — it only bites in a session whose land mask failed to load.
- **The year's layers' reveal is kept and no longer moved** (2026-11-08, ATLAS-333): the startup used to hide the
  countries, borders, names and events (`MapLayers.setReveal(0)`) and fade them in over the relief; since the splash stays
  until the first map is wholly laid, its own fade is the reveal, and `app/fadeIn` is gone. The `reveal` value stays at 1,
  still multiplied into every year layer's opacity each frame (`scene/layers/frameLayers.ts`, the names', the events',
  the cities' `setReveal`). **Trigger**: a fade wanted on a change of year — it is the seam for it; otherwise, the next
  change to `frameLayers.ts`, remove it whole. **Severity: cosmetic.**
- **An authored year is settled in the worker, so what the settling says lands in the worker's console** (2026-11-08,
  ATLAS-333, review ARCH-001): `core/pipeline/settleYear` warns of a border hand the atlas cannot draw yet, and writes a
  `console.error` for a tribe with no colour — a branch no year reaches (every territory is coloured, the reader refuses a
  claim naming none). Both ran on the page before; now they show in the worker's own console, never in the dialog an
  error owes the reader (`rules/error-handling.md`). **Remedy, with ATLAS-394**: the settling returns its faults as data,
  the page says them. **Severity: worth knowing.**
- **A year's countries, tribes, borders and names keep their buffers on the GPU only** (2026-11-08, ATLAS-333,
  `scene/layers/releaseAfterUpload.ts`): the page's copy is let go once uploaded — a year weighs 54 to 84 MB, and the
  years set aside keep theirs (the page's heap 1.14 GB → 0.62 GB with 1100 shown, measured in Chrome). **What it costs**:
  should the browser lose the WebGL context, three cannot upload those buffers again, and the year's layers would
  vanish until rebuilt — the atlas does not handle a lost context today in any case. **Remedy if it bites**: on
  `webglcontextrestored`, rebuild the year's layers from the sources (`rebuildFills`, `rebuildBorders`,
  `rebuildNames`) and empty the shelf. **Severity: worth knowing.**
- **A preparation that fails lets the bake started beside it finish** (review of 2026-11-08, ATLAS-333, rewritten
  2026-12-15; `loading/stages/political.ts` `prepareYear`): `Promise.all` rejects on the settling, the tribes' measure or
  the image tiles (a description missing or older than the map, a farthest tile that does not come), the year is told as
  failed, but `rebuildTexture` — under its own gate — still hangs its texture. For a year the fills paint that texture
  is the bare terrain, and it is only baked when the bare terrain is not on the relief already: so the map only changes
  when the year on screen was drawn through the grid (the dev panel's _exact fills_ off) **and** the preparation
  failed. **Remedy if it bites**: `Promise.allSettled`, then rethrow the first failure, the bake's winning when both
  fail. **Severity: cosmetic.**
- **The way a year is laid is written twice** (review ARCH-008, same day): `installYear` (`political.ts`) and `layAside`
  (`prepareAside.ts`) lay the year's sources, cuts, fills, borders and events in the same order. A new layer added to
  one must be added to the other. **Remedy at a third copy**: one `layYear`, with the timing and the settling as seams.
  **Severity: worth knowing.**
- **The overlaps are computed at the build; the dev server still computes them in the settling** (2026-11-09,
  ATLAS-399, reviews ARCH-002 and ARCH-001): `bake/overlapsBake` writes `years/<year>/overlaps.json` (1100: 26 pieces,
  12 KB, 4 KB gzipped; ~0.9–1.4 s at the build), the page hands it to the settling, which takes it when its key is the
  year's — checked in the worker, ~13 ms. On the dev server, or for a year retouched since the build, the settling
  computes them, ~1.3 s before the year's first frame. **And the clipping library now ships in the page's chunk**: the
  page's own settling (`loading/yearBorders.settleYearBorders`, the dev panel's _exact fills_ off) reaches
  `settleAuthoredYear`, which imports the overlaps. **Remedy if the bundle matters**: the overlaps computation injected
  into the settling, the worker's given the real one. **Severity: worth knowing.**
- **The hatches are cut again on the page at every rebuild of the fills** (2026-11-09, ATLAS-399, review ARCH-005):
  `scene/political/hatches/mapHatchLayer.rebuildHatches` runs `hatchBuffers` each time, neither cached like the tribes'
  cut nor laid in the worker. A handful of small pieces a year (25 in 1100), not measured. **Remedy if a height-curve
  slider stutters**: keep the last cut in a handle, as `handles.tribeCut`. **Severity: cosmétique.**
- **The host serves a `.bin` uncompressed** — ATLAS-411 (checked 2026-11-10 with `curl -I`, `Accept-Encoding: br, gzip`): the relief
  `europe-dem-z6-1920.bin` leaves the site at its **6.7 MB** raw, no `content-encoding` — Netlify compresses only the types
  it knows as text. The land mask's `.bin` likely the same, not checked. **Remedy**: the bands' own (gzip at the build,
  `DecompressionStream` in the page), or a `Content-Type` the host compresses, set for `*.bin` in its headers — to measure
  first: an elevation grid gzips less well than the bands. **Severity: gênant** for the first visit on a slow connection.
- **The coast is traced at the build since 2026-12-15, the land mask's textures are still made at startup** (CORE-421,
  ATLAS-430): the coast (~2 s of the page's thread, measured under Node) is a file of ~0.25 MB in `core/data/coastFile`'s
  format, read in ~10 ms (`bake/coastBake.ts`, `loading/stages/coast.ts`); on the dev server the worker traces it
  (`traceCoast`); with no mask the page traces the elevation's coast as before. Measured on the built site: the scene
  step 2.6–4.8 s → 0.6–1.5 s. **Its segments stay in `sources.maskCoast` for the session** (~21 MB of objects, review
  ARCH-001, kept: a redraw from the dev panel would trace again otherwise). **Left**: the mask's two textures
  (`scene/relief/landTextures.ts`) still made from the packed bits at the first tint layer, not measured; the
  Cartographer still traces its own coast (`loaders/vectorLayers.ts`, `COASTLINE_TRACE_WIDTH` a literal 5120 where the
  file takes the mask's width — review ARCH-002: to read the same file, `inflatedBody` moves to core, injected).
  **Severity: worth knowing.**
- **The land textures are made once and never remade** (2026-11-12, reviews ARCH-001 · QUAL-001): `scene/landMask.landTexturesOf`
  caches them on the handles; the coastline is retraced at each rebuild. Only the degraded mode can tell them apart — the mask
  asset failed, the elevation threshold standing in, and the dev panel's sea level moved: the coast follows, the tints' cut does
  not. **Remedy if it bites**: key the cache by the mask it was made from and repoint the live and shelved tint materials before
  disposing the old pair. **Severity: cosmétique** (a dev slider in a degraded session).
- **Two things of the land cut checked by eye only** (2026-11-12, reviews QUAL-002 · QUAL-003): no test lays a fragment over water
  (the fixture is all land) nor checks `landAt`'s switch between the two halves; and the texture's texel centres sit half a mask
  cell off the coast's trace grid, a possible half-cell gap between the colour's edge and the coast's ink. **Remedy**: a TypeScript
  mirror of `landAt` tested against the mask's `isLand`; a look at maximum zoom near the split column. **Severity: à savoir.**
- **The coastline imports its render order from the borders' builder** (2026-11-12, review ARCH-003): `waters/mapCoastLayer.ts`
  reads `BORDER_RENDER_ORDER` from `political/borders/mapBorderLayer`. **Remedy**: the render orders in one small module beside
  `layerRoles`, read by both families. **Severity: cosmétique.**
- **A distant country's name is not blurred close up** (2026-11-15, CARTO-447, review ARCH-001): its ink is a third mesh
  group of the name layer (`scene/political/names/nameLayer`, `faintMeshes`), multiplied at its own opacity, outside the
  ink blur's members — the ordinary names soften close up, the distant ones stay crisp, as the tribes' white ink does.
  Close up on India or Africa is rare. **Remedy if it shows**: the faint inks among the blur's members, their opacity kept
  through the blur's image. **Severity: cosmétique.**
- **A building on a map lights every 3D marker of that map** (2026-11-17, ATLAS-434): the counter-light from the camera
  comes on when a kind of `ICON_BUILDING` stands (`scene/events/mapEventLayer`), and the lights are one rig — so in 1100
  the swords and the trebuchet take it too, since the cathedral of Poitiers. Not yet judged by the dev on his screen.
  **Remedy**: lights per kind (a layer of their own for buildings), a line of the epic ATLAS-471. **Severity: à savoir.**
- **The flat drawings are read without mipmaps** (2026-11-17, `icons/billboardMaterials`): sharp from afar, the dev's
  call (« le flou est gênant » → « c'est net »); the cost is that a very thin edge may shimmer as the map moves, on a
  screen of normal density. He saw none on his two screens. **Remedy if it shows**: drawings rasterised at the sizes
  they are shown at. **Severity: cosmétique.**
- **The siege's box is wider than what shows of it** (2026-11-17, ATLAS-469, `meshes/parts.fitInBox`): a moving part is
  counted in the box where it rests before the throw (its `at`) — the sling and the stone laid out — so the trebuchet's
  box is 116 % of an icon's height while it shows 105 tall and 95 wide. Its size was set so it stands as it did.
  **Remedy if a moving model must fill its box**: fit on the parts as their motion places them at rest. **Severity:
  cosmétique.**
- **A city's name under a cathedral or a siege starts a little further** (2026-11-17, ATLAS-469, `icons/crossFade`
  `iconFootprint`): the icon's room is its box's side — 108 % and 116 % of an icon's height, where it was told from the
  model's height before (100 and 105). A pixel or two close up; ATLAS-470 (the room an icon takes) is where it is
  settled. **Severity: cosmétique.**
- **The oriflamme is 49 pieces where a trebuchet is 7** (2026-11-20, ATLAS-477, review ARCH-001; counted on the model:
  49 pieces, 48 of them moving, 1,252 triangles against 332): its cloth is 24 strips, each a motion of its own, and a
  piece is one colour under one motion (`meshes/iconModel.gatherPieces`) — so 49 instanced draws for the kind, whatever
  the number of conquests, 48 placements a frame for each oriflamme, and its shadow redrawn up to fifteen times a second
  with four times a trebuchet's triangles (the entry on the icons' shadows, above). Chosen by the dev on sight (« more
  segments », 24); not measured in a browser. **Remedy if a map of many conquests stutters**: draw the oriflamme's shadow
  once, at rest; then one piece per colour with the strip's index as an instance attribute. **Severity: à savoir.**
- **A shadow's frame does not count where a moving part stands** (2026-11-20, review ARCH-002,
  `shadows/iconShadows.modelExtent`): a moving piece's geometry is kept about its own origin, so the oriflamme's cloth —
  0.93 build units from its staff — is absent from the radius the shadow's tile is framed by; it fits today under the
  frame's floor of 0.7 icon height (about 0.58), by the margin's size and not by a rule. The trebuchet has the same
  blind spot. **Remedy if a longer cloth or a smaller margin cuts a shadow**: the extent read from the pieces as their
  motion places them, widened by how far they move. **Severity: à savoir.**
- **From afar the oriflamme's halo is centred on its staff, not on its drawing** (2026-11-20, review ARCH-003): the flat
  drawing is planted by its staff (`flat/drawing` `standsAt`, the dev's remark of the same day), its square moved
  aside in `billboards`; the halo behind it is posed on the place (`light/haloSquares.withHalos`), so the cloth runs
  0.77 of a width to the right of a halo one width in radius. Said to the dev, who validated the icon. **Remedy if it
  shows**: `withHalos` handed the same shift. **Severity: cosmétique.**
- **The icons' motions do not follow `prefers-reduced-motion`** (2026-11-20, review A11Y-001): the oriflamme's cloth,
  the trebuchet's throw and the swords' and crown's sway run on the frame's clock for every reader, while the camera,
  the splash and the progress bar honour the setting (`app/viewport`, `ui/splash`, `ui/progressOverlay`). WCAG 2.2.2:
  a movement that starts by itself and lasts. **Remedy**: the setting read once at the composition root and handed to
  the markers, each motion given a rest pose — a frozen clock would stop the cloth mid-wave and the trebuchet
  mid-throw — ATLAS-490. **Severity: gênant** for the readers who asked for it.
- **The interface follows the language store, the map's texts and the page's `lang` do not** (2026-11-28, ATLAS-522,
  review ARCH-003): `main.ts` makes `localeStore` for the React interface, and builds the map's translator and sets
  `<html lang>` once from the same starting language. Nothing changes the language today. **Trigger**: the language
  switch, ATLAS-266 — the map's texts (`translate`, the layers' `locale`) and the page's `lang` then read the store.
  **Severity: worth knowing.**
- **A map year before 1 would take the whole interface down** (2026-11-28, ATLAS-522, review ARCH-004): the century
  selector calls `core/time/century.centuryOfYear` on every year of the store while rendering, and it throws on a year
  below 1; the atlas's React root has no error boundary, so the interface would unmount with nothing said on screen.
  No map is before 1100, and the years' format still accepts a year 0 (`known-issues/core.md`). **Remedy**: the error
  screen of ATLAS-394, or the years' manifest refusing such a year at its reader. **Severity: worth knowing.**
- **A year not baked again since its map was retouched does not load on the dev server** (2026-11-28, CARTO-588 /
  EHA-588, EHA-594, EHA-595; rewritten 2026-12-15). Measured then under Node on 1200 covered (274 territories drawn): 58 s
  for the fill cut and the vassals' bands — both removed on 2026-12-15, the countries are image tiles — 22 s for its
  1 007 names, 3.2 s for its overlaps. **Since 2026-12-14 a year without its image tiles is not shown**: their
  description missing, or painted from an older state of the map, fails the year with a message naming
  `pnpm bake:year <year>` and « Générer la texture » (`loading/imageTilesSource.missingTilesMessage`). Once baked
  (ATLAS-598), the dev server serves the year's files while they are newer than the map. **The bar says each of the
  worker's steps** (EHA-595, `loading/workerSteps`) — by steps, their shares estimated, not measured. **Remedy**: the
  conditional display of CARTO-588 — only what is shown is named — if the bake itself grows too slow. **Severity:
  gênant** — a map retouched is not seen until it is baked again.
- **The territory's banner is drawn over everything, a mountain included** (2026-12-01, ATLAS-611, `app/viewport.drawOver`):
  it stands in the overlay, a scene drawn after the map with its depth cleared and its own lights (the dev: it was drawn
  under the names, the borders and the cities, and dark under the icons' lights). So a ridge between the camera and
  the territory's centre never hides it. Wanted for a banner the reader asked for; worth knowing if anything else is
  ever put in the overlay. **Its darkened ground is not in the overlay** (`scene/banner/bannerSoil`, 2026-12-01; the
  shadow it replaced is ATLAS-612): it lies on the relief in the map's scene — so a ridge may hide the ground of a banner
  it does not hide, and the ground is drawn under the names where the banner is drawn over them. **Severity: worth
  knowing.**
- **The site's bar height is written by hand for the title band to hold under it** (2026-12-03, ATLAS-616,
  `ui/styles/theme.css` `--atlas-site-bar-height`, 54 px — 50 folded, in `page.css`): the band is sticky at the bar's
  bottom less the overlap, and a stylesheet cannot read the bar's real height. A bar made taller or shorter leaves the
  band a few pixels off where it starts, a jump as the page scrolls. **Same for `--atlas-site-stuck-height`** (180 px),
  what the bar and the band cover, by which a focused link is scrolled clear of them (review A11Y-001): a taller band, or
  a title on two lines, may leave a link half under it. **Remedy**: change the tokens with the bar and the band; or one
  sticky wrapper around the bar and the band, which needs the band out of the page's route into the site's frame.
  **Severity: worth knowing.**
- **After a blocking failure, the loading screen keeps turning and keeps saying it is busy** (2026-12-03, ATLAS-523,
  reviews A11Y-002 and A11Y-004): the screen stays up by design (never a half-made map) and the failure's notice is laid
  over it, but nothing in the store says a load failed — so the Λ spins, the pictures turn every five seconds and
  `aria-busy` stays true with nothing loading (WCAG 2.2.2 for the readers who did not ask for less motion). And the
  step is read twice (the bar's name and its line), the end of the loading is not announced — the shared
  `LoadingProgress`, so the cartouche too. **Remedy**: with the error screen of ATLAS-394 — a failure written to the
  store stills the screen and its turn; the bar named once, the step said politely. **Severity: worth knowing.**
- **Safari paints nothing through a mask whose radial gradient ends at nought** (2026-12-05, ATLAS-646, seen by the dev
  on the site, on iOS and on the Mac): the frame's paper (`ui/styles/frame.css`, `.fr::before`) is cut by four radial
  gradients, one a corner, and a frame with no notch gave them `transparent -0.5px, #000 0px` — painted whole by
  Chrome, not at all by Safari, so every window without a notch lost its ground. The stops are now never negative and
  half a pixel apart (`--fr-cut`, `--fr-full`). **No test holds it**: no test environment draws a mask, and reading
  the sheet needs Node's types, which `ui` does not have (review QUAL-001). **Remedy if it comes back**: a test
  reading `frame.css` for the two declarations, once `ui` has `@types/node`; and **any new mask or gradient with a
  computed stop is looked at in Safari** before it ships. **Severity: worth knowing.**
- **In Safari the windows' shadows still misbehave around the list of the centuries** (2026-12-05, ATLAS-646, the dev
  on the built site: *"ça déconne toujours, mais moins qu'avant … on verra plus tard"*): the frame's shadow is a filter
  running past its box (`ui/styles/frame.css`, `--atlas-window-shadow`), and when the box started or stopped moving
  Safari left the shadow on the map, or drew it without its sides (his captures). The list's frame wears no shadow
  in Safari since (`interface.css`, an `@supports` only Safari's engine reads — from memory, not from a source);
  what still shows was not captured — the capsule keeps its own filter shadow. **Not reproduced outside the atlas**:
  two test pages with the real markup and sheets over an animated WebGL canvas showed nothing, so the cause is not
  proved. **Left open by the dev's call.** **Remedy to try next**: the shadow as a `box-shadow` on the paper where a
  frame has no notch, a filter only where the shape needs it. **Severity: cosmétique.**
- **A map's generated file weighs 1.6 to 2.2 MB on the wire** (2026-12-05, ATLAS-638; measured before the tribes'
  vertices were shared, 2026-12-15, which lightens it): `year.ready.bin`, beside the names, the overlaps and the image
  tiles, downloaded the first time a device opens the map (`fills.tiles.bin`, 4.1 to 5.0 MB more, is no longer written
  since 2026-12-15). On fibre it is a fraction of a second; on a phone over 4G it may cost more than the computation it
  replaces on a fast machine — the dev's choice, the target being a recent Mac on fibre. **And untested on Safari**: the
  file is inflated by `DecompressionStream` (Safari 16.4 and after); on an older one the page computes and says the
  generated map is not up to date. **At the site's build the overlaps are computed once a map** since 2026-12-14
  (`bakeYearOverlaps` keeps them under the key of the year's files; the overlaps, the year settled and the image tiles
  ask for them). **Severity: worth knowing.**
- **On the map, ctrl+wheel and a pinch zoom the map, not the page** (2026-12-06, ATLAS-649, the dev's decision; reviews
  A11Y-001 · A11Y-002): a trackpad's pinch arrives as a ctrl-wheel and cannot be told from a mouse's, so both zoom the map
  (`controls/mapControlsPinch.ts`), and `touch-action: none` on the canvas keeps the browser's own pinch off it. The page's
  zoom stays on ‹cmd/ctrl +› and ‹−›, and pinching over the interface (WCAG 1.4.4 met by the keyboard). **What it costs**:
  a reader who magnified pages with ctrl+wheel over the map now zooms the map; and **on a touch screen, zooming the map
  out has no single-pointer way** (WCAG 2.5.1) — the double tap only flies in; before ATLAS-649 the map could not be
  zoomed by touch at all. **Remedy**: zoom buttons in the interface, an idea on the board (ATLAS-650). **Severity: worth
  knowing.**
- **A map's prepared file is at version 10 since 2026-12-29** (`core/pipeline/readyYear.READY_YEAR_VERSION`; 10 since a
  people and its vassal peoples are one ground from afar, `peopleStages`, the Khazars of 800; 9 since a
  vassal tribe says the level it is drawn from, ATLAS-828 — the image tiles painted before keep a band round it from afar
  and are not refused: `bake:year`; 8 since a
  hatch's band depth is chosen from its painted stripes only, PR #9 — a file of 7 may give a piece its uncoloured
  territory's band; 7 since an
  uncoloured territory lays an empty stripe in a hatch, CORE-486 — a file of 6 left such a piece unhatched; 2 since
  CARTO-665, 3 its opacity on 2026-12-08, 4 since ATLAS-566 — the borders stop at the relief's frame, a file of 3 holds
  lines run out over the margin; 6 since the tribes' vertices are shared, `tribePatches` through `indexFill`, their
  indices written as differences — a file of 4 holds three vertices a triangle, 2.07 million for 1400's tribes where 350,551 are distinct): it carries each border
  group's ink, weight, opacity and close-up pattern. A
  `year.ready.bin` written before is refused, said, and the page computes the map itself — slower — until « Générer la
  texture » or `bake:year` writes it again; the site's build writes it anew (the version is in each map's fingerprint).
  **Severity: à savoir.**
- **The countries are image tiles since 2026-12-14** (ATLAS-635, `8d3c48fa`; `files/plans/atlas/image-tiles.md`): the
  triangles' cut, `fills.tiles.bin`, `bands.bin` and `bands.tiles.bin` were removed on 2026-12-15 (step 2b; their entries
  archived). **Three things to know**: (1) **on the dev server a map shows only once painted** —
  `pnpm bake:year <year>` or « Générer la texture », ~1 to 4 min a map — else the year fails, the command named (the
  dev's call); (2) **a decoded picture's alpha is lost in Safari** (measured, Safari 26.5 multiplies the colour by it):
  a tile's alpha is always 255, never carry data there — and a distance is told only up to `IMAGE_BAND_KM`, derived from
  the widest band of `data/vassalBand` since 2026-12-14 (clamped short of it, whole countries came out darkened); (3) **each map kept ready holds its farthest tier on the GPU,
  ~21 MB** (`main.ts` `TILE_CAPACITY`, 145 tiles, the store refuses past 255) — tiles of 256 px for that tier would make
  it a quarter. **Severity: worth knowing.**
- **Close up, the fine tiles do not cover the whole view: the coarse tier shows in patches, other ones at each try**
  (2026-12-15, seen by the dev on his dev server, 1200 to 1400, tilted views; the image tiles' step 2, online since
  2026-12-15 — not the day's changes). **Measured** (1400, out of the browser, the default camera, a 1430 × 880
  screen): a frame wanted the tier asked for and the one above over the bounding rectangle of the camera's footprint, a
  tile of margin around — **up to 240 tiles from the stop 0.8**, against **40 of room** (`main.ts` `FRAME_TILES`); past
  the room `tileCache` `place` returns `false` and the coarse tier stays, which tiles miss depending on their order of
  arrival. **Fixed, seen by the dev on the built site the same evening** (ATLAS-635): `tileFrame.wantedTiles` chooses each tile at the
  tier its distance to the camera calls for — a tile is split while one of its pixels spans more than one screen pixel
  (`TEXEL_PX`), never finer than the zoom's tier, within a budget of 80 (`FRAME_TILES`; a view that would want more
  takes its far side coarser): at most 61 on that screen, 79 on a taller one; store 185 tiles, ~185 MB on the GPU.
  The camera's eye and focal length reach it through `LayerContext.groundView`. **What is left**: the coarse tier shows
  first, then the fine tiles land — no margin around the footprint, so a tile entering the frame comes after it; the
  loading bar came back at times on the dev server, not on the built site. **Severity: cosmetic** — to look at online.
- **The bare terrain is a picture baked by the build since 2026-12-15** (`bake/terrainImage.ts`, `loading/stages/bareTerrain.ts`):
  the worker's 4.2 s bake (Node, supersample 2, 13.4 Mpx) replaced at the startup by a WebP of ~0.65 MB, decoded off the
  thread — measured on the built site, the texture step 8 to 60 s (a loaded machine) → 2 ms. **Three things to know**:
  (1) **the picture is closed once on the GPU** (`scene/relief/terrainTexture.wrapBareTerrainImage`, ~54 MB freed): a lost
  WebGL context could not upload it again — the same trade as the year's buffers above; remedy, on
  `webglcontextrestored`, bake in the worker; (2) **a picture that does not come is baked in the worker, said by a
  `console.warn`** — the same pixels, 4 s slower; **the coast the same** (`stages/coast.ts`: the file, else the worker,
  else the page, each step a `console.warn`, reviews ARCH-003, QUAL-003); the coder's call with the dev remote (review ARCH-003, QUAL-004: a
  `console.error` and a notice of a degraded mode are the alternative), **his to confirm**; (3) the dev server has no
  picture and bakes as before. **Severity: worth knowing.**
- **The vassals' bands follow their displayed suzerain again, not their colour** (2026-12-16, ATLAS-735, seen by the dev in
  1100 and 1200): the tiles measured a band to the edge of a block of one colour, so the Empire's duchies of 1100 (241
  territories, 89 colours) lost theirs; `core/pipeline/imageTiles.groupLevelsOf` groups by `HomageLevels.ancestorAt`, the rule
  of the fills before the tiles (ATLAS-603), and the tiles in frame are split down to the tier of the level shown
  (`tileFrame.wantedTiles`'s floor). **Two things to know**: (1) when the budget of 80 runs out, the far side keeps a
  coarser tier and its suzerains' bands only (review ARCH-004, tested); (2) **the dev server's `.baked/` tiles painted
  before keep the old bands** — judged fresh by their date, not by `BAKE_VERSION` (review ARCH-001): `pnpm bake:year
  <year>` or « Générer la texture » for each year. **Severity: worth knowing.**
- **A cut computed ahead is closed by its owner on every exit but a throw, and the register closes nothing it lets go**
  (2026-12-20, reviews of the fixes of PR #7, QUAL-001 · ARCH-001): since PR #7 a cut has one owner — the register,
  then the change that takes it (`computedYears.holds`) — and the owner closes its farthest tiles' pictures when the
  year is overtaken, given up, or computed under settings that changed (`discardCut`). **Two paths still drop them
  unclosed**: a throw after the take (`releaseGrid`, `prepareYear`, `settle`… — the year failed), and the register's own
  `keepOnly` / a `take` under another stamp, which delete an entry without closing what it resolved to. They are
  `ImageBitmap`s, reclaimed by the browser's collector — heap held for a while (the farthest tier, ~21 MB a map), not a
  permanent leak. **Remedy**: a close hook on the register for what it lets go, closing only an entry it still holds and
  only once settled; and a `try` around the taken cut until `primeWorkerCut` hands it to the layer, never after (the
  layer then owns it). **Also open** (Copilot, PR #7): with the dev panel's _exact fills_ off, a change given up while
  its bake is pending may still hang that bake's texture — the bake's own gate, the entry « A preparation that fails »
  above. **Severity: à savoir.**
- **Une carte réenregistrée après sa texture est recalculée à chaque ouverture, sur le serveur de développement** (26/12) : `bake/bakedYearsServe` ne sert un fichier de `.baked` que s'il est plus récent que la carte ;
  le Cartographe a réécrit 1400 deux minutes après la fin du calcul, contenu identique, et l'atlas a repris 4,5 s de calcul par visite. Le signe : une mesure `atlas year <année> settle`, ou « not prepared by the build » en
  console. **Un commit fait la même chose** (28/12) : lint-staged remet en place les fichiers modifiés hors du commit, donc les cartes changent d'heure sans changer de contenu, et 1400 ne s'ouvrait plus ; comparer les empreintes, puis redater `.baked/years/<année>` (`touch`).
  **Remède** : « Générer la texture » après le dernier enregistrement ; dans le code, comparer le contenu et non l'heure. **Sévérité : gênant.**
- **Le relief nu est recalculé à chaque chargement sur le serveur de développement** (26/12) : 8 à 29 s mesurées, avant toute année ; en ligne il est préparé au build (`bake/startupFiles.ts`). **Remède** : le garder dans
  `.baked` comme les années. **Sévérité : gênant.**
- **Les noms de villes se chevauchent à moyenne distance quand une carte en a beaucoup** (29/12, 800 et ses 462 villes) : rien n'écarte deux noms qui se touchent (`scene/cities/cityMarkers`) ; la transparence avec la distance n'agit qu'en haut de
  l'écran. Le dev a réglé 800 en cachant 205 villes. **Remède si une autre carte le montre** : n'écrire un nom que s'il a la place. **Sévérité : à savoir.**
- **Une ville lointaine reste à l'écran sous le contraste lisible** (29/12, ATLAS-830, revue A11Y-001) : à demi effacée, son nom tombe entre 2:1 et 3:1. C'est la transparence progressive voulue par le dev ; s'approcher la rend entière.
  **Remède s'il y revient** : arrêter la pente à un plancher lisible. **Sévérité : cosmétique.**
