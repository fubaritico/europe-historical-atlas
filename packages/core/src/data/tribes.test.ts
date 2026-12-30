import { describe, expect, it } from 'vitest'

import { homageLevels } from './homageLevels'
import {
  asSeenAcrossTribes,
  distantIds,
  isTribe,
  isTribeEdge,
  isUnfilled,
  peopleShownFrom,
  styleOf,
  tribeIds,
  tribeStyleOf,
} from './tribes'

const TERRITORIES = [
  { id: 'prussians', rank: 'tribe' },
  { id: 'franks', rank: 'kingdom' },
  { id: 'cumans', rank: 'tribe' },
  { id: 'nobody', rank: null },
]

describe('tribes', () => {
  describe('happy path', () => {
    it('reads a territory ranked tribe as a tribe', () => {
      expect(isTribe({ rank: 'tribe' })).toBe(true)
    })

    // CARTO-439 and CARTO-447: three peoples, tribes in every respect but their look.
    // CARTO-447: a distant country is drawn with no fill, as the peoples are, but it is no people — it keeps its borders.
    it('reads the three peoples and a distant country as unfilled, each in its style, the distant country no people', () => {
      const ranks = ['confederation', 'tribe', 'tribe_outlined', 'distant']
      expect(ranks.map((rank) => isUnfilled({ rank }))).toEqual([true, true, true, true])
      expect([...distantIds(ranks.map((rank, index) => ({ id: String(index), rank })))]).toEqual([
        '3',
      ])
      expect([
        ranks.map((rank) => isTribe({ rank })),
        ranks.map((rank) => tribeStyleOf({ rank })),
      ]).toEqual([
        [true, true, true, false],
        ['band', 'margin', 'outlined', 'distant'],
      ])
    })

    // CARTO-841: a khanate drawn as a tribe 4 stays a khanate
    it('draws by the style chosen on the map, whatever the rank, else by the rank', () => {
      expect(tribeStyleOf({ rank: 'khanate', style: 'wide' })).toBe('wide')
      expect(isTribe({ rank: 'khanate', style: 'wide' })).toBe(true)
      expect(isUnfilled({ rank: 'tribe', style: 'filled' })).toBe(false)
      expect(styleOf({ rank: 'khanate' })).toBe('filled')
      expect(styleOf({ rank: 'tribe_4' })).toBe('wide')
      expect([...distantIds([{ id: 'mali', rank: 'empire', style: 'distant' }])]).toEqual(['mali'])
    })

    it('draws a people known by its name as a tribe, by its rank or by its style', () => {
      expect(styleOf({ rank: 'people' })).toBe('name')
      expect(tribeStyleOf({ rank: 'people' })).toBe('margin')
      expect(tribeStyleOf({ rank: 'duchy', style: 'name' })).toBe('margin')
    })

    it('gives a territory that is no people no style, its rank a name objects inherit included', () => {
      expect(
        ['kingdom', null, 'constructor', 'toString'].map((rank) => tribeStyleOf({ rank }))
      ).toEqual([null, null, null, null])
    })

    it('collects the ids of every tribe of the registry', () => {
      expect([...tribeIds(TERRITORIES)]).toEqual(['prussians', 'cumans'])
    })
  })

  describe('variants', () => {
    it('reads a kingdom as no tribe', () => {
      expect(isTribe({ rank: 'kingdom' })).toBe(false)
    })

    it('reads a border between a tribe and a kingdom as the kingdom’s, not a tribe’s edge', () => {
      expect(isTribeEdge({ between: ['franks', 'prussians'] }, tribeIds(TERRITORIES))).toBe(false)
    })

    it('reads a border between two tribes as a tribe’s edge', () => {
      expect(isTribeEdge({ between: ['prussians', 'cumans'] }, tribeIds(TERRITORIES))).toBe(true)
    })

    it('reads a tribe alone against the sea as a tribe’s edge', () => {
      expect(isTribeEdge({ between: ['cumans'] }, tribeIds(TERRITORIES))).toBe(true)
    })

    it('reads a border between two kingdoms as no tribe’s edge', () => {
      expect(isTribeEdge({ between: ['franks', 'nobody'] }, tribeIds(TERRITORIES))).toBe(false)
    })
  })

  describe('managed errors', () => {
    // L3: N/A — nothing is refused; a rank is a free text and any value is an answer.
    it('reads a territory with no rank as no tribe', () => {
      expect(isTribe({ rank: null })).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — pure reads over arrays.
    it('reads a border naming nobody as no tribe’s edge', () => {
      expect(isTribeEdge({ between: [] }, tribeIds(TERRITORIES))).toBe(false)
    })
  })

  describe('edge cases', () => {
    // The rank is compared exactly: a word near a people's rank is no people.
    it('does not read the rank peoples as a tribe', () => {
      expect(isTribe({ rank: 'peoples' })).toBe(false)
    })

    // `people` was no tribe until 2026-11-20, when it became the rank of a people known by its name alone (CARTO-487).
    it('reads the rank people as a tribe, since it is one of the ranks', () => {
      expect(isTribe({ rank: 'people' })).toBe(true)
    })

    it('does not read a capitalised Tribe as a tribe', () => {
      expect(isTribe({ rank: 'Tribe' })).toBe(false)
    })
  })
})

/** Two tribes of the Baltic. */
const TRIBES = new Set(['prussians', 'curonians'])

/**
 * A border as `asSeenAcrossTribes` reads it.
 * @param between - who it separates
 * @param relation - its relation, read off the chain of homage
 * @returns the border, no authored hand
 */
const border = (between: string[], relation: 'sovereign' | 'vassal' = 'sovereign') => ({
  between,
  relation,
  hand: null as string | null,
})

// The dev, 2026-10-18: across a tribe a state shows its frontier — « on ne peut pas considérer une tribu
// comme un état ».
// ATLAS-828: from afar a people that owes homage is a vassal like any other.
describe('peopleShownFrom', () => {
  const YEAR = [
    { id: 'moscow', rank: 'grand-principality', suzerain: null },
    { id: 'pechora', rank: 'tribe', suzerain: 'moscow' },
    { id: 'novgorod', rank: 'principality', suzerain: 'moscow' },
    { id: 'karelians', rank: 'people', suzerain: 'novgorod' },
    { id: 'sami', rank: 'people', suzerain: null },
    { id: 'horde', rank: 'confederation', suzerain: null },
    { id: 'nogai', rank: 'tribe', suzerain: 'horde' },
  ]
  const unfilled = new Set(YEAR.filter(isUnfilled).map(({ id }) => id))
  const homage = homageLevels(YEAR)
  const from = (id: string): number => peopleShownFrom(id, unfilled, homage)

  describe('happy path', () => {
    it('shows a people as one from its own depth of homage', () => {
      expect([from('pechora'), from('karelians')]).toEqual([1, 2])
    })
  })

  describe('variants', () => {
    it('shows a people that owes nobody at every level', () => {
      expect([from('sami'), from('horde')]).toEqual([0, 0])
    })

    // The dev, 2026-12-29: the peoples of Charlemagne's border are tribes at every zoom, never in the empire's blue.
    it('shows a tributary people of a country at every level', () => {
      const year = [
        { id: 'franks', suzerain: null },
        { id: 'sorbs', suzerain: 'franks', status: 'tributary' },
      ]
      expect(peopleShownFrom('sorbs', new Set(['sorbs']), homageLevels(year))).toBe(0)
    })

    // Its sovereign has no fill to be folded into: folded, it would vanish from afar.
    it('shows a people of a people at every level', () => {
      expect(from('nogai')).toBe(0)
    })
  })

  // L3, L4: N/A — the homage refuses an id it does not hold, tested there.

  describe('edge cases', () => {
    it('answers nought for a territory that is no people', () => {
      expect([from('moscow'), from('novgorod')]).toEqual([0, 0])
    })
  })
})

describe('asSeenAcrossTribes', () => {
  describe('happy path', () => {
    it('reads a border between a tribe and a kingdom as a frontier against unclaimed ground', () => {
      expect(asSeenAcrossTribes(border(['poland', 'prussians']), TRIBES)).toEqual({
        between: ['poland', 'prussians'],
        relation: 'unclaimed',
        hand: null,
      })
    })
  })

  describe('variants', () => {
    it('reads a tribe vassal of the kingdom it borders as that kingdom’s frontier, not the vassal hand', () => {
      expect(asSeenAcrossTribes(border(['poland', 'prussians'], 'vassal'), TRIBES).relation).toBe(
        'unclaimed'
      )
    })

    it('sets an authored hand aside across a tribe', () => {
      expect(
        asSeenAcrossTribes({ ...border(['prussians', 'poland']), hand: 'double' }, TRIBES).hand
      ).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('returns a border between two states as it was, the same object', () => {
      const between = border(['poland', 'hungary'])
      expect(asSeenAcrossTribes(between, TRIBES)).toBe(between)
    })
  })

  // L4: N/A — a pure reading of three fields, nothing thrown.

  describe('edge cases', () => {
    it('returns every border as it was when the year has no tribe', () => {
      const between = border(['poland', 'prussians'])
      expect(asSeenAcrossTribes(between, new Set())).toBe(between)
    })
  })
})
