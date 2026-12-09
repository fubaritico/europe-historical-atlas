import { describe, expect, it } from 'vitest'

import { readBatchFile } from './batchFile'

/**
 * A file of operations, as text.
 * @param operations - the operations
 * @returns the file's content
 */
function file(...operations: unknown[]): string {
  return JSON.stringify({ operations })
}

// The dev, 2026-11-28: one file, every gesture of the MCP, a refusal alone never stopping the others.
describe('readBatchFile', () => {
  describe('happy path', () => {
    it('reads the four gestures, in the file’s order', () => {
      const ops = readBatchFile(
        file(
          { op: 'find', collection: 'places', where: { wikidata: { equals: 'Q90' } } },
          { op: 'create', collection: 'sources', data: { title: 'Brunel' }, ref: 'brunel' },
          { op: 'update', collection: 'titles', id: 12, data: { sovereign: true } },
          { op: 'trash', collection: 'place-periods', id: { $ref: 'brunel' } }
        )
      )

      expect(ops.map((each) => ('op' in each ? each.op.op : each.refusal))).toEqual([
        'find',
        'create',
        'update',
        'trash',
      ])
    })
  })

  describe('variants', () => {
    it('reads a creation with its own key, or with none', () => {
      const ops = readBatchFile(
        file(
          { op: 'create', collection: 'titles', data: {}, match: { label: { equals: 'x' } } },
          { op: 'create', collection: 'titles', data: {}, match: false }
        )
      )

      expect(ops.every((each) => 'op' in each)).toBe(true)
    })

    // 2026-12-10: the events opened to the command — created and changed, in French then in English, never binned.
    it('reads an event created and changed in English, and refuses to put one in the bin', () => {
      const ops = readBatchFile(
        file(
          { op: 'create', collection: 'events', data: { title: 'Sacre' }, ref: 'sacre' },
          {
            op: 'update',
            collection: 'events',
            id: { $ref: 'sacre' },
            locale: 'en',
            data: { title: 'Coronation' },
          },
          { op: 'trash', collection: 'events', id: 3 }
        )
      )

      expect(ops.map((each) => ('op' in each ? each.op.op : 'refused'))).toEqual([
        'create',
        'update',
        'refused',
      ])
    })

    it('reads a find in English, its page and its bin', () => {
      const [read] = readBatchFile(
        file({
          op: 'find',
          collection: 'people',
          locale: 'en',
          limit: 5,
          page: 2,
          depth: 1,
          trash: true,
        })
      )

      expect(read !== undefined && 'op' in read).toBe(true)
    })
  })

  describe('managed errors', () => {
    it('refuses an operation alone, keeping the others', () => {
      const ops = readBatchFile(
        file({ op: 'delete', collection: 'places', id: 3 }, { op: 'find', collection: 'places' })
      )

      expect(ops[0]).toMatchObject({
        index: 0,
        refusal: expect.stringContaining('find, create') as unknown,
      })
      expect(ops[1]).toMatchObject({ index: 1, op: { op: 'find' } })
    })

    it('refuses a collection the MCP never reached', () => {
      const [read] = readBatchFile(file({ op: 'find', collection: 'users' }))

      expect(read).toMatchObject({ refusal: expect.stringContaining('collection') as unknown })
    })

    it('refuses to put a register in the bin, as over MCP', () => {
      const [read] = readBatchFile(file({ op: 'trash', collection: 'people', id: 4, ref: 'p' }))

      expect(read).toMatchObject({
        refusal: expect.stringContaining('cms:merge') as unknown,
        ref: 'p',
      })
    })

    it('refuses an update without an id, or without data', () => {
      const ops = readBatchFile(
        file(
          { op: 'update', collection: 'titles', data: {} },
          { op: 'update', collection: 'titles', id: 2 }
        )
      )

      expect(ops.map((each) => 'refusal' in each)).toEqual([true, true])
    })

    it('refuses a creation whose match is neither a filter nor false', () => {
      const [read] = readBatchFile(
        file({ op: 'create', collection: 'titles', data: {}, match: true })
      )

      expect(read).toMatchObject({ refusal: expect.stringContaining('match') as unknown })
    })

    it('refuses a find whose limit is not a whole number', () => {
      const [read] = readBatchFile(file({ op: 'find', collection: 'titles', limit: 0.5 }))

      expect(read).toMatchObject({ refusal: expect.stringContaining('limit') as unknown })
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a file that is not JSON, the base untouched', () => {
      expect(() => readBatchFile('{ operations: ')).toThrow('pas du JSON')
    })

    it('refuses a file with no list of operations', () => {
      expect(() => readBatchFile('[]')).toThrow('{ "operations"')
    })

    it('refuses a name given to two operations — a citation would be ambiguous', () => {
      expect(() =>
        readBatchFile(
          file(
            { op: 'find', collection: 'places', ref: 'x' },
            { op: 'find', collection: 'places', ref: 'x' }
          )
        )
      ).toThrow('« x »')
    })
  })

  describe('edge cases', () => {
    it('reads an empty list as nothing to do', () => {
      expect(readBatchFile(file())).toEqual([])
    })

    it('refuses an id that is no whole positive number', () => {
      const [read] = readBatchFile(file({ op: 'trash', collection: 'places', id: -1 }))

      expect(read).toMatchObject({ refusal: expect.stringContaining('id') as unknown })
    })

    it('refuses a line that is not an object', () => {
      expect(readBatchFile(file('find'))[0]).toMatchObject({
        refusal: expect.stringContaining('objet') as unknown,
      })
    })
  })
})
