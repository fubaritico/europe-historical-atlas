import { describe, expect, it } from 'vitest'

import { validateDepictsFrom, validateDepictsTo } from './depictedYears'

describe('validateDepictsFrom', () => {
  describe('happy path', () => {
    it('takes the year a map shows', () => {
      expect(validateDepictsFrom(476)).toBe(true)
    })
  })

  describe('variants', () => {
    it('takes a year before our era, written negative', () => {
      expect(validateDepictsFrom(-44)).toBe(true)
    })

    it('takes no year at all, for a source that is not a map', () => {
      expect(validateDepictsFrom(null)).toBe(true)
      expect(validateDepictsFrom(undefined)).toBe(true)
    })
  })

  describe('managed errors', () => {
    it('refuses a year that is not whole', () => {
      expect(validateDepictsFrom(476.5)).toBe('L’année représentée est une année entière.')
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a year sent as text', () => {
      expect(validateDepictsFrom('476')).toBe('L’année représentée est une année entière.')
    })
  })

  describe('edge cases', () => {
    it('refuses the year zero, which the calendar does not have', () => {
      expect(validateDepictsFrom(0)).toBe(
        'L’an 0 n’existe pas : 1 av. J.-C. est suivi de 1 apr. J.-C.'
      )
    })

    it('takes the year just before our era', () => {
      expect(validateDepictsFrom(-1)).toBe(true)
    })
  })
})

describe('validateDepictsTo', () => {
  describe('happy path', () => {
    it('takes the end of a span after its start', () => {
      expect(validateDepictsTo(1453, { siblingData: { depictsFrom: 1337 } })).toBe(true)
    })
  })

  describe('variants', () => {
    it('takes no end, for a map of one year', () => {
      expect(validateDepictsTo(null, { siblingData: { depictsFrom: 476 } })).toBe(true)
      expect(validateDepictsTo(undefined, { siblingData: { depictsFrom: 476 } })).toBe(true)
    })
  })

  describe('managed errors', () => {
    it('refuses an end before the start', () => {
      expect(validateDepictsTo(1300, { siblingData: { depictsFrom: 1337 } })).toBe(
        'L’année de fin vient après l’année de début.'
      )
    })

    it('refuses an end with no start', () => {
      expect(validateDepictsTo(1453, { siblingData: {} })).toBe(
        'Une période commence par son année de début : écrivez-la d’abord.'
      )
    })

    it('refuses an end that is not whole', () => {
      expect(validateDepictsTo(1453.2, { siblingData: { depictsFrom: 1337 } })).toBe(
        'L’année de fin est une année entière.'
      )
    })
  })

  describe('unmanaged errors', () => {
    it('refuses an end when the save carries no sibling fields', () => {
      expect(validateDepictsTo(1453, { siblingData: undefined })).toBe(
        'Une période commence par son année de début : écrivez-la d’abord.'
      )
    })
  })

  describe('edge cases', () => {
    it('refuses an end at the year zero', () => {
      expect(validateDepictsTo(0, { siblingData: { depictsFrom: -10 } })).toBe(
        'L’an 0 n’existe pas : 1 av. J.-C. est suivi de 1 apr. J.-C.'
      )
    })

    it('takes an end equal to its start', () => {
      expect(validateDepictsTo(476, { siblingData: { depictsFrom: 476 } })).toBe(true)
    })
  })
})
