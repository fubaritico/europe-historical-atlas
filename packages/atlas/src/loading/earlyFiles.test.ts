import { describe, expect, it, vi } from 'vitest'

import { EARLY_FILES_KEPT, earlyRead, withEarlyFiles } from './earlyFiles'

import type { MapAssetSources } from './assets'

/**
 * A read that counts its calls and answers its argument.
 * @returns the read and its calls
 */
function countedRead(): { load: (year: number) => Promise<string>; calls: number[] } {
  const calls: number[] = []
  return {
    calls,
    load: (year) => {
      calls.push(year)
      return Promise.resolve(`file ${String(year)}`)
    },
  }
}

describe('earlyFiles', () => {
  describe('happy path', () => {
    it('gives the step the read started early, without reading again', async () => {
      const read = countedRead()
      const early = earlyRead(read.load, String)
      early.start(1400)
      expect(read.calls).toEqual([1400])
      await expect(early.load(1400)).resolves.toBe('file 1400')
      expect(read.calls).toEqual([1400])
    })

    it('starts a year’s prepared file, its image tiles’ description and its names together', () => {
      const ready = vi.fn(() => Promise.resolve({ kind: 'computed' as const }))
      const tiles = vi.fn(() => Promise.resolve({ key: 'k' }))
      const names = vi.fn(() => Promise.resolve(null))
      const assets = {
        readyYear: { load: ready },
        imageTiles: { meta: tiles, tile: vi.fn() },
        bakedNames: { load: names },
      } as unknown as MapAssetSources
      withEarlyFiles(assets, 'fr').startYear(1400)
      expect(ready).toHaveBeenCalledWith(1400)
      expect(tiles).toHaveBeenCalledWith(1400)
      expect(names).toHaveBeenCalledWith(1400, 'fr')
    })
  })

  describe('variants', () => {
    it('hands each of the three sources its early read, read once', async () => {
      const ready = vi.fn(() => Promise.resolve({ kind: 'computed' as const }))
      const tiles = vi.fn(() => Promise.resolve({ key: 'k' }))
      const names = vi.fn(() => Promise.resolve(null))
      const early = withEarlyFiles(
        {
          readyYear: { load: ready },
          imageTiles: { meta: tiles, tile: vi.fn() },
          bakedNames: { load: names },
        } as unknown as MapAssetSources,
        'fr'
      )
      early.startYear(1400)
      await early.assets.readyYear.load(1400)
      await early.assets.imageTiles.meta(1400)
      await early.assets.bakedNames.load(1400, 'fr')
      expect([ready, tiles, names].map((read) => read.mock.calls.length)).toEqual([1, 1, 1])
    })

    it('lets go of every read nobody took when cleared', async () => {
      const read = countedRead()
      const early = earlyRead(read.load, String)
      early.start(1400)
      early.clear()
      await early.load(1400)
      expect(read.calls).toEqual([1400, 1400])
    })

    it('reads on its own when nothing was started', async () => {
      const read = countedRead()
      const early = earlyRead(read.load, String)
      await early.load(1300)
      expect(read.calls).toEqual([1300])
    })

    it('gives a read started early once: the next load reads again', async () => {
      const read = countedRead()
      const early = earlyRead(read.load, String)
      early.start(1400)
      await early.load(1400)
      await early.load(1400)
      expect(read.calls).toEqual([1400, 1400])
    })

    it('starts a year once however often it is asked', () => {
      const read = countedRead()
      const early = earlyRead(read.load, String)
      early.start(1400)
      early.start(1400)
      expect(read.calls).toEqual([1400])
    })

    it('tells two languages of one year apart', async () => {
      const names = vi.fn((year: number, language: string) =>
        Promise.resolve(`${String(year)} ${language}`)
      )
      const early = earlyRead(names, (year, language) => `${String(year)} ${language}`)
      early.start(1400, 'fr')
      await expect(early.load(1400, 'en')).resolves.toBe('1400 en')
      expect(names).toHaveBeenCalledTimes(2)
    })
  })

  describe('managed errors', () => {
    it('hands the step the failure of a read started early', async () => {
      const early = earlyRead(
        (year: number) => Promise.reject(new Error(`HTTP 500 ${String(year)}`)),
        String
      )
      early.start(1400)
      await expect(early.load(1400)).rejects.toThrow('HTTP 500')
    })
  })

  describe('unmanaged errors', () => {
    // The guard is Vitest itself: an unhandled rejection during the run fails it, whichever test it lands in.
    it('does not fail the run with the failure of a read nobody takes', async () => {
      const early = earlyRead(
        (year: number) => Promise.reject(new Error(`HTTP 500 ${String(year)}`)),
        String
      )
      early.start(1400)
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(early).toBeDefined()
    })
  })

  describe('edge cases', () => {
    it('drops the oldest read nobody took once more wait than are kept', async () => {
      const read = countedRead()
      const early = earlyRead(read.load, String)
      for (let year = 0; year <= EARLY_FILES_KEPT; year++) early.start(year)
      await early.load(0)
      await early.load(1)
      // 0 was dropped and read again; 1 was still waiting.
      expect(read.calls.filter((year) => year === 0)).toHaveLength(2)
      expect(read.calls.filter((year) => year === 1)).toHaveLength(1)
    })
  })
})
