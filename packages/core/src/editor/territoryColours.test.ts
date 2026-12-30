import { describe, expect, it, vi } from 'vitest'

import { homageLevels } from '../data/homageLevels'
import {
  authoredRegionColours,
  authoredTintLevels,
  territoryColours,
  territoryNeighbours,
  uncolouredIds,
} from '../data/territoryColours'
import { createYearDocument, openYearDocument, saveYearDocument } from '../data/yearDocument'
import { NO_COLOUR } from '../data/yearFormat'
import { hexToRgb } from '../utils/color'

import { addAnchor, addTerritory, closeRing } from './documentEdits'
import { sharedBorderDocument } from './documentFixtures'

import type { HomageLevels } from '../data/homageLevels'
import type { Region } from '../data/regionSource'
import type { AuthoredYear } from '../data/yearFormat'

const PALETTE: [string, ...string[]] = ['#aa0000', '#00aa00', '#0000aa']

describe('territoryColours', () => {
  describe('happy path', () => {
    // s02 — "it takes a palette colour no neighbour is using".
    it('gives two neighbours two different palette slots', () => {
      const colours = territoryColours(sharedBorderDocument(), PALETTE)
      expect(colours.get('fr-couronne')).not.toBe(colours.get('hre'))
      expect(PALETTE).toContain(colours.get('fr-couronne'))
      expect(PALETTE).toContain(colours.get('hre'))
    })

    it('finds neighbours through the anchors their rings share', () => {
      expect(territoryNeighbours(sharedBorderDocument())).toEqual([new Set([1]), new Set([0])])
    })
  })

  describe('variants', () => {
    // s02 — "explicit when given".
    it('keeps a colour the author pinned', () => {
      const doc = sharedBorderDocument()
      const france = doc.territories[0]
      if (france) france.colour = '#123456'
      expect(territoryColours(doc, PALETTE).get('fr-couronne')).toBe('#123456')
    })

    it('gives a territory with no neighbour the first slot', () => {
      const doc = createYearDocument(1100)
      addTerritory(doc, { ...base('alone') })
      expect(territoryColours(doc, PALETTE).get('alone')).toBe('#aa0000')
    })

    // CARTO-445: an uncoloured territory is painted in nothing, and its neighbour takes the slot it would have taken.
    it('gives an uncoloured territory no colour, and no palette slot', () => {
      const doc = sharedBorderDocument()
      const france = doc.territories[0]
      if (france) france.colour = NO_COLOUR
      const colours = territoryColours(doc, PALETTE)
      expect(colours.has('fr-couronne')).toBe(false)
      expect(colours.get('hre')).toBe('#aa0000')
    })

    it('names the uncoloured territories of a registry', () => {
      expect(
        uncolouredIds([
          { id: 'chola', colour: NO_COLOUR },
          { id: 'france', colour: '#123456' },
          { id: 'hre', colour: null },
        ])
      ).toEqual(new Set(['chola']))
    })
  })

  describe('managed errors', () => {
    // L3: N/A — nothing is refused; an empty palette is excluded by the type.
    it('colours a territory with no ground, which is the normal starting state', () => {
      const doc = createYearDocument(1100)
      addTerritory(doc, base('fr'))
      expect(territoryColours(doc, PALETTE).get('fr')).toBe('#aa0000')
    })
  })

  describe('unmanaged errors', () => {
    // A claim naming a territory the registry lacks is ignored for adjacency rather than thrown on.
    it('ignores a claim whose territory is not in the registry', () => {
      const doc = sharedBorderDocument()
      doc.territories.pop()
      expect(territoryNeighbours(doc)).toEqual([new Set()])
    })
  })

  describe('edge cases', () => {
    // Touching at one corner is not sharing a border: no edge in common, no constraint on colour.
    it('does not count a single shared anchor as a border', () => {
      const doc = createYearDocument(1100)
      for (const point of [
        [0, 0],
        [1, 0],
        [1, 1],
        [2, 1],
        [2, 2],
      ] as [number, number][])
        addAnchor(doc, point, 0)
      addTerritory(doc, base('a'))
      addTerritory(doc, base('b'))
      closeRing(doc, 'a', [0, 1, 2])
      closeRing(doc, 'b', [2, 3, 4])
      expect(territoryNeighbours(doc)).toEqual([new Set(), new Set()])
    })
  })
})

