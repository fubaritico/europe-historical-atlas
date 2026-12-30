# The map in image tiles — a change of date that only swaps pictures

> The dev, 2026-12-14, 2 h: a map not prepared takes 1.3 s on the site and worse in local — _« il y a un truc qui est
> fondamentalement mal fait … c'est pas un jeu vidéo »_ — and, of the tiles refined with the zoom: _« c'est ce qu'il
> faut faire »_, then _« on y va, 1, 2, 3 »_. It carries on `tiles.md` (ATLAS-635): **the same pyramid, one tier per
> zoom stop, the same tiles aligned on the relief's cells — but a tile is a picture, not triangles.**

## Why — measured on the site, 2026-12-14 (1100 → 1400, an automation tab, the files in Chrome's cache)

| what                                       | time    | nature                                   |
| ------------------------------------------ | ------- | ---------------------------------------- |
| the year's territories, borders, registry     | 414 ms  | the host asked again (`max-age=0`)       |
| the files the build prepared               | ~290 ms | the host asked again, a second wave      |
| the cut in frame, in the worker            | 325 ms  | building triangles                       |
| laying the fills and the lines on the page | ~350 ms | building and uploading ~60 MB of buffers |
| the names                                  | 243 ms  | a third wave, after the map              |

The two first and the last are fixed by steps 1 and 2 (`bake/mapsFolder.ts`, `loading/earlyFiles.ts`). **What is
left is the design**: every map is still made in the reader's browser — its outlines cut into ~870 000 triangles laid on
the 3D relief, ~60 MB on the GPU per map — which is why only three maps can be kept ready. An online map draws its map
once, at the build, in pictures; the page lays them. The tiles of `tiles.md` kept the triangles: the error to undo.

**The objection, and why it no longer holds**: on 2026-10-16 the fills left the baked texture for exact triangles,
because a picture's edge was a staircase at the relief's resolution (one texel ~2 km). A tile pyramid gives each zoom
stop its own resolution, and the closest tier can be as fine as needed — the size on the wire is what is measured.

## The design

1. **One political picture per tile and per tier**, made at the build (`bake/`), beside the year's files in the maps'
   folder. Not colours: **what each pixel belongs to**, so one picture serves every setting of the palette —
   - **the territory's index** at the tier's display level (two bytes): its tint, its suzerain's at that level, its
     tribe's or vassal's band, all looked up in a small table per year (`year.ready.bin` already holds them);
   - **the distance to the nearest edge** (one byte, signed, clamped to the widest band, 12 km): the shader draws the
     edge where the distance crosses nought, so the edge stays sharp between two pixels, however close the camera —
     and the vassals' and tribes' bands come out of the same byte (today `pipeline/vassalBands` per vertex);
   - **the overlap's index** where two territories share ground (one byte), for the hatches already drawn by the shader.
2. **Laid by the relief itself**: the relief's shader reads the political picture of the tile under each fragment —
   the tiles of the tier in frame in one `DataArrayTexture` (three 0.186, `src/textures/DataArrayTexture.js`: one
   layer a tile, uploaded layer by layer with `addLayerUpdate`), and a small table giving each tile's layer. The fills'
   meshes, their cut and their 60 MB go; a map on the GPU is its tiles in frame.
3. **A change of date swaps the layers**: the tiles in frame of the new date are fetched (already in the browser's
   cache after a first visit, step 1), uploaded, the table rewritten — no cut, no buffer built. Never a hole: the
   former date's layer stays until the new one is in.
4. **The borders stay lines** for this step (built at the build, `year.ready.bin`), the names and the events as they are.
5. **The cache counts tiles** — pictures of a few tens of kB, so dozens of dates fit where three maps did.

## Step 3a — the trial on 1400 (before anything is replaced)

A script under `files/spikes/image-tiles/`, not the atlas: the closest tier of 1400 baked into pictures over a region
(Lyon to the Rhine), then **one page that lays them on the relief** beside today's fills, switch on a key.

- **Measured**: the bytes of a tile and of the whole tier (PNG, lossless — an index cannot be compressed with loss),
  the build's time, the upload of a tile.
- **Judged by the dev on his screen**: the edges and the bands at the closest zoom, against today's.
- **Settles**: the tier's pixel size — proposal for the closest tier: tiles of 32 cells (~240 km a side) at 512 px,
  ~470 m a pixel, about one screen pixel at the closest zoom (~0.4 km, `tiles.md` § 0); ~1 500 tiles over Europe, of
  which the 15 to 30 in frame are fetched — and whether the distance byte is enough for the bands.

