import { describe, expect, it } from 'vitest'

import {
  borderFactSchema,
  pairBorderSchema,
  runBorderSchema,
  yearBordersSchema,
  yearClaimSchema,
  yearRegistrySchema,
  yearTerritoriesSchema,
  yearTerritorySchema,
} from './yearFormat'

import type { YearBorders, YearRegistry, YearTerritories, YearTerritory } from './yearFormat'

/** The Kingdom of France as OHM actually holds it at 1100 — no Wikidata id there, measured 2026-09-27. */
const territory: YearTerritory = {
  id: 'fr-couronne',
  name: 'Reaume de France',
  rank: 'kingdom',
  status: 'country',
  suzerain: null,
  existsFrom: 987,
  existsTo: null,
  colour: null,
  wikidata: 'Q237131',
}

const registry: YearRegistry = { version: 1, year: 1100, territories: [territory] }

const territories: YearTerritories = {
  version: 1,
  year: 1100,
  sources: [{ id: 0, name: 'Natural Earth 10m coastline', licence: 'public domain' }],
  anchors: [
    [2.35, 48.85],
    [2.41, 48.9],
    [2.5, 49],
  ],
  anchorSource: [0, 0, 0],
  claims: [{ territory: 'fr-couronne', rings: [[0, 1, 2]] }],
  deliberateGaps: [],
}

const borders: YearBorders = {
  version: 1,
  year: 1100,
  pairs: [{ between: ['fr-couronne', 'hre'], type: 'agreed', hand: 'bold', source: 0, note: null }],
  runs: [{ run: [0, 1], hand: 'bold', source: null, note: null }],
}

/**
 * A copy of an object with one key replaced — keeps each case to the one field it is about.
 *
 * Returns `unknown` on purpose: every case here feeds a `safeParse`, which takes `unknown`, and typing
 * the result would make the invalid literals unwritable.
 * @param base - the valid object to copy
 * @param patch - the keys to replace, or to add where the case is about an unrecognised one
 * @returns the copy, untyped
 */
function withField(base: object, patch: Record<string, unknown>): unknown {
  return { ...base, ...patch }
}

