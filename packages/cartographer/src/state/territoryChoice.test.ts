import { describe, expect, it } from 'vitest'

import { choiceKeysOf, nextChoice } from './territoryChoice'

// s26's Background: five territories listed in this order.
const ORDER = ['normandy', 'brittany', 'anjou', 'maine', 'blois']
const NONE = { chosen: [], anchor: null }

const keys = (ctrlKey: boolean, metaKey: boolean, shiftKey: boolean) =>
  choiceKeysOf({ ctrlKey, metaKey, shiftKey })

describe('territoryChoice', () => {
  describe('happy path', () => {
    it('chooses the row clicked alone, and makes it the anchor', () => {
      expect(nextChoice(NONE, 'anjou', 'only', ORDER)).toEqual({
        chosen: ['anjou'],
        anchor: 'anjou',
      })
    })

    it('chooses the range from the anchor with ‹shift›, in the order shown', () => {
      const from = { chosen: ['brittany'], anchor: 'brittany' }
      expect(nextChoice(from, 'blois', 'range', ORDER)).toEqual({
        chosen: ['brittany', 'anjou', 'maine', 'blois'],
        anchor: 'brittany',
      })
    })
  })

  describe('variants', () => {
    it('adds a row with ‹ctrl›, kept in the order shown, the anchor moved to it', () => {
      const from = { chosen: ['anjou'], anchor: 'anjou' }
      expect(nextChoice(from, 'normandy', 'toggle', ORDER)).toEqual({
        chosen: ['normandy', 'anjou'],
        anchor: 'normandy',
      })
    })

    it('takes a chosen row out with ‹ctrl›', () => {
      const from = { chosen: ['normandy', 'anjou'], anchor: 'normandy' }
      expect(nextChoice(from, 'anjou', 'toggle', ORDER).chosen).toEqual(['normandy'])
    })

    it('redraws the range from the same anchor at a second ‹shift›-click, upwards', () => {
      const from = { chosen: ['brittany', 'anjou', 'maine', 'blois'], anchor: 'brittany' }
      expect(nextChoice(from, 'normandy', 'range', ORDER)).toEqual({
        chosen: ['normandy', 'brittany'],
        anchor: 'brittany',
      })
    })

    it('adds the range to the choice with ‹ctrl›+‹shift›', () => {
      const from = { chosen: ['normandy', 'anjou'], anchor: 'anjou' }
      expect(nextChoice(from, 'blois', 'add-range', ORDER).chosen).toEqual([
        'normandy',
        'anjou',
        'maine',
        'blois',
      ])
    })

    it('reads the keys of a click: ‹ctrl› or ‹cmd› toggle, ‹shift› ranges, both add the range', () => {
      expect([
        keys(false, false, false),
        keys(true, false, false),
        keys(false, true, false),
        keys(false, false, true),
        keys(true, false, true),
        keys(false, true, true),
      ]).toEqual(['only', 'toggle', 'toggle', 'range', 'add-range', 'add-range'])
    })
  })

  // L3: N/A — a pure rule over the rows it is handed; it refuses nothing.

  // L4: N/A — no input it cannot read: an id not shown is an edge case, below.

  describe('edge cases', () => {
    it('ranges only over the rows shown — a row the filter hides is never reached', () => {
      const counties = ['anjou', 'maine', 'blois']
      const from = { chosen: ['anjou'], anchor: 'anjou' }
      expect(nextChoice(from, 'blois', 'range', counties).chosen).toEqual([
        'anjou',
        'maine',
        'blois',
      ])
    })

    it('starts a range at the row clicked when the anchor is not shown', () => {
      const from = { chosen: ['normandy'], anchor: 'normandy' }
      expect(nextChoice(from, 'maine', 'range', ['anjou', 'maine'])).toEqual({
        chosen: ['maine'],
        anchor: 'normandy',
      })
    })

    it('makes the row clicked the anchor of a range with none', () => {
      expect(nextChoice(NONE, 'maine', 'range', ORDER)).toEqual({
        chosen: ['maine'],
        anchor: 'maine',
      })
    })

    it('leaves nothing chosen when the last row is taken out with ‹ctrl›', () => {
      const from = { chosen: ['normandy'], anchor: 'normandy' }
      expect(nextChoice(from, 'normandy', 'toggle', ORDER).chosen).toEqual([])
    })
  })
})
