import { useRef } from 'react'

import { useTranslation } from '../../hooks/useTranslation'

import { useSiteMenu } from './hooks/useSiteMenu'
import { SITE_NAV_MESSAGES } from './i18n'
import { SiteMenu } from './internal/SiteMenu'
import { SiteNetworks } from './internal/SiteNetworks'
import { SiteOrnament } from './internal/SiteOrnament'
import { SiteToggle } from './internal/SiteToggle'
import { SITE_PAGES, SITE_PATHS } from './sitePages'

import type { SiteLink, SitePage } from './sitePages'

/** What the bar needs. */
export interface SiteNavProps {
  /** The page the reader is on: underlined, and said to a screen reader; `null` on a page that is none of the three. */
  current: SitePage | null
  /** How a page's link is made — its application's (`sitePages.ts`): a plain `<a>` on the atlas, the router's on the site. */
  link: SiteLink
  /**
   * Whether a veil darkens what is under the open menu (the dev, 2026-12-02: none on the site's pages, one over the
   * map — to judge on screen). Without it, the page or the map stays seen around the menu, as on plate 22.
   */
  veil?: boolean
}

/**
 * The site's bar (ATLAS-614), lot B's « barre du site » (`NavStatesB`, plate 19): a capsule in two rules — the atlas's
 * Λ, its name in spaced capitals, an ornament, the three pages, the page the reader is on underlined, a rule upright,
 * the three networks in round buttons. **The pages are links** (ATLAS-615), made by the link the application hands
 * in; the networks are still images, their addresses not chosen. Lot B's short and folded states follow the window's
 * width (`site.css`); **folded, the Λ is a button that opens the site's menu** in its place (`SiteMenu`, plates 19 and
 * 22), the only way to the pages under 900 px.
 * @param props - the page the reader is on, how a link is made and whether the open menu has a veil
 * @param props.current - that page
 * @param props.link - the link of the application showing the bar
 * @param props.veil - whether the open menu darkens what is under it
 * @returns the bar
 */
export function SiteNav({ current, link: Link, veil = false }: Readonly<SiteNavProps>) {
  // Context
  const t = useTranslation(SITE_NAV_MESSAGES)

  // Refs
  const toggleRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  // State
  const menu = useSiteMenu({ toggle: toggleRef, panel: panelRef })

  // Render
  return (
    <nav className="atlas-site" aria-label={t('label')} data-menu={menu.open ? 'open' : 'closed'}>
      <span className="atlas-site__brand">
        {/* Lot B's own Λ (`.lam`), not the atlas's `AtlasLogo` (the dev, 2026-12-01); folded, the button below. */}
        <span className="atlas-site__mark" aria-hidden="true">
          Λ
        </span>
        <SiteToggle toggle={toggleRef} menuId={menu.id} open={menu.open} onOpen={menu.show} />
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
      <SiteNetworks />
      {veil && <div className="atlas-site__veil" data-open={menu.open} aria-hidden="true" />}
      <SiteMenu
        id={menu.id}
        open={menu.open}
        current={current}
        link={Link}
        panel={panelRef}
        onClose={menu.hide}
      />
    </nav>
  )
}
