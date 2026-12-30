import { afterEach, describe, expect, it, vi } from 'vitest'

import { moveAnchors } from '@europe-historical-atlas/core/editor/documentEdits'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'
import * as featherModule from '@europe-historical-atlas/core/editor/tribeFeather'
import {
  latitudeToVertical,
  longitudeToHorizontal,
} from '@europe-historical-atlas/core/geo/mercator'
import * as distanceModule from '@europe-historical-atlas/core/geo/signedDistance'

import { lonLatToBackdrop } from '../../viewport/projection'
import { TEST_BACKDROP_FRAME } from '../../viewport/testFrame'

import { createGridProjection, tribeFeatherPlans, tribeFeatherRasters } from './tribeFeathers'

import type { FeatherGround, TribeFeatherRaster } from './tribeFeathers'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/**
 * The Empire (2°E–4°E, 46°N–48°N) made a confederation of tribes — drawn by the ground's own feather — beside the
 * kingdom of France (0°–2°E).
 */
const withTribe = (): YearDocument => {
  const doc = sharedBorderDocument()
  const hre = doc.territories.find((territory) => territory.id === 'hre')
  if (hre) hre.rank = 'confederation'
  return doc
}

const COLOURS = new Map([
  ['fr-couronne', '#aa0000'],
  ['hre', '#41580b'],
])

const DRY = { isLand: (): boolean => true }

/**
 * The ground, overridable.
 * @param over - what to change
 * @returns the ground
 */
const ground = (over: Partial<FeatherGround> = {}): FeatherGround => ({
  frame: TEST_BACKDROP_FRAME,
  feather: { mode: 'inset', widthKm: 30 },
  land: DRY,
  ...over,
})

/**
 * The alpha of the raster's pixel under a position, or `null` off the raster.
 * @param raster - the raster
 * @param lon - longitude
 * @param lat - latitude
 * @returns the alpha, `0..255`
 */
function alphaAt(raster: TribeFeatherRaster | undefined, lon: number, lat: number): number | null {
  if (!raster) return null
  const [x, y] = lonLatToBackdrop([lon, lat], TEST_BACKDROP_FRAME)
  const col = Math.floor(x) - raster.box.x
  const row = Math.floor(y) - raster.box.y
  if (col < 0 || row < 0 || col >= raster.box.width || row >= raster.box.height) return null
  return raster.pixels[4 * (row * raster.box.width + col) + 3] ?? null
}

/**
 * Every alpha of the raster whose pixel centre lies in a lon/lat box.
 * @param raster - the raster
 * @param box - the box, in degrees
 * @param box.west - western edge
 * @param box.east - eastern edge
 * @param box.south - southern edge
 * @param box.north - northern edge
 * @returns the alphas
 */
function alphasIn(
  raster: TribeFeatherRaster | undefined,
  box: { west: number; east: number; south: number; north: number }
): number[] {
  const out: number[] = []
  for (let lon = box.west; lon <= box.east; lon += 0.05)
    for (let lat = box.south; lat <= box.north; lat += 0.05) {
      const alpha = alphaAt(raster, lon, lat)
      if (alpha !== null) out.push(alpha)
    }
  return out
}

afterEach(() => {
  vi.restoreAllMocks()
})

/** The Empire's ground on the backdrop's grid, 2°E–4°E and 46°N–48°N. */
const EMPIRE_ON_GRID = {
  u0: longitudeToHorizontal(2, TEST_BACKDROP_FRAME.bounds),
  u1: longitudeToHorizontal(4, TEST_BACKDROP_FRAME.bounds),
  v0: latitudeToVertical(48, TEST_BACKDROP_FRAME.bounds),
  v1: latitudeToVertical(46, TEST_BACKDROP_FRAME.bounds),
}

const half = (feather: FeatherGround['feather']) =>
  alphasIn(tribeFeatherRasters(withTribe(), COLOURS, ground({ feather }))[0], {
    west: 2,
    east: 4,
    south: 46,
    north: 48,
  }).filter((alpha) => alpha > 0 && alpha < 255).length

