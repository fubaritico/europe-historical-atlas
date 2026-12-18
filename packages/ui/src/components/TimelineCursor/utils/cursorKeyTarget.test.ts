import { describe, expect, it } from 'vitest'

import { cursorKeyTarget } from './cursorKeyTarget'

const MAPS = [500, 1100, 1200, 1300, 1400]

describe('cursorKeyTarget', () => {
  describe('happy path', () => {
    it('goes to the map after with the right arrow', () => {
      expect(cursorKeyTarget('ArrowRight', 1100, MAPS)).toEqual({ kind: 'go', year: 1200 })
    })

    it('goes to the map before with the left arrow', () => {
      expect(cursorKeyTarget('ArrowLeft', 1100, MAPS)).toEqual({ kind: 'go', year: 500 })
    })
  })

  describe('variants', () => {
    it('reads the up and down arrows as after and before', () => {
      expect(cursorKeyTarget('ArrowUp', 1200, MAPS)).toEqual({ kind: 'go', year: 1300 })
      expect(cursorKeyTarget('ArrowDown', 1200, MAPS)).toEqual({ kind: 'go', year: 1100 })
    })

    it('goes to the first map with home and to the last with end', () => {
      expect(cursorKeyTarget('Home', 1200, MAPS)).toEqual({ kind: 'go', year: 500 })
      expect(cursorKeyTarget('End', 1200, MAPS)).toEqual({ kind: 'go', year: 1400 })
    })

    it('reads the maps in any order', () => {
      expect(cursorKeyTarget('ArrowLeft', 1300, [1400, 500, 1300, 1100])).toEqual({
        kind: 'go',
        year: 1100,
      })
    })
  })

  describe('managed errors', () => {
    it('leaves a key that is not the cursor’s to the map', () => {
      expect(cursorKeyTarget('+', 1100, MAPS)).toEqual({ kind: 'ignore' })
      expect(cursorKeyTarget('Tab', 1100, MAPS)).toEqual({ kind: 'ignore' })
    })

    it('keeps its key when there is no map that way', () => {
      expect(cursorKeyTarget('ArrowRight', 1400, MAPS)).toEqual({ kind: 'stay' })
      expect(cursorKeyTarget('ArrowLeft', 500, MAPS)).toEqual({ kind: 'stay' })
    })
  })

  describe('unmanaged errors', () => {
    it('stays when there is no map at all', () => {
      expect(cursorKeyTarget('Home', 1100, [])).toEqual({ kind: 'stay' })
    })
  })

  describe('edge cases', () => {
    it('stays on home when the first map is already named', () => {
      expect(cursorKeyTarget('Home', 500, MAPS)).toEqual({ kind: 'stay' })
    })

    it('goes from a year between two maps to the neighbours of that year', () => {
      expect(cursorKeyTarget('ArrowRight', 1150, MAPS)).toEqual({ kind: 'go', year: 1200 })
      expect(cursorKeyTarget('ArrowLeft', 1150, MAPS)).toEqual({ kind: 'go', year: 1100 })
    })
  })
})