/** A territory with only an id and a name. */
function base(id: string) {
  return {
    id,
    name: id,
    rank: null,
    status: null,
    suzerain: null,
    existsFrom: null,
    existsTo: null,
    colour: null,
    wikidata: null,
  }
}

const authored = () => ({ year: 1100, ...saveYearDocument(sharedBorderDocument()) })

describe('authoredRegionColours', () => {
  describe('happy path', () => {
    it('paints each region in its territory’s editor colour, in the regions’ order', () => {
      const byId = territoryColours(sharedBorderDocument(), PALETTE)

      const colours = authoredRegionColours(
        authored(),
        [{ territoryId: 'hre' }, { territoryId: 'fr-couronne' }],
        PALETTE
      )

      expect(colours).toEqual([
        hexToRgb(byId.get('hre') ?? ''),
        hexToRgb(byId.get('fr-couronne') ?? ''),
      ])
    })
  })

  describe('variants', () => {
    it('keeps a colour the author pinned', () => {
      const year = authored()
      const france = year.registry.territories.find((territory) => territory.id === 'fr-couronne')
      if (france) france.colour = '#123456'

      expect(authoredRegionColours(year, [{ territoryId: 'fr-couronne' }], PALETTE)).toEqual([
        { r: 0x12, g: 0x34, b: 0x56 },
      ])
    })
  })

  describe('managed errors', () => {
    // Every adapted region carries its id: a miss is a defect, never a guessed colour.
    it('refuses a region naming no territory of the year', () => {
      expect(() => authoredRegionColours(authored(), [{ territoryId: 'nobody' }], PALETTE)).toThrow(
        /names no territory/
      )
    })

    it('refuses a region carrying no territory id', () => {
      expect(() => authoredRegionColours(authored(), [{}], PALETTE)).toThrow(/names no territory/)
    })
  })

  // L4: N/A — a lookup over a map the year built; nothing awaited or caught.

  describe('edge cases', () => {
    it('answers no colour for no region', () => {
      expect(authoredRegionColours(authored(), [], PALETTE)).toEqual([])
    })
  })
})

/** France, Burgundy under it, Nevers under Burgundy, and Hungary alone — each colour pinned. */
function homageYear() {
  const doc = createYearDocument(1100)
  addTerritory(doc, { ...base('france'), colour: '#000001' })
  addTerritory(doc, { ...base('burgundy'), suzerain: 'france', colour: '#000002' })
  addTerritory(doc, { ...base('nevers'), suzerain: 'burgundy', colour: '#000003' })
  addTerritory(doc, { ...base('hungary'), colour: '#000004' })
  return { year: 1100, ...saveYearDocument(doc) }
}

const rgb = (b: number) => ({ r: 0, g: 0, b })

/**
 * The tint levels of a year, its colours and homage derived as the atlas derives them.
 * @param year - the year's three files
 * @param regions - the regions, by territory id
 * @param homage - the homage to read the levels from; the year's own by default
 * @returns one list per level
 */
const levelsOf = (
  year: AuthoredYear,
  regions: readonly Pick<Region, 'territoryId'>[],
  homage: HomageLevels = homageLevels(year.registry.territories)
) =>
  authoredTintLevels(
    territoryColours(openYearDocument(year), PALETTE),
    uncolouredIds(year.registry.territories),
    regions,
    homage
  )

/** France uncoloured, Burgundy under it in its own colour, Hungary uncoloured under nobody. */
function uncolouredYear() {
  const doc = createYearDocument(1100)
  addTerritory(doc, { ...base('france'), colour: NO_COLOUR })
  addTerritory(doc, { ...base('burgundy'), suzerain: 'france', colour: '#000002' })
  addTerritory(doc, { ...base('hungary'), colour: NO_COLOUR })
  return { year: 1100, ...saveYearDocument(doc) }
}