/**
 * The Empire as a people of another rank.
 * @param rank - `tribe_outlined` or `tribe`
 * @returns the document
 */
const ranked = (rank: string): YearDocument => {
  const doc = withTribe()
  const hre = doc.territories.find((territory) => territory.id === 'hre')
  if (hre) hre.rank = rank
  return doc
}

const outlined = (): YearDocument => ranked('tribe_outlined')

describe('tribeFeatherRasters', () => {
  describe('happy path', () => {
    it('makes one raster for the tribe, in its colour', () => {
      const [raster, ...rest] = tribeFeatherRasters(withTribe(), COLOURS, ground())
      expect(rest).toEqual([])
      expect([...(raster?.pixels.slice(0, 3) ?? [])]).toEqual([0x41, 0x58, 0x0b])
    })

    it('is full at the heart of the tribe and empty outside it, in inset', () => {
      const [raster] = tribeFeatherRasters(withTribe(), COLOURS, ground())
      expect(alphaAt(raster, 3, 47)).toBe(255)
      expect(alphaAt(raster, 4.15, 47) ?? 0).toBe(0)
    })
  })

  // The dev, 2026-11-02: the band — half the colour from the outline to an inner offset, the full colour deeper.
  describe('the band', () => {
    const EVEN = { mode: 'band', widthKm: 30, irregularity: 0 } as const

    it('is half the colour just inside the outline and the full colour deep inside, nothing outside', () => {
      const [raster] = tribeFeatherRasters(withTribe(), COLOURS, ground({ feather: EVEN }))
      expect([
        alphaAt(raster, 2.1, 47),
        alphaAt(raster, 3, 47),
        alphaAt(raster, 4.15, 47) ?? 0,
      ]).toEqual([Math.round(featherModule.BAND_SHARE * 255), 255, 0])
    })

    it('undulates where it is told to: another width of band, the same tribe', () => {
      expect(half({ ...EVEN, irregularity: 0.8, waveKm: 120 })).not.toBe(half(EVEN))
    })
  })

  // CARTO-439: an outlined tribe is drawn by core's rim, whatever the ground's feather, and its change of rank repaints it.
  describe('the outlined tribe', () => {
    it('is the full colour just inside its outline and nothing at its heart', () => {
      const [raster] = tribeFeatherRasters(outlined(), COLOURS, ground())
      expect([alphaAt(raster, 2.05, 47), alphaAt(raster, 3, 47) ?? 0]).toEqual([255, 0])
    })

    it('signs its raster with its mode, so a change of rank makes the image again', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const [plain] = tribeFeatherPlans(withTribe(), COLOURS, ground(), projection)
      const [rim] = tribeFeatherPlans(outlined(), COLOURS, ground(), projection)
      expect([plain?.signature.mode, rim?.signature.mode]).toEqual(['inset', 'outlined'])
    })
  })

  // CARTO-447: a tribe is drawn by core's margin, whatever the ground's feather — bare along its limit, full at its heart.
  describe('the tribe', () => {
    // The test backdrop's pixel is ~7 km, wider than the 3 km bare rim: core's test pins the widths; this one that the
    // edge is lighter than the heart, which a confederation's band is not past its half.
    it('is lighter than half its colour at its edge and the full colour at its heart', () => {
      const [raster] = tribeFeatherRasters(ranked('tribe'), COLOURS, ground())
      const edge = alphaAt(raster, 2.02, 47) ?? 0
      expect([edge <= Math.round(featherModule.BAND_SHARE * 255), alphaAt(raster, 3, 47)]).toEqual([
        true,
        255,
      ])
    })

    it('signs its raster with the margin, so a change of rank makes the image again', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const [margin] = tribeFeatherPlans(ranked('tribe'), COLOURS, ground(), projection)
      expect(margin?.signature.mode).toBe('margin')
    })

    // CARTO-808: tribe 4 shares tribe 2's feather mode — signed by its style, or a change between the two keeps the old image.
    it('signs tribe 4 apart from tribe 2, and draws it full at its heart', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const [wide] = tribeFeatherPlans(ranked('tribe_4'), COLOURS, ground(), projection)
      const [raster] = tribeFeatherRasters(ranked('tribe_4'), COLOURS, ground())
      expect([wide?.signature.mode, alphaAt(raster, 3, 47)]).toEqual(['wide', 255])
    })

    // CARTO-447: a distant country wears an outlined tribe's feather mode, wider — so its raster is signed by its style,
    // or a change of rank between the two would keep the other's image. Mutation: signing with the feather's mode.
    it('signs a distant country apart from an outlined tribe, and draws it nothing at its heart', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const [rim] = tribeFeatherPlans(outlined(), COLOURS, ground(), projection)
      const [distant] = tribeFeatherPlans(ranked('distant'), COLOURS, ground(), projection)
      const [raster] = tribeFeatherRasters(ranked('distant'), COLOURS, ground())
      expect([rim?.signature.mode, distant?.signature.mode, alphaAt(raster, 3, 47) ?? 0]).toEqual([
        'outlined',
        'distant',
        0,
      ])
    })
  })

  describe('variants', () => {
    it('spills past the outline over land nobody claims, in outset', () => {
      const [raster] = tribeFeatherRasters(
        withTribe(),
        COLOURS,
        ground({ feather: { mode: 'outset', widthKm: 30 } })
      )
      expect(alphaAt(raster, 4.15, 47)).toBeGreaterThan(0)
    })

    // The dev, 2026-10-18: « si ça déborde, c'est pas bon ».
    it('never spills over the kingdom beside it, in outset', () => {
      const [raster] = tribeFeatherRasters(
        withTribe(),
        COLOURS,
        ground({ feather: { mode: 'outset', widthKm: 30 } })
      )
      const inKingdom = alphasIn(raster, { west: 0.05, east: 1.9, south: 46.05, north: 47.95 })
      expect(inKingdom.length).toBeGreaterThan(0)
      expect(Math.max(...inKingdom)).toBe(0)
    })

    it('never spills over the sea, in outset', () => {
      const wetEast = { isLand: (u: number): boolean => u < (4 - -45) / 123.75 }
      const [raster] = tribeFeatherRasters(
        withTribe(),
        COLOURS,
        ground({ feather: { mode: 'outset', widthKm: 30 }, land: wetEast })
      )
      expect(alphaAt(raster, 4.15, 47) ?? 0).toBe(0)
    })

    it('makes no raster in a year without a tribe', () => {
      expect(tribeFeatherRasters(sharedBorderDocument(), COLOURS, ground())).toEqual([])
    })
  })

  describe('measuring only what decides', () => {
    // QUAL-003: in inset nothing beyond the outline is read, so the neighbours and the land never are.
    it('never builds the neighbours’ field nor reads the land in inset', () => {
      const union = vi.spyOn(distanceModule, 'unionDistanceField')
      const isLand = vi.fn(() => true)
      const [raster] = tribeFeatherRasters(withTribe(), COLOURS, ground({ land: { isLand } }))
      expect(raster).toBeDefined()
      expect(union).not.toHaveBeenCalled()
      expect(isLand).not.toHaveBeenCalled()
    })

    it('reads the land in outset only beyond the outline, never inside it', () => {
      const isLand = vi.fn<(u: number, v: number) => boolean>(() => true)
      const [raster] = tribeFeatherRasters(
        withTribe(),
        COLOURS,
        ground({ feather: { mode: 'outset', widthKm: 30 }, land: { isLand } })
      )
      const pixels = (raster?.box.width ?? 0) * (raster?.box.height ?? 0)
      expect(isLand.mock.calls.length).toBeGreaterThan(0)
      expect(isLand.mock.calls.length).toBeLessThan(pixels)
      const { u0, u1, v0, v1 } = EMPIRE_ON_GRID
      const inside = isLand.mock.calls.filter(([u, v]) => u > u0 && u < u1 && v > v0 && v < v1)
      expect(inside).toEqual([])
    })
  })

  describe('managed errors', () => {
    it('makes no raster for a tribe with no colour', () => {
      expect(tribeFeatherRasters(withTribe(), new Map(), ground())).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    it('makes no raster for a tribe whose ring names no anchor', () => {
      const doc = withTribe()
      const claim = doc.claims.find((each) => each.territory === 'hre')
      if (claim) claim.rings = [[999, 1000, 1001]]
      expect(tribeFeatherRasters(doc, COLOURS, ground())).toEqual([])
    })
  })

  // QUAL-006, the dev's call of 2026-10-18: never a silent 0 alpha.
  describe('a fade that is not a number', () => {
    it('says so once, naming the tribe, and draws nothing for it, when an opacity is NaN', () => {
      const said = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      vi.spyOn(featherModule, 'tribeOpacityAt').mockReturnValue(Number.NaN)
      expect(tribeFeatherRasters(withTribe(), COLOURS, ground())).toEqual([])
      expect(said).toHaveBeenCalledTimes(1)
      expect(said.mock.calls[0]?.[0]).toMatch(/^\[Cartographer\] .*"Sacrum Imperium" \(hre\)/)
    })

    it('says so and draws nothing for a tribe with an anchor that is not a number', () => {
      const said = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const doc = withTribe()
      moveAnchors(doc, [{ index: 4, to: [Number.NaN, 48] }])
      expect(tribeFeatherRasters(doc, COLOURS, ground())).toEqual([])
      expect(said).toHaveBeenCalledTimes(1)
      expect(said.mock.calls[0]?.[0]).toContain('(hre)')
    })
  })

  describe('edge cases', () => {
    it('draws a hard edge for a width of zero: full inside, nothing outside', () => {
      const [raster] = tribeFeatherRasters(
        withTribe(),
        COLOURS,
        ground({ feather: { mode: 'inset', widthKm: 0 } })
      )
      expect(alphaAt(raster, 2.1, 47)).toBe(255)
      expect(alphaAt(raster, 4.15, 47) ?? 0).toBe(0)
    })

    it('keeps the raster within the backdrop, on whole pixels', () => {
      const [raster] = tribeFeatherRasters(withTribe(), COLOURS, ground())
      expect(Number.isInteger(raster?.box.x)).toBe(true)
      expect(raster?.pixels.length).toBe((raster?.box.width ?? 0) * (raster?.box.height ?? 0) * 4)
    })
  })
})

