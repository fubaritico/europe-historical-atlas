import { describe, expect, it, vi } from 'vitest'

import { ADDRESS_INTERVAL_MS, keepAddress } from './addressKeeper'

import type { AddressKeeperDeps } from './addressKeeper'
import type { MapCameraState } from '../controls/mapCameraStore'

// ATLAS-618, s16 « the address follows the map »: replaced, never pushed.

/**
 * A keeper over a page in memory.
 * @param shown - the year on screen
 * @param search - the query at the start
 * @returns the keeper, the address written, the view's setter and the interval's call
 */
function kept(shown: number | null = 1200, search = '') {
  const page = { pathname: '/atlas/', search }
  let view: MapCameraState = { target: [0.5, 0, -1], zoom: 0.5 }
  let tick: () => void = () => undefined
  const replace = vi.fn((address: string) => {
    const [pathname, query] = address.split('?')
    page.pathname = pathname ?? ''
    page.search = query === undefined ? '' : `?${query}`
  })
  const stop = vi.fn()
  const deps: AddressKeeperDeps = {
    base: '/atlas/',
    shownYear: () => shown,
    view: () => view,
    address: () => page,
    replace,
    every: (call, ms) => {
      expect(ms).toBe(ADDRESS_INTERVAL_MS)
      tick = call
      return stop
    },
  }
  const keeper = keepAddress(deps)
  return {
    keeper,
    page,
    replace,
    stop,
    tick: () => {
      tick()
    },
    move: (next: MapCameraState) => {
      view = next
    },
  }
}

describe('keepAddress', () => {
  describe('happy path', () => {
    it('writes the year shown and the view once a year is shown', () => {
      const { keeper, page } = kept()
      keeper.sync()
      expect(page.pathname + page.search).toBe('/atlas/1200?vue=0.5,-1,0.5')
    })
  })

  describe('variants', () => {
    it('follows the view at the interval', () => {
      const { tick, move, page } = kept()
      move({ target: [1, 0, 2], zoom: 0.8 })
      tick()
      expect(page.search).toBe('?vue=1,2,0.8')
    })

    // Mutation: a keeper writing at every tick would replace the address sixty times a minute for nothing.
    it('writes nothing while the address already says it', () => {
      const { keeper, tick, replace } = kept()
      keeper.sync()
      tick()
      tick()
      expect(replace).toHaveBeenCalledTimes(1)
    })

    it('keeps the query’s other keys', () => {
      const { keeper, page } = kept(1200, '?icons=crown')
      keeper.sync()
      expect(page.search).toBe('?icons=crown&vue=0.5,-1,0.5')
    })
  })

  // L3: N/A — nothing it reads can fail; L4: N/A — no asynchronous work.

  describe('edge cases', () => {
    it('writes nothing before the first map is shown', () => {
      const { keeper, tick, replace } = kept(null)
      keeper.sync()
      tick()
      expect(replace).not.toHaveBeenCalled()
    })

    it('stops its interval when disposed', () => {
      const { keeper, stop } = kept()
      keeper.dispose()
      expect(stop).toHaveBeenCalledTimes(1)
    })
  })
})
