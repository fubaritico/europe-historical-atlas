import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'

/**
 * The tab's name of the Atlas page.
 * @returns its meta tags
 */
export function meta() {
  return [{ title: createTranslator(SITE_MESSAGES, SITE_LOCALE)('atlasTab') }]
}

/**
 * The Atlas page (plate 16) — its title and the way to the map, for now (ATLAS-616 fills it). « Ouvrir l'atlas » is a
 * plain link: the map is the atlas's own page, not a route of the site.
 * @returns the page
 */
export default function Home() {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <article className="site-page">
      <h1>{t('atlasTitle')}</h1>
      <p>
        <a href="/atlas">{t('openAtlas')}</a>
      </p>
    </article>
  )
}
