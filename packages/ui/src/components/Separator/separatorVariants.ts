/**
 * The separators of the site's pages (ATLAS-616, lot B's plates 16 to 18):
 * - `double` — two rules, a thick over a thin (`.rule`): above and below a page's title.
 * - `frieze` — beads on a line, a dot between two, between two rules (`.frieze`): under a page's title, over its foot.
 * - `fleuron` — a fleuron between two thin rules: the end of a page's text.
 */
export const SEPARATOR_VARIANTS = ['double', 'frieze', 'fleuron'] as const

/** A separator's drawing. */
export type SeparatorVariant = (typeof SEPARATOR_VARIANTS)[number]
