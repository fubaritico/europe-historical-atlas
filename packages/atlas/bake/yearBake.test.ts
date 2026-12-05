// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { CONTENT_FORMAT_VERSION } from '@europe-historical-atlas/core/data/contentFormat'
import { readBakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import { readBakedNames } from '@europe-historical-atlas/core/pipeline/bakedNames'
import {
  overlapsKey,
  readBakedOverlaps,
} from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import { readBakedTileBands } from '@europe-historical-atlas/core/pipeline/bakedTileBands'
import { YEAR_BAKE_STEPS } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import { AUTHORED_FILES, META } from '../src/loading/testing/yearFixtures'

import { ATLAS_BAKE_PATHS, bakeYear, manifestYears, writeYearBake, yearsAsked } from './yearBake'

import type { YearBakePaths } from './yearBake'

// ATLAS-598, the dev, 2026-11-29: a year's names, overlaps and bands computed once, ahead of its opening.

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/**
 * A folder of its own, removed after the test.
 * @returns the folder
 */
function folderOfItsOwn(): string {
  const root = mkdtempSync(join(tmpdir(), 'year-bake-'))
  folders.push(root)
  return root
}

/**
 * The atlas's files on disk with the fixture's year as 1100, the names' face the atlas's own.
 * @param years - the years the manifest lists
 * @returns where they stand
 */
function pathsOf(years: number[] = [1100]): YearBakePaths {
  const root = folderOfItsOwn()
  const year = join(root, 'public', 'years', '1100')
  mkdirSync(year, { recursive: true })
  writeFileSync(
    join(root, 'public', 'years', 'index.json'),
    JSON.stringify({ version: 1, bbox: META.bbox, years })
  )
  writeFileSync(join(year, 'registry.json'), JSON.stringify(AUTHORED_FILES.registry))
  writeFileSync(join(year, 'polities.json'), JSON.stringify(AUTHORED_FILES.polities))
  writeFileSync(join(year, 'borders.json'), JSON.stringify(AUTHORED_FILES.borders))
  writeFileSync(join(root, 'meta.json'), JSON.stringify(META))
  mkdirSync(join(root, 'public', 'content'))
  writeFileSync(
    join(root, 'public', 'content', 'atlas.json'),
    JSON.stringify({ version: CONTENT_FORMAT_VERSION, events: [], cities: [], territories: [] })
  )
  // A land mask of four cells by four, all dry, over the same frame: the year is settled against it.
  mkdirSync(join(root, 'public', 'masks'))
  writeFileSync(
    join(root, 'public', 'masks', 'europe-land.json'),
    JSON.stringify({ width: 4, height: 4, scale: 1, bbox: META.bbox, source: 'test' })
  )
  writeFileSync(join(root, 'public', 'masks', 'europe-land.bin'), new Uint8Array([0xff, 0xff]))
  return {
    publicDir: join(root, 'public'),
    face: ATLAS_BAKE_PATHS.face,
    heightmapMeta: join(root, 'meta.json'),
    segments: 8,
    tileCells: 4,
  }
}

describe('bakeYear', () => {
  describe('happy path', () => {
    it('computes a year’s files, each one the page’s own reader takes', () => {
      const { files } = bakeYear(pathsOf(), 1100)
      const byPath = new Map(files.map(({ path, bytes }) => [path, bytes]))
      expect([...byPath.keys()]).toEqual([
        'years/1100/names.fr.json',
        'years/1100/names.en.json',
        'years/1100/overlaps.json',
        'years/1100/bands.bin',
        'years/1100/bands.tiles.bin',
        'years/1100/fills.tiles.bin',
        'years/1100/year.ready.bin',
      ])
      const text = (path: string): unknown => JSON.parse(new TextDecoder().decode(byPath.get(path)))
      expect(() => readBakedNames(text('years/1100/names.en.json'), 'names')).not.toThrow()
      expect(readBakedOverlaps(text('years/1100/overlaps.json'), 'overlaps').key).toBe(
        overlapsKey(AUTHORED_FILES)
      )
      const bands = gunzipSync(byPath.get('years/1100/bands.bin') ?? new Uint8Array())
      expect(
        readBakedBands(
          bands.buffer.slice(bands.byteOffset, bands.byteOffset + bands.byteLength),
          'bands'
        ).polities.length
      ).toBeGreaterThan(0)
      const tiles = gunzipSync(byPath.get('years/1100/bands.tiles.bin') ?? new Uint8Array())
      // Filed by the tiles the paths name: the size the page lays by.
      expect(
        readBakedTileBands(
          tiles.buffer.slice(tiles.byteOffset, tiles.byteOffset + tiles.byteLength),
          'tiles'
        ).tileCells
      ).toBe(4)
    })
  })

  describe('variants', () => {
    it('says each step as it starts and once it is done, in the order core lists them', () => {
      const said: string[] = []
      const done = vi.fn<(step: string, ms: number) => void>((step) => {
        said.push(`done ${step}`)
      })
      bakeYear(pathsOf(), 1100, {
        started: (step) => {
          said.push(`start ${step}`)
        },
        done,
      })
      expect(said).toEqual(YEAR_BAKE_STEPS.flatMap((step) => [`start ${step}`, `done ${step}`]))
      for (const [, ms] of done.mock.calls) expect(ms).toBeGreaterThanOrEqual(0)
    })
  })

  describe('unmanaged errors', () => {
    // Nothing is half computed: a year that does not read gives no file at all.
    it('throws on a year whose folder is not there', () => {
      expect(() => bakeYear(pathsOf([1100, 1250]), 1250)).toThrow()
    })
  })
})

const file = (text: string) => ({
  year: 1100,
  files: [{ path: 'years/1100/names.json', bytes: new TextEncoder().encode(text) }],
})

describe('writeYearBake', () => {
  it('writes each file under the folder, making the year’s folder', () => {
    const out = folderOfItsOwn()
    const written = writeYearBake(out, {
      year: 1100,
      files: [{ path: 'years/1100/overlaps.json', bytes: new TextEncoder().encode('{"a":1}') }],
    })
    expect(written).toEqual([join(out, 'years', '1100', 'overlaps.json')])
    expect(readFileSync(join(out, 'years', '1100', 'overlaps.json'), 'utf8')).toBe('{"a":1}')
  })

  it('writes over a file already there', () => {
    const out = folderOfItsOwn()
    writeYearBake(out, file('old'))
    writeYearBake(out, file('new'))
    expect(readFileSync(join(out, 'years', '1100', 'names.json'), 'utf8')).toBe('new')
    expect(existsSync(join(out, 'years', '1100', 'bands.bin'))).toBe(false)
  })

  it('leaves no temporary file once written (CARTO-648)', () => {
    const out = folderOfItsOwn()
    writeYearBake(out, file('whole'))
    expect(readdirSync(join(out, 'years', '1100'))).toEqual(['names.json'])
  })
})

describe('yearsAsked', () => {
  it('bakes every year of the manifest when none is named', () => {
    expect(yearsAsked([], [1100, 1200])).toEqual([1100, 1200])
  })

  it('bakes the years named, in the order given', () => {
    expect(yearsAsked(['1200', '1100'], [1100, 1200, 1300])).toEqual([1200, 1100])
  })

  it('refuses a year the manifest does not list, and what is not a year, naming the years it holds', () => {
    expect(() => yearsAsked(['1250'], [1100, 1200])).toThrow(
      'bake:year — "1250" is not a year of the manifest (1100, 1200)'
    )
    expect(() => yearsAsked(['douze'], [1100, 1200])).toThrow(/"douze" is not a year/)
  })
})

describe('manifestYears', () => {
  it('reads the years the manifest lists', () => {
    expect(manifestYears(pathsOf([1100, 1200]))).toEqual([1100, 1200])
  })

  it('throws when the manifest is not there', () => {
    expect(() => manifestYears({ ...pathsOf(), publicDir: folderOfItsOwn() })).toThrow()
  })
})
