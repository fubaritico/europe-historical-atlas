import { describe, expect, it } from 'vitest'

import { notASubjectOf } from './wikidataSubject'

describe('notASubjectOf', () => {
  it.each([
    [['Q4167836'], 'category'],
    [['Q4167410'], 'disambiguation'],
    [['Q13406463'], 'list'],
    [['Q154547', 'Q5'], 'person'],
    [['Q154547'], null],
    [[], null],
  ])('reads %o as %s', (kinds, expected) => {
    expect(notASubjectOf(kinds)).toBe(expected)
  })
})
