import { useMemo } from 'react'

import { territoryNames } from '@europe-historical-atlas/core/data/similarTerritories'

import { addToCmsOffer } from '../utils/addToCmsOffer'
import { createdTerritory } from '../utils/createdTerritory'
import { resemblingRecords } from '../utils/resemblingRecords'

import { useAddToCms } from './useAddToCms'
import { useCmsChannel } from './useCmsChannel'

import type { CartographerStoreHook } from '../../state/store'
import type { AddToCmsProps, TerritoryFormField } from '../components/TerritoryForm'
import type { TerritoryDraft } from '../utils/territoryDraft'
import type { WikidataView } from '../utils/wikidataView'

/**
 * « Ajouter au CMS » for the territory a dialogue edits (CARTO-498, CARTO-794): what is offered and the record created put in the store's list — so the form names it at once, and finds it
 * later even when the dialogue is cancelled: with no Wikidata item, its number is all that identifies it.
 * @param store - the store holding the CMS's records
 * @param draft - the form's values
 * @param view - what Wikidata says about the item typed
 * @param onField - writes a field of the form
 * @param stale - whether the store's records may miss some: the CMS could not be read
 * @returns what the form shows, or `null` online
 */
export function useCmsAddition(
  store: CartographerStoreHook,
  draft: TerritoryDraft,
  view: WikidataView,
  onField: (field: TerritoryFormField, value: string | null) => void,
  stale: boolean
): AddToCmsProps | null {
  // Store
  const records = store((state) => state.cmsTerritories)
  const sending = store((state) => state.cmsSending)

  // Store actions
  const setSending = store((state) => state.setCmsSending)

  // Context
  const channel = useCmsChannel()

  // Derived
  // The CMS's two thousand names, prepared once: only the comparison follows the typing
  const names = useMemo(() => territoryNames(records), [records])

  // Return
  return useAddToCms(channel, addToCmsOffer(draft, view), {
    item: draft.wikidata,
    pending: { sending, setSending },
    over: {
      similar: {
        records: resemblingRecords(draft, view, names),
        stale: stale && draft.cmsId === null,
        onTie: (record) => {
          onField('cmsId', String(record))
        },
      },
    },
    onField,
    onCreated: (id, record) => {
      const { cmsTerritories: listed, setCmsTerritories } = store.getState()
      setCmsTerritories([...listed, createdTerritory(id, record)])
    },
  })
}