describe('createGridProjection', () => {
  describe('happy path', () => {
    it('projects an anchor as longitudeToHorizontal and latitudeToVertical do', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const point = projection.pointOf(0, [3, 47])
      expect(point?.u).toBeCloseTo(longitudeToHorizontal(3, TEST_BACKDROP_FRAME.bounds), 12)
      expect(point?.v).toBeCloseTo(latitudeToVertical(47, TEST_BACKDROP_FRAME.bounds), 12)
    })
  })

  describe('variants', () => {
    it('hands back the same point for an anchor that has not moved', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const first = projection.pointOf(0, [3, 47])
      expect(projection.pointOf(0, [3, 47])).toBe(first)
    })

    it('projects again an anchor moved in longitude or in latitude', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const first = projection.pointOf(0, [3, 47])
      expect(projection.pointOf(0, [3.5, 47])?.u).not.toBe(first?.u)
      expect(projection.pointOf(0, [3.5, 47.5])?.v).not.toBe(first?.v)
    })
  })

  describe('managed errors', () => {
    it('answers undefined for an index with no anchor', () => {
      expect(createGridProjection(TEST_BACKDROP_FRAME).pointOf(7, undefined)).toBeUndefined()
    })
  })

  describe('unmanaged errors', () => {
    it('carries a NaN position through as a NaN point', () => {
      expect(createGridProjection(TEST_BACKDROP_FRAME).pointOf(0, [Number.NaN, 47])?.u).toBeNaN()
    })
  })

  describe('edge cases', () => {
    it('keeps a NaN anchor projected rather than projecting it at every call', () => {
      const projection = createGridProjection(TEST_BACKDROP_FRAME)
      const first = projection.pointOf(0, [Number.NaN, 47])
      expect(projection.pointOf(0, [Number.NaN, 47])).toBe(first)
    })
  })
})
