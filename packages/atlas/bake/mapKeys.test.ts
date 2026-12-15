// @vitest-environment node
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, inflateSync } from 'node:zlib'

import { afterEach, describe, expect, it } from 'vitest'

import {
  BAKED_TILE_FILLS_FILE,
  readBakedTileFills,
} from '@europe-historical-atlas/core/pipeline/bakedTileFills'
import { fingerprint } from '@europe-historical-atlas/core/utils/fingerprint'

import { BAKE_VERSION, mapKeys } from './mapKeys'
import { pngParts, unfilterRgba } from './pngRead'
import { writeAtlasFolder } from './testing/atlasFolder'
import { ATLAS_BAKE_PATHS, bakeYearMap } from './yearBake'

import type { YearBakePaths } from './yearBake'

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/**
 * The fixture's atlas on disk.
 * @returns where its files stand
 */
function pathsOf(): YearBakePaths {
  const root = mkdtempSync(join(tmpdir(), 'map-keys-'))
  folders.push(root)
  return { ...writeAtlasFolder(root), face: ATLAS_BAKE_PATHS.face, segments: 8, tileCells: 4 }
}

/**
 * The fills filed by tile, each tile's block inflated: the file is not gzipped whole, its blocks are, one by one — and
 * the zlib of the CI's Linux wrote other blocks than the Mac's for the same bytes (2026-12-14, the only file that
 * differed).
 * @param bytes - the file's bytes
 * @param path - its path, for the reader's messages
 * @returns its header's fields, then each tile's block inflated, `-` for an empty tile
 */
function tileFillsContent(bytes: Uint8Array, path: string): Uint8Array {
  const file = readBakedTileFills(bytes.slice().buffer, path)
  const { grid, tileCells, key, banded, levels } = file
  const parts: string[] = [JSON.stringify({ grid, tileCells, key, banded, levels })]
  // The file names no count of tiles: read them until its reader says there is no further one.
  for (let tile = 0; ; tile += 1) {
    let block: Uint8Array | null
    try {
      block = file.block(tile)
    } catch (error: unknown) {
      if (error instanceof RangeError) break
      throw error
    }
    parts.push(block === null ? '-' : Buffer.from(gunzipSync(block)).toString('base64'))
  }
  return new TextEncoder().encode(parts.join('\n'))
}

/**
 * A baked file's content, its compression undone — a zlib of another version may compress the same bytes otherwise.
 * @param path - the file's path
 * @param bytes - its bytes
 * @returns what it holds
 */
function contentOf(path: string, bytes: Uint8Array): Uint8Array {
  if (path.endsWith('.png')) {
    const { width, height, data } = pngParts(bytes, path)
    return unfilterRgba(inflateSync(data), width, height, path)
  }
  if (path.endsWith(BAKED_TILE_FILLS_FILE)) return tileFillsContent(bytes, path)
  // A gzip begins with 1f 8b.
  return bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes
}

/**
 * What the fixture year's map bakes into: each file's fingerprint by its path — one a file, so a failure names the file
 * that changed (the CI, 2026-12-14, gave another output than the Mac, and one fingerprint for all could not say where).
 * @param paths - where its files stand
 * @returns each file's fingerprint, by path
 */
function bakedOutput(paths: YearBakePaths): Record<string, string> {
  const files = bakeYearMap(paths, 1100).files
  return Object.fromEntries(
    files.map(({ path, bytes }) => [
      path.slice(path.indexOf('years/')),
      fingerprint(Buffer.from(contentOf(path, bytes)).toString('base64')),
    ])
  )
}

/**
 * **What the fixture year's map bakes into at {@link BAKE_VERSION}.** When this test fails, the code now writes other
 * bytes for the same inputs: raise `BAKE_VERSION` in `mapKeys.ts` — every map is baked again once, instead of the store
 * handing out maps baked by the old code — then write the new output and version here.
 */
