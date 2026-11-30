import { describe, expect, it } from 'vitest'

import { DEFAULT_MAP_STILL, MAP_STILLS, isMapStill, mapStillBackground } from './mapStills'

describe('isMapStill', () => {
  describe('happy path', () => {
    it('accepts the still a story opens on', () => {
      expect(isMapStill(DEFAULT_MAP_STILL)).toBe(true)
    })
  })

  describe('variants', () => {
    it.each(Object.keys(MAP_STILLS))('accepts the still offered in the toolbar « %s »', (still) => {
      expect(isMapStill(still)).toBe(true)
    })
  })

  // L3: N/A — a still not offered is refused here and said by the decorator of `.storybook/preview.tsx`, judged by eye.

  describe('unmanaged errors', () => {
    it.each([undefined, null, 42, { still: 'map-1100' }])(
      'refuses a value that is no name, %o',
      (value) => {
        expect(isMapStill(value)).toBe(false)
      }
    )
  })

  describe('edge cases', () => {
    it.each(['', 'map-1300', 'MAP-1100'])('refuses a name no still carries « %s »', (name) => {
      expect(isMapStill(name)).toBe(false)
    })

    it('refuses a name every object inherits, toString', () => {
      expect(isMapStill('toString')).toBe(false)
    })
  })
})

describe('mapStillBackground', () => {
  describe('happy path', () => {
    it('lays the still from the static folder, over the parchment, covering the window', () => {
      expect(mapStillBackground('map-1200-hre-zoom-2')).toBe(
        'center / cover no-repeat url("./map-1200-hre-zoom-2.jpg"), #efe6d2'
      )
    })
  })

  describe('variants', () => {
    it('lays the parchment alone, no picture, for the bare parchment', () => {
      expect(mapStillBackground('none')).toBe('#efe6d2')
    })
  })

  // L3, L4: N/A — its argument is typed to the stills, and the toolbar's value is checked by `isMapStill` before it.
  // L5: N/A — a name is either a still or the bare parchment.
})
