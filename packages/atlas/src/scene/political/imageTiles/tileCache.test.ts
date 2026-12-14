import { describe, expect, it } from 'vitest'

import { createTileStore } from './tileCache'
import { tileKey } from './tileFrame'

/** A tile's side in these tests. */
const PX = 2

/**
 * A tile's pixels, every byte one value.
 * @param value - the byte
 * @returns the pixels
 */
const tile = (value: number): Uint8Array => new Uint8Array(PX * PX * 4).fill(value)

/** Two tiers: one tile, then two by two. */
const TIERS = [
  { tilesX: 1, tilesY: 1 },
  { tilesX: 2, tilesY: 2 },
]

/** No tile kept. */
const NONE: ReadonlySet<string> = new Set()

describe('createTileStore', () => {
  describe('happy path', () => {
    it('places a tile in a layer and writes its layer plus one in its page', () => {
      const store = createTileStore({ tilePx: PX, capacity: 2 })
      const page = store.openPage(TIERS)
      expect(page.place(tileKey(1, 1, 0), tile(7), NONE)).toBe(true)
      expect(page.holds(tileKey(1, 1, 0))).toBe(true)
      // Tier 1 starts at row 1 of a page two wide: row 1, column 1.
      expect(page.pages.image.data?.[1 * 2 + 1]).toBe(1)
      expect(store.tiles.image.data?.slice(0, PX * PX * 4)).toEqual(tile(7))
    })
  })

  describe('variants', () => {
    // The store is shared: a layer taken for one map's tile clears the other map's byte, never shows its pixels.
    it('lets go of the tile used longest ago, of any page, and clears its byte there', () => {
      const store = createTileStore({ tilePx: PX, capacity: 1 })
      const a = store.openPage(TIERS)
      const b = store.openPage(TIERS)
      a.place(tileKey(1, 0, 0), tile(1), NONE)
      b.place(tileKey(1, 0, 0), tile(2), NONE)
      // Tier 1 starts at row 1 of a page two wide.
      expect([a.holds(tileKey(1, 0, 0)), a.pages.image.data?.[2]]).toEqual([false, 0])
      expect([b.holds(tileKey(1, 0, 0)), b.pages.image.data?.[2]]).toEqual([true, 1])
    })

    // Review ARCH-001: every map kept ready keeps its net — a map prepared beside it never takes the shown map's.
    it('never lets go of a map’s farthest tile for another map’s', () => {
      const store = createTileStore({ tilePx: PX, capacity: 1 })
      const shown = store.openPage(TIERS)
      const prepared = store.openPage(TIERS)
      shown.place(tileKey(0, 0, 0), tile(1), NONE)
      expect(prepared.place(tileKey(0, 0, 0), tile(2), NONE)).toBe(false)
      expect(shown.holds(tileKey(0, 0, 0))).toBe(true)
    })

    it('lets go of a tile touched before of the two last, not the one touched since', () => {
      const store = createTileStore({ tilePx: PX, capacity: 2 })
      const page = store.openPage(TIERS)
      page.place(tileKey(1, 0, 0), tile(1), NONE)
      page.place(tileKey(1, 1, 0), tile(2), NONE)
      page.touch(tileKey(1, 0, 0))
      page.place(tileKey(1, 0, 1), tile(3), NONE)
      expect([page.holds(tileKey(1, 0, 0)), page.holds(tileKey(1, 1, 0))]).toEqual([true, false])
    })
  })

  describe('managed errors', () => {
    it('places nothing when every layer holds a tile of its page in frame', () => {
      const store = createTileStore({ tilePx: PX, capacity: 1 })
      const page = store.openPage(TIERS)
      page.place(tileKey(0, 0, 0), tile(1), NONE)
      expect(page.place(tileKey(1, 0, 0), tile(2), new Set([tileKey(0, 0, 0)]))).toBe(false)
      expect(page.holds(tileKey(1, 0, 0))).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses pixels that are not a tile’s size', () => {
      const page = createTileStore({ tilePx: PX, capacity: 1 }).openPage(TIERS)
      expect(() => page.place(tileKey(0, 0, 0), new Uint8Array(3), NONE)).toThrow('3 bytes')
    })

    it('refuses a tile placed in a page already closed', () => {
      const page = createTileStore({ tilePx: PX, capacity: 1 }).openPage(TIERS)
      page.close()
      expect(() => page.place(tileKey(0, 0, 0), tile(1), NONE)).toThrow('closed page')
    })
  })

  describe('edge cases', () => {
    it('frees a closed page’s layers for the others, and its page texture', () => {
      const store = createTileStore({ tilePx: PX, capacity: 1 })
      const a = store.openPage(TIERS)
      const b = store.openPage(TIERS)
      let freed = 0
      a.pages.addEventListener('dispose', () => {
        freed += 1
      })
      a.place(tileKey(0, 0, 0), tile(1), NONE)
      a.close()
      a.close()
      expect([b.place(tileKey(0, 0, 0), tile(2), NONE), freed]).toEqual([true, 1])
    })

    it('holds 255 tiles at most: a page’s byte is a layer plus one', () => {
      expect(createTileStore({ tilePx: 1, capacity: 1000 }).capacity).toBe(255)
    })

    it('places a tile already held again as held, uploading nothing', () => {
      const store = createTileStore({ tilePx: PX, capacity: 1 })
      const page = store.openPage(TIERS)
      page.place(tileKey(0, 0, 0), tile(1), NONE)
      const version = store.tiles.version
      expect(page.place(tileKey(0, 0, 0), tile(9), NONE)).toBe(true)
      expect(store.tiles.version).toBe(version)
    })
  })
})
