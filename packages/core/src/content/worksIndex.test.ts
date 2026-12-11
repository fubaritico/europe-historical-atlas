import { describe, expect, it } from 'vitest'

import { HEAD_SHARE, worksIndex, worksOf } from './worksIndex'

import type { ContentCity, ContentTestimony, RegisteredSource } from '../data/contentFormat'

/**
 * A source of the register.
 * @param id - its id
 * @param fields - what is known of it
 * @returns the source
 */
const source = (id: string, fields: Partial<RegisteredSource> = {}): RegisteredSource => ({
  id,
  title: `Titre ${id}`,
  author: null,
  url: null,
  publisher: null,
  editionYear: null,
  kind: 'scholarly',
  licence: null,
  copyOf: [],
  ...fields,
})

const SISIC = source('12', { author: 'Ferdo Šišić', editionYear: 1925, title: 'Povijest Hrvata' })
const ANNALS = source('5', { kind: 'primary', title: 'Annales regni Francorum' })
const WIKI_FR = source('20', {
  kind: 'encyclopaedia',
  title: 'Knin',
  url: 'https://fr.wikipedia.org/wiki/Knin',
  licence: 'cc-by-sa',
})
const WIKI_DE = source('21', {
  kind: 'encyclopaedia',
  title: 'Split',
  url: 'https://de.wikipedia.org/wiki/Split',
  licence: 'cc-by-sa',
})
const REGISTER = [SISIC, ANNALS, WIKI_FR, WIKI_DE]

/**
 * A testimony read in a source — or a holder taken from the district on its word.
 * @param from - the source
 * @param byDistrict - whether it is a deduction
 * @returns the testimony
 */
const said = (from: RegisteredSource, byDistrict = false): ContentTestimony => ({
  source: { id: from.id, title: from.title, author: from.author, url: from.url },
  where: null,
  quotation: null,
  subject: 'holder',
  holder: { name: 'Croatie', wikidata: null },
  ...(byDistrict ? { byDistrict: true as const } : {}),
})

/**
 * A city sheet, as much as the works read of it.
 * @param id - its id
 * @param testimonies - its testimonies
 * @returns the sheet
 */
const city = (id: string, testimonies: ContentTestimony[]): ContentCity =>
  ({ id, testimonies }) as unknown as ContentCity

/**
 * A year's bibliography over a register.
 * @param cities - the year's sheets
 * @param register - the sources
 * @returns the works, by section
 */
const indexOf = (
  cities: readonly ContentCity[],
  register: readonly RegisteredSource[] = REGISTER
) => worksIndex(cities, worksOf(register).bySource)

const article = (id: string) =>
  source(id, { kind: 'encyclopaedia', publisher: 'Gran Enciclopedia de Navarra' })

