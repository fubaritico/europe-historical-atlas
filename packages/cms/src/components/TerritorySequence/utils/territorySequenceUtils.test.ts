import { afterEach, describe, expect, it, vi } from 'vitest'

import { attachUnderClient } from './attachUnderClient'
import { bandAbove, bandYears } from './bandWords'
import { readCitiesUnder, readElements } from './sequenceClient'
import { trashElement } from './trashElement'
import { underSentence } from './underSentence'
import { unreadableSentence } from './unreadableSentence'

import type { SequenceBand } from './sequenceLanes'
import type { UnderResult } from '../../../authorityElements/attachCitiesUnder'

/**
 * A fetch answering one response.
 * @param status - its status
 * @param body - its JSON body
 * @returns the stub
 */
function answering(status: number, body: unknown): typeof fetch {
  return vi.fn().mockResolvedValue({ ok: status < 400, status, json: () => Promise.resolve(body) })
}

/** A band under the royaume de France from 1213 to 1488. */
const BAND: SequenceBand = {
  element: {
    id: 1,
    answersTo: 'suzerain',
    suzerainName: 'royaume de France',
    nature: 'effective',
    start: 1213,
    end: 1488,
  },
  from: 1213,
  to: 1488,
  open: false,
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('bandWords', () => {
  it('says what is above, and the years a band covers', () => {
    expect(bandAbove(BAND)).toBe('royaume de France')
    expect(bandAbove({ ...BAND, element: { ...BAND.element, answersTo: 'sovereign' } })).toBe(
      'souverain'
    )
    expect(bandAbove({ ...BAND, element: { ...BAND.element, answersTo: 'unknown' } })).toBe(
      'inconnu'
    )
    expect(bandYears(BAND)).toBe('de 1213 à 1488')
    expect(bandYears({ ...BAND, to: 1213 })).toBe('en 1213')
    expect(bandYears({ ...BAND, open: true })).toBe('depuis 1213')
  })
})

describe('underSentence', () => {
  it('says each result in a sentence', () => {
    const base = { place: 1, name: 'Nantes' }
    const results: UnderResult[] = [
      { ...base, result: 'created', sheet: 5 },
      { ...base, result: 'attached', sheet: 5 },
      { ...base, result: 'unchanged', sheet: 5 },
      { ...base, result: 'elsewhere', territory: 'comté de Nantes' },
      { ...base, result: 'startNotCovered', startYear: 1200 },
      { ...base, result: 'severalSheets', count: 2 },
      { ...base, result: 'failed', error: 'Not Found' },
    ]
    expect(results.map(underSentence)).toEqual([
      'Nantes : fiche créée sous l’autorité de ce territoire.',
      'Nantes : mise sous l’autorité de ce territoire.',
      'Nantes : déjà sous l’autorité de ce territoire, rien n’a changé.',
      'Nantes : laissée telle quelle — elle est sous l’autorité de « comté de Nantes ».',
      'Nantes : laissée telle quelle — sa fiche commence en 1200, qu’aucun élément de ce territoire ne couvre.',
      'Nantes : laissée telle quelle — 2 de ses fiches couvrent cette année, à corriger à la main.',
      'Nantes : la base l’a refusée — Not Found',
    ])
  })
})

describe('unreadableSentence', () => {
  it('says one element or several, and nothing for none', () => {
    expect(unreadableSentence([3])).toBe(
      'Élément illisible, non montré : n° 3. Ouvrez « Sous l’autorité de » pour le corriger.'
    )
    expect(unreadableSentence([])).toBeNull()
  })
})

describe('sequenceClient', () => {
  describe('happy path', () => {
    it('reads a territory’s elements, their suzerain resolved', async () => {
      const fetchFile = answering(200, {
        docs: [
          {
            id: 3,
            label: 'duché de Bretagne → royaume de France (de fait, 1213)',
            answersTo: 'suzerain',
            suzerain: { name: 'royaume de France' },
            nature: 'effective',
            date: { start: { year: 1213 }, end: { year: null } },
            persons: [{ person: 1 }, { person: 2 }],
          },
        ],
      })
      expect(await readElements(9, fetchFile)).toEqual({
        ok: true,
        unreadable: [],
        rows: [
          {
            id: 3,
            label: 'duché de Bretagne → royaume de France (de fait, 1213)',
            answersTo: 'suzerain',
            suzerainName: 'royaume de France',
            nature: 'effective',
            start: 1213,
            end: null,
            persons: 2,
          },
        ],
      })
      expect(vi.mocked(fetchFile).mock.calls[0]?.[0]).toContain(
        '/api/authority-elements?where[territory][equals]=9'
      )
    })

    it('reads the cities under a territory', async () => {
      const fetchFile = answering(200, {
        docs: [{ id: 4, title: 'Nantes — 1400', date: { start: { year: 1400 } } }],
      })
      expect(await readCitiesUnder(9, fetchFile)).toEqual({
        ok: true,
        rows: [{ id: 4, title: 'Nantes — 1400', year: 1400 }],
      })
      expect(vi.mocked(fetchFile).mock.calls[0]?.[0]).toContain('where[underAuthorityOf][equals]=9')
    })
  })

  describe('managed errors', () => {
    it('says a refused read with its status, and an unreachable server, both logged', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(await readElements(9, answering(403, { errors: [] }))).toEqual({
        ok: false,
        message: 'Lecture impossible (403) : rechargez la page.',
      })
      expect(await readCitiesUnder(9, vi.fn().mockRejectedValue(new TypeError('x')))).toEqual({
        ok: false,
        message: 'L’outil de contribution ne répond pas : rechargez la page.',
      })
      expect(error).toHaveBeenCalledTimes(2)
    })
  })

  describe('edge cases', () => {
    it('leaves out an element without its start, or with an answer or a nature unknown, and says each loudly', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const sound = { answersTo: 'sovereign', nature: 'effective', date: { start: { year: 939 } } }
      const answer = await readElements(
        9,
        answering(200, {
          docs: [
            { id: 1, ...sound },
            { id: 3, ...sound, date: {} },
            { id: 4, ...sound, answersTo: 'vassal' },
            { id: 5, ...sound, nature: 'tribute' },
          ],
        })
      )
      expect(answer).toMatchObject({ ok: true, unreadable: [3, 4, 5] })
      expect(answer.ok && answer.rows.map((row) => row.id)).toEqual([1])
      expect(error).toHaveBeenCalledWith(
        '[CMS] element(s) 3, 4, 5 of territory 9 cannot be read: not shown'
      )
    })
  })
})

