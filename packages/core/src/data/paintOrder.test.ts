import { describe, expect, it } from 'vitest'

import {
  MAX_HOMAGE_DEPTH,
  deepestVassalBelow,
  effectiveSuzerains,
  homageDepth,
  homageLimit,
  paintOrder,
  paintRanks,
  vassalsOf,
  wouldExceedHomageDepth,
} from './paintOrder'

import type { YearTerritory } from './yearFormat'

/**
 * A territory with only what the order reads: its id and its suzerain.
 * @param id - its id
 * @param suzerain - whom it owes, or `null`
 * @returns the territory
 */
function territory(id: string, suzerain: string | null = null): YearTerritory {
  return {
    id,
    name: id,
    rank: null,
    status: null,
    suzerain,
    existsFrom: null,
    existsTo: null,
    colour: null,
    wikidata: null,
  }
}

describe('paintOrder', () => {
  describe('happy path', () => {
    // s16 — the suzerain at the back of its group, its vassals over it.
    it('paints a suzerain, then its vassals, then the next group', () => {
      const { order } = paintOrder([territory('fr'), territory('hre'), territory('normandy', 'fr')])
      expect(order).toEqual(['fr', 'normandy', 'hre'])
    })
  })

  describe('variants', () => {
    // s16 — "Then France is painted over the Empire / And Normandy … over the Empire with it".
    it('puts a vassal over the other group when its own group comes later in the list', () => {
      const { order } = paintOrder([territory('hre'), territory('fr'), territory('normandy', 'fr')])
      expect(order).toEqual(['hre', 'fr', 'normandy'])
    })

    it('ranks each territory by its place in the order, 0 at the back', () => {
      const ranks = paintRanks([territory('fr'), territory('hre'), territory('normandy', 'fr')])
      expect([...ranks]).toEqual([
        ['fr', 0],
        ['normandy', 1],
        ['hre', 2],
      ])
    })

    it('orders the vassals of one suzerain by the list', () => {
      const { order } = paintOrder([
        territory('fr'),
        territory('aquitaine', 'fr'),
        territory('normandy', 'fr'),
      ])
      expect(order).toEqual(['fr', 'aquitaine', 'normandy'])
    })

    it('walks a vassal of a vassal inside its group', () => {
      const { order } = paintOrder([
        territory('hre'),
        territory('fr'),
        territory('normandy', 'fr'),
        territory('bayeux', 'normandy'),
        territory('aquitaine', 'fr'),
      ])
      expect(order).toEqual(['hre', 'fr', 'normandy', 'bayeux', 'aquitaine'])
    })

    it('places a vassal listed before its suzerain inside the suzerain’s group', () => {
      const { order } = paintOrder([territory('normandy', 'fr'), territory('hre'), territory('fr')])
      expect(order).toEqual(['hre', 'fr', 'normandy'])
    })
  })

  describe('managed errors', () => {
    it('gives a territory whose suzerain is missing no effective suzerain', () => {
      expect([
        ...effectiveSuzerains([
          territory('fr'),
          territory('normandy', 'fr'),
          territory('x', 'gone'),
        ]),
      ]).toEqual([
        ['fr', null],
        ['normandy', 'fr'],
        ['x', null],
      ])
    })

    it('lets a territory whose suzerain is not in the list head its own group', () => {
      const { order, looped } = paintOrder([territory('fr'), territory('normandy', 'gone')])
      expect(order).toEqual(['fr', 'normandy'])
      expect(looped).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    // A loop of homage: the readers refuse it on load, the editor may hold one for a moment.
    it('paints the territories of a loop last, and names them, without walking for ever', () => {
      const { order, looped } = paintOrder([
        territory('a', 'b'),
        territory('b', 'a'),
        territory('fr'),
      ])
      expect(order).toEqual(['fr', 'a', 'b'])
      expect(looped).toEqual(['a', 'b'])
    })
  })

  describe('edge cases', () => {
    it('returns nothing for no territory', () => {
      expect(paintOrder([])).toEqual({ order: [], looped: [] })
    })

    it('paints a territory that owes itself, once', () => {
      const { order, looped } = paintOrder([territory('a', 'a')])
      expect(order).toEqual(['a'])
      expect(looped).toEqual(['a'])
    })
  })
})

describe('vassalsOf', () => {
  describe('happy path', () => {
    it('gives a territory’s vassals at any depth, itself left out', () => {
      const year = [territory('fr'), territory('nd', 'fr'), territory('bx', 'nd'), territory('hre')]
      expect([...vassalsOf(year, 'fr')].sort()).toEqual(['bx', 'nd'])
    })
  })

  describe('variants', () => {
    it('gives nothing for a territory with no vassal', () => {
      expect(vassalsOf([territory('fr'), territory('hre')], 'hre').size).toBe(0)
    })
  })

  // L3/L4: N/A — a walk over the declared suzerains.

  describe('edge cases', () => {
    it('stops on a loop already in the list', () => {
      expect([...vassalsOf([territory('a', 'b'), territory('b', 'a')], 'a')]).toEqual(['b'])
    })
  })
})

/**
 * A chain of homage `c0` ← `c1` ← … ← `c<depth>`, each owing the one before.
 * @param depth - the depth of its last territory
 * @param prefix - the ids' prefix, so two chains can share a list
 * @returns the territories, top first
 */
function chain(depth: number, prefix = 'c'): YearTerritory[] {
  return Array.from({ length: depth + 1 }, (_, level) =>
    territory(`${prefix}${String(level)}`, level === 0 ? null : `${prefix}${String(level - 1)}`)
  )
}

describe('homageDepth', () => {
  describe('happy path', () => {
    it('counts the suzerains above a territory', () => {
      expect(homageDepth(chain(3), 'c3')).toBe(3)
    })
  })

  describe('variants', () => {
    it('gives 0 for a territory owing nobody', () => {
      expect(homageDepth(chain(3), 'c0')).toBe(0)
    })
  })

  describe('managed errors', () => {
    it('ends the chain at a suzerain the list does not hold', () => {
      expect(homageDepth([territory('nd', 'gone')], 'nd')).toBe(0)
    })

    it('gives 0 for an id the list does not hold', () => {
      expect(homageDepth(chain(2), 'nowhere')).toBe(0)
    })
  })

  // L4: N/A — a walk over the declared suzerains, no input it cannot read.

  describe('edge cases', () => {
    it('stops on a loop already in the list', () => {
      expect(homageDepth([territory('a', 'b'), territory('b', 'a')], 'a')).toBe(1)
    })
  })
})

describe('deepestVassalBelow', () => {
  describe('happy path', () => {
    it('counts the levels of vassals below a territory', () => {
      expect(deepestVassalBelow(chain(4), 'c1')).toBe(3)
    })
  })

  describe('variants', () => {
    it('gives 0 for a territory with no vassal', () => {
      expect(deepestVassalBelow(chain(2), 'c2')).toBe(0)
    })

    it('follows the deepest branch, not the first', () => {
      const year = [
        territory('fr'),
        territory('nd', 'fr'),
        territory('an', 'fr'),
        territory('tr', 'an'),
      ]
      expect(deepestVassalBelow(year, 'fr')).toBe(2)
    })
  })

  // L3/L4: N/A — a walk over the declared suzerains.

  describe('edge cases', () => {
    it('stops on a loop already in the list', () => {
      expect(deepestVassalBelow([territory('a', 'b'), territory('b', 'a')], 'a')).toBe(1)
    })
  })
})

describe('wouldExceedHomageDepth', () => {
  describe('happy path', () => {
    it('allows a suzerain that seats the territory exactly at the limit', () => {
      const year = [...chain(MAX_HOMAGE_DEPTH - 1), territory('new')]
      expect(wouldExceedHomageDepth(year, 'new', `c${String(MAX_HOMAGE_DEPTH - 1)}`)).toBe(false)
    })

    it('refuses a suzerain that seats the territory one level past it', () => {
      const year = [...chain(MAX_HOMAGE_DEPTH), territory('new')]
      expect(wouldExceedHomageDepth(year, 'new', `c${String(MAX_HOMAGE_DEPTH)}`)).toBe(true)
    })
  })

  describe('variants', () => {
    // The trap: the territory itself stays within the limit, a vassal below it does not.
    it('refuses a suzerain that pushes a vassal below the territory past the limit', () => {
      const year = [...chain(4), ...chain(4, 'v')]
      // v0 under c4 sits at 5 — allowed alone — and drags v4 down to 9.
      expect(wouldExceedHomageDepth(year, 'v0', 'c4')).toBe(true)
    })

    it('reads a territory not created yet as having no vassal', () => {
      expect(wouldExceedHomageDepth(chain(MAX_HOMAGE_DEPTH - 1), null, 'c7')).toBe(false)
      expect(wouldExceedHomageDepth(chain(MAX_HOMAGE_DEPTH), null, 'c8')).toBe(true)
    })

    // The form asks it of every territory of the year: read once, it answers for each.
    it('answers for many suzerains over one reading of the year', () => {
      const tooDeep = homageLimit([...chain(MAX_HOMAGE_DEPTH), territory('new')], 'new')
      expect([tooDeep('c7'), tooDeep('c8'), tooDeep('c0'), tooDeep(null)]).toEqual([
        false,
        true,
        false,
        false,
      ])
    })

    it('never refuses owing nobody', () => {
      expect(wouldExceedHomageDepth(chain(MAX_HOMAGE_DEPTH), 'c8', null)).toBe(false)
    })
  })

  // L3/L4: N/A — arithmetic over two walks that read any list.

  describe('edge cases', () => {
    it('keeps the limit at 8, the depth the atlas’s fills are sized for', () => {
      expect(MAX_HOMAGE_DEPTH).toBe(8)
    })
  })
})
