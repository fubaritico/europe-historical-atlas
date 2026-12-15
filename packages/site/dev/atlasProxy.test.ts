import { describe, expect, it } from 'vitest'

import { ATLAS_DEV_SERVER, ATLAS_ROUTE, atlasDevTarget, atlasPath } from './atlasProxy'

describe('atlasProxy', () => {
  describe('happy path', () => {
    it('sends /atlas and everything under it to the atlas, and its page at /atlas/', () => {
      const route = new RegExp(ATLAS_ROUTE)
      expect(
        ['/atlas', '/atlas/', '/atlas/years/1100/year.ready.bin'].every((url) => route.test(url))
      ).toBe(true)
      expect(atlasPath('/atlas')).toBe('/atlas/')
    })
  })

  describe('variants', () => {
    it('keeps the query of the page’s address', () => {
      expect(new RegExp(ATLAS_ROUTE).test('/atlas?year=1100')).toBe(true)
      expect(atlasPath('/atlas?year=1100')).toBe('/atlas/?year=1100')
    })

    it('leaves every path under /atlas/ as it came', () => {
      expect(atlasPath('/atlas/')).toBe('/atlas/')
      expect(atlasPath('/atlas/src/main.ts?t=1')).toBe('/atlas/src/main.ts?t=1')
    })

    it('answers on the atlas’s fixed port, or where ATLAS_DEV_URL says', () => {
      expect(atlasDevTarget({})).toBe(ATLAS_DEV_SERVER)
      expect(atlasDevTarget({ ATLAS_DEV_URL: 'http://localhost:5273' })).toBe(
        'http://localhost:5273'
      )
    })
  })

  // L3: N/A — nothing refused: a path is the atlas's or the site's.
  // L4: N/A — strings from Vite and the process's environment.

  describe('edge cases', () => {
    it('keeps a page of the site whose name starts like the atlas’s for the site', () => {
      expect(new RegExp(ATLAS_ROUTE).test('/atlasfoo')).toBe(false)
      expect(new RegExp(ATLAS_ROUTE).test('/sources/atlas')).toBe(false)
    })
  })
})
