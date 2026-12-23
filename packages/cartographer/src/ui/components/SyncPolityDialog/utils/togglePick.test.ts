import { describe, expect, it } from 'vitest'

import { togglePick } from './togglePick'

describe('togglePick', () => {
  it('ticks a side, and unticking it frees the field', () => {
    const ticked = togglePick({ rank: 'cms' }, 'name', 'map')
    expect(ticked).toEqual({ rank: 'cms', name: 'map' })
    expect(togglePick(ticked, 'name', 'map')).toEqual({ rank: 'cms' })
  })
})
