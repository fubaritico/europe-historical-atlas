# cut-bench — what a year's fills cost to cut (ATLAS-635, ATLAS-638)

Five benches run under Node on the functions the atlas's worker calls. Each takes **a folder of years** — one folder a
year, holding `registry.json`, `territories.json` and `borders.json` — then the years to read. The atlas's own is
`packages/atlas/public/years`; a folder of links lets a drawing that is not a published year be measured under a
number of its own.

Run from the repository root, under Node 24:

| bench | measures | run |
| --- | --- | --- |
| `loadBench.ts` | a year's load, step by step: read, settle, cut, bands; its triangles and its weight once laid | `packages/atlas/node_modules/.bin/tsx files/spikes/cut-bench/loadBench.ts packages/atlas/public/years 1100 1200 1300` |
| `tileBench.ts` | the cut tile by tile, for tiles of 32 to 256 cells: each tile's time, and whether the tiles' triangles are the whole cut's | same arguments |
| `hotCells.ts` | the cells holding twelve edges or more, the slowest first, with their territory — where a knot of points is | `… hotCells.ts packages/atlas/public/years 1200` (one year) |
| `coarseBench.ts` | the cut of 1100 and 1300 on coarser grids of the relief, 1280 to 32 | `… coarseBench.ts packages/atlas/public/years` |
| `yearTileBench.ts` | a year cut **and measured for its bands** tile by tile: the preparation, the tiles of a frame around Lyon, the same again, then the rest | `… yearTileBench.ts packages/atlas/public/years 128 1300 1200 1100` (the tile's cells, then the years) |

The figures of 2026-12-04 are in `files/plans/atlas/tiles.md`. One pass each: a figure moves by a third from a run to
the next, so compare orders of size, or run it several times.
