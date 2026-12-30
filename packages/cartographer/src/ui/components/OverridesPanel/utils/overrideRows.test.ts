import { describe, expect, it } from 'vitest'

import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'
import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { BORDER_MESSAGES } from '../../../i18n/border'

import { overrideRows } from './overrideRows'

const EN = createTranslator(BORDER_MESSAGES, 'en')

// France holds the ring 0 1 2 3, the Empire 1 4 5 2: the segment 1–2 is their shared limit.

describe('overrideRows', () => {
  describe('happy path', () => {
    it('lists a dressed stretch with its hand, its length and whom it separates', () => {
      const doc = sharedBorderDocument()
      doc.runs.push({ run: [1, 2], hand: 'dotted', source: null, note: null })
      expect(overrideRows(doc, EN)).toEqual([
        {
          kind: 'run',
          index: 0,
          hand: 'dotted',
          color: null,
          weight: null,
          opacity: null,
          closeUpOnly: null,
          label: '1 segment · Reaume de France – Sacrum Imperium',
          between: 'Reaume de France – Sacrum Imperium',
          shownColor: '#f3e7cd',
          segments: [[1, 2]],
          pair: null,
          orphaned: false,
        },
      ])
    })

    it('carries the ink and the weight a stretch sets (CARTO-665)', () => {
      const doc = sharedBorderDocument()
      doc.runs.push({
        run: [1, 2],
        hand: null,
        color: '#aa2200',
        weight: 2,
        source: null,
        note: null,
      })
      expect(overrideRows(doc, EN)[0]).toMatchObject({
        hand: null,
        color: '#aa2200',
        weight: 2,
        opacity: null,
        closeUpOnly: null,
      })
    })
  })

  describe('variants', () => {
    it('lists a dressed pair as the whole border', () => {
      const doc = sharedBorderDocument()
      doc.pairs.push({
        between: ['fr-couronne', 'hre'],
        type: 'indefinite',
        hand: 'double',
        source: null,
        note: null,
      })
      expect(overrideRows(doc, EN)[0]?.label).toBe(
        'whole border · Reaume de France – Sacrum Imperium'
      )
    })

    it('lists the stretches before the pairs', () => {
      const doc = sharedBorderDocument()
      doc.pairs.push({
        between: ['fr-couronne', 'hre'],
        type: 'indefinite',
        hand: 'double',
        source: null,
        note: null,
      })
      doc.runs.push({ run: [0, 1], hand: 'dotted', source: null, note: null })
      expect(overrideRows(doc, EN).map((row) => row.kind)).toEqual(['run', 'pair'])
    })

    it('names a stretch in French on a French page', () => {
      const doc = sharedBorderDocument()
      doc.runs.push({ run: [0, 1, 2], hand: 'dotted', source: null, note: null })
      expect(overrideRows(doc, createTranslator(BORDER_MESSAGES, 'fr'))[0]?.label).toBe(
        '2 segments · Reaume de France – Sacrum Imperium'
      )
    })
  })

  describe('managed errors', () => {
    it('lists a stretch no ring holds any more as orphaned, rather than dropping it', () => {
      const doc = sharedBorderDocument()
      doc.runs.push({ run: [0, 5], hand: 'dotted', source: null, note: null })
      const [row] = overrideRows(doc, EN)
      expect(row?.orphaned).toBe(true)
      expect(row?.label).toBe('1 segment · orphaned')
    })
  })

  describe('unmanaged errors', () => {
    it('names a territory the registry lacks by its id', () => {
      const doc = sharedBorderDocument()
      doc.pairs.push({
        between: ['fr-couronne', 'ghost'],
        type: 'indefinite',
        hand: 'double',
        source: null,
        note: null,
      })
      expect(overrideRows(doc, EN)[0]?.label).toBe('whole border · Reaume de France – ghost')
    })
  })

  // The dev, 2026-12-07: a row always shows a colour — its own, else the rule's (`data/borderDisplay`).
  describe('the colour shown', () => {
    it('shows the ink an override sets', () => {
      const doc = sharedBorderDocument()
      doc.pairs.push({
        between: ['fr-couronne', 'hre'],
        type: 'indefinite',
        hand: null,
        color: '#aa2200',
        source: null,
        note: null,
      })
      expect(overrideRows(doc, EN)[0]).toMatchObject({
        shownColor: '#aa2200',
        pair: ['fr-couronne', 'hre'],
        segments: [],
      })
    })

    it('shows the vassals’ black between a vassal and its suzerain', () => {
      const doc = sharedBorderDocument()
      const empire = doc.territories.find((territory) => territory.id === 'hre')
      if (empire !== undefined) empire.suzerain = 'fr-couronne'
      doc.runs.push({ run: [1, 2], hand: null, weight: 2, source: null, note: null })
      expect(overrideRows(doc, EN)[0]?.shownColor).toBe('#000000')
    })

    it('shows the frontier’s brown on a stretch against nobody', () => {
      const doc = sharedBorderDocument()
      doc.runs.push({ run: [0, 1], hand: 'dotted', source: null, note: null })
      expect(overrideRows(doc, EN)[0]?.shownColor).toBe('#5c3a2e')
    })
  })

  describe('edge cases', () => {
    it('lists nothing for a document no one has dressed', () => {
      expect(overrideRows(sharedBorderDocument(), EN)).toEqual([])
    })
  })
})
