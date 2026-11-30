import { describe, expect, it, vi } from 'vitest'

import { createLandMask } from '../data/landMask'
import { projectRegions } from '../data/regionSource'
import { franceAndAquitaine } from '../data/testing/authoredYearFixture'
import { toRegionPayload } from '../data/toRegionPayload'

import { createInlineMapCompute, scaleProgress } from './inlineCompute'
import { settleAuthoredYear } from './settleYear'
import { DEFAULT_TERRAIN_OPTIONS } from './terrainCompose'

import type { ComputePhase, ComputeSources, PoliticalRequest, ProgressReport } from './mapCompute'
import type { TerrainTextureOptions } from './terrainCompose'
import type { HeightmapMeta } from '../data/heightmap'
import type { Region } from '../data/regionSource'
import type { RgbColor } from '../utils/color'

/** Build minimal metadata for a test grid. */
function meta(width: number, height: number): HeightmapMeta {
  return {
    width,
    height,
    zoom: 5,
    bbox: { west: 0, south: 0, east: 1, north: 1 },
    min: 0,
    max: 1000,
    encoding: 'int16-le-metres',
  }
}

/** A polity covering a rectangle of the unit square. */
function box(name: string | null, u0: number, v0: number, u1: number, v1: number): Region {
  return {
    name,
    subjectTo: null,
    partOf: null,
    rings: [
      [
        { u: u0, v: v0 },
        { u: u1, v: v0 },
        { u: u1, v: v1 },
        { u: u0, v: v1 },
      ],
    ],
  }
}

/** An 8x8 elevation grid, all land at 500 m. */
function sources(landBits?: Uint8Array): ComputeSources {
  const heightmap = { meta: meta(8, 8), data: new Int16Array(64).fill(500) }
  return landBits
    ? {
        heightmap,
        landMask: {
          meta: {
            width: 8,
            height: 8,
            scale: 1,
            bbox: { west: 0, south: 0, east: 1, north: 1 },
            source: 'test',
          },
          bits: landBits,
        },
      }
    : { heightmap, landMask: null }
}

/** Every cell land, packed — built through the real mask so the fixture cannot drift from the format. */
const ALL_LAND = createLandMask(
  { width: 8, height: 8, scale: 1, bbox: { west: 0, south: 0, east: 1, north: 1 }, source: 'test' },
  () => true
).pack()

const PALETTE: RgbColor[] = [
  { r: 10, g: 20, b: 30 },
  { r: 40, g: 50, b: 60 },
]

const REQUEST: PoliticalRequest = {
  regions: [box('Alpha', 0, 0, 0.45, 1), box('Beta', 0.55, 0, 1, 1)],
  rasterScale: 1,
  snapToCoast: 0,
  colorBySuzerain: false,
  palette: PALETTE,
  borderSmoothing: 0,
}

const OPTIONS: TerrainTextureOptions = { ...DEFAULT_TERRAIN_OPTIONS, supersample: 1 }

describe('scaleProgress', () => {
  describe('happy path', () => {
    it('maps a job’s own 0..1 onto a slice of the outer bar', () => {
      const outer = vi.fn<ProgressReport>()
      const inner = scaleProgress(outer, 0.2, 0.6)
      inner?.(0, 'rasterise')
      inner?.(0.5, 'expand')
      inner?.(1, 'borders')
      expect(outer.mock.calls.map(([f]) => f)).toEqual([0.2, 0.4, 0.6])
    })
  })

  describe('variants', () => {
    it('passes the phase through untouched', () => {
      const outer = vi.fn<ProgressReport>()
      scaleProgress(outer, 0, 1)?.(0.5, 'bake')
      expect(outer).toHaveBeenCalledWith(0.5, 'bake')
    })
  })

  describe('managed errors', () => {
    it('returns undefined when there is nothing to report to', () => {
      expect(scaleProgress(undefined, 0, 1)).toBeUndefined()
    })
  })

  // L4: N/A — a pure remap with no async path and nothing to throw.

  describe('edge cases', () => {
    it('clamps a fraction outside 0..1 to the slice', () => {
      const outer = vi.fn<ProgressReport>()
      const inner = scaleProgress(outer, 0.2, 0.6)
      inner?.(-1, 'bake')
      inner?.(2, 'bake')
      expect(outer.mock.calls.map(([f]) => f)).toEqual([0.2, 0.6])
    })
  })
})

