import { useTranslation } from '../../../hooks/useTranslation'
import { MAP_CHECK_MESSAGES } from '../i18n'

import { CheckGroup } from './CheckGroup'
import { CheckRow } from './CheckRow'

import type { UntiedTerritory } from '@europe-historical-atlas/core/data/cmsAlignment'

/**
 * « Tied to nothing »: the territories neither a number nor a Wikidata item ties to the CMS — and why, when the number they
 * carry is no record's any more.
 * @param props - the rows and the opening
 * @param props.rows - the territories
 * @param props.onOpen - opens a territory's form
 * @returns the group — its tab is made only when a territory is in it
 */
export function UntiedGroup({
  rows,
  onOpen,
}: {
  rows: readonly UntiedTerritory[]
  onOpen: (id: string) => void
}) {
  // Context
  const t = useTranslation(MAP_CHECK_MESSAGES)

  // Render
  return (
    <CheckGroup help={t('untiedHelp')}>
      {rows.map((row) => (
        <CheckRow
          key={row.id}
          id={row.id}
          name={row.name}
          detail={row.cmsId === undefined ? null : t('missingTerritory', { id: String(row.cmsId) })}
          onOpen={onOpen}
        />
      ))}
    </CheckGroup>
  )
}
