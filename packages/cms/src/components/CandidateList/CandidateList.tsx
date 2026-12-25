import type { WikidataCandidate } from '../../wikidata/wikidataPlace'

/** What the list needs. */
interface CandidateListProps {
  /** The items a name may mean. */
  candidates: readonly WikidataCandidate[]
  /**
   * Take one of them.
   * @param candidate - the item chosen
   */
  onChoose: (candidate: WikidataCandidate) => void
}

/**
 * The Wikidata items a name may mean, one button each: its label, what it is, its id.
 * @param props - the items and what choosing one does
 * @param props.candidates
 * @param props.onChoose
 * @returns the list
 */
export function CandidateList({ candidates, onChoose }: CandidateListProps) {
  return (
    <ul className="wikidata-lookup__choices">
      {candidates.map((candidate) => (
        <li key={candidate.id}>
          <button
            type="button"
            className="wikidata-lookup__choice"
            onClick={() => {
              onChoose(candidate)
            }}
          >
            <strong>{candidate.label}</strong>
            {candidate.description !== null && <span> — {candidate.description}</span>}
            <span className="wikidata-lookup__id"> {candidate.id}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
