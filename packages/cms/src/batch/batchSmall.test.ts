import { describe, expect, it } from 'vitest'

import { DEFAULT_PACE, parseBatchArgs } from './batchArgs'
import { matchOf } from './batchMatch'
import { frenchDuration, progressLine } from './batchProgress'
import { UnresolvedRef, resolveRefs } from './batchRefs'

import type { CreateOp } from './batchFile'

/** A book where « lieu » got 12 and « source » was refused. */
const BOOK = { ids: new Map([['lieu', 12]]), refused: new Map([['source', 'titre manquant']]) }

describe('resolveRefs', () => {
  describe('happy path', () => {
    it('puts the id in place of each citation, however deep', () => {
      expect(
        resolveRefs({ place: { $ref: 'lieu' }, lines: [{ source: { $ref: 'lieu' } }] }, BOOK)
      ).toEqual({ place: 12, lines: [{ source: 12 }] })
    })
  })

  describe('variants', () => {
    it('leaves an object with more than `$ref` as it is', () => {
      expect(resolveRefs({ $ref: 'lieu', other: 1 }, BOOK)).toEqual({ $ref: 'lieu', other: 1 })
    })
  })

  describe('managed errors', () => {
    it('refuses a citation of an operation refused, saying its refusal', () => {
      expect(() => resolveRefs({ source: { $ref: 'source' } }, BOOK)).toThrow('titre manquant')
    })

    it('refuses a citation of a name no earlier operation had', () => {
      expect(() => resolveRefs({ $ref: 'plus-tard' }, BOOK)).toThrow(UnresolvedRef)
    })
  })

  // L4: N/A — pure, no call.

  describe('edge cases', () => {
    it('gives back what has no citation untouched', () => {
      expect(resolveRefs([1, 'a', null], BOOK)).toEqual([1, 'a', null])
    })
  })
})

/**
 * A creation in a collection.
 * @param over - what it says
 * @returns the creation
 */
function create(over: Partial<CreateOp> & Pick<CreateOp, 'collection'>): CreateOp {
  return { op: 'create', data: {}, ...over }
}

describe('matchOf', () => {
  // 2026-12-10: an event run twice is entered once — found by its title and the year it starts.
  it('looks for an event by its title and the year its date starts', () => {
    const data = { title: ' Sacre ', date: { start: { year: 1000, circa: true } } }
    expect(matchOf(create({ collection: 'events', data }))).toEqual({
      and: [{ title: { equals: 'Sacre' } }, { 'date.start.year': { equals: 1000 } }],
    })
  })

  describe('happy path', () => {
    it('looks for a source by its address and its title, a place by its Wikidata', () => {
      const data = { title: 'Brunel', meta: { path: '/Volumes/Acer/a.pdf' } }
      expect(matchOf(create({ collection: 'sources', data }))).toEqual({
        and: [{ 'meta.path': { equals: '/Volumes/Acer/a.pdf' } }, { title: { equals: 'Brunel' } }],
      })
      expect(matchOf(create({ collection: 'places', data: { wikidata: 'Q90' } }))).toEqual({
        wikidata: { equals: 'Q90' },
      })
    })

    it('looks for a sheet by its place and the year its date starts', () => {
      expect(
        matchOf(
          create({
            collection: 'place-periods',
            data: { place: 3, date: { start: { year: 1200 } } },
          })
        )
      ).toEqual({ and: [{ place: { equals: 3 } }, { 'date.start.year': { equals: 1200 } }] })
    })
  })

  describe('variants', () => {
    it('takes the operation’s own key, or none with `false`', () => {
      const own = { label: { equals: 'x' } }
      expect(matchOf(create({ collection: 'confessions', match: own }))).toBe(own)
      expect(
        matchOf(create({ collection: 'places', data: { wikidata: 'Q90' }, match: false }))
      ).toBeNull()
    })

    // CMS-775: an element run again is found by its territory, what is above it, its nature and its start year
    it('looks for an “under the authority of” element by its territory, its suzerain, its nature and its start year', () => {
      const data = {
        territory: 2,
        answersTo: 'suzerain',
        suzerain: 3,
        nature: 'effective',
        date: { start: { year: 1213 } },
      }
      expect(matchOf(create({ collection: 'authority-elements', data }))).toEqual({
        and: [
          { territory: { equals: 2 } },
          { answersTo: { equals: 'suzerain' } },
          { suzerain: { equals: 3 } },
          { nature: { equals: 'effective' } },
          { 'date.start.year': { equals: 1213 } },
        ],
      })
    })

    it('looks for a sovereign element without a suzerain, and for none when a suzerain is named but missing', () => {
      const data = {
        territory: 3,
        answersTo: 'sovereign',
        nature: 'effective',
        date: { start: { year: 987 } },
      }
      expect(matchOf(create({ collection: 'authority-elements', data }))).toEqual({
        and: [
          { territory: { equals: 3 } },
          { answersTo: { equals: 'sovereign' } },
          { nature: { equals: 'effective' } },
          { 'date.start.year': { equals: 987 } },
        ],
      })
      expect(
        matchOf(
          create({ collection: 'authority-elements', data: { ...data, answersTo: 'suzerain' } })
        )
      ).toBeNull()
    })

    // 2026-12-13: the historian's scripts give a source its `url` only — found again by it, never entered twice.
    it('looks for a source with no meta.path by its url and its title', () => {
      const data = { title: 'Brunel', url: 'https://archive.org/details/x' }
      expect(matchOf(create({ collection: 'sources', data }))).toEqual({
        and: [
          { url: { equals: 'https://archive.org/details/x' } },
          { title: { equals: 'Brunel' } },
        ],
      })
    })

    it('takes meta.path over url when a source has both', () => {
      const data = {
        title: 'Brunel',
        url: 'https://a.org/x',
        meta: { path: '/Volumes/Acer/a.pdf' },
      }
      expect(matchOf(create({ collection: 'sources', data }))).toEqual({
        and: [{ 'meta.path': { equals: '/Volumes/Acer/a.pdf' } }, { title: { equals: 'Brunel' } }],
      })
    })
  })

  describe('managed errors', () => {
    it('looks for nothing when the data lacks its key', () => {
      expect(matchOf(create({ collection: 'sources', data: { title: 'Brunel' } }))).toBeNull()
      expect(
        matchOf(create({ collection: 'sources', data: { url: 'https://a.org/x' } }))
      ).toBeNull()
      expect(matchOf(create({ collection: 'place-periods', data: { place: 3 } }))).toBeNull()
      expect(matchOf(create({ collection: 'events', data: { title: 'Sacre' } }))).toBeNull()
    })
  })

  // L4: N/A — pure.

  describe('edge cases', () => {
    it('looks for nothing in a collection with no key of its own', () => {
      expect(matchOf(create({ collection: 'confessions' }))).toBeNull()
    })

    // Two plates on one page of an atlas share their address (Freeman's n100): the title tells them apart.
    it('tells two sources at one address apart by their title, trimmed as stored', () => {
      const page = 'https://archive.org/details/atlastohistorica00freeiala/page/n100'
      const first = matchOf(
        create({ collection: 'sources', data: { url: page, title: 'c. 1340' } })
      )
      const second = matchOf(
        create({ collection: 'sources', data: { url: page, title: ' c. 1354-1358 ' } })
      )
      expect(first).not.toEqual(second)
      expect(second).toEqual({
        and: [{ url: { equals: page } }, { title: { equals: 'c. 1354-1358' } }],
      })
    })
  })
})

