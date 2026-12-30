import { describe, expect, it } from 'vitest'

import { homageLevels } from '../data/homageLevels'

import { drawnPeoples, peopleStages } from './peopleStages'

import type { PeopleStage } from './peopleStages'
import type { YearTerritory } from '../data/yearFormat'

/** Moscow, a country, and a tribe under it; the Khazars, a people, a tribe under them and one under that tribe. */
const YEAR = [
  { id: 'moscow', suzerain: null },
  { id: 'pechora', suzerain: 'moscow' },
  { id: 'khazars', suzerain: null },
  { id: 'magyars', suzerain: 'khazars' },
  { id: 'kabars', suzerain: 'magyars' },
  { id: 'sami', suzerain: null },
]
const PEOPLES = ['pechora', 'khazars', 'magyars', 'kabars', 'sami']

/**
 * The stages of the year, some peoples left without a colour.
 * @param uncoloured - the peoples with no colour
 * @returns the stages
 */
function stages(uncoloured: readonly string[] = []): PeopleStage[] {
  const drawn = new Set(PEOPLES.filter((id) => !uncoloured.includes(id)))
  return peopleStages(drawn, new Set(PEOPLES), homageLevels(YEAR))
}

/**
 * One people's stages, as members and levels.
 * @param territory - the people
 * @param from - the stages to look in
 * @returns its members, the level it is drawn from and the one it gives way at, stage by stage
 */
function of(territory: string, from = stages()): unknown[] {
  return from
    .filter((stage) => stage.territory === territory)
    .map((stage) => [stage.members, stage.from, stage.until])
}

describe('peopleStages', () => {
  describe('happy path', () => {
    it('gathers a people and all that owe it from afar, and parts them level by level', () => {
      expect(of('khazars')).toEqual([
        [['khazars', 'magyars', 'kabars'], 0, 1],
        [['khazars'], 1, null],
      ])
      expect(of('magyars')).toEqual([
        [['magyars', 'kabars'], 1, 2],
        [['magyars'], 2, null],
      ])
      expect(of('kabars')).toEqual([[['kabars'], 2, null]])
    })
  })

  describe('variants', () => {
    it('draws a people that owes nobody at every level, in one stage', () => {
      expect(of('sami')).toEqual([[['sami'], 0, null]])
    })

    it('draws a people under a country from its own level only', () => {
      expect(of('pechora')).toEqual([[['pechora'], 1, null]])
    })
  })

  describe('tributaries', () => {
    const FRANKS = [
      { id: 'franks', suzerain: null },
      { id: 'sorbs', suzerain: 'franks', status: 'tributary' },
      { id: 'avars', suzerain: 'franks', status: 'tributary' },
      { id: 'sami', suzerain: null },
    ]
    const drawn = new Set(['sorbs', 'avars', 'sami'])
    const from = peopleStages(drawn, drawn, homageLevels(FRANKS))

    it('gathers the tributary peoples of one country from afar, as the first of them, and parts them close up', () => {
      expect(of('sorbs', from)).toEqual([
        [['sorbs', 'avars'], 0, 1],
        [['sorbs'], 1, null],
      ])
      expect(of('avars', from)).toEqual([[['avars'], 1, null]])
    })

    // Guard against the first met in the drawing order: the ground would wear a people's colour under a tributary.
    it('goes by a tributary, never by a people under one, whatever the order', () => {
      const under = new Set(['pannonians', 'avars'])
      const year = [
        { id: 'pannonians', suzerain: 'avars' },
        { id: 'avars', suzerain: 'franks', status: 'tributary' },
        { id: 'franks', suzerain: null },
      ]
      expect(peopleStages(under, under, homageLevels(year))[0]).toMatchObject({
        territory: 'avars',
        members: ['pannonians', 'avars'],
      })
    })

    it('leaves a people that pays nobody out of them', () => {
      expect(of('sami', from)).toEqual([[['sami'], 0, null]])
    })
  })

  // L3, L4: N/A — an id the homage does not hold is refused there.

  describe('edge cases', () => {
    // A people known by its name alone paints nothing: folded into it, its vassals would vanish from afar.
    it('leaves the vassals of an uncoloured people apart at every level', () => {
      const without = stages(['khazars'])
      expect(of('khazars', without)).toEqual([])
      expect(of('magyars', without)[0]).toEqual([['magyars'], 0, 1])
    })

    it('has no stage for a year with no people', () => {
      expect(peopleStages(new Set(), new Set(), homageLevels(YEAR))).toEqual([])
    })
  })
})

/**
 * A territory of the year, nothing filled in beyond its rank and colour.
 * @param id - its id
 * @param rank - its rank
 * @param colour - its colour, `null` for the palette's
 * @returns the territory
 */
const territory = (id: string, rank: string, colour: string | null): YearTerritory => ({
  id,
  name: id,
  rank,
  status: null,
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour,
  wikidata: null,
})

describe('drawnPeoples', () => {
  it('lists the coloured peoples that have ground, in the order it is laid', () => {
    const territories = [
      territory('landless', 'tribe', '#111111'),
      territory('avars', 'tribe', null),
      territory('sorbs', 'tribe', '#222222'),
      territory('sami', 'people', 'none'),
      territory('franks', 'empire', '#333333'),
    ]
    const regions = ['franks', 'sorbs', 'sami', undefined, 'avars'].map((territoryId) => ({
      territoryId,
    }))
    expect([...drawnPeoples(regions, territories)]).toEqual(['sorbs', 'avars'])
  })
})
