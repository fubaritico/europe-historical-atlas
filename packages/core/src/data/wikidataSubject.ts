/**
 * What the kinds of a Wikidata item (*instance of*, P31) say of the id a territory or a territory was given — read by the
 * Cartographer's form of a territory (CARTO-243) and by the CMS's form of a territory (CMS-803), so both warn alike.
 */

/**
 * What an item is when it cannot be a territory — a page about Wikipedia itself, or a person — the panel words it in the
 * page's language.
 */
export type NotASubject = 'category' | 'disambiguation' | 'list' | 'person'

/**
 * Items never a territory — an id entered by mistake. A person (*human*, Q5) since 2026-11-23 (CARTO-498): the vicomté of
 * Carcassonne was given Bernard Aton IV's id, Q822270, and nothing said so — its cities' chains then matched nothing.
 */
const NOT_A_SUBJECT: Readonly<Record<string, NotASubject>> = {
  Q4167836: 'category',
  Q4167410: 'disambiguation',
  Q13406463: 'list',
  Q5: 'person',
}

/** *Vassal state* — it has a lord, the item does not say which. */
export const VASSAL_STATE = 'Q1371288'

/**
 * What an item is when it is no territory at all.
 * @param kinds - the items it is an instance of, `Q…`
 * @returns what it is, or `null` when nothing says it cannot be a territory
 */
export function notASubjectOf(kinds: readonly string[]): NotASubject | null {
  return kinds.map((kind) => NOT_A_SUBJECT[kind]).find((name) => name !== undefined) ?? null
}
