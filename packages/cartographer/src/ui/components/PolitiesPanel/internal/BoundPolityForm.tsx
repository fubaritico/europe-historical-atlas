import { useCmsAddition } from '../../../hooks/useCmsAddition'
import { useLiveTerritories } from '../../../hooks/useLiveTerritories'
import { useTranslation } from '../../../hooks/useTranslation'
import { useWikidataItem } from '../../../hooks/useWikidataItem'
import { rankWarnings } from '../../../utils/rankWarnings'
import { territoryOptions } from '../../../utils/territoryOptions'
import { territoryProposals } from '../../../utils/territoryProposals'
import { wikidataViewOf } from '../../../utils/wikidataView'
import { POLITY_FORM_MESSAGES, PolityForm } from '../../PolityForm'
import { usePolityDraft } from '../hooks/usePolityDraft'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** What the form is bound to. */
export interface BoundPolityFormProps {
  /** The store the polity is created or changed in, and the Pen aimed through. */
  store: CartographerStoreHook
  /** The polity to change, or `null` to create one; read when the form mounts. */
  editing: YearPolity | null
  /** The dialogue's title, written at the form's head. */
  title: string
  /** Called once the form is done, validated or cancelled. */
  onClose: () => void
  /** Where Wikidata is read from, for the panel under the Wikidata field (CARTO-243). */
  wikidata: WikidataSource
}

/**
 * The polity's form bound to the store, mounted only while its dialogue is open (`PolityDialog`): its draft, the
 * suzerains and territories to choose from, what Wikidata says, and what validating it does.
 * @param props - the store, the polity edited if any, the title, how it closes, and Wikidata
 * @param props.store - the store the polity is created or changed in, and the Pen aimed through
 * @param props.editing - the polity to change, or `null` to create one
 * @param props.title - the dialogue's title
 * @param props.onClose - called once the form is done, validated or cancelled
 * @param props.wikidata - where Wikidata is read from
 * @returns the form
 */
export function BoundPolityForm({
  store,
  editing,
  title,
  onClose,
  wikidata,
}: BoundPolityFormProps) {
  // Store
  const territories = store((state) => state.territories)

  // Context
  const form = useTranslation(POLITY_FORM_MESSAGES)

  // State
  const { draft, close, ...rest } = usePolityDraft(store, editing, onClose)
  const reading = useWikidataItem(wikidata, draft.wikidata)
  const stale = useLiveTerritories(store, draft.territory === null)

  // Derived
  const { document } = store.getState()
  const others = document.polities.filter((polity) => polity.id !== editing?.id)
  const warnings = rankWarnings(draft, editing?.id ?? null, document.polities)
  const proposals = territoryProposals(
    draft,
    territories.find(({ id }) => String(id) === draft.territory)
  )
  const wikidataView = wikidataViewOf(reading, draft, document.year, others)

  const options = territoryOptions(territories, (values) => form('territoryLabel', values))

  // Handlers
  const addToCms = useCmsAddition(store, draft, wikidataView, rest.onField, stale)

  // Render
  return (
    <PolityForm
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
