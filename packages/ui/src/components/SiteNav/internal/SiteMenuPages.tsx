import { useTranslation } from '../../../hooks/useTranslation'
import { SITE_NAV_MESSAGES } from '../i18n'
import { SITE_PAGES, SITE_PATHS } from '../sitePages'

import type { SiteLink, SitePage } from '../sitePages'

/** What the menu's pages need. */
export interface SiteMenuPagesProps {
  /** The page the reader is on; `null` on a page that is none of the three. */
  current: SitePage | null
  /** How a page's link is made. */
  link: SiteLink
}

/**
 * The menu's three pages, one under the other (lot B, `.menu .links`): the one the reader is on in bold, « vous êtes
 * ici » beside it — drawn only, its link already says it (`aria-current`). Choosing one closes the menu (`useSiteMenu`).
 * @param props - the page the reader is on and how a link is made
 * @param props.current - that page
 * @param props.link - the application's link
 * @returns the list
 */
export function SiteMenuPages({ current, link: Link }: Readonly<SiteMenuPagesProps>) {
  // Context
  const t = useTranslation(SITE_NAV_MESSAGES)

  // Render
  return (
    <ul className="atlas-site__menu-pages">
      {SITE_PAGES.map((page) => (
        <li key={page}>
          <Link
            href={SITE_PATHS[page]}
            {...(page === current ? { 'aria-current': 'page' as const } : {})}
          >
            {t(page)}
            {page === current && (
              <span className="atlas-site__here" aria-hidden="true">
                {t('here')}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}
