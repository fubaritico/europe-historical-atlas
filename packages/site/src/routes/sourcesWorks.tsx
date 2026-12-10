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
import { worksPageData } from '../sources/pageData.server'
import { yearPath } from '../sources/sourcePaths'
import { siteSources } from '../sources/sourcesData.server'

import type { SiteMessageKey } from '../i18n'
import type { Route } from './+types/sourcesWorks'
import type { BibliographyLine } from '../sources/pageData.server'
import type { WorkSection } from '@europe-historical-atlas/core/content/worksIndex'

/** The sections of a bibliography, in the order they are read, each with its heading. */
const SECTIONS: readonly (readonly [WorkSection, SiteMessageKey])[] = [
  ['primary', 'sourcesPrimaryTitle'],
  ['scholarly', 'sourcesScholarlyTitle'],
  ['tertiary', 'sourcesTertiaryTitle'],
  ['unfiled', 'sourcesUnfiledTitle'],
]

/**
 * The tab's name of a year's bibliography.
 * @param args - what React Router hands a route's meta
 * @param args.params - the path's values
 * @returns its meta tags
 */
export function meta({ params }: Route.MetaArgs) {
  const t = createTranslator(SITE_MESSAGES, SITE_LOCALE)
  return [{ title: t('sourcesWorksPageTab', { year: params.year }) }]
}

/**
 * A year's bibliography, read from the export at the build.
 * @param args - what React Router hands a loader
 * @param args.params - the path's values
 * @returns what the page shows
 * @throws a 404 for a year whose map is not online
 */
export function loader({ params }: Route.LoaderArgs) {
  return worksPageData(siteSources(), Number(params.year)) ?? notFound()
}

/**
 * A work's line: who wrote it, its title and its year, what it proves, and where it is read.
 * @param props - the work
 * @param props.work - the work in the year
 * @returns the line
 */
function Work({ work }: Readonly<{ work: BibliographyLine }>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const marks = [
    t('sourcesWorkProves', { cities: work.cities }),
    ...(work.named > 1 ? [t('sourcesArticles', { named: work.named })] : []),
    ...(work.head ? [t('sourcesHeadMark')] : []),
  ]

  // Render
  return (
    <li>
      {work.author !== null && `${work.author}, `}
      <RouterLink href={work.path}>
        <cite>{work.title}</cite>
      </RouterLink>
      {work.editionYear !== null && `, ${String(work.editionYear)}`}{' '}
      <AtlasText variant="note" as="span">
        {marks.join(' · ')}
      </AtlasText>
      {work.url !== null && (
        <>
          {' '}
          <AnchorLink href={work.url}>{t('sourcesReadOnline')}</AnchorLink>
        </>
      )}
    </li>
  )
}

/**
 * A year's bibliography (scenario 18, « The works of the year »): a sentence saying how its head was chosen, then the
 * documents of the time, the historians' works, the encyclopaedias — one line each, however many articles — and the
 * sources not filed yet; each work with the number of cities it proves that year.
 * @param props - what React Router hands the page
 * @param props.loaderData - the bibliography
 * @returns the page
 */
export default function SourcesWorks({ loaderData }: Readonly<Route.ComponentProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const { year, head, sections } = loaderData

  // Render
  return (
    <PageLayout title={t('sourcesWorksPageTitle', { year: String(year) })}>
      <nav aria-label={t('sourcesTrailLabel')} className="atlas-sources__trail">
        <RouterLink href={yearPath(year)}>
          {t('sourcesYearTitle', { year: String(year) })}
        </RouterLink>
      </nav>
      <AtlasText variant="lead">{t('sourcesWorksLead', { head })}</AtlasText>
      {SECTIONS.filter(([section]) => sections[section].length > 0).map(([section, title]) => (
        <section key={section} aria-labelledby={`sources-${section}`}>
          <SectionHeading id={`sources-${section}`} title={t(title)} />
          <ol className="atlas-sources__works">
            {sections[section].map((work) => (
              <Work key={work.key} work={work} />
            ))}
          </ol>
        </section>
      ))}
    </PageLayout>
  )
}
