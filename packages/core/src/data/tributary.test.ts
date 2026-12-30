import { describe, expect, it } from 'vitest'

import { TRIBUTARY_STATUS, isTributary, partedByTribute } from './tributary'

/** The two that pay tribute to the Franks. */
const pays = (id: string): boolean => id === 'sorbs' || id === 'avars'

describe('isTributary', () => {
  describe('happy path', () => {
    it('reads a territory that pays tribute to a suzerain', () => {
      expect(isTributary({ status: TRIBUTARY_STATUS, suzerain: 'franks' })).toBe(true)
    })
  })

  describe('variants', () => {
    it('reads a vassal of any other status as no tributary', () => {
      expect(isTributary({ status: null, suzerain: 'franks' })).toBe(false)
      expect(isTributary({ status: 'country', suzerain: 'franks' })).toBe(false)
    })
  })

  // L3, L4: N/A — a question on two fields, nothing to refuse or fail.

  describe('edge cases', () => {
    it('reads a tributary of nobody as none', () => {
      expect(isTributary({ status: TRIBUTARY_STATUS, suzerain: null })).toBe(false)
      expect(isTributary({})).toBe(false)
    })
  })
})

describe('partedByTribute', () => {
  it('parts a tributary from the realm it pays and from what hangs in it, either way round', () => {
    expect(partedByTribute(['franks', 'sorbs'], ['franks'], pays)).toBe(true)
    expect(partedByTribute(['franks', 'saxony'], ['franks', 'sorbs'], pays)).toBe(true)
  })

  it('does not part two tributaries, nor one from its own vassal', () => {
    expect(partedByTribute(['franks', 'sorbs'], ['franks', 'avars'], pays)).toBe(false)
    expect(partedByTribute(['franks', 'avars'], ['franks', 'avars', 'pannonia'], pays)).toBe(false)
  })
})
