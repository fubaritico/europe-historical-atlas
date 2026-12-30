import { useCmsAddition } from '../../../hooks/useCmsAddition'
import { useLiveTerritories } from '../../../hooks/useLiveTerritories'
import { useTranslation } from '../../../hooks/useTranslation'
import { useWikidataItem } from '../../../hooks/useWikidataItem'
import { rankWarnings } from '../../../utils/rankWarnings'
import { territoryOptions } from '../../../utils/territoryOptions'
import { territoryProposals } from '../../../utils/territoryProposals'
import { wikidataViewOf } from '../../../utils/wikidataView'
import { TERRITORY_FORM_MESSAGES, TerritoryForm } from '../../TerritoryForm'
import { useTerritoryDraft } from '../hooks/useTerritoryDraft'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** What the form is bound to. */
export interface BoundTerritoryFormProps {
  /** The store the territory is created or changed in, and the Pen aimed through. */
  store: CartographerStoreHook
  /** The territory to change, or `null` to create one; read when the form mounts. */
  editing: YearTerritory | null
  /** The dialogue's title, written at the form's head. */
  title: string
  /** Called once the form is done, validated or cancelled. */
  onClose: () => void
  /** Where Wikidata is read from, for the panel under the Wikidata field (CARTO-243). */
  wikidata: WikidataSource
}

/**
 * The territory's form bound to the store, mounted only while its dialogue is open (`TerritoryDialog`): its draft, the
 * suzerains and records to choose from, what Wikidata says, and what validating it does.
 * @param props - the store, the territory edited if any, the title, how it closes, and Wikidata
 * @param props.store - the store the territory is created or changed in, and the Pen aimed through
 * @param props.editing - the territory to change, or `null` to create one
 * @param props.title - the dialogue's title
 * @param props.onClose - called once the form is done, validated or cancelled
 * @param props.wikidata - where Wikidata is read from
 * @returns the form
 */
export function BoundTerritoryForm({
  store,
  editing,
  title,
  onClose,
  wikidata,
}: BoundTerritoryFormProps) {
  // Store
  const records = store((state) => state.cmsTerritories)

  // Context
  const form = useTranslation(TERRITORY_FORM_MESSAGES)

  // State
  const { draft, close, ...rest } = useTerritoryDraft(store, editing, onClose)
  const reading = useWikidataItem(wikidata, draft.wikidata)
  const stale = useLiveTerritories(store, draft.cmsId === null)

  // Derived
  const { document } = store.getState()
  const others = document.territories.filter((territory) => territory.id !== editing?.id)
  const warnings = rankWarnings(draft, editing?.id ?? null, document.territories)
  const proposals = territoryProposals(
    draft,
    records.find(({ id }) => String(id) === draft.cmsId)
  )
  const wikidataView = wikidataViewOf(reading, draft, document.year, others)

  const options = territoryOptions(records, (values) => form('territoryLabel', values))

  // Handlers
  const addToCms = useCmsAddition(store, draft, wikidataView, rest.onField, stale)

  // Render
  return (
    <TerritoryForm
      // The draft's errors, its choices, its box « Montrer dans l'atlas » and its gestures, as the hook gives them
      {...rest}
      title={title}
      draft={draft}
      territories={options}
      rankWarnings={warnings}
      territoryProposals={proposals}
      addToCms={addToCms}
      idLocked={editing !== null}
      onCancel={close}
      wikidata={wikidataView}
      // Wikidata only ever writes on the author's click, through the same path as typing
      onUseWikidata={rest.onField}
    />
  )
}
