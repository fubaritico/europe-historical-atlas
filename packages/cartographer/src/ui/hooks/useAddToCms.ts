import { useState } from 'react'

import { POLITY_FORM_MESSAGES } from '../components/PolityForm'
import { failAddition, settleAddition } from '../utils/settleAddition'

import { useAdditionRefs } from './useAdditionRefs'
import { useTranslation } from './useTranslation'

import type { TerritoryAdded, TerritoryToAdd } from '../../persistence/cmsTerritory'
import type { AddToCmsProps, PolityFormField } from '../components/PolityForm'
import type { AddToCmsOffer } from '../utils/addToCmsOffer'
import type { CmsChannel } from '../utils/cmsChannel'
import type { AdditionSink } from '../utils/settleAddition'

/** The form « Ajouter au CMS » reads and writes. */
export interface AdditionForm {
  /** Its Wikidata field, as typed. */
  item: string
  /** Whether a write to the CMS is on its way, and how to say it: the store's, so a dialogue opened again knows. */
  pending: { sending: boolean; setSending: (sending: boolean) => void }
  /** What it shows over the button: the records of a like name, and the English name to type. */
  over: Pick<AddToCmsProps, 'similar' | 'nameEn'>
  /**
   * Writes a field of the form.
   * @param field - the field
   * @param value - its value
   */
  onField: (field: PolityFormField, value: string | null) => void
  /**
   * A territory was created in the CMS — even when the dialogue closed before the answer.
   * @param id - the number the CMS gave it
   * @param territory - what was sent
   */
  onCreated: (id: number, territory: TerritoryToAdd) => void
}

/**
 * « Ajouter au CMS » from the polity's dialogue (CARTO-498, the flow offline) — the binding: it sends the territory
 * through the channel, waits, and writes the number the CMS answered into the form's « Territoire du CMS », as a
 * choice in the list would (saved with the polity at OK, like every field of the dialogue).
 *
 * **What the author is told**: the outcome under the button — created, found, or why nothing was written; a session the
 * CMS refused also opens the session's dialogue, to sign in again (`channel.sessionLost`), and a CMS
 * that does not answer the alarm dialogue (`channel.report`, topic `cms`). A failure
 * of the dev server itself (the network, a throw) is a `console.error` and the same refusal on screen
 * (`rules/error-handling.md`).
 * @param channel - how the chrome reaches the CMS
 * @param offer - what the form offers, `addToCmsOffer`'s
 * @param form - the form it writes to
 * @returns what the form shows, or `null` online, where the chrome writes no CMS
 */
export function useAddToCms(
  channel: CmsChannel,
  offer: AddToCmsOffer,
  form: AdditionForm
): AddToCmsProps | null {
  // Context
  const t = useTranslation(POLITY_FORM_MESSAGES)

  // Refs
  const { open, offeredNow } = useAdditionRefs(offer.kind === 'linked' ? null : form.item.trim())

  // State
  const [outcome, setOutcome] = useState<TerritoryAdded | null>(null)

  // Derived
  const { sending, setSending } = form.pending

  // Return
  if (channel.mode === 'online') return null

  // Handlers
  const onAdd = () => {
    if (offer.kind !== 'ready' || sending) {
      console.warn(
        '[Cartographer] « Ajouter au CMS » declined: nothing ready to add, or a creation is on its way'
      )
      return
    }
    setSending(true)
    setOutcome(null)
    const { territory } = offer
    const sent = territory.wikidata ?? ''
    const sink: AdditionSink = {
      open: () => open.current,
      offeredNow: () => offeredNow.current,
      sessionLost: channel.sessionLost,
      cmsOffline: () => {
        channel.report({ tone: 'alarm', topic: 'cms', text: t('cmsOffline') })
      },
      created: (id) => {
        form.onCreated(id, territory)
      },
      onField: form.onField,
      setSending,
      setOutcome,
    }
    channel.territories.add(territory).then(
      (result) => {
        settleAddition(result, sent, sink)
      },
      (error: unknown) => {
        failAddition(error, sink)
      }
    )
  }

  // Return
  return { ...form.over, offer, sending, outcome, pageOf: channel.pageOf, onAdd }
}
