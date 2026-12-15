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
import {
  SOURCES_PATH,
  contradictionsPath,
  mapPath,
  vassalsPath,
  worksPath,
  yearPath,
} from '../sources/sourcePaths'
import { siteSources } from '../sources/sourcesData.server'

import type { Route } from './+types/sourcesYear'
import type { WorkLine, YearPageData } from '../sources/pageData.server'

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
      {works.map(({ key, path, title, author, cities }) => (
        <li key={key}>
          {author !== null && `${author}, `}
          <RouterLink href={path}>
            <cite>{title}</cite>
          </RouterLink>{' '}
          <AtlasText variant="note" as="span">
            {t('sourcesWorkProves', { cities })}
          </AtlasText>
        </li>
      ))}
    </ol>
  )
}

/** The cities of a year, as its page files them. */
type CitiesProps = Pick<YearPageData, 'sovereigns' | 'unplaced' | 'noHolder'>

/**
 * The cities of a year: by sovereign, then under the titles no link places, then those without a holder — the last
 * two only when the year has some.
 * @param props - the three lists
 * @param props.sovereigns - the sovereigns
 * @param props.unplaced - the titles no link places under another
 * @param props.noHolder - the cities without a holder
 * @returns the sections
 */
function Cities({ sovereigns, unplaced, noHolder }: Readonly<CitiesProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <>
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
    </>
  )
}

/** What a short block of a year's page takes. */
interface BlockProps {
  /** Its heading's id. */
  id: string
  /** Its heading. */
  title: string
  /** Its sentence: a count, said. */
  text: string
  /** The way to its whole page, or `null` when there is nothing more to read. */
  more: { href: string; label: string } | null
}

/**
 * A short block of a year's page: its heading, a sentence that counts, and the way to its whole page.
 * @param props - its heading, its sentence and its link
 * @param props.id - its heading's id
 * @param props.title - its heading
 * @param props.text - its sentence
 * @param props.more - the way to its whole page
 * @returns the block
 */
function Block({ id, title, text, more }: Readonly<BlockProps>) {
  // Render
  return (
    <section aria-labelledby={id}>
      <SectionHeading id={id} title={title} />
      <AtlasText variant="body">{text}</AtlasText>
      {more !== null && <RouterLink href={more.href}>{more.label}</RouterLink>}
    </section>
  )
}

/**
 * A year's page (scenario 18, « A year — a summary »): the way to the years around it, its counters — proofs and
 * deductions apart —, its cities by sovereign, the titles no link places, the cities without a holder, its first
 * works, its contradictions and who answers to whom.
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
      {/* The map is the atlas's own page, not a route of the site: a plain link (ATLAS-618). */}
      <p>
        <a href={mapPath(year)}>{t('sourcesSeeMap', { year: String(year) })}</a>
      </p>
      <Cities sovereigns={sovereigns} unplaced={unplaced} noHolder={noHolder} />
      <section aria-labelledby="sources-works">
        <SectionHeading
          id="sources-works"
          title={t('sourcesWorksTitle')}
          note={t('sourcesWorksNote')}
        />
        <Works works={works} />
        <RouterLink href={worksPath(year)}>{t('sourcesAllWorks')}</RouterLink>
      </section>
      <Block
        id="sources-contradictions"
        title={t('sourcesContradictionsTitle')}
        text={t('sourcesContradictions', { count: loaderData.contradictions })}
        more={
          loaderData.contradictions > 0
            ? { href: contradictionsPath(year), label: t('sourcesAllContradictions') }
            : null
        }
      />
      <Block
        id="sources-links"
        title={t('sourcesLinksTitle')}
        text={t('sourcesLinksCount', { count: loaderData.links })}
        more={
          loaderData.links > 0 ? { href: vassalsPath(year), label: t('sourcesAllVassals') } : null
        }
      />
    </PageLayout>
  )
}
