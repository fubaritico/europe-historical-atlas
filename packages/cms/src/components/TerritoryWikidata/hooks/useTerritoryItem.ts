import { useEffect, useState } from 'react'

import { WIKIDATA_ID } from '@europe-historical-atlas/core/data/wikidataId'

import { fetchTerritory } from '../../WikidataLookup/lookupClient'

import type { WikidataTerritory } from '../../../wikidata/wikidataTerritory'
import type { LookupAnswer } from '../../WikidataLookup/lookupClient'

/** How long after the last keystroke the item is read, in milliseconds — the Cartographer's own delay. */
export const READ_DELAY_MS = 400

/** Where the reading of the id stands. */
export type ItemReading =
  | { kind: 'none' }
  | { kind: 'reading' }
  | { kind: 'failed'; message: string }
  | { kind: 'found'; item: WikidataTerritory }

/** An answer, kept with the question it is for. */
interface Answer {
  /** The id and the attempt asked. */
  question: string
  /** What came back. */
  answer: LookupAnswer<WikidataTerritory>
}

/**
 * Read the item the form's Wikidata field names, a moment after the contributor stops typing. Where it stands is
 * derived — the last answer is for this question, or it is not —, so a slow answer never stands for another id.
 * @param typed - what the field holds
 * @returns where the reading stands, and how to ask again after a failure
 */
export function useTerritoryItem(typed: unknown): { reading: ItemReading; retry: () => void } {
  const [answered, setAnswered] = useState<Answer | null>(null)
  const [attempt, setAttempt] = useState(0)
  const id = typeof typed === 'string' ? typed.trim() : ''
  const valid = WIKIDATA_ID.test(id)
  const question = `${id}/${String(attempt)}`

  useEffect(() => {
    if (!valid) return undefined
    let current = true
    const timer = window.setTimeout(() => {
      // Never rejects: `lookupClient` turns every failure into the sentence to show, and logs it
      void fetchTerritory(id).then((answer) => {
        if (current) setAnswered({ question, answer })
      })
    }, READ_DELAY_MS)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [id, valid, question])

  const retry = (): void => {
    setAttempt((count) => count + 1)
  }
  if (!valid) return { reading: { kind: 'none' }, retry }
  if (answered?.question !== question) return { reading: { kind: 'reading' }, retry }
  const { answer } = answered
  return {
    reading: answer.ok
      ? { kind: 'found', item: answer.data }
      : { kind: 'failed', message: answer.message },
    retry,
  }
}
