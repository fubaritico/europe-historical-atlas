import { afterEach, describe, expect, it, vi } from 'vitest'

import { exactBordersOf, pairKey } from '../data/atlasBorders'
import { createLandMask } from '../data/landMask'
import { createYearDocument, saveYearDocument } from '../data/yearDocument'
import { latitudeToVertical, longitudeToHorizontal, verticalToLatitude } from '../geo/mercator'
import { pointInRing } from '../geo/pointInRing'

import { addAnchor, addTerritory, closeRing } from './documentEdits'

import type { LandMask } from '../data/landMask'
import type { YearDocument } from '../data/yearDocument'
import type { AuthoredYear, YearTerritory } from '../data/yearFormat'

const bbox = { west: -5, south: -5, east: 35, north: 15 }
const SHORE = 'Shore (CC0)'
const sources = [
  { id: 0, name: 'reported by eye', licence: 'fact' },
  { id: 1, name: 'Shore', licence: 'CC0' },
]

function territory(id: string, suzerain: string | null = null): YearTerritory {
  return {
    id,
    name: id,
    rank: null,
    status: null,
    suzerain,
    existsFrom: null,
    existsTo: null,
    colour: null,
    wikidata: null,
  }
}

function anchors(doc: YearDocument, points: [number, number][], source = 0): number[] {
  return points.map((point) => addAnchor(doc, point, source))
}

/** A mask over {@link bbox} answering the same everywhere. */
function uniformMask(land: boolean, source = SHORE): LandMask {
  return createLandMask({ width: 64, height: 64, scale: 1, bbox, source }, () => land)
}

/**
 * The territories on land and the sea all round (CORE-421): the land is what the year's outlines enclose, with a margin
 * thinner than the far-side offset, so a border is never cut by the coast and no unclaimed ground lies beyond it.
 * Cells of 0.025°, under the derivation's 0.05° look across a line.
 */
function anchorOf(doc: YearDocument, id: number): [number, number] {
  const anchor = doc.anchors[id]
  if (!anchor) throw new Error(`no anchor ${String(id)}`)
  return anchor
}

function seaAround(doc: YearDocument): LandMask {
  const rings = doc.claims.flatMap((claim) =>
    claim.rings.map((ring) => ring.map((id) => anchorOf(doc, id)))
  )
  const width = (bbox.east - bbox.west) / 0.025 + 1
  const height = 1200
  const inside = (point: [number, number]): boolean =>
    rings.some((ring) => pointInRing(point, ring))
  const MARGIN = 0.015
  return createLandMask({ width, height, scale: 1, bbox, source: SHORE }, (col, row) => {
    const lon = bbox.west + (col / (width - 1)) * (bbox.east - bbox.west)
    const lat = verticalToLatitude(row / (height - 1), bbox)
    const offsets: [number, number][] = [
      [0, 0],
      [MARGIN, 0],
      [-MARGIN, 0],
      [0, MARGIN],
      [0, -MARGIN],
    ]
    return offsets.some(([dx, dy]) => inside([lon + dx, lat + dy]))
  })
}

function authored(doc: YearDocument): AuthoredYear {
  return { year: doc.year, ...saveYearDocument(doc) }
}

/** Two squares side by side sharing their middle edge, anchors 1 and 2. */
function sideBySide(suzerain: string | null = null): YearDocument {
  const doc = createYearDocument(1100, sources)
  anchors(doc, [
    [0, 10],
    [10, 10],
    [10, 0],
    [0, 0],
    [20, 10],
    [20, 0],
  ])
  addTerritory(doc, territory('france'))
  addTerritory(doc, territory('hre', suzerain))
  closeRing(doc, 'france', [0, 1, 2, 3])
  closeRing(doc, 'hre', [1, 4, 5, 2])
  return doc
}

/** One square standing alone, its anchors recorded under `source`. */
function alone(source = 0): YearDocument {
  const doc = createYearDocument(1100, sources)
  anchors(
    doc,
    [
      [0, 10],
      [10, 10],
      [10, 0],
      [0, 0],
    ],
    source
  )
  addTerritory(doc, territory('france'))
  closeRing(doc, 'france', [0, 1, 2, 3])
  return doc
}

