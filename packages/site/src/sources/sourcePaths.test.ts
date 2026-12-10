// @vitest-environment node
import { rmSync } from 'node:fs'

import { afterAll, describe, expect, it } from 'vitest'

import { writeSampleExport } from './sampleExport'
import {
  citiesPath,
  citiesPlaceAt,
  cityAddresses,
  contradictionsPath,
  pageOfSegment,
  vassalsPath,
  worksPath,
  yearPath,
  yearPaths,
} from './sourcePaths'
import { readSourcesData } from './sourcesData.server'

const dir = writeSampleExport()
afterAll(() => {
  rmSync(dir, { recursive: true })
})

/** The sample, a page holding two cities: France is split, Toulouse too. */
const split = readSourcesData(dir, 2)
/** The sample, every list on one page. */
const whole = readSourcesData(dir)

/**
 * The list an address names in the split sample.
 * @param address - the address under the year's cities
 * @returns the place, or `null`
 */
const at = (address: string) =>
  citiesPlaceAt(split.year(1100).index, address.split('/'), split.addressOf)

describe('yearPath, citiesPath', () => {
  describe('happy path', () => {
    it('address a year, and a list of its cities by its chain from the head down', () => {
      expect(yearPath(1100)).toBe('/sources/1100')
      expect(citiesPath(1100, ['royaume-de-france', 'comte-de-toulouse'])).toBe(
        '/sources/1100/villes/royaume-de-france/comte-de-toulouse'
      )
    })
  })

  describe('variants', () => {
    it('address a year’s bibliography and its contradictions under the year', () => {
      expect([worksPath(1100), contradictionsPath(1100)]).toEqual([
        '/sources/1100/ouvrages',
        '/sources/1100/contradictions',
      ])
    })

    it('address who answers to whom, and its pages after the first', () => {
      expect([vassalsPath(1100), vassalsPath(1100, 2)]).toEqual([
        '/sources/1100/vassaux',
        '/sources/1100/vassaux/page-2',
      ])
    })

    it('read the page a segment names: none said is the first, anything else is no page', () => {
      const read = ['page-2', undefined, 'page-0', 'deux', 'page-2x'].map(pageOfSegment)
      expect(read).toEqual([2, 1, null, null, null])
    })

    it('name a page after the first, never the first', () => {
      expect(citiesPath(1100, ['sans-detenteur'], 1)).toBe('/sources/1100/villes/sans-detenteur')
      expect(citiesPath(1100, ['sans-detenteur'], 3)).toBe(
        '/sources/1100/villes/sans-detenteur/page-3'
      )
    })
  })

  // L3, L4, L5: N/A — two joins of what they are handed.
})

const head = (territory: number) => ({
  territory,
  name: 'x',
  cities: 0,
  pages: [],
  vassals: [],
})

describe('yearPaths', () => {
  describe('happy path', () => {
    it('list the year, then one page a list while every list fits a page', () => {
      expect(yearPaths(whole.year(1100).index, whole.addressOf)).toEqual([
        '/sources/1100',
        '/sources/1100/ouvrages',
        '/sources/1100/contradictions',
        '/sources/1100/vassaux',
        '/sources/1100/villes/royaume-de-france',
        '/sources/1100/villes/suzerain-inconnu/comte-de-foix',
        '/sources/1100/villes/sans-detenteur',
      ])
    })
  })

  describe('variants', () => {
    it('list every territory a split opens, down the tree', () => {
      expect(yearPaths(split.year(1100).index, split.addressOf)).toEqual([
        '/sources/1100',
        '/sources/1100/ouvrages',
        '/sources/1100/contradictions',
        '/sources/1100/vassaux',
        '/sources/1100/villes/royaume-de-france',
        '/sources/1100/villes/royaume-de-france/comte-de-toulouse',
        '/sources/1100/villes/royaume-de-france/comte-de-toulouse/vicomte-de-carcassonne',
        '/sources/1100/villes/suzerain-inconnu/comte-de-foix',
        '/sources/1100/villes/sans-detenteur',
      ])
    })

    it('list each page of the year’s links and of its contradictions', () => {
      const pages = { links: 3, contradictions: 2 }
      const paths = yearPaths(whole.year(1100).index, whole.addressOf, pages)
      expect(paths.filter((path) => /vassaux|contradictions/.test(path))).toEqual([
        '/sources/1100/contradictions',
        '/sources/1100/contradictions/page-2',
        '/sources/1100/vassaux',
        '/sources/1100/vassaux/page-2',
        '/sources/1100/vassaux/page-3',
      ])
    })

    it('list each page of a list cut by the alphabet', () => {
      const paths = yearPaths(readSourcesData(dir, 1).year(1100).index, split.addressOf)
      expect(paths).toContain('/sources/1100/villes/royaume-de-france/comte-de-toulouse/page-2')
    })
  })

  describe('managed errors', () => {
    it('refuse two pages of one path, naming it', () => {
      const index = { ...whole.year(1100).index, sovereigns: [head(1), head(2)] }
      expect(() => yearPaths(index, () => 'same')).toThrow(
        'two pages of sources get the path /sources/1100/villes/same'
      )
    })
  })

  describe('edge cases', () => {
    it('list the year alone when it has no city', () => {
      const empty = readSourcesData(writeSampleExportOnce([1100, 1200])).year(1200).index
      expect(yearPaths(empty, whole.addressOf)).toEqual([
        '/sources/1200',
        '/sources/1200/ouvrages',
        '/sources/1200/contradictions',
        '/sources/1200/vassaux',
      ])
    })
  })

  // L4: N/A — a walk of an index the core built.
})

