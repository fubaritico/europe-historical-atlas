import type { BatchCollection, BatchWhere, CreateOp } from './batchFile'

/**
 * How a record is looked for before it is created — « elle cherche avant de créer » (the historian's brief of
 * 2026-11-28, the dev's order): the same record is never entered twice by a file run again. Each collection has its
 * own key, the one the historian searched by over MCP; an operation may give its own (`match`), or `false`.
 *
 * | collection | found by |
 * | --- | --- |
 * | sources | its address — `meta.path`, else `url` — and its `title` |
 * | places, people, territories | `wikidata` |
 * | place-periods | `place` and the year the date starts |
 * | events | `title`, in the operation's language, and the year the date starts |
 * | authority-elements | `territory`, `answersTo`, `suzerain` when it names one, `nature` and the year the date starts |
 * | the others | nothing — created as they are, unless the operation gives `match` |
 *
 * A key the data does not carry (a source with no address) looks for nothing: the record is created.
 *
 * A source's address alone is not its key: one page of an atlas carries two plates, two sources (Freeman's n100,
 * 1340 and 1354-1358) — found by the address, the second would be taken for the first and its lines tied to the
 * wrong map. Its address is `meta.path` when it has one, else `url`: a file of the historian's scripts that gives
 * only `url` finds again what it entered (the coder's fix, 2026-12-13, after CMS-711 moved the key to `meta.path`).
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

/**
 * A source's key: its address and its title, both carried, or nothing.
 * @param data - the source's data
 * @returns the filter, or `null`
 */
function sourceKey(data: Readonly<Record<string, unknown>>): BatchWhere | null {
  const address =
    byField('meta.path', (data.meta as { path?: unknown } | null | undefined)?.path) ??
    byField('url', data.url)
  // Trimmed, as the collection stores it (`trimmedText`), like an event's title
  const title = byField('title', typeof data.title === 'string' ? data.title.trim() : null)
  if (address === null || title === null) return null
  return { and: [address, title] }
}

/**
 * An “under the authority of” element's key (CMS-775): its territory, what is above it, its nature and its start year — two readings of
 * one start differ by their suzerain, so both are kept.
 * @param data - the element's data
 * @returns the filter, or `null`
 */
function elementKey(data: Readonly<Record<string, unknown>>): BatchWhere | null {
  const year = startYear(data.date)
  const { territory, answersTo, suzerain, nature } = data
  if (typeof territory !== 'number' || year === null) return null
  if (typeof answersTo !== 'string' || typeof nature !== 'string') return null
  const above =
    answersTo === 'suzerain'
      ? typeof suzerain === 'number'
        ? [{ suzerain: { equals: suzerain } }]
        : null
      : []
  if (above === null) return null
  return {
    and: [
      { territory: { equals: territory } },
      { answersTo: { equals: answersTo } },
      ...above,
      { nature: { equals: nature } },
      { 'date.start.year': { equals: year } },
    ],
  }
}

/** Each collection's own key. */
const KEYS: Partial<
  Record<BatchCollection, (data: Readonly<Record<string, unknown>>) => BatchWhere | null>
> = {
  sources: sourceKey,
  places: (data) => byField('wikidata', data.wikidata),
  people: (data) => byField('wikidata', data.wikidata),
  territories: (data) => byField('wikidata', data.wikidata),
  'place-periods': (data) => {
    const year = startYear(data.date)
    if (typeof data.place !== 'number' || year === null) return null
    return { and: [{ place: { equals: data.place } }, { 'date.start.year': { equals: year } }] }
  },
  'authority-elements': elementKey,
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
