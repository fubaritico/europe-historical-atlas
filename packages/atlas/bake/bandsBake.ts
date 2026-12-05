/**
 * **The build's bands** (ATLAS-407, the dev, 2026-11-10): every year of `years/index.json` has its fills cut and measured
 * here, once — each banded vertex's distance to its polity's outline and to its realm's — and written into the site as
 * `years/<year>/bands.bin`, so the page lays them instead of measuring, 0.8 to 1.6 s a map
 * (`files/plans/atlas/band-distances-at-build.md`). **Only at `vite build`**: the dev server has no build and measures.
 * The files go into the site only, never into `public/` or the repository. The overlaps' twin (`overlapsBake.ts`).
 *
 * **And the same distances filed by tile** (ATLAS-638), `years/<year>/bands.tiles.bin`: the year cut tile by tile, each
 * tile's distances a block of its own, so the page can lay the tiles the reader looks at before the rest of the map is
 * cut (`files/plans/atlas/tiles.md`). Written beside `bands.bin`, which the page still reads until it lays by tile —
 * one more measure of the year at the build until then.
 *
 * **The page's own cut**: the year read by its chain (`readYearOnDisk`), its regions flagged by `vassalBandCut`, cut on
 * the relief's grid at its default subdivision (handed in by the config) — what `prepareYear` cuts — so the vertices are the page's.
 *
 * **Gzipped here, by the build**: the host serves a `.bin` as it is, uncompressed (checked on the site, 2026-11-10: the
 * relief's `.bin` leaves at its 6.7 MB), so a year's 0.9 to 1.2 MB would cross the network whole; gzipped, 300 to 400 kB.
 * The page inflates it (`loading/bakedBandsSource`).
 *
 * **And everything a change of map computed** (ATLAS-638, the dev, 2026-12-05: *"everything must be generated ahead"*):
 * `years/<year>/fills.tiles.bin`, the fills cut and measured, tile by tile, each tile gzipped alone
 * ({@link bakeYearFillsByTile}); `years/<year>/year.ready.bin`, the year settled and its tribes measured
 * (`readyBake`). The plugin keeps its name, `bandsBake`, until the years' files are listed in one table.
 *
 * A year that does not read stops the build: the page would refuse it too.
 */

import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

