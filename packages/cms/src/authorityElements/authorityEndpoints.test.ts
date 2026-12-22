import { describe, expect, it, vi } from 'vitest'

import { authorityEndpoints, chainHandler, coveredHandler } from './authorityEndpoints'

import type { AuthorityRequest } from './authorityEndpoints'

/**
 * A stored element.
 * @param id - its record
 * @param territory - the territory it is of
 * @param start - its start year
 * @param suzerain - its suzerain; absent → sovereign
 * @returns the element as the base stores it
 */
function element(id: number, territory: number, start: number, suzerain?: number) {
  return {
    id,
    territory,
    answersTo: suzerain === undefined ? 'sovereign' : 'suzerain',
    suzerain: suzerain ?? null,
    nature: 'effective',
    date: { start: { year: start } },
  }
}

/** The duché de Bretagne (12) under the royaume de France (30) from 1213; the royaume sovereign from 987. */
const ELEMENTS = [element(1, 30, 987), element(2, 12, 1213, 30)]

/**
 * A request of a signed-in contributor, its base the elements above.
 * @param query - its query
 * @param user - who is signed in; `null` for nobody
 * @returns the request, and its Payload's `find`
 */
function request(query: Record<string, unknown>, user: unknown = { id: 1 }) {
  const find = vi.fn(({ collection }: { collection: string }) =>
    Promise.resolve({
      docs:
        collection === 'authority-elements'
          ? ELEMENTS
          : [
              { id: 12, name: 'duché de Bretagne' },
              { id: 30, name: 'royaume de France' },
            ],
    })
  )
  return { request: { user, query, payload: { find } } as unknown as AuthorityRequest, find }
}

describe('authorityEndpoints', () => {
  describe('happy path', () => {
    it('answers the territories an element covers in a year', async () => {
      const response = await coveredHandler(request({ year: '1400' }).request)
      expect(await response.json()).toEqual({ territories: [30, 12] })
    })

    it('answers the chain of a territory in a year, its territories named', async () => {
      const response = await chainHandler(request({ territory: '12', year: '1400' }).request)
      expect(await response.json()).toEqual({
        readings: [
          {
            territories: [
              { id: 12, name: 'duché de Bretagne' },
              { id: 30, name: 'royaume de France' },
            ],
            end: 'sovereign',
          },
        ],
      })
    })
  })

  describe('variants', () => {
    it('leaves out a territory not covered yet, and ends its chain « unknown »', async () => {
      expect(await (await coveredHandler(request({ year: '1100' }).request)).json()).toEqual({
        territories: [30],
      })
      const response = await chainHandler(request({ territory: '12', year: '1100' }).request)
      expect(await response.json()).toEqual({
        readings: [{ territories: [{ id: 12, name: 'duché de Bretagne' }], end: 'unknown' }],
      })
    })

    it('are the two routes of the collection', () => {
      expect(authorityEndpoints.map(({ method, path }) => [method, path])).toEqual([
        ['get', '/covered'],
        ['get', '/chain'],
      ])
    })
  })

  describe('managed errors', () => {
    it('refuses a caller not signed in, reading nothing', async () => {
      const { request: anonymous, find } = request({ year: '1400' }, null)
      expect((await coveredHandler(anonymous)).status).toBe(401)
      expect((await chainHandler(anonymous)).status).toBe(401)
      expect(find).not.toHaveBeenCalled()
    })

    it('refuses a year or a territory that is not a whole number', async () => {
      expect((await coveredHandler(request({ year: '14a0' }).request)).status).toBe(400)
      expect((await coveredHandler(request({}).request)).status).toBe(400)
      expect((await chainHandler(request({ territory: '0', year: '1400' }).request)).status).toBe(
        400
      )
      expect((await chainHandler(request({ territory: 'x', year: '1400' }).request)).status).toBe(
        400
      )
    })
  })

  describe('unmanaged errors', () => {
    it('lets a failed read of the base through, for Payload to answer', async () => {
      const { request: failing, find } = request({ year: '1400' })
      find.mockRejectedValueOnce(new Error('disk'))
      await expect(coveredHandler(failing)).rejects.toThrow('disk')
    })
  })

  describe('edge cases', () => {
    it('names a territory the register no longer holds by its number', async () => {
      const { request: req, find } = request({ territory: '12', year: '1400' })
      find.mockImplementation(({ collection }: { collection: string }) =>
        Promise.resolve({ docs: collection === 'authority-elements' ? ELEMENTS : [] })
      )
      const body = (await (await chainHandler(req)).json()) as {
        readings: { territories: { name: string }[] }[]
      }
      expect(body.readings[0]?.territories.map(({ name }) => name)).toEqual(['n° 12', 'n° 30'])
    })
  })
})
