import { describe, expect, it } from 'vitest'

import { SOVEREIGN_BAND_WIDTH_KM, VASSAL_BAND_WIDTH_KM } from '../data/vassalBand'

import {
  IMAGE_BAND_KM,
  IMAGE_DISTANCE_STEPS,
  IMAGE_MAX_TERRITORIES,
  IMAGE_TIERS,
  IMAGE_TILES_VERSION,
  distanceStep,
  groupLevelsOf,
  imageTilePath,
  imageTilesPath,
  paintImageTile,
  paintImageTiles,
  readImageTilesMeta,
  readTilePixel,
  tierLevels,
  tierSize,
} from './imageTiles'

import type { ImageTileYear } from './imageTiles'
import type { Region } from '../data/regionSource'
import type { RgbColor } from '../utils/color'

/**
 * A rectangle of the map as a territory.
 * @param name - its name
 * @param box - west, north, east, south, normalized
 * @returns the territory
 */
function rect(name: string, [w, n, e, s]: [number, number, number, number]): Region {
  return {
    name,
    subjectTo: null,
    partOf: null,
    rings: [
      [
        { u: w, v: n },
        { u: e, v: n },
        { u: e, v: s },
        { u: w, v: s },
      ],
    ],
  }
}

const BLUE: RgbColor = { r: 40, g: 80, b: 200 }
const GOLD: RgbColor = { r: 210, g: 170, b: 60 }

/**
 * A map of 512 × 512 cells — one tile of the farthest tier over its north-west quarter — holding two territories side by side
 * in its north-west quarter: at level 0 both wear blue, one block; at level 1 the east one wears gold.
 * @returns the year
 */
function twoNeighbours(): ImageTileYear {
  return {
    regions: [rect('West', [0.05, 0.05, 0.25, 0.45]), rect('East', [0.25, 0.05, 0.45, 0.45])],
    tintLevels: [
      [BLUE, BLUE],
      [BLUE, GOLD],
    ],
    // One block at level 0, two at level 1 — as the two levels' suzerains would group them.
    groupLevels: [
      [0, 0],
      [0, 1],
    ],
    grid: { segX: 512, segY: 512 },
    kmPerCell: () => 7.6,
  }
}

/**
 * The territory index and the two distance bytes of a tile's pixel.
 * @param pixels - the tile
 * @param tilePx - its side
 * @param x - the column
 * @param y - the row
 * @returns index plus one, the distance at the tier's level, the distance at the level below
 */
function pixelAt(
  pixels: Uint8Array,
  tilePx: number,
  x: number,
  y: number
): [number, number, number] {
  return readTilePixel(pixels, Math.floor(y) * tilePx + Math.floor(x))
}

/**
 * The same two neighbours on a map of 64 × 64 cells: a whole year painted in a few tiles.
 * @returns the year
 */
function smallMap(): ImageTileYear {
  return { ...twoNeighbours(), grid: { segX: 64, segY: 64 } }
}

