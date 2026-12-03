import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'

/**
 * The tab's name of the Contribute page.
 * @returns its meta tags
 */
export function meta() {
  return [{ title: createTranslator(SITE_MESSAGES, SITE_LOCALE)('contributeTab') }]
}

/**
 * The Contribute page (the dev, 2026-12-03: a link « Contribuer » in the site's bar) — its title band, the site's own (`PageLayout`), its content to come.
 * @returns the page
 */
export default function Contribute() {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return <PageLayout title={t('contributeTitle')} />
}
