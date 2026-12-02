import { Link } from 'react-router'

import type { SiteLinkProps } from '@europe-historical-atlas/ui/components/SiteNav'

/**
 * The site bar's link on the site's pages (ATLAS-615): React Router's `Link`, so moving from one page of the site to
 * another reloads nothing. The atlas's page hands the bar a plain link instead (`AnchorLink`), the map being no route.
 * @param props - the path, the page's name, and `aria-current` on the page the reader is on
 * @param props.href - the path
 * @param props.children - the page's name
 * @returns the link
 */
export function RouterLink({ href, children, ...rest }: Readonly<SiteLinkProps>) {
  // Render
  return (
    <Link to={href} {...rest}>
      {children}
    </Link>
  )
}
