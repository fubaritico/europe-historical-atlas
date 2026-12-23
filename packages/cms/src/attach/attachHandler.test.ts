import { describe, expect, it, vi } from 'vitest'

import { attachCitiesUnder } from '../authorityElements/attachCitiesUnder'
import { territoryEndpoints } from '../authorityElements/territoryEndpoints'
import { Territories } from '../collections/Territories'

import { AttachRefusal, attachHandler } from './attachHandler'

import type { AttachPort, AttachRequest } from './attachHandler'
import type { UnderResult } from '../authorityElements/attachCitiesUnder'

/** Payload is never reached: the operation is a stand-in. */
const PAYLOAD = {} as AttachPort

/** What the stand-in answers. */
const RESULTS: UnderResult[] = [{ place: 1, name: 'Nîmes', result: 'created', sheet: 5 }]

/**
 * A request of a signed-in contributor.
 * @param body - what it sends
 * @param id - the territory in the route, or `null` for none
 * @returns the request
 */
function signedIn(body: unknown, id: string | null = '7'): AttachRequest {
  return {
    user: { id: 1 },
    routeParams: id === null ? {} : { id },
    json: () => Promise.resolve(body),
  } as unknown as AttachRequest
}

describe('attachHandler', () => {
  describe('happy path', () => {
    it('hands the territory, the year and the places to the operation, and answers its results', async () => {
      const attach = vi.fn<typeof attachCitiesUnder>().mockResolvedValue(RESULTS)
      const response = await attachHandler(signedIn({ year: 1100, places: [1] }), PAYLOAD, attach)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ results: RESULTS })
      expect(attach).toHaveBeenCalledWith(PAYLOAD, 7, 1100, [1])
    })
  })

  describe('variants', () => {
    it('is the route POST /:id/cities of the territories', () => {
      expect(territoryEndpoints.map(({ method, path }) => [method, path])).toEqual([
        ['post', '/:id/cities'],
      ])
      expect(Territories.endpoints).toEqual(expect.arrayContaining(territoryEndpoints))
    })

    it('runs the territory’s operation on the territories’ route (review QUAL-002)', async () => {
      const [route] = territoryEndpoints
      const find = vi.fn().mockResolvedValue({ docs: [] })
      const request = {
        ...signedIn({ year: 1400, places: [1] }, '9'),
        payload: { find },
      } as unknown as Parameters<NonNullable<typeof route>['handler']>[0]
      const response = await route?.handler(request)
      // No element of the territory: the territory's own refusal
      expect(await response?.json()).toEqual({
        error:
          'Aucun élément « sous l’autorité de » de ce territoire ne couvre 1400 : ajoutez-le d’abord.',
      })
      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({ collection: 'authority-elements' })
      )
      expect(attachCitiesUnder).toBeTypeOf('function')
    })
  })

  describe('the inputs of the route (review SEC-003)', () => {
    it('takes ids sent as their digits, as a script reading JSON may send them', async () => {
      const attach = vi.fn<typeof attachCitiesUnder>().mockResolvedValue([])
      await attachHandler(signedIn({ year: 1100, places: ['1858', 6] }), PAYLOAD, attach)
      expect(attach).toHaveBeenCalledWith(PAYLOAD, 7, 1100, [1858, 6])
    })

    it('refuses an id that is not a positive whole number, and more places than a district holds', async () => {
      const attach = vi.fn<typeof attachCitiesUnder>()
      const tooMany = Array.from({ length: 501 }, (_, index) => index + 1)
      for (const places of [['abc'], [-3], [1.5], tooMany]) {
        expect(
          (await attachHandler(signedIn({ year: 1100, places }), PAYLOAD, attach)).status
        ).toBe(400)
      }
      expect(
        (await attachHandler(signedIn({ year: 1100, places: [1] }, '../x'), PAYLOAD, attach)).status
      ).toBe(400)
      expect(attach).not.toHaveBeenCalled()
    })

    it('runs two attachments one after the other', async () => {
      const order: string[] = []
      let release: () => void = () => undefined
      const first = vi.fn<typeof attachCitiesUnder>(async () => {
        order.push('first starts')
        await new Promise<void>((resolve) => {
          release = resolve
        })
        order.push('first ends')
        return []
      })
      const second = vi.fn<typeof attachCitiesUnder>(() => {
        order.push('second starts')
        return Promise.resolve([])
      })
      const one = attachHandler(signedIn({ year: 1100, places: [1] }), PAYLOAD, first)
      const two = attachHandler(signedIn({ year: 1100, places: [2] }), PAYLOAD, second)
      await vi.waitFor(() => {
        expect(order).toEqual(['first starts'])
      })
      release()
      await Promise.all([one, two])
      expect(order).toEqual(['first starts', 'first ends', 'second starts'])
    })
  })

  describe('managed errors', () => {
    it('refuses a caller not signed in, touching nothing', async () => {
      const attach = vi.fn<typeof attachCitiesUnder>()
      const response = await attachHandler({ user: null }, PAYLOAD, attach)
      expect(response.status).toBe(401)
      expect(attach).not.toHaveBeenCalled()
    })

    it('refuses a body without a whole year or without a place', async () => {
      const attach = vi.fn<typeof attachCitiesUnder>()
      for (const body of [{ year: 1100.5, places: [1] }, { year: 1100, places: [] }, 'x']) {
        const response = await attachHandler(signedIn(body), PAYLOAD, attach)
        expect(response.status).toBe(400)
      }
      expect(attach).not.toHaveBeenCalled()
    })

    it('says the operation’s refusal with its own sentence', async () => {
      const attach = vi
        .fn<typeof attachCitiesUnder>()
        .mockRejectedValue(new AttachRefusal('Aucun élément du territoire ne couvre 1110.'))
      const response = await attachHandler(signedIn({ year: 1110, places: [1] }), PAYLOAD, attach)
      expect(response.status).toBe(422)
      expect(await response.json()).toEqual({
        error: 'Aucun élément du territoire ne couvre 1110.',
      })
    })
  })

  describe('unmanaged errors', () => {
    it('lets any other failure through, for Payload to answer', async () => {
      const attach = vi.fn<typeof attachCitiesUnder>().mockRejectedValue(new Error('disk'))
      await expect(
        attachHandler(signedIn({ year: 1100, places: [1] }), PAYLOAD, attach)
      ).rejects.toThrow('disk')
    })
  })

  describe('edge cases', () => {
    it('refuses a route with no territory in it', async () => {
      const response = await attachHandler(
        signedIn({ year: 1100, places: [1] }, null),
        PAYLOAD,
        vi.fn<typeof attachCitiesUnder>()
      )
      expect(response.status).toBe(400)
    })
  })
})
