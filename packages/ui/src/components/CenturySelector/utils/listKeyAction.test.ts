import { describe, expect, it } from 'vitest'

import { listKeyAction } from './listKeyAction'

describe('listKeyAction', () => {
  describe('happy path', () => {
    it('moves a row down on ‹↓› — two lines in two columns — and chooses on ‹enter›', () => {
      expect(listKeyAction('ArrowDown', 3, 19, 2)).toEqual({ kind: 'move', to: 5 })
      expect(listKeyAction('Enter', 3, 19, 2)).toEqual({ kind: 'choose' })
    })
  })

  describe('variants', () => {
    it('moves a line across on ‹←› ‹→›, from a row’s end to the next row’s start', () => {
      expect(listKeyAction('ArrowRight', 3, 19, 2)).toEqual({ kind: 'move', to: 4 })
      expect(listKeyAction('ArrowLeft', 4, 19, 2)).toEqual({ kind: 'move', to: 3 })
    })

    it('moves up a row on ‹↑›, to the ends on ‹home› and ‹end›, chooses on ‹space›', () => {
      expect(listKeyAction('ArrowUp', 3, 19, 2)).toEqual({ kind: 'move', to: 1 })
      expect(listKeyAction('Home', 3, 19, 2)).toEqual({ kind: 'move', to: 0 })
      expect(listKeyAction('End', 3, 19, 2)).toEqual({ kind: 'move', to: 18 })
      expect(listKeyAction(' ', 3, 19, 2)).toEqual({ kind: 'choose' })
    })

    it('closes with the focus back on ‹escape›, and lets it go on ‹tab›', () => {
      expect(listKeyAction('Escape', 3, 19, 2)).toEqual({ kind: 'close', refocus: true })
      expect(listKeyAction('Tab', 3, 19, 2)).toEqual({ kind: 'close', refocus: false })
    })
  })

  // L3, L4: N/A — every key has an answer, `null` included.

  describe('edge cases', () => {
    it('stays put where there is no row above or below — the XIXᵉ alone on its row, the IIᵉ on the first', () => {
      expect(listKeyAction('ArrowUp', 1, 19, 2)).toEqual({ kind: 'move', to: 1 })
      expect(listKeyAction('ArrowDown', 17, 19, 2)).toEqual({ kind: 'move', to: 17 })
      expect(listKeyAction('ArrowDown', 16, 19, 2)).toEqual({ kind: 'move', to: 18 })
    })

    it('stays on the first and the last line across', () => {
      expect(listKeyAction('ArrowLeft', 0, 19, 2)).toEqual({ kind: 'move', to: 0 })
      expect(listKeyAction('ArrowRight', 18, 19, 2)).toEqual({ kind: 'move', to: 18 })
    })

    it('leaves a key it does not answer to the page', () => {
      expect(listKeyAction('a', 3, 19, 2)).toBeNull()
    })
  })
})
