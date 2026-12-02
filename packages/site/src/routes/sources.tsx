import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'

/**
 * The tab's name of the Sources page.
 * @returns its meta tags
 */
export function meta() {
  return [{ title: createTranslator(SITE_MESSAGES, SITE_LOCALE)('sourcesTab') }]
}

/**
 * The Sources page (plates 17, 26) — its title, for now (ATLAS-617 fills it).
 * @returns the page
 */
export default function Sources() {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <article className="site-page">
      <h1>{t('sourcesTitle')}</h1>
    </article>
  )
}
