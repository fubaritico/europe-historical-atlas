import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { referenceImages } from './referenceImages'
import { openEmptyYear } from './state/openEmptyYear'
import { createCartographerStore } from './state/store'
import { UNFRAMED } from './viewport/viewport'

afterEach(() => {
  vi.unstubAllGlobals()
})

/**
 * What the assembly is given, over a real store and a page opened on a map.
 * @returns the deps
 */
function deps() {
  return {
    store: createCartographerStore({
      edition: { document: openEmptyYear(1400), clone: cloneYearDocument },
      viewport: { viewport: UNFRAMED },
    }),
    mapName: { get: () => '1400', subscribe: () => () => undefined },
    report: vi.fn(),
    words: () => ({ t: (key: string) => key, locale: 'fr' as const }),
  }
}

/**
 * A `fetch` that has no image kept, and records what it is asked.
 * @returns the stub
 */
function stubFetch() {
  const asked: string[] = []
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url)
    return Promise.resolve({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify({ manifest: null })),
    })
  })
  return asked
}

describe('referenceImages', () => {
  describe('happy path', () => {
    it('gives the desk and the command that opens an image', () => {
      stubFetch()
      const images = referenceImages(deps(), 'localhost')

      expect(typeof images.open).toBe('function')
      expect(images.desk.get('none')).toBeNull()
    })

    it('asks for what the map was left with, on the author’s machine', async () => {
      const asked = stubFetch()
      referenceImages(deps(), 'localhost')
      await vi.waitFor(() => {
        expect(asked).toEqual(['/__images/1400'])
      })
    })
  })

  describe('variants', () => {
    it('keeps nothing online, where the dev server’s endpoint does not exist', async () => {
      const asked = stubFetch()
      referenceImages(deps(), 'atlas.example.org')
      await new Promise((resolve) => setTimeout(resolve, 0))

      expect(asked).toEqual([])
    })
  })

  // L3, L4, L5: N/A — an assembly of parts tested alone; what can fail is said by each of them.
})
