/**
 * The text roles of the site's pages (ATLAS-616), read from lot B's plates 16 to 18 (`/ui-atlas-extract-typography`):
 * each a face, a size, a weight, a spacing and a case, set by the theme's `--atlas-type-<role>-…` tokens and the
 * role's class in `page.css`.
 * - `title` — a page's title in its band: Cinzel capitals, spaced, as large as the window allows.
 * - `section` — a section's heading between two rules: Cinzel capitals, bold, spaced.
 * - `lead` — the paragraph under a page's title: IM Fell English, italic.
 * - `body` — a paragraph: EB Garamond.
 * - `subsection` — a theme's heading inside a section, « La navigation » (the dev, 2026-12-03): IM Fell English, a
 *   line of its own.
 * - `term` — a term set apart, a legend's entry: IM Fell English.
 * - `note` — the line under a term: EB Garamond, smaller.
 * - `aside` — a remark beside a heading: IM Fell English, italic, in the secondary ink.
 * - `signature` — the atlas's name signing a page's foot: Cinzel capitals, small, spaced.
 * - `small` — the foot's links: EB Garamond, small.
 */
export const ATLAS_TEXT_VARIANTS = [
  'title',
  'section',
  'lead',
  'body',
  'subsection',
  'term',
  'note',
  'aside',
  'signature',
  'small',
] as const

/** A text role. */
export type AtlasTextVariant = (typeof ATLAS_TEXT_VARIANTS)[number]

/** The elements a text may be — its meaning in the page, never its look. */
export type AtlasTextElement = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div' | 'dt' | 'dd'

/** The element each role is when none is named: a title is a page's heading, a section's a section's, a lead a paragraph. */
export const ATLAS_TEXT_ELEMENTS: Readonly<Record<AtlasTextVariant, AtlasTextElement>> = {
  title: 'h1',
  section: 'h2',
  lead: 'p',
  body: 'p',
  subsection: 'h3',
  term: 'span',
  note: 'span',
  aside: 'span',
  signature: 'span',
  small: 'span',
}
