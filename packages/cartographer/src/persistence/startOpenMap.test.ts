import { describe, expect, it, vi } from 'vitest'

import { persistenceWords } from './persistenceWords'
import { startOpenMap } from './startOpenMap'

import type { OpenMapDeps } from './startOpenMap'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/**
 * The map's world, stood in: a session that reads at once, a signed-out session, a backdrop the test hands.
 * @param backdrop - the backdrop's preparation
 * @param read - the map's read
 * @returns the deps, and what was said
 */
function world(
  backdrop: Promise<unknown>,
  read: Promise<void> = Promise.resolve(),
  phase: 'ready' | 'blocked' = 'ready',
  signedIn = false
) {
  const unsubscribed = vi.fn()
  const subscribed = vi.fn(() => unsubscribed)
  const opening: boolean[] = []
  const alarm = vi.fn()
  const showCities = vi.fn()
  const close = vi.fn<() => void>()
  const deps: OpenMapDeps = {
    session: {
      openOnStartup: () => read,
      saveSilently: () => Promise.resolve(),
      map: () => '1100',
      phase: () => phase,
    },
    autosave: {
      store: {
        getState: () => ({ document: { year: 1100 } as unknown as YearDocument, version: 0 }),
        subscribe: subscribed,
      },
      keepCopy: () => false,
      saveCopy: () => Promise.resolve(),
      now: () => new Date(),
      timers: { set: () => 0, clear: () => undefined },
      report: vi.fn(),
      words: () => persistenceWords('en'),
    },
    signedIn: {
      getState: () => ({ session: signedIn ? { kind: 'signedIn' } : { kind: 'signedOut' } }),
      subscribe: () => () => undefined,
    } as unknown as OpenMapDeps['signedIn'],
    showCities,
    backdrop,
    setOpening: (value) => opening.push(value),
    alarms: { raise: alarm },
    tabMap: {
      follow: (map) => {
        if (map === null) close()
      },
    },
    mapName: { set: vi.fn() },
  }
  return { deps, opening, alarm, showCities, close, subscribed, unsubscribed }
}

describe('startOpenMap', () => {
  describe('happy path', () => {
    it('greys the menus while the map opens, then gives them back and shows the year’s cities', async () => {
      const { deps, opening, alarm, showCities, close } = world(Promise.resolve())
      const done = startOpenMap(deps)
      expect(opening).toEqual([true])
      await done
      expect(opening).toEqual([true, false])
      expect(showCities).toHaveBeenCalledTimes(1)
      expect(alarm).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    it('closes a map its session refused, the backdrop prepared', async () => {
      const { deps, close, opening } = world(Promise.resolve(), Promise.resolve(), 'blocked')
      await startOpenMap(deps)
      expect(close).toHaveBeenCalledTimes(1)
      expect(opening).toEqual([true, false])
    })
  })

  describe('managed errors', () => {
    // A map closed at its opening is not shown: nothing of it is saved any more
    it('stops the automatic save of a map read, then closed for its backdrop', async () => {
      let fail: (reason: Error) => void = () => undefined
      const backdrop = new Promise((_ok, ko: (reason: Error) => void) => {
        fail = ko
      })
      const { deps, close, subscribed, unsubscribed } = world(
        backdrop,
        Promise.resolve(),
        'ready',
        true
      )
      const done = startOpenMap(deps)
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(subscribed).toHaveBeenCalledTimes(1)
      fail(new Error('worker died'))
      await done
      expect(close).toHaveBeenCalledTimes(1)
      expect(unsubscribed).toHaveBeenCalledTimes(1)
    })

    it('never starts the automatic save of a map closed before its read was done', async () => {
      const { deps, subscribed } = world(
        Promise.reject(new Error('worker died')),
        Promise.resolve(),
        'ready',
        true
      )
      await startOpenMap(deps)
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(subscribed).not.toHaveBeenCalled()
    })

    it('says a failed backdrop in the dialogue, in the page’s words, and gives the menus back', async () => {
      const { deps, opening, alarm, close } = world(Promise.reject(new Error('worker died')))
      await startOpenMap(deps)
      expect(alarm).toHaveBeenCalledWith({
        topic: 'year',
        text: persistenceWords('en').t('backdropFailed'),
        sign: 'error',
      })
      expect(close).toHaveBeenCalledTimes(1)
      expect(opening).toEqual([true, false])
    })
  })

  // L4: N/A — a read that throws is `mapOpening`'s, tested there

  describe('edge cases', () => {
    it('shows the cities even when the read fails, then gives the menus back', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { deps, opening, showCities } = world(Promise.resolve(), Promise.reject(new Error('x')))
      await startOpenMap(deps)
      expect(showCities).toHaveBeenCalledTimes(1)
      expect(opening).toEqual([true, false])
      error.mockRestore()
    })
  })
})
