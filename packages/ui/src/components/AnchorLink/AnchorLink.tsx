import type { SiteLinkProps } from '../SiteNav'

/**
 * A plain link — the browser loads the page it points to (ATLAS-615). What the atlas's page hands the site's bar: the
 * map is no route of the site, so from it every page of the site is another document, never a move of a router.
 * @param props - the path, the page's name, and `aria-current` on the page the reader is on
 * @param props.href - the path
 * @param props.children - the page's name
 * @returns the link
 */
export function AnchorLink({ href, children, ...rest }: Readonly<SiteLinkProps>) {
  // Render
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  )
}
