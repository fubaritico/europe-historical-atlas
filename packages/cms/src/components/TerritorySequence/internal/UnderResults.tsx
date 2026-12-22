import { underSentence } from '../utils/underSentence'

import type { UnderResult } from '../../../authorityElements/attachCitiesUnder'

/**
 * What became of each city at the last attachment, one sentence a city.
 * @param props - the results
 * @param props.results - what the operation answered for each city
 * @returns the region, holding the list once there is one
 */
export function UnderResults({ results }: { results: readonly UnderResult[] }) {
  // Present before the results arrive, so a screen reader says them when they do
  return (
    <div role="status">
      {results.length > 0 && (
        <ul aria-label="Ce qu’est devenue chaque ville">
          {results.map((result) => (
            <li key={String(result.place)}>{underSentence(result)}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
