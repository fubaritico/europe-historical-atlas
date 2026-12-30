import { describe, expect, it, vi } from 'vitest'

import {
  VASSAL_BAND_SHADE,
  VASSAL_BAND_WIDTH_KM,
  vassalBandShade,
} from '@europe-historical-atlas/core/data/vassalBand'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'
import { signedDistanceField } from '@europe-historical-atlas/core/geo/signedDistance'

import { TEST_BACKDROP_FRAME } from '../../viewport/testFrame'

import { createGridProjection } from './tribeFeathers'
import {
  SOVEREIGN_BAND_LOOK,
  VASSAL_BAND_LOOK,
  bandShade,
  vassalBandPlans,
  vassalBandRaster,
} from './vassalBands'

import type { BandLook } from './vassalBands'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type * as SignedDistance from '@europe-historical-atlas/core/geo/signedDistance'

/** Whether the signed distance answers `NaN` everywhere — a broken distance inside a box that is a number. */
const brokenDistance = vi.hoisted(() => ({ on: false }))

vi.mock('@europe-historical-atlas/core/geo/signedDistance', async (importOriginal) => {
  const actual = await importOriginal<typeof SignedDistance>()
  return {
    ...actual,
    signedDistanceField: (...args: Parameters<typeof actual.signedDistanceField>) =>
      brokenDistance.on ? () => Number.NaN : actual.signedDistanceField(...args),
  }
})

/** The Empire made a vassal of France. */
const withVassal = (): YearDocument => {
  const doc = sharedBorderDocument()
  const hre = doc.territories.find((territory) => territory.id === 'hre')
  if (hre) hre.suzerain = 'fr-couronne'
  return doc
}

const COLOURS = new Map([
  ['fr-couronne', '#aa0000'],
  ['hre', '#204060'],
])

/**
 * The plans of a document, over the test frame.
 * @param doc - the document
 * @param colours - the colours
 * @returns the plans
 */
const plansOf = (doc: YearDocument, colours = COLOURS): ReturnType<typeof vassalBandPlans> =>
  vassalBandPlans(doc, colours, TEST_BACKDROP_FRAME, createGridProjection(TEST_BACKDROP_FRAME))

/**
 * Each pixel of a territory's band against the shade of the signed distance at its centre, measured here.
 * @param doc - the document
 * @param territory - the territory's id
 * @param look - the look its band should have
 * @returns every grey the raster holds
 */
function expectRasterOfLook(doc: YearDocument, territory: string, look: BandLook): number[] {
  const raster = plansOf(doc)
    .find((plan) => plan.territory === territory)
    ?.raster()
  if (!raster) throw new Error('test: a raster')
  const claim = doc.claims.find((each) => each.territory === territory)
  const projection = createGridProjection(TEST_BACKDROP_FRAME)
  const rings = (claim?.rings ?? []).map((ring) =>
    ring.flatMap((index) => {
      const point = projection.pointOf(index, doc.anchors[index])
      return point === undefined ? [] : [point]
    })
  )
  const distance = signedDistanceField(rings, TEST_BACKDROP_FRAME.bounds, look.reachKm)
  const { width: W, height: H } = TEST_BACKDROP_FRAME.size
  const greys: number[] = []
  for (let row = 0; row < raster.box.height; row++)
    for (let col = 0; col < raster.box.width; col++) {
      const km = distance((raster.box.x + col + 0.5) / W, (raster.box.y + row + 0.5) / H)
      const grey = Math.round(255 * bandShade(km, look))
      const at = 4 * (row * raster.box.width + col)
      expect(Array.from(raster.pixels.slice(at, at + 4))).toEqual([grey, grey, grey, 255])
      greys.push(grey)
    }
  return greys
}

