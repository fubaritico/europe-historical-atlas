/** One line of the selector's list: a century, and the year of its map when it has one. */
export interface CenturyEntry {
  /** The century's number, 11 for the years 1001 to 1100. */
  readonly century: number
  /** The year of the century's map, `null` while the century has none (« à venir »). */
  readonly year: number | null
}

/**
 * The centuries the selector lists, the first and the last — the dev, 2026-11-28: « 1er au 19e pour l'instant ».
 * A century in it with no map shows « à venir »; a map outside it cannot be reached from the selector.
 */
export const CENTURY_RANGE = { first: 1, last: 19 } as const

/**
 * The list's columns — two, on the desk and the phone alike (lot B, plates 6 and 23), read row by row: Iᵉʳ and IIᵉ on
 * the first row. The keyboard follows it (‹↑› ‹↓› a row, ‹←› ‹→› a line) and the dressing reads it as
 * `--atlas-century-columns`, so the two cannot disagree.
 */
export const CENTURY_LIST_COLUMNS = 2
