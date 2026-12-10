import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { RouterLink } from '../components/RouterLink'
import { SourcePages } from '../components/SourcePages'
import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'
import { notFound } from '../sources/notFound'
import { vassalsPageData } from '../sources/pageData.server'
import { pageOfSegment, yearPath } from '../sources/sourcePaths'
import { siteSources } from '../sources/sourcesData.server'

import type { Route } from './+types/sourcesVassals'
import type { LinkLine } from '../sources/pageData.server'

/**
 * The tab's name of a year's vassals.
 * @param args - what React Router hands a route's meta
 * @param args.params - the path's values
 * @returns its meta tags
 */
export function meta({ params }: Route.MetaArgs) {
  const t = createTranslator(SITE_MESSAGES, SITE_LOCALE)
  return [{ title: t('sourcesVassalsPageTab', { year: params.year }) }]
}

/**
 * Who answers to whom in a year, read from the export at the build.
 * @param args - what React Router hands a loader
 * @param args.params - the path's values
 * @returns what the page shows
 * @throws a 404 for a year whose map is not online, or a page its links do not have
 */
export function loader({ params }: Route.LoaderArgs) {
  const page = pageOfSegment(params.page)
  if (page === null) return notFound()
  return vassalsPageData(siteSources(), Number(params.year), page) ?? notFound()
}

/**
 * A link: the territory that answers, what the link is, and — unfolded — the sources that say it.
 * @param props - the link
 * @param props.link - the link's line
 * @returns the line
 */
function Link({ link }: Readonly<{ link: LinkLine }>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const marks = [
    link.vassalTitle,
    ...(link.homage ? [t('sourcesHomage')] : []),
    ...(link.contested ? [t('sourcesContested')] : []),
    link.proofs.length === 0
      ? t('sourcesNoSourceYet')
      : t('sourcesLineSources', { sources: link.proofs.length }),
  ]

  // Render
  return (
    <li>
      <details>
        <summary>
          <AtlasText variant="term" as="span">
            {link.vassal}
          </AtlasText>{' '}
          <AtlasText variant="note" as="span">
            {marks.join(' · ')}
          </AtlasText>
        </summary>
        <ol>
          {link.proofs.map((proof, at) => (
            // A link's source lines have no id here; their order in the link is their identity
            <li key={at}>
              {proof.author !== null && `${proof.author}, `}
              <cite>{proof.title}</cite>
              {proof.where !== null && `, ${proof.where}`}
              {proof.asWritten !== null && ` — ${t('sourcesAsWritten', { name: proof.asWritten })}`}
              {proof.quotation !== null && <blockquote>{proof.quotation}</blockquote>}
            </li>
          ))}
        </ol>
      </details>
    </li>
  )
}

/**
 * Who answers to whom in a year (scenario 18, « who answers to whom »): under each territory answered to, the
 * territories that answer to it — each link unfolding on the sources that say it, a homage alone and a contested link
 * marked, a link entered before its source said so.
 * @param props - what React Router hands the page
 * @param props.loaderData - the links
 * @returns the page
 */
export default function SourcesVassals({ loaderData }: Readonly<Route.ComponentProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const { year, groups } = loaderData
  const noOne = t('sourcesAnswersToNoOne')
  const pages = loaderData.pages.map(({ from, to, path, current }) => ({
    from: from ?? noOne,
    to: to ?? noOne,
    path,
    current,
  }))

  // Render
  return (
    <PageLayout title={t('sourcesVassalsPageTitle', { year: String(year) })}>
      <nav aria-label={t('sourcesTrailLabel')} className="atlas-sources__trail">
        <RouterLink href={yearPath(year)}>
          {t('sourcesYearTitle', { year: String(year) })}
        </RouterLink>
      </nav>
      <AtlasText variant="lead">
        {groups.length === 0 ? t('sourcesNoLink') : t('sourcesVassalsLead')}
      </AtlasText>
      <SourcePages pages={pages} />
      {groups.map(({ suzerain, links }, at) => (
        <section key={suzerain ?? ''} aria-labelledby={`sources-suzerain-${String(at)}`}>
          <SectionHeading id={`sources-suzerain-${String(at)}`} title={suzerain ?? noOne} />
          <ul className="atlas-sources__links">
            {links.map((link) => (
              <Link key={link.id} link={link} />
            ))}
          </ul>
        </section>
      ))}
    </PageLayout>
  )
}
