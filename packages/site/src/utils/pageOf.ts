import { SITE_PAGES, SITE_PATHS } from '@europe-historical-atlas/ui/components/SiteNav'

import type { SitePage } from '@europe-historical-atlas/ui/components/SiteNav'

/**
 * The page of the site's bar a path belongs to — the one it underlines. A page owns its own path and every path under
 * it (a year's sources are under Sources); the Atlas page owns `/` alone.
 * @param pathname - the path the reader is on, as the router gives it
 * @returns the page it belongs to, or `null` for a path under none of the bar's pages — the bar then underlines none
 */
export function pageOf(pathname: string): SitePage | null {
  const owner = SITE_PAGES.find((page) => {
    const path = SITE_PATHS[page]
    return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)
  })
  // No page is an answer of its own here, not a value that failed to arrive: the bar underlines none.
  return owner ?? null
}
