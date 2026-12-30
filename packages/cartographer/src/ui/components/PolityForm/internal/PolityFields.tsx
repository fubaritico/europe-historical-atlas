import { Input } from '@fubaritico/react/Input'

import { useTranslation } from '../../../hooks/useTranslation'
import { WikidataPanel } from '../../WikidataPanel'
import { POLITY_FORM_MESSAGES } from '../i18n'
import { errorOf } from '../utils/errorOf'
import { textField } from '../utils/textField'

import { AddToCms } from './AddToCms'
import { ColourField } from './ColourField'
import { ExistenceFields } from './ExistenceFields'
import { MapDisplayFields } from './MapDisplayFields'
import { NameFields } from './NameFields'
import { RankField } from './RankField'
import { RankWarnings } from './RankWarnings'
import { StatusField } from './StatusField'
import { SuzerainField } from './SuzerainField'
import { TerritoryField } from './TerritoryField'
import { TerritoryProposals } from './TerritoryProposals'

import type { PolityFieldsProps, PolityFormField } from '../polityFieldsProps'

/**
 * The form's fields (CARTO-843, the dev, 2026-12-30), in three parts: **what the CMS's page of the territory holds too**,
 * in its order and under its words (`politySync.SYNC_FIELDS`); « Affichage sur la carte », this map's alone; and what ties
 * and files it — its id, its status, its territory of the CMS.
 * @param props - the draft, its errors, the choices offered, Wikidata's view and the callbacks
 * @returns the fields, as a fragment
 */
export function PolityFields(props: PolityFieldsProps) {
  // Context
  const t = useTranslation(POLITY_FORM_MESSAGES)

  // Derived
  const { draft, onField } = props

  // Handlers
  const choose = (field: PolityFormField) => (value: string | null) => {
    onField(field, value)
  }

  // Render
  return (
    <>
      <NameFields {...props} />
      <RankField ranks={props.ranks} rank={draft.rank} onSelect={choose('rank')} />
      <ExistenceFields {...props} />
      <Input label={t('wikidata')} placeholder="Q…" {...textField('wikidata', props)} />
      <WikidataPanel view={props.wikidata} onUse={props.onUseWikidata} />
      <SuzerainField
        options={props.suzerains}
        value={draft.suzerain}
        onSelect={choose('suzerain')}
      />
      <RankWarnings warnings={props.rankWarnings} />
      <ColourField value={draft.colour} onChange={props.onColour} />
      <MapDisplayFields {...props} />
      <Input
        label={t('id')}
        readOnly={props.idLocked === true}
        {...textField('id', props)}
        {...errorOf(t, props.errors.id)}
      />
      <StatusField status={draft.status} onSelect={choose('status')} />
      <TerritoryField
        options={props.territories}
        value={draft.territory}
        onSelect={choose('territory')}
      />
      <TerritoryProposals proposals={props.territoryProposals} onUse={onField} />
      {props.addToCms !== null && <AddToCms {...props.addToCms} />}
    </>
  )
}
