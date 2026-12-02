import type { SocialNetwork } from './internal/SocialButton'
import type { ComponentType, ReactNode } from 'react'

/** The site's three pages. */
export type SitePage = 'atlas' | 'sources' | 'about'

/** The pages, in the bar's order. */
export const SITE_PAGES: readonly SitePage[] = ['atlas', 'sources', 'about']

/**
 * When the bar is folded to its Λ and its menu exists — the width `site.css` folds it at, the two kept in step by hand
 * (a stylesheet cannot read it). Read by the menu, which closes when the window widens past it.
 */
export const SITE_FOLDED_QUERY = '(width < 900px)'

/** The networks, in the bar's and the menu's order. */
export const SITE_NETWORKS: readonly SocialNetwork[] = ['facebook', 'x', 'instagram']

/**
 * Where each page lives (ATLAS-615, `files/plans/atlas/site-routing.md` § 1). « Atlas » is the page that presents the
 * map — plate 16 underlines it there —, not the map itself, which is reached by its « Ouvrir l'atlas » at `/atlas`. The
 * site's routes name the same paths, and its `routes.test.ts` holds the two in step (the routes are read by React
 * Router's build in Node, so they do not import this file).
 */
export const SITE_PATHS: Readonly<Record<SitePage, string>> = {
  atlas: '/',
  sources: '/sources',
  about: '/a-propos',
}

/** What the bar hands the link it is given, for one page. */
export interface SiteLinkProps {
  /** The page's path, from {@link SITE_PATHS}. */
  href: string
  /** Set on the page the reader is on, for the underline and a screen reader. */
  'aria-current'?: 'page'
  /** The page's name. */
  children: ReactNode
}

/**
 * How a page's link is made, handed to the bar by its application: a plain `<a>` on the atlas's page, which is no
 * route of the site; the router's link on the site's pages, so moving between them reloads nothing.
 */
export type SiteLink = ComponentType<SiteLinkProps>
