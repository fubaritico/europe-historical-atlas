import { describe, expect, it, vi } from 'vitest'

import { RELATION_HANDS, VASSAL_HAND_WEIGHT, casingFor, handFor, strokeWeight } from './borderHands'

describe('handFor', () => {
  describe('happy path', () => {
    it('draws a border between two sovereigns solid and cased', () => {
      expect(handFor({ relation: 'sovereign', hand: null })).toEqual({
        pattern: 'solid',
        cased: true,
        weight: 1,
        color: null,
        opacity: null,
        scale: null,
      })
    })
  })

  describe('variants', () => {
    // The dev, 2026-10-15: a vassal's limit is dotted against its lord AND against a vassal of the same lord.
    it('draws a vassal’s limit dotted, a co-vassal’s in the same stroke, unclaimed ground uncased', () => {
      expect(handFor({ relation: 'vassal', hand: null }).pattern).toBe('dotted')
      expect(handFor({ relation: 'co-vassal', hand: null })).toEqual(
        handFor({ relation: 'vassal', hand: null })
      )
      expect(handFor({ relation: 'unclaimed', hand: null }).cased).toBe(false)
    })

    // ATLAS-398, the dev, 2026-11-09: the vassals' dotted border "a bit thicker" — half again a sovereign's.
    it('draws a vassal’s and a co-vassal’s limit half again as heavy as a sovereign’s', () => {
      expect(VASSAL_HAND_WEIGHT).toBe(1.5)
      expect(handFor({ relation: 'vassal', hand: null }).weight).toBe(
        handFor({ relation: 'sovereign', hand: null }).weight * VASSAL_HAND_WEIGHT
      )
      expect(handFor({ relation: 'co-vassal', hand: null }).weight).toBe(VASSAL_HAND_WEIGHT)
    })

    it('draws nothing on a coast — the coastline is drawn already', () => {
      expect(handFor({ relation: 'coastline', hand: null }).pattern).toBe('none')
    })

    it('lets an authored hand beat the relation’s pattern, keeping its casing and weight', () => {
      expect(handFor({ relation: 'co-vassal', hand: 'double' })).toEqual({
        ...RELATION_HANDS['co-vassal'],
        pattern: 'double',
      })
    })
  })

  describe('the author’s ink and weight (CARTO-665)', () => {
    it('inks the stroke and gives it the author’s weight in place of the relation’s, whatever the pattern', () => {
      const hand = handFor({
        relation: 'vassal',
        hand: null,
        ink: { color: '#aa2200', weight: 2, opacity: null, closeUpOnly: null },
      })
      expect(hand).toEqual({
        pattern: 'dotted',
        cased: true,
        weight: 1.5,
        color: '#aa2200',
        scale: 1.5,
        opacity: null,
      })
    })

    // The dev, 2026-12-09: the steps drawn 3, 4, 5 and 6 wide, a sovereigns' border being 4; a hand-written one as is.
    it('draws the four steps at 3, 4, 5 and 6 of a sovereigns’ 4, and a weight no button offers as it is', () => {
      expect([0.5, 1, 1.5, 2].map((step) => strokeWeight(step) * 4)).toEqual([3, 4, 5, 6])
      expect(strokeWeight(1.1)).toBe(1.1)
      const thin = handFor({
        relation: 'co-vassal',
        hand: null,
        ink: { color: null, weight: 0.5, opacity: null, closeUpOnly: null },
      })
      expect([thin.weight, thin.scale]).toEqual([0.75, 0.75])
    })

    it('keeps the rule’s weight and the palette where the author set neither', () => {
      expect(
        handFor({
          relation: 'sovereign',
          hand: 'dashed',
          ink: { color: null, weight: null, opacity: null, closeUpOnly: null },
        })
      ).toEqual({
        ...RELATION_HANDS.sovereign,
        pattern: 'dashed',
      })
    })

    it('cases a light ink in dark brown and a dark ink in cream', () => {
      expect(casingFor('#f5e6a0')).toBe('#5c3a2e')
      expect(casingFor('#1a2b8c')).toBe('#f3e7cd')
    })
  })

  describe('managed errors', () => {
    it('draws an unknown authored hand by the relation’s rule, and says so', () => {
      const warn = vi.fn()
      expect(handFor({ relation: 'sovereign', hand: 'zigzag' }, warn)).toEqual(
        RELATION_HANDS.sovereign
      )
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('zigzag'))
    })
  })

  // L4: N/A — a table lookup; the relation is a closed union the derivation produces.

  describe('edge cases', () => {
    it('honours an authored "none": the author may hide a line', () => {
      expect(handFor({ relation: 'sovereign', hand: 'none' }).pattern).toBe('none')
    })
  })
})
