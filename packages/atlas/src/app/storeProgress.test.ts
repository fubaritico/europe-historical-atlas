import { describe, expect, it } from 'vitest'

import { createAtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

import { storeProgress } from './storeProgress'

describe('storeProgress', () => {
  describe('happy path', () => {
    it('writes a map’s steps and its progress into the store, and clears them at the end', () => {
      const store = createAtlasStore()
      const progress = storeProgress(store)
      progress.begin('Tracé des territoires…')
      progress.report(0.426, 'Tracé des frontières…')
      expect(store.getState().loading).toEqual({ label: 'Tracé des frontières…', percent: 43 })
      progress.end()
      expect(store.getState().loading).toBeNull()
    })
  })

  // L2: N/A — one way to report.

  describe('managed errors', () => {
    it('writes a fraction out of range or not a number as a percentage the bar can show', () => {
      const store = createAtlasStore()
      const progress = storeProgress(store)
      progress.begin('Tracé…')
      progress.report(1.4)
      expect(store.getState().loading?.percent).toBe(100)
      progress.report(Number.NaN)
      expect(store.getState().loading?.percent).toBe(0)
    })
  })

  // L4: N/A — nothing it calls can fail.

  describe('edge cases', () => {
    it('writes nothing for a report before the map began', () => {
      const store = createAtlasStore()
      storeProgress(store).report(0.5)
      expect(store.getState().loading).toBeNull()
    })
  })
})