describe('vassalBands', () => {
  describe('happy path', () => {
    it('plans one band per territory filled, a vassal’s look for the vassal and a sovereign’s for the sovereign', () => {
      const plans = plansOf(withVassal())
      const modes = new Map(plans.map((plan) => [plan.territory, plan.signature.mode]))
      expect(modes).toEqual(
        new Map([
          ['fr-couronne', 'sovereign-band'],
          ['hre', 'vassal-band'],
        ])
      )
      expect(plans.find((plan) => plan.territory === 'hre')?.signature.colour).toBe('')
    })

    // Mutation: the colour darkened in the raster, as before CARTO-602, fails here — r, g and b would differ.
    it('holds each pixel of a vassal’s band as a grey at the shade of its distance — opaque, darkest near the outline', () => {
      const greys = expectRasterOfLook(withVassal(), 'hre', VASSAL_BAND_LOOK)
      // Both ends of the gradient are there: a square of ~150 km has ground deeper than the band.
      expect(Math.max(...greys)).toBe(255)
      expect(Math.min(...greys)).toBeLessThan(255)
      expect(Math.min(...greys)).toBeGreaterThanOrEqual(Math.round(255 * VASSAL_BAND_SHADE))
    })

    it('gives a band its look’s shade on the outline and no shade from its width inwards', () => {
      expect(bandShade(0, VASSAL_BAND_LOOK)).toBe(VASSAL_BAND_LOOK.shade)
      expect(bandShade(0, SOVEREIGN_BAND_LOOK)).toBe(SOVEREIGN_BAND_LOOK.shade)
      expect(bandShade(-SOVEREIGN_BAND_LOOK.widthKm, SOVEREIGN_BAND_LOOK)).toBe(1)
      expect(bandShade(-10 * VASSAL_BAND_LOOK.widthKm, VASSAL_BAND_LOOK)).toBe(1)
    })
  })

  describe('variants', () => {
    it('measures a sovereign’s band in the sovereign’s look', () => {
      const greys = expectRasterOfLook(withVassal(), 'fr-couronne', SOVEREIGN_BAND_LOOK)
      expect(Math.min(...greys)).toBeGreaterThanOrEqual(Math.round(255 * SOVEREIGN_BAND_LOOK.shade))
    })

    it('reads a vassal’s band as core’s own shade, the one the atlas’s shader reads', () => {
      for (const km of [0, -3, -6, -11.9, -12, -40, 5])
        expect(bandShade(km, VASSAL_BAND_LOOK)).toBeCloseTo(
          vassalBandShade(km, VASSAL_BAND_WIDTH_KM)
        )
    })

    // Mutation: banding every territory whatever its rank would band a tribe, which keeps its own band.
    it('plans no band for a tribe, vassal or sovereign', () => {
      const doc = withVassal()
      for (const territory of doc.territories) territory.rank = 'tribe'
      expect(plansOf(doc)).toEqual([])
    })

    it('plans a sovereign’s band for every territory of a year of sovereigns', () => {
      expect(plansOf(sharedBorderDocument()).map((plan) => plan.signature.mode)).toEqual([
        'sovereign-band',
        'sovereign-band',
      ])
    })

    it('points each plan at the document’s own claim, which the scene matches its fill by', () => {
      const doc = withVassal()
      expect(plansOf(doc).find((plan) => plan.territory === 'hre')?.claim).toBe(
        doc.claims.find((claim) => claim.territory === 'hre')
      )
    })
  })

  describe('managed errors', () => {
    it('skips a territory with no colour, as its fill is skipped', () => {
      const plans = plansOf(withVassal(), new Map([['fr-couronne', '#aa0000']]))
      expect(plans.map((plan) => plan.territory)).toEqual(['fr-couronne'])
    })
  })

  describe('unmanaged errors', () => {
    // A NaN alpha would read as nought: the vassal's fill erased in silence.
    it('says a band that is not a number once, and draws none — the vassal is then filled whole', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const raster = vassalBandRaster(
        { id: 'x', name: 'X' },
        [
          [
            { u: Number.NaN, v: 0.5 },
            { u: 0.6, v: 0.5 },
            { u: 0.6, v: 0.6 },
          ],
        ],
        TEST_BACKDROP_FRAME
      )
      expect(raster).toBeNull()
      expect(error).toHaveBeenCalledTimes(1)
      expect(String(error.mock.calls[0]?.[0])).toMatch(/band of the vassal "X"/)
      error.mockRestore()
    })

    // Mutation: without the guard per pixel, every pixel's alpha reads nought — the vassal erased, said nowhere.
    it('says a distance that is not a number once, inside a box that is one, and draws none', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      brokenDistance.on = true
      try {
        const raster = vassalBandRaster(
          { id: 'x', name: 'X' },
          [
            [
              { u: 0.5, v: 0.5 },
              { u: 0.6, v: 0.5 },
              { u: 0.6, v: 0.6 },
            ],
          ],
          TEST_BACKDROP_FRAME
        )
        expect(raster).toBeNull()
        expect(error).toHaveBeenCalledTimes(1)
      } finally {
        brokenDistance.on = false
        error.mockRestore()
      }
    })
  })

  describe('edge cases', () => {
    it('says a distance that is not a number NaN in the band’s shade, never a plausible grey', () => {
      expect(bandShade(Number.NaN, VASSAL_BAND_LOOK)).toBeNaN()
    })

    it('gives rings with no point no raster', () => {
      expect(vassalBandRaster({ id: 'x', name: 'X' }, [[]], TEST_BACKDROP_FRAME)).toBeNull()
    })

    it('reaches one pixel past the outline on each side, held within the backdrop', () => {
      const raster = vassalBandRaster(
        { id: 'x', name: 'X' },
        [
          [
            { u: 0, v: 0 },
            { u: 0.01, v: 0 },
            { u: 0.01, v: 0.01 },
          ],
        ],
        TEST_BACKDROP_FRAME
      )
      expect(raster?.box.x).toBe(0)
      expect(raster?.box.y).toBe(0)
    })

    it('holds the box within the backdrop on its far sides too', () => {
      const raster = vassalBandRaster(
        { id: 'x', name: 'X' },
        [
          [
            { u: 0.99, v: 0.99 },
            { u: 1, v: 0.99 },
            { u: 1, v: 1 },
          ],
        ],
        TEST_BACKDROP_FRAME
      )
      const { width: W, height: H } = TEST_BACKDROP_FRAME.size
      expect((raster?.box.x ?? 0) + (raster?.box.width ?? 0)).toBe(W)
      expect((raster?.box.y ?? 0) + (raster?.box.height ?? 0)).toBe(H)
    })

    it('gives rings wholly past the backdrop no raster — a box with no pixel', () => {
      const raster = vassalBandRaster(
        { id: 'x', name: 'X' },
        [
          [
            { u: 1.5, v: 1.5 },
            { u: 1.6, v: 1.5 },
            { u: 1.6, v: 1.6 },
          ],
        ],
        TEST_BACKDROP_FRAME
      )
      expect(raster).toBeNull()
    })
  })
})
