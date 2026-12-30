import { describe, expect, it, vi } from 'vitest'

import { describerOf, yearReader } from './bannerYear'
import { UNCOLOURED_CLOTH } from './settings'
import { franceYear } from './testing/franceYear'

import type { BannerYearSources } from './bannerYear'
import type { Heightmap } from '@europe-historical-atlas/core/data/heightmap'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

const BLUE = { r: 5, g: 93, b: 217 }
const GREEN = { r: 89, g: 192, b: 102 }

/**
 * The map's sources over a year: from afar both wear France's blue, close up Aquitaine its own green.
 * @param regionSet - the year, or none
 * @returns the sources
 */
function sources(regionSet: RegionSet | null = franceYear()): BannerYearSources {
  return {
    regionSet,
    tintLevels: [
      [BLUE, BLUE],
      [BLUE, GREEN],
    ],
    heightmap: { meta: { width: 100, height: 100 } } as unknown as Heightmap,
    territories: [],
  }
}

describe('yearReader', () => {
  describe('happy path', () => {
    it('reads the year’s territories and homage, and tells the reading once', () => {
      const onRead = vi.fn()
      const read = yearReader(sources(), onRead)
      const year = read()
      expect(year?.homage.ancestorAt('aquitaine', 0)).toBe('fr-couronne')
      expect(year?.locator.territoryAt({ u: 0.8, v: 0.5 }, 1)).toBe('aquitaine')
      expect(read()).toBe(year)
      expect(onRead).toHaveBeenCalledOnce()
    })
  })

  describe('variants', () => {
    it('reads again, and tells it, when the region set changes', () => {
      const onRead = vi.fn()
      const map = sources()
      const read = yearReader(map, onRead)
      const first = read()
      ;(map as { regionSet: RegionSet }).regionSet = franceYear()
      expect(read()).not.toBe(first)
      expect(onRead).toHaveBeenCalledTimes(2)
    })
  })

  describe('managed errors', () => {
    it('reads nothing of a year from the payloads, with no registry, and tells nothing', () => {
      const { year, regions } = franceYear()
      const onRead = vi.fn()
      expect(yearReader(sources({ year, regions }), onRead)()).toBeNull()
      expect(onRead).not.toHaveBeenCalled()
    })
  })

  // L4: N/A — the year is checked when it is read from its files (`yearConsistency`), never here.

  describe('edge cases', () => {
    it('reads nothing before a year', () => {
      expect(yearReader(sources(null), vi.fn())()).toBeNull()
    })

    // Review QUAL-020: a reading kept from before the relief left the year with no banner until the next year.
    it('reads the year once the relief’s grid is in, not before', () => {
      const onRead = vi.fn()
      const map = { ...sources(), heightmap: null }
      const read = yearReader(map, onRead)
      expect(read()).toBeNull()
      ;(map as { heightmap: unknown }).heightmap = { meta: { width: 100, height: 100 } }
      expect(read()).not.toBeNull()
      expect(onRead).toHaveBeenCalledOnce()
    })
  })
})

