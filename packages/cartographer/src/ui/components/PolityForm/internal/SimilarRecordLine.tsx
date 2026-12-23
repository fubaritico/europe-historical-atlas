import { Button } from '@fubaritico/react/Button'

import { POLITY_RANKS } from '@europe-historical-atlas/core/data/ranks'

import { POLITY_MESSAGES } from '../../../../i18n/polity'
import { useTranslation } from '../../../hooks/useTranslation'
import { POLITY_FORM_MESSAGES } from '../i18n'
import { yearsText } from '../utils/yearsText'

import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'

/** The kinds that have a name to show: a city's or an abbey's is said by its own name. */
const RANKS: ReadonlySet<string> = new Set(POLITY_RANKS)

/**
 * One record of the CMS whose name resembles the polity's: its name and number, what tells it from its namesakes — its
 * kind and its years —, and the button that ties it.
 * @param props - the record and the click
 * @param props.record - the record
 * @param props.onTie - tie the polity to it
 * @returns the line
 */
export function SimilarRecordLine({
  record,
  onTie,
}: {
  record: ContentTerritory
  onTie: (territory: number) => void
}) {
  // Context
  const t = useTranslation(POLITY_FORM_MESSAGES)
  const polity = useTranslation(POLITY_MESSAGES)

  // Derived
  const label = t('territoryLabel', { name: record.name, id: String(record.id) })
  const { kind } = record
  const rank = kind !== undefined && RANKS.has(kind) ? polity('rankName', { rank: kind }) : ''
  const about = [rank, yearsText(record)].filter((text) => text !== '').join(', ')

  // Handlers
  const handleTie = () => {
    onTie(record.id)
  }

  // Render
  return (
    <li className="wikidata-panel__record">
      <span>
        {label}
        {about !== '' && <span className="wikidata-panel__about">{about}</span>}
      </span>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={handleTie}
        aria-label={t('tieLabel', { name: label })}
      >
        {t('tie')}
      </Button>
    </li>
  )
}
