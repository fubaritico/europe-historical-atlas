import { describe, expect, it } from 'vitest'

import { idsWhere } from './idsWhere'

describe('idsWhere', () => {
  it('sends the ids as one parameter, and no id as an empty list', () => {
    expect(idsWhere([12, 30])).toEqual({ id: { in: '12,30' } })
    expect(idsWhere([])).toEqual({ id: { in: [] } })
  })

  it('keeps a list of two thousand ids whole, one parameter whatever its length', () => {
    const ids = Array.from({ length: 2000 }, (_, index) => index + 1)
    expect(String((idsWhere(ids).id as { in: unknown }).in).split(',')).toHaveLength(2000)
  })
})