describe('authoredTintLevels', () => {
  const regions = [
    { territoryId: 'france' },
    { territoryId: 'burgundy' },
    { territoryId: 'nevers' },
    { territoryId: 'hungary' },
  ]

  describe('happy path', () => {
    it('paints each region in its ancestor at every level, level 0 first', () => {
      expect(levelsOf(homageYear(), regions)).toEqual([
        [rgb(1), rgb(1), rgb(1), rgb(4)],
        [rgb(1), rgb(2), rgb(2), rgb(4)],
        [rgb(1), rgb(2), rgb(3), rgb(4)],
      ])
    })

    it('ends on the colours the atlas painted before levels, exactly', () => {
      const year = authored()
      const pair = [{ territoryId: 'hre' }, { territoryId: 'fr-couronne' }]
      const levels = levelsOf(year, pair)
      expect(levels[levels.length - 1]).toEqual(authoredRegionColours(year, pair, PALETTE))
    })

    // The invariant the atlas's pipeline relies on: it asks the compute for `authoredRegionColours`, and
    // uses those tints as the deepest level beside the levels read from `territoryColours`.
    it('ends on authoredRegionColours for a year with sub-vassals, same year and palette', () => {
      const year = homageYear()
      const levels = levelsOf(year, regions)
      expect(levels).toHaveLength(3)
      expect(levels[2]).toEqual(authoredRegionColours(year, regions, PALETTE))
    })
  })

  describe('variants', () => {
    // CARTO-445: from afar a vassal wears its suzerain's colour — none, for an uncoloured suzerain.
    it('leaves an uncoloured territory unpainted at every level, and its vassal while it wears it', () => {
      const levels = levelsOf(uncolouredYear(), [
        { territoryId: 'france' },
        { territoryId: 'burgundy' },
        { territoryId: 'hungary' },
      ])
      expect(levels).toEqual([
        [null, null, null],
        [null, rgb(2), null],
      ])
    })

    it('paints an uncoloured vassal in its suzerain’s colour from afar, and nothing close up', () => {
      const doc = createYearDocument(1100)
      addTerritory(doc, { ...base('france'), colour: '#000001' })
      addTerritory(doc, { ...base('burgundy'), suzerain: 'france', colour: NO_COLOUR })
      const levels = levelsOf({ year: 1100, ...saveYearDocument(doc) }, [
        { territoryId: 'burgundy' },
      ])
      expect(levels).toEqual([[rgb(1)], [null]])
    })

    it('has one level for a year with no vassal', () => {
      expect(levelsOf(authored(), [{ territoryId: 'hre' }])).toHaveLength(1)
    })

    it('reads the levels from the homage it is handed', () => {
      const ancestorAt = vi.fn(() => 'france')
      const levels = levelsOf(homageYear(), [{ territoryId: 'nevers' }], {
        chainOf: () => [],
        ancestorAt,
        blockAt: (id) => id,
        splitLevel: () => 0,
        deepest: 1,
      })
      expect(levels).toEqual([[rgb(1)], [rgb(1)]])
      expect(ancestorAt).toHaveBeenCalledWith('nevers', 1)
    })

    it('paints from the colour map it is handed, not one of its own', () => {
      const colours = new Map([
        ['france', '#0000aa'],
        ['burgundy', '#0000bb'],
        ['nevers', '#0000cc'],
        ['hungary', '#0000dd'],
      ])
      const levels = authoredTintLevels(
        colours,
        new Set(),
        [{ territoryId: 'nevers' }],
        homageLevels(homageYear().registry.territories)
      )
      expect(levels).toEqual([[rgb(0xaa)], [rgb(0xbb)], [rgb(0xcc)]])
    })
  })

  describe('managed errors', () => {
    it('refuses a region naming no territory of the year', () => {
      expect(() => levelsOf(homageYear(), [{ territoryId: 'nobody' }])).toThrow(
        /names no territory/
      )
    })

    it('refuses a region carrying no territory id', () => {
      expect(() => levelsOf(homageYear(), [{}])).toThrow(/names no territory/)
    })
  })

  // L4: N/A — lookups over maps the year built; nothing awaited or caught.

  describe('edge cases', () => {
    it('answers every level empty for no region', () => {
      expect(levelsOf(homageYear(), [])).toEqual([[], [], []])
    })
  })
})
