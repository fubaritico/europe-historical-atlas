// @vitest-environment node
import { rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { afterAll, describe, expect, it } from 'vitest'

import { writeSampleExport } from './sampleExport'
import { CENTURIES, readSourcesData } from './sourcesData.server'

const made: string[] = []

/**
 * A sample export in a folder removed after the suite.
 * @param published - the years online
 * @returns the folder
 */
function sample(published?: readonly number[]): string {
  const dir = writeSampleExport(published)
  made.push(dir)
  return dir
}

afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true })
})

describe('readSourcesData', () => {
  describe('happy path', () => {
    it('reads the years online and indexes a year from its file', () => {
      const data = readSourcesData(sample())
      expect(data.published).toEqual([1100])
      const { index, sheets, works } = data.year(1100)
      expect(index.counters).toEqual({ cities: 6, proofs: 4, deductions: 1, sources: 2 })
      expect(sheets.get('4')?.place.name.fr).toBe('Carcassonne')
      // The sample's sources are filed under no kind: listed apart, never guessed as scholars' works
      expect(works.unfiled.map(({ work }) => work.address)).toEqual(['devic', 'suger'])
    })

    it('stacks every century, each date with its state and its number of city sheets', () => {
      const { stack } = readSourcesData(sample())
      expect(stack.map(({ year }) => year)).toEqual(CENTURIES)
      expect(stack.filter(({ state }) => state !== 'to-come')).toEqual([
        { year: 1100, state: 'published', cities: 6 },
        { year: 1500, state: 'under-way', cities: 1 },
      ])
    })
  })

  describe('variants', () => {
    // CMS-676: the links of `links.json` that hold in the year, by the territory answered to.
    it('reads who answers to whom in a year, and names a source by its id', () => {
      const data = readSourcesData(sample())
      const groups = data.year(1100).vassals.flatMap((page) => page.groups)
      expect(groups.map(({ suzerain, links }) => [suzerain, links.length])).toEqual([
        ['comté de Toulouse', 1],
        ['royaume de France', 1],
      ])
      expect(data.year(1500).vassals).toEqual([])
      expect(data.sourceOf('30').author).toBe('Claude Devic')
    })

    it('gives a territory the same address whatever the year', () => {
      const data = readSourcesData(sample())
      expect([data.addressOf(1), data.addressOf(3)]).toEqual([
        'royaume-de-france',
        'vicomte-de-carcassonne',
      ])
    })

    it('indexes a year once, the second page that asks handed the same', () => {
      const data = readSourcesData(sample())
      expect(data.year(1100)).toBe(data.year(1100))
    })

    it('cuts the tree by the limit it is handed', () => {
      const [france] = readSourcesData(sample(), 2).year(1100).index.sovereigns
      expect(france?.vassals.map(({ name }) => name)).toEqual(['comté de Toulouse'])
    })

    it('reads the years online in ascending order, however the atlas lists them', () => {
      expect(readSourcesData(sample([1500, 1100])).published).toEqual([1100, 1500])
    })
  })

  describe('managed errors', () => {
    it('indexes as empty a year that has no file — a map online before any of its cities', () => {
      const data = readSourcesData(sample([1100, 1200]))
      expect(data.year(1200).index.counters.cities).toBe(0)
    })

    it('refuses a territory and a source the register lacks', () => {
      const data = readSourcesData(sample())
      expect(() => data.addressOf(99)).toThrow('the register has no territory 99')
      expect(() => data.sourceOf('99')).toThrow('the register has no source 99')
    })

    it('refuses an element whose line names a source the register lacks', () => {
      const dir = sample()
      const elements = {
        version: 14,
        elements: [
          {
            id: '9',
            territory: 1,
            answersTo: 'sovereign',
            suzerain: null,
            nature: 'effective',
            date: {
              kind: 'instant',
              at: {
                year: 1100,
                month: null,
                day: null,
                calendar: null,
                circa: false,
                margin: null,
              },
            },
            persons: [],
            lines: [{ source: '404', where: null, quotation: null, asWritten: null }],
          },
        ],
      }
      writeFileSync(path.join(dir, 'content/elements.json'), JSON.stringify(elements))
      expect(() => readSourcesData(dir)).toThrow(/element "9".*source "404"/)
    })

    it('refuses a list of years that is not one, naming the file', () => {
      const dir = sample()
      writeFileSync(path.join(dir, 'years/index.json'), JSON.stringify({ years: ['1100'] }))
      expect(() => readSourcesData(dir)).toThrow(/years\/index\.json: no list of years/)
    })
  })

  describe('unmanaged errors', () => {
    it('lets through the failure of a folder that holds no export', () => {
      expect(() => readSourcesData(path.join(sample(), 'nowhere'))).toThrow(/ENOENT/)
    })

    it('refuses an export of another format', () => {
      const dir = sample()
      writeFileSync(path.join(dir, 'content/register.json'), JSON.stringify({ version: 1 }))
      expect(() => readSourcesData(dir)).toThrow(/register\.json/)
    })
  })

  describe('edge cases', () => {
    it('reads an export while no map is online: no page, the dates under way still counted', () => {
      const data = readSourcesData(sample([]))
      expect(data.published).toEqual([])
      expect(data.stack.find(({ year }) => year === 1100)).toEqual({
        year: 1100,
        state: 'under-way',
        cities: 6,
      })
    })
  })
})
