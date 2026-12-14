// @vitest-environment node
import { inflateSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import { pngParts, pngRgba, unfilterRgba } from '../src/scene/political/imageTiles/pngRgba'

import { encodePng } from './png'

/**
 * Read a PNG back as the page does, the inflate Node's own.
 * @param file - the file
 * @returns its pixels
 */
function readBack(file: Uint8Array): Uint8Array {
  const { width, height, data } = pngParts(file, 'test')
  return unfilterRgba(inflateSync(data), width, height, 'test')
}

const chunk = (body: Uint8Array): Uint8Array => {
  const out = new Uint8Array(12 + body.length)
  new DataView(out.buffer).setUint32(0, body.length)
  out.set([73, 68, 65, 84], 4)
  out.set(body, 8)
  return out
}

describe('png', () => {
  describe('happy path', () => {
    it('reads back every byte written, a nought alpha keeping its colour', () => {
      // A polity's index in red and green, an edge's distance of nought in alpha: what a canvas would wipe out.
      const pixels = new Uint8Array([7, 1, 200, 0, 9, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0, 0])
      expect(readBack(encodePng(pixels, 2, 2))).toEqual(pixels)
    })
  })

  describe('variants', () => {
    it('reads a file whole as the page does, inflated by the browser’s own decompression', async () => {
      const pixels = new Uint8Array([7, 1, 200, 0, 9, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0, 0])
      await expect(pngRgba(encodePng(pixels, 2, 2), 'tile')).resolves.toEqual({
        width: 2,
        height: 2,
        pixels,
      })
    })

    it('joins the rows a file splits over several chunks', () => {
      const pixels = Uint8Array.from({ length: 4 * 4 * 4 }, (_, i) => (i * 11) & 255)
      const file = encodePng(pixels, 4, 4)
      // The one IDAT cut in two, each a chunk of its own: the 33-byte header (signature and IHDR) kept, the end kept.
      const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
      const length = view.getUint32(33)
      const data = file.subarray(41, 41 + length)
      const half = Math.floor(length / 2)
      const split = new Uint8Array([
        ...file.subarray(0, 33),
        ...chunk(data.subarray(0, half)),
        ...chunk(data.subarray(half)),
        ...file.subarray(45 + length),
      ])
      expect(readBack(split)).toEqual(pixels)
    })

    it('reads back rows that differ from the row above', () => {
      const pixels = Uint8Array.from({ length: 3 * 4 * 4 }, (_, i) => (i * 37) & 255)
      expect(readBack(encodePng(pixels, 3, 4))).toEqual(pixels)
    })
  })

  describe('managed errors', () => {
    it('refuses pixels that are not the size given', () => {
      expect(() => encodePng(new Uint8Array(15), 2, 2)).toThrow(/takes 16 bytes, not 15/)
    })

    it('refuses a PNG that is not 8-bit RGBA', () => {
      const file = encodePng(new Uint8Array(16), 2, 2)
      // The IHDR's colour type, byte 25 of the file: 2 is RGB, no alpha.
      file[25] = 2
      expect(() => pngParts(file, 'tile')).toThrow(/tile: not 8-bit RGBA/)
    })

    it('refuses a file that is not a PNG', () => {
      expect(() => pngParts(new Uint8Array([1, 2, 3]), 'tile')).toThrow(/tile: not a PNG/)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses rows that do not inflate to the picture’s size', () => {
      expect(() => unfilterRgba(new Uint8Array(5), 2, 2, 'tile')).toThrow(/tile: 5 bytes of rows/)
    })
  })

  describe('edge cases', () => {
    it('reads a row filtered by each of the five filters', () => {
      // One pixel a row, so a filter's left and above-left are nought: each filter reads its own prediction.
      const rows = [0, 1, 2, 3, 4].flatMap((filter) => [filter, 10, 20, 30, 40])
      const out = unfilterRgba(new Uint8Array(rows), 1, 5, 'tile')
      expect(Array.from(out.subarray(0, 4))).toEqual([10, 20, 30, 40])
      // Filter 2 adds the row above: 10 + 10.
      expect(Array.from(out.subarray(8, 12))).toEqual([20, 40, 60, 80])
    })

    it('refuses a row naming no filter', () => {
      expect(() => unfilterRgba(new Uint8Array([5, 0, 0, 0, 0]), 1, 1, 'tile')).toThrow(/filter 5/)
    })
  })
})
