import { TitleBand } from '../TitleBand'

import type { ReactNode } from 'react'

/** What a page of the site takes. */
export interface PageLayoutProps {
  /** Its title, as it is read — the page's one `h1`. */
  title: string
  /** Its title as it is drawn, when it differs (`TitleBand`'s `lettering`). */
  lettering?: string
  /** Its content, laid in the reading column. */
  children?: ReactNode
}

/**
 * A page of the site, the same for each (the dev, 2026-12-03: « il faut que ce soit parfaitement uniforme »): its title
 * band — held under the site's bar —, then its content in the reading column. The bar and the foot are the site's
 * frame, laid once around every page; a page gives only its title and its content.
 * @param props - its title and its content
 * @param props.title - its title, as it is read
 * @param props.lettering - its title, as it is drawn
 * @param props.children - its content
 * @returns the page
 */
export function PageLayout({ title, lettering, children }: Readonly<PageLayoutProps>) {
  // Render
  return (
    <article>
      <TitleBand title={title} {...(lettering === undefined ? {} : { lettering })} />
      <div className="atlas-page__column">{children}</div>
    </article>
  )
}
