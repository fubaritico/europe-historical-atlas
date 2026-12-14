// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { parseHeightmapMeta } from '@europe-historical-atlas/core/data/heightmap'
import {
  authoredYearRegions,
  parseYearManifest,
} from '@europe-historical-atlas/core/data/yearManifest'
import { tileCells, tileCount, tileGrid } from '@europe-historical-atlas/core/geo/tileGrid'
import {
  BAND_STEPS_PER_KM,
  readBakedBands,
} from '@europe-historical-atlas/core/pipeline/bakedBands'
import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import { readBakedTileBands } from '@europe-historical-atlas/core/pipeline/bakedTileBands'
import { readBakedTileFills } from '@europe-historical-atlas/core/pipeline/bakedTileFills'
import { readReadyYear } from '@europe-historical-atlas/core/pipeline/readyYear'
import { decodeTileFills } from '@europe-historical-atlas/core/pipeline/tileFillBlock'
import {
  cutYearFills,
  prepareYearFills,
  vassalBandCut,
} from '@europe-historical-atlas/core/pipeline/vassalBands'

import { AUTHORED_FILES, META } from '../src/loading/testing/yearFixtures'
import { meshVertexGrid } from '../src/scene/relief/reliefMesh'

import { GRID_FILES } from './bandsBake'

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/** The subdivision the fixture is cut at — coarse, the fixture is a few polities. */
const SEGMENTS = 64

/** Cells along a tile's side: small enough that the fixture's polities spread over several tiles. */
const TILE_CELLS = 4

/**
 * A public folder on disk holding the fixture's year, listed under the given years, and the relief's metadata.
 * @param years - the years the manifest lists
 * @param polities - the year's polities file, the fixture's unless given
 * @returns the folder and the metadata's path
 */
function publicFolder(
  years: number[],
  polities: unknown = AUTHORED_FILES.polities
): { publicDir: string; heightmapMeta: string } {
  const root = mkdtempSync(join(tmpdir(), 'bands-bake-'))
  folders.push(root)
  mkdirSync(join(root, 'years', '1100'), { recursive: true })
  writeFileSync(
    join(root, 'years', 'index.json'),
    JSON.stringify({ version: 1, bbox: META.bbox, years })
  )
  writeFileSync(
    join(root, 'years', '1100', 'registry.json'),
    JSON.stringify(AUTHORED_FILES.registry)
  )
  writeFileSync(join(root, 'years', '1100', 'polities.json'), JSON.stringify(polities))
  writeFileSync(join(root, 'years', '1100', 'borders.json'), JSON.stringify(AUTHORED_FILES.borders))
  writeFileSync(join(root, 'meta.json'), JSON.stringify(META))
  // A land mask of four cells by four, all dry: the plugin also settles the year, against it (`readyBake`).
  mkdirSync(join(root, 'masks'))
  writeFileSync(
    join(root, 'masks', 'europe-land.json'),
    JSON.stringify({ width: 4, height: 4, scale: 1, bbox: META.bbox, source: 'test' })
  )
  writeFileSync(join(root, 'masks', 'europe-land.bin'), new Uint8Array([0xff, 0xff]))
  return { publicDir: root, heightmapMeta: join(root, 'meta.json') }
}

/**
 * Compute every grid file of every year of the manifest, as the build does (`mapFolders` through `bakeYearMap`), recording
 * each as the plugin context used to receive it.
 * @param paths - where the files are read
 * @param paths.publicDir - the public folder
 * @param paths.heightmapMeta - the relief's metadata
 * @param tileSize - cells along a tile's side
 * @returns the files emitted, and what was said
 */
function build(paths: { publicDir: string; heightmapMeta: string }, tileSize = TILE_CELLS) {
  const manifest = parseYearManifest(
    JSON.parse(readFileSync(join(paths.publicDir, 'years', 'index.json'), 'utf8')),
    'index.json'
  )
  const meta = parseHeightmapMeta(JSON.parse(readFileSync(paths.heightmapMeta, 'utf8')), 'meta')
  const { segX, segY } = meshVertexGrid(meta, SEGMENTS)
  const frame = { bbox: manifest.bbox, grid: { segX, segY }, tileCells: tileSize }
  const emitFile = vi.fn()
  for (const year of manifest.years)
    for (const file of GRID_FILES)
      emitFile({
        type: 'asset',
        fileName: file.path('years', year),
        source: file.bake(paths.publicDir, year, frame),
      })
  return { emitFile, info: vi.fn(), warn: vi.fn() }
}

