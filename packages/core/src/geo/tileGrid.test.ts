import { describe, expect, it } from 'vitest'

import { tileCells, tileCount, tileGrid, tileOfCell, tilesInBox } from './tileGrid'

describe('tileGrid', () => {
  describe('happy path', () => {
    it('lays tiles of a given size over the cells', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tiles).toEqual({ segX: 128, segY: 64, size: 32, cols: 4, rows: 2 })
      expect(tileCount(tiles)).toBe(8)
    })

    it('names the tile of a cell row by row from the north-west', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tileOfCell(tiles, 0, 0)).toBe(0)
      expect(tileOfCell(tiles, 127, 0)).toBe(3)
      expect(tileOfCell(tiles, 40, 33)).toBe(5)
    })

    it('gives the block of cells of a tile', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tileCells(tiles, 5)).toEqual({ x0: 32, y0: 32, x1: 64, y1: 64 })
    })

    it('gives the tiles a box touches', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tilesInBox(tiles, { west: 40, north: 10, east: 70, south: 40 })).toEqual([1, 2, 5, 6])
    })
  })

  describe('variants', () => {
    it('adds a narrower column and row when the grid is not a multiple of the size', () => {
      const tiles = tileGrid({ segX: 1280, segY: 1163 }, 64)

      expect(tiles.cols).toBe(20)
      expect(tiles.rows).toBe(19)
      expect(tileCells(tiles, tileCount(tiles) - 1)).toEqual({
        x0: 1216,
        y0: 1152,
        x1: 1280,
        y1: 1163,
      })
    })

    it('puts every cell in exactly one tile, the tile whose block holds it', () => {
      const tiles = tileGrid({ segX: 10, segY: 7 }, 4)
      const seen = new Map<number, number>()

      for (let tile = 0; tile < tileCount(tiles); tile++) {
        const { x0, y0, x1, y1 } = tileCells(tiles, tile)
        for (let iy = y0; iy < y1; iy++)
          for (let ix = x0; ix < x1; ix++) {
            expect(tileOfCell(tiles, ix, iy)).toBe(tile)
            seen.set(iy * 10 + ix, (seen.get(iy * 10 + ix) ?? 0) + 1)
          }
      }

      expect(seen.size).toBe(70)
      expect([...seen.values()].every((times) => times === 1)).toBe(true)
    })

    it('reads a box whose corners are given in either order', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tilesInBox(tiles, { west: 70, north: 40, east: 40, south: 10 })).toEqual([1, 2, 5, 6])
    })

    it('makes one tile of a grid smaller than the size', () => {
      const tiles = tileGrid({ segX: 5, segY: 3 }, 64)

      expect(tileCount(tiles)).toBe(1)
      expect(tileCells(tiles, 0)).toEqual({ x0: 0, y0: 0, x1: 5, y1: 3 })
    })
  })

  describe('managed errors', () => {
    it('refuses a size that is not a whole number above zero', () => {
      expect(() => tileGrid({ segX: 128, segY: 64 }, 0)).toThrow(RangeError)
      expect(() => tileGrid({ segX: 128, segY: 64 }, 2.5)).toThrow(RangeError)
      expect(() => tileGrid({ segX: 128, segY: 64 }, Number.NaN)).toThrow(RangeError)
    })

    it('refuses a subdivision that is not a whole number above zero', () => {
      expect(() => tileGrid({ segX: 0, segY: 64 }, 32)).toThrow(RangeError)
      expect(() => tileGrid({ segX: 128, segY: 63.5 }, 32)).toThrow(RangeError)
    })

    it('refuses a cell outside the grid', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(() => tileOfCell(tiles, 128, 0)).toThrow(RangeError)
      expect(() => tileOfCell(tiles, 0, -1)).toThrow(RangeError)
      expect(() => tileOfCell(tiles, 1.5, 0)).toThrow(RangeError)
    })

    it('refuses an index that names no tile', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(() => tileCells(tiles, 8)).toThrow(RangeError)
      expect(() => tileCells(tiles, -1)).toThrow(RangeError)
    })
  })

  describe('unmanaged errors', () => {
    // Pure arithmetic, no asynchronous operation and no collaborator: what is unexpected is a broken number.
    it('gives no tile for a box holding a NaN', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tilesInBox(tiles, { west: Number.NaN, north: 0, east: 10, south: 10 })).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('gives no tile for a box wholly outside the map', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tilesInBox(tiles, { west: 200, north: 0, east: 300, south: 10 })).toEqual([])
      expect(tilesInBox(tiles, { west: -50, north: -50, east: -1, south: -1 })).toEqual([])
    })

    it('keeps only the part of a box inside the map', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tilesInBox(tiles, { west: -500, north: -500, east: 500, south: 500 })).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7,
      ])
    })

    it('does not count a tile the box only meets along its border line', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tilesInBox(tiles, { west: 32, north: 0, east: 64, south: 32 })).toEqual([1])
    })

    it('gives no tile for a box of no area', () => {
      const tiles = tileGrid({ segX: 128, segY: 64 }, 32)

      expect(tilesInBox(tiles, { west: 40, north: 10, east: 40, south: 30 })).toEqual([])
    })
  })
})