describe('imageTiles', () => {
  describe('happy path', () => {
    it('paints each pixel with the territory that holds it', () => {
      const tile = paintImageTile(twoNeighbours(), { tier: 0, tx: 0, ty: 0 })
      const side = IMAGE_TIERS[0]?.tilePx ?? 0
      // The tile is the map's 256 west and north cells: the West territory's middle at a fifth, the East's at seven tenths.
      expect(tile).not.toBeNull()
      expect(pixelAt(tile ?? new Uint8Array(), side, side * 0.3, side * 0.5)[0]).toBe(1)
      expect(pixelAt(tile ?? new Uint8Array(), side, side * 0.7, side * 0.5)[0]).toBe(2)
    })

    it('sees no edge between two neighbours wearing one tint, and one where their tints part', () => {
      const tile = paintImageTile(twoNeighbours(), { tier: 0, tx: 0, ty: 0 }) ?? new Uint8Array()
      const side = IMAGE_TIERS[0]?.tilePx ?? 0
      // Just west of the shared limit, at u = 0.25 of the map — half the tile.
      const [, here, below] = pixelAt(tile, side, side * 0.5 - 1, side * 0.5)
      expect(here).toBe(IMAGE_DISTANCE_STEPS)
      // Within a pixel of the limit — 3.8 km a pixel here.
      expect(below).toBeLessThanOrEqual(distanceStep(3.8))
    })

    it('describes every tier of a year, the tiles holding a territory listed', () => {
      const taken: string[] = []
      const meta = paintImageTiles(smallMap(), 'key', ({ at }) => {
        taken.push(`${String(at.tier)}/${String(at.tx)}/${String(at.ty)}`)
      })
      expect(meta.tiers.map((tier) => tier.held.length)).toEqual(
        meta.tiers.map(
          (_, tier) => taken.filter((key) => key.startsWith(`${String(tier)}/`)).length
        )
      )
      expect(meta.tiers[0]?.held).toEqual([0])
      expect(readImageTilesMeta(JSON.parse(JSON.stringify(meta)), 'tiles.json')).toEqual(meta)
      // A whole year painted, the four tiers of 512 px: seconds under the CI's coverage.
    }, 20_000)
  })

  describe('variants', () => {
    // ATLAS-735: the duchies of the Empire in 1100, of one colour, had lost their bands — told apart by their tints.
    it('sees an edge between two neighbours of one tint that are not one suzerain', () => {
      const sameTint = {
        ...twoNeighbours(),
        tintLevels: [
          [BLUE, BLUE],
          [BLUE, BLUE],
        ],
      }
      const tile = paintImageTile(sameTint, { tier: 0, tx: 0, ty: 0 }) ?? new Uint8Array()
      const side = IMAGE_TIERS[0]?.tilePx ?? 0
      const [, , below] = pixelAt(tile, side, side * 0.5 - 1, side * 0.5)
      expect(below).toBeLessThanOrEqual(distanceStep(3.8))
    })

    it('gives each tier the level it shows and the one below, within the year', () => {
      expect([0, 1, 2, 3].map((tier) => tierLevels(tier, 3))).toEqual([
        { level: 0, next: 1 },
        { level: 1, next: 2 },
        { level: 2, next: 2 },
        { level: 2, next: 2 },
      ])
    })

    it('counts a tier’s tiles across and down, a partial tile counted', () => {
      expect(tierSize({ tileCells: 32, tilePx: 512 }, { segX: 1280, segY: 1163 })).toEqual({
        tilesX: 40,
        tilesY: 37,
      })
    })

    it('names a tile and the description under the year’s folder', () => {
      expect(imageTilesPath('/years', 1400)).toBe('/years/1400/tiles.json')
      expect(imageTilePath('/years', 1400, { tier: 3, tx: 12, ty: 7 })).toBe(
        '/years/1400/tiles/3/12-7.png'
      )
    })

    it('writes a distance as a step, nought on the edge, the last at the band', () => {
      expect([
        distanceStep(0),
        distanceStep(IMAGE_BAND_KM / 2),
        distanceStep(IMAGE_BAND_KM * 3),
      ]).toEqual([0, 32, IMAGE_DISTANCE_STEPS])
    })

    // Seen by the dev, 2026-12-14: clamped at 12 km, a sovereign's ground read as standing in its 20 km band, darkened
    // all over where its vassals' was not.
    it('tells a distance up to the widest band apart from the band’s end, the sovereigns’ included', () => {
      expect(distanceStep(SOVEREIGN_BAND_WIDTH_KM - 2)).toBeLessThan(IMAGE_DISTANCE_STEPS)
      expect(distanceStep(VASSAL_BAND_WIDTH_KM)).toBeLessThan(IMAGE_DISTANCE_STEPS)
      expect(distanceStep(SOVEREIGN_BAND_WIDTH_KM)).toBe(IMAGE_DISTANCE_STEPS)
    })

    // The dev, 2026-12-14: a browser that decodes the picture multiplies the colour by the alpha (Safari, measured):
    // the alpha carries nothing, full everywhere.
    it('leaves every pixel’s alpha full, the territory and its distances in the three colours', () => {
      const tile = paintImageTile(smallMap(), { tier: 0, tx: 0, ty: 0 })
      if (tile === null) throw new Error('test: nothing painted')
      const alphas = new Set(tile.filter((_, i) => i % 4 === 3))
      expect([...alphas]).toEqual([255])
    })
  })

  describe('managed errors', () => {
    it('refuses a description of another version', () => {
      expect(() => readImageTilesMeta({ version: IMAGE_TILES_VERSION + 1 }, 'tiles.json')).toThrow(
        /tiles.json: version/
      )
    })

    it('refuses a description whose tiles fall out of their tier', () => {
      const tier = { tileCells: 32, tilePx: 512, tilesX: 2, tilesY: 2, held: [4] }
      const broken = {
        version: IMAGE_TILES_VERSION,
        key: 'key',
        cellU: 1 / 64,
        cellV: 1 / 64,
        bandKm: IMAGE_BAND_KM,
        tiers: IMAGE_TIERS.map(() => tier),
      }
      expect(() => readImageTilesMeta(broken, 'tiles.json')).toThrow(/not within it/)
    })

    it('refuses a tier the pyramid does not have', () => {
      expect(() =>
        paintImageTile(twoNeighbours(), { tier: IMAGE_TIERS.length, tx: 0, ty: 0 })
      ).toThrow(/no image tier/)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a year of more territories than the tiles tell apart, naming the count', () => {
      const year = smallMap()
      const many = {
        ...year,
        regions: Array.from(
          { length: IMAGE_MAX_TERRITORIES + 1 },
          () => year.regions[0] ?? rect('A', [0, 0, 1, 1])
        ),
      }
      expect(() => paintImageTile(many, { tier: 0, tx: 0, ty: 0 })).toThrow('4096 territories')
    })

    it('refuses a description that is no object', () => {
      expect(() => readImageTilesMeta(null, 'tiles.json')).toThrow(/version/)
    })
  })

  describe('edge cases', () => {
    it('sees across a tile’s side: two tiles agree on the distance at their seam', () => {
      // Tier 3, 16 pixels a cell on a 512-cell map: the seam between tiles 1 and 2 at u = 0.125; the limit four pixels
      // east of it, both tints apart at every level.
      const px = 1 / 512 / 16
      const limit = 0.125 + 4 * px
      const year = {
        ...twoNeighbours(),
        regions: [rect('West', [0.05, 0.05, limit, 0.45]), rect('East', [limit, 0.05, 0.45, 0.45])],
        tintLevels: [[BLUE, GOLD]],
        groupLevels: [[0, 1]],
      }
      const side = IMAGE_TIERS[3]?.tilePx ?? 0
      const west = paintImageTile(year, { tier: 3, tx: 1, ty: 3 }) ?? new Uint8Array()
      const east = paintImageTile(year, { tier: 3, tx: 2, ty: 3 }) ?? new Uint8Array()
      const [, westLast] = pixelAt(west, side, side - 1, side / 2)
      const [, eastFirst] = pixelAt(east, side, 0, side / 2)
      // The west tile sees the limit beyond its side: without a margin it would read the band's full byte.
      expect(westLast).toBeLessThan(IMAGE_DISTANCE_STEPS)
      expect(westLast - eastFirst).toBeLessThanOrEqual(distanceStep(7.6 / 16) + 1)
      expect(westLast).toBeGreaterThan(eastFirst)
    })

    it('paints no tile where no territory is', () => {
      expect(paintImageTile(twoNeighbours(), { tier: 0, tx: 1, ty: 1 })).toBeNull()
    })

    it('fills a tile a territory covers whole, none of its points inside', () => {
      const year = {
        ...twoNeighbours(),
        regions: [rect('All', [-0.1, -0.1, 1.1, 1.1])],
        tintLevels: [[BLUE]],
      }
      const tile = paintImageTile(year, { tier: 3, tx: 5, ty: 5 }) ?? new Uint8Array()
      const side = IMAGE_TIERS[3]?.tilePx ?? 0
      expect(pixelAt(tile, side, side / 2, side / 2)[0]).toBe(1)
    })
  })
})

