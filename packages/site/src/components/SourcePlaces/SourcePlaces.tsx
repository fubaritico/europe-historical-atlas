import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { SITE_MESSAGES } from '../../i18n'
import { RouterLink } from '../RouterLink'

import type { PlaceLink } from '../../sources/pageData.server'

/** What a list of territories takes. */
export interface SourcePlacesProps {
  /** The territories, each with its page and its number of cities. */
  places: readonly PlaceLink[]
}

/**
 * A list of territories of a year's tree on the pages of sources (ATLAS-678): each a link to its page, with its number
 * of cities — the sovereigns of a year, the direct vassals of a territory.
 * @param props - the territories
 * @param props.places - the territories
 * @returns the list
 */
export function SourcePlaces({ places }: Readonly<SourcePlacesProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <ul className="atlas-sources__places">
      {places.map(({ name, path, cities }) => (
        <li key={path}>
          <RouterLink href={path}>{name}</RouterLink>{' '}
          <AtlasText variant="note" as="span">
            {t('sourcesCityCount', { cities })}
          </AtlasText>
        </li>
      ))}
    </ul>
  )
}