**Measured, 2026-12-14, 3 h** (`bakeWindow.ts 1400 4.0 9.0 45.3 49.0 16`; the trial's layer,
`scene/political/imageTiles/`, ‹ i › on the dev server): 3 × 3 tiles of 512 px, **0.457 km a pixel**; a tile **61 kB
at the median, 91 kB at most**; painted and measured in ~18 ms a tile under Node; **the nine laid on the relief in
3 ms**. At the dev server's closest framing the tiles and today's fills are indistinguishable on a crop of 360 × 200
px — the edges, the bands, the relief under them (captures shown to the dev). Not yet: the borders' lines stay the
fills', the lakes are cut by the land mask in both.

**The whole pyramid of 1400, measured the same night** (`core/pipeline/imageTiles`, `bakeYear.ts 1400`): tier 0
21 tiles, 365 kB, 0.9 s; tier 1 72, 1.2 MB, 2.7 s; tier 2 218, 3.4 MB, 6.2 s; tier 3 776, 9.0 MB, 22 s — **13.9 MB
and 32 s a year**, of which a view reads its frame alone: **the whole of Europe from afar, 365 kB**. On the dev
server, the four tiers followed the camera (‹ i ›): from afar and at the second stop, the same map as the fills', 47 to
60 frames a second. **A trap met**: a PNG read through a canvas comes back premultiplied by its alpha, and the alpha
holds a distance — `0` on every edge — so every edge pixel lost its territory; the tiles are read byte for byte
(`scene/political/imageTiles/pngRgba.ts`).

If the trial passes: the tiers above it, then the atlas's fills replaced, one ticket a step (his rule of 2026-12-04).

## Step 2 — the page lays the tiles (2026-12-14, afternoon)

Built: the countries of every year are laid from its tiles, on the site and on the dev server; the triangles of the
countries are no longer cut nor laid (`loading/stages/yearFills`, `frameFirst`, the fills' and bands' sources gone).

- **One store of tiles for every map** (`imageTiles/tileCache`): 145 tiles of 512 px on the GPU, ~145 MB (none in the
  page since step 2c) — whatever the number of maps; each map opens a page in it, and **keeps its farthest tier** (its net, 21
  tiles, ~21 MB) while it is kept ready: the room is counted from the maps kept (the one shown, three aside, one being
  prepared) and the tiers in frame (`main.ts`). The triangles cost ~60 MB a map, three kept. **What it costs**: the net
  is what bounds the maps kept ready, ~21 MB each — tiles of 256 px for the farthest tier would make it a quarter.
- **A change of date**: the description (`tiles.json`) and the farthest tier (1400: 21 tiles, 365 kB) are fetched with
  the year, so it is never shown without its countries; the frames then fetch the tier the zoom asks for and the one
  above it, under the camera (`imageTiles/tileFrame`), in the real frame loop (`mapLayers.frame`), a tile landed
  asking for a frame.
- **The dev's decisions, 2026-12-14**: _a map without up-to-date tiles is not shown_ — on the dev server too: the
  description missing, or painted from another state of the map, fails the year, its message naming `pnpm bake:year`
  or « Générer la texture »; _a tile that does not come is tried again_, the tier above shown meanwhile, each failure a
  `console.error`; three network failures, or one unreadable file, and the tile is given up and the reader told. He
  chose the window with « Réessayer » (ATLAS-395, not built): until it is, a notice, as every failure after the first
  map.