describe('yearFormat schemas', () => {
  describe('happy path', () => {
    it('reads a registry and gives back what it was given', () => {
      expect(yearRegistrySchema.parse(registry)).toEqual(registry)
    })

    it('reads a territory file, rings as index lists', () => {
      const parsed = yearTerritoriesSchema.parse(territories)
      expect(parsed.claims[0]?.rings[0]).toEqual([0, 1, 2])
      expect(parsed.anchors[0]).toEqual([2.35, 48.85])
    })

    it('reads a borders file, dressed by pair and by run', () => {
      const parsed = yearBordersSchema.parse(borders)
      expect(parsed.pairs[0]?.between).toEqual(['fr-couronne', 'hre'])
      expect(parsed.runs[0]?.run).toEqual([0, 1])
    })
  })

  describe('variants', () => {
    it('accepts null everywhere the format allows it — most of a territory is optional data', () => {
      const bare = {
        ...territory,
        rank: null,
        status: null,
        suzerain: null,
        existsFrom: null,
        existsTo: null,
        colour: null,
        wikidata: null,
      }
      expect(yearTerritorySchema.parse(bare)).toEqual(bare)
    })

    // CARTO-307: the short name the atlas writes, absent from every year saved before it.
    it('accepts a territory with a short name, and one without, as older years are', () => {
      const named = withField(territory, { shortName: 'France' })
      expect([yearTerritorySchema.parse(named), yearTerritorySchema.parse(territory)]).toEqual([
        named,
        territory,
      ])
    })

    // CARTO-588: the box « Montrer dans l'atlas », absent from every year saved before it.
    it('accepts a territory shown in the atlas or not, and keeps the field', () => {
      const shown = withField(territory, { showInAtlas: true })
      const folded = withField(territory, { showInAtlas: false })
      expect([yearTerritorySchema.parse(shown), yearTerritorySchema.parse(folded)]).toEqual([
        shown,
        folded,
      ])
    })

    // CARTO-599: the box « Afficher le nom », absent from every year saved before it.
    it('accepts a territory whose name is hidden or shown, and keeps the field', () => {
      const hidden = withField(territory, { showName: false })
      const shown = withField(territory, { showName: true })
      expect([yearTerritorySchema.parse(hidden), yearTerritorySchema.parse(shown)]).toEqual([
        hidden,
        shown,
      ])
    })

    // CARTO-841: how the map draws it, absent from every year saved before it
    it('accepts a style, and keeps it', () => {
      expect(yearTerritorySchema.parse(withField(territory, { style: 'wide' })).style).toBe('wide')
      expect(yearTerritorySchema.parse(territory)).not.toHaveProperty('style')
    })

    it('accepts a suzerain, which is how a hierarchical tie is declared', () => {
      const vassal = withField(territory, { id: 'aquitaine', suzerain: 'fr-couronne' })
      expect(yearTerritorySchema.safeParse(vassal).success).toBe(true)
    })

    it('accepts a pinned colour as six hex digits', () => {
      expect(
        yearTerritorySchema.safeParse(withField(territory, { colour: '#b8554a' })).success
      ).toBe(true)
      expect(
        yearTerritorySchema.safeParse(withField(territory, { colour: '#B8554A' })).success
      ).toBe(true)
    })

    it('accepts a year before the common era', () => {
      expect(yearRegistrySchema.safeParse(withField(registry, { year: -500 })).success).toBe(true)
    })

    it('accepts every fact a limit can be, and nothing else', () => {
      for (const fact of ['agreed', 'de-facto', 'contested', 'indefinite'])
        expect(borderFactSchema.safeParse(fact).success).toBe(true)
      expect(borderFactSchema.safeParse('undefined').success).toBe(false)
    })

    it('accepts several rings on one claim — a hole or an exclave, told apart by inclusion', () => {
      const twoRings = {
        territory: 'pl-couronne',
        rings: [
          [0, 1, 2, 3],
          [4, 5, 6],
        ],
      }
      expect(yearClaimSchema.parse(twoRings).rings).toHaveLength(2)
    })
  })

  describe('managed errors', () => {
    it('refuses an unrecognised key rather than dropping it — the reason every object is strict', () => {
      // `colours` for `colour` is the case this guards: stripped in silence, a pinned colour would
      // vanish and the territory would quietly take a palette colour instead.
      const result = yearTerritorySchema.safeParse(withField(territory, { colours: '#b8554a' }))
      expect(result.success).toBe(false)
    })

    it('refuses an empty short name, or one written as null — absent is how none is said', () => {
      for (const shortName of ['', null])
        expect(yearTerritorySchema.safeParse(withField(territory, { shortName })).success).toBe(
          false
        )
    })

    it('refuses a box « Montrer dans l’atlas » that is not true or false', () => {
      for (const showInAtlas of ['yes', 1, null])
        expect(yearTerritorySchema.safeParse(withField(territory, { showInAtlas })).success).toBe(
          false
        )
    })

    it('refuses a box « Afficher le nom » that is not true or false', () => {
      for (const showName of ['no', 0, null])
        expect(yearTerritorySchema.safeParse(withField(territory, { showName })).success).toBe(
          false
        )
    })

    it('refuses a style that is none of the list', () => {
      for (const style of ['tribe', '', null])
        expect(yearTerritorySchema.safeParse(withField(territory, { style })).success).toBe(false)
    })

    it('refuses a colour that is not six hex digits', () => {
      for (const colour of ['blue', '#fff', '#1234567', 'b8554a'])
        expect(yearTerritorySchema.safeParse(withField(territory, { colour })).success).toBe(false)
    })

    it('refuses a Wikidata id that is not a Q-number', () => {
      for (const wikidata of ['70972', 'q237131', 'Q', 'Q12a'])
        expect(yearTerritorySchema.safeParse(withField(territory, { wikidata })).success).toBe(
          false
        )
    })

    it('refuses a territory file that still carries an editorial zone', () => {
      // The zone left the format on 2026-10-18. A file written before then is refused, not stripped,
      // like any other unrecognised key.
      const legacy = withField(territories, {
        editorialZone: { west: -45, south: 20, east: 60, north: 76 },
      })
      expect(yearTerritoriesSchema.safeParse(legacy).success).toBe(false)
    })

    it('refuses a ring of fewer than three indices, which encloses no area', () => {
      expect(yearClaimSchema.safeParse({ territory: 'x', rings: [[0, 1]] }).success).toBe(false)
    })

    it('refuses a run of fewer than two indices, which is not a segment', () => {
      expect(
        runBorderSchema.safeParse({ run: [0], hand: null, source: null, note: null }).success
      ).toBe(false)
    })

    it('refuses a negative anchor index', () => {
      expect(yearClaimSchema.safeParse({ territory: 'x', rings: [[0, -1, 2]] }).success).toBe(false)
    })

    it('refuses an empty id or an empty name', () => {
      expect(yearTerritorySchema.safeParse(withField(territory, { id: '' })).success).toBe(false)
      expect(yearTerritorySchema.safeParse(withField(territory, { name: '' })).success).toBe(false)
    })

    it('names the field that is wrong, so a message can say where', () => {
      const result = yearRegistrySchema.safeParse(
        withField(registry, { territories: [withField(territory, { colour: 'blue' })] })
      )
      expect(result.success).toBe(false)
      if (result.success) return
      expect(result.error.issues[0]?.path).toEqual(['territories', 0, 'colour'])
    })
  })

  describe('unmanaged errors', () => {
    // L4: no async operation here — a schema is pure. What follows is the malformed-payload class:
    // values nobody declared, arriving from a file someone edited by hand.

    it('refuses anything that is not an object where one is expected', () => {
      for (const value of [null, undefined, 42, 'registry', [], true])
        expect(yearRegistrySchema.safeParse(value).success).toBe(false)
    })

    it('refuses a string where a number belongs', () => {
      expect(yearRegistrySchema.safeParse(withField(registry, { year: '1100' })).success).toBe(
        false
      )
    })

    it('refuses a non-finite coordinate, which is the guarantee `.finite()` used to state', () => {
      // Zod 4 rejects NaN and Infinity from `z.number()` by default, which is why the explicit
      // `.finite()` calls were removed on 2026-09-27. Asserted rather than taken on trust: a NaN
      // coordinate rasterises as a territory claiming nothing anywhere — a country silently absent.
      for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        expect(
          yearTerritoriesSchema.safeParse(withField(territories, { anchors: [[bad, 48]] })).success
        ).toBe(false)
      }
    })

    it('refuses an anchor that is not a pair', () => {
      expect(
        yearTerritoriesSchema.safeParse(withField(territories, { anchors: [[2.35]] })).success
      ).toBe(false)
    })

    it('refuses a missing field rather than reading it as null', () => {
      const { colour: _colour, ...withoutColour } = territory
      expect(yearTerritorySchema.safeParse(withoutColour).success).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('accepts year zero', () => {
      expect(yearRegistrySchema.safeParse(withField(registry, { year: 0 })).success).toBe(true)
    })

    it('refuses format version zero, so an unversioned file cannot pass as version-less', () => {
      expect(yearRegistrySchema.safeParse(withField(registry, { version: 0 })).success).toBe(false)
    })

    it('accepts an empty registry — a year created from nothing starts with no territory', () => {
      expect(yearRegistrySchema.safeParse(withField(registry, { territories: [] })).success).toBe(
        true
      )
    })

    it('accepts a territory file with nothing drawn yet', () => {
      const empty = withField(territories, { anchors: [], anchorSource: [], claims: [] })
      expect(yearTerritoriesSchema.safeParse(empty).success).toBe(true)
    })

    it('accepts a ring of exactly three and a run of exactly two', () => {
      expect(yearClaimSchema.safeParse({ territory: 'x', rings: [[0, 1, 2]] }).success).toBe(true)
      expect(
        runBorderSchema.safeParse({ run: [0, 1], hand: null, source: null, note: null }).success
      ).toBe(true)
    })

    it('accepts anchor index zero, which is a real anchor and not an absence', () => {
      expect(yearClaimSchema.safeParse({ territory: 'x', rings: [[0, 1, 2]] }).success).toBe(true)
    })

    it('lets a territory end before it began, because that is not a schema question', () => {
      // Deliberate: `existsTo < existsFrom` is a *consistency* failure, and the taxonomy keeps those
      // out of the schema layer. Asserted so nobody adds the check here and splits the taxonomy.
      const impossible = withField(territory, { existsFrom: 1200, existsTo: 1100 })
      expect(yearTerritorySchema.safeParse(impossible).success).toBe(true)
    })

    it('lets a pair name a territory twice, for the same reason', () => {
      const selfPair = withField(borders.pairs[0] ?? {}, {
        between: ['fr-couronne', 'fr-couronne'],
      })
      expect(pairBorderSchema.safeParse(selfPair).success).toBe(true)
    })
  })
})