import { parseHeightmapMeta } from '@europe-historical-atlas/core/data/heightmap'
import { parseYearManifest } from '@europe-historical-atlas/core/data/yearManifest'
import { bakedBandsPath, encodeBakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import {
  bakeYearTileBands,
  bakedTileBandsPath,
} from '@europe-historical-atlas/core/pipeline/bakedTileBands'
import {
  bakeYearTileFills,
  bakedTileFillsPath,
} from '@europe-historical-atlas/core/pipeline/bakedTileFills'
import { readyYearPath } from '@europe-historical-atlas/core/pipeline/readyYear'
import {
  cutYearFills,
  prepareYearFills,
  vassalBandCut,
} from '@europe-historical-atlas/core/pipeline/vassalBands'

import { meshVertexGrid } from '../src/scene/relief/reliefMesh'

import { bakeReadyYear } from './readyBake'
import { readJson, readYearOnDisk } from './yearOnDisk'

import type { GeoBounds } from '@europe-historical-atlas/core/geo/mercator'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { VassalBandCut } from '@europe-historical-atlas/core/pipeline/vassalBands'
import type { Plugin } from 'vite'

/** The folder of the years in the atlas's output — the page reads them under its base, `/atlas/years` on the site. */
const OUTPUT_YEARS = 'years'

/** Where the build reads. */
export interface BandsBakePaths {
  /** The site's public folder, holding `years/`. */
  readonly publicDir: string
  /** The relief's metadata — its grid's size, which the cut's grid is built from. */
  readonly heightmapMeta: string
  /** The relief's subdivision the page cuts on — its default, `DEFAULT_RELIEF_PARAMS.segments`. */
  readonly segments: number
  /** Cells along a side of the tiles the page lays the fills by — `FILL_TILE_CELLS`. */
  readonly tileCells: number
}

/**
 * A year's regions as the page cuts them, each saying whether it wears the band, and the key of the year's files — the
 * one reading every file here is cut from, so `bands.bin`, `bands.tiles.bin` and `fills.tiles.bin` never stand on two
 * cuts.
 * @param years - the folder holding the year folders
 * @param year - the year
 * @param bbox - the manifest's frame
 * @returns the regions, the band they are measured with, and the year's key
 * @throws when the year does not read
 */
function yearBandCut(
  years: string,
  year: number,
  bbox: GeoBounds
): VassalBandCut & { key: string } {
  const { regions, authored } = readYearOnDisk(years, year, bbox)
  return {
    ...vassalBandCut(regions, authored.year.registry.polities, authored.bbox),
    key: overlapsKey(authored.year),
  }
}

/**
 * A year's distances, as the page's cut would measure them.
 * @param years - the folder holding the year folders
 * @param year - the year
 * @param frame - the manifest's frame and the relief's grid
 * @param frame.bbox - the manifest's frame
 * @param frame.grid - the grid the fills are cut on
 * @returns the file's bytes, before the gzip
 * @throws when the year does not read, or a distance is broken
 */
export function bakeYearBands(
  years: string,
  year: number,
  frame: { bbox: GeoBounds; grid: FillGrid }
): Uint8Array {
  const cut = yearBandCut(years, year, frame.bbox)
  return encodeBakedBands(cutYearFills(cut.regions, frame.grid, cut.band), frame.grid)
}

/**
 * A year's distances filed by tile, as the page's cut of each tile would measure them (ATLAS-638).
 * @param years - the folder holding the year folders
 * @param year - the year
 * @param frame - the manifest's frame, the relief's grid and the tiles'
 * @param frame.bbox - the manifest's frame
 * @param frame.grid - the grid the fills are cut on
 * @param frame.tileCells - cells along a tile's side
 * @returns the file's bytes, before the gzip
 * @throws when the year does not read, a distance is broken, or the tile size counts nothing
 */
export function bakeYearBandsByTile(
  years: string,
  year: number,
  frame: { bbox: GeoBounds; grid: FillGrid; tileCells: number }
): Uint8Array {
  const cut = yearBandCut(years, year, frame.bbox)
  return bakeYearTileBands(prepareYearFills(cut.regions, frame.grid, cut.band), frame.tileCells)
}

/**
 * A year's fills cut tile by tile and written ready to lay (ATLAS-638, the dev, 2026-12-05: *"every tile must exist
 * already"*): each tile's block gzipped alone, so the page inflates the tiles it lays and no other. The file itself is
 * not gzipped again.
 * @param years - the folder holding the year folders
 * @param year - the year
 * @param frame - the manifest's frame, the relief's grid and the tiles'
 * @param frame.bbox - the manifest's frame
 * @param frame.grid - the grid the fills are cut on
 * @param frame.tileCells - cells along a tile's side
 * @returns the file's bytes
 * @throws when the year does not read, a cut or a distance is broken, or the tile size counts nothing
 */
export function bakeYearFillsByTile(
  years: string,
  year: number,
  frame: { bbox: GeoBounds; grid: FillGrid; tileCells: number }
): Uint8Array {
  const cut = yearBandCut(years, year, frame.bbox)
  return bakeYearTileFills({
    year: prepareYearFills(cut.regions, frame.grid, cut.band),
    tileCells: frame.tileCells,
    key: cut.key,
    banded: cut.regions.map((region) => region.banded === true),
    pack: (block) => gzipSync(block),
  })
}

/**
 * The plugin that writes into the site, at build, every year's files cut on the relief's grid or settled against the
 * land: its bands' distances, whole and by tile, its fills ready to lay, by tile, and the year settled with its
 * tribes measured (`readyBake`).
 * @param paths - where it reads
 * @returns the plugin
 */
export function bandsBake(paths: BandsBakePaths): Plugin {
  return {
    name: 'atlas-bands-bake',
    apply: 'build',
    generateBundle() {
      const years = resolve(paths.publicDir, 'years')
      const manifest = parseYearManifest(
        readJson(resolve(years, 'index.json')),
        '/years/index.json'
      )
      const meta = parseHeightmapMeta(readJson(paths.heightmapMeta), paths.heightmapMeta)
      const { segX, segY } = meshVertexGrid(meta, paths.segments)
      const grid = { segX, segY }
      const frame = { bbox: manifest.bbox, grid, tileCells: paths.tileCells }
      // Each of a year's files: its path in the site, what it is called in the log, and its bytes.
      const files = [
        {
          path: bakedBandsPath,
          what: 'bands measured at the build',
          bake: (year: number) => gzipSync(bakeYearBands(years, year, frame)),
        },
        {
          path: bakedTileBandsPath,
          what: 'bands filed by tile',
          bake: (year: number) => gzipSync(bakeYearBandsByTile(years, year, frame)),
        },
        {
          path: bakedTileFillsPath,
          what: 'fills written ready to lay, by tile,',
          bake: (year: number) => bakeYearFillsByTile(years, year, frame),
        },
        {
          path: readyYearPath,
          what: 'year settled and tribes measured',
          bake: (year: number) => bakeReadyYear(paths.publicDir, year, frame),
        },
      ]
      for (const year of manifest.years) {
        for (const file of files) {
          const started = performance.now()
          const source = file.bake(year)
          this.emitFile({ type: 'asset', fileName: file.path(OUTPUT_YEARS, year), source })
          this.info(
            `${String(year)}: ${file.what} in ${String(Math.round(performance.now() - started))} ms, ${String(Math.round(source.length / 1024))} kB`
          )
        }
      }
    },
  }
}
