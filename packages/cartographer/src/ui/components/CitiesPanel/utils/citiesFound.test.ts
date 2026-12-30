import { describe, expect, it } from 'vitest'

import { citiesFound } from './citiesFound'
import { holderChoices } from './holderChoices'

import type { CityVerdict } from '../../../../canvas/cityVerdict'
import type { CityHolder, CityMark } from '../../../../state/citiesSlice'
import type { TerritoryRow } from '../../../utils/territoryRows'

const EMPIRE: CityHolder = { name: 'Sacrum Imperium', wikidata: 'Q12548' }
const VENICE: CityHolder = { name: 'Repubblica di Venezia', wikidata: 'Q4948' }

/**
 * A city of 1100 and its holder.
 * @param name - its id and name
 * @param holder - its holder by the sources, or `null`
 * @returns the city
 */
function city(name: string, holder: CityHolder | null): CityMark {
  return {
    id: name,
    name,
    lon: 0,
    lat: 0,
    date: {
      kind: 'instant',
      at: { year: 1100, month: null, day: null, calendar: null, circa: false, margin: null },
    },
    holder,
    chain: null,
    person: null,
    holderSources: [],
  }
}

const ISLES: CityHolder = { name: 'Kingdom of the Isles', wikidata: null }

const CITIES = [
  city('Metz', EMPIRE),
  city('Trèves', EMPIRE),
  city('Trévise', VENICE),
  city('Paris', null),
  city('Man', ISLES),
]

/** Each city's state: Metz where the map has it, Trèves misplaced, Venice not drawn, Paris not entered, Man no id. */
const VERDICTS: ReadonlyMap<string, CityVerdict> = new Map(
  (
    [
      ['Metz', 'agrees'],
      ['Trèves', 'misplaced'],
      ['Trévise', 'toDeclare'],
      ['Paris', 'notEntered'],
      ['Man', 'cannotCompare'],
    ] as const
  ).map(([id, kind]) => [
    id,
    {
      onMap: null,
      bySources: null,
      kind,
      chain: null,
      expected: null,
      expectedOnMap: null,
      disputedWith: null,
    },
  ])
)

/**
 * The names of the cities found.
 * @param query - what is typed
 * @param ticked - the holders ticked
 * @returns their names
 */
function names(query: string, ticked: readonly string[], states: readonly string[] = []): string[] {
  return citiesFound(
    CITIES,
    query,
    { ticked: new Set(ticked), tickedStates: new Set(states), choices: holderChoices([], CITIES) },
    VERDICTS
  ).map(({ name }) => name)
}

// CARTO-360 and CARTO-370, `s20`: the name filter and the holders ticked apply together.
describe('citiesFound', () => {
  describe('happy path', () => {
    it('keeps the cities of the Empire when it is ticked', () => {
      expect(names('', ['wd:Q12548'])).toEqual(['Metz', 'Trèves'])
    })
  })

  describe('variants', () => {
    it('keeps every city with nothing typed and nothing ticked', () => {
      expect(names('', [])).toEqual(['Metz', 'Trèves', 'Trévise', 'Paris', 'Man'])
    })

    it('keeps the cities of either holder ticked', () => {
      expect(names('', ['wd:Q12548', 'wd:Q4948'])).toEqual(['Metz', 'Trèves', 'Trévise'])
    })

    it('applies both: « tre » under the Empire keeps Trèves, not Trévise', () => {
      expect(names('tre', ['wd:Q12548'])).toEqual(['Trèves'])
    })

    it('keeps the city of a holder with no Wikidata id under its name', () => {
      expect(names('', ['name:Kingdom of the Isles'])).toEqual(['Man'])
    })

    it('keeps the cities with no holder under « none »', () => {
      expect(names('', ['none'])).toEqual(['Paris'])
    })
  })

  // L3–L4: N/A — a pure filter.

  describe('edge cases', () => {
    it('keeps nothing under a holder that holds none of them', () => {
      expect(names('', ['wd:Q70972'])).toEqual([])
    })
  })
})

// CARTO-369, `s20`: the states ticked, together with the name and the holders.
describe('citiesFound — by state', () => {
  describe('happy path', () => {
    it('keeps only the city not at the right place when « misplaced » is ticked', () => {
      expect(names('', [], ['misplaced'])).toEqual(['Trèves'])
    })
  })

  describe('variants', () => {
    it('keeps the cities of either state ticked: not at the right place, or not drawn', () => {
      expect(names('', [], ['misplaced', 'toDeclare'])).toEqual(['Trèves', 'Trévise'])
    })

    it('applies the holder and the state together: the Empire and « misplaced » keep Trèves alone', () => {
      expect(names('', ['wd:Q12548'], ['misplaced'])).toEqual(['Trèves'])
    })

    it('applies the name too: « tre » and « toDeclare » keep Trévise', () => {
      expect(names('tre', [], ['toDeclare'])).toEqual(['Trévise'])
    })

    it('keeps the cities at the right place, and those that cannot be compared, by their own states', () => {
      expect(names('', [], ['agrees', 'cannotCompare'])).toEqual(['Metz', 'Man'])
    })
  })

  describe('edge cases', () => {
    it('keeps nothing when the holder ticked has no city in the state ticked', () => {
      expect(names('', ['wd:Q4948'], ['misplaced'])).toEqual([])
    })
  })

  // CARTO-591: the comté de Juliers, drawn with no Wikidata id and tied to its CMS territory.
  describe('by the CMS territory’s number', () => {
    const JULIERS_ROW: TerritoryRow = {
      id: 'juliers',
      name: 'Comté de Juliers',
      rank: '',
      dates: '',
      colour: null,
      hasGround: true,
      depth: 0,
      suzerainName: null,
      wikidata: null,
      cmsId: 412,
    }

    it('lists the cities whose holder has the number of the box ticked, Wikidata or not, and no other', () => {
      const duren = city('Düren', { name: 'comté de Juliers', wikidata: 'Q2110', territory: 412 })
      const aachen = city('Aix', { name: 'Aix', wikidata: null, territory: 413 })
      const cities = [duren, aachen]
      const found = citiesFound(
        cities,
        '',
        {
          ticked: new Set(['terr:412']),
          tickedStates: new Set(),
          choices: holderChoices([JULIERS_ROW], cities),
        },
        new Map()
      )

      expect(found.map(({ name }) => name)).toEqual(['Düren'])
    })
  })
})
