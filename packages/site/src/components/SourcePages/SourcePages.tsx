import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { SITE_MESSAGES } from '../../i18n'
import { RouterLink } from '../RouterLink'

/** A page of a list, as the list's navigation names it. */
export interface SourcePage {
  /** What the page begins with. */
  from: string
  /** What the page ends with. */
  to: string
  /** Its address. */
  path: string
  /** Whether it is the page shown. */
  current: boolean
}

/** What the navigation of a list's pages takes. */
export interface SourcePagesProps {
  /** The pages of the list — nothing is shown for a list of one page or none. */
  pages: readonly SourcePage[]
}

/**
 * The pages of a list of the pages of sources (ATLAS-678): a list too long for a page is cut, and each of its pages is
 * named by its range — « Aachen – Bamberg » —, the one shown marked. Nothing for a list that fits one page.
 * @param props - the pages
 * @param props.pages - the pages of the list
 * @returns the navigation, or nothing
 */
export function SourcePages({ pages }: Readonly<SourcePagesProps>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  if (pages.length < 2) return null
  return (
    <nav aria-label={t('sourcesPagesLabel')} className="atlas-sources__pages">
      <ol>
        {pages.map(({ from, to, path, current }) => (
          <li key={path}>
            <RouterLink href={path} {...(current ? { 'aria-current': 'page' as const } : {})}>
              {from === to ? from : `${from} – ${to}`}
            </RouterLink>
          </li>
        ))}
      </ol>
    </nav>
  )
}
