import type { BatchCollection, BatchWhere, CreateOp } from './batchFile'

/**
 * How a record is looked for before it is created — « elle cherche avant de créer » (the historian's brief of
 * 2026-11-28, the dev's order): the same record is never entered twice by a file run again. Each collection has its
 * own key, the one the historian searched by over MCP; an operation may give its own (`match`), or `false`.
 *
 * | collection | found by |
 * | --- | --- |
 * | sources | `meta.path` — its path or URL (CMS-711) |
 * | places, people, territories | `wikidata` |
 * | place-periods | `place` and the year the date starts |
 * | events | `title`, in the operation's language, and the year the date starts |
 * | the others | nothing — created as they are, unless the operation gives `match` |
 *
 * A key the data does not carry (a source with no address) looks for nothing: the record is created.
 */

/**
 * The filter on one field's value, or nothing when the data does not carry it.
 * @param field - the field
 * @param value - its value in the data
 * @returns the filter, or `null`
 */
function byField(field: string, value: unknown): BatchWhere | null {
  // As written, never trimmed: what is searched is what the creation stores (review QUAL-002)
  if (typeof value === 'string' && value.length > 0) return { [field]: { equals: value } }
  return null
}

/**
 * The year a sheet's date starts, as written.
 * @param date - the sheet's `date`
 * @returns the year, or `null`
 */
function startYear(date: unknown): number | null {
  const start = (date as { start?: { year?: unknown } } | null | undefined)?.start
  return typeof start?.year === 'number' ? start.year : null
}

/** Each collection's own key. */
const KEYS: Partial<
  Record<BatchCollection, (data: Readonly<Record<string, unknown>>) => BatchWhere | null>
> = {
  sources: (data) =>
    byField('meta.path', (data.meta as { path?: unknown } | null | undefined)?.path),
  places: (data) => byField('wikidata', data.wikidata),
  people: (data) => byField('wikidata', data.wikidata),
  territories: (data) => byField('wikidata', data.wikidata),
  'place-periods': (data) => {
    const year = startYear(data.date)
    if (typeof data.place !== 'number' || year === null) return null
    return { and: [{ place: { equals: data.place } }, { 'date.start.year': { equals: year } }] }
  },
  events: (data) => {
    // Trimmed, as the collection stores it (`trimmedText`): searched as written, a title with a space after it
    // would never be found again and be entered at each run
    const title = byField('title', typeof data.title === 'string' ? data.title.trim() : null)
    const year = startYear(data.date)
    if (title === null || year === null) return null
    return { and: [title, { 'date.start.year': { equals: year } }] }
  },
}

/**
 * The filter a creation looks for its record by, once its citations are replaced.
 * @param op - the creation
 * @returns the filter, or `null` to create without looking
 */
export function matchOf(op: CreateOp): BatchWhere | null {
  if (op.match === false) return null
  if (op.match !== undefined) return op.match
  return KEYS[op.collection]?.(op.data) ?? null
}
