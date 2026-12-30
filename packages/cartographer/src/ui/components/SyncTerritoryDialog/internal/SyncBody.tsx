import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'

import { FindTerritory } from './FindTerritory'
import { SyncRows } from './SyncRows'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { TerritorySync } from '../hooks/useTerritorySync'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * What the dialogue holds, by where the CMS's side stands: its reading, the search of a record, or the two sides.
 * @param props - the synchronisation and what the search needs
 * @param props.sync - the synchronisation
 * @param props.store - the store
 * @param props.territory - the territory
 * @param props.wikidata - where Wikidata is read from
 * @returns the body
 */
export function SyncBody({
  sync,
  store,
  territory,
  wikidata,
}: {
  sync: TerritorySync
  store: CartographerStoreHook
  territory: YearTerritory
  wikidata: WikidataSource
}) {
  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)

  // Render
  if (sync.phase.kind === 'reading') return <p className="sync-territory__text">{t('reading')}</p>
  if (sync.phase.kind === 'search')
    return (
      <FindTerritory
        store={store}
        territory={territory}
        wikidata={wikidata}
        onChoose={sync.choose}
      />
    )
  return (
    <>
      <p className="sync-territory__text">
        {t('intro')}
        <br />
        {t('caution')}
      </p>
      <SyncRows sync={sync} />
      <div className="sync-territory__others">
        {sync.syncSuzerain !== null && (
          <button type="button" className="sync-territory__link" onClick={sync.syncSuzerain}>
            {t('syncSuzerain')}
          </button>
        )}
        <button type="button" className="sync-territory__link" onClick={sync.searchAgain}>
          {t('searchAgain')}
        </button>
      </div>
    </>
  )
}
