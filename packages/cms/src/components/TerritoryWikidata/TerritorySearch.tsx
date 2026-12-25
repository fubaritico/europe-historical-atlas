'use client'

import { Button } from '@payloadcms/ui'

import { CandidateList } from '../CandidateList/CandidateList'

import { useChosenItem } from './hooks/useChosenItem'
import { useTerritoryFields } from './hooks/useTerritoryFields'
import { useTerritorySearch } from './hooks/useTerritorySearch'

/**
 * The button beside a territory's name (CMS-803), the same as beside a place's: search Wikidata for the name, offer the
 * items it may mean, and fill the id and the empty dates from the one chosen, saying what was filled.
 * @returns the button, and under it the choice or the sentence
 */
export function TerritorySearch() {
  const fields = useTerritoryFields()
  const { state, search, choose } = useTerritorySearch(useChosenItem(fields))
  const busy = state.kind === 'busy'

  return (
    <div className="wikidata-lookup">
      <Button
        buttonStyle="secondary"
        size="medium"
        disabled={busy}
        onClick={() => {
          void search(fields.held.name)
        }}
      >
        {busy ? 'Recherche…' : 'Chercher dans Wikidata'}
      </Button>
      {state.kind === 'choose' && (
        <CandidateList
          candidates={state.candidates}
          onChoose={({ id }) => {
            void choose(id)
          }}
        />
      )}
      {/* Always there: a region inserted already full is often not announced */}
      <div role="status">
        {state.kind === 'said' && (
          <p className={`wikidata-lookup__message wikidata-lookup__message--${state.tone}`}>
            {state.message}
          </p>
        )}
      </div>
    </div>
  )
}