describe('describerOf', () => {
  describe('happy path', () => {
    it('describes a territory in the colour the fills paint it at a level', () => {
      const map = sources()
      const describe = describerOf(map, yearReader(map, vi.fn()), 'fr')
      expect(describe('fr-couronne', 0)).toEqual({
        name: 'Reaume de France',
        title: null,
        rank: 'kingdom',
        colour: 'rgb(5, 93, 217)',
      })
      expect(describe('aquitaine', 1)?.colour).toBe('rgb(89, 192, 102)')
    })
  })

  describe('variants', () => {
    it('dresses a territory the map does not fill in its colour from the registry', () => {
      const year = franceYear()
      const france = year.authored?.year.registry.territories.find(({ id }) => id === 'fr-couronne')
      if (france === undefined) throw new Error('no France in the fixture')
      ;(france as { colour: string | null }).colour = '#c9a46a'
      const map = { ...sources(year), tintLevels: [[null, null]] } as BannerYearSources
      expect(describerOf(map, yearReader(map, vi.fn()), 'fr')('fr-couronne', 0)?.colour).toBe(
        '#c9a46a'
      )
    })

    // The cloth is the colour under the pointer: from afar, the ground the tributary peoples share.
    it('dresses a tributary people in the colour of the ground it shares from afar, in its own close up', () => {
      const year = franceYear()
      const territories: YearTerritory[] = year.authored?.year.registry.territories ?? []
      const aquitaine = territories.find(({ id }) => id === 'aquitaine')
      if (aquitaine === undefined) throw new Error('no Aquitaine in the fixture')
      const people = { ...aquitaine, rank: 'tribe', status: 'tributary', suzerain: 'fr-couronne' }
      Object.assign(aquitaine, people, { colour: '#222222' })
      territories.push({ ...people, id: 'first', colour: '#111111' })
      // Laid first, so it stands for both, whatever the registry's order.
      const [ground] = year.regions
      if (ground === undefined) throw new Error('no region in the fixture')
      year.regions.unshift({ ...ground, territoryId: 'first' })
      const map = {
        ...sources(year),
        tintLevels: [
          [BLUE, null],
          [BLUE, null],
        ],
      } as BannerYearSources
      const describe = describerOf(map, yearReader(map, vi.fn()), 'fr')
      expect([describe('aquitaine', 0)?.colour, describe('aquitaine', 1)?.colour]).toEqual([
        '#111111',
        '#222222',
      ])
    })
  })

  describe('managed errors', () => {
    // ATLAS-448: the country's name read from its territory, in the page's language
    it('writes the territory’s name in the page’s language, with its capital', () => {
      const year = franceYear()
      const france = year.authored?.year.registry.territories.find(({ id }) => id === 'fr-couronne')
      if (france === undefined) throw new Error('no France in the fixture')
      const territory = {
        id: 106,
        name: 'royaume de France',
        wikidata: france.wikidata,
        names: [{ language: 'en' as const, form: 'Kingdom of France' }],
      }
      const map = { ...sources(year), territories: [territory] }
      if (france.wikidata === null) (france as { cmsId?: number }).cmsId = 106
      const describe = (locale: 'fr' | 'en') =>
        describerOf(map, yearReader(map, vi.fn()), locale)('fr-couronne', 0)?.name
      expect([describe('fr'), describe('en')]).toEqual(['Royaume de France', 'Kingdom of France'])
    })

    // ATLAS-815: « none » handed on as a colour left the cloth in the last banner's
    it('gives a people known by its name alone the plain cloth, and its title in the page’s language only', () => {
      const year = franceYear()
      const france = year.authored?.year.registry.territories.find(({ id }) => id === 'fr-couronne')
      if (france === undefined) throw new Error('no France in the fixture')
      Object.assign(france, { colour: 'none', rank: 'tribe', wikidata: null, cmsId: 3316 })
      const territory = { id: 3316, name: 'Marcomans', wikidata: null, names: [] }
      const map = {
        ...sources(year),
        tintLevels: [[null, null]],
        territories: [territory],
      } as unknown as BannerYearSources
      const describe = (locale: 'fr' | 'en', shown = 200) => {
        const on = { ...map, regionSet: { ...year, year: shown } }
        return describerOf(on, yearReader(on, vi.fn()), locale)('fr-couronne', 0)
      }
      expect(describe('fr')).toEqual({
        name: 'Marcomans',
        title: 'Tribu des',
        rank: 'tribe',
        colour: UNCOLOURED_CLOTH,
      })
      expect(describe('en')?.title).toBeNull()
      // A map whose titles were not read one by one writes none.
      expect(describe('fr', 1400)?.title).toBeNull()
    })

    it('describes nothing the registry does not hold', () => {
      const map = sources()
      expect(describerOf(map, yearReader(map, vi.fn()), 'fr')('nowhere', 0)).toBeNull()
    })
  })

  // L4: N/A — the year's reading and the registry are the map's own, read above.
  // L5: N/A — a level past the deepest reads the deepest tints (`tintOf`), covered by the layer's vassal case.
})
