import { useTranslation } from '../../hooks/useTranslation'

import { SITE_NAV_MESSAGES } from './i18n'
import { SiteOrnament } from './internal/SiteOrnament'
import { SocialButton } from './internal/SocialButton'

import type { SocialNetwork } from './internal/SocialButton'

/** The site's three pages. */
export type SitePage = 'atlas' | 'sources' | 'about'

/** The pages, in the bar's order. */
const PAGES: readonly SitePage[] = ['atlas', 'sources', 'about']

/** The networks, in the bar's order. */
const NETWORKS: readonly SocialNetwork[] = ['facebook', 'x', 'instagram']

/** What the bar needs. */
export interface SiteNavProps {
  /** The page the reader is on: underlined, and said to a screen reader. */
  current: SitePage
}

/**
 * The site's bar (ATLAS-614), lot B's « barre du site » unfolded (`NavStatesB`, plate 19): a capsule in two rules — the
 * atlas's Λ, its name in spaced capitals, an ornament, the three pages, the page the reader is on underlined, a rule
 * upright, the three networks in round buttons. **No link yet** (the dev, 2026-12-01: React Router comes in a ticket of
 * its own): the pages are words, the networks images. Lot B's short and folded states follow the window's width
 * (`site.css`); the menu the folded Λ opens comes with the links.
 * @param props - the page the reader is on
 * @param props.current - that page
 * @returns the bar
 */
export function SiteNav({ current }: Readonly<SiteNavProps>) {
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
        {PAGES.map((page) => (
          <li key={page} aria-current={page === current ? 'page' : undefined}>
            {t(page)}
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
