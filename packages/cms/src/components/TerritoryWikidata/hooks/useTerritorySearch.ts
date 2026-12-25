import { useState } from 'react'

import { fetchCandidates } from '../../WikidataLookup/lookupClient'

import type { WikidataCandidate } from '../../../wikidata/wikidataPlace'

/** Where the search by name stands. */
export type SearchState =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'choose'; candidates: WikidataCandidate[] }
  | { kind: 'said'; message: string; tone: 'info' | 'error' }

/** The search and its steps. */
export interface TerritorySearch {
  /** Where it stands. */
  state: SearchState
  /** Search the items a name may mean. */
  search: (name: unknown) => Promise<void>
  /** Take an item of the list, by its id, and say what it filled. */
  choose: (id: string) => Promise<void>
}

/**
 * Search Wikidata for the items a territory's name may mean, and fill the form from the one chosen.
 * @param fill - fills the form from an item, and says what it filled
 * @returns the search
 */
export function useTerritorySearch(fill: (id: string) => Promise<string>): TerritorySearch {
  const [state, setState] = useState<SearchState>({ kind: 'idle' })

  const search = async (name: unknown): Promise<void> => {
    if (typeof name !== 'string' || name.trim() === '') {
      setState({ kind: 'said', message: 'Écrivez d’abord un nom.', tone: 'info' })
      return
    }
    setState({ kind: 'busy' })
    const answer = await fetchCandidates(name)
    if (!answer.ok) setState({ kind: 'said', message: answer.message, tone: 'error' })
    else if (answer.data.length === 0)
      setState({ kind: 'said', message: `Aucun élément Wikidata pour « ${name} ».`, tone: 'info' })
    else setState({ kind: 'choose', candidates: answer.data })
  }
  const choose = async (id: string): Promise<void> => {
    setState({ kind: 'busy' })
    setState({ kind: 'said', message: await fill(id), tone: 'info' })
  }
  return { state, search, choose }
}
