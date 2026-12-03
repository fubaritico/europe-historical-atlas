import clsx from 'clsx'

import type { SeparatorVariant } from './separatorVariants'

/** What a separator takes. */
export interface SeparatorProps {
  /** Its drawing. */
  variant: SeparatorVariant
  /** A class for the caller's layout — its margins. */
  className?: string
}

/**
 * A separator of the site's pages (ATLAS-616): two rules, a frieze of beads, or a fleuron between two rules — drawn by
 * the page's sheet in the theme's ink (`page.css`). **Decorative**: hidden from a screen reader, the page's headings
 * carrying its structure.
 * @param props - its drawing and the caller's class
 * @param props.variant - its drawing
 * @param props.className - the caller's class
 * @returns the separator
 */
export function Separator({ variant, className }: Readonly<SeparatorProps>) {
  // Render
  return (
    <div
      className={clsx('atlas-separator', `atlas-separator--${variant}`, className)}
      aria-hidden="true"
    >
      {variant === 'fleuron' && (
        <>
          <span className="atlas-separator__line" />
          <svg className="atlas-separator__fleuron" viewBox="0 0 60 40">
            <path d="M30 4v30" />
            <path d="M30 10c-6-6-14-4-14 2s8 8 14 2M30 10c6-6 14-4 14 2s-8 8-14 2" />
            <path d="M30 22c-4-4-10-2-10 2s6 6 10 2M30 22c4-4 10-2 10 2s-6 6-10 2" />
            <circle cx="30" cy="36" r="1.6" />
          </svg>
          <span className="atlas-separator__line" />
        </>
      )}
    </div>
  )
}
