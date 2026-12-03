import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { AnchorLink } from '@europe-historical-atlas/ui/components/AnchorLink'
import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { ButtonLink } from '@europe-historical-atlas/ui/components/ButtonLink'
import { FramedImage } from '@europe-historical-atlas/ui/components/FramedImage'
import { Kbd } from '@europe-historical-atlas/ui/components/Kbd'
import { MapLegend } from '@europe-historical-atlas/ui/components/MapLegend'
import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'
import { Separator } from '@europe-historical-atlas/ui/components/Separator'
import { SITE_PATHS } from '@europe-historical-atlas/ui/components/SiteNav'
import { TitleBand } from '@europe-historical-atlas/ui/components/TitleBand'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { RouterLink } from '../components/RouterLink'
import { SITE_MESSAGES } from '../i18n'
import { SITE_LOCALE } from '../i18n/siteLocale'

import type { LegendEntry } from '@europe-historical-atlas/ui/components/MapLegend'

/** The map's own page — the atlas, served under the site's domain, no route of the site: reached by a plain link. */
const ATLAS_HREF = '/atlas'

/** The still of the map the page shows (the dev's, `packages/storybook/assets/map-1100.jpg`), on the site's origin. */
const ATLAS_STILL = '/images/atlas-1100.jpg'

/**
 * The tab's name of the Atlas page.
 * @returns its meta tags
 */
export function meta() {
  return [{ title: createTranslator(SITE_MESSAGES, SITE_LOCALE)('atlasTab') }]
}

/**
 * The Atlas page (ATLAS-616, lot B's plate 16): its title band, the lead, the map in its frame, the way to the map and
 * the way to how it is made, then three sections — what one sees, the legend of the signs, what one does not see
 * yet — and a fleuron closing the text. « Ouvrir l'atlas » is a plain link: the map is the atlas's own page, not a
 * route of the site; the site's own pages are reached by the router's links.
 * @returns the page
 */
export default function Home() {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Derived
  const legend: readonly LegendEntry[] = [
    { glyph: 'swords', term: t('legendSwordsTerm'), line: t('legendSwordsLine') },
    { glyph: 'cross', term: t('legendCrossTerm'), line: t('legendCrossLine') },
    { glyph: 'rings', term: t('legendRingsTerm'), line: t('legendRingsLine') },
    { glyph: 'house', term: t('legendHouseTerm'), line: t('legendHouseLine') },
  ]

  // Render
  return (
    <article>
      <TitleBand title={t('atlasTitle')} lettering={t('atlasLettering')} />
      <div className="atlas-page__column">
        <AtlasText variant="lead">{t('atlasLead')}</AtlasText>
        <FramedImage className="atlas-page__figure" src={ATLAS_STILL} alt={t('atlasImageAlt')} />
        <div className="atlas-page__actions">
          <ButtonLink href={ATLAS_HREF} tone="sombre" link={AnchorLink} arrow>
            {t('openAtlas')}
          </ButtonLink>
          <ButtonLink href={SITE_PATHS.about} tone="clair" link={RouterLink}>
            {t('howItIsMade')}
          </ButtonLink>
        </div>
        <section aria-labelledby="atlas-seen">
          <SectionHeading id="atlas-seen" title={t('seenTitle')} />
          <AtlasText variant="body">{t('seenBody')}</AtlasText>
          <AtlasText variant="body">
            {t('seenKeysBefore')} <Kbd>{t('keyEscape')}</Kbd> {t('seenKeysMiddle')}{' '}
            <Kbd>{t('keyHelp')}</Kbd> {t('seenKeysAfter')}
          </AtlasText>
        </section>
        <section aria-labelledby="atlas-legend">
          <SectionHeading id="atlas-legend" title={t('legendTitle')} />
          <MapLegend entries={legend} />
        </section>
        <section aria-labelledby="atlas-unseen">
          <SectionHeading id="atlas-unseen" title={t('unseenTitle')} />
          <AtlasText variant="body">
            {t('unseenBody')} <RouterLink href={SITE_PATHS.sources}>{t('unseenLink')}</RouterLink>.
          </AtlasText>
        </section>
        <Separator variant="fleuron" className="atlas-page__end" />
      </div>
    </article>
  )
}
