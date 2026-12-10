import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { RouterLink } from '../components/RouterLink'
import { SourcePlaces } from '../components/SourcePlaces'
import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'
import { notFound } from '../sources/notFound'
import { yearPageData } from '../sources/pageData.server'
import { SOURCES_PATH, contradictionsPath, worksPath, yearPath } from '../sources/sourcePaths'
import { siteSources } from '../sources/sourcesData.server'

import type { Route } from './+types/sourcesYear'
import type { WorkLine } from '../sources/pageData.server'

/**
 * The tab's name of a year's page.
 * @param args - what React Router hands a route's meta
 * @param args.params - the path's values
 * @returns its meta tags
 */
export function meta({ params }: Route.MetaArgs) {
  return [
    {
      title: createTranslator(SITE_MESSAGES, SITE_LOCALE)('sourcesYearTab', { year: params.year }),
    },
  ]
}

/**
 * A year's summary, read from the export at the build.
 * @param args - what React Router hands a loader
 * @param args.params - the path's values
 * @returns what the year's page shows
 * @throws a 404 for a year whose map is not online: it has no page
 */
export function loader({ params }: Route.LoaderArgs) {
  const page = yearPageData(siteSources(), Number(params.year))
  return page ?? notFound()
}

/**
 * The first works of a year: who wrote each, its title, and how many cities it proves.
 * @param props - the works
 * @param props.works - the works, the one that proves most cities first
 * @returns the list
 */
function Works({ works }: Readonly<{ works: readonly WorkLine[] }>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <ol className="atlas-sources__works">
      {works.map(({ key, title, author, cities }) => (
        <li key={key}>
          {author !== null && `${author}, `}
          <cite>{title}</cite>{' '}
          <AtlasText variant="note" as="span">
            {t('sourcesWorkProves', { cities })}
          </AtlasText>
        </li>
      ))}
    </ol>
  )
}

/**
 * A year's page (scenario 18, « A year — a summary »): the way to the years around it, its counters — proofs and
 * deductions apart —, its cities by sovereign, the titles no link places, the cities without a holder, its first
 * works and its contradictions.
 * @param props - what React Router hands the page
 * @param props.loaderData - the year's summary
 * @returns the page
 */
export default function SourcesYear({ loaderData }: Readonly<Route.ComponentProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const { year, counters, before, after, sovereigns, unplaced, noHolder, works } = loaderData

  // Render
  return (
    <PageLayout title={t('sourcesYearTitle', { year: String(year) })}>
      <nav aria-label={t('sourcesAllDates')} className="atlas-sources__years">
        {before !== null && <RouterLink href={yearPath(before)}>‹ {before}</RouterLink>}{' '}
        <RouterLink href={SOURCES_PATH}>{t('sourcesAllDates')}</RouterLink>{' '}
        {after !== null && <RouterLink href={yearPath(after)}>{after} ›</RouterLink>}
      </nav>
      <AtlasText variant="lead">{t('sourcesCounters', { ...counters })}</AtlasText>
      <section aria-labelledby="sources-sovereigns">
        <SectionHeading id="sources-sovereigns" title={t('sourcesSovereignsTitle')} />
        <SourcePlaces places={sovereigns} />
      </section>
      {unplaced.length > 0 && (
        <section aria-labelledby="sources-unplaced">
          <SectionHeading id="sources-unplaced" title={t('sourcesUnplacedTitle')} />
          <AtlasText variant="body">{t('sourcesUnplacedNote')}</AtlasText>
          <SourcePlaces places={unplaced} />
        </section>
      )}
      {noHolder !== null && (
        <section aria-labelledby="sources-no-holder">
          <SectionHeading id="sources-no-holder" title={t('sourcesNoHolderTitle')} />
          <AtlasText variant="body">{t('sourcesNoHolderNote')}</AtlasText>
          <SourcePlaces places={[{ ...noHolder, name: t('sourcesNoHolderTitle') }]} />
        </section>
      )}
      <section aria-labelledby="sources-works">
        <SectionHeading
          id="sources-works"
          title={t('sourcesWorksTitle')}
          note={t('sourcesWorksNote')}
        />
        <Works works={works} />
        <RouterLink href={worksPath(year)}>{t('sourcesAllWorks')}</RouterLink>
      </section>
      <section aria-labelledby="sources-contradictions">
        <SectionHeading id="sources-contradictions" title={t('sourcesContradictionsTitle')} />
        <AtlasText variant="body">
          {t('sourcesContradictions', { count: loaderData.contradictions })}
        </AtlasText>
        {loaderData.contradictions > 0 && (
          <RouterLink href={contradictionsPath(year)}>{t('sourcesAllContradictions')}</RouterLink>
        )}
      </section>
    </PageLayout>
  )
}
