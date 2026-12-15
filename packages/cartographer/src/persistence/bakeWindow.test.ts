import { describe, expect, it, vi } from 'vitest'

import { createBakeWindow } from './bakeWindow'

// CARTO-648, the dev, 2026-12-05: the window « Générer la texture » runs in.

describe('createBakeWindow', () => {
  describe('happy path', () => {
    it('opens on a year, moves along the steps and closes', () => {
      const board = createBakeWindow()
      const heard = vi.fn()
      board.subscribe(heard)
      board.open('1200', () => undefined)
      expect(board.current()).toEqual({ phase: 'running', year: '1200', step: null })
      board.step('names')
      board.step('ready')
      expect(board.current()).toEqual({ phase: 'running', year: '1200', step: 'ready' })
      board.close()
      expect(board.current()).toBeNull()
      expect(heard).toHaveBeenCalledTimes(4)
    })
  })

  describe('variants', () => {
    it('« Annuler » stops the generation while it runs, and closes the window', () => {
      const board = createBakeWindow()
      const stop = vi.fn()
      board.open('1200', stop)
      board.cancel()
      expect([stop.mock.calls.length, board.current()]).toEqual([1, null])
    })

    it('keeps a failure open on its step until « Annuler », which then stops nothing', () => {
      const board = createBakeWindow()
      const stop = vi.fn()
      board.open('1300', stop)
      board.step('images')
      board.fail('a distance is broken')
      expect(board.current()).toEqual({
        phase: 'failed',
        year: '1300',
        step: 'images',
        reason: 'a distance is broken',
      })
      board.cancel()
      expect([stop.mock.calls.length, board.current()]).toEqual([0, null])
    })
  })

  describe('edge cases', () => {
    it('keeps the same state between two changes, as React reads it', () => {
      const board = createBakeWindow()
      board.open('1100', () => undefined)
      expect(board.current()).toBe(board.current())
    })

    it('ignores a step once failed, and a failure once closed', () => {
      const board = createBakeWindow()
      board.open('1100', () => undefined)
      board.fail('broken')
      board.step('ready')
      expect(board.current()).toMatchObject({ phase: 'failed', step: null })
      board.close()
      board.fail('late')
      expect(board.current()).toBeNull()
    })

    it('stops listening once unsubscribed', () => {
      const board = createBakeWindow()
      const heard = vi.fn()
      board.subscribe(heard)()
      board.open('1100', () => undefined)
      expect(heard).not.toHaveBeenCalled()
    })
  })
})
