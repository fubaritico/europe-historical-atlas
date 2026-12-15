import { describe, expect, it } from 'vitest'

import { filterPaths, isKeptPath, sourcePathFault } from './sourceAddress'

const ABSOLUTE = '/Volumes/Acer/atlas-historien/atlas et livres/livres/a'

describe('sourceAddress', () => {
  describe('happy path', () => {
    it('keeps an absolute path and a link', () => {
      expect([ABSOLUTE, 'https://archive.org/x'].map(isKeptPath)).toEqual([true, true])
    })

    it('reads a source written and looked for by its absolute path', () => {
      expect(
        sourcePathFault({
          collection: 'sources',
          data: { meta: { path: ABSOLUTE } },
          match: { 'meta.path': { equals: ABSOLUTE } },
        })
      ).toBeNull()
    })
  })

  describe('variants', () => {
    it('reads the addresses under equals, in, a bare value, and, or', () => {
      expect(
        filterPaths({
          or: [{ 'meta.path': { equals: 'a' } }, { and: [{ 'meta.path': { in: ['b', 'c'] } }] }],
          'meta.path': 'd',
        })
      ).toEqual(['a', 'b', 'c', 'd'])
    })

    it('leaves a fragment searched with like or contains alone — a search, not a key', () => {
      expect(filterPaths({ 'meta.path': { like: 'livres/', contains: 'livres' } })).toEqual([])
    })

    it('leaves another collection alone', () => {
      expect(sourcePathFault({ collection: 'places', data: { meta: { path: 'x' } } })).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('refuses a relative path written in the data', () => {
      expect(
        sourcePathFault({ collection: 'sources', data: { meta: { path: 'livres/a' } } })
      ).toContain('« livres/a » est relatif')
    })

    it('refuses a relative path in a key, the data absolute', () => {
      expect(
        sourcePathFault({
          collection: 'sources',
          data: { meta: { path: ABSOLUTE } },
          match: { 'meta.path': { in: [ABSOLUTE, 'livres/a'] } },
        })
      ).toContain('« livres/a »')
    })

    it('refuses a relative path in a reading’s filter', () => {
      expect(
        sourcePathFault({ collection: 'sources', where: { 'meta.path': { equals: 'livres/b' } } })
      ).toContain('« livres/b »')
    })
  })

  describe('unmanaged errors', () => {
    it('reads a source with no data, no key and no filter as nothing to refuse', () => {
      expect(sourcePathFault({ collection: 'sources' })).toBeNull()
    })

    it('ignores a meta.path that is not text', () => {
      expect(sourcePathFault({ collection: 'sources', data: { meta: { path: 4 } } })).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('takes a word followed by a colon without slashes for a relative path', () => {
      expect(isKeptPath('C:livres')).toBe(false)
    })

    it('refuses an empty path, which no source keeps', () => {
      expect(isKeptPath('')).toBe(false)
    })
  })
})
