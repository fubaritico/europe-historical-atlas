import { useState } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { atlasBoxOf } from '../../../utils/atlasBox'
import {
  EMPTY_DRAFT,
  draftOf,
  rankChoices,
  readDraft,
  suzerainChoices,
  withId,
  withName,
  withRank,
  withStyle,
} from '../../../utils/territoryDraft'
import { TERRITORIES_PANEL_MESSAGES } from '../i18n'

import type { CartographerStoreHook } from '../../../../state/store'
import type { DraftError, DraftField, TerritoryDraft } from '../../../utils/territoryDraft'
import type { TerritoryFormField } from '../../TerritoryForm'
import type { TerritoriesPanelMessageKey } from '../i18n'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'
import type { ColorValue } from '@fubaritico/behaviors'

/**
 * Validate the form against the document: create, then aim — or change, keeping the target.
 *
 * **Create, then aim, in that order and only on success.** `createTerritory` refuses an id the year already
 * holds by returning `false`; the form checked first, and this second line stays because the document is
 * the authority, not the form's copy of its ids. A change keeps the territory's id and so its target.
 *
 * **A new territory is created just in front of the one selected** (CARTO-242): the target when `[+]` was
 * pressed, so it appears right above it in `{Territories}` — when the two owe the same suzerain; otherwise, and
 * with nothing selected, at the top of its own group as before (`addTerritory`).
 * @param store - the store
 * @param territory - the form, read
 * @param editing - whether it changes an existing territory
 * @param t - the panel's messages, for the history's name of the step
 * @returns the error to show beside a field, or `null` when the document took it
 */
function commit(
  store: CartographerStoreHook,
  territory: YearTerritory,
  editing: boolean,
  t: Translate<TerritoriesPanelMessageKey>
): Partial<Record<DraftField, DraftError>> | null {
  const { createTerritory, editTerritory, aimAt, target } = store.getState()
  if (editing) {
    // The suzerain list offers no loop and no chain too deep: a refusal here is a defect, said loudly.
    if (
      editTerritory(territory, {
        kind: 'edit-territory',
        label: t('editStep', { name: territory.name }),
      })
    )
      return null
    console.error(`[Cartographer] the document refused the change to "${territory.id}".`)
    return {}
  }
  if (
    !createTerritory(
      territory,
      { kind: 'create-territory', label: t('createStep', { name: territory.name }) },
      target
    )
  ) {
    // The form checked the id against its copy; the document holding it is the expected refusal.
    if (store.getState().document.territories.some((existing) => existing.id === territory.id))
      return { id: 'idTaken' }
    // Any other refusal — a loop, a chain too deep — the suzerain list does not offer: a defect.
    console.error(`[Cartographer] the document refused to create "${territory.id}".`)
    return {}
  }
  aimAt(territory.id)
  return null
}

/**
 * The draft the dialogue opens on: empty for a new territory, the territory's own values when editing one.
 * @param editing - the territory edited, or `null` when creating
 * @returns the opening draft
 */
function openingOf(editing: YearTerritory | null): TerritoryDraft {
  return editing === null ? EMPTY_DRAFT : draftOf(editing)
}

/**
 * The form once a field changed: four fields bring another with them, the rest are written as they are.
 * @param draft - the form as it was
 * @param field - the field
 * @param value - its new value, `null` for none
 * @param taken - the ids already in the year
 * @returns the form
 */
function withField(
  draft: TerritoryDraft,
  field: TerritoryFormField,
  value: string | null,
  taken: ReadonlySet<string>
): TerritoryDraft {
  if (field === 'name') return withName(draft, value ?? '', taken)
  if (field === 'id') return withId(draft, value ?? '')
  if (field === 'rank') return withRank(draft, value)
  if (field === 'style') return withStyle(draft, value)
  return { ...draft, [field]: value }
}

/**
 * The draft, its errors, and the gestures that change them — the dialogue's state, kept apart from its
 * markup so each reads alone.
 *
 * **The draft is component state, not a slice**: one writer and one reader, both the dialogue — the
 * lightest sufficient tier. It is thrown away on close either way.
 * @param store - the store the territory is created in or updated through
 * @param editing - the territory edited, or `null` when creating one
 * @param onClose - close the dialogue, after a commit or on cancel
 * @returns the draft and its errors, the suzerains and ranks to choose from, its box « Montrer dans l'atlas », and the gestures: close, a field
 *   changed, the colour changed, the short name forced or not, the name shown or not, shown in the atlas or not, submit
 */
export function useTerritoryDraft(
  store: CartographerStoreHook,
  editing: YearTerritory | null,
  onClose: () => void
) {
  // Store
  // The document is mutated in place, so the version is what changes; reading it re-renders the
  // dialogue when a territory is added or undone, which the suzerain list and the taken ids depend on.
  store((state) => state.version)

  // Context
  const t = useTranslation(TERRITORIES_PANEL_MESSAGES)

  // State
  const [draft, setDraft] = useState<TerritoryDraft>(() => openingOf(editing))
  const [errors, setErrors] = useState<Partial<Record<DraftField, DraftError>>>({})

  // Derived
  const territories = store.getState().document.territories
  // Its own id is not "taken" by the territory being edited.
  const taken = new Set(
    territories.map((territory) => territory.id).filter((id) => id !== editing?.id)
  )
  const suzerains = suzerainChoices(territories, editing?.id ?? null)
  const ranks = rankChoices(territories)
  const atlasBox = atlasBoxOf(draft, editing?.id ?? null, territories)

  // Handlers
  const close = () => {
    setDraft(openingOf(editing))
    setErrors({})
    onClose()
  }

  const onField = (field: TerritoryFormField, value: string | null) => {
    setDraft((current) => withField(current, field, value, taken))
  }

  const onColour = (colour: ColorValue) => {
    setDraft((current) => ({ ...current, colour }))
  }
  // The form's three boxes, each writing its own field of the draft.
  const onBox = (box: 'forceShortName' | 'showName' | 'showInAtlas') => (ticked: boolean) => {
    setDraft((current) => ({ ...current, [box]: ticked }))
  }

  // Derived
  const boxes = {
    onForceShortName: onBox('forceShortName'),
    onShowName: onBox('showName'),
    onShowInAtlas: onBox('showInAtlas'),
  }

  // Handlers
  const onSubmit = () => {
    const reading = readDraft(draft, taken)
    if (!reading.ok) {
      setErrors(reading.errors)
      return
    }
    const refused = commit(store, reading.territory, editing !== null, t)
    if (refused === null) close()
    else setErrors(refused)
  }

  // Return
  return { draft, errors, suzerains, ranks, atlasBox, close, onField, onColour, ...boxes, onSubmit }
}
