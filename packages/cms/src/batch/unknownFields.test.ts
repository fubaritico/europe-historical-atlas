import { describe, expect, it } from 'vitest'

import { unknownPaths } from './unknownFields'

import type { Field } from 'payload'

/** A sheet's fields, reduced: a name, a row, a group, a list, blocks and tabs. */
const FIELDS: Field[] = [
  { name: 'place', type: 'relationship', relationTo: 'places' },
  { type: 'row', fields: [{ name: 'importance', type: 'text' }] },
  {
    name: 'date',
    type: 'group',
    fields: [{ name: 'start', type: 'group', fields: [{ name: 'year', type: 'number' }] }],
  },
  { name: 'lines', type: 'array', fields: [{ name: 'quotation', type: 'text' }] },
  {
    name: 'notes',
    type: 'blocks',
    blocks: [{ slug: 'note', fields: [{ name: 'text', type: 'text' }] }],
  },
  {
    type: 'tabs',
    tabs: [
      { label: 'Plain', fields: [{ name: 'showInAtlas', type: 'checkbox' }] },
      { name: 'meta', label: 'Meta', fields: [{ name: 'by', type: 'text' }] },
    ],
  },
]

describe('unknownPaths', () => {
  describe('happy path', () => {
    it('finds nothing unknown in data that names only fields', () => {
      expect(
        unknownPaths(
          {
            place: 3,
            importance: 'major',
            date: { start: { year: 1200 } },
            lines: [{ id: 'a', quotation: 'q' }],
            notes: [{ blockType: 'note', text: 't' }],
            showInAtlas: true,
            meta: { by: 'x' },
          },
          FIELDS
        )
      ).toEqual([])
    })
  })

  describe('variants', () => {
    it('names a misspelt field at the top, in a group, in a list, in a block and in a named tab', () => {
      expect(
        unknownPaths(
          {
            holdertitle: 9,
            date: { start: { yaer: 1200 } },
            lines: [{ quotation: 'q' }, { qoutation: 'q' }],
            notes: [{ blockType: 'note', txt: 't' }],
            meta: { author: 'x' },
          },
          FIELDS
        )
      ).toEqual([
        'holdertitle',
        'date.start.yaer',
        'lines.1.qoutation',
        'notes.0.txt',
        'meta.author',
      ])
    })
  })

  describe('managed errors', () => {
    it('names a block of a type the field does not have', () => {
      expect(unknownPaths({ notes: [{ blockType: 'map' }] }, FIELDS)).toEqual(['notes.0.blockType'])
    })
  })

  // L4: N/A — pure.

  describe('edge cases', () => {
    it('leaves a value that is not the field’s shape to Payload', () => {
      expect(unknownPaths({ date: 1200, lines: 'none' }, FIELDS)).toEqual([])
    })

    it('reads an unnamed tab’s fields at its parent’s level, never under it', () => {
      expect(unknownPaths({ Plain: { showInAtlas: true } }, FIELDS)).toEqual(['Plain'])
    })
  })
})
