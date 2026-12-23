import { useTranslation } from '../../../hooks/useTranslation'
import { POLITY_FORM_MESSAGES } from '../i18n'

import { SimilarRecordLine } from './SimilarRecordLine'

import type { SimilarRecordsProps } from '../polityFieldsProps'

/**
 * The CMS's records whose name resembles the polity's, over « Ajouter au CMS » (CARTO-794): the author ties the one that
 * is right instead of creating it twice. **It proposes, it never ties**, and « Ajouter au CMS » stays offered under it.
 * @param props - the records and the click
 * @param props.records - the records, the closest first
 * @param props.stale - whether the CMS could not be read, so a recent record may be missing
 * @param props.onTie - tie the polity to a record
 * @returns the list, or nothing when no name resembles
 */
export function SimilarRecords({ records, stale, onTie }: SimilarRecordsProps) {
  // Context
  const t = useTranslation(POLITY_FORM_MESSAGES)

  // Render
  return (
    <>
      {stale && <p className="wikidata-panel__warning">{t('similarStale')}</p>}
      {records.length > 0 && (
        <>
          <p>{t('similar')}</p>
          <ul className="wikidata-panel__suggestions" aria-label={t('similar')}>
            {records.map((record) => (
              <SimilarRecordLine key={record.id} record={record} onTie={onTie} />
            ))}
          </ul>
        </>
      )}
    </>
  )
}
