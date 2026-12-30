import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  authoredRegionColours,
  territoryColours,
} from '@europe-historical-atlas/core/data/territoryColours'
import { openYearDocument, saveYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'
import { settleAuthoredYear } from '@europe-historical-atlas/core/pipeline/settleYear'
import { hexToRgb } from '@europe-historical-atlas/core/utils/color'

import { createMapSources } from '../sources/mapSources'

import { installSettledYear, settleYearBorders } from './yearBorders'

import type { RegionBorders } from '@europe-historical-atlas/core/data/regionBorders'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'

const bbox = { west: -10, south: 35, east: 10, north: 60 }

/** What the compute traced from the raster — one line, recognisable by identity. */
const TRACED: RegionBorders = {
  between: [
    {
      pair: [0, 1],
      lines: [
        [
          { u: 0.1, v: 0.1 },
          { u: 0.2, v: 0.2 },
        ],
      ],
    },
  ],
  frontier: [],
}

/** What the compute settled: the traced lines, and no tint — the tests that need tints build their own. */
const COMPUTED = { borders: TRACED, tints: [] }

const PALETTE: [string, ...string[]] = ['#aa0000', '#00aa00', '#0000aa']

const RED = { r: 200, g: 0, b: 0 }
const BLUE = { r: 0, g: 0, b: 200 }

/**
 * Each region's own colour in an authored year — what the settling paints it at the deepest level (ATLAS-333: the
 * settling is core's and reads no compute's tints; the compute was asked for these very colours).
 * @param year - the authored year
 * @returns one colour per region
 */
function own(year: RegionSet): ReturnType<typeof authoredRegionColours> {
  return authoredRegionColours(year.authored?.year ?? fail(), year.regions, PALETTE)
}

/**
 * Fail a test whose fixture is missing what it was built with.
 * @returns never
 */
function fail(): never {
  throw new Error('fixture: no authored year')
}

const PAYLOAD_YEAR: RegionSet = { year: 1500, regions: [] }

/**
 * The authored year with the Empire made a tribe, and its two regions named.
 * @returns the year
 */
function withTribe(): RegionSet {
  const year = authoredYear()
  const hre = year.authored?.year.registry.territories.find((territory) => territory.id === 'hre')
  if (hre) hre.rank = 'tribe'
  year.regions = [
    { territoryId: 'fr-couronne' },
    { territoryId: 'hre', rings: [TRIBE_RING] },
  ] as RegionSet['regions']
  return year
}

/** The Empire's ring, in grid coordinates, as its region carries it. */
const TRIBE_RING = [
  { u: 0.5, v: 0.1 },
  { u: 0.9, v: 0.1 },
  { u: 0.9, v: 0.9 },
  { u: 0.5, v: 0.9 },
]

function authoredYear(): RegionSet {
  const doc = sharedBorderDocument()
  return {
    year: 1100,
    regions: [],
    authored: { year: { year: 1100, ...saveYearDocument(doc) }, bbox },
  }
}

/**
 * The authored year with the Empire made France's vassal, and its two regions named.
 * @returns the year
 */
function withVassal(): RegionSet {
  const year = authoredYear()
  const hre = year.authored?.year.registry.territories.find((territory) => territory.id === 'hre')
  if (hre) hre.suzerain = 'fr-couronne'
  year.regions = [{ territoryId: 'fr-couronne' }, { territoryId: 'hre' }] as RegionSet['regions']
  return year
}

describe('settleYearBorders', () => {
  describe('happy path', () => {
    it('draws an authored year’s borders from its anchors, each filed with its pattern', () => {
      const sources = createMapSources()

      settleYearBorders(sources, authoredYear(), COMPUTED, PALETTE)

      expect(sources.derivedBorders).not.toBe(TRACED)
      expect(sources.derivedBorders?.between).toHaveLength(1)
      expect(sources.borderPatterns?.get('0:0')).toBe('solid')
    })
  })

  describe('tribes', () => {
    it('leaves a tribe unfilled, the kingdom’s frontier drawn against it, and its ground in its colour', () => {
      const sources = createMapSources()
      const year = withTribe()

      settleYearBorders(sources, year, { borders: TRACED, tints: [RED, BLUE] }, PALETTE)

      expect(sources.regionTints).toEqual([own(year)[0], null])
      // Across a tribe the kingdom shows its frontier, never a border between two states (the dev, 2026-10-18).
      expect(sources.derivedBorders?.between).toEqual([])
      expect(sources.derivedBorders?.frontier).toHaveLength(1)
      expect(sources.tribes).toHaveLength(1)
      expect(sources.tribes[0]?.colour).toMatch(/^#[0-9a-f]{6}$/i)
      expect(sources.tribes[0]?.rings).toEqual([TRIBE_RING])
    })

    it('fills every region and has no tribe in a year without one', () => {
      const sources = createMapSources()
      const year = authoredYear()
      year.regions = [
        { territoryId: 'fr-couronne' },
        { territoryId: 'hre' },
      ] as RegionSet['regions']

      settleYearBorders(sources, year, { borders: TRACED, tints: [RED, BLUE] }, PALETTE)

      expect(sources.regionTints).toEqual(own(year))
      expect(sources.tribes).toEqual([])
    })

    it('forgets the tribes when a payload year follows', () => {
      const sources = createMapSources()
      settleYearBorders(sources, withTribe(), { borders: TRACED, tints: [RED, BLUE] }, PALETTE)

      settleYearBorders(sources, PAYLOAD_YEAR, { borders: TRACED, tints: [BLUE] }, PALETTE)

      expect(sources.tribes).toEqual([])
      expect(sources.regionTints).toEqual([BLUE])
    })
  })

  describe('levels of homage', () => {
    it('paints a vassal in its suzerain’s colour at level 0 and its own at the deepest', () => {
      const sources = createMapSources()
      const year = withVassal()
      const france = territoryColours(openYearDocument(year.authored?.year ?? fail()), PALETTE).get(
        'fr-couronne'
      )

      settleYearBorders(sources, year, { borders: TRACED, tints: [RED, BLUE] }, PALETTE)

      const lord = hexToRgb(france ?? '')
      expect(sources.homageDepth).toBe(1)
      expect(sources.tintLevels).toEqual([[lord, lord], own(year)])
      expect(sources.borderLevels?.get('0:0')).toBe(1)
    })

    // The pipeline asks the compute for `authoredRegionColours`; the levels below are read from the
    // colours settleYearBorders derives itself. Same year, same palette: the deepest is the vassal's own.
    it('ends on the colours the pipeline asked the compute for, the vassal in its own', () => {
      const sources = createMapSources()
      const year = withVassal()
      const authored = year.authored?.year ?? fail()
      const asked = authoredRegionColours(authored, year.regions, PALETTE)

      settleYearBorders(sources, year, { borders: TRACED, tints: asked }, PALETTE)

      expect(sources.tintLevels).toHaveLength(2)
      expect(sources.tintLevels?.[1]).toEqual(asked)
      expect(sources.tintLevels?.[0]).toEqual([asked[0], asked[0]])
    })

    it('files the border between two sovereigns at level 0, in one level of tints', () => {
      const sources = createMapSources()
      const year = authoredYear()
      year.regions = [
        { territoryId: 'fr-couronne' },
        { territoryId: 'hre' },
      ] as RegionSet['regions']

      settleYearBorders(sources, year, { borders: TRACED, tints: [RED, BLUE] }, PALETTE)

      expect(sources.homageDepth).toBe(0)
      expect(sources.tintLevels).toEqual([own(year)])
      expect(sources.borderLevels?.get('0:0')).toBe(0)
    })

    // ATLAS-828: from afar a vassal tribe is in its suzerain's colour; close up the tribe layer draws it.
    it('fills a vassal tribe in its suzerain’s colour from afar only', () => {
      const sources = createMapSources()
      const year = withVassal()
      const hre = year.authored?.year.registry.territories.find(
        (territory) => territory.id === 'hre'
      )
      if (hre) hre.rank = 'tribe'

      settleYearBorders(sources, year, { borders: TRACED, tints: [RED, BLUE] }, PALETTE)

      const far = sources.tintLevels?.[0]
      expect(far?.[0]).toBeTruthy()
      expect(sources.tintLevels?.map((level) => level[1])).toEqual([far?.[0], null])
    })

    it('gives a payload year one level and no border level, forgetting the authored year’s', () => {
      const sources = createMapSources()
      settleYearBorders(sources, withVassal(), { borders: TRACED, tints: [RED, BLUE] }, PALETTE)

      settleYearBorders(sources, PAYLOAD_YEAR, { borders: TRACED, tints: [BLUE] }, PALETTE)

      expect(sources.tintLevels).toEqual([[BLUE]])
      expect(sources.homageDepth).toBe(0)
      expect(sources.borderLevels).toBeNull()
    })
  })

  describe('variants', () => {
    it('keeps the raster’s lines for a year read from the payloads, with no pattern of its own', () => {
      const sources = createMapSources()

      settleYearBorders(sources, PAYLOAD_YEAR, COMPUTED, PALETTE)

      expect(sources.derivedBorders).toBe(TRACED)
      expect(sources.borderPatterns).toBeNull()
    })

    it('forgets the previous authored year’s patterns when a payload year follows it', () => {
      const sources = createMapSources()
      settleYearBorders(sources, authoredYear(), COMPUTED, PALETTE)

      settleYearBorders(sources, PAYLOAD_YEAR, COMPUTED, PALETTE)

      expect(sources.borderPatterns).toBeNull()
    })
  })

  describe('managed errors', () => {
    // The mask failed: no frontier against unclaimed ground, as the raster derivation does.
    it('draws the shared limit and no frontier without a land mask', () => {
      const sources = createMapSources()

      settleYearBorders(sources, authoredYear(), COMPUTED, PALETTE)

      expect(sources.derivedBorders?.frontier).toEqual([])
    })
  })

  // L4: N/A — nothing is awaited or caught; a malformed year was refused when it was read.

  describe('edge cases', () => {
    it('settles an authored year with no claim to no line at all', () => {
      const sources = createMapSources()
      const empty = authoredYear()
      if (empty.authored) empty.authored.year.territories.claims = []

      settleYearBorders(sources, empty, COMPUTED, PALETTE)

      expect(sources.derivedBorders).toEqual({ between: [], frontier: [] })
      expect(sources.borderPatterns?.size).toBe(0)
    })
  })
})

// ATLAS-399: the overlaps to hatch, written with the year; what the geometry refused, said on the page.
/**
 * The settled fixture year, its overlaps and refusals as given.
 * @param over - what to put in its place
 * @returns the settled year
 */
function settled(
  over: Partial<ReturnType<typeof settleAuthoredYear>>
): ReturnType<typeof settleAuthoredYear> {
  const year = authoredYear()
  const authored = year.authored ?? fail()
  return {
    ...settleAuthoredYear(
      { year: authored.year, bbox, regions: year.regions, palette: PALETTE },
      null
    ),
    ...over,
  }
}

const HATCH = {
  bandDepth: 0,
  territories: ['fr-couronne', 'hre'],
  colours: [RED, BLUE],
  rings: [
    [
      { u: 0.1, v: 0.1 },
      { u: 0.2, v: 0.1 },
      { u: 0.2, v: 0.2 },
    ],
  ],
}

describe('installSettledYear — overlaps', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('writes the year’s overlaps into the sources', () => {
    const sources = createMapSources()
    installSettledYear(sources, settled({ hatches: [HATCH] }))
    expect(sources.hatches).toEqual([HATCH])
  })

  it('says each refused pair and shape on the console, once, as an error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    installSettledYear(
      createMapSources(),
      settled({
        hatchRefusals: [
          { a: 'fr-couronne', b: 'hre', reason: 'degenerate ring' },
          { a: 'hre', b: null, reason: 'self-crossing' },
        ],
      })
    )
    expect(error.mock.calls.map(([message]) => String(message))).toEqual([
      '[atlas] the overlap of "fr-couronne" and "hre" could not be computed, so it is not hatched: degenerate ring',
      '[atlas] the shape of "hre" could not be computed, so its overlaps are not hatched: self-crossing',
    ])
  })

  it('forgets the overlaps when a payload year follows', () => {
    const sources = createMapSources()
    installSettledYear(sources, settled({ hatches: [HATCH] }))
    settleYearBorders(sources, PAYLOAD_YEAR, COMPUTED, PALETTE)
    expect(sources.hatches).toEqual([])
  })
})