const extra: string[] = []
afterAll(() => {
  for (const each of extra) rmSync(each, { recursive: true })
})

/**
 * Another sample folder, removed after the suite.
 * @param published - the years online
 * @returns the folder
 */
function writeSampleExportOnce(published: readonly number[]): string {
  const made = writeSampleExport(published)
  extra.push(made)
  return made
}

describe('citiesPlaceAt', () => {
  describe('happy path', () => {
    it('finds a territory by its address, with the territories down to it', () => {
      const place = at('royaume-de-france/comte-de-toulouse')
      expect(place?.trail.map(({ name }) => name)).toEqual([
        'royaume de France',
        'comté de Toulouse',
      ])
      expect([place?.unplaced, place?.page]).toEqual([false, 1])
      expect(place?.pages.flatMap(({ items }) => items.map(({ name }) => name.fr))).toEqual([
        'Albi',
        'Toulouse',
      ])
    })
  })

  describe('variants', () => {
    it('finds a head no link places under its own segment, and says so', () => {
      const place = at('suzerain-inconnu/comte-de-foix')
      expect([place?.unplaced, place?.trail.map(({ name }) => name)]).toEqual([
        true,
        ['comté de Foix'],
      ])
    })

    it('finds the cities without a holder, under no territory', () => {
      const place = at('sans-detenteur')
      expect([place?.trail, place?.pages[0]?.items[0]?.name.fr]).toEqual([[], 'Ys'])
    })

    it('reads the page an address names', () => {
      const index = readSourcesData(dir, 1).year(1100).index
      const place = citiesPlaceAt(
        index,
        ['royaume-de-france', 'comte-de-toulouse', 'page-2'],
        split.addressOf
      )
      expect([place?.page, place?.pages[1]?.items[0]?.name.fr]).toEqual([2, 'Toulouse'])
    })
  })

  describe('managed errors', () => {
    it.each([
      ['a territory the year does not have', 'royaume-de-castille'],
      ['a vassal under the wrong head', 'comte-de-toulouse'],
      ['a sovereign among the unplaced', 'suzerain-inconnu/royaume-de-france'],
      ['a page past the list’s last', 'royaume-de-france/page-9'],
      ['something under the cities without a holder', 'sans-detenteur/royaume-de-france'],
      ['the unplaced segment alone', 'suzerain-inconnu'],
    ])('finds nothing for %s', (_what, address) => {
      expect(at(address)).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('finds nothing for an empty address', () => {
      expect(citiesPlaceAt(split.year(1100).index, [], split.addressOf)).toBeNull()
    })

    it('reads « page-0 » as a territory’s address, which names none', () => {
      expect(at('royaume-de-france/page-0')).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('finds no page of cities without a holder in a year that has none', () => {
      const empty = readSourcesData(writeSampleExportOnce([1100, 1200])).year(1200).index
      expect(citiesPlaceAt(empty, ['sans-detenteur'], whole.addressOf)).toBeNull()
    })

    // Review QUAL-003: the pages the build lists and the pages a loader answers are the same pages.
    it.each([1, 2, 200])('finds every page the build lists, a page holding %s', (limit) => {
      const data = readSourcesData(dir, limit)
      const { index } = data.year(1100)
      const found = yearPaths(index, data.addressOf)
        .filter((path) => path.includes('/villes/'))
        .map((path) => path.replace('/sources/1100/villes/', '').split('/'))
        .map((segments) => citiesPlaceAt(index, segments, data.addressOf))
      expect(found).not.toContain(null)
    })
  })
})

describe('cityAddresses', () => {
  describe('happy path', () => {
    it('say where each city is listed: its page, at its anchor', () => {
      const addresses = cityAddresses(split.year(1100).index, split.addressOf)
      expect(Object.fromEntries(addresses)).toEqual({
        '1': '/sources/1100/villes/royaume-de-france#paris-1',
        '2': '/sources/1100/villes/royaume-de-france/comte-de-toulouse#toulouse-2',
        '3': '/sources/1100/villes/royaume-de-france/comte-de-toulouse#albi-3',
        '4': '/sources/1100/villes/royaume-de-france/comte-de-toulouse/vicomte-de-carcassonne#carcassonne-4',
        '5': '/sources/1100/villes/suzerain-inconnu/comte-de-foix#foix-5',
        '6': '/sources/1100/villes/sans-detenteur#ys-6',
      })
    })
  })

  describe('variants', () => {
    it('name the page of a city past the first of its list', () => {
      const cut = readSourcesData(dir, 1)
      const addresses = cityAddresses(cut.year(1100).index, cut.addressOf)
      expect(addresses.get('2')).toBe(
        '/sources/1100/villes/royaume-de-france/comte-de-toulouse/page-2#toulouse-2'
      )
    })

    it('say every city of the year, whatever the split', () => {
      for (const limit of [1, 2, 200]) {
        const data = readSourcesData(dir, limit)
        expect(cityAddresses(data.year(1100).index, data.addressOf).size).toBe(6)
      }
    })
  })

  describe('edge cases', () => {
    it('say none for a year with no city', () => {
      const empty = readSourcesData(writeSampleExportOnce([1100, 1200])).year(1200).index
      expect(cityAddresses(empty, whole.addressOf).size).toBe(0)
    })
  })

  // L3, L4: N/A — a walk of an index the core built, nothing to refuse.
})
