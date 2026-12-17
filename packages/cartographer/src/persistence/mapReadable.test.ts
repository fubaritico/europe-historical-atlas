import { afterEach, describe, expect, it, vi } from 'vitest'

import { mapReadable } from './mapReadable'
import { persistenceWords } from './persistenceWords'

import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * An archive whose reading succeeds or throws.
 * @param read - what the reading does
 * @returns the deps and the report
 */
function world(read: () => Promise<YearDocument>) {
  const report = vi.fn()
  return { deps: { archive: { open: read }, report, words: () => persistenceWords('en') }, report }
}

describe('mapReadable', () => {
  describe('happy path', () => {
    it('lets the page go to a map it can read, saying nothing', async () => {
      const { deps, report } = world(() =>
        Promise.resolve({ year: 1100 } as unknown as YearDocument)
      )
      expect(await mapReadable(deps, '1100')).toBe(true)
      expect(report).not.toHaveBeenCalled()
    })
  })

  // L2: N/A — one reading, read or not

  describe('managed errors', () => {
    // The dev: « s'il y a un problème de chargement, tu as la modale, c'est tout »
    it('keeps the page where it is for a map it cannot read, said in the dialogue and the console', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { deps, report } = world(() => Promise.reject(new SyntaxError('not JSON')))
      expect(await mapReadable(deps, 'echec')).toBe(false)
      expect(report).toHaveBeenCalledWith({
        tone: 'alarm',
        topic: 'year',
        text: 'echec could not be read, so the map does not open (details in the console)',
      })
      expect(error).toHaveBeenCalledTimes(1)
    })
  })

  // L4: N/A — any throw of the reading is the managed case above; L5: N/A — no boundary
})
