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
import { citiesPageData } from '../sources/pageData.server'
import { yearPath } from '../sources/sourcePaths'
import { siteSources } from '../sources/sourcesData.server'

import type { Route } from './+types/sourcesCities'
import type { CityLine, PageLink } from '../sources/pageData.server'

/**
 * A page of cities, read from the export at the build.
 * @param args - what React Router hands a loader
 * @param args.params - the path's values: the year, and the address under its cities
 * @returns what the page shows
 * @throws a 404 when the year has no page or the address names no list
 */
export function loader({ params }: Route.LoaderArgs) {
  const segments = params['*'].split('/').filter((segment) => segment !== '')
  const page = citiesPageData(siteSources(), Number(params.year), segments)
  return page ?? notFound()
}

/**
 * The tab's name of a page of cities.
 * @param args - what React Router hands a route's meta
 * @param args.loaderData - the page's data
 * @returns its meta tags
 */
export function meta({ loaderData }: Route.MetaArgs) {
  const t = createTranslator(SITE_MESSAGES, SITE_LOCALE)
  const name = loaderData.name ?? t('sourcesNoHolderTitle')
  return [{ title: t('sourcesCitiesTab', { name, year: String(loaderData.year) }) }]
}

/**
 * A city: its line, unfolding on what the sources say of it — the one fold of the pages of sources.
 * @param props - the city
 * @param props.city - its line and its testimonies
 * @returns the line
 */
function City({ city }: Readonly<{ city: CityLine }>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const marks = [
    t('sourcesLineSources', { sources: city.sources }),
    ...(city.deduced ? [t('sourcesDeduced')] : []),
    ...(city.divergent ? [t('sourcesDivergent')] : []),
    ...(city.readings.length > 1 ? [t('sourcesContradicted')] : []),
  ]

  // Render
  return (
    <li id={city.anchor}>
      <details>
        <summary>
          <AtlasText variant="term" as="span">
            {city.name.fr}
          </AtlasText>
          {city.chain.length > 0 && ` — ${city.chain.join(' › ')}`}{' '}
          <AtlasText variant="note" as="span">
            {marks.join(' · ')}
          </AtlasText>
        </summary>
        <ol>
          {city.testimonies.map((proof, at) => (
            // A sheet's testimonies have no id of their own; their order in the sheet is their identity
            <li key={at}>
              {proof.author !== null && `${proof.author}, `}
              <cite>{proof.title}</cite>
              {proof.where !== null && `, ${proof.where}`}
              {proof.deduction && (
                <>
                  {' '}
                  <AtlasText variant="note" as="span">
                    {t('sourcesDeduction')}
                  </AtlasText>
                </>
              )}
              {proof.quotation !== null && <blockquote>{proof.quotation}</blockquote>}
            </li>
          ))}
        </ol>
      </details>
    </li>
  )
}

/**
 * The pages of a list cut by the alphabet, each named by its range, the one shown marked.
 * @param props - the pages
 * @param props.pages - the pages of the list
 * @returns the navigation
 */
function Pages({ pages }: Readonly<{ pages: readonly PageLink[] }>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <nav aria-label={t('sourcesPagesLabel')} className="atlas-sources__pages">
      <ol>
        {pages.map(({ from, to, path, current }) => (
          <li key={path}>
            <RouterLink href={path} {...(current ? { 'aria-current': 'page' as const } : {})}>
              {from} – {to}
            </RouterLink>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/**
 * A page of cities (scenario 18, « The cities »): a territory of the year's tree — the way back up its chain, its
 * direct vassals when its cities do not fit its own pages, then its cities, each unfolding on its proofs; a list over
 * a page is cut by the alphabet, each page's range said.
 * @param props - what React Router hands the page
 * @param props.loaderData - the page's data
 * @returns the page
 */
export default function SourcesCities({ loaderData }: Readonly<Route.ComponentProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const { year, trail, vassals, pages, cities, unplaced } = loaderData
  const name = loaderData.name ?? t('sourcesNoHolderTitle')

  // Render
  return (
    <PageLayout title={t('sourcesCitiesTitle', { name, year: String(year) })}>
      <nav aria-label={t('sourcesTrailLabel')} className="atlas-sources__trail">
        <RouterLink href={yearPath(year)}>
          {t('sourcesYearTitle', { year: String(year) })}
        </RouterLink>
        {trail.map(({ name: above, path }) => (
          <span key={path}>
            {' › '}
            <RouterLink href={path}>{above}</RouterLink>
          </span>
        ))}
      </nav>
      {unplaced && <AtlasText variant="body">{t('sourcesUnplacedNote')}</AtlasText>}
      {loaderData.name === null && <AtlasText variant="body">{t('sourcesNoHolderNote')}</AtlasText>}
      {vassals.length > 0 && (
        <section aria-labelledby="sources-vassals">
          <SectionHeading id="sources-vassals" title={t('sourcesVassalsTitle')} />
          <SourcePlaces places={vassals} />
        </section>
      )}
      <section aria-labelledby="sources-cities">
        <SectionHeading id="sources-cities" title={t('sourcesOwnCitiesTitle')} />
        {pages.length > 0 && <Pages pages={pages} />}
        {cities.length === 0 ? (
          <AtlasText variant="body">{t('sourcesNoCity')}</AtlasText>
        ) : (
          <ul className="atlas-sources__cities">
            {cities.map((city) => (
              <City key={city.id} city={city} />
            ))}
          </ul>
        )}
      </section>
    </PageLayout>
  )
}