// ATLAS-407: the build measures each year's bands where the page fetches them, `years/<year>/bands.bin`.
describe('the grid files', () => {
  describe('happy path', () => {
    it('writes 1100’s distances at years/1100/bands.bin, the page’s cut laying them whole', () => {
      const { emitFile } = build(publicFolder([1100]))
      const [asset] = emitFile.mock.calls[0] as [
        { type: string; fileName: string; source: Uint8Array },
      ]
      // Gzipped by the build, inflated by the page.
      const read = readBakedBands(new Uint8Array(gunzipSync(asset.source)).buffer, asset.fileName)
      // The page's cut of the same year, on the same grid: the file must fit it vertex for vertex.
      const { regions, authored } = authoredYearRegions(AUTHORED_FILES, '/years/1100', META.bbox)
      const cut = vassalBandCut(regions, authored.year.registry.polities, authored.bbox)
      const laid = cutYearFills(cut.regions, read.grid, cut.band, read)
      const measured = cutYearFills(cut.regions, read.grid, cut.band)
      // Every vertex's distances within half a step of what the page measures — the right polity's, not a neighbour's.
      // At every display level (ATLAS-603).
      const gaps = measured.flatMap((fill, index) =>
        (fill.levelKm ?? []).flatMap((level, at) =>
          Array.from(level, (km, i) =>
            Math.abs(km - (laid[index]?.levelKm?.[at]?.[i] ?? Number.NaN))
          )
        )
      )
      expect([
        asset.type,
        asset.fileName,
        read.grid,
        gaps.length > 0 && gaps.every((gap) => gap <= 0.5 / BAND_STEPS_PER_KM + 1e-6),
      ]).toEqual(['asset', 'years/1100/bands.bin', { segX: SEGMENTS, segY: SEGMENTS }, true])
    })

    // ATLAS-638: what a change of map computed, written by the build — found by name, whatever the order.
    it('writes 1100’s fills ready to lay under the year’s key, each tile gzipped alone, and the year settled', () => {
      const { emitFile } = build(publicFolder([1100]))
      const assets = (emitFile.mock.calls as [{ fileName: string; source: Uint8Array }][]).map(
        ([asset]) => asset
      )
      const fills = assets.find((asset) => asset.fileName === 'years/1100/fills.tiles.bin')
      const ready = assets.find((asset) => asset.fileName === 'years/1100/year.ready.bin')
      if (fills === undefined || ready === undefined)
        throw new Error('test: a file was not emitted')
      const read = readBakedTileFills(new Uint8Array(fills.source).buffer, fills.fileName)
      const { regions, authored } = authoredYearRegions(AUTHORED_FILES, '/years/1100', META.bbox)
      const cut = vassalBandCut(regions, authored.year.registry.polities, authored.bbox)
      const tiles = tileGrid({ segX: SEGMENTS, segY: SEGMENTS }, TILE_CELLS)
      const held = Array.from({ length: tileCount(tiles) }, (_, tile) => tile).filter(
        (tile) => read.block(tile) !== null
      )
      const [first] = held
      if (first === undefined) throw new Error('test: no tile holds a fill')
      // A block inflates alone, and reads as that tile's fills: the file is not gzipped as a whole.
      const block = new Uint8Array(gunzipSync(read.block(first) ?? new Uint8Array())).buffer
      expect([
        read.key,
        read.banded,
        decodeTileFills(block, read.shape(first), 't').length,
        readReadyYear(new Uint8Array(gunzipSync(ready.source)).buffer, 'r').settled.tints.length,
      ]).toEqual([
        overlapsKey(authored.year),
        cut.regions.map((region) => region.banded === true),
        regions.length,
        regions.length,
      ])
    })

    // ATLAS-638: the same distances filed by tile, so a tile is laid without the rest of the year being cut.
    it('writes 1100’s distances by tile at years/1100/bands.tiles.bin, every tile’s cut laying its own block', () => {
      const { emitFile } = build(publicFolder([1100]))
      const [asset] = emitFile.mock.calls[1] as [
        { type: string; fileName: string; source: Uint8Array },
      ]
      const read = readBakedTileBands(
        new Uint8Array(gunzipSync(asset.source)).buffer,
        asset.fileName
      )
      const { regions, authored } = authoredYearRegions(AUTHORED_FILES, '/years/1100', META.bbox)
      const cut = vassalBandCut(regions, authored.year.registry.polities, authored.bbox)
      // The page's cut of each tile, laid from the file and measured with none: the same distances, tile by tile.
      const laying = prepareYearFills(cut.regions, read.grid, cut.band)
      const measuring = prepareYearFills(cut.regions, read.grid, cut.band)
      const tiles = tileGrid(read.grid, read.tileCells)
      let filed = 0
      const gaps: number[] = []
      for (let tile = 0; tile < tileCount(tiles); tile++) {
        const block = read.tile(tile)
        if (block === null) continue
        filed++
        const cells = tileCells(tiles, tile)
        const laid = laying.cutTile(cells, block)
        measuring.cutTile(cells).forEach((fill, index) => {
          ;(fill.levelKm ?? []).forEach((level, at) => {
            level.forEach((km, i) => {
              gaps.push(Math.abs(km - (laid[index]?.levelKm?.[at]?.[i] ?? Number.NaN)))
            })
          })
        })
      }
      expect([
        asset.type,
        asset.fileName,
        read.grid,
        read.tileCells,
        filed,
        // Every polity of every tile laid from the file: none measured again for a cut that differs.
        laying.measuredDespiteBuild(),
        gaps.length > 0 && gaps.every((gap) => gap <= 0.5 / BAND_STEPS_PER_KM + 1e-6),
      ]).toEqual([
        'asset',
        'years/1100/bands.tiles.bin',
        { segX: SEGMENTS, segY: SEGMENTS },
        TILE_CELLS,
        8,
        0,
        true,
      ])
    })
  })

  describe('variants', () => {
    it('emits nothing for a manifest with no year', () => {
      const { emitFile, info } = build(publicFolder([]))
      expect([emitFile.mock.calls.length, info.mock.calls.length]).toEqual([0, 0])
    })
  })

  describe('managed errors', () => {
    it('stops the build on a year that does not read', () => {
      expect(() => build(publicFolder([1100], { not: 'polities' }))).toThrow(/polities\.json/)
    })

    it('stops the build on a tile size that counts nothing', () => {
      expect(() => build(publicFolder([1100]), 0)).toThrow(RangeError)
    })
  })

  // L4: N/A — a broken distance is refused by core's writer (bakedBands.test.ts).
  // L5: N/A — a year with no banded polity writes an empty file, core's case.
})
