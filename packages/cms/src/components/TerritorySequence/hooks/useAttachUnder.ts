import { toast } from '@payloadcms/ui'
import { useRef, useState } from 'react'

import { attachUnderClient } from '../utils/attachUnderClient'

import type { UnderResult } from '../../../authorityElements/attachCitiesUnder'
import type { ValueWithRelation } from 'payload'

/** What the attachment of cities holds and does. */
export interface AttachUnderState {
  /** The cities chosen, as Payload's field holds them. */
  readonly places: ValueWithRelation[]
  /** Choose the cities. */
  readonly setPlaces: (places: ValueWithRelation[]) => void
  /** What became of each city at the last attachment. */
  readonly results: UnderResult[]
  /** Whether an attachment runs. */
  readonly running: boolean
  /** Attach the cities chosen at a year. */
  readonly attach: (year: number) => Promise<void>
}

/**
 * Put the cities chosen under a territory's authority. A second click before the screen greys the button is held by a
 * ref and said on the console; a refusal is said in a toast, the choice kept.
 * @param territory - the territory, by id
 * @param onAttached - called once cities were attached, for the page to read them again
 * @returns the state and the gesture
 */
export function useAttachUnder(
  territory: number | string,
  onAttached: () => void
): AttachUnderState {
  const [places, setPlaces] = useState<ValueWithRelation[]>([])
  const [results, setResults] = useState<UnderResult[]>([])
  const [running, setRunning] = useState(false)
  const inFlight = useRef(false)

  const attach = async (year: number) => {
    if (inFlight.current) {
      console.warn('[CMS] « Rattacher » clicked while an attachment runs: ignored')
      return
    }
    inFlight.current = true
    setRunning(true)
    try {
      const answer = await attachUnderClient(
        territory,
        year,
        places.map((place) => place.value)
      )
      if (!answer.ok) {
        toast.error(answer.message)
        return
      }
      setResults(answer.results)
      setPlaces([])
      onAttached()
    } finally {
      inFlight.current = false
      setRunning(false)
    }
  }

  return { places, setPlaces, results, running, attach }
}
