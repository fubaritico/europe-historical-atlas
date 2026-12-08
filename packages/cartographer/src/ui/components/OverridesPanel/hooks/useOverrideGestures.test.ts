import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { testStore } from '../../../../canvas/testGestureContext'
import { InEnglish } from '../../../testing/InEnglish'

import { useOverrideGestures } from './useOverrideGestures'

import type { OverrideRow } from '../utils/overrideRows'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

// France holds the ring 0 1 2 3, the Empire 1 4 5 2. Review QUAL-001 of CARTO-665: a row's gestures reach the document.

const STRETCH: OverrideRow = {
  kind: 'run',
  index: 0,
  hand: 'dotted',
  color: null,
  weight: null,
  opacity: null,
  closeUpOnly: null,
  label: '1 segment · A – B',
  between: 'A – B',
  shownColor: '#f3e7cd',
  segments: [[0, 1]],
  pair: null,
  orphaned: false,
}

const PAIR: OverrideRow = {
  ...STRETCH,
  kind: 'pair',
  segments: [],
  pair: ['fr-couronne', 'hre'],
}

/**
 * The gestures over a real store, the document dressed first.
 * @param dress - what to override before the store opens
 * @returns the store and the gestures
 */
function mount(dress: (document: YearDocument) => void) {
  const document = sharedBorderDocument()
  dress(document)
  const store = testStore(document)
  const { result } = renderHook(
    () => useOverrideGestures(store, store.getState().copiedLineStyle),
    {
      wrapper: InEnglish,
    }
  )
  return { store, gestures: result.current }
}

describe('useOverrideGestures', () => {
  describe('happy path', () => {
    it('lays a stretch row’s ink, its pattern kept, as one step named by the row’s place', () => {
      const { store, gestures } = mount((document) => {
        document.runs.push({ run: [0, 1], hand: 'dotted', source: null, note: null })
      })
      gestures.onInk(STRETCH, '#aa2200', 'Override 1')
      expect(store.getState().document.runs[0]).toMatchObject({ hand: 'dotted', color: '#aa2200' })
      expect(store.getState().rows.at(-1)).toMatchObject({
        kind: 'dress-run',
        label: 'colour #aa2200 Override 1',
      })
    })
  })

  describe('variants', () => {
    it('lays a pair row’s ink on the pair', () => {
      const { store, gestures } = mount((document) => {
        document.pairs.push({
          between: ['fr-couronne', 'hre'],
          type: 'indefinite',
          hand: 'dashed',
          source: null,
          note: null,
        })
      })
      gestures.onInk(PAIR, '#0022aa', 'Override 1')
      expect(store.getState().document.pairs[0]).toMatchObject({ hand: 'dashed', color: '#0022aa' })
      expect(store.getState().rows.at(-1)?.kind).toBe('dress-pair')
    })

    it('gives the ink back to the rule on automatic', () => {
      const { store, gestures } = mount((document) => {
        document.runs.push({
          run: [0, 1],
          hand: 'dotted',
          color: '#aa2200',
          source: null,
          note: null,
        })
      })
      gestures.onInk(STRETCH, null, 'Override 1')
      expect(store.getState().document.runs[0]?.color ?? null).toBeNull()
    })
  })

  // L3, L4: N/A — paste is greyed and says why while nothing is copied (`StyleClipboard`); the slice validates the rest.

  describe('edge cases', () => {
    it('keeps the row’s style on copy, changing nothing in the map', () => {
      const { store, gestures } = mount(() => undefined)
      const version = store.getState().version
      gestures.onCopy({
        ...STRETCH,
        color: '#aa2200',
        weight: 1.5,
        opacity: null,
        closeUpOnly: null,
      })
      expect(store.getState().copiedLineStyle).toEqual({
        hand: 'dotted',
        color: '#aa2200',
        weight: 1.5,
        opacity: null,
        closeUpOnly: null,
      })
      expect(store.getState().version).toBe(version)
    })
  })
})
