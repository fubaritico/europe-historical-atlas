// @vitest-environment node
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { bakedAnswer, writtenAt } from './bakedYearsServe'

// ATLAS-598, the dev, 2026-11-29: the dev server serves a year's baked files — never one older than the year itself.

const FOLDERS = { bakedDir: '/baked', publicDir: '/public' }

/** When each of the year's three files was written, and the baked one. */
interface Times {
  /** The baked file's time, or `null` for none. */
  readonly baked: number | null
  /** The registry's, the polities' and the borders' time, each `null` for a file not there. */
  readonly sources?: readonly [number | null, number | null, number | null]
}

/**
 * A clock of files: the baked file at one time, the year's three at theirs.
 * @param times - the times
 * @returns the reader `bakedAnswer` takes
 */
function clock(times: Times): (path: string) => number | null {
  const [registry, polities, borders] = times.sources ?? [10, 10, 10]
  return (path) => {
    if (path.startsWith('/baked/')) return times.baked
    if (path.endsWith('registry.json')) return registry
    if (path.endsWith('polities.json')) return polities
    return borders
  }
}

describe('bakedAnswer', () => {
  describe('happy path', () => {
    it('serves a baked file written after the year’s files, each with its type', () => {
      expect(
        ['names.json', 'overlaps.json', 'bands.bin'].map((name) =>
          bakedAnswer(`/years/1200/${name}`, FOLDERS, clock({ baked: 20 }))
        )
      ).toEqual([
        { kind: 'file', path: '/baked/years/1200/names.json', type: 'application/json' },
        { kind: 'file', path: '/baked/years/1200/overlaps.json', type: 'application/json' },
        { kind: 'file', path: '/baked/years/1200/bands.bin', type: 'application/octet-stream' },
      ])
    })
  })

  describe('variants', () => {
    it('reads the path whatever query the page adds', () => {
      expect(bakedAnswer('/years/1200/bands.bin?t=3', FOLDERS, clock({ baked: 20 })).kind).toBe(
        'file'
      )
    })

    it('leaves every other request alone — the year’s own files, another folder, a deeper path', () => {
      for (const url of [
        '/years/1200/polities.json',
        '/years/index.json',
        '/heightmaps/1200/bands.bin',
        '/years/1200/sub/bands.bin',
        '/years/douze/bands.bin',
        '',
      ])
        expect(bakedAnswer(url, FOLDERS, clock({ baked: 20 }))).toEqual({ kind: 'other' })
    })
  })

  describe('managed errors', () => {
    it('answers none for a year not baked', () => {
      expect(bakedAnswer('/years/1200/bands.bin', FOLDERS, clock({ baked: null }))).toEqual({
        kind: 'none',
        why: 'missing',
        year: 1200,
      })
    })

    // Mutation: a check of the polities alone lets a registry retouched since the bake through.
    it('answers none for a baked file older than any one of the year’s three files', () => {
      for (const sources of [
        [30, 10, 10],
        [10, 30, 10],
        [10, 10, 30],
      ] as const)
        expect(
          bakedAnswer('/years/1200/names.json', FOLDERS, clock({ baked: 20, sources }))
        ).toEqual({ kind: 'none', why: 'stale', year: 1200 })
    })

    // A year with a file missing is the page's failure to say: nothing baked is served for it.
    it('answers none when one of the year’s files is not there', () => {
      expect(
        bakedAnswer(
          '/years/1200/names.json',
          FOLDERS,
          clock({ baked: 20, sources: [10, null, 10] })
        ).kind
      ).toBe('none')
    })
  })

  describe('edge cases', () => {
    it('serves a baked file written at the very instant of the year’s last file', () => {
      expect(
        bakedAnswer('/years/1200/bands.bin', FOLDERS, clock({ baked: 10, sources: [10, 10, 10] }))
          .kind
      ).toBe('file')
    })
  })
})

describe('writtenAt', () => {
  const folders: string[] = []
  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
  })

  it('reads when a file was written, and answers null for none', () => {
    const root = mkdtempSync(join(tmpdir(), 'baked-serve-'))
    folders.push(root)
    const file = join(root, 'bands.bin')
    writeFileSync(file, 'x')
    utimesSync(file, 1000, 1000)
    expect([writtenAt(file), writtenAt(join(root, 'none.bin'))]).toEqual([1_000_000, null])
  })
})