// Measured where it is meant to be seen: the tinted pixels. One DEM cell of reach must colour the
// same share of the map whichever grid it was walked on — otherwise the colours stop short of the
// coastline the moment the raster gets finer.
const tinted = async (rasterScale: number): Promise<number> => {
  const compute = createInlineMapCompute()
  await compute.setSources(sources(ALL_LAND))
  const bare = await compute.bakeTerrain(OPTIONS)
  await compute.computePolitical({ ...REQUEST, rasterScale, snapToCoast: 1 })
  const painted = await compute.bakeTerrain(OPTIONS)
  let differing = 0
  for (let i = 0; i < painted.rgba.length; i += 4) if (painted.rgba[i] !== bare.rgba[i]) differing++
  return differing / (painted.rgba.length / 4)
}

describe('createInlineMapCompute', () => {
  describe('happy path', () => {
    it('rasterises, colours and derives borders from one request', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const result = await compute.computePolitical(REQUEST)

      expect(result.tints).toHaveLength(2)
      // Two polities side by side over land: they must be told apart, and the line between them drawn.
      expect(result.tints[0]).not.toEqual(result.tints[1])
      expect(result.borders.between.length + result.borders.frontier.length).toBeGreaterThan(0)
    })

    it('tells the bake row by row, under the bake phase', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources())
      const told: [number, string][] = []

      await compute.bakeTerrain(OPTIONS, (fraction, phase) => {
        told.push([fraction, phase])
      })

      // The announcement before the bake, then one report per row of the 8: CARTO-393, a bar that moves.
      expect(told).toEqual([
        [0, 'bake'],
        ...Array.from({ length: 8 }, (_, row) => [row / 8, 'bake']),
      ])
    })

    it('bakes an RGBA buffer sized by the texture options', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources())
      const bake = await compute.bakeTerrain(OPTIONS)
      expect(bake.width).toBe(8)
      expect(bake.height).toBe(8)
      expect(bake.rgba.length).toBe(8 * 8 * 4)
    })

    it('announces every phase before it runs, in order', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const seen: ComputePhase[] = []
      await compute.computePolitical(REQUEST, (_, phase) => seen.push(phase))
      expect(seen).toEqual(['rasterise', 'expand', 'colours', 'borders'])
    })
  })

  describe('variants', () => {
    it('paints the installed political layer into the next bake', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const bare = await compute.bakeTerrain(OPTIONS)
      await compute.computePolitical(REQUEST)
      const tinted = await compute.bakeTerrain(OPTIONS)
      expect(Array.from(tinted.rgba)).not.toEqual(Array.from(bare.rgba))
    })

    it('takes the political layer back off on clearPolitical', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const bare = await compute.bakeTerrain(OPTIONS)
      await compute.computePolitical(REQUEST)
      await compute.clearPolitical()
      const again = await compute.bakeTerrain(OPTIONS)
      expect(Array.from(again.rgba)).toEqual(Array.from(bare.rgba))
    })

    it('re-derives the borders from the installed raster, without rasterising again', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const computed = await compute.computePolitical(REQUEST)
      const rough = await compute.deriveBorders(0)
      const smooth = await compute.deriveBorders(2)

      expect(rough.between).toHaveLength(computed.borders.between.length)
      // Smoothing spends points on corners, so the same border comes back with more of them.
      const count = (groups: typeof rough.between): number =>
        groups.reduce((n, group) => n + group.lines.reduce((m, line) => m + line.length, 0), 0)
      expect(count(smooth.between)).toBeGreaterThan(count(rough.between))
    })

    it('traces a finer border when the raster is finer', async () => {
      // The grid itself is the compute's business; what a caller can see is the line it produces, and a
      // grid at twice the resolution walks twice as many cell edges along the same frontier.
      // Adjacent, not merely near: the shared REQUEST leaves a gap between 0.45 and 0.55, and a finer
      // grid is precisely what reveals such a gap — at eight cells the two polities touch, at sixteen
      // they do not, and there is no border at all to count.
      const touching = [box('Alpha', 0, 0, 0.5, 1), box('Beta', 0.5, 0, 1, 1)]
      const points = async (rasterScale: number): Promise<number> => {
        const compute = createInlineMapCompute()
        await compute.setSources(sources(ALL_LAND))
        const result = await compute.computePolitical({
          ...REQUEST,
          regions: touching,
          rasterScale,
        })
        return result.borders.between.reduce(
          (n, group) => n + group.lines.reduce((m, line) => m + line.length, 0),
          0
        )
      }
      expect(await points(2)).toBeGreaterThan(await points(1))
    })

    it('scales snapToCoast with the grid, so its reach in kilometres holds', async () => {
      expect(await tinted(2)).toBeCloseTo(await tinted(1), 1)
    })

    it('offers the suzerain’s name to the pinning rule when colouring by suzerain', async () => {
      // Note what this does *not* claim: two vassals of one crown only share a colour because the crown
      // is pinned. The automatic palette colours by index against adjacency and knows nothing of names,
      // so under an unpinned suzerain the two would still be told apart.
      const seen: (string | null)[] = []
      const compute = createInlineMapCompute({
        pinnedFor: (name) => {
          seen.push(name)
          return name === 'Empire' ? { r: 7, g: 7, b: 7 } : null
        },
      })
      await compute.setSources(sources(ALL_LAND))
      const vassals: Region[] = [
        { ...box('Alpha', 0, 0, 0.45, 1), subjectTo: 'Empire' },
        { ...box('Beta', 0.55, 0, 1, 1), subjectTo: 'Empire' },
      ]
      const result = await compute.computePolitical({
        ...REQUEST,
        regions: vassals,
        colorBySuzerain: true,
      })
      expect(seen).toEqual(['Empire', 'Empire'])
      expect(result.tints).toEqual([
        { r: 7, g: 7, b: 7 },
        { r: 7, g: 7, b: 7 },
      ])
    })

    it('offers the polity’s own name when not colouring by suzerain', async () => {
      const seen: (string | null)[] = []
      const compute = createInlineMapCompute({
        pinnedFor: (name) => {
          seen.push(name)
          return null
        },
      })
      await compute.setSources(sources(ALL_LAND))
      await compute.computePolitical({
        ...REQUEST,
        regions: [
          { ...box('Alpha', 0, 0, 0.45, 1), subjectTo: 'Empire' },
          { ...box('Beta', 0.55, 0, 1, 1), subjectTo: 'Empire' },
        ],
      })
      expect(seen).toEqual(['Alpha', 'Beta'])
    })

    it('takes the pinned colouring from its injected rule', async () => {
      const compute = createInlineMapCompute({ pinnedFor: () => ({ r: 1, g: 2, b: 3 }) })
      await compute.setSources(sources(ALL_LAND))
      const result = await compute.computePolitical(REQUEST)
      expect(result.tints).toEqual([
        { r: 1, g: 2, b: 3 },
        { r: 1, g: 2, b: 3 },
      ])
    })

    it('yields to the host between phases when one is injected', async () => {
      const yieldControl = vi.fn(() => Promise.resolve())
      const compute = createInlineMapCompute({ yieldControl })
      await compute.setSources(sources(ALL_LAND))
      await compute.computePolitical(REQUEST)
      expect(yieldControl).toHaveBeenCalledTimes(4)
    })
  })

  describe('given colours', () => {
    it('paints each region in the colour the request gave, ahead of any palette', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const given: RgbColor[] = [
        { r: 1, g: 2, b: 3 },
        { r: 4, g: 5, b: 6 },
      ]

      const result = await compute.computePolitical({ ...REQUEST, colours: given })

      expect(result.tints).toEqual(given)
    })

    it('ignores colouring by suzerain when the colours are given', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const given: RgbColor[] = [
        { r: 1, g: 2, b: 3 },
        { r: 4, g: 5, b: 6 },
      ]

      const result = await compute.computePolitical({
        ...REQUEST,
        colorBySuzerain: true,
        colours: given,
      })

      expect(result.tints).toEqual(given)
    })

    it('refuses colours that do not match the regions one for one', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))

      await expect(
        compute.computePolitical({ ...REQUEST, colours: [{ r: 1, g: 2, b: 3 }] })
      ).rejects.toThrow(/1 colours given for 2 regions/)
    })
  })

  describe('managed errors', () => {
    it('falls back to thresholding elevation when no mask is installed', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources())
      const bake = await compute.bakeTerrain(OPTIONS)
      expect(bake.rgba.length).toBe(8 * 8 * 4)
    })

    it('draws no frontier line without a mask — it cannot tell unclaimed land from open sea', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources())
      const result = await compute.computePolitical(REQUEST)
      expect(result.borders.frontier).toEqual([])
    })

    it('keeps the mask when the heightmap is installed again', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const withMask = await compute.computePolitical(REQUEST)
      await compute.setSources(sources(ALL_LAND))
      const again = await compute.computePolitical(REQUEST)
      expect(again.borders.frontier.length).toBe(withMask.borders.frontier.length)
    })
  })

  describe('unmanaged errors', () => {
    it('states the missing heightmap instead of returning an empty map', async () => {
      const compute = createInlineMapCompute()
      await expect(compute.computePolitical(REQUEST)).rejects.toThrow(/heightmap/)
      await expect(compute.bakeTerrain(OPTIONS)).rejects.toThrow(/heightmap/)
    })

    it('surfaces a yield that rejects rather than swallowing it', async () => {
      const compute = createInlineMapCompute({
        yieldControl: () => Promise.reject(new Error('teardown')),
      })
      await compute.setSources(sources(ALL_LAND))
      await expect(compute.computePolitical(REQUEST)).rejects.toThrow('teardown')
    })
  })

  describe('edge cases', () => {
    it('handles a request with no polities at all', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const result = await compute.computePolitical({ ...REQUEST, regions: [] })
      expect(result.tints).toEqual([])
      expect(result.borders.between).toEqual([])
      expect(result.borders.frontier).toEqual([])
    })

    it('derives no borders when no political layer is installed', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      await expect(compute.deriveBorders(2)).resolves.toEqual({ between: [], frontier: [] })
    })

    it('clamps a rasterScale below 1 to the DEM’s own grid', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const floored = await compute.computePolitical({ ...REQUEST, rasterScale: 0 })
      const one = await compute.computePolitical({ ...REQUEST, rasterScale: 1 })
      const points = (result: typeof floored): number =>
        result.borders.between.reduce(
          (n, group) => n + group.lines.reduce((m, line) => m + line.length, 0),
          0
        )
      expect(points(floored)).toBe(points(one))
    })

    it('drops everything it holds on dispose', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      compute.dispose()
      await expect(compute.bakeTerrain(OPTIONS)).rejects.toThrow(/heightmap/)
    })
  })
})

