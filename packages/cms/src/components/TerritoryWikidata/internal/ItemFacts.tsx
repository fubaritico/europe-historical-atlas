import { momentText } from '../utils/momentText'

import { ProposalLine } from './ProposalLine'

import type { WikidataTerritory } from '../../../wikidata/wikidataTerritory'
import type { Proposal } from '../utils/proposals'

/** What the facts need. */
interface ItemFactsProps {
  /** The id the form holds. */
  asked: string
  /** What Wikidata says. */
  item: WikidataTerritory
  /** What it gives, beside what the form holds. */
  proposals: readonly Proposal[]
  /** Take one of them. */
  onTake: (proposal: Proposal) => void
}

/** The Wikipedias linked, in the order they show. */
const ARTICLES = [
  ['fr', 'Wikipédia en français'],
  ['en', 'Wikipédia en anglais'],
] as const

/**
 * An item's years: « 4 mars 1386 – 1er juillet 1569 », a « ? » for the end Wikidata does not give.
 * @param item - the item
 * @returns the sentence
 */
function yearsOf(item: WikidataTerritory): string {
  const { existsFrom, existsTo } = item
  if (existsFrom === null && existsTo === null) return 'Wikidata ne donne pas ses dates.'
  const ends = [existsFrom, existsTo].map((end) => (end === null ? '?' : momentText(end)))
  return `Dates : ${ends.join(' – ')}${item.datedByDescription ? ', lues dans sa description' : ''}`
}

/**
 * What Wikidata says of the territory's id, and one line for each value it gives.
 * @param props - the item, the proposals and the click
 * @param props.asked
 * @param props.item
 * @param props.proposals
 * @param props.onTake
 * @returns the facts
 */
export function ItemFacts({ asked, item, proposals, onTake }: ItemFactsProps) {
  return (
    <div className="territory-wikidata__facts">
      <p>
        <strong>{item.label ?? item.wikidata}</strong>
        {item.description !== null && <span> — {item.description}</span>}
        {item.vassalState && <span> · un État vassal</span>}
      </p>
      <p>{yearsOf(item)}</p>
      {item.wikidata !== asked && (
        <p>
          Wikidata a fusionné {asked} dans {item.wikidata}.
        </p>
      )}
      <p className="territory-wikidata__links">
        {ARTICLES.map(([language, words]) => {
          const address = item.wikipedia[language]
          return address === null ? null : (
            <a key={language} href={address} target="_blank" rel="noreferrer">
              {words}
            </a>
          )
        })}
        <a href={`https://www.wikidata.org/wiki/${item.wikidata}`} target="_blank" rel="noreferrer">
          Wikidata
        </a>
      </p>
      {proposals.map((proposal) => (
        <ProposalLine key={proposal.field} proposal={proposal} onTake={onTake} />
      ))}
    </div>
  )
}
