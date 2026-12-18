import { describe, expect, it } from 'vitest'

import { ordinalParts } from './ordinalParts'

describe('ordinalParts', () => {
  describe('happy path', () => {
    // « XIIIᵉ siècle »: the ordinal's « ᵉ » becomes a raised plain « e » between the numeral and the word.
    it('raises the ordinal of a century', () => {
      expect(ordinalParts('XIIIᵉ siècle')).toEqual([
        { text: 'XIII', raised: false },
        { text: 'e', raised: true },
        { text: ' siècle', raised: false },
      ])
    })
  })

  describe('variants', () => {
    // « Iᵉʳ siècle »: the two raised letters are one run, « er ».
    it('keeps the two letters of « ᵉʳ » together', () => {
      expect(ordinalParts('Iᵉʳ siècle')).toEqual([
        { text: 'I', raised: false },
        { text: 'er', raised: true },
        { text: ' siècle', raised: false },
      ])
    })

    // The short name « XIᵉ » ends on its raised letter.
    it('reads a short name that ends on its ordinal', () => {
      expect(ordinalParts('XIᵉ')).toEqual([
        { text: 'XI', raised: false },
        { text: 'e', raised: true },
      ])
    })
  })

  // L3 managed errors: N/A — a pure cut of a string; no input it refuses.
  // L4 unmanaged errors: N/A — no collaborator, nothing that can throw.

  describe('edge cases', () => {
    // English has no raised letter: « 11th century » is one plain run.
    it('leaves a name with no raised letter whole', () => {
      expect(ordinalParts('11th century')).toEqual([{ text: '11th century', raised: false }])
    })

    // An empty name gives no run.
    it('gives nothing for an empty name', () => {
      expect(ordinalParts('')).toEqual([])
    })
  })
})
