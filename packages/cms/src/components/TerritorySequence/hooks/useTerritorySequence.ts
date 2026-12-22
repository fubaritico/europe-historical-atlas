import { useCallback, useEffect, useState } from 'react'

import { readCitiesUnder, readElements } from '../utils/sequenceClient'

import type { CityUnder, ElementsAnswer, ReadAnswer } from '../utils/sequenceClient'

/** What the page knows of a territory; `null` while it is read. */
export interface TerritorySequenceState {
  /** Its elements « sous l'autorité de », or the sentence of a failed read. */
  readonly elements: ElementsAnswer | null
  /** The cities under its authority, or the sentence of a failed read. */
  readonly cities: ReadAnswer<CityUnder> | null
  /** Read both again, after a write. */
  readonly reload: () => void
}

/**
 * Reads a territory's sequence and its cities, and again after each write. What was read stays on screen until the new
 * answer; an answer that arrives after a newer question is dropped.
 * @param territory - the territory, by id
 * @returns what is known, and how to read again
 */
export function useTerritorySequence(territory: number | string): TerritorySequenceState {
  const [elements, setElements] = useState<ElementsAnswer | null>(null)
  const [cities, setCities] = useState<ReadAnswer<CityUnder> | null>(null)
  const [round, setRound] = useState(0)

  // Effects
  useEffect(() => {
    let current = true
    void readElements(territory).then((answer) => {
      if (current) setElements(answer)
    })
    void readCitiesUnder(territory).then((answer) => {
      if (current) setCities(answer)
    })
    return () => {
      current = false
    }
  }, [territory, round])

  const reload = useCallback(() => {
    setRound((before) => before + 1)
  }, [])

  return { elements, cities, reload }
}
