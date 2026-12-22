import { describe, expect, it, vi } from 'vitest'

import { readChain, readCovered } from './readAuthority'

/**
 * A fetch answering one response.
 * @param status - its status
 * @param body - its JSON body
 * @returns the stub
 */
function answering(status: number, body: unknown): typeof fetch {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

describe('readAuthority', () => {
  it('reads the territories covered in a year from the route of the elements', async () => {
    const fetchFile = answering(200, { territories: [12, 30] })
    expect(await readCovered('/api', 1400, fetchFile)).toEqual([12, 30])
    expect(fetchFile).toHaveBeenCalledWith('/api/authority-elements/covered?year=1400', {
      credentials: 'include',
    })
  })

  it('reads the chain of a territory in a year', async () => {
    const readings = [{ territories: [{ id: 12, name: 'duché de Bretagne' }], end: 'unknown' }]
    const fetchFile = answering(200, { readings })
    expect(await readChain('/api', 12, 1400, 'en', fetchFile)).toEqual(readings)
    expect(fetchFile).toHaveBeenCalledWith(
      '/api/authority-elements/chain?territory=12&year=1400&locale=en',
      {
        credentials: 'include',
      }
    )
  })

  it('throws a refused read with its status, and an answer that is no list', async () => {
    await expect(readCovered('/api', 1400, answering(500, {}))).rejects.toThrow(
      '[CMS] the territories covered in 1400 could not be read (500)'
    )
    await expect(readCovered('/api', 1400, answering(200, {}))).rejects.toThrow('no list')
    await expect(
      readChain('/api', 12, 1400, 'fr', answering(200, { readings: 'x' }))
    ).rejects.toThrow('no list')
  })
})
