import { Typography } from '@fubaritico/react'
import clsx from 'clsx'

import { parseRichText } from '@europe-historical-atlas/core/i18n/richText'

import { ATLAS_TEXT_ELEMENTS } from './atlasTextVariants'
import { RichContent } from './internal/RichContent'

import type { AtlasTextElement, AtlasTextVariant } from './atlasTextVariants'
import type { ReactNode } from 'react'

/** What every text takes, whatever its content. */
interface AtlasTextBase {
  /** Its role: its face, size, weight, spacing and case (`atlasTextVariants.ts`). */
  variant: AtlasTextVariant
  /** Its element, for the page's outline — the role's own when absent (`ATLAS_TEXT_ELEMENTS`). */
  as?: AtlasTextElement
  /** Its id, for a section a heading names. */
  id?: string | undefined
  /** A class for the caller's layout — its margins, its alignment. */
  className?: string
}

/** What a text takes: its content as React nodes, or as a text with a little markup — one or the other. */
export type AtlasTextProps = AtlasTextBase &
  (
    | {
        /** The text, as React nodes. */
        children: ReactNode
        /** Not with `children`. */
        html?: never
      }
    | {
        /**
         * The text with markup — any tag but those active by nature, any attribute but those that act — built element
         * by element, never as HTML (`core/i18n/richText`). Anything forbidden throws.
         */
        html: string
        /** Not with `html`. */
        children?: never
      }
  )

/**
 * A text of the atlas's pages in one of its roles (ATLAS-616, `/ui-atlas-extract-typography`): the design system's
 * `Typography` with its `inherit` variant — no type of its own — and the role's class, whose values are the theme's
 * tokens. The design system's variants cannot carry these roles (eleven fixed variants, two faces, only `overline` in
 * spaced capitals); its polymorphism, its margin reset and its inherited colour are kept. **A text from a catalogue
 * with markup** goes in `html` (the dev, 2026-12-03: « ce composant doit accepter du html et le sanitizer par
 * sécurité »): what is forbidden refused, the rest built as elements, so nothing in it can run.
 * @param props - the role, the element, the text, its id and the caller's class
 * @param props.variant - the role
 * @param props.as - the element, else the role's own
 * @param props.children - the text, as nodes
 * @param props.html - the text, with a little markup
 * @param props.id - its id
 * @param props.className - the caller's class
 * @returns the text
 */
export function AtlasText({
  variant,
  as,
  children,
  html,
  id,
  className,
}: Readonly<AtlasTextProps>) {
  // Render
  return (
    <Typography
      variant="inherit"
      as={as ?? ATLAS_TEXT_ELEMENTS[variant]}
      id={id}
      className={clsx('atlas-text', `atlas-text--${variant}`, className)}
    >
      {html === undefined ? children : <RichContent nodes={parseRichText(html)} />}
    </Typography>
  )
}