describe('groupLevelsOf', () => {
  /** Saxony and Bavaria under Germany, under the Empire; a tribe beside them. */
  const CHAINS: Record<string, string[]> = {
    saxony: ['empire', 'germany', 'saxony'],
    bavaria: ['empire', 'germany', 'bavaria'],
    tribe: ['tribe'],
  }
  const homage = {
    blockAt: (id: string, level: number): string => {
      const chain = CHAINS[id] ?? [id]
      return chain[Math.min(level, chain.length - 1)] ?? id
    },
  }
  const regions = [{ territoryId: 'saxony' }, { territoryId: 'bavaria' }, { territoryId: 'tribe' }]
  const ORANGE: RgbColor = { r: 200, g: 110, b: 60 }

  describe('happy path', () => {
    it('groups each territory by the suzerain whose colour it wears at each level, whatever the colours', () => {
      const tints = [ORANGE, ORANGE, BLUE]
      const groups = groupLevelsOf(regions, [tints, tints, tints], homage)
      expect(groups[0]?.[0]).toBe(groups[0]?.[1])
      expect(groups[1]?.[0]).toBe(groups[1]?.[1])
      expect(groups[2]?.[0]).not.toBe(groups[2]?.[1])
    })
  })

  describe('variants', () => {
    it('makes a territory with no tint at a level a block of its own', () => {
      const groups = groupLevelsOf(regions, [[ORANGE, ORANGE, null]], homage)
      expect(groups[0]).toEqual([0, 0, -4])
    })

    it('makes a territory with no id a block of its own', () => {
      const groups = groupLevelsOf([{}, { territoryId: 'saxony' }], [[ORANGE, ORANGE]], homage)
      expect(groups[0]).toEqual([-2, 0])
    })
  })

  // L3, L4, L5: N/A — a reading of the homage the settling already checked (`homageLevels`).
})
