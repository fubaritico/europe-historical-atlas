import { useTranslation } from '../../hooks/useTranslation'
import { AtlasText } from '../AtlasText'
import { Separator } from '../Separator'
import { SiteName } from '../SiteName'
import { SITE_PATHS } from '../SiteNav'
import { SiteNetworks } from '../SiteNetworks'

import { SITE_FOOTER_MESSAGES } from './i18n'

import type { SiteLink } from '../SiteNav'

/**
 * The pages the foot leads to, in its order (lot B, plate 16) — the Atlas page is the bar's Λ and its first link; the
 * legal notice since 2026-12-03 (the dev), the foot's alone.
 */
const FOOTER_PAGES = ['sources', 'about', 'legal'] as const

/** What the foot needs. */
export interface SiteFooterProps {
  /** How a page's link is made — the router's on the site's pages, a plain `<a>` elsewhere (`SiteLink`). */
  link: SiteLink
}

/**
 * The site's foot (ATLAS-616, lot B's `footer`, plates 16 to 18): a frieze of beads, the atlas's name in small spaced
 * capitals, the licence, the links to the Sources, About and legal notice pages, the three networks — all but the frieze on a dark body
 * (`__body`, the theme « lot 2 (b) », the dev, 2026-12-03). **The licence** is the dev's
 * call of 2026-12-03, the one the repository's `LICENSE` states: the maps' outlines under CC BY-SA 4.0, the texts and
 * the software reserved — lot B's « Cartes sous CC BY-SA », made exact.
 * @param props - how a link is made
 * @param props.link - the link of the application showing the foot
 * @returns the foot
 */
export function SiteFooter({ link: Link }: Readonly<SiteFooterProps>) {
  // Context
  const t = useTranslation(SITE_FOOTER_MESSAGES)

  // Render
  return (
    <footer className="atlas-site-footer">
      <Separator variant="frieze" />
      <div className="atlas-site-footer__body">
        <div className="atlas-site-footer__inner">
          <AtlasText variant="signature">
            <SiteName />
          </AtlasText>
          <div className="atlas-site-footer__end">
            <AtlasText variant="small" className="atlas-site-footer__licence">
              {t('licence')} <a href={t('licenceUrl')}>{t('licenceName')}</a> · {t('reserved')}
            </AtlasText>
            <AtlasText variant="small" as="div">
              {/* `role="list"`: Safari drops a list's role once its markers are removed. */}
              <ul className="atlas-site-footer__links" role="list" aria-label={t('pages')}>
                {FOOTER_PAGES.map((page) => (
                  <li key={page}>
                    <Link href={SITE_PATHS[page]}>{t(page)}</Link>
                  </li>
                ))}
              </ul>
            </AtlasText>
            <SiteNetworks />
          </div>
        </div>
      </div>
    </footer>
  )
}
