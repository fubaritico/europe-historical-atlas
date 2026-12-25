import { useField, useForm, useFormFields } from '@payloadcms/ui'

import { useFillMoment } from '../../../fields/useFillMoment'
import { isBlank } from '../utils/proposals'

import type { HeldMoment, HeldTerritory, Proposal } from '../utils/proposals'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/** The territory's form, as this block reads and writes it. */
export interface TerritoryFields {
  /** What the Wikidata field holds. */
  wikidata: unknown
  /** What the form holds of what Wikidata may give. */
  held: HeldTerritory
  /** Write an id into the Wikidata field. */
  setWikidata: (id: string) => void
  /** Whether the Wikidata field holds this id right now, whatever was typed since the last render. */
  holdsId: (id: string) => boolean
  /** Take a value of Wikidata's. */
  take: (proposal: Proposal) => void
  /**
   * Write one end of the territory's existence where the form holds nothing of it: a date entered from a book is never
   * written over, its « Reprendre » is there for that (the dev, 2026-12-25).
   * Answers whether it wrote.
   */
  fillIfEmpty: (group: 'existsFrom' | 'existsTo', moment: HistoricalMoment) => boolean
}

/**
 * One end of the territory's existence, as the form holds it.
 * @param group - `existsFrom` or `existsTo`
 * @returns its year, month, day, « vers » and margin
 */
function useHeldMoment(group: 'existsFrom' | 'existsTo'): HeldMoment {
  const year = useFormFields(([fields]) => fields[`${group}.year`]?.value)
  const month = useFormFields(([fields]) => fields[`${group}.month`]?.value)
  const day = useFormFields(([fields]) => fields[`${group}.day`]?.value)
  const circa = useFormFields(([fields]) => fields[`${group}.circa`]?.value)
  const margin = useFormFields(([fields]) => fields[`${group}.margin`]?.value)
  return { year, month, day, circa, margin }
}

/**
 * The territory's form.
 * @returns what it holds, and how to write in it
 */
export function useTerritoryFields(): TerritoryFields {
  const wikidata = useField<string>({ path: 'wikidata' })
  const name = useField<string>({ path: 'name' })
  const existsFrom = useHeldMoment('existsFrom')
  const existsTo = useHeldMoment('existsTo')
  const fillMoment = useFillMoment()
  const { getField } = useForm()

  return {
    wikidata: wikidata.value,
    held: { name: name.value, existsFrom, existsTo },
    setWikidata: (id) => {
      wikidata.setValue(id)
    },
    holdsId: (id) => String(getField('wikidata').value).trim() === id,
    take: (proposal) => {
      if (proposal.field === 'name') name.setValue(proposal.value)
      else fillMoment(proposal.field, proposal.value)
    },
    fillIfEmpty: (group, moment) => {
      // Read live: the date may have been typed while Wikidata was answering
      const parts = ['year', 'month', 'day'].map((part) => getField(`${group}.${part}`).value)
      const empty = parts.every(isBlank)
      if (empty) fillMoment(group, moment)
      return empty
    },
  }
}
