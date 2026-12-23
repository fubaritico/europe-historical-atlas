import { describe, expect, it } from 'vitest'

import { validateColour } from './colour'

describe('validateColour', () => {
  it.each(['#0768f0', '#0768F0', 'none', '', null, undefined])('accepts %s', (value) => {
    expect(validateColour(value)).toBe(true)
  })

  it.each(['0768f0', '#07f', '#0768f0ff', 'bleu'])(
    'refuses %s, which no map could read',
    (value) => {
      expect(validateColour(value)).toContain('#1976d2')
    }
  )
})
