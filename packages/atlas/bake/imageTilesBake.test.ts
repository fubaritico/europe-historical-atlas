// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { readImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { META } from '../src/loading/testing/yearFixtures'

import { bakeYearImageTiles } from './imageTilesBake'
import { writeAtlasFolder } from './testing/atlasFolder'

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/**
 * The fixture's public folder on disk.
 * @returns the folder
 */
function publicDir(): string {
  const root = mkdtempSync(join(tmpdir(), 'image-tiles-bake-'))
  folders.push(root)
  return writeAtlasFolder(root).publicDir
}

/** The fixture's frame, on a coarse grid. */
const FRAME = { bbox: META.bbox, grid: { segX: 8, segY: 8 } }

describe('bakeYearImageTiles', () => {
  describe('happy path', () => {
    it('writes each tile the description lists, and the description last', () => {
      const files = bakeYearImageTiles(publicDir(), 1100, FRAME)
      const description = files.at(-1)
      expect(description?.path).toBe('years/1100/tiles.json')
      const meta = readImageTilesMeta(
        JSON.parse(new TextDecoder().decode(description?.bytes)),
        'tiles.json'
      )
      const listed = meta.tiers.flatMap((tier, index) =>
        tier.held.map(
          (at) =>
            `years/1100/tiles/${String(index)}/${String(at % tier.tilesX)}-${String(Math.floor(at / tier.tilesX))}.png`
        )
      )
      expect(files.slice(0, -1).map(({ path }) => path)).toEqual(listed)
    }, 20_000)
  })

  describe('managed errors', () => {
    it('refuses a year the folder does not hold', () => {
      expect(() => bakeYearImageTiles(publicDir(), 1200, FRAME)).toThrow()
    })
  })

  // L2: N/A — one way to paint; the tiers are core's (imageTiles.test.ts).
  // L4: N/A — a file that does not read throws as Node throws it.
  // L5: N/A — a year with no territory paints no tile, core's case.
})
