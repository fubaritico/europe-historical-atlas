/**
 * **The build's image tiles** (`files/plans/atlas/image-tiles.md`, step 1; the dev, 2026-12-14): every year of
 * `years/index.json` painted into its pyramid of tiles (`core/pipeline/imageTiles`) — each pixel its polity and its
 * distances to the edge of its colour block — and written into the site as `years/<year>/tiles/<tier>/<tx>-<ty>.png`,
 * described by `years/<year>/tiles.json`; and by `bake:year` under `.baked/` for the dev server (`yearBake`). Measured on
 * 1400: 1 087 tiles, 13.9 MB, ~32 s; the page reads only the tiles of its frame — the whole of Europe from afar is 21
 * tiles, 365 kB.
 *
 * Painted from the year settled as the page settles it, the palette's defaults: two polities are one colour block where
 * they wear one tint.
 */

import { resolve } from 'node:path'

import { parseHeightmapMeta } from '@europe-historical-atlas/core/data/heightmap'
import { parseYearManifest } from '@europe-historical-atlas/core/data/yearManifest'
import { kmPerDegreeOfLongitude } from '@europe-historical-atlas/core/geo/groundDistance'
import { verticalToLatitude } from '@europe-historical-atlas/core/geo/mercator'
import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import {
  imageTilePath,
  imageTilesPath,
  paintImageTiles,
} from '@europe-historical-atlas/core/pipeline/imageTiles'
import { settleAuthoredYear } from '@europe-historical-atlas/core/pipeline/settleYear'

import { meshVertexGrid } from '../src/scene/relief/reliefMesh'
import { DEFAULT_POLITICAL_PARAMS, politicalPalette } from '../src/tunables/params'

import { bakeYearOverlaps } from './bakeYearOverlaps'
import { YEARS_FOLDER } from './mapsFolder'
import { encodePng } from './png'
import { landMaskOnDisk } from './readyBake'
import { readJson, readYearOnDisk } from './yearOnDisk'

import type { GeoBounds } from '@europe-historical-atlas/core/geo/mercator'
import type { BakedOverlaps } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { Plugin } from 'vite'

/** The folder of the years in the atlas's output — the maps' folder renames it after the build (`mapsFolder`). */
const OUTPUT_YEARS = YEARS_FOLDER

/** A file of a year's tiles: where, under the folder holding the years, and its bytes. */
export interface ImageTilesFile {
  /** Its path, `years/<year>/…`. */
  readonly path: string
  /** Its bytes. */
  readonly bytes: Uint8Array
}

/**
 * A year's tiles and their description, painted from its files on disk.
 * @param publicDir - the atlas's public folder, holding `years/` and the land mask
 * @param year - the year
 * @param frame - the manifest's frame and the relief's grid
 * @param frame.bbox - the manifest's frame
 * @param frame.grid - the relief's cells across and down
 * @param overlaps - the year's overlaps when already computed; computed here otherwise
 * @returns the files, the description last
 * @throws when the year does not read
 */
export function bakeYearImageTiles(
  publicDir: string,
  year: number,
  frame: { bbox: GeoBounds; grid: FillGrid },
  overlaps?: BakedOverlaps
): ImageTilesFile[] {
  const { regions, authored } = readYearOnDisk(resolve(publicDir, OUTPUT_YEARS), year, frame.bbox)
  const settled = settleAuthoredYear(
    {
      year: authored.year,
      bbox: authored.bbox,
      regions,
      palette: politicalPalette(DEFAULT_POLITICAL_PARAMS),
      baked: overlaps ?? bakeYearOverlaps(authored.year),
    },
    landMaskOnDisk(publicDir)
  )
  const { bbox, grid } = frame
  const degreesPerCell = (bbox.east - bbox.west) / grid.segX
  const files: ImageTilesFile[] = []
  const meta = paintImageTiles(
    {
      regions,
      tintLevels: settled.tintLevels,
      grid,
      kmPerCell: (v) => degreesPerCell * kmPerDegreeOfLongitude(verticalToLatitude(v, bbox)),
    },
    overlapsKey(authored.year),
    ({ at, pixels }) => {
      const side = Math.sqrt(pixels.length / 4)
      files.push({
        path: imageTilePath(OUTPUT_YEARS, year, at),
        bytes: encodePng(pixels, side, side),
      })
    }
  )
  files.push({
    path: imageTilesPath(OUTPUT_YEARS, year),
    bytes: new TextEncoder().encode(JSON.stringify(meta)),
  })
  return files
}

/** Where the build reads. */
export interface ImageTilesBakePaths {
  /** The atlas's public folder, holding `years/` and the land mask. */
  readonly publicDir: string
  /** The relief's metadata — its grid's size. */
  readonly heightmapMeta: string
  /** The relief's subdivision — its default, `DEFAULT_RELIEF_PARAMS.segments`. */
  readonly segments: number
}

/**
 * The plugin that writes every year's tiles into the site, at build.
 * @param paths - where it reads
 * @returns the plugin
 */
export function imageTilesBake(paths: ImageTilesBakePaths): Plugin {
  return {
    name: 'atlas-image-tiles-bake',
    apply: 'build',
    generateBundle() {
      const years = resolve(paths.publicDir, OUTPUT_YEARS)
      const manifest = parseYearManifest(
        readJson(resolve(years, 'index.json')),
        '/years/index.json'
      )
      const meta = parseHeightmapMeta(readJson(paths.heightmapMeta), paths.heightmapMeta)
      const { segX, segY } = meshVertexGrid(meta, paths.segments)
      for (const year of manifest.years) {
        const started = performance.now()
        const files = bakeYearImageTiles(paths.publicDir, year, {
          bbox: manifest.bbox,
          grid: { segX, segY },
        })
        let bytes = 0
        for (const file of files) {
          this.emitFile({ type: 'asset', fileName: file.path, source: file.bytes })
          bytes += file.bytes.length
        }
        // The description is one file of the year's, the others its tiles.
        this.info(
          `${String(year)}: ${String(files.length - 1)} image tiles in ${String(Math.round(performance.now() - started))} ms, ${String(Math.round(bytes / 1024))} kB`
        )
      }
    },
  }
}
