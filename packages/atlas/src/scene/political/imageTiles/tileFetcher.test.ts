import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fakeTile } from './testing/tileStandIns'
import {
  TILES_IN_FLIGHT,
  TILE_TRIES,
  TileLoadError,
  createTileFetcher,
  retryAfterMs,
} from './tileFetcher'
import { tileKey } from './tileFrame'

import type { TileImage } from './tileCache'
import type { TileAt } from './tileFrame'

/** A tile. */
const AT: TileAt = [1, 2, 3]

/** The tile, as the browser decodes it. */
const PIXELS = fakeTile()

/**
 * A fetcher over a load the test drives, on a clock it sets.
 * @param load - how a tile is fetched
 * @returns the fetcher, its spies and the clock
 */
function setup(load: (at: TileAt) => Promise<TileImage>) {
  const clock = { now: 0 }
  const place = vi.fn<(at: TileAt, image: TileImage) => boolean>(() => true)
  const giveUp = vi.fn()
  const loads = vi.fn(load)
  const fetcher = createTileFetcher({ load: loads, place, giveUp, now: () => clock.now })
  return { fetcher, place, giveUp, loads, clock }
}

/**
 * Let the promises settle.
 * @returns once they have
 */
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 0))

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createTileFetcher', () => {
  describe('happy path', () => {
    it('fetches a tile wanted and lays it', async () => {
      const { fetcher, place } = setup(() => Promise.resolve(PIXELS))
      fetcher.want(AT, false)
      await settle()
      expect(place).toHaveBeenCalledWith(AT, PIXELS)
    })
  })

  describe('variants', () => {
    it('asks nothing for a tile held, nor twice for one in flight', () => {
      const { fetcher, loads } = setup(() => new Promise(() => undefined))
      fetcher.want([0, 0, 0], true)
      fetcher.want(AT, false)
      fetcher.want(AT, false)
      expect(loads).toHaveBeenCalledTimes(1)
    })

    // Copilot's review of PR #7: a map kept ready counts its tiles in flight against its room.
    it('says which tiles are in flight, and how many, until they come', async () => {
      const { fetcher } = setup(() => Promise.resolve(PIXELS))
      fetcher.want(AT, false)
      const flying = [fetcher.flies(tileKey(...AT)), fetcher.inFlight()]
      await settle()
      expect([flying, [fetcher.flies(tileKey(...AT)), fetcher.inFlight()]]).toEqual([
        [true, 1],
        [false, 0],
      ])
    })

    it(`fetches ${String(TILES_IN_FLIGHT)} tiles at once at most`, () => {
      const { fetcher, loads } = setup(() => new Promise(() => undefined))
      for (let tx = 0; tx < TILES_IN_FLIGHT + 2; tx++) fetcher.want([0, tx, 0], false)
      expect(loads).toHaveBeenCalledTimes(TILES_IN_FLIGHT)
    })

    it('waits one second, then two, before trying a tile again', () => {
      expect([1, 2].map(retryAfterMs)).toEqual([1000, 2000])
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-12-14: the network is tried again, each failure said; given up after three.
    it(`tries a tile again after its wait, and gives it up after ${String(TILE_TRIES)} network failures`, async () => {
      const { fetcher, loads, giveUp, clock } = setup(() =>
        Promise.reject(new TileLoadError('network', 'offline'))
      )
      fetcher.want(AT, false)
      await settle()
      fetcher.want(AT, false)
      expect(loads).toHaveBeenCalledTimes(1)
      clock.now = 1000
      fetcher.want(AT, false)
      await settle()
      clock.now = 3000
      fetcher.want(AT, false)
      await settle()
      clock.now = 1e9
      fetcher.want(AT, false)
      expect([loads.mock.calls.length, giveUp.mock.calls.length]).toEqual([3, 1])
      expect(console.error).toHaveBeenCalledTimes(3)
    })

    it('gives up at once a tile that came unreadable', async () => {
      const { fetcher, giveUp } = setup(() =>
        Promise.reject(new TileLoadError('unreadable', 'not a PNG'))
      )
      fetcher.want(AT, false)
      await settle()
      expect(giveUp).toHaveBeenCalledWith(AT, expect.objectContaining({ kind: 'unreadable' }))
    })

    // Review ARCH-003: a tile given up is known as such, so the layer stops counting it as missing.
    it('says a tile given up as given up, and one waiting to be tried again as not', async () => {
      const { fetcher } = setup(() => Promise.reject(new TileLoadError('unreadable', 'not a PNG')))
      const { fetcher: waiting } = setup(() =>
        Promise.reject(new TileLoadError('network', 'offline'))
      )
      fetcher.want(AT, false)
      waiting.want(AT, false)
      await settle()
      expect([fetcher.gaveUp(tileKey(...AT)), waiting.gaveUp(tileKey(...AT))]).toEqual([
        true,
        false,
      ])
    })
  })

  // Review QUAL-001: a tile with no room in the store is not a failure — asked again after a wait, nothing said.
  describe('no room', () => {
    it('asks a tile refused for room again after a wait, never giving it up nor saying it failed', async () => {
      const { fetcher, place, loads, giveUp, clock } = setup(() => Promise.resolve(PIXELS))
      place.mockReturnValue(false)
      fetcher.want(AT, false)
      await settle()
      fetcher.want(AT, false)
      clock.now = retryAfterMs(1)
      fetcher.want(AT, false)
      await settle()
      expect([loads.mock.calls.length, giveUp.mock.calls.length]).toEqual([2, 0])
      expect(console.error).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    it('reads a failure that is not a tile’s as the network’s', async () => {
      const { fetcher, giveUp, clock } = setup(() =>
        Promise.reject(new TypeError('Failed to fetch'))
      )
      for (let i = 0; i < TILE_TRIES; i++) {
        fetcher.want(AT, false)
        await settle()
        clock.now += 10_000
      }
      expect(giveUp).toHaveBeenCalledWith(AT, expect.objectContaining({ kind: 'network' }))
    })

    it('gives up pixels the layer refuses as unreadable, never as an unhandled rejection', async () => {
      const { fetcher, place, giveUp } = setup(() => Promise.resolve(PIXELS))
      place.mockImplementation(() => {
        throw new Error('not a tile’s size')
      })
      fetcher.want(AT, false)
      await settle()
      expect(giveUp).toHaveBeenCalledWith(AT, expect.objectContaining({ kind: 'unreadable' }))
    })
  })

  describe('edge cases', () => {
    it('drops a tile that comes after it was stopped, and asks for none', async () => {
      let resolve: (image: TileImage) => void = () => undefined
      const { fetcher, place, loads } = setup(
        () =>
          new Promise((done) => {
            resolve = done
          })
      )
      fetcher.want(AT, false)
      fetcher.stop()
      resolve(PIXELS)
      await settle()
      fetcher.want([0, 0, 0], false)
      expect([place.mock.calls.length, loads.mock.calls.length]).toEqual([0, 1])
    })
  })
})
