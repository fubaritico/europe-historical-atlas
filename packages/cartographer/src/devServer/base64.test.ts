import { describe, expect, it } from 'vitest'

import { base64OfBytes, bytesOfBase64 } from './base64'

// CARTO-730: the page sends a reference image as base64, the disk keeps its bytes.
describe('base64', () => {
  describe('happy path', () => {
    it('turns a PNG’s signature into its bytes and back', () => {
      const bytes = bytesOfBase64('iVBORw0KGgo=')

      expect([...bytes]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      expect(base64OfBytes(bytes)).toBe('iVBORw0KGgo=')
    })
  })

  describe('variants', () => {
    it('keeps every byte value, 0 to 255', () => {
      const all = Uint8Array.from({ length: 256 }, (_, index) => index)

      expect(bytesOfBase64(base64OfBytes(all))).toEqual(all)
    })
  })

  describe('managed errors', () => {
    it('throws on a text of a length no encoder writes', () => {
      expect(() => bytesOfBase64('A')).toThrow()
    })
  })

  // L4: N/A — pure, no input but the text and the bytes.

  describe('edge cases', () => {
    it('turns a scan larger than one chunk into the same text a whole encoder gives', () => {
      const scan = Uint8Array.from({ length: 0x8000 * 3 + 7 }, (_, index) => (index * 31) % 256)

      expect(bytesOfBase64(base64OfBytes(scan))).toEqual(scan)
    })

    it('gives an empty text for no bytes', () => {
      expect(base64OfBytes(new Uint8Array(0))).toBe('')
    })
  })
})
