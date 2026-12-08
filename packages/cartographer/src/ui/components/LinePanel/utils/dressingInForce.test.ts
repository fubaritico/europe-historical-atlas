import { describe, expect, it } from 'vitest'

import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { dressingInForce } from './dressingInForce'

import type { LineSelection } from './lineSelection'

// Review QUAL-004 of CARTO-665: the pair's dressing read whole — pattern, ink, weight — whichever order it names the two.

const SELECTION: LineSelection = {
  segments: [[1, 2]],
  neighbour: 'hre',
  hand: 'dotted',
  mixed: true,
  color: '#aa2200',
  weight: 2,
  opacity: null,
  closeUpOnly: null,
}

describe('dressingInForce', () => {
  describe('happy path', () => {
    it('reads the selection’s own dressing for a stretch', () => {
      expect(dressingInForce(sharedBorderDocument(), null, SELECTION)).toEqual({
        hand: 'dotted',
        mixed: true,
        color: '#aa2200',
        weight: 2,
        opacity: null,
        closeUpOnly: null,
      })
    })
  })

  describe('variants', () => {
    it('reads a pair’s pattern, ink and weight, named in the other order', () => {
      const doc = sharedBorderDocument()
      doc.pairs.push({
        between: ['hre', 'fr-couronne'],
        type: 'indefinite',
        hand: 'dashed',
        color: '#0022aa',
        weight: 1.5,
        source: null,
        note: null,
      })
      expect(dressingInForce(doc, ['fr-couronne', 'hre'], SELECTION)).toEqual({
        hand: 'dashed',
        mixed: false,
        color: '#0022aa',
        weight: 1.5,
        opacity: null,
        closeUpOnly: null,
      })
    })
  })

  // L3, L4: N/A — pure reading of a document the readers validated.

  describe('edge cases', () => {
    it('reads the rule’s — nothing — for a pair no override names', () => {
      expect(dressingInForce(sharedBorderDocument(), ['fr-couronne', 'hre'], SELECTION)).toEqual({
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