describe('progressLine', () => {
  describe('happy path', () => {
    it('says the rank, what came of it, its time and the time left at the pace so far', () => {
      expect(
        progressLine({
          rank: 12,
          total: 340,
          what: 'create places',
          outcome: 'créé n° 457',
          ms: 210,
          elapsedMs: 2400,
        })
      ).toBe('[CMS] 12/340 · create places · créé n° 457 · 0,21 s · reste ~1 min 06 s')
    })
  })

  describe('variants', () => {
    it('writes a duration in seconds, minutes or hours', () => {
      expect([frenchDuration(14_200), frenchDuration(185_000), frenchDuration(3_720_000)]).toEqual([
        '14 s',
        '3 min 05 s',
        '1 h 02 min',
      ])
    })
  })

  // L3: N/A — nothing it refuses.

  describe('unmanaged errors', () => {
    it('shows a clock gone wrong as such, never as a plausible time', () => {
      expect(frenchDuration(Number.NaN)).toBe('NaN s')
    })
  })

  describe('edge cases', () => {
    it('says « fini » at the last operation', () => {
      expect(
        progressLine({
          rank: 3,
          total: 3,
          what: 'find places',
          outcome: '1 lu(s) sur 1',
          ms: 5,
          elapsedMs: 15,
        })
      ).toMatch(/· fini$/)
    })
  })
})

describe('parseBatchArgs', () => {
  describe('happy path', () => {
    it('reads a trial of a file, its result beside it, at the default pace', () => {
      expect(parseBatchArgs(['essai', 'lots/rhin.json'])).toEqual({
        file: 'lots/rhin.json',
        dryRun: true,
        out: 'lots/rhin.resultat.json',
        pace: DEFAULT_PACE,
      })
    })
  })

  describe('variants', () => {
    it('reads a real run, a result path and a pace', () => {
      expect(parseBatchArgs(['ecrire', 'a.json', 'resultat=r.json', 'rythme=5'])).toEqual({
        file: 'a.json',
        dryRun: false,
        out: 'r.json',
        pace: 5,
      })
    })
  })

  // The incident of 2026-11-28: `payload run` swallowed `--essai`, and the trial wrote the real base.
  describe('managed errors', () => {
    it('refuses a command with no mode — a lost word never writes the base', () => {
      expect(() => parseBatchArgs(['a.json'])).toThrow('essai ou ecrire')
      expect(() => parseBatchArgs([])).toThrow('essai ou ecrire')
    })

    it('refuses a flag, which `payload run` would never have handed on', () => {
      expect(() => parseBatchArgs(['essai', 'a.json', '--essai'])).toThrow('--essai')
    })

    it('refuses a pace that is not a positive number', () => {
      expect(() => parseBatchArgs(['essai', 'a.json', 'rythme=0'])).toThrow('rythme=')
    })

    it('refuses no file, or two', () => {
      expect(() => parseBatchArgs(['essai'])).toThrow('le fichier manque')
      expect(() => parseBatchArgs(['essai', 'a.json', 'b.json'])).toThrow('b.json')
    })
  })

  // L4: N/A — pure.

  describe('edge cases', () => {
    it('refuses an empty result path, and an unknown word with =', () => {
      expect(() => parseBatchArgs(['essai', 'a.json', 'resultat='])).toThrow('resultat=')
      expect(() => parseBatchArgs(['essai', 'a.json', 'pace=3'])).toThrow('pace=3')
    })
  })
})
