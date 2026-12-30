import { describe, expect, it } from 'vitest'

import {
  AQUITAINE_IDENTITY,
  sharedBorderDocument,
} from '@europe-historical-atlas/core/editor/documentFixtures'
import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { TERRITORIES_PANEL_MESSAGES } from '../i18n'

import {
  deletionQuestion,
  deletionResult,
  pendingDeletion,
  pendingSeveral,
  questionOf,
  severalQuestion,
  severalResult,
} from './territoryDeletion'

const EN = createTranslator(TERRITORIES_PANEL_MESSAGES, 'en')
const FR = createTranslator(TERRITORIES_PANEL_MESSAGES, 'fr')

/** The fixture year with Aquitaine holding from France. */
function withVassal() {
  const document = sharedBorderDocument()
  document.territories.push({ ...AQUITAINE_IDENTITY, suzerain: 'fr-couronne' })
  return document
}

describe('territoryDeletion', () => {
  describe('happy path', () => {
    it('reads what deleting a territory takes: its rings and its vassals', () => {
      expect(pendingDeletion(withVassal(), 'fr-couronne')).toEqual({
        id: 'fr-couronne',
        name: 'Reaume de France',
        rings: 1,
        vassals: 1,
      })
    })

    it('asks the question s07 writes', () => {
      expect(
        deletionQuestion({ id: 'normandie', name: 'Duchy of Normandy', rings: 3, vassals: 2 }, EN)
      ).toBe('Delete Duchy of Normandy? Its 3 rings go; its 2 vassals become sovereign.')
    })
  })

  describe('variants', () => {
    it('speaks in the singular for one ring and one vassal', () => {
      expect(
        deletionQuestion({ id: 'fr', name: 'Reaume de France', rings: 1, vassals: 1 }, EN)
      ).toBe('Delete Reaume de France? Its 1 ring goes; its 1 vassal becomes sovereign.')
    })

    it('says nothing of vassals when there are none', () => {
      expect(
        deletionQuestion({ id: 'hre', name: 'Sacrum Imperium', rings: 1, vassals: 0 }, EN)
      ).toBe('Delete Sacrum Imperium? Its 1 ring goes.')
    })

    it('says the result, and that undo brings it back', () => {
      const pending = { id: 'fr', name: 'Reaume de France', rings: 1, vassals: 2 }

      expect(
        deletionResult(
          pending,
          { rings: 1, anchorsKept: 2, anchorsOrphaned: 2, bordersDropped: 0 },
          EN
        )
      ).toBe('deleted Reaume de France — 1 ring, 2 vassals now sovereign · ctrl+Z brings it back')
    })

    it('asks in French on a French page, agreeing with the counts', () => {
      expect(
        deletionQuestion({ id: 'fr', name: 'Reaume de France', rings: 1, vassals: 2 }, FR)
      ).toBe(
        'Supprimer Reaume de France\u202f? Son anneau disparaît\u202f; ses 2 vassaux deviennent souverains.'
      )
    })

    it('says the result in French on a French page', () => {
      const pending = { id: 'aq', name: 'Aquitaine', rings: 2, vassals: 0 }
      expect(
        deletionResult(
          pending,
          { rings: 2, anchorsKept: 0, anchorsOrphaned: 0, bordersDropped: 0 },
          FR
        )
      ).toBe('territoire supprimé\u202f: Aquitaine — 2 anneaux · ctrl+Z l’annule')
    })
  })

  describe('managed errors', () => {
    it('reads nothing for an id the year does not hold', () => {
      expect(pendingDeletion(sharedBorderDocument(), 'nobody')).toBeNull()
    })
  })

  // L4: N/A — pure reading and sentence building.

  describe('edge cases', () => {
    it('asks by name alone for a territory with no ground and no vassal', () => {
      expect(deletionQuestion({ id: 'aq', name: 'Aquitaine', rings: 0, vassals: 0 }, EN)).toBe(
        'Delete Aquitaine?'
      )
    })

    it('names only the vassals for a territory with no ground', () => {
      expect(
        deletionQuestion({ id: 'fr', name: 'Reaume de France', rings: 0, vassals: 2 }, EN)
      ).toBe('Delete Reaume de France? Its 2 vassals become sovereign.')
    })

    it('counts only the direct vassals — they are the ones freed', () => {
      const document = withVassal()
      document.territories.push({ ...AQUITAINE_IDENTITY, id: 'poitou', suzerain: 'aquitaine' })

      expect(pendingDeletion(document, 'fr-couronne')?.vassals).toBe(1)
    })
  })
})

describe('territoryDeletion — several at once (CARTO-769, s26)', () => {
  const REPORT = { rings: 1, anchorsKept: 0, anchorsOrphaned: 0, bordersDropped: 0 }

  describe('happy path', () => {
    it('reads what deleting several takes: their names, their rings, the vassals left sovereign', () => {
      expect(pendingSeveral(withVassal(), ['fr-couronne', 'hre'])).toEqual({
        ids: ['fr-couronne', 'hre'],
        names: ['Reaume de France', 'Sacrum Imperium'],
        rings: 2,
        vassals: 1,
      })
    })

    it('asks how many, and names them', () => {
      const pending = {
        ids: ['a', 'b', 'c'],
        names: ['Brittany', 'Anjou', 'Maine'],
        rings: 3,
        vassals: 1,
      }
      expect(severalQuestion(pending, EN)).toBe(
        'Delete 3 territories: Brittany, Anjou, Maine? Their 3 rings go. 1 vassal becomes sovereign.'
      )
    })
  })

  describe('variants', () => {
    it('says the result of several, summing their rings', () => {
      const pending = { ids: ['a', 'b'], names: ['Brittany', 'Anjou'], rings: 2, vassals: 0 }
      expect(severalResult(pending, [REPORT, REPORT], EN)).toBe(
        'deleted 2 territories — 2 rings · ctrl+Z brings them back'
      )
    })

    it('asks in French on a French page', () => {
      const pending = { ids: ['a', 'b'], names: ['Bretagne', 'Anjou'], rings: 0, vassals: 2 }
      expect(severalQuestion(pending, FR)).toBe(
        'Supprimer 2 territoires\u202f: Bretagne, Anjou\u202f? 2 vassaux deviennent souverains.'
      )
    })

    it('asks about one territory as s07 writes it, and about several as s26 does', () => {
      const one = { id: 'aq', name: 'Aquitaine', rings: 0, vassals: 0 }
      const several = { ids: ['a', 'b'], names: ['Brittany', 'Anjou'], rings: 0, vassals: 0 }
      expect([questionOf(one, EN), questionOf(several, EN)]).toEqual([
        'Delete Aquitaine?',
        'Delete 2 territories: Brittany, Anjou?',
      ])
    })
  })

  describe('managed errors', () => {
    it('reads nothing when one of them is not in the year', () => {
      expect(pendingSeveral(sharedBorderDocument(), ['hre', 'nobody'])).toBeNull()
    })
  })

  // L4: N/A — pure reading and sentence building.

  describe('edge cases', () => {
    it('does not count a vassal deleted with its suzerain among those made sovereign', () => {
      expect(pendingSeveral(withVassal(), ['fr-couronne', 'aquitaine'])?.vassals).toBe(0)
    })
  })
})