describe('worksOf', () => {
  describe('happy path', () => {
    it('makes a work of a source, addressed by its author’s surname and its year', () => {
      const { works } = worksOf([SISIC])
      expect(works).toMatchObject([
        { key: '12', address: 'sisic-1925', title: 'Povijest Hrvata', sources: ['12'] },
      ])
    })

    it('makes one work of an encyclopaedia’s articles, whatever their language', () => {
      const { works, bySource } = worksOf([WIKI_FR, WIKI_DE])
      expect(works).toMatchObject([
        {
          key: 'site:wikipedia.org',
          address: 'wikipedia',
          title: 'wikipedia.org',
          author: null,
          url: null,
          licence: 'cc-by-sa',
          sources: ['20', '21'],
        },
      ])
      expect(bySource.get('21')).toBe(bySource.get('20'))
    })
  })

  describe('variants', () => {
    it.each([
      ['Šišić, Ferdo', 1925, 'sisic-1925'],
      ['Claude Devic et Joseph Vaissète', 1872, 'devic-1872'],
      ['Georges Duby (dir.)', null, 'duby'],
      ['Antoine François Bertrand de Molleville', 1815, 'molleville-1815'],
      ['Devic; Vaissète', 1872, 'devic-1872'],
      ['John Le Patourel and David Bates', 1976, 'patourel-1976'],
      ['Le Goff & Schmitt', 1999, 'goff-1999'],
      [', Anonyme', 1900, 'anonyme-1900'],
    ])('reads the surname of « %s »', (author, editionYear, address) => {
      expect(worksOf([source('1', { author, editionYear })]).works[0]?.address).toBe(address)
    })

    it('addresses a work without an author by the first six words of its title, then its year', () => {
      expect(worksOf([ANNALS]).works[0]?.address).toBe('annales-regni-francorum')
      const long = source('6', {
        title: 'Recueil des actes de Philippe Ier roi de France',
        editionYear: 1908,
      })
      expect(worksOf([long]).works[0]?.address).toBe('recueil-des-actes-de-philippe-ier-1908')
    })

    it('addresses an encyclopaedia by its site without its ending, or by its publisher', () => {
      const treccani = source('30', { kind: 'encyclopaedia', url: 'https://www.treccani.it/x' })
      const navarra = source('31', { kind: 'encyclopaedia', publisher: 'Gran Enciclopedia' })
      expect(worksOf([treccani, navarra]).works.map(({ address }) => address)).toEqual([
        'treccani',
        'gran-enciclopedia',
      ])
    })

    it('follows with their keys the addresses of two works of one author and one year', () => {
      const { works } = worksOf([SISIC, source('13', { author: 'Šišić', editionYear: 1925 })])
      expect(works.map(({ address }) => address)).toEqual(['sisic-1925--12', 'sisic-1925--13'])
    })

    it('groups by its publisher an encyclopaedia’s article that has no address', () => {
      const { works } = worksOf([article('1'), article('2')])
      expect(works).toMatchObject([
        { key: 'publisher:Gran Enciclopedia de Navarra', sources: ['1', '2'] },
      ])
    })

    it('keeps apart two encyclopaedias, and an article’s site without its « www. »', () => {
      const treccani = source('30', {
        kind: 'encyclopaedia',
        url: 'https://www.treccani.it/enciclopedia/pisa',
      })
      expect(worksOf([WIKI_FR, treccani]).works.map(({ key }) => key)).toEqual([
        'site:wikipedia.org',
        'site:treccani.it',
      ])
    })

    it('says no licence for an encyclopaedia whose articles do not share one', () => {
      const { works } = worksOf([WIKI_FR, { ...WIKI_DE, licence: null }])
      expect(works[0]?.licence).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('keeps as a work of its own an encyclopaedia’s article with no address nor publisher', () => {
      const lone = source('40', { kind: 'encyclopaedia', title: 'Lumbier' })
      expect(worksOf([lone]).works).toMatchObject([{ key: '40', title: 'Lumbier', url: null }])
    })
  })

  describe('unmanaged errors', () => {
    it('keeps as a work of its own an article whose address is not one', () => {
      const odd = source('41', { kind: 'encyclopaedia', url: 'not an address' })
      expect(worksOf([odd]).works[0]).toMatchObject({ key: '41', url: 'not an address' })
    })
  })

  describe('edge cases', () => {
    it('makes no work of an empty register', () => {
      expect(worksOf([])).toEqual({ works: [], bySource: new Map() })
    })
  })
})

describe('worksIndex', () => {
  describe('happy path', () => {
    it('lists the documents of the time, the works and the encyclopaedias, each with what it proves', () => {
      const index = indexOf([
        city('1', [said(SISIC), said(ANNALS), said(WIKI_FR)]),
        city('2', [said(SISIC), said(SISIC), said(WIKI_DE)]),
      ])
      const lines = (section: keyof typeof index) =>
        index[section].map(({ work, named, cities, proofs }) => [work.key, named, cities, proofs])
      expect(lines('primary')).toEqual([['5', 1, 1, 1]])
      expect(lines('scholarly')).toEqual([['12', 1, 2, 3]])
      expect(lines('tertiary')).toEqual([['site:wikipedia.org', 2, 2, 2]])
      expect(lines('unfiled')).toEqual([])
    })
  })

  describe('variants', () => {
    it('counts a deduction apart: it proves no city', () => {
      const [work] = indexOf([city('1', [said(SISIC, true)]), city('2', [said(SISIC)])]).scholarly
      expect([work?.cities, work?.proofs, work?.deductions]).toEqual([1, 1, 1])
    })

    // Review QUAL-001: the cities proved come before the proofs, whatever the number of proofs.
    it('ranks a work of more cities above one of more proofs, and equal cities by their proofs', () => {
      const [wide, deep, thin] = [source('1'), source('2'), source('3')]
      const index = indexOf(
        [
          city('1', [said(wide), said(deep), said(deep), said(deep), said(thin)]),
          city('2', [said(wide)]),
        ],
        [wide, deep, thin]
      )
      expect(index.scholarly.map(({ work }) => work.key)).toEqual(['1', '2', '3'])
    })

    it('counts as a proof what a source says of a population, as of a holder', () => {
      const population: ContentTestimony = {
        source: { id: '12', title: 'Povijest Hrvata', author: 'Ferdo Šišić', url: null },
        where: 'p. 4',
        quotation: null,
        subject: 'population',
        population: 2000,
      }
      const [work] = indexOf([city('1', [population])]).scholarly
      expect([work?.cities, work?.proofs]).toEqual([1, 1])
    })

    it('ranks a section by the cities proved, then the proofs, then the title', () => {
      const [a, b, c] = [source('1', { title: 'B' }), source('2', { title: 'A' }), source('3')]
      const index = indexOf(
        [city('1', [said(a), said(b), said(c), said(c)]), city('2', [said(c)])],
        [a, b, c]
      )
      expect(index.scholarly.map(({ work }) => work.key)).toEqual(['3', '2', '1'])
    })

    // The selective bibliography: the works that carry 80 % of the proofs read in documents and works.
    it('marks as the head the first works that carry 80 % of the proofs, the encyclopaedias never', () => {
      const [big, mid, small] = [source('1'), source('2'), source('3')]
      const cities = [
        ...Array.from({ length: 7 }, (_, at) => city(`a${String(at)}`, [said(big)])),
        ...Array.from({ length: 2 }, (_, at) => city(`b${String(at)}`, [said(mid)])),
        city('c', [said(small), said(WIKI_FR), said(WIKI_FR)]),
      ]
      const index = indexOf(cities, [big, mid, small, WIKI_FR])
      expect(HEAD_SHARE).toBe(0.8)
      expect(index.scholarly.map(({ work, head }) => [work.key, head])).toEqual([
        ['1', true],
        ['2', true],
        ['3', false],
      ])
      expect(index.tertiary.map(({ head }) => head)).toEqual([false])
    })

    it('lists apart a work the contribution has not filed under a kind', () => {
      const unfiled = source('9', { kind: null })
      const index = indexOf([city('1', [said(unfiled)])], [unfiled])
      expect(index.unfiled.map(({ work }) => work.key)).toEqual(['9'])
      expect(index.scholarly).toEqual([])
    })

    it('files an historian’s atlas with the works and a collaborative database with the encyclopaedias', () => {
      const atlas = source('7', { kind: 'historian-atlas' })
      const crowd = source('8', { kind: 'crowd-database' })
      const index = indexOf([city('1', [said(atlas), said(crowd)])], [atlas, crowd])
      expect([index.scholarly[0]?.work.key, index.tertiary[0]?.work.key]).toEqual(['7', '8'])
    })

    it('files a map on its own with the encyclopaedias', () => {
      const map = source('10', { kind: 'map' })
      const index = indexOf([city('1', [said(map)])], [map])
      expect(index.tertiary.map(({ work }) => work.key)).toEqual(['10'])
    })
  })

  describe('managed errors', () => {
    it('refuses a testimony naming a source the register lacks, naming the sheet and the source', () => {
      expect(() => indexOf([city('44', [said(source('99'))])])).toThrow(
        /city sheet 44.*source 99.*the register of sources lacks/
      )
    })
  })

  describe('unmanaged errors', () => {
    it('marks no head when nothing was read in a document nor a work', () => {
      const index = indexOf([city('1', [said(SISIC, true), said(WIKI_FR)])])
      expect(index.scholarly.map(({ head }) => head)).toEqual([false])
    })
  })

  describe('edge cases', () => {
    it('lists no work for a year with no testimony', () => {
      expect(indexOf([city('1', [])])).toEqual({
        primary: [],
        scholarly: [],
        tertiary: [],
        unfiled: [],
      })
    })

    it('leaves out a work of the register the year does not name', () => {
      expect(indexOf([city('1', [said(ANNALS)])]).scholarly).toEqual([])
    })
  })
})
