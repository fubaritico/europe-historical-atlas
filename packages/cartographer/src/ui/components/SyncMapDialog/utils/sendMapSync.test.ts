import { afterEach, describe, expect, it, vi } from 'vitest'

import { openYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { sendMapSync } from './sendMapSync'

import type { CartographerStore } from '../../../../state/store'
import type { MapDifference } from '@europe-historical-atlas/core/data/mapSync'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** The map's side alone: the CMS is not asked. */
const CMS = { sync: { read: vi.fn(), readAll: vi.fn(), write: vi.fn() } }

/**
 * A polity whose beginning the CMS knows.
 * @param id - its id
 * @returns the difference
 */
const difference = (id: string): MapDifference => ({
  polity: id,
  name: id,
  territory: 1,
  rows: [
    {
      field: 'existsFrom',
      map: { value: null, first: null },
      cms: { value: 1395, first: null },
      same: false,
    },
  ],
})

/**
 * A store's state whose document refuses some polities.
 * @param refused - their ids
 * @returns the state
 */
function state(refused: readonly string[]) {
  const polities = ['a', 'b'].map((id) => ({ id, name: id, territory: 1 }) as unknown as YearPolity)
  const editPolities = vi.fn<CartographerStore['editPolities']>(
    (each) => !each.some(({ id }) => refused.includes(id))
  )
  const document = { year: 1500, polities } as unknown as ReturnType<typeof openYearDocument>
  return { document, territories: [{ id: 1, name: 'x', wikidata: null }], editPolities }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('sendMapSync', () => {
  const picks = {
    a: { existsFrom: 'cms' },
    b: { existsFrom: 'cms' },
    gone: { existsFrom: 'cms' },
  } as const

  it('writes the map in one step', async () => {
    const held = state([])
    const order = {
      differences: [difference('a'), difference('b')],
      picks,
      label: 's',
      onProgress: vi.fn(),
    }
    const outcome = await sendMapSync(CMS, () => held, order)
    expect(outcome).toEqual({ refusals: [], stopped: null, written: new Set(['a', 'b']) })
    expect(held.editPolities).toHaveBeenCalledTimes(1)
    expect(CMS.sync.write).not.toHaveBeenCalled()
  })

  it('writes one by one when the map refuses the whole, and says which it refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const held = state(['b'])
    const differences = [difference('a'), difference('b'), difference('gone')]
    const outcome = await sendMapSync(CMS, () => held, {
      differences,
      picks,
      label: 's',
      onProgress: vi.fn(),
    })
    expect(outcome.refusals.map(({ polity, reason }) => [polity, reason])).toEqual([
      ['gone', null],
      ['b', null],
    ])
    expect(outcome.written).toEqual(new Set(['a']))
  })
})
