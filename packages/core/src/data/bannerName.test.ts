import { describe, expect, it } from 'vitest'

import { bannerDegreeOf, bannerLines } from './bannerName'

describe('bannerDegreeOf', () => {
  describe('happy path', () => {
    it.each([
      ['empire', 6],
      ['caliphate', 6],
      ['kingdom', 5],
      ['sultanate', 5],
      ['duchy', 4],
      ['republic', 4],
      ['archiepiscopal_lordship', 4],
      ['province', 4],
      ['county', 3],
      ['march', 3],
      ['lordship', 3],
      ['viscounty', 2],
      ['confederation', 2],
    ] as const)('gives the %s the degree %i', (rank, degree) => {
      expect(bannerDegreeOf(rank)).toBe(degree)
    })

    it('gives the peoples, scored nought or one, the lowest degree, their own', () => {
      expect(['tribe', 'tribe_outlined', 'people', 'distant'].map(bannerDegreeOf)).toEqual([
        1, 1, 1, 1,
      ])
    })
  })

  describe('edge cases', () => {
    it('gives no degree to the despotate, which has no score yet', () => {
      expect(bannerDegreeOf('despotate')).toBeNull()
    })

    it('gives no degree to a rank outside the list', () => {
      expect(bannerDegreeOf('state')).toBeNull()
    })

    // Review SEC-004: an inherited key read as a score gave such a rank degree 1.
    it('gives no degree to a rank named like a key every object inherits', () => {
      expect(bannerDegreeOf('constructor')).toBeNull()
      expect(bannerDegreeOf('toString')).toBeNull()
    })
  })
})

describe('bannerLines', () => {
  describe('happy path', () => {
    it('puts a title on its own line over the proper name', () => {
      expect(bannerLines('Kingdom of France')).toEqual({
        lines: ['Kingdom of', 'France'],
        titled: true,
      })
    })

    it('keeps the dynasty with the title, as the map does', () => {
      expect(bannerLines('Zirid Emirate of Ifriqiya')).toEqual({
        lines: ['Zirid Emirate of', 'Ifriqiya'],
        titled: true,
      })
    })

    it('writes a name of two words on one line', () => {
      expect(bannerLines('Byzantine Empire')).toEqual({
        lines: ['Byzantine Empire'],
        titled: false,
      })
    })

    it('breaks a long name with no title where its lines are most even', () => {
      expect(bannerLines('Holy Roman Empire')).toEqual({
        lines: ['Holy Roman', 'Empire'],
        titled: false,
      })
    })

    it('breaks after a liaison word the title rule does not know', () => {
      expect(bannerLines('patrimoine de Saint Pierre')).toEqual({
        lines: ['patrimoine de', 'Saint Pierre'],
        titled: true,
      })
    })

    // ATLAS-448: the names read from the base, French
    it('puts a French title on its own line, its elision with it', () => {
      expect(bannerLines('Vicomté de Carcassonne')).toEqual({
        lines: ['Vicomté de', 'Carcassonne'],
        titled: true,
      })
      expect(bannerLines("Royaume d'Angleterre")).toEqual({
        lines: ["Royaume d'", 'Angleterre'],
        titled: true,
      })
    })
  })

  describe('edge cases', () => {
    it('never breaks a hyphenated word', () => {
      const { lines } = bannerLines('Comté de Saint-Gilles-du-Gard')
      expect(lines.join(' ')).toBe('Comté de Saint-Gilles-du-Gard')
      expect(lines.some((line) => line.endsWith('-'))).toBe(false)
    })

    it('writes one word on one line', () => {
      expect(bannerLines('Alania')).toEqual({ lines: ['Alania'], titled: false })
    })
  })
})
