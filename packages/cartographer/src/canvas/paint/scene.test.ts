import { describe, expect, it } from 'vitest'

import { tribeIds } from '@europe-historical-atlas/core/data/tribes'
import { moveAnchor } from '@europe-historical-atlas/core/editor/documentEdits'
import {
  firstSharedAnchor,
  sharedBorderDocument,
} from '@europe-historical-atlas/core/editor/documentFixtures'

import { DEFAULT_LAYERS } from '../../state/layersSlice'
import { lonLatToScreen, projectAnchors, projectToBackdrop } from '../../viewport/projection'
import { TEST_BACKDROP_FRAME } from '../../viewport/testFrame'

import {
  backdropRect,
  buildScene,
  holderColour,
  projectedBorders,
  projectedFills,
  projectedHatches,
  projectedImages,
  projectedRings,
  projectedTerritories,
  projectedTribeFeathers,
  territoryCarrying,
} from './scene'

import type { SceneInputs } from './scene'
import type { BackdropFrame } from '../../viewport/projection'
import type { Viewport } from '../../viewport/viewport'
import type { DerivedBorder } from '@europe-historical-atlas/core/data/derivedBorders'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/**
 * The real backdrop, imported rather than re-declared.
 *
 * A first version wrote the literal out here, which is the copy `rules/modular-architecture.md` calls the
 * worst kind: a fixture that can drift from the thing it is meant to verify, with nothing failing.
 */
const FRAME: BackdropFrame = TEST_BACKDROP_FRAME

const NATIVE: Viewport = { scale: 1, originX: 0, originY: 0 }

/** A year without a tribe. */
const NO_TRIBES: ReadonlySet<string> = new Set()

/** No vassal's band (ATLAS-398): every fill flat. */
const NO_BANDS = { images: new Map(), viewport: NATIVE }

/**
 * Inputs with whatever a test needs.
 * @param overrides - the parts this test cares about
 * @returns complete inputs
 */
function inputs(document: YearDocument, overrides: Partial<SceneInputs> = {}): SceneInputs {
  return {
    anchorsInBackdrop: projectToBackdrop(document.anchors, FRAME),
    backdropImage: null,
    images: [],
    imageDesk: { get: () => null },
    imageMode: false,
    selectedImage: null,
    seaImage: null,
    vectorLayers: null,
    frame: FRAME,
    viewport: NATIVE,
    selected: new Set<number>(),
    handles: [],
    snapAnchors: [],
    extentOutline: [],
    borders: [],
    layers: DEFAULT_LAYERS,
    tribeFeathers: [],
    vassalBands: new Map(),
    colours: new Map<string, string>(),
    cities: [],
    citiesAsPoints: false,
    overlaps: [],
    ...overrides,
  }
}

