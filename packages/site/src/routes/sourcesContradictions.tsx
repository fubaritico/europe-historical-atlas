import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { RouterLink } from '../components/RouterLink'
import { SourcePages } from '../components/SourcePages'
import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'
import { notFound } from '../sources/notFound'
import { contradictionsPageData } from '../sources/pageData.server'
import { pageOfSegment, yearPath } from '../sources/sourcePaths'
import { siteSources } from '../sources/sourcesData.server'

import type { Route } from './+types/sourcesContradictions'

/**
 * The tab's name of a year's contradictions.
 * @param args - what React Router hands a route's meta
 * @param args.params - the path's values
 * @returns its meta tags
 */
export function meta({ params }: Route.MetaArgs) {
  const t = createTranslator(SITE_MESSAGES, SITE_LOCALE)
  return [{ title: t('sourcesContradictionsPageTab', { year: params.year }) }]
}

/**
 * A year's contradictions, read from the export at the build.
 * @param args - what React Router hands a loader
 * @param args.params - the path's values
 * @returns what the page shows
 * @throws a 404 for a year whose map is not online, or a page the list does not have
 */
export function loader({ params }: Route.LoaderArgs) {
  const page = pageOfSegment(params.page)
  if (page === null) return notFound()
  return contradictionsPageData(siteSources(), Number(params.year), page) ?? notFound()
}

/**
 * A year's contradictions (scenario 18, « where the sources disagree »): each city the sources give to two holders,
 * its readings side by side, each with the sources that say it — and nothing that says which is right. A city links to
 * its line among the year's cities, where its proofs are read whole.
 * @param props - what React Router hands the page
 * @param props.loaderData - the contradictions
 * @returns the page
 */
export default function SourcesContradictions({ loaderData }: Readonly<Route.ComponentProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const { year, pages, cities } = loaderData

  // Render
  return (
    <PageLayout title={t('sourcesContradictionsPageTitle', { year: String(year) })}>
      <nav aria-label={t('sourcesTrailLabel')} className="atlas-sources__trail">
        <RouterLink href={yearPath(year)}>
          {t('sourcesYearTitle', { year: String(year) })}
        </RouterLink>
      </nav>
      <AtlasText variant="lead">
        {cities.length === 0 ? t('sourcesNoContradiction') : t('sourcesContradictionsLead')}
      </AtlasText>
      <SourcePages pages={pages} />
      <ul className="atlas-sources__contradictions">
        {cities.map(({ id, name, path, readings }) => (
          <li key={id}>
            <RouterLink href={path}>{name}</RouterLink>
            <ul>
              {readings.map(({ holder, sources }) => (
                <li key={holder}>
                  <AtlasText variant="term" as="span">
                    {holder}
                  </AtlasText>
                  {' — '}
                  {sources.map(({ author, title }, at) => (
                    // A reading's sources have no id here; their order in the reading is their identity
                    <span key={at}>
                      {at > 0 && ' ; '}
                      {author !== null && `${author}, `}
                      <cite>{title}</cite>
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </PageLayout>
  )
}