// 2026-12-14: the image tiles packed in three colours — their format's version raised (`IMAGE_TILES_VERSION` 2), which
// the map's fingerprint carries: the bake's own version stays. The same evening, the distances told up to the sovereigns'
// band (`IMAGE_TILES_VERSION` 3). 2026-12-15: the tribes' vertices shared (`READY_YEAR_VERSION` 6), in the fingerprint too.
const BAKED_AT_VERSION = {
  version: 1,
  output: {
    'years/1100/bands.bin': '1d7lozq.sow828.72',
    'years/1100/bands.tiles.bin': '1a0ctlb.hf6d3r.148',
    'years/1100/fills.tiles.bin': 'vbycpk.10mq0u0.552',
    'years/1100/overlaps.json': 'xedpc4.15bqkjo.104',
    'years/1100/tiles.json': 'qbi0zj.1ohrvp.460',
    'years/1100/tiles/0/0-0.png': '5a3emp.iczi3.1398104',
    'years/1100/tiles/1/0-0.png': '1vbbzgz.1a4iqp1.1398104',
    'years/1100/tiles/2/0-0.png': 'c984p2.1ke1pf6.1398104',
    'years/1100/tiles/3/0-0.png': '1wtohbz.n6zfh7.1398104',
    'years/1100/year.ready.bin': 'mkliem.pf2v18.964',
  },
} as const

describe('mapKeys', () => {
  describe('happy path', () => {
    it('gives a map the same fingerprints for the same files', () => {
      const paths = pathsOf()
      expect(mapKeys(paths, 1100)).toEqual(mapKeys(paths, 1100))
    })
  })

  describe('variants', () => {
    it('changes both fingerprints when the map’s own files change', () => {
      const paths = pathsOf()
      const before = mapKeys(paths, 1100)
      appendFileSync(join(paths.publicDir, 'years', '1100', 'borders.json'), ' ')
      const after = mapKeys(paths, 1100)
      expect([after.map === before.map, after.names === before.names]).toEqual([false, false])
    })

    it('changes the names’ fingerprint alone when the content’s export changes', () => {
      const paths = pathsOf()
      const before = mapKeys(paths, 1100)
      appendFileSync(join(paths.publicDir, 'content', 'atlas.json'), ' ')
      const after = mapKeys(paths, 1100)
      expect([after.map === before.map, after.names === before.names]).toEqual([true, false])
    })
  })

  describe('every input', () => {
    it('changes both fingerprints when the manifest’s frame changes, not when a year is added to its list', () => {
      const paths = pathsOf()
      const manifest = join(paths.publicDir, 'years', 'index.json')
      const read = (): { version: number; bbox: Record<string, number>; years: number[] } =>
        JSON.parse(readFileSync(manifest, 'utf8')) as {
          version: number
          bbox: Record<string, number>
          years: number[]
        }
      const before = mapKeys(paths, 1100)
      writeFileSync(manifest, JSON.stringify({ ...read(), years: [1100, 1200] }))
      const listed = mapKeys(paths, 1100)
      writeFileSync(
        manifest,
        JSON.stringify({ ...read(), bbox: { ...read().bbox, north: (read().bbox.north ?? 0) - 1 } })
      )
      const framed = mapKeys(paths, 1100)
      expect([listed.map === before.map, listed.names === before.names]).toEqual([true, true])
      expect([framed.map === before.map, framed.names === before.names]).toEqual([false, false])
    })
  })

  describe('managed errors', () => {
    it('refuses a map whose files are not on disk', () => {
      expect(() => mapKeys(pathsOf(), 1200)).toThrow(/ENOENT/)
    })
  })

  // L4: N/A — a file that does not read throws as Node throws it, and stops the build.

  describe('edge cases', () => {
    it('says to raise the bake’s version the day the code bakes other bytes for the same map', () => {
      expect({ version: BAKE_VERSION, output: bakedOutput(pathsOf()) }).toEqual(BAKED_AT_VERSION)
    }, 20_000)
  })
})
