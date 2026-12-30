import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'
import { cmsSentence } from '../utils/cmsSentence'

import type { TerritoryAdded } from '../../../../persistence/cmsTerritory'

/**
 * How the last « Ajouter au CMS » ended, under its button — read aloud as an alert when nothing was written.
 * @param props - the outcome
 * @param props.outcome - how it ended
 * @returns the sentence
 */
export function AdditionOutcome({ outcome }: { outcome: TerritoryAdded }) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)

  // Derived
  const { text, alarm } = cmsSentence(outcome, t)

  // Render
  return (
    <p
      role={alarm ? 'alert' : 'status'}
      className={alarm ? 'wikidata-panel__warning' : 'wikidata-panel__note'}
    >
      {text}
    </p>
  )
}
