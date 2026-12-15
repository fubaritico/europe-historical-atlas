import { describe, expect, it } from 'vitest'

import {
  COAST_FILE_MAGIC,
  COAST_FILE_VERSION,
  decodeCoast,
  encodeCoast,
  maskCoastGrid,
  traceMaskCoast,
} from './coastFile'
import { createMaskCoastlineSource } from './coastlineSource'
import { createLandMask } from './landMask'

import type { CoastlineSegment } from './coastlineSource'
import type { LandMask } from './landMask'

const BBOX = { west: 0, south: 0, east: 1, north: 1 }

/**
 * A mask with an island of land in a sea, its cells given by a function.
 * @param width - cells across
 * @param height - cells down
 * @param land - whether a cell is land
 * @returns the mask
 */
function maskOf(
  width: number,
  height: number,
  land: (col: number, row: number) => boolean
): LandMask {
  return createLandMask({ width, height, scale: 1, bbox: BBOX, source: 'test' }, land)
}

/** An island of four cells by three in a sea of eight by seven. */
const ISLAND = maskOf(8, 7, (col, row) => col >= 2 && col <= 5 && row >= 2 && row <= 4)

/**
 * The header's fields of a file.
 * @param bytes - the file
 * @returns its five integers
 */
function header(bytes: Uint8Array): number[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return [0, 4, 8, 12, 16].map((at) => view.getUint32(at, true))
}

const flat = (coast: readonly CoastlineSegment[]): number[] =>
  coast.flatMap(([a, b]) => [a.u, a.v, b.u, b.v])

/**
 * The widest gap between two coasts' coordinates, segment by segment — infinite when they differ in length.
 * @param one - a coast
 * @param other - another
 * @returns the gap
 */
function widestGap(one: readonly CoastlineSegment[], other: readonly CoastlineSegment[]): number {
  if (one.length !== other.length) return Infinity
  const theirs = flat(other)
  return Math.max(0, ...flat(one).map((value, i) => Math.abs(value - (theirs[i] ?? Infinity))))
}

describe('coastFile', () => {
  describe('happy path', () => {
    it('reads back the very coast the mask traces, segment by segment', () => {
      const traced = createMaskCoastlineSource(ISLAND).load()
      expect(traced.length).toBeGreaterThan(0)
      expect(widestGap(decodeCoast(traceMaskCoast(ISLAND)), traced)).toBeLessThan(1e-12)
    })

    it('writes its header: the magic, the version, the grid and the count', () => {
      const bytes = traceMaskCoast(ISLAND)
      const count = createMaskCoastlineSource(ISLAND).load().length
      expect(header(bytes)).toEqual([COAST_FILE_MAGIC, COAST_FILE_VERSION, 8, 7, count])
      expect(bytes.byteLength).toBe(20 + count * 8)
    })
  })

  describe('variants', () => {
    it('traces on the grid the mask coast source uses: its full width', () => {
      expect(maskCoastGrid(maskOf(10, 4, () => false))).toEqual({ width: 10, height: 4 })
    })

    it('writes an all-sea mask as an empty coast', () => {
      const read = decodeCoast(traceMaskCoast(maskOf(4, 4, () => false)))
      expect(read).toEqual([])
    })

    it('reads a file from a view into a larger buffer', () => {
      const bytes = traceMaskCoast(ISLAND)
      const larger = new Uint8Array(bytes.byteLength + 6)
      larger.set(bytes, 3)
      expect(decodeCoast(larger.subarray(3, 3 + bytes.byteLength))).toEqual(decodeCoast(bytes))
    })
  })

  describe('managed errors', () => {
    it('refuses a coast with a point off the half steps, rather than move it', () => {
      const segment: CoastlineSegment = [
        { u: 0.1, v: 0 },
        { u: 0, v: 0 },
      ]
      expect(() => encodeCoast([segment], { width: 4, height: 4 })).toThrow(/not on a half step/)
    })

    it('refuses a step too long for 16 bits, rather than wrap it', () => {
      const segment: CoastlineSegment = [
        { u: 1, v: 0 },
        { u: 1, v: 0 },
      ]
      expect(() => encodeCoast([segment], { width: 20_000, height: 4 })).toThrow(
        /a step of 39998 half steps does not fit in 16 bits/
      )
    })

    it('refuses bytes that are not a coast file', () => {
      expect(() => decodeCoast(new Uint8Array(24))).toThrow('not a coast file')
    })

    it('refuses a file of another version', () => {
      const bytes = traceMaskCoast(ISLAND)
      new DataView(bytes.buffer).setUint32(4, COAST_FILE_VERSION + 1, true)
      expect(() => decodeCoast(bytes)).toThrow(/version 2, 1 expected/)
    })

    it('refuses a file cut short', () => {
      const bytes = traceMaskCoast(ISLAND)
      expect(() => decodeCoast(bytes.subarray(0, bytes.byteLength - 2))).toThrow(/bytes for/)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses bytes shorter than a header', () => {
      expect(() => decodeCoast(new Uint8Array(3))).toThrow('shorter than its header')
    })
  })

  describe('edge cases', () => {
    it('keeps the coast along the far edges, at u = 1 and v = 1', () => {
      const corner = maskOf(5, 5, (col, row) => col >= 3 && row >= 3)
      const traced = createMaskCoastlineSource(corner).load()
      expect(traced.some(([a, b]) => a.u === 1 || b.u === 1 || a.v === 1 || b.v === 1)).toBe(true)
      expect(widestGap(decodeCoast(traceMaskCoast(corner)), traced)).toBeLessThan(1e-12)
    })
  })
})
