// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

import { afterEach, describe, expect, it } from 'vitest'

import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import { readReadyYear, readyYearStamp } from '@europe-historical-atlas/core/pipeline/readyYear'
import { settleAuthoredYear } from '@europe-historical-atlas/core/pipeline/settleYear'
import { tribePatches } from '@europe-historical-atlas/core/pipeline/tribePatches'

import { AUTHORED_FILES, META, TRIBE_YEAR } from '../src/loading/testing/yearFixtures'
import { DEFAULT_POLITICAL_PARAMS, politicalPalette } from '../src/tunables/params'

import { DEFAULT_TRIBE_CUT, bakeReadyYear, landMaskOnDisk } from './readyBake'
import { readYearOnDisk } from './yearOnDisk'

import type { ReadyYear } from '@europe-historical-atlas/core/pipeline/readyYear'

// ATLAS-638: a year settled and its tribes measured at the build, as the worker would.

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/** The grid the tribes are cut on — coarse, the fixtures are a few territories. */
const GRID = { segX: 16, segY: 16 }

/** The frame and the grid the build bakes in. */
const FRAME = { bbox: META.bbox, grid: GRID }

/**
 * A public folder on disk holding a year's three files as 1100, and a land mask of four cells by four, all dry.
 * @param files - the year's files, the fixture's shared border unless given
 * @param files.registry - its registry
 * @param files.territories - its territories
 * @param files.borders - its borders
 * @param mask - `false` to leave the land mask out
 * @returns the folder
 */
function publicFolder(
  files: { registry: unknown; territories: unknown; borders: unknown } = AUTHORED_FILES,
  mask = true
): string {
  const root = mkdtempSync(join(tmpdir(), 'ready-bake-'))
  folders.push(root)
  mkdirSync(join(root, 'years', '1100'), { recursive: true })
  for (const name of ['registry', 'territories', 'borders'] as const)
    writeFileSync(join(root, 'years', '1100', `${name}.json`), JSON.stringify(files[name]))
  if (!mask) return root
  mkdirSync(join(root, 'masks'))
  writeFileSync(
    join(root, 'masks', 'europe-land.json'),
    JSON.stringify({ width: 4, height: 4, scale: 1, bbox: META.bbox, source: 'test' })
  )
  writeFileSync(join(root, 'masks', 'europe-land.bin'), new Uint8Array([0xff, 0xff]))
  return root
}

/**
 * The year baked, then read as the page reads it.
 * @param publicDir - the public folder
 * @returns the prepared year
 */
function bakedThenRead(publicDir: string): ReadyYear {
  const raw = gunzipSync(bakeReadyYear(publicDir, 1100, FRAME))
  return readReadyYear(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), 'f')
}

describe('bakeReadyYear', () => {
  describe('happy path', () => {
    it('writes the year settled as the worker settles it, from the same files, palette and land mask', () => {
      const publicDir = publicFolder()
      const { regions, authored } = readYearOnDisk(join(publicDir, 'years'), 1100, META.bbox)
      const settled = settleAuthoredYear(
        {
          year: authored.year,
          bbox: authored.bbox,
          regions,
          palette: politicalPalette(DEFAULT_POLITICAL_PARAMS),
        },
        landMaskOnDisk(publicDir)
      )
      // Where the overlaps came from differs by construction: the build hands them, this settling computes them.
      expect({ ...bakedThenRead(publicDir).settled, overlapsFrom: 'computed' }).toEqual(settled)
    })

    it('writes the stamp the page makes under its defaults', () => {
      const publicDir = publicFolder()
      const { authored } = readYearOnDisk(join(publicDir, 'years'), 1100, META.bbox)
      expect(bakedThenRead(publicDir).stamp).toBe(
        readyYearStamp({
          key: overlapsKey(authored.year),
          palette: politicalPalette(DEFAULT_POLITICAL_PARAMS),
          grid: GRID,
          tribes: DEFAULT_TRIBE_CUT,
        })
      )
    })
  })

  describe('variants', () => {
    it('writes each tribe’s patch as the worker measures it', () => {
      const files = TRIBE_YEAR.authored?.year
      if (files === undefined) throw new Error('test: the tribe fixture is not authored')
      const publicDir = publicFolder(files)
      const read = bakedThenRead(publicDir)
      const { regions, authored } = readYearOnDisk(join(publicDir, 'years'), 1100, META.bbox)
      const patches = tribePatches(read.settled.tribes, {
        claims: regions,
        land: landMaskOnDisk(publicDir),
        bounds: authored.bbox,
        grid: GRID,
        ...DEFAULT_TRIBE_CUT,
      })
      expect([read.tribes.length > 0, read.tribes]).toEqual([true, patches])
    })

    it('writes no tribe for a year that has none', () => {
      expect(bakedThenRead(publicFolder()).tribes).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    // Nothing is half written: the build stops, as the page would refuse the year.
    it('throws on a year whose folder is not there, and on a land mask that is not there', () => {
      expect(
        [
          () => bakeReadyYear(publicFolder(), 1250, FRAME),
          () => bakeReadyYear(publicFolder(AUTHORED_FILES, false), 1100, FRAME),
        ].map((bake) => {
          try {
            bake()
            return 'baked'
          } catch {
            return 'thrown'
          }
        })
      ).toEqual(['thrown', 'thrown'])
    })
  })

  // L3: N/A — the build handles no error, it stops. L5: N/A — the file's own edges are the format's (`readyYear.test`).
})