describe('attachUnderClient', () => {
  it('posts the year and the places to the territory’s route, and answers the results', async () => {
    const results: UnderResult[] = [{ place: 1, name: 'Nantes', result: 'created', sheet: 5 }]
    const fetchFile = answering(200, { results })
    expect(await attachUnderClient(9, 1400, [1], fetchFile)).toEqual({ ok: true, results })
    expect(fetchFile).toHaveBeenCalledWith('/api/territories/9/cities', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: 1400, places: [1] }),
    })
  })

  it('shows the route’s refusal, an unreadable answer, and an unreachable server, all logged', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(
      await attachUnderClient(9, 1000, [1], answering(422, { error: 'Aucun élément…' }))
    ).toEqual({ ok: false, message: 'Aucun élément…' })
    const unreadable = { ok: false, status: 502, json: () => Promise.reject(new Error('html')) }
    expect(await attachUnderClient(9, 1400, [1], vi.fn().mockResolvedValue(unreadable))).toEqual({
      ok: false,
      message: 'Réponse inattendue du rattachement (502).',
    })
    expect(
      await attachUnderClient(9, 1400, [1], vi.fn().mockRejectedValue(new TypeError('x')))
    ).toEqual({
      ok: false,
      message:
        'La réponse de l’outil de contribution n’est pas arrivée : réessayez — une ville déjà rattachée ne le sera pas deux fois.',
    })
    expect(error).toHaveBeenCalledTimes(3)
  })
})

describe('trashElement', () => {
  const NOW = new Date('2026-12-30T16:00:00Z')

  it('writes when the element went to the bin, and deletes nothing', async () => {
    const fetchFile = answering(200, {})
    expect(await trashElement(4, NOW, fetchFile)).toEqual({ ok: true })
    expect(fetchFile).toHaveBeenCalledWith('/api/authority-elements/4', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{"deletedAt":"2026-12-30T16:00:00.000Z"}',
    })
  })

  it('says the CMS’s refusal, an answer with no words, and an unreachable server, all logged', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const refused = answering(403, { errors: [{ message: 'Non autorisé.' }] })
    expect(await trashElement(4, NOW, refused)).toEqual({ ok: false, message: 'Non autorisé.' })
    expect(await trashElement(4, NOW, answering(500, null))).toEqual({
      ok: false,
      message: 'L’élément n’a pas été supprimé (500).',
    })
    const down = vi.fn().mockRejectedValue(new TypeError('x'))
    expect(await trashElement(4, NOW, down)).toMatchObject({ ok: false })
    expect(error).toHaveBeenCalledTimes(3)
  })
})
