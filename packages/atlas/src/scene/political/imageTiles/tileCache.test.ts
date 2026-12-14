import { describe, expect, it } from 'vitest'

import { fakeTile, recordingUpload } from './testing/tileStandIns'
import { createTileStore } from './tileCache'
import { tileKey } from './tileFrame'

/** A tile's side in these tests. */
const PX = 2

/** Two tiers: one tile, then two by two. */
const TIERS = [
  { tilesX: 1, tilesY: 1 },
  { tilesX: 2, tilesY: 2 },
]

/** No tile kept. */
const NONE: ReadonlySet<string> = new Set()

/**
 * A store of so many layers, its uploads recorded.
 * @param capacity - the layers
 * @returns the store and what was sent to the GPU
 */
function store(capacity: number) {
  const upload = recordingUpload()
  return { store: createTileStore({ tilePx: PX, capacity, upload }), sent: upload.sent }
}

describe('createTileStore', () => {
  describe('happy path', () => {
    it('sends a tile to a free layer and writes its layer plus one in its page', () => {
      const { store: tiles, sent } = store(2)
      const page = tiles.openPage(TIERS)
      const image = fakeTile(PX)
      expect(page.place(tileKey(1, 1, 0), image, NONE)).toBe(true)
      expect(page.holds(tileKey(1, 1, 0))).toBe(true)
      // Tier 1 starts at row 1 of a page two wide: row 1, column 1.
      expect(page.pages.image.data?.[1 * 2 + 1]).toBe(1)
      expect(sent).toEqual([[0, image]])
    })

    // The dev, 2026-12-14: the page keeps no copy of the tiles — the texture is allocated on the GPU only.
    it('keeps no copy of the tiles in the page', () => {
      const { store: tiles } = store(4)
      expect([tiles.tiles.image.data, tiles.tiles.source.dataReady]).toEqual([null, false])
    })
  })

  describe('variants', () => {
    // The store is shared: a layer taken for one map's tile clears the other map's byte, never shows its pixels.
    it('lets go of the tile used longest ago, of any page, and clears its byte there', () => {
      const { store: tiles } = store(1)
      const a = tiles.openPage(TIERS)
      const b = tiles.openPage(TIERS)
      a.place(tileKey(1, 0, 0), fakeTile(PX), NONE)
      b.place(tileKey(1, 0, 0), fakeTile(PX), NONE)
      // Tier 1 starts at row 1 of a page two wide.
      expect([a.holds(tileKey(1, 0, 0)), a.pages.image.data?.[2]]).toEqual([false, 0])
      expect([b.holds(tileKey(1, 0, 0)), b.pages.image.data?.[2]]).toEqual([true, 1])
    })

    // Review ARCH-001: every map kept ready keeps its net — a map prepared beside it never takes the shown map's.
    it('never lets go of a map’s farthest tile for another map’s', () => {
      const { store: tiles } = store(1)
      const shown = tiles.openPage(TIERS)
      const prepared = tiles.openPage(TIERS)
      shown.place(tileKey(0, 0, 0), fakeTile(PX), NONE)
      expect(prepared.place(tileKey(0, 0, 0), fakeTile(PX), NONE)).toBe(false)
      expect(shown.holds(tileKey(0, 0, 0))).toBe(true)
    })

    it('lets go of a tile touched before of the two last, not the one touched since', () => {
      const { store: tiles } = store(2)
      const page = tiles.openPage(TIERS)
      page.place(tileKey(1, 0, 0), fakeTile(PX), NONE)
      page.place(tileKey(1, 1, 0), fakeTile(PX), NONE)
      page.touch(tileKey(1, 0, 0))
      page.place(tileKey(1, 0, 1), fakeTile(PX), NONE)
      expect([page.holds(tileKey(1, 0, 0)), page.holds(tileKey(1, 1, 0))]).toEqual([true, false])
    })
  })

  describe('managed errors', () => {
    it('places nothing when every layer holds a tile of its page in frame, and sends nothing', () => {
      const { store: tiles, sent } = store(1)
      const page = tiles.openPage(TIERS)
      page.place(tileKey(0, 0, 0), fakeTile(PX), NONE)
      expect(page.place(tileKey(1, 0, 0), fakeTile(PX), new Set([tileKey(0, 0, 0)]))).toBe(false)
      expect([page.holds(tileKey(1, 0, 0)), sent.length]).toEqual([false, 1])
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a picture that is not a tile’s size', () => {
      const page = store(1).store.openPage(TIERS)
      expect(() => page.place(tileKey(0, 0, 0), fakeTile(3), NONE)).toThrow('3 × 3')
    })

    it('refuses a tile placed in a page already closed', () => {
      const page = store(1).store.openPage(TIERS)
      page.close()
      expect(() => page.place(tileKey(0, 0, 0), fakeTile(PX), NONE)).toThrow('closed page')
    })
  })

  describe('edge cases', () => {
    it('frees a closed page’s layers for the others, and its page texture', () => {
      const { store: tiles } = store(1)
      const a = tiles.openPage(TIERS)
      const b = tiles.openPage(TIERS)
      let freed = 0
      a.pages.addEventListener('dispose', () => {
        freed += 1
      })
      a.place(tileKey(0, 0, 0), fakeTile(PX), NONE)
      a.close()
      a.close()
      expect([b.place(tileKey(0, 0, 0), fakeTile(PX), NONE), freed]).toEqual([true, 1])
    })

    it('refuses a store of more tiles than a page’s byte tells apart, or of none', () => {
      expect(() => store(256)).toThrow('1 to 255')
      expect(() => store(0)).toThrow('1 to 255')
      expect(store(255).store.capacity).toBe(255)
    })

    // Review ARCH-001: a tile whose upload failed never stays held — it is fetched again, never a hole for good.
    it('frees the layer of a tile whose upload failed, and throws on', () => {
      const tiles = createTileStore({
        tilePx: PX,
        capacity: 1,
        upload: () => {
          throw new Error('the GPU said no')
        },
      })
      const page = tiles.openPage(TIERS)
      expect(() => page.place(tileKey(0, 0, 0), fakeTile(PX), NONE)).toThrow('the GPU said no')
      expect(page.holds(tileKey(0, 0, 0))).toBe(false)
    })

    it('places a tile already held again as held, sending nothing', () => {
      const { store: tiles, sent } = store(1)
      const page = tiles.openPage(TIERS)
      page.place(tileKey(0, 0, 0), fakeTile(PX), NONE)
      const again = fakeTile(PX)
      expect(page.place(tileKey(0, 0, 0), again, NONE)).toBe(true)
      expect([sent.length, again.close.mock.calls.length]).toEqual([1, 1])
    })
  })
})
