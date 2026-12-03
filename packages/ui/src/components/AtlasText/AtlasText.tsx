import { Typography } from '@fubaritico/react'
import clsx from 'clsx'

import { ATLAS_TEXT_ELEMENTS } from './atlasTextVariants'

import type { AtlasTextElement, AtlasTextVariant } from './atlasTextVariants'
import type { ReactNode } from 'react'

/** What a text takes. */
export interface AtlasTextProps {
  /** Its role: its face, size, weight, spacing and case (`atlasTextVariants.ts`). */
  variant: AtlasTextVariant
  /** Its element, for the page's outline — the role's own when absent (`ATLAS_TEXT_ELEMENTS`). */
  as?: AtlasTextElement
  /** The text. */
  children: ReactNode
  /** Its id, for a section a heading names. */
  id?: string | undefined
  /** A class for the caller's layout — its margins, its alignment. */
  className?: string
}

/**
 * A text of the atlas's pages in one of its roles (ATLAS-616, `/ui-atlas-extract-typography`): the design system's
 * `Typography` with its `inherit` variant — no type of its own — and the role's class, whose values are the theme's
 * tokens. The design system's variants cannot carry these roles (eleven fixed variants, two faces, only `overline` in
 * spaced capitals); its polymorphism, its margin reset and its inherited colour are kept.
 * @param props - the role, the element, the text, its id and the caller's class
 * @param props.variant - the role
 * @param props.as - the element, else the role's own
 * @param props.children - the text
 * @param props.id - its id
 * @param props.className - the caller's class
 * @returns the text
 */
export function AtlasText({ variant, as, children, id, className }: Readonly<AtlasTextProps>) {
  // Render
  return (
    <Typography
      variant="inherit"
      as={as ?? ATLAS_TEXT_ELEMENTS[variant]}
      id={id}
      className={clsx('atlas-text', `atlas-text--${variant}`, className)}
    >
      {children}
    </Typography>
  )
}
