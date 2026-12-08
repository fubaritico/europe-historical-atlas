import { describe, expect, it } from 'vitest'

import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { lineDressing } from './overrideDressing'

// France holds the ring 0 1 2 3, the Empire 1 4 5 2: the segment 1–2 is their shared limit.

const STRETCH = { segments: [[0, 1]] as [number, number][], pair: null, between: '', label: '' }

describe('lineDressing', () => {
  describe('happy path', () => {
    it('reads the dressing that covers a stretch', () => {
      const doc = sharedBorderDocument()
      doc.runs.push({
        run: [0, 1],
        hand: 'dotted',
        color: '#aa2200',
        weight: 2,
        source: null,
        note: null,
      })
      expect(lineDressing(doc, STRETCH)).toEqual({
        hand: 'dotted',
        mixed: false,
        color: '#aa2200',
        weight: 2,
        opacity: null,
        closeUpOnly: null,
      })
    })
  })

  describe('variants', () => {
    it('reads a pair’s override, whichever order it names the two', () => {
      const doc = sharedBorderDocument()
      doc.pairs.push({
        between: ['hre', 'fr-couronne'],
        type: 'indefinite',
        hand: 'dashed',
        weight: 1.5,
        source: null,
        note: null,
      })
      const pair = { segments: [], pair: ['fr-couronne', 'hre'] as const, between: '', label: '' }
      expect(lineDressing(doc, pair)).toEqual({
        hand: 'dashed',
        mixed: false,
        color: null,
        weight: 1.5,
        opacity: null,
        closeUpOnly: null,
      })
    })

    it('says a stretch whose segments carry different patterns is mixed', () => {
      const doc = sharedBorderDocument()
      doc.runs.push(
        { run: [0, 1], hand: 'dotted', source: null, note: null },
        { run: [1, 2], hand: 'double', source: null, note: null }
      )
      const both = {
        ...STRETCH,
        segments: [
          [0, 1],
          [1, 2],
        ] as [number, number][],
      }
      expect(lineDressing(doc, both)).toMatchObject({ hand: null, mixed: true })
    })
  })

  // L3, L4: N/A — pure reading of a document the readers validated.

  describe('edge cases', () => {
    it('reads the rule’s — nothing — once the override is gone', () => {
      expect(lineDressing(sharedBorderDocument(), STRETCH)).toEqual({
        hand: null,
        mixed: false,
        color: null,
        weight: null,
        opacity: null,
        closeUpOnly: null,
      })
    })
  })
})
