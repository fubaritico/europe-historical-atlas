import { useTranslation } from '../../hooks/useTranslation'

import { SITE_NAV_MESSAGES } from './i18n'
import { SiteOrnament } from './internal/SiteOrnament'
import { SocialButton } from './internal/SocialButton'
import { SITE_PAGES, SITE_PATHS } from './sitePages'

import type { SocialNetwork } from './internal/SocialButton'
import type { SiteLink, SitePage } from './sitePages'

/** The networks, in the bar's order. */
const NETWORKS: readonly SocialNetwork[] = ['facebook', 'x', 'instagram']

/** What the bar needs. */
export interface SiteNavProps {
  /** The page the reader is on: underlined, and said to a screen reader; `null` on a page that is none of the three. */
  current: SitePage | null
  /** How a page's link is made — its application's (`sitePages.ts`): a plain `<a>` on the atlas, the router's on the site. */
  link: SiteLink
}

/**
 * The site's bar (ATLAS-614), lot B's « barre du site » unfolded (`NavStatesB`, plate 19): a capsule in two rules — the
 * atlas's Λ, its name in spaced capitals, an ornament, the three pages, the page the reader is on underlined, a rule
 * upright, the three networks in round buttons. **The pages are links** (ATLAS-615), made by the link the application
 * hands in; the networks are still images, their addresses not chosen. Lot B's short and folded states follow the
 * window's width (`site.css`); the menu the folded Λ opens is to come.
 * @param props - the page the reader is on and how a link is made
 * @param props.current - that page
 * @param props.link - the link of the application showing the bar
 * @returns the bar
 */
export function SiteNav({ current, link: Link }: Readonly<SiteNavProps>) {
  // Context
  const t = useTranslation(SITE_NAV_MESSAGES)

  // Render
  return (
    <nav className="atlas-site" aria-label={t('label')}>
      <span className="atlas-site__brand">
        {/* Lot B's own Λ (`.lam`), not the atlas's `AtlasLogo` (the dev, 2026-12-01). */}
        <span className="atlas-site__mark" aria-hidden="true">
          Λ
        </span>
        <span className="atlas-site__name">
          <span className="atlas-visually-hidden">{t('name')}</span>
          <span aria-hidden="true">Europe Historicλl λtlλs</span>
        </span>
      </span>
      <SiteOrnament />
      <ul className="atlas-site__pages">
        {SITE_PAGES.map((page) => (
          <li key={page}>
            <Link
              href={SITE_PATHS[page]}
              {...(page === current ? { 'aria-current': 'page' as const } : {})}
            >
              {t(page)}
            </Link>
          </li>
        ))}
      </ul>
      <span className="atlas-site__rule" aria-hidden="true" />
      <ul className="atlas-site__social" aria-label={t('social')}>
        {NETWORKS.map((network) => (
          <li key={network}>
            <SocialButton network={network} label={t(network)} />
          </li>
        ))}
      </ul>
    </nav>
  )
}
