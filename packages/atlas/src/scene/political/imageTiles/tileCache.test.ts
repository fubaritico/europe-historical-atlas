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
      expect(page.place(tileKey(1, 1, 0), image)).toBe(true)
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
      a.place(tileKey(1, 0, 0), fakeTile(PX))
      b.place(tileKey(1, 0, 0), fakeTile(PX))
      // Tier 1 starts at row 1 of a page two wide.
      expect([a.holds(tileKey(1, 0, 0)), a.pages.image.data?.[2]]).toEqual([false, 0])
      expect([b.holds(tileKey(1, 0, 0)), b.pages.image.data?.[2]]).toEqual([true, 1])
    })

    // Review ARCH-001: every map kept ready keeps its net — a map prepared beside it never takes the shown map's.
    it('never lets go of a map’s farthest tile, not even for another map’s farthest', () => {
      const { store: tiles } = store(1)
      const shown = tiles.openPage(TIERS)
      const prepared = tiles.openPage(TIERS)
      shown.place(tileKey(0, 0, 0), fakeTile(PX))
      expect(prepared.place(tileKey(0, 0, 0), fakeTile(PX))).toBe(false)
      expect(shown.holds(tileKey(0, 0, 0))).toBe(true)
    })

    it('lets go of a tile touched before of the two last, not the one touched since', () => {
      const { store: tiles } = store(2)
      const page = tiles.openPage(TIERS)
      page.place(tileKey(1, 0, 0), fakeTile(PX))
      page.place(tileKey(1, 1, 0), fakeTile(PX))
      page.touch(tileKey(1, 0, 0))
      page.place(tileKey(1, 0, 1), fakeTile(PX))
      expect([page.holds(tileKey(1, 0, 0)), page.holds(tileKey(1, 1, 0))]).toEqual([true, false])
    })
  })

  // ATLAS-640: the maps kept ready around the one shown fetch their tiles in frame too, ranked by nearness.
  describe('ranks', () => {
    it('never lets go of a tile in frame of the shown map for a date kept ready', () => {
      const { store: tiles } = store(1)
      const shown = tiles.openPage(TIERS)
      const ahead = tiles.openPage(TIERS)
      shown.follow(new Set([tileKey(1, 0, 0)]), 0)
      ahead.follow(new Set([tileKey(1, 0, 0)]), 1)
      shown.place(tileKey(1, 0, 0), fakeTile(PX))
      expect([ahead.room(), ahead.place(tileKey(1, 0, 0), fakeTile(PX))]).toEqual([0, false])
      expect(shown.holds(tileKey(1, 0, 0))).toBe(true)
    })

    it('lets go of a farther date’s tile in frame for a nearer date’s', () => {
      const { store: tiles } = store(1)
      const near = tiles.openPage(TIERS)
      const far = tiles.openPage(TIERS)
      near.follow(new Set([tileKey(1, 0, 0)]), 1)
      far.follow(new Set([tileKey(1, 0, 0)]), 2)
      far.place(tileKey(1, 0, 0), fakeTile(PX))
      expect([near.room(), near.place(tileKey(1, 0, 0), fakeTile(PX))]).toEqual([1, true])
      expect(far.holds(tileKey(1, 0, 0))).toBe(false)
    })

    // The plausible naive code lets go of the oldest tile whatever its frame: here, the far date's in frame.
    it('lets go of a tile out of frame before a farther date’s tile in frame, though used later', () => {
      const { store: tiles } = store(2)
      const shown = tiles.openPage(TIERS)
      const far = tiles.openPage(TIERS)
      far.follow(new Set([tileKey(1, 0, 0)]), 2)
      far.place(tileKey(1, 0, 0), fakeTile(PX))
      shown.place(tileKey(1, 1, 1), fakeTile(PX))
      shown.follow(new Set([tileKey(1, 0, 1)]), 0)
      shown.place(tileKey(1, 0, 1), fakeTile(PX))
      expect([far.holds(tileKey(1, 0, 0)), shown.holds(tileKey(1, 1, 1))]).toEqual([true, false])
    })

    // Review QUAL-003: a map just prepared has no rank yet, and its net must still find a layer.
    it('lets go of a farther date’s tile in frame for the net of a map not followed yet', () => {
      const { store: tiles } = store(1)
      const far = tiles.openPage(TIERS)
      far.follow(new Set([tileKey(1, 0, 0)]), 2)
      far.place(tileKey(1, 0, 0), fakeTile(PX))
      const fresh = tiles.openPage(TIERS)
      expect(fresh.place(tileKey(0, 0, 0), fakeTile(PX))).toBe(true)
      expect(far.holds(tileKey(1, 0, 0))).toBe(false)
    })

    it('never lets go of a tile in frame of the shown map for another map’s net', () => {
      const { store: tiles } = store(1)
      const shown = tiles.openPage(TIERS)
      shown.follow(new Set([tileKey(1, 0, 0)]), 0)
      shown.place(tileKey(1, 0, 0), fakeTile(PX))
      const fresh = tiles.openPage(TIERS)
      expect(fresh.place(tileKey(0, 0, 0), fakeTile(PX))).toBe(false)
      expect(shown.holds(tileKey(1, 0, 0))).toBe(true)
    })

    it('never lets go of a tile in frame of its own page for its net', () => {
      const { store: tiles } = store(1)
      const ahead = tiles.openPage(TIERS)
      ahead.follow(new Set([tileKey(1, 0, 0)]), 1)
      ahead.place(tileKey(1, 0, 0), fakeTile(PX))
      expect(ahead.place(tileKey(0, 0, 0), fakeTile(PX))).toBe(false)
      expect(ahead.holds(tileKey(1, 0, 0))).toBe(true)
    })

    it('counts as room the free layers and those it may take', () => {
      const { store: tiles } = store(3)
      const shown = tiles.openPage(TIERS)
      const ahead = tiles.openPage(TIERS)
      shown.follow(new Set([tileKey(1, 0, 0)]), 0)
      ahead.follow(new Set(), 1)
      shown.place(tileKey(0, 0, 0), fakeTile(PX))
      shown.place(tileKey(1, 0, 0), fakeTile(PX))
      // One free; the net and the shown map's tile in frame are not its to take.
      expect(ahead.room()).toBe(1)
      shown.place(tileKey(1, 1, 0), fakeTile(PX))
      expect(ahead.room()).toBe(1)
    })
  })

  describe('managed errors', () => {
    it('places nothing when every layer holds a tile of its page in frame, and sends nothing', () => {
      const { store: tiles, sent } = store(1)
      const page = tiles.openPage(TIERS)
      page.place(tileKey(0, 0, 0), fakeTile(PX))
      expect(page.place(tileKey(1, 0, 0), fakeTile(PX))).toBe(false)
      expect([page.holds(tileKey(1, 0, 0)), sent.length]).toEqual([false, 1])
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a picture that is not a tile’s size', () => {
      const page = store(1).store.openPage(TIERS)
      expect(() => page.place(tileKey(0, 0, 0), fakeTile(3))).toThrow('3 × 3')
    })

    it('refuses a rank that is not a whole number from nought', () => {
      const page = store(1).store.openPage(TIERS)
      expect(() => {
        page.follow(new Set(), -1)
      }).toThrow('ranked -1')
      expect(() => {
        page.follow(new Set(), 0.5)
      }).toThrow('ranked 0.5')
    })

    it('refuses a tile placed in a page already closed', () => {
      const page = store(1).store.openPage(TIERS)
      page.close()
      expect(() => page.place(tileKey(0, 0, 0), fakeTile(PX))).toThrow('closed page')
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
      a.place(tileKey(0, 0, 0), fakeTile(PX))
      a.close()
      a.close()
      expect([b.place(tileKey(0, 0, 0), fakeTile(PX)), freed, a.room()]).toEqual([true, 1, 0])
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
      expect(() => page.place(tileKey(0, 0, 0), fakeTile(PX))).toThrow('the GPU said no')
      expect(page.holds(tileKey(0, 0, 0))).toBe(false)
    })

    it('places a tile already held again as held, sending nothing', () => {
      const { store: tiles, sent } = store(1)
      const page = tiles.openPage(TIERS)
      page.place(tileKey(0, 0, 0), fakeTile(PX))
      const again = fakeTile(PX)
      expect(page.place(tileKey(0, 0, 0), again)).toBe(true)
      expect([sent.length, again.close.mock.calls.length]).toEqual([1, 1])
    })
  })
})
