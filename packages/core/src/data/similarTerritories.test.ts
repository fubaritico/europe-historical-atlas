import { describe, expect, it } from 'vitest'

import { MAX_SIMILAR, similarTerritories, territoryNames } from './similarTerritories'

/** Filler, so that titles are common words as they are in the CMS. */
const OTHERS = [
  'Nantes',
  'Cardona',
  'Nocera',
  'Matera',
  'Mileto',
  'Zeil',
  'Krbava',
  'Vierzon',
].flatMap((place, at) => [
  { id: 100 + at, name: `duché de ${place}` },
  { id: 200 + at, name: `comté de ${place}` },
])

/** The CMS's territories the cases look for. */
const TERRITORIES = [
  {
    id: 1,
    name: 'duché de Saxe-Anhalt',
    names: [{ language: 'de' as const, form: 'Sachsen-Anhalt' }],
  },
  { id: 2, name: 'landgraviat de Thuringe' },
  { id: 3, name: 'comté de Berg' },
  {
    id: 4,
    name: 'duché d’Autriche',
    names: [{ language: 'en' as const, form: 'Duchy of Austria' }],
  },
  { id: 5, name: 'principauté de Riazan' },
  ...OTHERS,
]

const NAMES = territoryNames(TERRITORIES)

/**
 * The numbers of the territories a name resembles.
 * @param names - the polity's names
 * @returns the numbers, the closest first
 */
const found = (...names: string[]) => similarTerritories(names, NAMES).map(({ id }) => id)

describe('similarTerritories', () => {
  describe('happy path', () => {
    it('finds the territory of the same name first', () => {
      expect(found('principauté de Riazan')[0]).toBe(5)
    })
  })

  describe('variants', () => {
    it('finds a name held in a longer one, wherever it stands', () => {
      expect(found('Anhalt')).toEqual([1])
      expect(found('Anhalt (duché)')[0]).toBe(1)
    })

    it('finds another spelling by its trigrams', () => {
      expect(found('Thüringen')).toEqual([2])
    })

    it('finds a short word one letter apart, which trigrams miss', () => {
      expect(found('Burg')).toEqual([3])
    })

    it('compares with every language of the CMS, and every name of the polity', () => {
      expect(found('Duchy of Austria')).toEqual([4])
      expect(found('Österreich', 'Austria')).toEqual([4])
    })

    it('ignores case, accents and the elided article', () => {
      expect(found('DUCHÉ D’AUTRICHE')[0]).toBe(4)
      expect(found("duche d'autriche")[0]).toBe(4)
    })
  })

  describe('managed errors', () => {
    // The guard of the weights: every county shares « comté de », and none is this one
    it('does not take a shared title for a resemblance', () => {
      expect(found('comté de Xylophonie')).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    it('finds nothing for a name with no word', () => {
      expect(found('')).toEqual([])
      expect(found(' — ')).toEqual([])
      expect(found()).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('returns five at most, equal ones in the order of their numbers', () => {
      const twins = Array.from({ length: 8 }, (_, at) => ({ id: 8 - at, name: 'comté de Berg' }))
      const ids = similarTerritories(['Berg'], territoryNames([...twins, ...OTHERS])).map(
        ({ id }) => id
      )
      expect(ids).toEqual([1, 2, 3, 4, 5])
      expect(ids).toHaveLength(MAX_SIMILAR)
    })

    it('answers nothing from an empty CMS', () => {
      expect(similarTerritories(['Berg'], territoryNames([]))).toEqual([])
    })
  })
})