// ATLAS-333: an authored year settled by the compute, against the land mask it holds.
describe('settleYear', () => {
  const year = franceAndAquitaine()
  const bbox = { west: -10, south: 35, east: 10, north: 60 }
  const request = {
    year,
    bbox,
    regions: projectRegions(toRegionPayload(year, bbox)).regions,
    palette: ['#aa0000', '#00aa00'] as [string, ...string[]],
  }

  describe('happy path', () => {
    it('settles the year as core’s settling does, the land mask failed', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources())
      expect(await compute.settleYear(request)).toEqual(settleAuthoredYear(request, null))
    })
  })

  describe('edge cases', () => {
    it('settles a year with no source installed: the settling reads no elevation', async () => {
      const compute = createInlineMapCompute()
      await expect(compute.settleYear(request)).resolves.toEqual(settleAuthoredYear(request, null))
    })
  })

  // L2, L3, L4: the settling's own suite (settleYear.test.ts).
})

// ATLAS-333: the tribes measured by the compute, on the land it holds.
describe('cutTribes', () => {
  const square = [
    { u: 0.25, v: 0.25 },
    { u: 0.75, v: 0.25 },
    { u: 0.75, v: 0.75 },
    { u: 0.25, v: 0.75 },
  ]
  const tribe = { polity: 'prussians', colour: '#41580b', rings: [square] }
  const request = {
    claims: [{ polityId: 'prussians', rings: [square] }],
    bounds: { west: 0, south: 50, east: 10, north: 60 },
    grid: { segX: 4, segY: 4 },
    reachKm: 60,
    claimReachKm: 20,
    spill: false,
    seaLevel: 0,
  }

  describe('happy path', () => {
    it('measures the Prussians’ patch on the land mask installed, all of it dry', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      const [patch] = await compute.cutTribes([tribe], request)
      expect(patch?.land.every((dry) => dry === 1)).toBe(true)
    })
  })

  describe('variants', () => {
    it('with the land mask failed, reads the elevation at the sea level given: 500 m under a 1000 m sea is wet', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources())
      const [dry] = await compute.cutTribes([tribe], request)
      const [wet] = await compute.cutTribes([tribe], { ...request, seaLevel: 1000 })
      expect(dry?.land.every((value) => value === 1)).toBe(true)
      expect(wet?.land.every((value) => value === 0)).toBe(true)
    })
  })

  describe('managed errors', () => {
    it('rejects, rather than throws at the call, with no elevation installed', async () => {
      const compute = createInlineMapCompute()
      const asked = compute.cutTribes([tribe], request)
      await expect(asked).rejects.toThrow(/heightmap/)
    })
  })

  describe('edge cases', () => {
    it('measures nothing for a year with no tribe', async () => {
      const compute = createInlineMapCompute()
      await compute.setSources(sources(ALL_LAND))
      await expect(compute.cutTribes([], request)).resolves.toEqual([])
    })
  })

  // L4: the patches' own suite (tribePatches.test.ts).
})

