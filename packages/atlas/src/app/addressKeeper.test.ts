import { describe, expect, it, vi } from 'vitest'

import { keepAddress } from './addressKeeper'

// ATLAS-618: the address follows the year shown, replaced, never pushed.

/**
 * A page in memory, at an address.
 * @param pathname - its path
 * @param search - its query
 * @returns the keeper's collaborators and the page
 */
function page(pathname = '/atlas/', search = '') {
  const at = { pathname, search }
  const replace = vi.fn((address: string) => {
    at.pathname = address.split('?')[0] ?? ''
  })
  return { deps: { base: '/atlas/', address: () => at, replace }, at, replace }
}

describe('keepAddress', () => {
  describe('happy path', () => {
    it('writes the year shown in the address', () => {
      const { deps, at } = page()
      keepAddress(deps, 1200)
      expect(at.pathname).toBe('/atlas/1200')
    })
  })

  describe('variants', () => {
    it('follows a change of map', () => {
      const { deps, at } = page('/atlas/1200')
      keepAddress(deps, 1300)
      expect(at.pathname).toBe('/atlas/1300')
    })

    // Mutation: a keeper writing every time would replace an address that already says the year.
    it('writes nothing when the address already says it', () => {
      const { deps, replace } = page('/atlas/1200')
      keepAddress(deps, 1200)
      expect(replace).not.toHaveBeenCalled()
    })

    it('keeps the query', () => {
      const { deps, replace } = page('/atlas/', '?icons=crown')
      keepAddress(deps, 1100)
      expect(replace).toHaveBeenCalledWith('/atlas/1100?icons=crown')
    })
  })

  // L3, L4: N/A — nothing it reads can fail, no asynchronous work.

  describe('edge cases', () => {
    it('writes nothing before the first map is shown', () => {
      const { deps, replace } = page()
      keepAddress(deps, null)
      expect(replace).not.toHaveBeenCalled()
    })
  })
})