- **Left for the next step** (2b, done on 2026-12-15, below): the triangles' code in `core` and the build
  (`fillTileCut`, `bakedTileFills`, `bakedTileBands`, `fills.tiles.bin`, `bands.bin`, the worker's laying), now read by
  nothing.

## Step 2c — the browser decodes, the alpha carries nothing (2026-12-14, evening)

Measured after step 2 (an automation tab on the dev server, 1200 → 1400 by the list): **0.8 s** — files 171 ms, prepare
303 ms, fills 203 ms, borders 120 ms; a neighbouring century 3 to 7 ms. The tiles' JavaScript decoding was most of it:
**37 ms a tile, 0.7 s for 1400's 21 farthest** (under Node). The browser's own decoder (`createImageBitmap`) and a
direct upload: **14 ms and 15 ms for 21 tiles** (a synthetic tile in Chrome — an order of magnitude, not a figure).

- **Safari multiplies the colour by the alpha** — measured on the dev's Mac (Safari 26.5, a test page): every pixel whose
  alpha was `0` or `1` lost its colour; Chrome kept the bytes. **The dev's call**: the tiles' format changed rather than
  two decoders kept — each pixel packed in its three colours, its alpha always `255`: the territory's index plus one on
  12 bits (4 095 territories a map — the painter refuses more, naming the count), each distance on 6 bits (~190 m a step,
  the closest tier's pixel ~470 m). `IMAGE_TILES_VERSION` 2; every map painted again once.
- **No copy in the page**: the tiles' texture is only allocated on the GPU (`dataReady` false); each tile goes there as
  the browser decoded it (`app/tileUpload`, three's `copyTextureToTexture`), and the picture is let go. The page's
  145 MB copy is gone.
- The exact reader of the PNG moved to the build (`bake/pngRead.ts`): it proves what the build writes.
- **The bands, put right the same evening** (the dev's captures, in Chrome: the Teutonic Order grey in patches, France
  mottled — a defect of step 2, not of the decoding: the tiles on the GPU were read back byte for byte equal to the
  files). Two causes: the distances were clamped at 12 km while a sovereign's band is 20, so a sovereign's whole ground
  read as standing in its band and was darkened where its vassals' was not; and at level 0 a vassal was given a vassal's
  band where the fills gave every territory a sovereign's (it wears its sovereign's block there). Now the distances run to
  the widest band (`IMAGE_BAND_KM` from `data/vassalBand`, ~320 m a step), and the shader mixes the two levels' bands as
  the fills did. `IMAGE_TILES_VERSION` 3; every map painted again once. Proved on the dev server against the site, the
  same camera: with the band switched off on the GPU, the two maps were the same.

## Step 2d — what a change of date still cost, and the tribes and the names lightened (2026-12-15)

Measured on the site after step 2c (a headless Chrome, `files/spikes/headless-shots/steps-year-switch.mjs`): **1100 →
1400 with nothing in cache, 1.56 s** — the prepared file `year.ready.bin` 3.3 MB of the 4.4 on the wire, ~0.6 s of
network; **the same with every file in cache, 0.67 s** of computation; a neighbour already prepared, 0.09 s.

- **The tribes were still triangles, three vertices each** (`tribePatches`): 2,071,443 vertices for 1400's eleven
  tribes, 350,551 distinct — six to a grid node; 41 MB inflated in the page, laid on the relief vertex by vertex and
  uploaded. Now shared by `indexFill`, as the fills' were since ATLAS-333: each vertex measured, filed, laid and uploaded
  once, the triangles drawn by index. The prepared file's indices are written as their differences (small, they gzip):
  **`year.ready.bin` of 1400, 3.3 MB → 1.9 MB**. `READY_YEAR_VERSION` 6, in every map's fingerprint, so every map is baked
  again once.
- **The names' median height** (`nameGeometry.flatten`) sorted each name's samples with a comparison function:
  168 ms of the change to 1400. A selection (`core/utils/median`) gives the same value without the sort.
- **Measured on an unminified build served locally** (no network, not the site's figures): 1100 → 1400 with nothing
  prepared **0.56 s**, with the files in cache **0.42 s**. What is left: the uploads to the GPU and the shaders'
  compilation (~0.17 to 0.27 s, native), the ground sampled under the names (~0.11 s).
- **Next, if the dev wants it**: the tribes painted into the tiles too — their limit's band and its wave, their colour
  spilling past the outline but not over a neighbour, need a picture of their own per tile; judged on his screen.

## Step 2b — done (2026-12-15)

What only served the countries' triangles and their per-vertex bands is gone. **Core**: `fillTileCut`, `bakedTileFills`,
`bakedTileBands`, `bakedBands`, `tileFillBlock`, `fillTileRanges` (its `GroundRect` moved to the atlas's
`imageTiles/tileFrame`); the worker's `layFills` command (`mapCompute` `FillCompute`, `inlineCompute`, `workerCompute`,
`computeServer`, `computeProtocol`); in `fillBuffers` the request, the tiles and the build's distances; in `vassalBands`
`vassalBandCut` and `prepareYearFills`. **Atlas**: `fills/fillLayer` (its `FILL_RENDER_ORDER` moved to `tintOnRelief`),
the fill shader's vertex and fragment stages (its band GLSL stays, read by the hatches and the tiles). **Build**:
`bake/bandsBake` — `bands.bin`, `bands.tiles.bin`, `fills.tiles.bin` no longer written nor served; the bake's steps are
four (`names`, `overlaps`, `ready`, `images`), the Cartographer's window with them; `BAKE_VERSION` 2, so the stores of
baked maps paint every map again once. **Kept**: `fillBuffers` and `cutYearFills`, which lay the hatches;
`fillTriangles` and `indexFill`, which cut the tribes.

## At scale — hundreds of maps (REPO-731)

The dev, 2026-12-14: _« on a 2000 ans, il faut qu'on puisse mettre autant de cartes qu'on veut entre les siècles »_ —
100 to 200 maps and more. The build, the publication and the reader's cache must cost only what changed: an address of
files per map drawn from its content, a store of the maps already painted, and where that store lives (the GitHub
Actions cache, Cloudflare R2, or Netlify itself) — the constraints by volume and the three ways are on REPO-731.

## Open, his to decide

- **Whether all the maps are kept ready** once a map weighs its tiles in frame — the window of three of 2026-11-08 was
  set by the 60 MB a map; with pictures, the cache in tiles of `tiles.md` § 4 replaces it.
