import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { RouterLink } from '../components/RouterLink'
import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'
import { datesPageData } from '../sources/pageData.server'
import { siteSources } from '../sources/sourcesData.server'

import type { Route } from './+types/sources'

/**
 * The tab's name of the Sources page.
 * @returns its meta tags
 */
export function meta() {
  return [{ title: createTranslator(SITE_MESSAGES, SITE_LOCALE)('sourcesTab') }]
}

/**
 * The stack of dates, read from the export at the build.
 * @returns each date with its state — a published one with its page and its counters
 */
export function loader() {
  return { dates: datesPageData(siteSources()) }
}

/**
 * The Sources page (plates 17, 26; scenario 18, « The dates »): the stack of dates — a published date a link with its
 * counters, a date under way its number of cities entered, a date to come said so. Every figure is computed from the
 * export; nothing here is kept by hand.
 * @param props - what React Router hands the page
 * @param props.loaderData - the dates
 * @returns the page
 */
export default function Sources({ loaderData }: Readonly<Route.ComponentProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <PageLayout title={t('sourcesTitle')}>
      <AtlasText variant="lead">{t('sourcesIntro')}</AtlasText>
      <section aria-labelledby="sources-dates">
        <SectionHeading
          id="sources-dates"
          title={t('sourcesDatesTitle')}
          note={t('sourcesDatesNote')}
        />
        <ul className="atlas-sources__dates">
          {loaderData.dates.map(({ year, state, cities, published }) => (
            <li key={year} data-state={state}>
              {published === null ? (
                <AtlasText variant="term" as="span">
                  {year}
                </AtlasText>
              ) : (
                <RouterLink href={published.path}>
                  <AtlasText variant="term" as="span">
                    {year}
                  </AtlasText>
                </RouterLink>
              )}{' '}
              <AtlasText variant="note" as="span">
                {published !== null && t('sourcesCounters', { ...published.counters })}
                {state === 'under-way' && t('sourcesDateUnderWay', { cities })}
                {state === 'to-come' && t('sourcesDateToCome')}
              </AtlasText>
            </li>
          ))}
        </ul>
      </section>
    </PageLayout>
  )
}
