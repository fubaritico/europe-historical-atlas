import { describe, expect, it } from 'vitest'

import { registeredSourceSchema } from '@europe-historical-atlas/core/data/contentFormat'

import { toRegisteredSource } from './docRecords'

describe('toRegisteredSource', () => {
  describe('happy path', () => {
    it('writes a source with what its own page says of it', () => {
      const source = toRegisteredSource({
        id: 12,
        title: 'Povijest Hrvata',
        author: 'Ferdo Šišić',
        url: 'https://archive.org/details/povijest',
        publisher: 'Matica hrvatska',
        editionYear: 1925,
        kind: 'scholarly',
        licence: 'public-domain',
        copyOf: [],
      })
      expect(source).toEqual({
        id: '12',
        title: 'Povijest Hrvata',
        author: 'Ferdo Šišić',
        url: 'https://archive.org/details/povijest',
        publisher: 'Matica hrvatska',
        editionYear: 1925,
        kind: 'scholarly',
        licence: 'public-domain',
        copyOf: [],
      })
      expect(registeredSourceSchema.safeParse(source).success).toBe(true)
    })
  })

  describe('variants', () => {
    it('names the sources it repeats by their id, resolved or not', () => {
      const { copyOf } = toRegisteredSource({
        id: 3,
        title: 'Carte',
        copyOf: [7, { id: 9, title: 'Atlas' }, '11'],
      })
      expect(copyOf).toEqual(['7', '9', '11'])
    })
  })

  describe('managed errors', () => {
    // The base's own option is written as it is: the content's schema is what refuses one the format does not know.
    it('lets a kind the format does not know through to the schema, which refuses it', () => {
      const source = toRegisteredSource({ id: 1, title: 'X', kind: 'pamphlet' })
      expect(registeredSourceSchema.safeParse(source).success).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — a pure mapping of a record already read; nothing asynchronous, nothing thrown here.
    it('reads a field the base left out as unset', () => {
      expect(toRegisteredSource({ id: 1, title: 'X' })).toMatchObject({
        author: null,
        url: null,
        publisher: null,
        editionYear: null,
        kind: null,
        licence: null,
        copyOf: [],
      })
    })
  })

  describe('edge cases', () => {
    it('reads an empty publisher as none', () => {
      expect(toRegisteredSource({ id: 1, title: 'X', publisher: '  ' }).publisher).toBeNull()
    })
  })
})
