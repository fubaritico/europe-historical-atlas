import { describe, expect, it, vi } from 'vitest'

import { openEmptyYear } from '../state/openEmptyYear'

import { writeCopyThenMap } from './autosaveWrite'

const PAGE = openEmptyYear(1100)

// The dev, 2026-11-02: the map open saves as you go; 2026-11-28: the autosave copy only when the author keeps it.
describe('writeCopyThenMap', () => {
  describe('happy path', () => {
    it('writes the autosave copy, then the map open', async () => {
      const order: string[] = []
      const write = writeCopyThenMap({
        keepCopy: () => true,
        saveCopy: vi.fn((_, map: string) => {
          order.push(`copy ${map}`)
          return Promise.resolve()
        }),
        saveMap: vi.fn(() => {
          order.push('map')
          return Promise.resolve()
        }),
      })
      await write(PAGE, '1100.autosave.2026-11-02T20-06-07')
      expect(order).toEqual(['copy 1100.autosave.2026-11-02T20-06-07', 'map'])
    })
  })

  describe('variants', () => {
    it('writes the map open alone while the copies are off', async () => {
      const saveCopy = vi.fn(() => Promise.resolve())
      const saveMap = vi.fn(() => Promise.resolve())
      const write = writeCopyThenMap({ keepCopy: () => false, saveCopy, saveMap })
      await write(PAGE, '1100.autosave.2026-11-28T15-00-00')

      expect(saveCopy).not.toHaveBeenCalled()
      expect(saveMap).toHaveBeenCalledOnce()
    })

    it('asks at each pause, so a copy ticked between two pauses is written from the next', async () => {
      let keep = false
      const saveCopy = vi.fn(() => Promise.resolve())
      const write = writeCopyThenMap({
        keepCopy: () => keep,
        saveCopy,
        saveMap: () => Promise.resolve(),
      })
      await write(PAGE, 'copy')
      keep = true
      await write(PAGE, 'copy')

      expect(saveCopy).toHaveBeenCalledOnce()
    })
  })

  describe('managed errors', () => {
    it('writes no map when the copy fails, and rejects for the keeper to say it', async () => {
      const saveMap = vi.fn(() => Promise.resolve())
      const write = writeCopyThenMap({
        keepCopy: () => true,
        saveCopy: () => Promise.reject(new Error('disk full')),
        saveMap,
      })
      await expect(write(PAGE, 'copy')).rejects.toThrow('disk full')
      expect(saveMap).not.toHaveBeenCalled()
    })

    it('rejects when the map fails after the copy was written', async () => {
      const write = writeCopyThenMap({
        keepCopy: () => true,
        saveCopy: () => Promise.resolve(),
        saveMap: () => Promise.reject(new Error('changed on disk')),
      })
      await expect(write(PAGE, 'copy')).rejects.toThrow('changed on disk')
    })
  })

  // L4, L5: N/A — two awaited calls.
})
