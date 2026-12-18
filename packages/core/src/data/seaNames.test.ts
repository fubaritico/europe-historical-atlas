import { describe, expect, it } from 'vitest'

import { SEA_NAMES, SEA_NAME_OPACITY, seaArcAt, seaNameText, seasInFrame } from './seaNames'

/** The map's frame (`years/index.json`), cut on 2026-12-17. */
const FRAME = {
  west: -30.498046875,
  south: 17.357124709082697,
  east: 58.640625,
  north: 69.6200951673039,
}

describe('seaNames', () => {
  describe('happy path', () => {
    it('names the dev’s eight seas, once each', () => {
      expect(SEA_NAMES.map((sea) => sea.id)).toEqual([
        'atlantic',
        'north-sea',
        'baltic',
        'mediterranean',
        'black-sea',
        'caspian',
        'red-sea',
        'indian',
      ])
    })
  })

  describe('variants', () => {
    it('writes a name in capitals, in English for an English reader', () => {
      expect(SEA_NAMES.map((sea) => seaNameText(sea, 'en'))[0]).toBe('ATLANTIC OCEAN')
    })

    it('writes a name in capitals, accents kept, in French for a French reader', () => {
      expect(SEA_NAMES.map((sea) => seaNameText(sea, 'fr'))[0]).toBe('OCÉAN ATLANTIQUE')
    })
  })

  // The dev, 2026-12-17: the names follow the frame cut from the relief.
  describe('seasInFrame', () => {
    it('keeps the seas whose arc lies in the frame and sets aside the one that leaves it', () => {
      const { kept, outside } = seasInFrame(SEA_NAMES, FRAME)
      expect([kept.length, outside.map((sea) => sea.id)]).toEqual([7, ['indian']])
    })

    // The plausible naive check reads the two ends only: an arc bent out of the frame between them passes.
    it('sets aside an arc whose ends are inside and whose bend takes it out', () => {
      const sea = SEA_NAMES[0]
      if (sea === undefined) throw new Error('no sea')
      const bent = {
        ...sea,
        from: { lon: 0, lat: 40 },
        bend: { lon: 0, lat: 110 },
        to: { lon: 10, lat: 40 },
      }
      expect(seasInFrame([bent], FRAME).outside).toEqual([bent])
    })
  })

  // L3–L4: N/A — constant data, no input.

  describe('edge cases', () => {
    it('lays every arc but the Arabian Sea’s inside the map’s frame, from its start to its end', () => {
      for (const sea of SEA_NAMES.filter((one) => one.id !== 'indian'))
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const at = seaArcAt(sea, t)
          expect(at.lon, sea.id).toBeGreaterThan(FRAME.west)
          expect(at.lon, sea.id).toBeLessThan(FRAME.east)
          expect(at.lat, sea.id).toBeGreaterThan(FRAME.south)
          expect(at.lat, sea.id).toBeLessThan(FRAME.north)
        }
    })

    it('starts an arc on its start and ends it on its end', () => {
      const sea = SEA_NAMES[0]
      if (sea === undefined) throw new Error('no sea')
      expect([seaArcAt(sea, 0), seaArcAt(sea, 1)]).toEqual([sea.from, sea.to])
    })

    it('keeps the names see-through, as the dev asked: 30 to 40 %, then a little less', () => {
      expect(SEA_NAME_OPACITY).toBeGreaterThanOrEqual(0.25)
      expect(SEA_NAME_OPACITY).toBeLessThanOrEqual(0.4)
    })
  })
})
