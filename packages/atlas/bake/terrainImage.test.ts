// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createHeightmap } from '@europe-historical-atlas/core/data/heightmap'
import { bakeTerrainPixels } from '@europe-historical-atlas/core/pipeline/inlineCompute'
import { DEFAULT_TERRAIN_OPTIONS } from '@europe-historical-atlas/core/pipeline/terrainCompose'

import { META } from '../src/loading/testing/yearFixtures'

import { landMaskOnDisk } from './readyBake'
import { bakeBareTerrain, bareTerrainBake, flipRows, heightmapOnDisk } from './terrainImage'
import { writeAtlasFolder } from './testing/atlasFolder'

/** A relief rising from north to south, a row at a time: each row of the bake differs from the others. */
const RISING = new Int16Array([
  0, 0, 0, 0, 300, 300, 300, 300, 600, 600, 600, 600, 1000, 1000, 1000, 1000,
])

const roots: string[] = []

/**
 * The atlas's files under a folder of the test's own, with the relief beside them.
 * @param samples - the relief's samples, north first
 * @returns the public folder
 */
function publicFolder(samples: Int16Array = RISING): string {
  const root = mkdtempSync(join(tmpdir(), 'bare-terrain-'))
  roots.push(root)
  const { publicDir } = writeAtlasFolder(root)
  mkdirSync(join(publicDir, 'heightmaps'))
  writeFileSync(join(publicDir, 'heightmaps', 'europe-dem-z6-1920.json'), JSON.stringify(META))
  writeFileSync(
    join(publicDir, 'heightmaps', 'europe-dem-z6-1920.bin'),
    new Uint8Array(samples.buffer)
  )
  return publicDir
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('flipRows', () => {
  describe('happy path', () => {
    it('puts the last row first, each row kept whole', () => {
      const rgba = new Uint8Array([
        1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6,
      ])
      expect([...flipRows(rgba, 2, 3)]).toEqual([
        5, 5, 5, 5, 6, 6, 6, 6, 3, 3, 3, 3, 4, 4, 4, 4, 1, 1, 1, 1, 2, 2, 2, 2,
      ])
    })
  })

  describe('edge cases', () => {
    it('leaves a picture of one row as it is, in a new buffer', () => {
      const rgba = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])
      const flipped = flipRows(rgba, 2, 1)
      expect([...flipped]).toEqual([...rgba])
      expect(flipped).not.toBe(rgba)
    })
  })

  // L2, L3, L4: N/A — a copy of rows in reverse order.
})

describe('heightmapOnDisk', () => {
  describe('happy path', () => {
    it('reads the relief the page fetches', () => {
      const relief = heightmapOnDisk(publicFolder())
      expect(relief.meta.width).toBe(4)
      expect(relief.data[15]).toBe(1000)
    })
  })

  describe('managed errors', () => {
    it('refuses a relief whose samples are not its grid, naming the file', () => {
      expect(() => heightmapOnDisk(publicFolder(new Int16Array(15)))).toThrow(
        /europe-dem-z6-1920\.bin holds 30 bytes for a grid of 4 × 4 samples of two/
      )
    })
  })

  describe('unmanaged errors', () => {
    it('lets a missing relief through', () => {
      const root = mkdtempSync(join(tmpdir(), 'bare-terrain-'))
      roots.push(root)
      expect(() => heightmapOnDisk(root)).toThrow()
    })
  })

  // L2, L5: N/A — one file, one shape.
})

const gap = (a: Uint8Array, b: Uint8Array): number =>
  Math.max(...[...a].map((value, index) => Math.abs(value - (b[index] ?? 0))))

describe('bakeBareTerrain', () => {
  describe('happy path', () => {
    it("writes the page's own bake, south first, so three lays it unflipped", async () => {
      const publicDir = publicFolder()
      const image = await bakeBareTerrain(publicDir)
      // The worker's own bake, under the defaults, with the mask, untinted.
      const {
        rgba: raw,
        width,
        height,
      } = bakeTerrainPixels(
        createHeightmap(META, RISING),
        landMaskOnDisk(publicDir),
        DEFAULT_TERRAIN_OPTIONS,
        null
      )
      const decoded = await sharp(image.bytes)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      expect([decoded.info.width, decoded.info.height]).toEqual([width, height])
      // The first row written is the bake's last, the south — within the WebP's loss.
      const row = width * 4
      const first = decoded.data.subarray(0, row)
      expect(gap(first, raw.subarray((height - 1) * row, height * row))).toBeLessThan(
        gap(first, raw.subarray(0, row))
      )
    })

    it('names the picture by its bytes, under terrain/', async () => {
      const image = await bakeBareTerrain(publicFolder())
      expect(image.fileName).toMatch(/^terrain\/bare-[0-9a-f]{12}\.webp$/)
    })
  })

  describe('variants', () => {
    it('names another relief another picture', async () => {
      const one = await bakeBareTerrain(publicFolder())
      const other = await bakeBareTerrain(publicFolder(new Int16Array(16).fill(500)))
      expect(other.fileName).not.toBe(one.fileName)
    })
  })

  // L3, L4: the relief's refusals are heightmapOnDisk's (above), the mask's landMaskOnDisk's (readyBake.test.ts).
  // L5: N/A — the smallest relief is the one baked here.
})

describe('bareTerrainBake', () => {
  describe('happy path', () => {
    it('writes the picture into the bundle under its name', () => {
      const plugin = bareTerrainBake({
        fileName: 'terrain/bare-x.webp',
        bytes: new Uint8Array([1]),
      })
      const emitFile = vi.fn()
      const generate = plugin.generateBundle as unknown as (this: {
        emitFile: typeof emitFile
      }) => void
      generate.call({ emitFile })
      expect(emitFile).toHaveBeenCalledWith({
        type: 'asset',
        fileName: 'terrain/bare-x.webp',
        source: new Uint8Array([1]),
      })
      expect(plugin.apply).toBe('build')
    })
  })

  describe('variants', () => {
    it('writes nothing without a picture', () => {
      const emitFile = vi.fn()
      const generate = bareTerrainBake(null).generateBundle as unknown as (this: {
        emitFile: typeof emitFile
      }) => void
      generate.call({ emitFile })
      expect(emitFile).not.toHaveBeenCalled()
    })
  })

  // L3, L4, L5: N/A — one file handed to Rollup.
})
