import clsx from 'clsx'

import type { SiteLink } from '../SiteNav'
import type { ReactNode } from 'react'

/** A link-button's two variants (lot B, plate 16): dark (`.btn`), or light (`.btn.ghost`). */
export type ButtonLinkVariant = 'dark' | 'light'

/** What a link-button takes. */
export interface ButtonLinkProps {
  /** Where it leads. */
  href: string
  /** Its words. */
  children: ReactNode
  /** Its variant: dark or light. */
  variant: ButtonLinkVariant
  /**
   * How the link is made — a plain `<a>` to a page that is no route of the site (the map, `AnchorLink`), the router's
   * link to one of its pages (the site's `RouterLink`).
   */
  link: SiteLink
  /** Whether an arrow follows its words (« Ouvrir l'atlas → »), drawn, hidden from a screen reader. */
  arrow?: boolean
}

/**
 * A link that wears lot B's long button (ATLAS-616, plate 16's « Ouvrir l'atlas » and « Comment c'est fait »): it
 * leads somewhere, so it is a link — never a button inside a link — dressed with the design system's Button skin
 * (`ui-button`, its focus ring and its variables) and the atlas's gradients and rings (`page.css`). The design system's
 * own `LinkButton` is the router's link, which the atlas's page has no router for; its skin helper (`buttonClassName`)
 * is not exported, so the skin's base class is named here.
 * @param props - where it leads, its words, its variant, how the link is made and its arrow
 * @param props.href - where it leads
 * @param props.children - its words
 * @param props.variant - its variant
 * @param props.link - how the link is made
 * @param props.arrow - whether an arrow follows its words
 * @returns the link
 */
export function ButtonLink({
  href,
  children,
  variant,
  link: Link,
  arrow = false,
}: Readonly<ButtonLinkProps>) {
  // Render
  return (
    <Link
      href={href}
      className={clsx('ui-button', 'atlas-button-link', `atlas-button-link--${variant}`)}
    >
      {children}
      {arrow && (
        <svg className="atlas-button-link__arrow" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      )}
    </Link>
  )
}
