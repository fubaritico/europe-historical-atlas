import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'

/**
 * The tab's name of the legal notice.
 * @returns its meta tags
 */
export function meta() {
  return [{ title: createTranslator(SITE_MESSAGES, SITE_LOCALE)('legalTab') }]
}

/**
 * The legal notice (the dev, 2026-12-03: a link from the foot) — its title band, the site's own (`PageLayout`), its content to come.
 * @returns the page
 */
export default function Legal() {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return <PageLayout title={t('legalTitle')} />
}
