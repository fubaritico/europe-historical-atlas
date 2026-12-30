# Spikes & experiments — catalog

> Exploratory code lives **here** (in `files/`), not on the assistant's scratchpad — so it's **kept,
> reviewable, reusable, and reworkable**. Each spike is a small self-contained experiment that de-risks
> one question or demonstrates one technique. When a spike graduates into the real app, it moves into
> `src/` (or `tools/`) and its entry here is marked _graduated_.

## Convention

- One folder per spike: `files/spikes/<name>/`.
- Each spike has its own `README.md` (what it probes, how to run it, what we concluded) + the code.
- Prefer standalone, dependency-light scripts (Node ESM). No coupling to the app.
- Runnable from the repo root; outputs go under the spike folder (or `files/resources/…`).
- Keep it readable — the point is to **learn from and rework the code**, not just get a result.

## Catalog

| Spike | Question it probes | Status |
|-------|--------------------|--------|
| [`fetch-dem`](fetch-dem/) | Can we source a **georeferenced heightmap** programmatically (Terrarium tiles, no key), and does it look better than `europeelevation.png`? | **done** ✅ (adopt it; gamma curve needed) |
| [`fetch-ohm`](fetch-ohm/) | Can **OpenHistoricalMap** (CC0) replace the GPL-3.0 border source — do OSM-style boundary relations assemble into rings, and is coverage sufficient? | **done** ✅ (assembly 98.8 %, no unclosed rings; coverage good from ~1700, unusable at 1500) |

| [`terrain-bitmap`](terrain-bitmap/) | Can the atlas's **painted terrain texture** be baked outside the browser, so the Cartographer's interface can be designed over the real backdrop? | **done** ✅ (2560×2328 in 1.8 s, project defaults, no new dependency) |
| [`coastline-volume`](coastline-volume/) | How many points must the Cartographer redraw on every `pointermove` of a pan — and does the coastline have to be **chained** into contours rather than drawn as loose segments? | **graduated** ✅ (95 212 segments → 2 029 contours at the atlas's resolution: 47× fewer sub-paths, half the points, and the prerequisite for `s02`'s sub-path insertion) |
| [`city-sources`](city-sources/) | How large was each city of a year — three open demographic sources (Bosker 2013, Buringh 2021, Chandler via Reba 2016) side by side, one column a source, never averaged? | **in use** (informs the cities' importance, ATLAS-295) |
| [`name-fixture`](name-fixture/) | Does a change of the countries' names' construction make them better — measured on six frozen countries of 1100 rather than by eye across the map? | **in use** (feeds `core`'s `namePlacement.fixture.test.ts`) |

| [`cliopatria-import`](cliopatria-import/) | Can **Cliopatria** (CC BY 4.0, the data YearMaps runs on) open in the Cartographer as a year, to be looked at and retouched? | **first run** (1100: 106 territories, schema and assembly pass; coarser than the dev's 1100) |
| [`headless-shots`](headless-shots/) | Can the dev be shown what a change does on the map, or on a bench, without his screen being touched — a headless Chrome photographing a page at a place and a zoom? | **in use** (the captures sent before a push, 2026-11-17 and 18) |
| [`cut-bench`](cut-bench/) | What does a year's load cost, step by step — and where does the fills' cut spend its time, by tile and by cell? | **in use** (the measures of the tiles' plan, ATLAS-635 and ATLAS-638, 2026-12-04) |

_(Add a row per new spike. Mark `done` / `graduated` / `dropped` as they evolve.)_
