import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { AnchorLink } from '@europe-historical-atlas/ui/components/AnchorLink'
import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { RouterLink } from '../components/RouterLink'
import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'
import { notFound } from '../sources/notFound'
import { SOURCES_PATH } from '../sources/sourcePaths'
import { siteSources } from '../sources/sourcesData.server'
import { workPageData } from '../sources/workPageData.server'

import type { SiteMessageKey } from '../i18n'
import type { Route } from './+types/sourcesWork'
import type { SourceKind, SourceLicence } from '@europe-historical-atlas/core/data/contentFormat'

/** How each kind of source is said. */
const KINDS: Record<SourceKind, SiteMessageKey> = {
  primary: 'sourcesKindPrimary',
  'historian-atlas': 'sourcesKindHistorianAtlas',
  scholarly: 'sourcesKindScholarly',
  encyclopaedia: 'sourcesKindEncyclopaedia',
  'crowd-database': 'sourcesKindCrowdDatabase',
  map: 'sourcesKindMap',
}

/** How each licence is said. */
const LICENCES: Record<SourceLicence, SiteMessageKey> = {
  'public-domain': 'sourcesLicencePublicDomain',
  cc0: 'sourcesLicenceCc0',
  'cc-by': 'sourcesLicenceCcBy',
  'cc-by-sa': 'sourcesLicenceCcBySa',
  'cc-by-nc': 'sourcesLicenceCcByNc',
  'cc-by-nc-sa': 'sourcesLicenceCcByNcSa',
  'cc-by-nd': 'sourcesLicenceCcByNd',
  'cc-by-nc-nd': 'sourcesLicenceCcByNcNd',
  'all-rights-reserved': 'sourcesLicenceAllRightsReserved',
}

/**
 * A work's page, read from the export at the build.
 * @param args - what React Router hands a loader
 * @param args.params - the path's values
 * @returns what the page shows
 * @throws a 404 when the address names no work, or a work no year online names
 */
export function loader({ params }: Route.LoaderArgs) {
  return workPageData(siteSources(), params.work) ?? notFound()
}

/**
 * The tab's name of a work's page.
 * @param args - what React Router hands a route's meta
 * @param args.loaderData - the page's data
 * @returns its meta tags
 */
export function meta({ loaderData }: Route.MetaArgs) {
  const t = createTranslator(SITE_MESSAGES, SITE_LOCALE)
  return [{ title: t('sourcesWorkTab', { title: loaderData.title }) }]
}

/**
 * A work's page (plate 38; scenario 18, « A work »): who wrote it and when, its kind and its licence — said « not
 * filed » when the contribution has not filed them, never guessed —, where it is read online, then the years it
 * serves, each with what it proves there and the way to that year's bibliography. An encyclopaedia is one work: its
 * site, with its number of articles.
 * @param props - what React Router hands the page
 * @param props.loaderData - the work
 * @returns the page
 */
export default function SourcesWork({ loaderData }: Readonly<Route.ComponentProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const { title, author, editionYear, kind, licence, url, sources, years } = loaderData
  const facts = [
    ...(author === null ? [] : [author]),
    ...(editionYear === null ? [] : [String(editionYear)]),
    t(kind === null ? 'sourcesKindUnfiled' : KINDS[kind]),
    t(licence === null ? 'sourcesLicenceUnfiled' : LICENCES[licence]),
    ...(sources > 1 ? [t('sourcesArticles', { named: sources })] : []),
  ]

  // Render
  return (
    <PageLayout title={title}>
      <nav aria-label={t('sourcesTrailLabel')} className="atlas-sources__trail">
        <RouterLink href={SOURCES_PATH}>{t('sourcesTitle')}</RouterLink>
      </nav>
      <AtlasText variant="lead">{facts.join(' · ')}</AtlasText>
      {url !== null && <AnchorLink href={url}>{t('sourcesReadOnline')}</AnchorLink>}
      <section aria-labelledby="sources-work-years">
        <SectionHeading id="sources-work-years" title={t('sourcesWorkYearsTitle')} />
        <ul className="atlas-sources__dates">
          {years.map(({ year, path, cities, proofs, deductions }) => (
            <li key={year}>
              <RouterLink href={path}>{year}</RouterLink>{' '}
              <AtlasText variant="note" as="span">
                {t('sourcesWorkCounters', { cities, proofs, deductions })}
              </AtlasText>
            </li>
          ))}
        </ul>
      </section>
    </PageLayout>
  )
}
