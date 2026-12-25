import { Button } from '@payloadcms/ui'

import type { Proposal } from '../utils/proposals'

/** What a proposal's line needs. */
interface ProposalLineProps {
  /** The value Wikidata gives. */
  proposal: Proposal
  /** Take it. */
  onTake: (proposal: Proposal) => void
}

/**
 * A value Wikidata gives, and the button that takes it. **Once taken, the button stays, inert, and says « D'accord »**: the
 * element holding the keyboard's focus is not removed from under it — as in the Cartographer's form.
 * @param props - the proposal and the click
 * @param props.proposal
 * @param props.onTake
 * @returns the line
 */
export function ProposalLine({ proposal, onTake }: ProposalLineProps) {
  const { label, shown, held, agrees } = proposal
  const verb = agrees ? 'D’accord' : 'Reprendre'
  return (
    <p className="territory-wikidata__proposal">
      <span>
        {label} : {shown}
        {held !== null && !agrees && ` (la fiche dit : ${held})`}
      </span>
      <Button
        buttonStyle="secondary"
        size="small"
        margin={false}
        extraButtonProps={agrees ? { 'aria-disabled': 'true' } : {}}
        aria-label={`${verb} « ${label} » : ${shown}`}
        onClick={() => {
          if (!agrees) onTake(proposal)
        }}
      >
        {verb}
      </Button>
    </p>
  )
}
