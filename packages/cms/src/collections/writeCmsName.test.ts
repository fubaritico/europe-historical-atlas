import { describe, expect, it } from 'vitest'

import { writeCmsName } from './writeCmsName'

/**
 * The data the hook hands back.
 * @param data - the territory as saved
 * @returns it, with its CMS name
 */
const written = (data: Record<string, unknown>): unknown =>
  writeCmsName({ data } as unknown as Parameters<typeof writeCmsName>[0])

describe('writeCmsName', () => {
  it('writes the years, and leaves the name as it is', () => {
    expect(
      written({
        name: 'royaume de Pologne',
        existsFrom: { year: 1138 },
        existsTo: { year: 1320 },
      })
    ).toMatchObject({ name: 'royaume de Pologne', cmsName: 'royaume de Pologne 1138-1320' })
  })

  it('takes the place of one that was typed or that no longer holds', () => {
    expect(
      written({ name: 'comté du Maine', cmsName: 'comté du Maine 1000-1100', existsFrom: null })
    ).toMatchObject({ cmsName: 'comté du Maine' })
  })

  it('leaves a territory with no name to its own rule', () => {
    expect(written({ kind: 'kingdom' })).toEqual({ kind: 'kingdom' })
  })
})