// ATLAS-396 × ATLAS-398: a year's fills laid by the compute, a vassal with its band, and a defect said by the promise.
describe('layFills', () => {
  const square = [
    { u: 0.25, v: 0.25 },
    { u: 0.75, v: 0.25 },
    { u: 0.75, v: 0.75 },
    { u: 0.25, v: 0.75 },
  ]
  const request = {
    regions: [{ rings: [square], banded: true }],
    grid: { segX: 4, segY: 4 },
    tintLevels: [[{ r: 200, g: 40, b: 10 }]],
    bandDepths: [1],
    band: { bounds: { west: 0, south: 50, east: 10, north: 60 }, reachKm: 30 },
    heights: new Float32Array(25),
    worldWidth: 10,
    worldDepth: 10,
  }

  describe('happy path', () => {
    it('lays a vassal’s square with its depth on every vertex and its distances measured', async () => {
      const compute = createInlineMapCompute()
      const { bandDepth, bandKm } = await compute.layFills(request)
      expect([
        bandDepth.every((depth) => depth === 1),
        bandKm.every((level) => level.some((km) => km !== 0)),
      ]).toEqual([true, true])
    })
  })

  describe('managed errors', () => {
    it('rejects, rather than throws at the call, a vassal given a depth but no band to measure it with', async () => {
      const compute = createInlineMapCompute()
      const asked = compute.layFills({ ...request, band: null })
      await expect(asked).rejects.toThrow(/without its band/)
    })
  })

  // L2, L4, L5: the laying's own suite (fillBuffers.test.ts) and the worker's (workerCompute.test.ts).
})
