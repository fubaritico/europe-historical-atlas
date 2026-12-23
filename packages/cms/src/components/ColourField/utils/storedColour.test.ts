import { afterEach, describe, expect, it, vi } from 'vitest'

import { pickedColour, storedColour } from './storedColour'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('a colour between the base and the picker', () => {
  it.each(['#0768f0', '#ac95ac', '#000000', '#ffffff', 'none', null])('keeps %s', (stored) => {
    expect(storedColour(pickedColour(stored))).toBe(stored)
  })

  it('reads an empty field as no choice', () => {
    expect(pickedColour('')).toBeNull()
    expect(pickedColour(undefined)).toBeNull()
  })

  it('drops the opacity, which a map’s colour has not', () => {
    expect(storedColour({ h: 0, s: 0, v: 0, a: 0.5 })).toBe('#000000')
  })

  it('opens empty on a text that is no colour, and says so', () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(pickedColour('bleu')).toBeNull()
    expect(said).toHaveBeenCalledWith(expect.stringContaining('bleu'))
  })
})
