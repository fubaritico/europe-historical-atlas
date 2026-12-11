import { describe, expect, it } from 'vitest'

import { SOURCE_KINDS, SOURCE_LICENCES } from '@europe-historical-atlas/core/data/contentFormat'

import { Sources } from './Sources'

import type { Field } from 'payload'

/**
 * Every field of a list, the ones a row lays out included.
 * @param fields - the collection's fields
 * @returns them, flattened
 */
function flatten(fields: readonly Field[]): Field[] {
  return fields.flatMap((field) => (field.type === 'row' ? flatten(field.fields) : [field]))
}

/**
 * The values a select of the sources offers.
 * @param name - the select's name
 * @returns its values, in its order
 */
function optionsOf(name: string): string[] {
  const field = flatten(Sources.fields).find(
    (candidate) => 'name' in candidate && candidate.name === name
  )
  if (field?.type !== 'select') throw new Error(`no select named ${name}`)
  return field.options.map((option) => (typeof option === 'string' ? option : option.value))
}

describe('Sources', () => {
  describe('happy path', () => {
    it('offers exactly the kinds the export’s format reads', () => {
      expect(optionsOf('kind')).toEqual([...SOURCE_KINDS])
    })

    it('offers exactly the licences the export’s format reads', () => {
      expect(new Set(optionsOf('licence'))).toEqual(new Set(SOURCE_LICENCES))
    })
  })

  describe('variants', () => {
    it('files a map as a kind of its own', () => {
      expect(optionsOf('kind')).toContain('map')
    })

    it('offers the licences that forbid commercial use or changes', () => {
      expect(optionsOf('licence')).toEqual(
        expect.arrayContaining(['cc-by-nc', 'cc-by-nc-sa', 'cc-by-nd', 'cc-by-nc-nd'])
      )
    })
  })

  describe('managed errors', () => {
    it('checks the years a map shows when they are saved', () => {
      const fields = flatten(Sources.fields)
      const validated = fields.filter(
        (field) =>
          'name' in field &&
          ['depictsFrom', 'depictsTo'].includes(field.name) &&
          'validate' in field
      )
      expect(validated).toHaveLength(2)
    })
  })

  // L4: N/A — a configuration read once, no input from outside

  describe('edge cases', () => {
    it('offers no licence twice', () => {
      const licences = optionsOf('licence')
      expect(new Set(licences).size).toBe(licences.length)
    })
  })
})
