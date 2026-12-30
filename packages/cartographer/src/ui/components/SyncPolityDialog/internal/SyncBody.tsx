import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_POLITY_MESSAGES } from '../../../i18n/syncPolity'

import { FindTerritory } from './FindTerritory'
import { SyncRows } from './SyncRows'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { PolitySync } from '../hooks/usePolitySync'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * What the dialogue holds, by where the CMS's side stands: its reading, the search of a territory, or the two sides.
 * @param props - the synchronisation and what the search needs
 * @param props.sync - the synchronisation
 * @param props.store - the store
 * @param props.polity - the polity
 * @param props.wikidata - where Wikidata is read from
 * @returns the body
 */
export function SyncBody({
  sync,
  store,
  polity,
  wikidata,
}: {
  sync: PolitySync
  store: CartographerStoreHook
  polity: YearPolity
  wikidata: WikidataSource
}) {
  // Context
  const t = useTranslation(SYNC_POLITY_MESSAGES)

  // Render
  if (sync.phase.kind === 'reading') return <p className="sync-polity__text">{t('reading')}</p>
  if (sync.phase.kind === 'search')
    return (
      <FindTerritory store={store} polity={polity} wikidata={wikidata} onChoose={sync.choose} />
    )
  return (
    <>
      <p className="sync-polity__text">
        {t('intro')}
        <br />
        {t('caution')}
      </p>
      <SyncRows sync={sync} />
      <div className="sync-polity__others">
        {sync.syncSuzerain !== null && (
          <button type="button" className="sync-polity__link" onClick={sync.syncSuzerain}>
            {t('syncSuzerain')}
          </button>
        )}
        <button type="button" className="sync-polity__link" onClick={sync.searchAgain}>
          {t('searchAgain')}
        </button>
      </div>
    </>
  )
}