function uv([lon, lat]: [number, number]): { u: number; v: number } {
  return { u: longitudeToHorizontal(lon, bbox), v: latitudeToVertical(lat, bbox) }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('exactBordersOf', () => {
  describe('happy path', () => {
    it('draws the limit two sovereigns share through its anchors, solid', () => {
      const { borders, patterns } = exactBordersOf(
        authored(sideBySide()),
        bbox,
        seaAround(sideBySide())
      )

      expect(borders.between).toEqual([{ pair: [0, 0], lines: [[uv([10, 10]), uv([10, 0])]] }])
      expect(borders.frontier).toEqual([])
      expect(patterns.get('0:0')).toBe('solid')
    })
  })

  describe('variants', () => {
    it('draws a vassal’s limit with its lord dashed — the dotted hand, until the atlas has a dot', () => {
      const { patterns } = exactBordersOf(
        authored(sideBySide('france')),
        bbox,
        seaAround(sideBySide('france'))
      )

      expect(patterns.get('0:0')).toBe('dashed')
    })

    // The dev, 2026-10-18: « on ne peut pas considérer une tribu comme un état » — the kingdom's frontier.
    it('draws the border between a tribe and a kingdom as the kingdom’s frontier, never a cased border', () => {
      const doc = sideBySide()
      const hre = doc.territories.find((each) => each.id === 'hre')
      if (hre) hre.rank = 'tribe'

      const { borders } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(borders.between).toEqual([])
      // The kingdom on the west, on the frontier's left, north up: the run heads north.
      expect(borders.frontier).toEqual([[uv([10, 0]), uv([10, 10])]])
    })

    // So the atlas can lay a line beside a frontier on the unclaimed side (29/10).
    it('runs a frontier with its territory on the left, north up, whichever side the territory is on', () => {
      const doc = sideBySide()
      const france = doc.territories.find((each) => each.id === 'france')
      if (france) france.rank = 'tribe'

      const { borders } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      // The kingdom on the east now: the run heads south.
      expect(borders.frontier).toEqual([[uv([10, 10]), uv([10, 0])]])
    })

    it('draws no border between two tribes side by side — only their fading colour', () => {
      const doc = sideBySide()
      for (const territory of doc.territories) territory.rank = 'tribe'

      const { borders } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(borders.between).toEqual([])
    })

    it('draws no line along a tribe’s edge against unclaimed ground', () => {
      const doc = sideBySide()
      for (const territory of doc.territories) territory.rank = 'tribe'

      const { borders } = exactBordersOf(authored(doc), bbox, uniformMask(true))

      expect(borders.frontier).toEqual([])
    })

    it('dresses a stretch in its run override', () => {
      const doc = sideBySide()
      doc.runs.push({ run: [1, 2], hand: 'double', source: null, note: null })

      const { patterns } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(patterns.get('0:0')).toBe('double')
    })

    it('files a stretch’s ink and weight beside its pattern, and none for a group drawn by the rule (CARTO-665)', () => {
      const doc = sideBySide()
      doc.runs.push({
        run: [1, 2],
        hand: null,
        color: '#aa2200',
        weight: 1.5,
        source: null,
        note: null,
      })

      const { patterns, inks } = exactBordersOf(authored(doc), bbox, seaAround(doc))
      const plain = exactBordersOf(authored(sideBySide()), bbox, seaAround(sideBySide()))

      expect(patterns.get('0:0')).toBe('solid')
      expect(inks.get('0:0')).toEqual({
        color: '#aa2200',
        weight: 1.5,
        opacity: null,
        closeUpOnly: null,
        closePattern: null,
      })
      expect(plain.inks.size).toBe(0)
    })

    // The dev, 2026-12-08: a dressing laid close up only keeps the rule's pattern afar.
    it('files the rule’s pattern for afar and the author’s for close up when laid close up only', () => {
      const doc = sideBySide()
      doc.runs.push({
        run: [1, 2],
        hand: 'dashed',
        color: '#aa2200',
        closeUpOnly: true,
        source: null,
        note: null,
      })

      const { patterns, inks } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(patterns.get('0:0')).toBe('solid')
      expect(inks.get('0:0')).toMatchObject({ closeUpOnly: true, closePattern: 'dashed' })
    })

    it('dresses a pair in its pair override', () => {
      const doc = sideBySide()
      doc.pairs.push({
        between: ['hre', 'france'],
        type: 'contested',
        hand: 'dashed',
        source: null,
        note: null,
      })

      const { patterns } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(patterns.get('0:0')).toBe('dashed')
    })

    it('draws a territory against unclaimed land as a frontier, not a cased border', () => {
      const { borders, patterns } = exactBordersOf(authored(alone()), bbox, uniformMask(true))

      expect(borders.between).toEqual([])
      expect(borders.frontier.length).toBeGreaterThan(0)
      expect(patterns.size).toBe(0)
    })

    it('draws nothing along anchors taken from the mask’s own coast, even where the mask reads land', () => {
      const { borders } = exactBordersOf(authored(alone(1)), bbox, uniformMask(true))

      expect(borders).toEqual({ between: [], frontier: [] })
    })

    it('files every cased group under a pair of its own', () => {
      const doc = sideBySide()
      anchors(doc, [
        [30, 10],
        [30, 0],
      ])
      addTerritory(doc, territory('hungary'))
      closeRing(doc, 'hungary', [4, 6, 7, 5])

      const { borders, patterns } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(borders.between.map((group) => group.pair)).toEqual([
        [0, 0],
        [1, 1],
      ])
      expect([...patterns.keys()]).toEqual(['0:0', '1:1'])
    })

    it('files a border between two sovereigns at split level 0', () => {
      const { levels } = exactBordersOf(authored(sideBySide()), bbox, seaAround(sideBySide()))

      expect(levels.get('0:0')).toBe(0)
    })

    it('files a vassal’s limit with its lord at split level 1', () => {
      const { levels } = exactBordersOf(
        authored(sideBySide('france')),
        bbox,
        seaAround(sideBySide('france'))
      )

      expect(levels.get('0:0')).toBe(1)
    })

    it('files two vassals of different lords at split level 0', () => {
      const doc = sideBySide()
      addTerritory(doc, territory('aquitaine'))
      addTerritory(doc, territory('poland'))
      const france = doc.territories.find((each) => each.id === 'france')
      const hre = doc.territories.find((each) => each.id === 'hre')
      if (france) france.suzerain = 'aquitaine'
      if (hre) hre.suzerain = 'poland'

      const { levels } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(levels.get('0:0')).toBe(0)
    })

    // ATLAS-828, the dev, 2026-12-29: from afar the tribes of Moscow stood apart from it. Mutation: the frontier left in
    // `borders.frontier`, drawn at every zoom.
    it('draws a tribe vassal of a kingdom against its lord and its fellow vassal from the level it is shown at', () => {
      const doc = sideBySide('france')
      const hre = doc.territories.find((each) => each.id === 'hre')
      if (hre) hre.rank = 'tribe'
      anchors(doc, [
        [30, 10],
        [30, 0],
      ])
      addTerritory(doc, territory('hungary', 'france'))
      closeRing(doc, 'hungary', [4, 6, 7, 5])

      const { borders, levels } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect([borders.between, borders.frontier, levels.size]).toEqual([[], [], 0])
      expect(borders.stagedFrontier?.map(({ from, until }) => [from, until])).toEqual([
        [1, null],
        [1, null],
      ])
    })

    it('draws a vassal tribe against a foreign kingdom as a border of states from afar, a frontier once it is shown', () => {
      const doc = sideBySide('aquitaine')
      addTerritory(doc, territory('aquitaine'))
      const hre = doc.territories.find((each) => each.id === 'hre')
      if (hre) hre.rank = 'tribe'

      const { borders, levels, patterns } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(borders.between.map(({ until }) => until)).toEqual([1])
      expect([levels.get('0:0'), patterns.get('0:0')]).toEqual([0, 'solid'])
      expect(borders.stagedFrontier).toEqual([
        { from: 1, until: null, lines: [[uv([10, 0]), uv([10, 10])]] },
      ])
    })

    it('draws a vassal tribe against a free one as its suzerain’s frontier from afar, and no line once it is shown', () => {
      const doc = sideBySide('aquitaine')
      addTerritory(doc, territory('aquitaine'))
      for (const each of doc.territories) if (each.id !== 'aquitaine') each.rank = 'tribe'

      const { borders } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect([borders.between, borders.frontier]).toEqual([[], []])
      expect(borders.stagedFrontier?.map(({ from, until }) => [from, until])).toEqual([[0, 1]])
    })

    it('reads the split level from the homage it is handed', () => {
      const splitLevel = vi.fn(() => 3)
      const { levels } = exactBordersOf(
        authored(sideBySide()),
        bbox,
        seaAround(sideBySide()),
        () => undefined,
        { chainOf: () => [], ancestorAt: (id) => id, blockAt: (id) => id, splitLevel, deepest: 3 }
      )

      expect(levels.get('0:0')).toBe(3)
      expect(splitLevel).toHaveBeenCalledWith('hre', 'france')
    })

    it('files no level for the frontier, which is shown at every zoom', () => {
      const { levels } = exactBordersOf(authored(alone()), bbox, uniformMask(true))

      expect(levels.size).toBe(0)
    })
  })

  describe('managed errors', () => {
    // The atlas's degraded mode when the mask failed: the raster derivation draws no frontier either.
    it('reads every unclaimed far side as sea without a land mask, so draws no frontier', () => {
      const { borders } = exactBordersOf(authored(alone()), bbox, null)

      expect(borders).toEqual({ between: [], frontier: [] })
    })

    // The elevation threshold's source names no licence: no anchor can have been recorded under it.
    it('lets the mask alone decide when its source names no licence', () => {
      const { borders } = exactBordersOf(
        authored(alone(1)),
        bbox,
        uniformMask(true, 'derived from elevation above sea level')
      )

      expect(borders.frontier.length).toBeGreaterThan(0)
    })
  })

  describe('declared gaps', () => {
    // The dev, 2026-10-15: co-vassals take the same stroke as a vassal against its lord — dashed in the
    // atlas, like that one, until it has a dot.
    it('draws a limit between two vassals of one lord in the vassal’s stroke', () => {
      const doc = sideBySide('lord')
      addTerritory(doc, territory('lord'))
      doc.territories.forEach((each) => {
        if (each.id === 'france') each.suzerain = 'lord'
      })

      const { patterns } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(patterns.get('0:0')).toBe('dashed')
    })

    it('draws a dressed frontier in the frontier stroke, and says so once', () => {
      const warn = vi.fn()
      const doc = alone()
      doc.runs.push({ run: [0, 1, 2, 3, 0], hand: 'double', source: null, note: null })

      const { borders, patterns } = exactBordersOf(authored(doc), bbox, uniformMask(true), warn)

      expect(borders.frontier.length).toBeGreaterThan(0)
      expect(patterns.size).toBe(0)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('frontier'))
    })

    // Review ARCH-001 of CARTO-665: the ink and the weight on a frontier are not drawn either, and that is said.
    it('says so once when a frontier carries an ink or a weight', () => {
      const warn = vi.fn()
      const doc = alone()
      doc.runs.push({
        run: [0, 1, 2, 3, 0],
        hand: null,
        color: '#aa2200',
        source: null,
        note: null,
      })

      exactBordersOf(authored(doc), bbox, uniformMask(true), warn)

      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('ink'))
    })

    // Review of 2026-12-08: an opacity or a reach alone is a dressing too, and the frontier draws neither.
    it.each([{ opacity: 0.5 }, { closeUpOnly: true }])(
      'says so once when a frontier carries only %o',
      (dressing) => {
        const warn = vi.fn()
        const doc = alone()
        doc.runs.push({ run: [0, 1, 2, 3, 0], hand: null, ...dressing, source: null, note: null })

        exactBordersOf(authored(doc), bbox, uniformMask(true), warn)

        expect(warn).toHaveBeenCalledTimes(1)
      }
    )

    it('says nothing when no frontier was dressed', () => {
      const warn = vi.fn()

      exactBordersOf(authored(alone()), bbox, uniformMask(true), warn)

      expect(warn).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    it('draws a hand naming no pattern by its relation’s rule, and says so', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const doc = sideBySide()
      doc.runs.push({ run: [1, 2], hand: 'zigzag', source: null, note: null })

      const { patterns } = exactBordersOf(authored(doc), bbox, seaAround(doc))

      expect(patterns.get('0:0')).toBe('solid')
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"zigzag"'))
    })
  })

  describe('edge cases', () => {
    it('draws nothing for a year with no claim', () => {
      const doc = createYearDocument(1100, sources)

      expect(exactBordersOf(authored(doc), bbox, uniformMask(true))).toEqual({
        borders: { between: [], frontier: [] },
        patterns: new Map(),
        levels: new Map(),
        inks: new Map(),
      })
    })

    it('stops a border on the coast, its stretch at sea not drawn (CORE-421)', () => {
      // Land up to latitude 5 only: the shared limit runs from latitude 10, at sea, down to 0, on land.
      const width = 1601
      const height = 1200
      const half = createLandMask(
        { width, height, scale: 1, bbox, source: SHORE },
        (_col, row) => verticalToLatitude(row / (height - 1), bbox) < 5
      )

      const { borders } = exactBordersOf(authored(sideBySide()), bbox, half)
      const line = borders.between[0]?.lines[0] ?? []

      expect(borders.between).toHaveLength(1)
      expect(line.at(-1)).toEqual(uv([10, 0]))
      expect(verticalToLatitude(line[0]?.v ?? 0, bbox)).toBeCloseTo(5, 1)
    })

    it('projects against the frame it is given, not the mask’s', () => {
      const other = { west: -10, south: -10, east: 40, north: 40 }

      const { borders } = exactBordersOf(authored(sideBySide()), other, seaAround(sideBySide()))

      expect(borders.between[0]?.lines[0]?.[0]).toEqual({
        u: longitudeToHorizontal(10, other),
        v: latitudeToVertical(10, other),
      })
    })
  })
})

describe('pairKey', () => {
  it('joins the two indices with a colon', () => {
    expect(pairKey([3, 7])).toBe('3:7')
  })
})