describe('scene', () => {
  describe('happy path', () => {
    // CARTO-193: a city shown sits where an anchor at the same longitude and latitude sits, through any view.
    it('puts a city at 2° E, 46° N on the anchor at the same point, under a zoomed view', () => {
      const document = sharedBorderDocument()
      const viewport: Viewport = { scale: 3, originX: 40, originY: -25 }
      const built = buildScene(
        document,
        inputs(document, {
          viewport,
          cities: [
            { name: 'Corner', lonLat: [2, 46], holder: null, alert: null, sharedWith: null },
          ],
        })
      )
      expect(built.cities).toEqual([
        { name: 'Corner', at: built.anchors[2], colour: null, alert: null, sharedColour: null },
      ])
    })

    it('projects every anchor once, in document order', () => {
      const document = sharedBorderDocument()

      const scene = buildScene(document, inputs(document))

      const first = document.anchors[0]
      if (first === undefined) throw new Error('fixture: the document has no anchors')

      expect(scene.anchors).toHaveLength(document.anchors.length)
      expect(scene.anchors[0]).toEqual(lonLatToScreen(first, FRAME, NATIVE))
    })

    it('gives one outline per ring of every claim', () => {
      const document = sharedBorderDocument()

      const scene = buildScene(document, inputs(document))

      // The fixture holds two territories, one ring each.
      expect(scene.rings).toHaveLength(2)
      expect(scene.rings[0]).toHaveLength(4)
    })

    it('projects the extent outline through the same anchors, skipping an index none answers', () => {
      const document = sharedBorderDocument()

      const scene = buildScene(document, inputs(document, { extentOutline: [[0, 1, 999]] }))

      expect(scene.extentOutline).toEqual([[scene.anchors[0], scene.anchors[1]]])
    })

    it('carries the selection through untouched', () => {
      const selected = new Set([1, 2])

      const document = sharedBorderDocument()

      const scene = buildScene(document, inputs(document, { selected }))

      expect(scene.selected).toBe(selected)
    })

    it('carries the selected edge through, and none when the inputs name none (CARTO-397)', () => {
      const document = sharedBorderDocument()

      expect(buildScene(document, inputs(document, { selectedEdge: [1, 2] })).selectedEdge).toEqual(
        [1, 2]
      )
      expect(buildScene(document, inputs(document)).selectedEdge).toBeNull()
    })
  })

  describe('variants', () => {
    it('follows the viewport, so panning moves everything together', () => {
      const document = sharedBorderDocument()
      const panned: Viewport = { scale: 1, originX: 100, originY: -40 }

      const still = buildScene(document, inputs(document))
      const moved = buildScene(document, inputs(document, { viewport: panned }))

      expect(moved.anchors[0]?.[0]).toBeCloseTo((still.anchors[0]?.[0] ?? 0) + 100, 9)
    })

    it('marks a selection of any size', () => {
      for (const selected of [new Set<number>(), new Set([0]), new Set([0, 1, 2, 3, 4, 5])]) {
        const document = sharedBorderDocument()

        expect(buildScene(document, inputs(document, { selected })).selected.size).toBe(
          selected.size
        )
      }
    })
  })

  describe('variants — the backdrop', () => {
    it('puts the whole grid on screen, which is the coordinate system itself', () => {
      const document = sharedBorderDocument()

      const rect = backdropRect(FRAME, inputs(document))

      expect(rect).toEqual({ x: 0, y: 0, width: FRAME.size.width, height: FRAME.size.height })
    })

    it('scales and moves the grid with the view', () => {
      const document = sharedBorderDocument()
      const view: Viewport = { scale: 0.5, originX: 30, originY: -20 }

      const rect = backdropRect(FRAME, inputs(document, { viewport: view }))

      expect(rect.x).toBe(30)
      expect(rect.y).toBe(-20)
      expect(rect.width).toBeCloseTo(FRAME.size.width / 2, 9)
      expect(rect.height).toBeCloseTo(FRAME.size.height / 2, 9)
    })

    it('carries an image into the scene, and nothing when there is none', () => {
      const document = sharedBorderDocument()
      const image = {} as CanvasImageSource

      expect(buildScene(document, inputs(document)).backdrop).toBeNull()
      expect(buildScene(document, inputs(document, { backdropImage: image })).backdrop?.image).toBe(
        image
      )
    })
  })

  describe('managed errors', () => {
    it('gives no outline for a document that claims nothing', () => {
      const document = sharedBorderDocument()
      document.claims = []

      expect(buildScene(document, inputs(document)).rings).toEqual([])
    })

    it('gives no anchor for a document with none', () => {
      const document = sharedBorderDocument()
      document.anchors = []
      document.claims = []

      expect(buildScene(document, inputs(document)).anchors).toEqual([])
    })

    it('skips an index no anchor answers, rather than throwing inside a paint', () => {
      const document = sharedBorderDocument()
      const claim = document.claims[0]
      if (claim !== undefined) claim.rings = [[0, 1, 999]]

      const rings = projectedRings(document, projectAnchors(document.anchors, FRAME, NATIVE))

      expect(rings[0]).toHaveLength(2)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A for async — nothing here awaits or catches. Below is the hostile viewport.
    it('carries a viewport at scale zero through loudly', () => {
      const dead: Viewport = { scale: 0, originX: 0, originY: 0 }

      const document = sharedBorderDocument()
      const scene = buildScene(document, inputs(document, { viewport: dead }))

      expect(scene.anchors[0]?.[0]).toBe(0)
    })
  })

  describe('edge cases', () => {
    it('keeps a shared anchor a single position, so two outlines move together', () => {
      // The format's whole point: anchors 1 and 2 are the shared limit between France and the Empire.
      const document = sharedBorderDocument()
      const shared = firstSharedAnchor(document)
      moveAnchor(document, shared, [1, 47])

      const scene = buildScene(document, inputs(document))
      const moved = scene.anchors[shared]
      const [france, empire] = scene.rings

      expect(moved).toBeDefined()
      expect(france).toContainEqual(moved)
      expect(empire).toContainEqual(moved)
    })

    it('projects a shared anchor once, not once per ring that holds it', () => {
      const document = sharedBorderDocument()
      const shared = firstSharedAnchor(document)

      const scene = buildScene(document, inputs(document))
      const inFrance = scene.rings[0]?.find((point) => point === scene.anchors[shared])
      const inEmpire = scene.rings[1]?.find((point) => point === scene.anchors[shared])

      // The same array, by reference, in both outlines — two copies could drift apart.
      expect(inFrance).toBe(scene.anchors[shared])
      expect(inEmpire).toBe(scene.anchors[shared])
    })
  })

  describe('the vector layers', () => {
    /** One contour and one river, as arrays whose identity can be checked. */
    const COAST = [
      {
        points: [[0, 0] as const, [10, 10] as const],
        closed: true,
        bounds: { left: 0, top: 0, right: 10, bottom: 10 },
      },
    ]
    const RIVERS = [
      {
        points: [[1, 2] as const],
        closed: false,
        bounds: { left: 1, top: 2, right: 1, bottom: 2 },
        name: 'Maas',
        rank: 3,
      },
    ]

    it('hands the layers through untouched, with the view to apply', () => {
      const document = sharedBorderDocument()

      const scene = buildScene(
        document,
        inputs(document, {
          vectorLayers: {
            coast: COAST,
            rivers: RIVERS,
            coastProvenance: { name: 'test coast', licence: 'test' },
            riverProvenance: { name: 'test rivers', licence: 'test' },
          },
          viewport: { scale: 2, originX: 5, originY: -3 },
        })
      )

      // By reference, not by value: the whole point is that these 125 000 points are **not** copied or
      // remapped per frame. A `toEqual` would pass against a `map()` rebuilding them on every repaint.
      expect(scene.vectors?.coast).toBe(COAST)
      expect(scene.vectors?.rivers).toBe(RIVERS)
      // The view travels as three numbers the painter turns into a transform. Pinned rather than merely
      // present: a wiring that swapped an origin for the scale would pass a presence check.
      expect(scene.vectors?.scale).toBe(2)
      expect(scene.vectors?.originX).toBe(5)
      expect(scene.vectors?.originY).toBe(-3)
    })

    it('stays null before they have loaded', () => {
      const document = sharedBorderDocument()

      expect(buildScene(document, inputs(document, { vectorLayers: null })).vectors).toBeNull()
    })
  })
})

describe('projectedFills', () => {
  const anchors = projectAnchors(sharedBorderDocument().anchors, FRAME, NATIVE)

  describe('happy path', () => {
    it('gives each claim its territory’s colour', () => {
      const colours = new Map([
        ['fr-couronne', '#aa0000'],
        ['hre', '#00aa00'],
      ])
      expect(
        projectedFills(sharedBorderDocument(), anchors, colours, NO_TRIBES, NO_BANDS).map(
          (fill) => fill.colour
        )
      ).toEqual(['#aa0000', '#00aa00'])
    })
  })

  describe('variants', () => {
    it('resolves each ring through the shared anchor table', () => {
      const fills = projectedFills(
        sharedBorderDocument(),
        anchors,
        new Map([['hre', '#00aa00']]),
        NO_TRIBES,
        NO_BANDS
      )
      expect(fills[0]?.rings[0]?.[0]).toEqual(anchors[1])
    })

    // ATLAS-398: a vassal's band is laid on the fill of its very claim, its box through the view; the others stay flat.
    it('lays a band on the fill of the claim it was made for, through the view, and none on the others', () => {
      const document = sharedBorderDocument()
      const claim = document.claims.find((each) => each.territory === 'hre')
      if (claim === undefined) throw new Error('test: the HRE’s claim')
      const image = {} as CanvasImageSource
      const view: Viewport = { scale: 2, originX: 10, originY: 20 }
      const fills = projectedFills(
        document,
        anchors,
        new Map([
          ['fr-couronne', '#aa0000'],
          ['hre', '#00aa00'],
        ]),
        NO_TRIBES,
        {
          images: new Map([[claim, { image, box: { x: 5, y: 6, width: 7, height: 8 } }]]),
          viewport: view,
        }
      )
      expect(fills.map((fill) => fill.band)).toEqual([
        undefined,
        { image, rect: { x: 20, y: 32, width: 14, height: 16 } },
      ])
    })
  })

  describe('managed errors', () => {
    // A claim whose territory has no colour names a territory the registry lacks; it is not painted in an
    // invented one.
    it('skips a claim with no colour', () => {
      expect(
        projectedFills(sharedBorderDocument(), anchors, new Map(), NO_TRIBES, NO_BANDS)
      ).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — pure arithmetic over arrays; an index past the table is dropped by projectedRings.
    it('returns nothing for a document with no claims', () => {
      expect(
        projectedFills(
          { ...sharedBorderDocument(), claims: [] },
          anchors,
          new Map(),
          NO_TRIBES,
          NO_BANDS
        )
      ).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('passes the handles through to the scene untouched', () => {
      const document = sharedBorderDocument()
      expect(buildScene(document, inputs(document, { handles: [1, 2] })).handles).toEqual([1, 2])
    })
  })
})

describe('projectedTerritories', () => {
  const anchors = projectAnchors(sharedBorderDocument().anchors, FRAME, NATIVE)

  describe('happy path', () => {
    it('gives each claim its territory and its rings, in painting order', () => {
      expect(projectedTerritories(sharedBorderDocument(), anchors).map((t) => t.territory)).toEqual(
        ['fr-couronne', 'hre']
      )
    })
  })

  describe('variants', () => {
    it('resolves the rings through the shared anchor table', () => {
      expect(projectedTerritories(sharedBorderDocument(), anchors)[1]?.rings[0]?.[0]).toEqual(
        anchors[1]
      )
    })

    // s16 — the paint order is the territories list's, not the claims': the click lands on the fill seen.
    it('orders the territories by the territories list, whatever the claims order', () => {
      const document = sharedBorderDocument()
      document.territories.reverse()
      expect(projectedTerritories(document, anchors).map((t) => t.territory)).toEqual([
        'hre',
        'fr-couronne',
      ])
    })

    // s16 — a vassal over its suzerain, even listed and claimed before it.
    it('puts a vassal after its suzerain', () => {
      const document = sharedBorderDocument()
      const [france, empire] = document.territories
      if (france === undefined || empire === undefined) throw new Error('fixture changed')
      document.territories = [{ ...france, suzerain: 'hre' }, empire]
      expect(projectedTerritories(document, anchors).map((t) => t.territory)).toEqual([
        'hre',
        'fr-couronne',
      ])
    })
  })

  describe('managed errors', () => {
    // QUAL-002: what is not painted cannot be selected.
    it('leaves out a claim whose territory the registry does not hold', () => {
      const document = sharedBorderDocument()
      document.territories.pop()
      expect(projectedTerritories(document, anchors).map((t) => t.territory)).toEqual([
        'fr-couronne',
      ])
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — pure arithmetic over arrays.
    it('gives nothing for a year with no claims', () => {
      expect(projectedTerritories({ ...sharedBorderDocument(), claims: [] }, anchors)).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('keeps a territory’s several rings together', () => {
      const document = sharedBorderDocument()
      document.claims[0]?.rings.push([1, 4, 5])
      expect(projectedTerritories(document, anchors)[0]?.rings).toHaveLength(2)
    })
  })
})

/** The fixture with the Empire ranked a tribe. */
const withTribe = (): YearDocument => {
  const document = sharedBorderDocument()
  const hre = document.territories.find((territory) => territory.id === 'hre')
  if (hre) hre.rank = 'tribe'
  return document
}

const border = (between: string[]): DerivedBorder => ({
  run: [1, 2],
  between,
  relation: 'sovereign',
  degree: 0,
  hand: null,
  ink: { color: null, weight: null, opacity: null, closeUpOnly: null },
  dressedBy: 'rule',
})

// A tribe has no fill and no outline: its colour fades toward its edge (ATLAS-258, the dev, 2026-10-18), and
// a state beside it shows its frontier there (`core/editor/tribes`).
describe('tribes in the scene', () => {
  const COLOURS = new Map([
    ['fr-couronne', '#aa0000'],
    ['hre', '#8a2be2'],
  ])
  const anchors = projectAnchors(sharedBorderDocument().anchors, FRAME, NATIVE)

  describe('happy path', () => {
    it('fills every territory but the tribe', () => {
      expect(
        projectedFills(
          withTribe(),
          anchors,
          COLOURS,
          tribeIds(withTribe().territories),
          NO_BANDS
        ).map((fill) => fill.colour)
      ).toEqual(['#aa0000'])
    })

    it('lays each tribe’s fade over its box, through the view', () => {
      const image = {} as CanvasImageSource
      const view: Viewport = { scale: 2, originX: 10, originY: 20 }
      expect(
        projectedTribeFeathers([{ image, box: { x: 5, y: 6, width: 7, height: 8 } }], view)
      ).toEqual([{ image, rect: { x: 20, y: 32, width: 14, height: 16 } }])
    })
  })

  describe('variants', () => {
    // The dev, 2026-10-18: « on ne peut pas considérer une tribu comme un état » — the kingdom's frontier.
    it('draws the border between a tribe and a kingdom as the kingdom’s frontier, and drops a tribe’s against the sea', () => {
      const kept = projectedBorders(
        [border(['fr-couronne', 'hre']), border(['hre']), border(['fr-couronne'])],
        anchors,
        new Set(['hre'])
      )
      expect(kept).toHaveLength(2)
      expect(kept[0]?.hand).toEqual({
        pattern: 'solid',
        cased: false,
        weight: 1,
        color: null,
        scale: null,
        opacity: null,
      })
      expect(kept[0]?.layer).toBe('unclaimed')
      expect(kept[0]?.kind).toBe('frontier')
    })

    it('drops the border between two tribes side by side', () => {
      expect(
        projectedBorders([border(['fr-couronne', 'hre'])], anchors, new Set(['fr-couronne', 'hre']))
      ).toEqual([])
    })

    it('lays no fade when the year has no tribe', () => {
      expect(projectedTribeFeathers([], NATIVE)).toEqual([])
    })

    it('puts the fades and the borders into the scene', () => {
      const document = withTribe()
      const image = {} as CanvasImageSource
      const built = buildScene(
        document,
        inputs(document, {
          colours: COLOURS,
          borders: [border(['fr-couronne', 'hre'])],
          tribeFeathers: [{ image, box: { x: 0, y: 0, width: 4, height: 4 } }],
        })
      )
      expect([built.tribeFeathers.length, built.borders.length]).toEqual([1, 1])
    })
  })

  describe('managed errors', () => {
    it('fills no tribe, even one with no colour', () => {
      expect(
        projectedFills(withTribe(), anchors, new Map(), tribeIds(withTribe().territories), NO_BANDS)
      ).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — pure arithmetic over arrays.
    it('keeps every border when no territory is a tribe', () => {
      expect(projectedBorders([border(['fr-couronne', 'hre'])], anchors, new Set())).toHaveLength(1)
    })
  })

  describe('edge cases', () => {
    // It has no fill, but a click inside its outline still selects it (review QUAL-004).
    it('keeps the tribe selectable by a click inside its outline', () => {
      expect(projectedTerritories(withTribe(), anchors).map((t) => t.territory)).toContain('hre')
    })
  })
})
// CARTO-602: each border drawn as the atlas draws its kind — between states, between vassals, the frontier.
describe('projectedBorders — the kind of each border', () => {
  const anchors = projectAnchors(sharedBorderDocument().anchors, FRAME, NATIVE)
  const kindOf = (relation: DerivedBorder['relation']) =>
    projectedBorders([{ ...border(['fr-couronne', 'hre']), relation }], anchors, new Set())[0]?.kind

  describe('happy path', () => {
    it('gives a border between two sovereigns the kind of a border between states', () => {
      expect(kindOf('sovereign')).toBe('state')
    })
  })

  describe('variants', () => {
    it('gives a vassal’s border with its lord, and a co-vassal’s with its peer, the kind between vassals', () => {
      expect([kindOf('vassal'), kindOf('co-vassal')]).toEqual(['vassal', 'vassal'])
    })

    it('gives a border against unclaimed ground the frontier’s kind, on the unclaimed layer', () => {
      const [projected] = projectedBorders(
        [{ ...border(['fr-couronne']), relation: 'unclaimed' }],
        anchors,
        new Set()
      )
      expect([projected?.kind, projected?.layer]).toEqual(['frontier', 'unclaimed'])
    })
  })

  // L3/L4: N/A — a relation is one of the union's five; the compiler holds the rest.

  describe('edge cases', () => {
    // Its hand draws nothing (`paintBorders`); the kind is only what a stroke would be.
    it('gives a coastline the kind of a border between states', () => {
      expect(kindOf('coastline')).toBe('state')
    })
  })
})

/**
 * The shared-border fixture, the Empire given ids.
 * @param ids - the Empire's Wikidata id and CMS number
 * @returns the map
 */
function withEmpire(ids: { wikidata: string | null; cmsId?: number }) {
  const document = sharedBorderDocument()
  const hre = document.territories.find((territory) => territory.id === 'hre')
  if (hre !== undefined) Object.assign(hre, ids)
  return document
}

// CARTO-367: the one rule by which a holder of the sources is found on the map — the point's and the dot's alike; by the
// CMS territory's number where one lacks a Wikidata id since CARTO-591.
describe('territoryCarrying', () => {
  it('finds the Empire by its Wikidata id', () => {
    expect(territoryCarrying(withEmpire({ wikidata: 'Q12548' }), { wikidata: 'Q12548' })?.id).toBe(
      'hre'
    )
  })

  it('finds a territory without Wikidata by its CMS territory’s number (CARTO-591)', () => {
    const document = withEmpire({ wikidata: null, cmsId: 412 })

    expect(territoryCarrying(document, { wikidata: 'Q2110', territory: 412 })?.id).toBe('hre')
  })

  it('finds nobody for an id no territory of the map carries', () => {
    expect(territoryCarrying(sharedBorderDocument(), { wikidata: 'Q999' })).toBeUndefined()
  })

  it('never takes two different Wikidata ids for one, whatever their numbers', () => {
    const document = withEmpire({ wikidata: 'Q12548', cmsId: 412 })

    expect(territoryCarrying(document, { wikidata: 'Q2110', territory: 412 })).toBeUndefined()
  })
})

// The dev, 2026-11-05: a city's point takes the colour of the territory holding it — the verdict names it (CARTO-450).
describe('holderColour', () => {
  it('gives the colour of the territory the verdict names', () => {
    expect(holderColour(new Map([['hre', '#3355aa']]), 'hre')).toBe('#3355aa')
  })

  it('gives no colour for no territory, or one with no colour', () => {
    expect(holderColour(new Map([['hre', '#3355aa']]), null)).toBeNull()
    expect(holderColour(new Map([['hre', '#3355aa']]), 'fr')).toBeNull()
  })

  it('colours a city held by a territory of the map only when the cities are drawn as points', () => {
    const document = sharedBorderDocument()
    const hre = document.territories.find((territory) => territory.id === 'hre')
    if (hre !== undefined) hre.wikidata = 'Q12548'
    const held = inputs(document, {
      colours: new Map([['hre', '#3355aa']]),
      cities: [{ name: 'Aachen', lonLat: [6, 50], holder: 'hre', alert: null, sharedWith: null }],
    })

    expect(buildScene(document, { ...held, citiesAsPoints: true }).cities[0]?.colour).toBe(
      '#3355aa'
    )
    expect(buildScene(document, held).cities[0]?.colour).toBeNull()
  })

  // CARTO-389: the status rides on the point only — a named city keeps its look.
  it("hands a city's alert to the painter only when the cities are drawn as points", () => {
    const document = sharedBorderDocument()
    const missing = inputs(document, {
      cities: [
        { name: 'Caspe', lonLat: [1, 47], holder: null, alert: 'missing', sharedWith: null },
      ],
    })

    expect(buildScene(document, { ...missing, citiesAsPoints: true }).cities[0]?.alert).toBe(
      'missing'
    )
    expect(buildScene(document, missing).cities[0]?.alert).toBeNull()
  })

  // CARTO-511, review QUAL-001: the ring's second colour, the territory it shares the ground with.
  it('hands the colour of the territory a disputed city shares the ground with, only as points', () => {
    const document = sharedBorderDocument()
    const disputed = inputs(document, {
      colours: new Map([
        ['hre', '#3355aa'],
        ['fr-couronne', '#aa5533'],
      ]),
      cities: [
        {
          name: 'Metz',
          lonLat: [3, 47],
          holder: 'hre',
          alert: 'disputed',
          sharedWith: 'fr-couronne',
        },
      ],
    })

    expect(
      buildScene(document, { ...disputed, citiesAsPoints: true }).cities[0]?.sharedColour
    ).toBe('#aa5533')
    expect(buildScene(document, disputed).cities[0]?.sharedColour).toBeNull()
  })
})

// CARTO-364 — an overlap on screen, in the colours of the territories covering it.
describe('projectedHatches', () => {
  const PIECE = {
    territories: ['france', 'empire'],
    rings: [
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ] as const,
    ],
  }
  const COLOURS = new Map([
    ['france', '#0000ff'],
    ['empire', '#ffff00'],
  ])

  it('gives each piece its territories’ colours in turn, through the view', () => {
    const [hatch] = projectedHatches([PIECE], COLOURS, new Set(), {
      scale: 2,
      originX: 5,
      originY: 0,
    })

    expect(hatch?.colours).toEqual(['#0000ff', '#ffff00'])
    expect(hatch?.rings[0]?.[1]).toEqual([25, 0])
  })

  it('leaves out a territory the registry lacks, and a piece left with one colour', () => {
    expect(projectedHatches([PIECE], new Map([['france', '#0000ff']]), new Set(), NATIVE)).toEqual(
      []
    )
  })

  // CORE-486 (the dev, 2026-11-19): the Karelians half Novgorod's, half no one's — an empty stripe, the relief bare.
  it('gives a territory drawn with no fill an empty stripe beside the other’s colour', () => {
    const [hatch] = projectedHatches(
      [PIECE],
      new Map([['france', '#0000ff']]),
      new Set(['empire']),
      NATIVE
    )
    expect(hatch?.colours).toEqual(['#0000ff', null])
  })

  it('hatches no piece of territories drawn with no fill alone', () => {
    expect(projectedHatches([PIECE], new Map(), new Set(['france', 'empire']), NATIVE)).toEqual([])
  })

  // Review QUAL-004: the overlaps handed in reach the scene's hatches.
  it('hands the overlaps to the painter as hatches', () => {
    const document = sharedBorderDocument()
    const scene = buildScene(document, inputs(document, { overlaps: [PIECE], colours: COLOURS }))

    expect(scene.hatches.map((hatch) => hatch.colours)).toEqual([['#0000ff', '#ffff00']])
  })

  it('pins the stripes to the backdrop’s origin on screen', () => {
    const document = sharedBorderDocument()
    const scene = buildScene(
      document,
      inputs(document, { viewport: { scale: 1, originX: 40, originY: 7 } })
    )

    expect(scene.hatchOrigin).toEqual([40, 7])
  })
})

describe('projectedImages', () => {
  const plate = {} as CanvasImageSource
  const image = {
    id: 'a',
    name: 'a.png',
    natural: { width: 100, height: 50 },
    corners: [
      [10, 20],
      [110, 20],
      [110, 70],
      [10, 70],
    ] as const,
    opacity: 40,
  }
  const view: Viewport = { scale: 2, originX: 5, originY: 7 }

  it('carries each image’s pixels through the view, at its opacity', () => {
    const [shown] = projectedImages([image], { get: () => plate }, view, null)

    expect(shown?.image).toBe(plate)
    expect(shown?.alpha).toBe(0.4)
    // The file's top-left lands on the first corner on screen: (10·2+5, 20·2+7); one file pixel is two screen pixels.
    expect(shown?.affine).toEqual([2, 0, 0, 2, 25, 47])
  })

  it('leaves out an image whose pixels are not held', () => {
    expect(projectedImages([image], { get: () => null }, view, null)).toEqual([])
  })

  it('gives the image selected its frame and handles, and a locked one its frame alone (CARTO-708)', () => {
    const [open] = projectedImages([image], { get: () => plate }, view, 'a')
    const [locked] = projectedImages([{ ...image, locked: true }], { get: () => plate }, view, 'a')

    expect(open?.handles).toHaveLength(8)
    expect(locked?.handles).toBeNull()
    expect(locked?.frame).not.toBeNull()
  })

  it('paints nothing of a hidden image', () => {
    expect(projectedImages([{ ...image, hidden: true }], { get: () => plate }, view, 'a')).toEqual(
      []
    )
  })

  it('keeps the order, back to front', () => {
    const other = { ...image, id: 'b' }
    const held = new Map<string, CanvasImageSource>([
      ['a', {} as CanvasImageSource],
      ['b', {} as CanvasImageSource],
    ])
    const shown = projectedImages([image, other], { get: (id) => held.get(id) ?? null }, view, null)

    expect(shown.map((each) => each.image)).toEqual([held.get('a'), held.get('b')])
  })

  describe('an image one affine map cannot paint (EHA-699)', () => {
    const trapeze = {
      ...image,
      id: 'b',
      corners: [
        [30, 20],
        [90, 20],
        [110, 70],
        [10, 70],
      ] as const,
    }
    // An envelope that bends nothing is still an envelope: the image is meshed, its nodes where its corners put them.
    const arc = { style: 'arc', axis: 'horizontal', bend: 0, horizontal: 0, vertical: 0 } as const

    it('gives a flat image no mesh', () => {
      const [shown] = projectedImages([image], { get: () => plate }, view, null)

      expect(shown?.mesh).toBeNull()
    })

    it('gives an image with an envelope, or in perspective, a mesh through the view, and its border as its frame', () => {
      const shown = projectedImages(
        [{ ...image, warp: arc }, trapeze],
        { get: () => plate },
        view,
        'a'
      )

      for (const each of shown) {
        expect(each.mesh?.points).toHaveLength(17 * 17)
        expect(each.mesh?.columns).toBe(16)
      }
      // The corner nodes land where the corners do, through the view: (10·2+5, 20·2+7).
      expect(shown[0]?.mesh?.points[0]).toEqual([25, 47])
      expect(shown[1]?.mesh?.points[0]).toEqual([65, 47])
      // The selected one is framed by its mesh's border: 4 × 16 points, not four corners.
      expect(shown[0]?.frame).toHaveLength(64)
      expect(shown[1]?.frame).toBeNull()
    })

    it('frames an unbent image selected by its four corners, and gives its handles', () => {
      const [shown] = projectedImages([image], { get: () => plate }, view, 'a')

      expect(shown?.frame).toHaveLength(4)
      // Eight handles: the four corners, then the middle of the top, right, bottom and left sides.
      expect(shown?.handles).toHaveLength(8)
      expect(shown?.handles?.slice(0, 4)).toEqual(shown?.frame)
      expect(shown?.handles?.[4]).toEqual([125, 47])
      expect(projectedImages([image], { get: () => plate }, view, null)[0]?.handles).toBeNull()
    })
  })
})
