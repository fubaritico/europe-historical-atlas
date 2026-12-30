import { afterEach, describe, expect, it, vi } from 'vitest'

import { formColour, pickedColour, recolouring, toFileColour } from './territoryColourValue'

import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

const FRANCE: YearTerritory = {
  id: 'fr',
  name: 'Royaume de France',
  rank: 'kingdom',
  status: null,
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour: '#c0392b',
  wikidata: null,
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('territory colour values', () => {
  describe('happy path', () => {
    it('reads a file colour into the picker and writes it back unchanged', () => {
      const picked = pickedColour(FRANCE)
      expect(picked).not.toBeNull()
      expect(toFileColour(picked)).toBe('#c0392b')
    })
  })

  describe('variants', () => {
    it('names the step with the label it is handed, and replaces only its colour', () => {
      const change = recolouring(FRANCE, null, 'colour Royaume de France')
      expect(change?.step).toEqual({ kind: 'colour-territory', label: 'colour Royaume de France' })
      expect(change?.territory).toEqual({ ...FRANCE, colour: null })
    })

    it('reads "automatic" as null, and writes null back', () => {
      expect(pickedColour({ ...FRANCE, colour: null })).toBeNull()
      expect(toFileColour(null)).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('opens a colour that is no hex as automatic, and says so', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(pickedColour({ ...FRANCE, colour: 'crimson' })).toBeNull()
      expect(error).toHaveBeenCalledOnce()
    })
  })

  // L4: N/A — pure conversions; the behaviors package's own functions are tested upstream.

  // CARTO-445: a territory with no colour is a state of the file, not a defect — the picker cannot show it yet.
  describe('an uncoloured territory', () => {
    const CHOLA: YearTerritory = { ...FRANCE, id: 'chola', colour: 'none' }

    it('opens as automatic, and says nothing', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect([pickedColour(CHOLA), error.mock.calls]).toEqual([null, []])
    })

    it('asks nothing of the document when « automatic » is pressed on it', () => {
      expect(recolouring(CHOLA, null, 'colour chola')).toBeNull()
    })

    it('takes the colour picked over it', () => {
      const picked = pickedColour(FRANCE)
      expect(recolouring(CHOLA, picked, 'colour chola')?.territory.colour).toBe('#c0392b')
    })
  })

  // CARTO-484: the form's field holds the three states — a colour, automatic, no colour.
  describe('the form’s colour', () => {
    const CHOLA: YearTerritory = { ...FRANCE, id: 'chola', colour: 'none' }

    it('opens « no colour » for a territory with no colour', () => {
      expect(formColour(CHOLA)).toBe('none')
    })

    it('opens "automatic" for a territory the palette colours', () => {
      expect(formColour({ ...FRANCE, colour: null })).toBeNull()
    })

    it('opens the colour of a territory that has its own, as the swatch does', () => {
      expect(formColour(FRANCE)).toEqual(pickedColour(FRANCE))
    })

    it('writes « no colour » to the file as `none`', () => {
      expect(toFileColour('none')).toBe('none')
    })
  })

  describe('edge cases', () => {
    it('asks nothing of the document when the gesture ends on the colour it began with', () => {
      expect(recolouring(FRANCE, pickedColour(FRANCE), 'colour')).toBeNull()
      expect(recolouring({ ...FRANCE, colour: null }, null, 'colour')).toBeNull()
    })

    it('leaves the territory it was handed untouched', () => {
      const before = { ...FRANCE }
      recolouring(FRANCE, null, 'colour Royaume de France')
      expect(FRANCE).toEqual(before)
    })

    it('writes six digits even when the picker held a translucent colour', () => {
      expect(toFileColour({ h: 0, s: 100, v: 100, a: 0.5 })).toMatch(/^#[0-9a-f]{6}$/)
    })
  })
})
